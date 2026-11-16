// Usage: node tools/shots.mjs [shot1 shot2 ...]   (expects `python3 -m http.server 8077 --directory web`)
import puppeteer from 'puppeteer-core';
const names = process.argv.slice(2).length ? process.argv.slice(2) : ['aerial', 'street', 'river', 'buckwold', 'traffic', 'tape', 'barrier', 'char', 'skate'];
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1280,720'] });
for (const n of names) {
  const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 720 });
  const logs = []; page.on('console', m => logs.push(m.type() + ': ' + m.text())); page.on('pageerror', e => logs.push('PAGEERR ' + e.message));
  const t0 = Date.now();
  await page.goto(`http://localhost:8077/index.html?shot=${n}&res=427x240`, { waitUntil: 'load', timeout: 120000 });
  try { await page.waitForFunction('window.__shotReady === true', { timeout: 240000, polling: 500 }); }
  catch (e) { console.log(n, 'TIMEOUT'); }
  await page.screenshot({ path: `shots/${n}.png` });
  console.log(n, ((Date.now() - t0) / 1000).toFixed(1) + 's', logs.filter(l => !l.startsWith('log')).slice(0, 8).join(' | '));
  await page.close();
}
await browser.close();
