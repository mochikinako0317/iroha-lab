// Independent re-check of every いろは詰め puzzle: brute-force nested loops (no pivot search) over all
// dictionary-form readings that fit inside the hidden kana, counting splits with the shown lengths.
const test = require('node:test'); const assert = require('node:assert');
const I = require('../src/iroha.js');
const LEX = require('../data/lexicon.json').filter(w => !w.f);
const DATA = require('../web/tsume.json');
const STR = [...new Set(LEX.map(w => w.k))].map(k => ({ k, m: I.maskOf(k) })).filter(s => s.m);

test('every puzzle has exactly one split, and it is the stored answer', () => {
  let n = 0;
  for (const level of DATA.puzzles) for (const p of level) {
    const ans = p.answer.map(a => a[2]); const R = I.maskOf(ans.join(''));
    assert.ok(R, 'hidden kana repeat');
    const shownKana = p.shown.map(([, r]) => I.scan(r).kana.join('')).join('');
    const all = I.maskOf(shownKana + ans.join(''));
    assert.ok(all && I.popcount(all[0]) + I.popcount(all[1]) === 46, 'puzzle is a 46-kana pangram');
    const inside = STR.filter(s => !(s.m[0] & ~R[0]) && !(s.m[1] & ~R[1]));
    const lens = ans.map(a => a.length);
    const cand = lens.map(L => inside.filter(s => s.k.length === L));
    const found = new Set();
    const rec = (i, lo, hi, acc) => {
      if (i === lens.length) { if (lo === R[0] && hi === R[1]) found.add(acc.slice().sort().join(',')); return; }
      for (const s of cand[i]) if (!(s.m[0] & lo) && !(s.m[1] & hi)) { acc.push(s.k); rec(i + 1, lo | s.m[0], hi | s.m[1], acc); acc.pop(); }
    };
    rec(0, 0, 0, []);
    assert.deepStrictEqual([...found], [ans.slice().sort().join(',')], `puzzle ${ans}`);
    n++;
  }
  assert.strictEqual(n, 450);
});
