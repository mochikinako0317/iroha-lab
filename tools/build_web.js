// Build web/dist/index.html (single file, works offline from file://).
// node tools/build_web.js
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const lex = JSON.parse(read('data/lexicon.json'));
// one row per kana string: keep the commonest surface
const best = new Map();
for (const w of lex) { const o = best.get(w.k + '|' + w.w); if (!o || o.s > w.s) best.set(w.k + '|' + w.w, w); }
const rows = [...best.values()].map(w => w.b ? [w.k, w.w, w.r, w.s, w.p, w.b] : [w.k, w.w, w.r, w.s, w.p]);
const worker = read('src/iroha.js') + '\nconst LEXICON=' + JSON.stringify(rows) + ';\n' + read('web/worker.js');
if (worker.includes('</script')) throw new Error('worker source contains </script');
const examples = fs.existsSync(path.join(root, 'web/examples.json')) ? read('web/examples.json') : '[]';
let html = read('web/template.html');
html = html.replace('/*WORKER*/', () => worker).replace('/*EXAMPLES*/', () => 'const EXAMPLES=' + examples + ';').replace('/*APP*/', () => read('web/app.js'));
fs.mkdirSync(path.join(root, 'web/dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'web/dist/index.html'), html);
// split build for hosting: page + worker.js (solver and word list)
fs.mkdirSync(path.join(root, 'web/dist/split'), { recursive: true });
fs.writeFileSync(path.join(root, 'web/dist/split/index.html'), html.replace(worker, ''));
fs.writeFileSync(path.join(root, 'web/dist/split/worker.js'), worker);
console.log('web/dist/index.html', (html.length / 1024).toFixed(0), 'KB,', rows.length, 'words');
