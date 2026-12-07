// Headless check of web/dist/tsume.html. node tools/e2e-tsume.mjs [--shots]
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
const url = pathToFileURL(path.resolve('web/dist/tsume.html')).href;
const DATA = JSON.parse(fs.readFileSync('web/tsume.json', 'utf8'));
const shots = process.argv.includes('--shots');
const fails = []; const ok = (c, m) => { if (!c) fails.push(m); console.log(c ? '✓' : '✗', m); };
const b = await chromium.launch();
for (const [name, vp, scheme] of [['desktop', { width: 1100, height: 800 }, 'light'], ['mobile', { width: 375, height: 760 }, 'dark']]) {
  const p = await b.newPage({ viewport: vp, colorScheme: scheme }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(url); await p.evaluate(() => localStorage.clear()); await p.reload();
  // jump to puzzle 1 of ふつう
  await p.locator('#levels button').nth(1).click();
  const n = DATA.puzzles[1].length; const today = await p.evaluate(() => { const E = new Date(2026, 11, 7), d = new Date(); return Math.floor((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - E) / 864e5); });
  const idx = ((today % n) + n) % n; const P = DATA.puzzles[1][idx];
  ok((await p.locator('.stick').count()) === P.answer.length, `${name}: ${P.answer.length} composing sticks`);
  ok((await p.locator('.tile').count()) === P.answer.reduce((a, x) => a + x[2].length, 0), `${name}: tiles = hidden kana`);
  // wrong: put the answers in the wrong rows order (reverse letters of first word)
  const typeWord = async (w) => { for (const c of w) await p.locator('.tile:not([disabled])', { hasText: c }).first().click(); };
  const words = P.answer.map(a => a[2]);
  await typeWord([...words[0]].reverse().join('')); for (const w of words.slice(1)) await typeWord(w);
  ok((await p.locator('#msg').textContent()).length > 0 && await p.locator('#msg.ng').count() === 1, `${name}: wrong answer flagged`);
  if (shots) await p.screenshot({ path: `reports/tsume-${name}-wrong.png`, fullPage: true });
  await p.locator('#clear').click();
  ok((await p.locator('.tile:not([disabled])').count()) === words.join('').length, `${name}: clear returns all tiles`);
  // hint then solve
  await p.locator('#hint').click();
  ok((await p.locator('.box.hint').count()) === 1, `${name}: hint fixes one kana`);
  await typeWord(words[0].slice(1)); for (const w of words.slice(1)) await typeWord(w);
  ok(await p.locator('#msg.ok').count() === 1, `${name}: solved`);
  ok((await p.locator('#reveal ruby').count()) === words.length, `${name}: answer revealed with readings`);
  if (shots) await p.screenshot({ path: `reports/tsume-${name}-solved.png`, fullPage: true });
  await p.reload(); await p.locator('#levels button').nth(1).click();
  ok((await p.locator('#no').textContent()).includes('解いた'), `${name}: solved state remembered`);
  await p.locator('#next').click(); ok(!(await p.locator('#no').textContent()).includes('解いた'), `${name}: next puzzle loads`);
  ok(errs.length === 0, `${name}: no page errors ${errs.join('|')}`);
  await p.close();
}
await b.close();
if (fails.length) { console.log('FAILED', fails.length); process.exit(1); } else console.log('all passed');
