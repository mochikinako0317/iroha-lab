// Core of いろは歌工房: kana normalisation and an exact-cover solver over the modern 46 kana.
// Works in Node (module.exports) and in the browser / worker (globalThis.Iroha).
// A kana set is stored as two 23-bit integers (lo = kana 0..22, hi = kana 23..45) so that
// plain JS bit operations stay exact; key(lo,hi) packs them into one double for Maps/Sets.
(function (root) {
  const KANA = 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん';
  const IDX = {}; for (let i = 0; i < KANA.length; i++) IDX[KANA[i]] = i;
  const NORM = {};
  const from = 'がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽゔぁぃぅぇぉっゃゅょゎゕゖ';
  const to = 'かきくけこさしすせそたちつてとはひふへほはひふへほうあいうえおつやゆよわかけ';
  for (let i = 0; i < from.length; i++) NORM[from[i]] = to[i];
  const SHIFT = 8388608; // 2^23

  function toHira(c) {
    const o = c.charCodeAt(0);
    return (o >= 0x30a1 && o <= 0x30f6) ? String.fromCharCode(o - 0x60) : c;
  }
  // Text -> { kana: [normalised kana in order], ignored: count of non-kana letters (kanji, ー, latin) }
  function scan(text) {
    const kana = []; let ignored = 0;
    for (const raw of text) {
      const h = toHira(raw); const c = NORM[h] || h;
      if (c in IDX) kana.push(c);
      else if (/[\p{L}\p{N}ー]/u.test(raw)) ignored++;
    }
    return { kana, ignored };
  }
  function bitOf(c) { const i = IDX[c]; return i < 23 ? [1 << i, 0] : [0, 1 << (i - 23)]; }
  function maskOf(str) { // null if a kana repeats or is outside the 46
    let lo = 0, hi = 0;
    for (const c of str) {
      const i = IDX[c]; if (i === undefined) return null;
      if (i < 23) { if (lo & (1 << i)) return null; lo |= 1 << i; } else { const b = 1 << (i - 23); if (hi & b) return null; hi |= b; }
    }
    return [lo, hi];
  }
  const FULL_LO = SHIFT - 1, FULL_HI = SHIFT - 1;
  const key = (lo, hi) => hi * SHIFT + lo;
  function popcount(x) { x -= (x >>> 1) & 0x55555555; x = (x & 0x33333333) + ((x >>> 2) & 0x33333333); return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; }
  function kanaList(lo, hi) { const r = []; for (let i = 0; i < 46; i++) if (i < 23 ? lo & (1 << i) : hi & (1 << (i - 23))) r.push(KANA[i]); return r; }

  // words: [{k: normalised kana, w: surface, r: reading, s: rarity score (lower = commoner), p: pos}]
  function Solver(words) {
    const sets = new Map(); // kana-set key -> entry (most common word first)
    for (const w of words) {
      const m = maskOf(w.k); if (!m) continue;
      const kk = key(m[0], m[1]);
      let e = sets.get(kk);
      if (!e) { e = { lo: m[0], hi: m[1], len: w.k.length, words: [] }; sets.set(kk, e); }
      e.words.push(w);
    }
    const E = [...sets.values()];
    for (const e of E) { e.words.sort((a, b) => a.s - b.s || a.k.length - b.k.length); e.s = e.words[0].s; }
    // per kana: entries containing it, commonest first
    const byKana = Array.from({ length: 46 }, () => []);
    E.forEach((e, j) => { for (let i = 0; i < 46; i++) if (i < 23 ? e.lo & (1 << i) : e.hi & (1 << (i - 23))) byKana[i].push(j); });
    for (const list of byKana) list.sort((a, b) => E[a].s - E[b].s || E[b].len - E[a].len);
    this.E = E; this.byKana = byKana;
    this.dead = new Set(); // keys of remainders proven impossible
    this.alive = new Set(); // keys of remainders proven completable
  }
  const fits = (e, lo, hi) => (e.lo & ~lo) === 0 && (e.hi & ~hi) === 0;

  // Entries fitting a remainder, optionally filtered from a parent's list (lists shrink fast going down).
  Solver.prototype.fitting = function (lo, hi, from) {
    const E = this.E, src = from || E.map((_, j) => j), r = [];
    for (const j of src) if (fits(E[j], lo, hi)) r.push(j);
    return r;
  };
  // For a remainder: per kana, how many fitting entries contain it. {counts (-1 = not in remainder), pivot, zero}
  Solver.prototype.pressure = function (lo, hi, fit) {
    const E = this.E, counts = new Int32Array(46).fill(-1);
    for (let i = 0; i < 46; i++) if (i < 23 ? lo & (1 << i) : hi & (1 << (i - 23))) counts[i] = 0;
    for (const j of fit || this.fitting(lo, hi)) {
      const e = E[j];
      for (let x = e.lo; x; x &= x - 1) counts[31 - Math.clz32(x & -x)]++;
      for (let x = e.hi; x; x &= x - 1) counts[23 + 31 - Math.clz32(x & -x)]++;
    }
    let pivot = -1, best = Infinity; const zero = [];
    for (let i = 0; i < 46; i++) if (counts[i] >= 0) { if (counts[i] === 0) zero.push(i); if (counts[i] < best) { best = counts[i]; pivot = i; } }
    return { counts, pivot, zero };
  };

  // Is the remainder exactly coverable? true / false / null (ran out of budget).
  // budget = { nodes } shared and decremented; out (array) collects one cover; rng randomises the order.
  Solver.prototype.complete = function (lo, hi, budget, out, rng, from) {
    if (lo === 0 && hi === 0) return true;
    const k = key(lo, hi);
    if (this.dead.has(k)) return false;
    if (!out && this.alive.has(k)) return true;
    if (--budget.nodes < 0) return null;
    const fit = this.fitting(lo, hi, from);
    const { pivot, zero } = this.pressure(lo, hi, fit);
    if (zero.length) { this.dead.add(k); return false; }
    const pb = pivot < 23 ? [1 << pivot, 0] : [0, 1 << (pivot - 23)];
    let cand = fit.filter(j => (this.E[j].lo & pb[0]) || (this.E[j].hi & pb[1]));
    cand = rng ? shuffleWeighted(cand, this.E, rng) : cand.sort((a, b) => this.E[a].s - this.E[b].s || this.E[b].len - this.E[a].len);
    let unknown = false;
    for (const j of cand) {
      const e = this.E[j];
      const r = this.complete(lo & ~e.lo, hi & ~e.hi, budget, out, rng, fit);
      if (r === true) { this.alive.add(k); if (out) out.push(e); return true; }
      if (r === null) { unknown = true; break; }
    }
    if (unknown) return null;
    this.dead.add(k); return false;
  };
  // Keep common words early but vary the order between runs (random key ~ U^(1/weight)).
  function shuffleWeighted(cand, E, rng) {
    return cand.map(j => [j, Math.pow(rng(), (E[j].s + 1) / 10) / (1 + E[j].len / 4)]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
  }

  // Several distinct completions, best first (fewer words, then commoner words).
  Solver.prototype.suggest = function (lo, hi, { tries = 40, nodes = 20000, keep = 6, seed = 1 } = {}) {
    if (lo === 0 && hi === 0) return { status: 'done', covers: [] };
    const first = this.complete(lo, hi, { nodes: nodes * 5 });
    if (first === false) return { status: 'stuck', covers: [] };
    const rng = mulberry32(seed); const seen = new Map();
    for (let t = 0; t < tries; t++) {
      const out = [];
      const r = this.complete(lo, hi, { nodes }, out, t === 0 ? null : rng);
      if (r !== true) continue;
      out.reverse();
      const sig = out.map(e => key(e.lo, e.hi)).sort().join(',');
      if (!seen.has(sig)) seen.set(sig, { entries: out, n: out.length, score: out.reduce((a, e) => a + e.s, 0) / out.length });
    }
    const covers = [...seen.values()].sort((a, b) => a.n - b.n || a.score - b.score).slice(0, keep);
    return { status: first === true || covers.length ? 'open' : 'unknown', covers };
  };

  // Words containing kana `ci` that fit the remainder; each marked ok/stuck/unknown for what is left after it.
  Solver.prototype.wordsFor = function (ci, lo, hi, { limit = 60, nodes = 3000 } = {}) {
    const res = [];
    for (const j of this.byKana[ci]) {
      const e = this.E[j]; if (!fits(e, lo, hi)) continue;
      const r = this.complete(lo & ~e.lo, hi & ~e.hi, { nodes });
      res.push({ entry: e, ok: r });
      if (res.length >= limit) break;
    }
    const rank = r => r.ok === true ? 0 : r.ok === null ? 1 : 2;
    return res.sort((a, b) => rank(a) - rank(b));
  };

  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // Analyse a poem text: which kana are used, repeated, left.
  function analyse(text) {
    const { kana, ignored } = scan(text);
    const count = new Array(46).fill(0); for (const c of kana) count[IDX[c]]++;
    let lo = 0, hi = 0;
    for (let i = 0; i < 46; i++) if (count[i] === 0) { if (i < 23) lo |= 1 << i; else hi |= 1 << (i - 23); }
    const dup = []; for (let i = 0; i < 46; i++) if (count[i] > 1) dup.push(KANA[i]);
    return { count, lo, hi, left: popcount(lo) + popcount(hi), dup, ignored, length: kana.length };
  }

  const api = { KANA, IDX, scan, maskOf, analyse, Solver, key, kanaList, popcount, FULL_LO, FULL_HI, mulberry32 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Iroha = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
