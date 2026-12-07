/* global EXAMPLES */
(() => {
  const KANA = 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん';
  // 五十音表 (columns right to left): null = empty slot
  const TABLE = ['あいうえお', 'かきくけこ', 'さしすせそ', 'たちつてと', 'なにぬねの', 'はひふへほ', 'まみむめも', 'や_ゆ_よ', 'らりるれろ', 'わ___を', 'ん____'];
  const $ = id => document.getElementById(id);
  const poem = $('poem'), grid = $('grid');
  const src = $('worker-src').textContent.trim();
  const worker = src ? new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))) : new Worker('worker.js');
  let reqId = 0, seed = 1, state = null, selected = null, timer = 0;

  const cells = {};
  for (const col of TABLE) for (const c of col) {
    const b = document.createElement('button');
    b.className = 'cell'; b.type = 'button';
    if (c === '_') { b.classList.add('void'); b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); }
    else { b.textContent = c; b.dataset.k = c; cells[c] = b; b.addEventListener('click', () => openWords(c)); }
    grid.appendChild(b);
  }

  function request() {
    clearTimeout(timer);
    timer = setTimeout(() => { worker.postMessage({ type: 'state', id: ++reqId, text: poem.value, seed }); if (selected) askWords(selected); }, 120);
    try { localStorage.setItem('iroha-poem', poem.value); } catch (e) { /* private mode */ }
  }
  function askWords(k) { worker.postMessage({ type: 'words', id: reqId, text: poem.value, kana: k }); }

  function insert(text) {
    const v = poem.value, needSpace = v && !/[\s　]$/.test(v);
    poem.value = v + (needSpace ? ' ' : '') + text;
    poem.focus(); poem.selectionStart = poem.selectionEnd = poem.value.length;
    request();
  }

  function chip(w, dead) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip' + (dead ? ' dead' : '');
    const same = w.w === w.r;
    b.innerHTML = `<span class="w"></span>${same ? '' : '<span class="r"></span>'}`;
    b.querySelector('.w').textContent = w.w; if (!same) b.querySelector('.r').textContent = w.r;
    b.title = dead ? 'これを使うと残りが埋まりません' : '原稿に足す';
    b.addEventListener('click', () => insert(w.form ? w.w : w.r));
    return b;
  }

  function render(s) {
    state = s;
    const st = $('status'), msg = $('msg');
    st.className = 'status ' + s.status;
    $('left').textContent = s.left;
    const lead = '字のこっています。';
    if (s.status === 'done') { $('left').textContent = '46'; msg.textContent = '字すべてを一度ずつ。完成です'; }
    else if (s.status === 'dup') msg.textContent = lead + s.dup.map(c => `「${c}」`).join('') + 'が重なっています';
    else if (s.status === 'stuck') msg.textContent = lead + (s.zero.length ? s.zero.map(c => `「${c}」`).join('') + 'を使える言葉がもうありません。言葉をひとつ入れかえてください' : 'このままでは残りが言葉になりません。言葉をひとつ入れかえてください');
    else if (s.status === 'open') msg.textContent = s.left === 46 ? '字のこっています' : lead + 'まだ完成できます';
    else msg.textContent = lead;

    for (const c of KANA) {
      const el = cells[c], i = KANA.indexOf(c), n = s.count[i], fit = s.counts[i];
      el.className = 'cell ' + (n === 0 ? 'left' : n > 1 ? 'dup' : 'used') + (c === selected ? ' sel' : '');
      if (n === 0 && fit === 0) el.classList.add('zero');
      else if (n === 0 && fit > 0 && fit <= 5) { el.classList.add('low'); el.dataset.n = fit; }
      el.setAttribute('aria-label', c + (n === 0 ? ' のこり' : n > 1 ? ` ${n}回` : ' 使用済み'));
    }

    if (selected && s.count[KANA.indexOf(selected)] !== 0) closeWords();
    const box = $('covers'); box.textContent = '';
    $('suggest').hidden = !(s.covers && s.covers.length);
    for (const cover of s.covers || []) {
      const row = document.createElement('div'); row.className = 'cover';
      const ul = document.createElement('div'); ul.className = 'chips';
      for (const w of cover) ul.appendChild(chip(w));
      const all = document.createElement('button'); all.type = 'button'; all.className = 'btn add-all'; all.textContent = 'まとめて足す';
      all.addEventListener('click', () => insert(cover.map(w => w.form ? w.w : w.r).join(' ')));
      ul.appendChild(all); row.appendChild(ul); box.appendChild(row);
    }
  }

  function openWords(k) {
    if (!state || state.count[KANA.indexOf(k)] !== 0) return;
    selected = k; $('words').hidden = false; $('words-title').textContent = `「${k}」を使う言葉`;
    $('word-list').innerHTML = '<li class="empty">さがしています</li>';
    for (const c in cells) cells[c].classList.toggle('sel', c === k);
    askWords(k);
  }
  function closeWords() { selected = null; $('words').hidden = true; for (const c in cells) cells[c].classList.remove('sel'); }

  worker.onmessage = ({ data }) => {
    if (data.type === 'state' && data.id === reqId) render(data);
    if (data.type === 'words' && data.kana === selected) {
      const ul = $('word-list'); ul.textContent = '';
      if (!data.list.length) { ul.innerHTML = '<li class="empty">残りの字だけでは作れません</li>'; return; }
      for (const w of data.list) { const li = document.createElement('li'); li.appendChild(chip(w, w.ok === false)); ul.appendChild(li); }
    }
  };

  poem.addEventListener('input', request);
  $('again').addEventListener('click', () => { seed++; request(); });
  $('close-words').addEventListener('click', closeWords);

  const sel = $('examples');
  (typeof EXAMPLES !== 'undefined' ? EXAMPLES : []).forEach((e, i) => { const o = document.createElement('option'); o.value = i; o.textContent = e.title; sel.appendChild(o); });
  sel.addEventListener('change', () => { if (sel.value === '') return; poem.value = EXAMPLES[sel.value].text; sel.value = ''; closeWords(); request(); });

  try { poem.value = localStorage.getItem('iroha-poem') || ''; } catch (e) { /* ignore */ }
  request();
})();
