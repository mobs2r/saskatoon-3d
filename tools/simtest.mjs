// Deterministic logic test (no realtime rendering needed): drives Player via window.__sim at 60 Hz.
import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage(); await page.setViewport({ width: 320, height: 180 });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto('http://localhost:8077/index.html?res=106x60', { waitUntil: 'load' });
await page.waitForFunction('window.__sim', { timeout: 200000 });
const out = await page.evaluate(() => {
  const p = window.__player, S = window.__S, log = []; const st = l => log.push(`${l}: (${p.p.x.toFixed(1)},${p.p.y.toFixed(1)}) z=${p.z.toFixed(2)} ${p.mode}/${p.sub} v=${p.v.toFixed(2)} combo=[${p.combo.join('+')}] score=${p.score} msg=${p.msgT > 0 ? p.msg : ''}`);
  const key = (c, on) => { if (on) { p.keys.add(c); p.onKey(c); } else { p.keys.delete(c); if (c === 'Space') p.release(); } };
  st('spawn'); key('KeyW', 1); __sim(2); key('KeyW', 0); st('walk 2s');
  key('ShiftLeft', 1); key('KeyW', 1); __sim(2); key('KeyW', 0); key('ShiftLeft', 0); st('run 2s');
  key('KeyE', 1); key('KeyE', 0); key('KeyW', 1); __sim(3); st('skate push 3s');
  key('Space', 1); __sim(0.25); key('Space', 0); __sim(0.1); key('KeyJ', 1); key('KeyJ', 0); __sim(0.15); st('ollie+kickflip');
  __sim(1.2); key('KeyW', 0); st('landed'); __sim(0.6); st('combo banked');
  // grind: drop onto nearest long curb
  let best; for (const [k, pts] of S.grind) { if (k !== 'curb' || pts.length < 5) continue; const d = Math.hypot(pts[0][0] - p.p.x, pts[0][1] - p.p.y); if (!best || d < best.d) best = { d, pts }; }
  const [a, b] = best.pts; p.p.x = a[0] + (b[0] - a[0]) * 0.2; p.p.y = a[1] + (b[1] - a[1]) * 0.2; p.yaw = Math.atan2(b[1] - a[1], b[0] - a[0]);
  p.z = p.W.ground.at(p.p.x, p.p.y) + 0.9; p.vz = 0; p.v = 5; p.sub = 'air'; p.trick = null;
  __sim(0.35); st('grind start'); __sim(1.0); st('grinding 1s'); key('Space', 1); key('Space', 0); __sim(1.2); st('ollie out + land'); __sim(0.6); st('banked');
  // bench grind (real OSM bench)
  const bn = S.grind.find(g => g[0] === 'bench'); const [c, d] = bn[1];
  p.p.x = c[0] - (d[0] - c[0]) * 0.5; p.p.y = c[1] - (d[1] - c[1]) * 0.5; p.yaw = Math.atan2(d[1] - c[1], d[0] - c[0]); p.z = p.W.ground.at(p.p.x, p.p.y) + 1.1; p.vz = 0; p.v = 4; p.sub = 'air';
  __sim(0.4); st('bench'); __sim(1.5); st('bench end');
  // Buckwold block: try to walk up the closed 8th St ramp
  const br = S.barriers.find(x => x.t === 'jersey'); p.mode = 'walk'; p.sub = 'ground'; p.p.x = br.x; p.p.y = br.y - 12; p.z = p.W.ground.at(p.p.x, p.p.y);
  key('KeyW', 1); __sim(8); key('KeyW', 0); st(`walk at barrier (${br.x},${br.y}) north 8s`);
  const tp = S.tapes[0]; p.p.x = tp.x; p.p.y = tp.y - 8; p.z = p.W.ground.at(p.p.x, p.p.y); key('KeyW', 1); __sim(6); key('KeyW', 0); st(`walk into tape (${tp.x},${tp.y})`);
  return log;
});
console.log(out.join('\n')); console.log('errors', errs); await browser.close();
