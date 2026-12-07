// Generate "いろは詰め" puzzles: hide k words of a 46-kana pangram; the hidden kana must be split into
// k words of the shown lengths, and that split must be UNIQUE among all dictionary-form readings.
// node tools/gen_tsume.js [count per level=150] [seed=1] > web/tsume.json
const I = require('../src/iroha.js');
const LEX = require('../data/lexicon.json').filter(w => !w.f);
const per = +(process.argv[2] || 150); let seed = +(process.argv[3] || 1);
const rng = I.mulberry32(seed);
// nice words for the visible pangram and answers: common, 2+ kana, content words
const NICE = LEX.filter(w => (w.s <= 24 && w.k.length >= 2 && ['n', 'v', 'adj', 'adjn', 'adv'].includes(w.p) && !/[ァ-ヺ]/.test(w.w + w.r)) || w.p === 'prt');
const SN = new I.Solver(NICE);
// uniqueness universe: every dictionary-form reading, grouped by kana string
const byStr = new Map(); for (const w of LEX) { if (!I.maskOf(w.k)) continue; const o = byStr.get(w.k); if (!o || o.s > w.s) byStr.set(w.k, w); }
const STR = [...byStr.values()].map(w => ({ k: w.k, m: I.maskOf(w.k), len: w.k.length }));
const byLenKana = new Map(); // `${len}:${kana}` -> strings containing that kana with that length
for (const s of STR) for (const c of s.k) { const key = s.len + ':' + c; if (!byLenKana.has(key)) byLenKana.set(key, []); byLenKana.get(key).push(s); }

// all splits of remainder (lo,hi) into words with exactly the given multiset of lengths (stop after `cap`)
function splits(lo, hi, lens, cap) {
  const out = [];
  (function go(lo, hi, lens, acc) {
    if (out.length >= cap) return;
    if (!lens.length) { if (!lo && !hi) out.push(acc.slice()); return; }
    // pivot: lowest remaining kana; it must be in some word whose length is one of lens
    let i = 0; while (!(i < 23 ? lo & (1 << i) : hi & (1 << (i - 23)))) i++;
    const c = I.KANA[i];
    for (const L of new Set(lens)) for (const s of byLenKana.get(L + ':' + c) || []) {
      if ((s.m[0] & ~lo) || (s.m[1] & ~hi)) continue;
      const rest = lens.slice(); rest.splice(rest.indexOf(L), 1);
      acc.push(s.k); go(lo & ~s.m[0], hi & ~s.m[1], rest, acc); acc.pop();
    }
  })(lo, hi, lens, []);
  return out;
}
// how hard: number of search nodes the plain pivot search visits to prove uniqueness
function effort(lo, hi, lens) {
  let n = 0;
  (function go(lo, hi, lens) {
    n++; if (!lens.length) return;
    let i = 0; while (!(i < 23 ? lo & (1 << i) : hi & (1 << (i - 23)))) i++;
    const c = I.KANA[i];
    for (const L of new Set(lens)) for (const s of byLenKana.get(L + ':' + c) || []) {
      if ((s.m[0] & ~lo) || (s.m[1] & ~hi)) continue;
      const rest = lens.slice(); rest.splice(rest.indexOf(L), 1); go(lo & ~s.m[0], hi & ~s.m[1], rest);
    }
  })(lo, hi, lens);
  return n;
}
const LEVELS = [{ name: 'やさしい', k: 2, min: 6, max: 8 }, { name: 'ふつう', k: 3, min: 9, max: 11 }, { name: 'むずかしい', k: 3, min: 12, max: 15 }];
const res = { levels: LEVELS.map(l => l.name), puzzles: [[], [], []] };
const seen = new Set(); let tries = 0;
while (res.puzzles.some(p => p.length < per) && tries < 20000) {
  tries++;
  const out = [];
  if (SN.complete(I.FULL_LO, I.FULL_HI, { nodes: 3000 }, out, I.mulberry32(Math.floor(rng() * 1e9))) !== true) continue;
  const words = out.map(e => e.words[0]);
  if (words.length > 18) continue;
  // pick k words to hide
  for (let li = 0; li < 3; li++) {
    const L = LEVELS[li]; if (res.puzzles[li].length >= per) continue;
    const idx = words.map((_, i) => i).sort(() => rng() - 0.5).slice(0, L.k);
    const hid = idx.map(i => words[i]); const n = hid.reduce((a, w) => a + w.k.length, 0);
    if (n < L.min || n > L.max || hid.some(w => w.k.length < 2 || w.p === 'prt')) continue;
    const sig = hid.map(w => w.k).sort().join(','); if (seen.has(sig)) continue;
    const m = I.maskOf(hid.map(w => w.k).join('')); const lens = hid.map(w => w.k.length).sort((a, b) => b - a);
    const sols = splits(m[0], m[1], lens, 2);
    if (sols.length !== 1) continue;
    seen.add(sig);
    res.puzzles[li].push({
      shown: words.filter((_, i) => !idx.includes(i)).map(w => [w.w, w.r]),
      answer: hid.map(w => [w.w, w.r, w.k]).sort((a, b) => b[2].length - a[2].length),
      effort: effort(m[0], m[1], lens),
    });
  }
}
for (const p of res.puzzles) p.sort((a, b) => a.effort - b.effort);
console.error('tries', tries, 'puzzles', res.puzzles.map(p => p.length), 'effort ranges', res.puzzles.map(p => p.length ? `${p[0].effort}-${p[p.length - 1].effort}` : '-'));
process.stdout.write(JSON.stringify(res));
