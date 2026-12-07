// Composition helper: node tools/draft.js "<draft kana text>" [kana-to-list ...]
const I = require('../src/iroha.js');
const SMAX = +(process.env.SMAX || 99); // keep only words at least this common (nf score)
const S = new I.Solver(require('../data/lexicon.json').filter(w => w.s <= SMAX));
const [text = '', ...ask] = process.argv.slice(2);
const a = I.analyse(text);
console.log('left', a.left, I.kanaList(a.lo, a.hi).join(''), a.dup.length ? 'DUP ' + a.dup.join('') : '');
if (a.dup.length || !a.left) process.exit();
const p = S.pressure(a.lo, a.hi);
console.log('pressure', I.kanaList(a.lo, a.hi).map(c => c + p.counts[I.IDX[c]]).sort((x, y) => parseInt(x.slice(1)) - parseInt(y.slice(1))).slice(0, 12).join(' '));
const r = S.suggest(a.lo, a.hi, { seed: +(process.env.SEED || 1), tries: +(process.env.TRIES || 60), keep: +(process.env.KEEP || 4) });
console.log('status', r.status);
for (const c of r.covers) console.log('  ', c.entries.map(e => e.words[0].w + (e.words[0].w !== e.words[0].r ? '(' + e.words[0].r + ')' : '')).join(' '));
for (const k of ask) console.log(k + ':', S.wordsFor(I.IDX[k], a.lo, a.hi, { limit: 400 }).filter(x => x.ok).map(x => x.entry.words.slice(0, 2).map(w => w.r).join('/')).join(' '));
