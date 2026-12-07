// m73f CO-OP (2–4 players). Off unless the URL has ?coop=ROOM (optional &name=Rider, &coopsrv=wss://host/ws).
// Talks to the separate exhibit-coop relay service (coop/server.js). The first player in a room is the HOST.
//  · Everyone sees everyone: a rigged survivor ghost per peer with a floating name tag, smoothed (100 ms interpolation buffer),
//    a skateboard under their feet when they're skating, hidden while they're inside an interior.
//  · Shared crime events: a peer taking turf / buying a business / finishing a raid pops up for the whole room.
//  · Room chat: Y opens a one-line box (Enter sends, Esc cancels); last 5 lines bottom-left.
//  · Host authority: the host's world clock is the room's clock (guests follow it), and the relay only accepts zombie snapshots (zs) from the host.
//  · ZOMBIE SYNC (host-authoritative, 8 Hz; m73h, widened in m73i): the host numbers its live zombies (cid) within 120 m of any player — ambient/census zombies, mall piles
//    and the host's MISSION zombies — and sends x/y/yaw/dead/crawl/staggered/kind. Guests drop their own ambient zombies (while the host is within ~130 m) and mirror the host's
//    as proxies in Life.zombies (normal AI, so they chase and bite the guest locally; a spring pulls them to the host's position — hard when not chasing, soft when chasing).
//    A guest's kill is sent to the host ({t:'hit', cid}); a NON-LETHAL hit (flinch / knock-down) is sent as {t:'hit', cid, k:'f'} and the host staggers the real one, whose
//    stagger flag the other guests then play. Essential mission targets are visible to guests but only their owner can kill them (canon). The host's zombies also hunt the nearest ghost.
//    Limits: the scripted horde walls (bridge damage zones) are deterministic world features, not zombie objects, so they are not mirrored; a census agent killed on the host
//    stays in the guest's far instanced crowd; keep within ~110 m of the host (beyond ~130 m both of you simply play your own zombies).
import * as THREE from 'three';
import { V } from './world.js';
import { makePerson } from './life.js';
import { reactHit, reacting } from './npc.js';

