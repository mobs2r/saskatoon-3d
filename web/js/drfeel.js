// DR: Dead Rising feel extras.
//  Transceiver calls: "Lloyd" in the mall security office rings your radio (DR1's Otis, minus the nagging). He tips you off about
//   waiting survivors, the current case, a combo card you don't know yet, or food. Get grabbed mid-call and the call drops; he
//   complains next time. Mall PA: inside a mall, a chime and an "Attention shoppers" line now and then. Kill tally on the watch.
const LINES = {
  hello: ['Lloyd here, security office.', 'It\'s Lloyd. You still breathing?', 'Lloyd again. Cameras picked you up.'],
  drop: ['Don\'t hang up on me! It\'s rude.', 'You cut me off last time. Anyway—', 'Hello? Okay, you\'re back.'],
  food: ['If you\'re hurting, any food court has Jones Soda and perogies.', 'Saskatoon berry pie heals more than you\'d think.'],
  bench: ['Every safe room has a workbench. Duct tape fixes everything.', 'Hold two items at a workbench. Hit B. Science.'],
  idle: ['Quiet on the cameras. Too quiet.', 'Mall\'s still got power. For now.', 'Somebody left the muzak on. Can\'t find the switch.'],
};
const PA = ['Attention shoppers: the mall will remain open. Please stay calm.', 'Will the owner of a beige Cavalcade please return to the lot.',
  'Attention shoppers: cleanup on every aisle.', 'Reminder: no running in the concourse.', 'Lost child at customer service. Please, anyone.',
  'The food court is open. Mostly.', 'Attention shoppers: today only, everything is free.'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export function installFeel({ P, L, MS, dr }) {
  const MD = window.__MODS; if (MD) { LINES.hello.push(...MD.lloyd.hello); LINES.idle.push(...MD.lloyd.idle); PA.push(...MD.pa); }   // DR T-6: mod radio/PA lines
  const SV = MS.S; SV.dr ??= {}; const K = SV.dr.feel ??= { kills: 0, calls: 0, dropped: false };
  const st = document.createElement('style'); st.textContent = `#drcall{position:fixed;right:18px;top:150px;width:300px;z-index:22;display:none;font:600 13px Questrial,sans-serif;color:#f4ecd8;background:rgba(10,14,12,.78);border:2px solid #7aff5a;border-radius:6px;padding:8px 10px;text-shadow:0 1px 2px #000;pointer-events:none}
#drcall b{color:#7aff5a;letter-spacing:1px;display:block;margin-bottom:3px}#drcall.drop{border-color:#ff7a5a}#drcall.drop b{color:#ff7a5a}
#drpa{position:fixed;left:50%;top:84px;transform:translateX(-50%);z-index:22;display:none;font:600 13px Questrial,sans-serif;color:#e8e0c8;background:rgba(0,0,0,.55);padding:5px 12px;border-radius:4px;text-shadow:0 1px 2px #000;pointer-events:none}
#drkills{margin-top:3px;color:#f4ecd8}#drkills b{color:#ff7a5a}`; document.head.appendChild(st);
  const box = document.createElement('div'); box.id = 'drcall'; document.body.appendChild(box);
  const pa = document.createElement('div'); pa.id = 'drpa'; document.body.appendChild(pa);
  const kl = document.createElement('div'); kl.id = 'drkills'; document.getElementById('drwatch')?.appendChild(kl);
  let ac = null; const tone = (fs, dur = 0.12, gap = 0.16, vol = 0.05) => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); const t0 = ac.currentTime;
    fs.forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(vol, t0 + i * gap); g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * gap + dur); o.connect(g); g.connect(ac.destination); o.start(t0 + i * gap); o.stop(t0 + i * gap + dur + 0.02); }); } catch (e) { } };
  const api = { K, get call() { return call; } };
  let call = null, paT = 0, nextCall = 75, nextPA = 25, seen = new WeakSet(), kt = 0;
  function tip() { const esc = dr.esc?.list || [], w = esc.filter(s => s.state === 'idle').sort((a, b) => a.due - b.due)[0], g = esc.find(s => s.state === 'grabbed');
    if (g) return `${g.name.split(' ')[0]} is being grabbed! Get over there!`;
    const cur = dr.extras?.cur; const R = window.__REG?.combos || [], kn = new Set(dr.D?.cards || []), un = R.filter(c => !kn.has(c.id));
    const opts = [];
    if (w) opts.push(`Camera shows ${w.name} hiding in ${w.m.spec.name || w.m.spec.id}. Doesn't look good.`);
    if (cur) opts.push(`Case ${cur.id}: ${cur.txt.toLowerCase()}. Clock's ticking.`);
    if (un.length) { const c = pick(un), ing = (c.ing || []).map(a => a[0]); opts.push(`Heard ${ing.join(' + ')} makes a ${c.name}. Try it at a workbench.`); }
    if ((L.hp ?? 100) < 50) opts.push(pick(LINES.food));
    const mt = window.__MODS?.lloyd?.tips; if (mt?.length) opts.push(pick(mt));
    opts.push(pick(LINES.bench), pick(LINES.idle)); return opts[0] && Math.random() < 0.75 ? opts[0] : pick(opts); }
  function ring() { const lead = K.dropped ? pick(LINES.drop) : pick(LINES.hello); K.dropped = false; K.calls++;
    call = { t: 0, dur: 7, text: lead + ' ' + tip() }; box.className = ''; box.innerHTML = `<b>📻 LLOYD · SECURITY</b>${call.text}`; box.style.display = 'block'; tone([880, 660, 880, 660], 0.1, 0.13); }
  function drop() { K.dropped = true; box.className = 'drop'; box.innerHTML = '<b>📻 CALL DROPPED</b>…'; call.t = call.dur - 1.2; tone([300], 0.25); }
  api.ring = ring; api.drop = drop;
  function tick(dt) { if (MS.blocking) return;
    // kill tally (every zombie that drops dead, whoever did it)
    if ((kt += dt) > 0.25) { kt = 0; for (const z of L.zombies) { const u = z.userData; if (u.dead && !seen.has(z)) { seen.add(z); K.kills++; } } kl.innerHTML = `ZOMBIES KILLED <b>${K.kills.toLocaleString('en-CA')}</b>`; }
    if (call) { call.t += dt; if (P.grabbed && !K.dropped && call.t < call.dur - 1.2) drop(); if (call.t > call.dur) { call = null; box.style.display = 'none'; } }
    else if ((nextCall -= dt) <= 0 && !P.grabbed && !['cine', 'fight'].includes(dr.boss?.state)) { nextCall = 150 + Math.random() * 120; ring(); }
    if (paT > 0 && (paT -= dt) <= 0) pa.style.display = 'none';
    const inMall = window.__MALLS?.groupAt?.(P.p.x, P.p.y);
    if (inMall && !P.driving) { if ((nextPA -= dt) <= 0) { nextPA = 60 + Math.random() * 60; tone([784, 988, 1175], 0.35, 0.28, 0.035); pa.textContent = '🔔 ' + pick(PA); pa.style.display = 'block'; paT = 6; } }
    else nextPA = Math.max(nextPA, 12); }
  (window.__TICKS ||= []).push(tick); return api;
}
