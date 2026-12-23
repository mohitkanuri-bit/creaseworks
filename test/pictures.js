/* Redraws the small pictures of planes, add-ons and stickers in img/.
 * Run it after changing a model: node test/pictures.js (needs Playwright). */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await browser.newPage();
  await page.route(/js\/(app|play)\.js$/, r => r.fulfill({ body: '' })); await page.goto(`file://${path.join(root, 'index.html')}`, { waitUntil: 'load' });
  const names = await page.evaluate(() => [...Game.PRIZES.flatMap(p => [`plane:${p.id}`, ...Game.paintsOf(p.id).map(c => `plane:${p.id}:${c}`)]), ...Game.GEAR.map(g => `gear:${g.id}`), ...Object.keys(Game.SPOTS).map(s => `spot:${s}`)]), only = process.argv.slice(2);
  for (const n of names) if (!only.length || only.includes(n)) fs.writeFileSync(path.join(root, 'img', `${n.replaceAll(':', '-')}.webp`), Buffer.from((await page.evaluate(n => Stage.pictures([n])[0], n)).split(',')[1], 'base64'));
  await browser.close();
})();
