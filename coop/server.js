// EXHiBiT co-op relay (m73f). Separate Railway service; zero dependencies (RFC 6455 framing by hand).
// Host-authoritative: the first player in a room is the host and owns the zombies (zs snapshots, only accepted from the host);
// guests send their own player state (st), shots and hits (hit -> forwarded to the host only, the host applies damage and echoes
// the result in its next zs). Rooms hold 2–4 players. If the host leaves, the oldest guest is promoted.
//   GET /            -> {ok, rooms, players}   (health)
//   WS  /ws?room=ABCD&name=Rider
// Messages (JSON text frames, ≤ 16 KB, ≤ 60/s per socket):
//   server -> client: hello {id, host, peers:[{id,name}]}, join {id,name}, leave {id}, host {id}, full, and relayed messages with `from`
//   client -> server: st, shot, ev, chat (all relayed to the room), zs (host only, relayed), hit (to the host only)
'use strict';
const http = require('http'), crypto = require('crypto');
const PORT = +process.env.PORT || 8080, MAX = 4, MAXLEN = 16384, RATE = 60;
const rooms = new Map(); let nextId = 1;
const server = http.createServer((req, res) => {
  const players = [...rooms.values()].reduce((a, r) => a + r.members.length, 0);
  res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
  res.end(JSON.stringify({ ok: true, service: 'exhibit-coop', rooms: rooms.size, players }));
});
function frame(str) {
  const p = Buffer.from(str); const n = p.length; let h;
  if (n < 126) h = Buffer.from([0x81, n]); else if (n < 65536) { h = Buffer.alloc(4); h[0] = 0x81; h[1] = 126; h.writeUInt16BE(n, 2); }
  else { h = Buffer.alloc(10); h[0] = 0x81; h[1] = 127; h.writeBigUInt64BE(BigInt(n), 2); }
  return Buffer.concat([h, p]);
}
function ctrl(op, payload = Buffer.alloc(0)) { return Buffer.concat([Buffer.from([0x80 | op, payload.length]), payload]); }
function send(m, obj) { if (!m.dead) try { m.sock.write(frame(typeof obj === 'string' ? obj : JSON.stringify(obj))); } catch { } }
function bcast(room, obj, except) { const s = JSON.stringify(obj); for (const m of room.members) if (m !== except) send(m, s); }
function leave(m) {
  if (m.dead) return; m.dead = true; try { m.sock.destroy(); } catch { }
  const room = rooms.get(m.room); if (!room) return; room.members = room.members.filter(x => x !== m);
  if (!room.members.length) { rooms.delete(m.room); return; }
  bcast(room, { t: 'leave', id: m.id });
  if (room.host === m) { room.host = room.members[0]; bcast(room, { t: 'host', id: room.host.id }); }
}
function onMessage(m, txt) {
  const now = Date.now(); if (now - m.win > 1000) { m.win = now; m.n = 0; } if (++m.n > RATE) return;   // drop floods silently
  let msg; try { msg = JSON.parse(txt); } catch { return; } if (!msg || typeof msg.t !== 'string') return;
  const room = rooms.get(m.room); if (!room) return; msg.from = m.id;
  switch (msg.t) {
    case 'st': case 'shot': case 'ev': bcast(room, msg, m); break;
    case 'chat': msg.s = String(msg.s || '').slice(0, 140); bcast(room, msg); break;
    case 'zs': if (room.host === m) bcast(room, msg, m); break;
    case 'hit': if (room.host !== m) send(room.host, msg); break;
    case 'ping': send(m, { t: 'pong', at: msg.at }); break;
  }
}
server.on('upgrade', (req, sock) => {
  const u = new URL(req.url, 'http://x'); const key = req.headers['sec-websocket-key'];
  if (u.pathname !== '/ws' || !key) { sock.end('HTTP/1.1 400 Bad Request\r\n\r\n'); return; }
  const roomId = (u.searchParams.get('room') || 'LOBBY').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12) || 'LOBBY';
  const name = (u.searchParams.get('name') || 'Survivor').replace(/[^\w .'-]/g, '').slice(0, 20) || 'Survivor';
  const acc = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${acc}\r\n\r\n`);
  sock.setNoDelay(true);
  let room = rooms.get(roomId); if (!room) rooms.set(roomId, room = { members: [], host: null });
  const m = { id: nextId++, name, room: roomId, sock, buf: Buffer.alloc(0), frag: [], win: Date.now(), n: 0, alive: true, dead: false };
  if (room.members.length >= MAX) { send(m, { t: 'full', max: MAX }); setTimeout(() => sock.destroy(), 200); if (!room.members.length) rooms.delete(roomId); return; }
  room.members.push(m); if (!room.host) room.host = m;
  send(m, { t: 'hello', id: m.id, room: roomId, host: room.host.id, peers: room.members.filter(x => x !== m).map(x => ({ id: x.id, name: x.name })) });
  bcast(room, { t: 'join', id: m.id, name }, m);
  sock.on('data', (d) => {
    m.buf = Buffer.concat([m.buf, d]);
    while (m.buf.length >= 2) {
      const b0 = m.buf[0], b1 = m.buf[1], fin = b0 & 0x80, op = b0 & 0x0f, masked = b1 & 0x80; let len = b1 & 0x7f, off = 2;
      if (len === 126) { if (m.buf.length < 4) return; len = m.buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (m.buf.length < 10) return; len = Number(m.buf.readBigUInt64BE(2)); off = 10; }
      if (len > MAXLEN) { leave(m); return; }
      if (!masked) { leave(m); return; }   // clients must mask
      if (m.buf.length < off + 4 + len) return;
      const mask = m.buf.subarray(off, off + 4), p = Buffer.from(m.buf.subarray(off + 4, off + 4 + len)); for (let i = 0; i < p.length; i++) p[i] ^= mask[i & 3];
      m.buf = m.buf.subarray(off + 4 + len);
      if (op === 0x8) { leave(m); return; }
      if (op === 0x9) { try { sock.write(ctrl(0xA, p.subarray(0, 125))); } catch { } continue; }
      if (op === 0xA) { m.alive = true; continue; }
      if (op === 0x1 || op === 0x0) { m.frag.push(p); if (fin) { const all = Buffer.concat(m.frag); m.frag = []; if (all.length <= MAXLEN) onMessage(m, all.toString('utf8')); } }
    }
  });
  sock.on('close', () => leave(m)); sock.on('error', () => leave(m));
});
setInterval(() => { for (const room of rooms.values()) for (const m of room.members) { if (!m.alive) { leave(m); continue; } m.alive = false; try { m.sock.write(ctrl(0x9)); } catch { } } }, 20000);
server.listen(PORT, () => console.log(`exhibit-coop listening on ${PORT}`));