const DEFAULT_SRV = 'wss://exhibit-coop-production.up.railway.app/ws';
export function installCoop(CL) {
  const Q = new URLSearchParams(location.search); const room = Q.get('coop'); if (!room) return null;
  const { P, scene, ground, DAY } = CL; const name = (Q.get('name') || localStorage.getItem('exhibit_name') || 'Survivor').slice(0, 20);
  const srv = Q.get('coopsrv') || DEFAULT_SRV;
  const hud = document.createElement('div'); hud.style.cssText = 'position:fixed;left:18px;top:236px;z-index:21;font:13px Questrial,sans-serif;letter-spacing:1.5px;color:#cfe8c8;text-shadow:1px 1px 0 #000;pointer-events:none';
  const chatBox = document.createElement('div'); chatBox.style.cssText = 'position:fixed;left:18px;bottom:200px;z-index:21;font:14px Questrial,sans-serif;color:#f0e6d0;text-shadow:1px 1px 0 #000;pointer-events:none;max-width:420px';
  const input = document.createElement('input'); input.maxLength = 140; input.style.cssText = 'position:fixed;left:18px;bottom:170px;z-index:30;width:360px;font:14px Questrial,sans-serif;background:rgba(10,10,10,.8);color:#fff;border:1px solid #c8a040;padding:4px 8px;display:none';
  document.body.append(hud, chatBox, input);
  const lines = []; const say = (s, c = '#f0e6d0') => { lines.push([s, c, Date.now()]); while (lines.length > 5) lines.shift(); chatBox.innerHTML = lines.map(([s, c]) => `<div style="color:${c}">${s.replace(/[<>&]/g, '')}</div>`).join(''); };
  const life = CL.life; const prox = new Map(); const ZS = { sent: 0, recv: 0, hits: 0, applied: 0, msn: 0, rx: 0, flinch: 0, refused: 0 }; let cidN = 0, zsT = 0, zsGone = 0, lastRx = 0; const ZRAD = 120;
  const evs = []; const peers = new Map(); let ws = null, me = 0, host = 0, sendT = 0, retry = 1000, status = 'connecting';
  if (life && !life.killZombie.__coop) { const kz0 = life.killZombie.bind(life); life.killZombie = function (z, by, from, power) { const u = z?.userData; if (u?.cpEss && by !== 'coop') { try { reactHit(z, from?.x ?? P.p.x, from?.y ?? P.p.y, 1.1, false); } catch { } return; } return kz0(z, by, from, power); }; life.killZombie.__coop = true; }   // a guest can't kill the host's essential mission targets (canon: only the player who owns the mission can)
  const tag = (txt) => { const c = document.createElement('canvas'); c.width = 256; c.height = 48; const g = c.getContext('2d'); g.font = 'bold 26px Questrial, sans-serif'; g.textAlign = 'center';
    g.lineWidth = 5; g.strokeStyle = '#000'; g.strokeText(txt, 128, 34); g.fillStyle = '#bff0a8'; g.fillText(txt, 128, 34);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true })); s.scale.set(1.6, 0.3, 1); s.position.y = 2.25; s.renderOrder = 20; return s; };
  function peer(id, nm) { let p = peers.get(id); if (p) return p;
    const g = makePerson({ coat: 0x2a5a3a, backpack: true, hat: false }); g.userData.alwaysAnim = true; g.add(tag(nm || 'Survivor'));
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.04, 0.22), new THREE.MeshLambertMaterial({ color: 0x8a3020 })); board.position.y = 0.06; board.visible = false; g.add(board);
    g.visible = false; scene.add(g); p = { id, name: nm, g, board, buf: [] }; peers.set(id, p); return p; }
  function drop(id) { const p = peers.get(id); if (!p) return; scene.remove(p.g); peers.delete(id); }
  const tx = (o) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };
  function connect() {
    status = 'connecting'; try { ws = new WebSocket(`${srv}?room=${encodeURIComponent(room)}&name=${encodeURIComponent(name)}`); } catch { setTimeout(connect, retry = Math.min(15000, retry * 2)); return; }
    ws.onopen = () => { retry = 1000; status = 'online'; };
    ws.onclose = () => { status = 'offline — retrying'; adopt(); for (const id of [...peers.keys()]) drop(id); setTimeout(connect, retry = Math.min(15000, retry * 2)); };
    ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } lastRx = Date.now();
      if (m.t === 'hello') { me = m.id; host = m.host; for (const q of m.peers) peer(q.id, q.name); say(`Joined co-op room ${m.room} (${m.peers.length + 1}/4)${host === me ? ' — you are the host' : ''}`, '#bff0a8'); }
      else if (m.t === 'full') { status = 'room full (4/4)'; ws.onclose = null; ws.close(); say('That co-op room is full (4 players)', '#ff8060'); }
      else if (m.t === 'join') { peer(m.id, m.name); say(`${m.name} joined`, '#bff0a8'); }
      else if (m.t === 'leave') { const p = peers.get(m.id); say(`${p?.name || 'A survivor'} left`, '#c8b080'); drop(m.id); }
      else if (m.t === 'host') { host = m.id; if (host === me) adopt(); say(host === me ? 'You are now the host' : `${peers.get(host)?.name || 'Someone'} is now the host`, '#c8b080'); }
      else if (m.t === 'st') { const p = peer(m.from, m.n); p.buf.push({ ...m, at: Date.now() }); if (p.buf.length > 8) p.buf.shift();
        if (m.from === host && host !== me && DAY && typeof m.h === 'number' && Math.abs(((m.h - DAY.h + 36) % 24) - 12) < 11.9) DAY.set(m.h); }   // follow the host's clock if we drift > 6 min
      else if (m.t === 'zs') { if (m.from === host && host !== me && Array.isArray(m.z)) applyZs(m.z); }
      else if (m.t === 'hit') { if (host === me && life) { const z = life.zombies.find(q => q.userData.cid === m.cid) || (CL.MS?.zombies || []).find(q => q.userData.cid === m.cid); const u = z?.userData;
        if (z && !u.dead) { const fx = Number.isFinite(m.x) ? m.x : u.x - 1, fy = Number.isFinite(m.y) ? m.y : u.y;
          if (m.k === 'f') { ZS.flinch++; try { reactHit(z, fx, fy, 0.6, false); } catch { } }
          else if (u.essential && u.spawn) { ZS.refused++; try { reactHit(z, fx, fy, 1.0, false); } catch { } }
          else { ZS.hits++; life.killZombie(z, 'coop', { x: u.x - 1, y: u.y }, 1.4); } } } }
      else if (m.t === 'chat') { say(`${m.from === me ? name : peers.get(m.from)?.name || '?'}: ${m.s}`); }
      else if (m.t === 'ev') { const p = peers.get(m.from); evs.push(`${p?.name || 'Your crew'}: ${String(m.s || '').slice(0, 80)}`); CL.pop(`${p?.name || 'Your crew'}: ${String(m.s || '').slice(0, 80)}`, '#bff0a8'); }
    };
  }
  connect();
  // ---------- m73h zombie sync ----------
  const isGuest = () => !!me && host !== me && status === 'online';
  function adopt() { for (const z of prox.values()) { const u = z.userData; if (u.cp != null) { u.cid = u.cp; u.cp = null; u.cpT = null; } } prox.clear(); }   // host handover / offline: the proxies become ordinary zombies
  function applyZs(list) { const now = Date.now(); ZS.recv++; ZS.lastAt = now; if (!life) return;
    for (const [cid, x, y, yaw, dead, crawl, rx, kd] of list) { let z = prox.get(cid);
      if (!z || !life.zombies.includes(z)) { if (dead) continue; z = life.spawnAt(x, y); const u = z.userData; u.cp = cid; u.ambient = true; if (crawl) u.crawl = true; if (kd) { u.cpMsn = true; if (kd === 2) u.cpEss = true; ZS.msn++; } prox.set(cid, z); ZS.applied++; }
      const u = z.userData; u.cpSeen = now; u.cpT = [x, y, yaw];
      if (dead && !u.dead) life.killZombie(z, 'coop', { x: u.x - Math.cos(yaw), y: u.y - Math.sin(yaw) }, 1.2);
      else if (rx && !u.dead && !reacting(u) && now - (u.cpRxApplied || 0) > 1200 && now - (u.cpRxSent || 0) > 1500) { u.cpRxApplied = now; ZS.rx++; reactHit(z, x - Math.cos(yaw), y - Math.sin(yaw), 0.5, false); } } }   // the host staggered it: play it here too
  function zombieSync(dt, now) {
    if (!life) return;
    if (isGuest()) {
      const hb = peers.get(host)?.buf, hl = hb?.[hb.length - 1]; const hostNear = !hl || hl.in || Math.hypot(hl.x - P.p.x, hl.y - P.p.y) < 130; ZS.hostNear = hostNear;   // far from the host: it has no zombies here, so play your own
      if (hostNear) for (let i = life.zombies.length - 1; i >= 0; i--) { const z = life.zombies[i], u = z.userData; if (u.cp == null && !u.dead && u.ambient) { scene.remove(z); life.zombies.splice(i, 1); } }   // our own ambient/census zombies make way for the host's
      for (const [cid, z] of prox) { const u = z.userData;
        if (!life.zombies.includes(z)) { prox.delete(cid); continue; }
        if (u.dead) { if (!u.cpSent) { u.cpSent = true; tx({ t: 'hit', cid }); } continue; }   // we killed it: tell the host
        { const rxn = reacting(u); if (rxn && !u.cpRx) { u.cpRx = true; if (now - (u.cpRxApplied || 0) > 1200) { u.cpRxSent = now; tx({ t: 'hit', cid, k: 'f', x: +P.p.x.toFixed(1), y: +P.p.y.toFixed(1) }); } } else if (!rxn) u.cpRx = false; }   // a non-lethal hit (flinch / knock-down): the host staggers the real one
        if ((ZS.lastAt || now) - (u.cpSeen || now) > 1500 || now - (ZS.lastAt || now) > 8000) { scene.remove(z); life.zombies.splice(life.zombies.indexOf(z), 1); prox.delete(cid); continue; }   // the host stopped listing it (walked off / despawned)
        const T = u.cpT; if (!T) continue; const ex = T[0] - u.x, ey = T[1] - u.y, err = Math.hypot(ex, ey), chasing = Math.hypot(P.p.x - u.x, P.p.y - u.y) < (u.aggro || 13);
        const k = err > 14 ? 1 : chasing ? (err > 6 ? 0.25 : 0.02) : 1 - Math.exp(-dt * 8); u.x += ex * k; u.y += ey * k; } }
    else if (me && host === me) {
      const pts = [[P.p.x, P.p.y]]; for (const p of peers.values()) { const b = p.buf[p.buf.length - 1]; if (b && !b.in && (lastRx || now) - b.at < 2500 && now - (lastRx || now) < 8000) pts.push([b.x, b.y]); }
      // the host's zombies hunt the nearest ghost too (Life's own AI only knows the host)
      if (pts.length > 1) for (const z of life.zombies) { const u = z.userData; if (u.dead || u.cp != null || !u.ambient) continue; const dh = Math.hypot(P.p.x - u.x, P.p.y - u.y); if (dh < (u.aggro || 13) * 1.25) continue;
        let bd = 14, tx2 = null, ty2 = null; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - u.x, pts[i][1] - u.y); if (d < bd) { bd = d; tx2 = pts[i][0]; ty2 = pts[i][1]; } }
        if (tx2 != null && bd > 0.9) { const sp = (u.speed || 0.8) * dt * 1.1, q = { x: u.x + (tx2 - u.x) / bd * sp, y: u.y + (ty2 - u.y) / bd * sp }; life.col.resolve(q, 0.3, life.ground.at(q.x, q.y), 0.4); u.x = q.x; u.y = q.y; z.rotation.y = Math.atan2(ty2 - u.y, tx2 - u.x); z.position.copy(V(u.x, u.y, life.ground.at(u.x, u.y))); } }
      if (peers.size && (zsT -= dt) <= 0) { zsT = 0.125; const list = [];
        const src = life.zombies.concat((CL.MS?.zombies || []).filter(q => !life.zombies.includes(q)));   // + the host's mission zombies
        for (const z of src) { const u = z.userData, msn = !life.zombies.includes(z); if (u.cp != null || u.static || !(msn ? isFinite(u.x) : u.ambient)) continue; let md = 1e9; for (const [x, y] of pts) md = Math.min(md, Math.hypot(u.x - x, u.y - y)); if (md > ZRAD) continue;
          if (u.dead) { u.cdT ??= now; if (now - u.cdT > 4000) continue; } u.cid ??= me * 100000 + (++cidN);
          list.push([u.cid, +u.x.toFixed(2), +u.y.toFixed(2), +z.rotation.y.toFixed(2), u.dead ? 1 : 0, u.crawl ? 1 : 0, !u.dead && reacting(u) ? 1 : 0, msn ? (u.essential ? 2 : 1) : 0, md]); }
        list.sort((a, b) => a[8] - b[8]); const out = list.slice(0, 56).map(a => a.slice(0, 8)); tx({ t: 'zs', z: out }); ZS.sent++; ZS.listed = out.length; } }
  }
  // shared crime events: wrap the hooks other modules already expose
  const ev = (s) => tx({ t: 'ev', s });
  const wrap = (o, k, fn) => { if (!o || typeof o[k] !== 'function' || o[k].__coop) return; const f = o[k]; o[k] = function (...a) { const r = f.apply(this, a); try { fn(...a); } catch { } return r; }; o[k].__coop = true; };
  const hook = () => { wrap(CL.turf, 'capture', (z) => ev(`took ${z.d.name} from ${z.d.who}`)); wrap(CL.biz, 'buy', (F) => ev(`bought ${F.d.name}`)); };
  addEventListener('keydown', (e) => {
    if (input.style.display === 'block') { if (e.code === 'Enter') { const s = input.value.trim(); if (s) tx({ t: 'chat', s }); input.value = ''; input.style.display = 'none'; input.blur(); } else if (e.code === 'Escape') { input.style.display = 'none'; input.blur(); } e.stopImmediatePropagation(); return; }
    if (e.code === 'KeyY' && !e.repeat && !CL.panelOpen) { input.style.display = 'block'; setTimeout(() => input.focus(), 0); e.preventDefault(); }
  }, true);
  const API = { room, get me() { return me; }, get host() { return host; }, get isHost() { return me && host === me; }, peers, evs, lines, get status() { return status; }, say, tx, zs: ZS, prox, get isGuest() { return isGuest(); },
    update(dt) {
      hook(); const now = Date.now(); try { zombieSync(dt, now); } catch (er) { if (!ZS.err) { ZS.err = String(er); console.warn('coop zs', er); } }
      const inside = !!CL.INT?.inside || !!CL.PH?.state?.inside;
      if ((sendT -= dt) <= 0) { sendT = 0.1; tx({ t: 'st', n: name, x: +P.p.x.toFixed(2), y: +P.p.y.toFixed(2), z: +P.z.toFixed(2), yaw: +P.yaw.toFixed(3), m: P.mode, in: inside ? 1 : 0, h: host === me ? DAY?.h : undefined }); }
      const rt = now - 120;   // render 120 ms behind for smooth interpolation
      for (const p of peers.values()) { const b = p.buf; if (!b.length) continue; let a = b[0], c = b[b.length - 1];
        for (let i = 0; i < b.length - 1; i++) if (b[i].at <= rt && b[i + 1].at >= rt) { a = b[i]; c = b[i + 1]; break; }
        const k = c.at === a.at ? 1 : Math.max(0, Math.min(1, (rt - a.at) / (c.at - a.at))); const x = a.x + (c.x - a.x) * k, y = a.y + (c.y - a.y) * k, z = a.z + (c.z - a.z) * k;
        let dy = c.yaw - a.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const yaw = a.yaw + dy * k;
        p.g.position.copy(V(x, y, c.m === 'skate' ? z + 0.08 : z)); p.g.rotation.y = yaw; p.board.visible = c.m === 'skate';
        p.g.visible = !c.in && !inside && now - c.at < 5000; }
      hud.innerHTML = `CO-OP · ROOM ${room.toUpperCase()} · ${status === 'online' ? `${peers.size + 1}/4${host === me ? ' · HOST' : ''}` : status}<br><span style="color:#8a9a88;font-size:11px">Y — chat</span>`;
      if (lines.length && now - lines[0][2] > 30000) { lines.shift(); chatBox.innerHTML = lines.map(([s, c]) => `<div style="color:${c}">${s.replace(/[<>&]/g, '')}</div>`).join(''); }
    } };
  window.__COOP = API; return API;
}
