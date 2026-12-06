// m73f CO-OP (2–4 players). Off unless the URL has ?coop=ROOM (optional &name=Rider, &coopsrv=wss://host/ws).
// Talks to the separate exhibit-coop relay service (coop/server.js). The first player in a room is the HOST.
//  · Everyone sees everyone: a rigged survivor ghost per peer with a floating name tag, smoothed (100 ms interpolation buffer),
//    a skateboard under their feet when they're skating, hidden while they're inside an interior.
//  · Shared crime events: a peer taking turf / buying a business / finishing a raid pops up for the whole room.
//  · Room chat: Y opens a one-line box (Enter sends, Esc cancels); last 5 lines bottom-left.
//  · Host authority (v1): the host's world clock is the room's clock (guests follow it), and the relay only accepts zombie
//    snapshots (zs) from the host. Zombie sync itself is NOT in v1 — each player still runs their own zombies.
import * as THREE from 'three';
import { V } from './world.js';
import { makePerson } from './life.js';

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
  const evs = []; const peers = new Map(); let ws = null, me = 0, host = 0, sendT = 0, retry = 1000, status = 'connecting';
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
    ws.onclose = () => { status = 'offline — retrying'; for (const id of [...peers.keys()]) drop(id); setTimeout(connect, retry = Math.min(15000, retry * 2)); };
    ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'hello') { me = m.id; host = m.host; for (const q of m.peers) peer(q.id, q.name); say(`Joined co-op room ${m.room} (${m.peers.length + 1}/4)${host === me ? ' — you are the host' : ''}`, '#bff0a8'); }
      else if (m.t === 'full') { status = 'room full (4/4)'; ws.onclose = null; ws.close(); say('That co-op room is full (4 players)', '#ff8060'); }
      else if (m.t === 'join') { peer(m.id, m.name); say(`${m.name} joined`, '#bff0a8'); }
      else if (m.t === 'leave') { const p = peers.get(m.id); say(`${p?.name || 'A survivor'} left`, '#c8b080'); drop(m.id); }
      else if (m.t === 'host') { host = m.id; say(host === me ? 'You are now the host' : `${peers.get(host)?.name || 'Someone'} is now the host`, '#c8b080'); }
      else if (m.t === 'st') { const p = peer(m.from, m.n); p.buf.push({ ...m, at: Date.now() }); if (p.buf.length > 8) p.buf.shift();
        if (m.from === host && host !== me && DAY && typeof m.h === 'number' && Math.abs(((m.h - DAY.h + 36) % 24) - 12) < 11.9) DAY.set(m.h); }   // follow the host's clock if we drift > 6 min
      else if (m.t === 'chat') { say(`${m.from === me ? name : peers.get(m.from)?.name || '?'}: ${m.s}`); }
      else if (m.t === 'ev') { const p = peers.get(m.from); evs.push(`${p?.name || 'Your crew'}: ${String(m.s || '').slice(0, 80)}`); CL.pop(`${p?.name || 'Your crew'}: ${String(m.s || '').slice(0, 80)}`, '#bff0a8'); }
    };
  }
  connect();
  // shared crime events: wrap the hooks other modules already expose
  const ev = (s) => tx({ t: 'ev', s });
  const wrap = (o, k, fn) => { if (!o || typeof o[k] !== 'function' || o[k].__coop) return; const f = o[k]; o[k] = function (...a) { const r = f.apply(this, a); try { fn(...a); } catch { } return r; }; o[k].__coop = true; };
  const hook = () => { wrap(CL.turf, 'capture', (z) => ev(`took ${z.d.name} from ${z.d.who}`)); wrap(CL.biz, 'buy', (F) => ev(`bought ${F.d.name}`)); };
  addEventListener('keydown', (e) => {
    if (input.style.display === 'block') { if (e.code === 'Enter') { const s = input.value.trim(); if (s) tx({ t: 'chat', s }); input.value = ''; input.style.display = 'none'; input.blur(); } else if (e.code === 'Escape') { input.style.display = 'none'; input.blur(); } e.stopImmediatePropagation(); return; }
    if (e.code === 'KeyY' && !e.repeat && !CL.panelOpen) { input.style.display = 'block'; setTimeout(() => input.focus(), 0); e.preventDefault(); }
  }, true);
  const API = { room, get me() { return me; }, get host() { return host; }, get isHost() { return me && host === me; }, peers, evs, lines, get status() { return status; }, say, tx,
    update(dt) {
      hook(); const now = Date.now(); const inside = !!CL.INT?.inside || !!CL.PH?.state?.inside;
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
