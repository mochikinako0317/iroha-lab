// node --test test/  (needs src/count built: tools/run_analysis.sh or g++ -O2 -std=c++17 -o src/count src/count.cpp)
const test = require('node:test'); const assert = require('node:assert');
const { execFileSync } = require('node:child_process');
const I = require('../src/iroha.js'); const W = require('../data/lexicon.json');
const S = new I.Solver(W);

test('normalisation: dakuten, small kana, katakana, ignored letters', () => {
  const a = I.analyse('ガッコウ ぱン 漢字ー');
  assert.deepStrictEqual(I.scan('ガッコウ ぱン').kana.join(''), 'かつこうはん');
  assert.strictEqual(a.ignored, 3);
  assert.deepStrictEqual(a.dup, []);
  assert.deepStrictEqual(I.analyse('かが').dup, ['か']);
  assert.strictEqual(I.analyse('').left, 46);
});

test('the classic iroha poem leaves only ん unused (ゐ ゑ are outside the 46 and ignored)', () => {
  const a = I.analyse('いろはにほへと ちりぬるを わかよたれそ つねならむ うゐのおくやま けふこえて あさきゆめみし ゑひもせす');
  assert.deepStrictEqual(I.kanaList(a.lo, a.hi), ['ん']);
  assert.deepStrictEqual(a.dup, []);
});

test('feasibility agrees with the exact C++ counter on random remainders', () => {
  const rng = I.mulberry32(42); let agree = 0, stuck = 0;
  const masks = W.map(w => I.maskOf(w.k)).filter(Boolean);
  const lines = [...new Map(masks.map(m => [I.key(m[0], m[1]), m])).values()].map(m => `${I.key(m[0], m[1])} 1`).join('\n');
  require('node:fs').writeFileSync('/tmp/iroha_masks_test.txt', lines + '\n');
  for (let t = 0; t < 150; t++) {
    // always include one hard kana so that impossible remainders show up in the sample
    const hard = I.maskOf('をぬねへむ'[Math.floor(rng() * 5)]);
    let lo = hard[0], hi = hard[1]; const n = 2 + Math.floor(rng() * 5);
    while (I.popcount(lo) + I.popcount(hi) < n) { const i = Math.floor(rng() * 46); if (i < 23) lo |= 1 << i; else hi |= 1 << (i - 23); }
    const out = execFileSync('./src/count', ['/tmp/iroha_masks_test.txt', String(I.key(lo, hi))]).toString();
    const exact = BigInt(out.match(/^sets (\d+)/m)[1]) > 0n;
    const fresh = new I.Solver(W); const got = fresh.complete(lo, hi, { nodes: 1e7 });
    assert.strictEqual(got, exact, `remainder ${I.kanaList(lo, hi).join('')}`);
    agree++; if (!exact) stuck++;
  }
  assert.ok(stuck > 5, `want some impossible cases in the sample, got ${stuck}`);
});

test('suggested completions are exact covers of the remainder', () => {
  const a = I.analyse('いろはにほへと ちりぬるを');
  const r = S.suggest(a.lo, a.hi, { seed: 7 });
  assert.strictEqual(r.status, 'open'); assert.ok(r.covers.length >= 3);
  for (const c of r.covers) {
    const all = c.entries.map(e => e.words[0].k).join('');
    assert.deepStrictEqual([...all].sort(), I.kanaList(a.lo, a.hi).sort());
  }
});

test('wordsFor marks dead-end words', () => {
  // remainder ぬ,を,き,あ: を must be the particle alone; ぬ needs a word from {ぬ,き,あ}
  const m = I.maskOf('ぬをきあ');
  const list = S.wordsFor(I.IDX['ぬ'], m[0], m[1]);
  assert.ok(list.length > 0);
  for (const x of list) {
    const rest = I.maskOf([...'ぬをきあ'].filter(c => !x.entry.words[0].k.includes(c)).join(''));
    const fresh = new I.Solver(W);
    assert.strictEqual(x.ok, fresh.complete(rest[0], rest[1], { nodes: 1e7 }));
  }
});
