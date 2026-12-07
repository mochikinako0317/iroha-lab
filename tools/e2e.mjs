// Headless check of web/dist/index.html: typing, status, case, word panel, suggestions, completion.
// node tools/e2e.mjs [--shots]
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const url = pathToFileURL(path.resolve('web/dist/index.html')).href;
const shots = process.argv.includes('--shots');
const browser = await chromium.launch();
const fails = []; const ok = (c, m) => { if (!c) fails.push(m); console.log(c ? '✓' : '✗', m); };
for (const [name, vp, scheme] of [['desktop', { width: 1280, height: 860 }, 'light'], ['mobile', { width: 390, height: 844 }, 'dark']]) {
  const page = await browser.newPage({ viewport: vp, colorScheme: scheme });
  const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await page.goto(url);
  const msg = () => page.locator('#msg').textContent();
  await page.waitForFunction(() => document.querySelector('.cell.left'));
  ok((await page.locator('.cell.left').count()) === 46, `${name}: 46 kana in the case at start`);
  await page.fill('#poem', 'いろはにほへと ちりぬるを');
  await page.waitForFunction(() => document.getElementById('left').textContent === '34');
  ok((await msg()).includes('まだ完成できます'), `${name}: open status after 12 kana`);
  ok((await page.locator('#covers .cover').count()) >= 3, `${name}: suggestions shown`);
  if (shots) await page.waitForTimeout(400), await page.screenshot({ path: `reports/shot-${name}-open.png`, fullPage: true });
  // duplicate
  await page.fill('#poem', 'いろはにほへと ちりぬるを いか');
  await page.waitForFunction(() => document.getElementById('status').classList.contains('dup'));
  ok((await msg()).includes('「い」'), `${name}: duplicate い reported`);
  ok((await page.locator('.cell.dup').count()) === 1, `${name}: one red-circled cell`);
  // stuck: use every word that could hold ぬ? simpler: leave only を+ぬ+... construct via known dead end
  await page.fill('#poem', 'あいうえお かきくけこ さしすせそ たちつてと なにねの はひふへほ まみむめも やゆよ らりるれろ わ ん');
  await page.waitForFunction(() => document.getElementById('status').classList.contains('stuck'));
  ok((await msg()).includes('「ぬ」'), `${name}: stuck on ぬ (only ぬ,を left; no word 'ぬを')`);
  // word panel
  await page.fill('#poem', 'いろはにほへと ちりるを');
  await page.waitForFunction(() => document.getElementById('left').textContent === '35');
  await page.locator('.cell[data-k="ぬ"]').click();
  await page.waitForFunction(() => document.querySelectorAll('#word-list .chip').length > 0);
  const n0 = await page.locator('#word-list .chip').count();
  ok(n0 > 3, `${name}: word panel lists ${n0} words with ぬ`);
  await page.locator('#word-list .chip:not(.dead)').first().click();
  await page.waitForFunction(() => +document.getElementById('left').textContent < 35);
  ok(await page.locator('.cell[data-k="ぬ"]').evaluate(e => e.classList.contains('used')), `${name}: tapping a word inserts it`);
  // complete with a suggestion
  await page.locator('#covers .add-all').first().click();
  await page.waitForFunction(() => document.getElementById('status').classList.contains('done'));
  ok((await msg()).includes('完成'), `${name}: suggestion completes the poem`);
  if (shots) await page.waitForTimeout(400), await page.screenshot({ path: `reports/shot-${name}-done.png`, fullPage: true });
  // examples & reload persistence
  const nEx = await page.locator('#examples option').count();
  if (nEx > 1) { await page.selectOption('#examples', '0'); await page.waitForFunction(() => document.getElementById('status').classList.contains('done')); ok(true, `${name}: example 0 is a complete pangram`); }
  await page.reload(); await page.waitForFunction(() => document.querySelector('#poem').value.length > 0);
  ok(true, `${name}: poem kept after reload`);
  ok(errors.length === 0, `${name}: no console errors ${errors.join('|')}`);
  await page.close();
}
await browser.close();
if (fails.length) { console.log('FAILED', fails.length); process.exit(1); } else console.log('all passed');
