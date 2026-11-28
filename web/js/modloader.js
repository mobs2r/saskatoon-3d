// DR / T-6 (user t442u: "it should also have modding support"): the EXHiBiT mod loader.
//  Data first. A mod is a folder (or a .zip, or a single .json) with a mod.json manifest. It can add junk items and combo weapons
//  (stats, a low-poly part list, an icon, a workbench recipe), patch existing weapon stats, add survivors (quest givers with "!"),
//  timed case files, Lloyd radio lines, mall PA lines, car-radio stations, and override textures/images by path.
//  Sources: mods/index.json on the server, data/dr/mods.json (legacy list, still honoured by registry.js), and mods the player
//   drops on the window (zip/json; kept in IndexedDB). On/off state is remembered in localStorage 'exhibit.mods'.
//  Sandbox: every manifest is validated and clamped; strings are stripped of markup; unknown keys are ignored. Mods may ship
//   script hooks, but they only run when the player ticks "Allow scripts" for that one mod in the manager (they run with full page
//   access, so the manager says so). Mod changes apply on reload (the registry is built once at boot).
//  Manager: F10 in game, or "Mods" on the title screen. See mods/MODDING.md.
import * as THREE from 'three';

const KEY = 'exhibit.mods', API = 1;
const ST = (() => { try { return Object.assign({ enabled: {}, scripts: {} }, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { return { enabled: {}, scripts: {} }; } })();
ST.enabled ||= {}; ST.scripts ||= {};
const saveST = () => { try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch { } };

// ---------- validation helpers ----------
const ID = /^[a-z0-9][a-z0-9_\-]{1,39}$/, COL = /^#[0-9a-fA-F]{6}$/;
const str = (s, n = 400) => typeof s === 'string' ? s.replace(/<[^>]*>/g, '').replace(/[<>\u0000-\u001f]/g, '').slice(0, n).trim() : '';
const num = (v, lo, hi, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
const arr = (a, n = 64) => Array.isArray(a) ? a.slice(0, n) : [];
const strs = (a, n = 64, len = 300) => arr(a, n).map(s => str(s, len)).filter(Boolean);
const ATK = new Set(['melee', 'ranged', 'beam', 'stream', 'cone', 'throw', 'deploy', 'use']);
const FX = new Set(['acid', 'bucket', 'chain', 'drill', 'explode', 'fire', 'freeze', 'gore', 'kb', 'kill', 'legs', 'lure', 'paint', 'pop', 'shock']);
const SHAPES = new Set(['b', 'c', 's', 'k', 't', 'g']);
function v3(a, d) { return Array.isArray(a) && a.length === 3 ? a.map(x => num(x, -10, 10, 0)) : d; }
function parts(list, W, depth = 0, cnt = { n: 0 }) { const out = [];
  for (const p of arr(list, 300)) { if (!p || !SHAPES.has(p.s) || ++cnt.n > 300) continue;
    if (p.s === 'g') { if (depth >= 4) continue; out.push({ s: 'g', parts: parts(p.parts, W, depth + 1, cnt), p: v3(p.p, [0, 0, 0]), ...(p.r ? { r: v3(p.r, [0, 0, 0]) } : {}), ...(p.sc ? { sc: num(p.sc, 0.01, 10, 1) } : {}) }); continue; }
    const d = arr(p.d, 4).map(x => num(x, 0.001, 20, 0.1)); if (!d.length) { W.push('part without size'); continue; }
    if (p.s === 'c' || p.s === 't') { if (d.length > 3) d[3] = Math.round(num(d[3], 3, 24, 8)); } else if (p.s === 's' || p.s === 'k') { if (d[1] !== undefined && p.s === 's') d[1] = Math.round(num(d[1], 3, 16, 7)); if (d[2] !== undefined) d[2] = Math.round(num(d[2], 2, 16, 5)); }
    out.push({ s: p.s, d, c: COL.test(p.c || '') ? p.c : '#9aa0a6', p: v3(p.p, [0, 0, 0]), ...(p.r ? { r: v3(p.r, [0, 0, 0]) } : {}), ...(p.k ? { k: v3(p.k, [1, 1, 1]) } : {}), ...(p.e ? { e: num(p.e, 0, 1, 0) } : {}) }); }
  return out; }
function fxList(a, W) { return arr(a, 8).filter(f => f && FX.has(f.t) || (W.push('unknown fx ' + str(f?.t, 20)), false)).map(f => { const o = { t: f.t }; for (const k of ['dur', 'r', 'v', 'dmg']) if (f[k] !== undefined) o[k] = num(f[k], 0, k === 'dmg' ? 50 : 60, 1); return o; }); }
function weapon(it, kind, mod, W, icons) {
  const id = str(it.id, 40).toLowerCase(); if (!ID.test(id)) { W.push(`bad ${kind} id "${str(it.id, 40)}"`); return null; }
  const name = str(it.name, 48); if (!name) { W.push(`${id}: missing name`); return null; }
  const m = it.mel || {}, o = { id, name, kind: kind === 'combos' ? 'combo' : 'junk', src: 'MOD', mod: mod.id,
    mel: { cls: ['blunt', 'sharp'].includes(m.cls) ? m.cls : 'blunt', dmg: num(m.dmg, 0, 50, 2), boss: num(m.boss, 0, 50, 1), ko: num(m.ko, 0, 1, 0.3), kd: num(m.kd, 0, 1, 0.6), ...(m.cut ? { cut: num(m.cut, 0, 1, 0) } : {}) },
    model: parts(it.model, W), size: num(it.size, 0.05, 4, 1), hold: it.hold === 'top' ? 'top' : 'bottom', wear: num(it.wear, 0.1, 100, kind === 'combos' ? 3 : 20),
    heavy: !!it.heavy, kg: num(it.kg, 0, 60, 2), w: Math.round(num(it.w, 1, 4, 1)), h: Math.round(num(it.h, 1, 6, 2)), $: Math.round(num(it.$, 0, 9999, 20)),
    desc: str(it.desc, 240), quips: strs(it.quips, 6, 40) };
  if (!o.model.length) { W.push(`${id}: no model parts, using a box`); o.model = [{ s: 'b', d: [0.1, 0.5, 0.1], c: '#9aa0a6', p: [0, 0.25, 0] }]; }
  if (kind === 'items') { o.thr = { ko: num(it.thr?.ko, 0, 1, 0.2), kd: num(it.thr?.kd, 0, 1, 0.7) }; o.swap = strs(it.swap, 8, 48); o.street = !!it.street; }
  else { const ing = arr(it.ing, 2); if (ing.length !== 2) { W.push(`${id}: a combo needs "ing": [[A], [B]]`); return null; }
    o.ing = ing.map(a => strs(Array.isArray(a) ? a : [a], 8, 48)); if (!o.ing[0].length || !o.ing[1].length) { W.push(`${id}: empty ingredient`); return null; }
    const a = it.atk || {}, t = ATK.has(a.t) ? a.t : 'melee'; o.atk = { t, fx: fxList(a.fx, W) };
    for (const [k, lo, hi] of [['reach', 0.5, 6], ['arc', 10, 360], ['cleave', 1, 12], ['rate', 0.08, 5], ['len', 1, 60], ['w', 0.01, 1], ['r', 0.5, 15], ['dur', 0.2, 30], ['delay', 0, 5], ['bounce', 0, 5], ['wear', 0, 20], ['heal', 0, 100]]) if (a[k] !== undefined) o.atk[k] = num(a[k], lo, hi, lo);
    if (a.c && COL.test(a.c)) o.atk.c = a.c; if (a.kind) o.atk.kind = str(a.kind, 16); if (a.stick !== undefined) o.atk.stick = !!a.stick;
    if (a.proj) { const p = a.proj; o.atk.proj = { shape: str(p.shape, 16) || 'ball', c: COL.test(p.c || '') ? p.c : '#eeeeea', spd: num(p.spd, 2, 80, 30), n: Math.round(num(p.n, 1, 12, 1)), spread: num(p.spread, 0, 1, 0), grav: num(p.grav, 0, 30, 0), pierce: Math.round(num(p.pierce, 0, 10, 0)), sz: num(p.sz, 0.02, 1, 0.1), ret: !!p.ret, bounce: Math.round(num(p.bounce, 0, 5, 0)), life: num(p.life, 0.2, 6, 2.5) }; }
    o.dr = Math.round(num(it.dr, 0, 9999, 50)); o.pp = Math.round(num(it.pp, 0, 5000, 200)); o.card = str(it.card, 48) || name; o.startCard = it.startCard !== false; }
  o.icon = 'dr_crowbar'; if (it.icon) { const tok = `@mod/${mod.id}/i${icons.size}`; icons.set(`icons/${tok}.svg`, str(it.icon, 200)); o.icon = tok; } else o.icon = kind === 'combos' ? 'crowbar' : 'crowbar';
  return o; }

// ---------- sources ----------
const getJSON = (u) => fetch(u, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
const idb = () => new Promise((res) => { try { const r = indexedDB.open('exhibit-mods', 1); r.onupgradeneeded = () => r.result.createObjectStore('mods', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => res(null); } catch { res(null); } });
async function idbAll() { const db = await idb(); if (!db) return []; return new Promise((res) => { const q = db.transaction('mods').objectStore('mods').getAll(); q.onsuccess = () => res(q.result || []); q.onerror = () => res([]); }); }
async function idbPut(rec) { const db = await idb(); if (!db) throw new Error('IndexedDB unavailable'); return new Promise((res, rej) => { const t = db.transaction('mods', 'readwrite'); t.objectStore('mods').put(rec); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); }
async function idbDel(id) { const db = await idb(); if (!db) return; return new Promise((res) => { const t = db.transaction('mods', 'readwrite'); t.objectStore('mods').delete(id); t.oncomplete = () => res(); t.onerror = () => res(); }); }

// minimal zip reader (stored + deflate via DecompressionStream)
async function unzip(buf) { const dv = new DataView(buf), u8 = new Uint8Array(buf); let e = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('not a zip file'); const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const out = {}, td = new TextDecoder();
  if (n > 400) throw new Error('zip has too many files (max 400)');
  for (let k = 0; k < n; k++) { if (dv.getUint32(p, true) !== 0x02014b50) break; const meth = dv.getUint16(p + 10, true), csz = dv.getUint32(p + 20, true), usz = dv.getUint32(p + 24, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
    const name = td.decode(u8.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl; if (name.endsWith('/') || name.includes('..') || name.startsWith('__MACOSX')) continue;
    if (usz > 20e6) throw new Error(`${name} is larger than 20 MB`);
    const ds = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true), raw = u8.slice(ds, ds + csz);
    let data; if (meth === 0) data = raw.buffer; else if (meth === 8) data = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(); else continue;
    out[name] = data; }
  const keys = Object.keys(out), mj = keys.filter(k => /(^|\/)mod\.json$/.test(k)).sort((a, b) => a.length - b.length)[0]; if (!mj) throw new Error('no mod.json in the zip');
  const pre = mj.slice(0, -'mod.json'.length), files = {}; for (const k of keys) if (k.startsWith(pre)) files[k.slice(pre.length)] = out[k];
  return { manifest: JSON.parse(td.decode(files['mod.json'])), files }; }
const MIME = { svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', ogg: 'audio/ogg', mp3: 'audio/mpeg', wav: 'audio/wav', js: 'text/javascript', json: 'application/json' };

// ---------- build ----------
export const MODS = { api: API, list: [], items: [], combos: [], patch: {}, cases: [], survivors: [], lloyd: { hello: [], idle: [], tips: [] }, pa: [], radio: [], textures: new Map(), urls: new Map(), scripts: [], ST };
async function collect() { const found = [];
  const idx = await getJSON('mods/index.json'); for (const m of arr(idx?.mods, 100)) { const id = str(m, 40); if (!ID.test(id)) continue; const man = await getJSON(`mods/${id}/mod.json`); if (man) found.push({ man, source: 'server', base: `mods/${id}/`, files: null }); }
  for (const r of await idbAll()) found.push({ man: r.manifest, source: 'local', base: null, files: r.files || {}, rec: r });
  return found; }
function resolver(f) { const blobs = new Map();
  return (path) => { path = str(path, 200).replace(/^\.?[/]/, ''); if (!path || path.includes('..') || /^[a-z]+:/i.test(path)) return null;
    if (f.base) return f.base + path; const b = f.files[path]; if (!b) return null; let u = blobs.get(path); if (!u) { const ext = path.split('.').pop().toLowerCase(); u = URL.createObjectURL(new Blob([b], { type: MIME[ext] || 'application/octet-stream' })); blobs.set(path, u); } return u; }; }
function addMod(f) { const W = [], man = f.man || {}, id = str(man.id, 40).toLowerCase();
  const info = { id, name: str(man.name, 60) || id, version: str(man.version, 20) || '1', author: str(man.author, 60), description: str(man.description, 300), source: f.source, warnings: W, counts: {}, rec: f.rec };
  if (!ID.test(id)) { info.error = 'bad or missing "id" (lowercase letters, digits, _ or -)'; info.id = id || ('invalid' + MODS.list.length); MODS.list.push(info); return; }
  if (MODS.list.some(m => m.id === id)) { info.error = 'duplicate mod id'; MODS.list.push(info); return; }
  if (man.exhibit && Number(man.exhibit) > API) W.push(`made for mod API ${man.exhibit}; this build is ${API}`);
  info.enabled = ST.enabled[id] ?? (man.defaultEnabled === true); info.hasScripts = arr(man.scripts, 8).length > 0; info.scriptsAllowed = info.hasScripts && !!ST.scripts[id];
  MODS.list.push(info); if (!info.enabled) return;
  const R = resolver(f), icons = new Map(), mod = { id };
  for (const k of ['items', 'combos']) for (const it of arr(man[k], 200)) { const o = weapon(it || {}, k, mod, W, icons); if (o) { MODS[k].push(o); info.counts[k] = (info.counts[k] || 0) + 1; } }
  for (const [tok, p] of icons) { const u = R(p); if (u) MODS.urls.set(tok, u); else W.push(`icon not found: ${p}`); }
  if (man.patch && typeof man.patch === 'object') for (const [n, p] of Object.entries(man.patch).slice(0, 100)) { const o = {}; for (const k of ['dmg', 'boss', 'ko', 'kd', 'cleave', 'cut']) if (p?.[k] !== undefined) o[k] = num(p[k], 0, k === 'dmg' || k === 'boss' ? 50 : 12, 0); MODS.patch[str(n, 48)] = o; }
  const GOALS = new Set(['saved', 'cards', 'lvl', 'kills', 'safe', 'boss', 'pp']);
  for (const c of arr(man.cases, 20)) { const g = c?.goal || {}; if (!GOALS.has(g.type)) { W.push(`case ${str(c?.id, 12)}: goal.type must be one of ${[...GOALS].join(', ')}`); continue; }
    const n = num(g.n, 0, 1e6, 1), t = g.type; MODS.cases.push({ id: str(c.id, 12) || `${id}-${MODS.cases.length + 1}`, name: str(c.name, 40), txt: str(c.txt, 80), due: num(c.due, 0.5, 96, 12), mod: id, ok: (Q) => t === 'safe' || t === 'boss' ? !!Q[t] : (Q[t] || 0) >= n }); info.counts.cases = (info.counts.cases || 0) + 1; }
  for (const s of arr(man.survivors, 24)) { const name = str(s?.name, 40); if (name) { MODS.survivors.push([name, str(s.bio, 120)]); info.counts.survivors = (info.counts.survivors || 0) + 1; } }
  const L = man.lloyd || {}; for (const k of ['hello', 'idle', 'tips']) MODS.lloyd[k].push(...strs(L[k], 40, 200)); MODS.pa.push(...strs(man.pa, 40, 160));
  for (const s of arr(man.radio, 6)) { const sid = 'mod_' + id + '_' + str(s?.id, 20).toLowerCase().replace(/[^a-z0-9_]/g, ''), src = s?.src ? R(s.src) : null; if (!str(s?.name, 40)) continue; if (s.src && !src) { W.push(`radio src not found: ${str(s.src, 80)}`); continue; }
    MODS.radio.push({ id: sid, name: str(s.name, 40), sub: str(s.sub, 80), ...(src ? { src } : { synth: 'static' }), mod: id }); info.counts.radio = (info.counts.radio || 0) + 1; }
  if (man.textures && typeof man.textures === 'object') for (const [from, to] of Object.entries(man.textures).slice(0, 200)) { const k = str(from, 200).replace(/^\.?[/]/, ''), u = R(to); if (!k || k.includes('..')) continue; if (!u) { W.push(`texture not found: ${str(to, 80)}`); continue; } MODS.textures.set(k, u); info.counts.textures = (info.counts.textures || 0) + 1; }
  if (info.scriptsAllowed) for (const s of arr(man.scripts, 8)) { const u = R(s); if (u) MODS.scripts.push({ mod: id, url: u }); else W.push(`script not found: ${str(s, 80)}`); }
}
try { for (const f of await collect()) { try { addMod(f); } catch (e) { MODS.list.push({ id: str(f.man?.id, 40) || 'broken', name: str(f.man?.name, 60) || 'broken mod', source: f.source, error: String(e.message || e).slice(0, 200), warnings: [] }); } } } catch (e) { console.warn('mods', e); }
window.__MODS = MODS;

// ---------- url rewriting: textures (any <img>, three.js loaders) + mod icons (icons/@mod/...) ----------
const norm = (u) => { try { const a = new URL(u, location.href); if (a.origin !== location.origin) return null; let p = a.pathname; const base = new URL('.', location.href).pathname; if (p.startsWith(base)) p = p.slice(base.length); return decodeURIComponent(p); } catch { return null; } };
const rewrite = (u) => { if (!u || typeof u !== 'string' || u.startsWith('blob:') || u.startsWith('data:')) return u; const n = norm(u); if (n == null) return u; return MODS.urls.get(n) || MODS.textures.get(n) || u; };
MODS.rewrite = rewrite;
if (MODS.urls.size || MODS.textures.size) {
  const d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  if (d?.set) Object.defineProperty(HTMLImageElement.prototype, 'src', { configurable: true, enumerable: d.enumerable, get: d.get, set(v) { d.set.call(this, rewrite(v)); } });
  // innerHTML-built UI (workbench, inventory) would request icons/@mod/... before the observer runs: rewrite the markup first
  if (MODS.urls.size) { const hd = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML'); const fixHTML = (h) => typeof h === 'string' && h.includes('icons/@mod/') ? h.replace(/icons\/@mod\/[\w\-]+\/i\d+\.svg/g, (m) => MODS.urls.get(m) || m) : h;
    if (hd?.set) Object.defineProperty(Element.prototype, 'innerHTML', { configurable: true, enumerable: hd.enumerable, get: hd.get, set(v) { hd.set.call(this, fixHTML(v)); } });
    const ia = Element.prototype.insertAdjacentHTML; Element.prototype.insertAdjacentHTML = function (pos, h) { return ia.call(this, pos, fixHTML(h)); }; }
  const fix = (img) => { const s = img.getAttribute('src'); const r = rewrite(s); if (r !== s) img.setAttribute('src', r); };
  const mo = new MutationObserver((ms) => { for (const m of ms) { if (m.type === 'attributes') { if (m.target.tagName === 'IMG') fix(m.target); continue; } for (const n of m.addedNodes) { if (n.nodeType !== 1) continue; if (n.tagName === 'IMG') fix(n); else n.querySelectorAll?.('img').forEach(fix); } } });
  const go = () => { mo.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['src'] }); document.querySelectorAll('img').forEach(fix); };
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', go) : go();
  // textures that loaded before this module ran: swap their images once the scene exists
  if (MODS.textures.size) { const sweep = () => { const S = window.__scene; if (!S) return; const seen = new Set(); S.traverse(o => { const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []; for (const m of ms) for (const k of ['map', 'emissiveMap']) { const t = m[k]; if (!t?.image || seen.has(t)) continue; seen.add(t); const src = t.image.currentSrc || t.image.src; if (!src || src.startsWith('blob:')) continue; const n = norm(src), u = n && MODS.textures.get(n); if (!u) continue; const im = new Image(); im.onload = () => { t.image = im; t.needsUpdate = true; }; im.src = u; } }); };
    setTimeout(sweep, 8000); setTimeout(sweep, 40000); MODS.sweep = sweep; }
}

// ---------- radio stations + scripts once the game is up ----------
let tries = 0; const late = setInterval(() => { tries++;
  if (window.__RADIO?.STATIONS && !MODS._radio) { MODS._radio = true; for (const s of MODS.radio) if (!window.__RADIO.STATIONS.some(x => x.id === s.id)) window.__RADIO.STATIONS.push(s); }
  if (window.__DR && !MODS._scripts) { MODS._scripts = true; for (const s of MODS.scripts) runScript(s); }
  if ((MODS._radio && MODS._scripts) || tries > 600) clearInterval(late); }, 500);
function hookAPI(mod) { return { mod, version: API, THREE, get dr() { return window.__DR; }, get player() { return window.__player; }, get life() { return window.__G?.LIFE; }, get reg() { return window.__REG; },
  pop: (t, c) => window.__MS?.pop?.(str(t, 120), c), banner: (a, b) => window.__DR?.banner?.(str(a, 60), str(b, 80)), onTick: (fn) => (window.__TICKS ||= []).push((dt) => { try { fn(dt); } catch (e) { console.warn('mod', mod, e); } }),
  lloyd: (t) => MODS.lloyd.tips.push(str(t, 200)), pa: (t) => MODS.pa.push(str(t, 160)) }; }
async function runScript(s) { try { const m = await import(new URL(s.url, location.href).href); const fn = m.default || m.init; if (typeof fn === 'function') await fn(hookAPI(s.mod)); } catch (e) { console.warn('mod script', s.mod, e); const i = MODS.list.find(q => q.id === s.mod); i?.warnings.push('script failed: ' + String(e.message || e).slice(0, 120)); } }

// ---------- import (drop / file picker) ----------
export async function importBlob(blob, name = '') { let rec;
  if (/\.json$/i.test(name) || blob.type === 'application/json') { const man = JSON.parse(await blob.text()); rec = { manifest: man, files: {} }; }
  else { const z = await unzip(await blob.arrayBuffer()); rec = { manifest: z.manifest, files: z.files }; }
  const id = str(rec.manifest?.id, 40).toLowerCase(); if (!ID.test(id)) throw new Error('mod.json needs an "id" (lowercase letters, digits, _ or -)');
  if (MODS.list.some(m => m.id === id && m.source === 'server')) throw new Error(`"${id}" is already installed on the server`);
  rec.id = id; rec.added = Date.now(); await idbPut(rec); ST.enabled[id] = true; saveST(); return id; }
MODS.importBlob = importBlob;

// ---------- manager UI ----------
let ui = null, dirty = false;
function css() { const st = document.createElement('style'); st.textContent = `#modmgr{position:fixed;inset:0;z-index:60;background:rgba(6,8,7,.86);display:none;font:15px Questrial,sans-serif;color:#f0e8d0;overflow:auto}
#modmgr .w{max-width:760px;margin:6vh auto;padding:20px 26px;background:rgba(20,24,22,.92);border:2px solid #3a463c}#modmgr h1{font-weight:400;letter-spacing:.2em;margin:0 0 4px;font-size:26px}
#modmgr .sub{color:#a8a08c;font-size:13px;margin-bottom:14px}#modmgr .m{border-top:1px solid #34403a;padding:10px 0;display:grid;grid-template-columns:28px 1fr;gap:4px 10px}
#modmgr .m b{font-weight:600;color:#ffd040}#modmgr .m small{color:#a8a08c}#modmgr .warn{color:#ffb070;font-size:12px}#modmgr .err{color:#ff7a5a;font-size:13px}#modmgr .scr{color:#ff9a7a;font-size:12px}
#modmgr input[type=checkbox]{width:18px;height:18px;accent-color:#7aff5a}#modmgr button{font:inherit;background:#26302a;color:#f0e8d0;border:1px solid #4a5a4e;padding:6px 14px;margin:4px 6px 0 0;cursor:pointer}
#modmgr button:hover{background:#34443a}#modmgr .drop{margin-top:14px;padding:14px;border:2px dashed #4a5a4e;text-align:center;color:#a8a08c}#modmgr .drop.on{border-color:#7aff5a;color:#7aff5a}#modmgr .rl{background:#3a5a2a;display:none}#modmgr .msg{min-height:18px;color:#7aff5a;font-size:13px}`; document.head.appendChild(st); }
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function render() { if (!ui) return; const list = MODS.list;
  const rows = list.map((m, i) => { const c = Object.entries(m.counts || {}).map(([k, v]) => `${v} ${k}`).join(' · ');
    return `<div class="m"><input type="checkbox" data-i="${i}" data-k="en" ${m.enabled ? 'checked' : ''} ${m.error ? 'disabled' : ''}><div><b>${esc(m.name)}</b> <small>v${esc(m.version)}${m.author ? ' · ' + esc(m.author) : ''} · ${m.source === 'local' ? 'imported' : 'mods/ folder'}${c ? ' · ' + esc(c) : ''}</small>
      ${m.description ? `<div><small>${esc(m.description)}</small></div>` : ''}${m.error ? `<div class="err">Not loaded: ${esc(m.error)}</div>` : ''}${(m.warnings || []).slice(0, 6).map(w => `<div class="warn">⚠ ${esc(w)}</div>`).join('')}
      ${m.hasScripts ? `<div class="scr"><label><input type="checkbox" data-i="${i}" data-k="scr" ${ST.scripts[m.id] ? 'checked' : ''}> Allow scripts</label> — this mod ships code. Scripts run with full access to the game page. Only allow mods you trust.</div>` : ''}
      ${m.source === 'local' ? `<button data-i="${i}" data-k="rm">Uninstall</button>` : ''}</div></div>`; }).join('') || '<div class="m"><div></div><div><small>No mods installed. Put a folder in mods/ (listed in mods/index.json) or drop a .zip / .json below.</small></div></div>';
  ui.querySelector('.list').innerHTML = rows; ui.querySelector('.rl').style.display = dirty ? 'inline-block' : 'none'; }
function build() { if (ui) return ui; css(); ui = document.createElement('div'); ui.id = 'modmgr';
  ui.innerHTML = `<div class="w"><h1>MODS</h1><div class="sub">Turn mods on or off. Changes apply after a reload. Mods are data (weapons, items, survivors, cases, radio, textures); code only runs if you allow it.</div><div class="list"></div>
    <div class="drop">Drop a mod <b>.zip</b> or <b>.json</b> anywhere on this screen<br><button class="pick">Import a file…</button><input type="file" accept=".zip,.json" style="display:none"></div><div class="msg"></div>
    <button class="rl">Reload now to apply</button><button class="close">Close (F10 / Esc)</button> <small style="color:#a8a08c">Guide: mods/MODDING.md</small></div>`;
  document.body.appendChild(ui); const msg = (t, bad) => { const m = ui.querySelector('.msg'); m.textContent = t; m.style.color = bad ? '#ff7a5a' : '#7aff5a'; };
  ui.addEventListener('change', (e) => { const i = +e.target.dataset.i, m = MODS.list[i]; if (!m) return; if (e.target.dataset.k === 'en') { ST.enabled[m.id] = e.target.checked; } else if (e.target.dataset.k === 'scr') { ST.scripts[m.id] = e.target.checked; } saveST(); dirty = true; render(); });
  ui.addEventListener('click', async (e) => { const k = e.target.dataset?.k, i = +e.target.dataset?.i;
    if (k === 'rm') { const m = MODS.list[i]; await idbDel(m.id); delete ST.enabled[m.id]; delete ST.scripts[m.id]; saveST(); MODS.list.splice(i, 1); dirty = true; msg(`Uninstalled ${m.name}.`); render(); }
    else if (e.target.classList.contains('pick')) ui.querySelector('input[type=file]').click(); else if (e.target.classList.contains('rl')) location.reload(); else if (e.target.classList.contains('close')) open(false); });
  ui.querySelector('input[type=file]').addEventListener('change', async (e) => { const f = e.target.files[0]; if (f) await doImport(f, msg); e.target.value = ''; });
  MODS._msg = msg; return ui; }
async function doImport(f, msg) { msg ||= MODS._msg || (() => { }); try { const id = await importBlob(f, f.name); const man = { id }; dirty = true; if (!MODS.list.some(m => m.id === id)) MODS.list.push({ id, name: id, version: '', source: 'local', enabled: true, warnings: ['imported — reload to load it'], counts: {} }); msg(`Installed "${id}". Reload to apply.`); render(); return man; } catch (e) { msg('Import failed: ' + (e.message || e), true); return null; } }
function open(v = true) { build(); ui.style.display = v ? 'block' : 'none'; if (v) { document.exitPointerLock?.(); render(); } MODS.open = v; }
MODS.manager = { open: () => open(true), close: () => open(false), toggle: () => open(!MODS.open), import: (f) => doImport(f) };
window.__MODMGR = MODS.manager;
addEventListener('keydown', (e) => { if (e.code === 'F10') { e.preventDefault(); e.stopImmediatePropagation(); open(!MODS.open); return; } if (!MODS.open) return; if (e.code === 'Escape') { open(false); } e.stopImmediatePropagation(); }, true);
addEventListener('dragover', (e) => { if ([...(e.dataTransfer?.items || [])].some(i => i.kind === 'file')) { e.preventDefault(); if (MODS.open) ui.querySelector('.drop').classList.add('on'); } });
addEventListener('drop', async (e) => { const f = e.dataTransfer?.files?.[0]; if (!f || !/\.(zip|json)$/i.test(f.name)) return; e.preventDefault(); open(true); ui.querySelector('.drop').classList.remove('on'); await doImport(f); });
