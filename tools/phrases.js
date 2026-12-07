// Co-composition: find sets of hand-written phrases that are pairwise kana-disjoint and leave a
// remainder that ≤ MAXW common dictionary words can fill exactly.
// node tools/phrases.js phrases.txt [minCover=34] [maxW=3] [SMAX=30]
const fs = require('fs'); const I = require('../src/iroha.js');
const [file, minCover = 34, maxW = 3, SMAX = 30] = process.argv.slice(2);
const P = [...new Set(fs.readFileSync(file, 'utf8').split(/\s+/).filter(Boolean))]
  .map(t => ({ t, m: I.maskOf(I.scan(t).kana.join('')) })).filter(p => { if (!p.m) console.error('repeat in', p.t); return p.m; });
const S = new I.Solver(require('../data/lexicon.json').filter(w => w.s <= +SMAX));
const pc = m => I.popcount(m[0]) + I.popcount(m[1]);
const seen = new Set(); const out = [];
// fill remainder with ≤maxW words: DFS on pivot
function fill(lo, hi, k, acc, res) {
  if (!lo && !hi) { res.push(acc.slice()); return; }
  if (k === 0 || res.length > 3) return;
  const { pivot, zero } = S.pressure(lo, hi); if (zero.length) return;
  for (const j of S.byKana[pivot]) { const e = S.E[j]; if ((e.lo & ~lo) || (e.hi & ~hi)) continue;
    acc.push(e.words[0].w + (e.words[0].w !== e.words[0].r ? '(' + e.words[0].r + ')' : '')); fill(lo & ~e.lo, hi & ~e.hi, k - 1, acc, res); acc.pop(); }
}
function dfs(i, lo, hi, chosen) {
  const used = 46 - (I.popcount(lo) + I.popcount(hi));
  if (used >= +minCover) {
    const sig = chosen.slice().sort().join('|');
    if (!seen.has(sig)) { seen.add(sig); const res = []; fill(lo, hi, +maxW, [], res);
      if (res.length) out.push({ chosen: chosen.slice(), fills: res.slice(0, 3), left: I.kanaList(lo, hi).join('') }); }
  }
  for (let j = i; j < P.length; j++) { const p = P[j]; if ((p.m[0] & ~lo) || (p.m[1] & ~hi)) continue;
    chosen.push(p.t); dfs(j + 1, lo & ~p.m[0], hi & ~p.m[1], chosen); chosen.pop(); }
}
dfs(0, I.FULL_LO, I.FULL_HI, []);
out.sort((a, b) => a.left.length - b.left.length);
for (const o of out.slice(0, +(process.env.SHOW || 40))) console.log(o.chosen.join(' '), ' + [' + o.left + '] ', o.fills.map(f => f.join(' ')).join(' / '));
console.error(out.length, 'combos');
