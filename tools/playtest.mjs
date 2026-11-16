import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage(); await page.setViewport({ width: 640, height: 360 });
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await page.goto('http://localhost:8077/index.html?res=213x120', { waitUntil: 'load' });
await page.waitForFunction('window.__player', { timeout: 200000 });
const st = () => page.evaluate(() => { const p = window.__player; return { x: +p.p.x.toFixed(1), y: +p.p.y.toFixed(1), z: +p.z.toFixed(2), mode: p.mode, sub: p.sub, v: +p.v.toFixed(2), combo: p.combo.join('+'), score: p.score, msg: p.msg }; });
const wait = ms => new Promise(r => setTimeout(r, ms));
console.log('start', await st());
await page.keyboard.down('KeyW'); await wait(2500); await page.keyboard.up('KeyW'); console.log('walked', await st());
await page.keyboard.press('KeyE'); await page.keyboard.down('KeyW'); await wait(3000); console.log('skating', await st());
await page.keyboard.down('Space'); await wait(300); await page.keyboard.up('Space'); await wait(150); await page.keyboard.press('KeyJ'); await wait(150); console.log('air', await st());
await wait(1500); await page.keyboard.up('KeyW'); console.log('landed', await st());
// grind test: place player above a curb, heading along it
const g = await page.evaluate(() => { const S = window.__S, p = window.__player; let best;
  for (const [k, pts] of S.grind) { if (k !== 'curb' || pts.length < 4) continue; const [a, b] = pts; const d = Math.hypot(a[0] - p.p.x, a[1] - p.p.y); if (!best || d < best.d) best = { d, a, b }; }
  const { a, b } = best; p.p.x = a[0]; p.p.y = a[1]; p.yaw = Math.atan2(b[1] - a[1], b[0] - a[0]); p.z = p.W.ground.at(a[0], a[1]) + 0.8; p.vz = 0; p.v = 5; p.sub = 'air'; p.mode = 'skate'; return best; });
await wait(400); console.log('grind?', await st()); await wait(800); console.log('grind2', await st());
await page.keyboard.press('Space'); await wait(1500); console.log('after', await st());
await page.screenshot({ path: 'shots/_playtest.png' });
console.log('errors', errs.slice(0, 5)); await browser.close();
