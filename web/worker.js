// Solver worker. Receives {type:'state', id, text, seed} or {type:'words', id, text, kana}.
/* global Iroha, LEXICON */
const W = LEXICON.map(([k, w, r, s, p, b]) => ({ k, w, r, s, p, b }));
const S = new Iroha.Solver(W);                    // judgement and word lists: dictionary + inflected forms
const SB = new Iroha.Solver(W.filter(w => !w.b)); // suggestions: dictionary forms read more naturally
const view = e => { const w = e.words[0]; return w.b ? { w: w.w, r: w.b, k: w.k, form: true } : { w: w.w, r: w.r, k: w.k }; };

onmessage = ({ data }) => {
  const a = Iroha.analyse(data.text);
  if (data.type === 'state') {
    let status, covers = [], zero = [], counts = [];
    if (a.dup.length) status = 'dup';
    else if (a.left === 0) status = 'done';
    else {
      const p = S.pressure(a.lo, a.hi);
      counts = Array.from(p.counts); zero = p.zero.map(i => Iroha.KANA[i]);
      const opt = { seed: data.seed || 1, tries: 30, nodes: 4000, keep: 3 };
      let r = SB.suggest(a.lo, a.hi, opt);
      if (!r.covers.length) r = S.suggest(a.lo, a.hi, opt);
      else if (r.status !== 'open') r.status = 'open';
      if (!r.covers.length && r.status !== 'stuck') r.status = S.complete(a.lo, a.hi, { nodes: 20000 }) === false ? 'stuck' : r.status;
      status = r.status; covers = r.covers.map(c => c.entries.map(view));
    }
    postMessage({ type: 'state', id: data.id, status, covers, zero, counts, count: a.count, left: a.left, dup: a.dup, ignored: a.ignored });
  } else if (data.type === 'words') {
    const ci = Iroha.IDX[data.kana];
    const list = S.wordsFor(ci, a.lo, a.hi, { limit: 80, nodes: 2000 })
      .map(x => ({ ...view(x.entry), ok: x.ok }));
    postMessage({ type: 'words', id: data.id, kana: data.kana, list });
  }
};
postMessage({ type: 'ready' });
