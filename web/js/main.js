import { chunkStatic } from './chunker.js';
import './seed.js';
import './mgjob.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EyeFX } from './eyefx.js';
import { buildCutSets } from './cutsets.js';
import { makeDay } from './daynight.js';
import { installLook } from './look.js';   // m62 atmosphere / env reflections
import { buildDumpsters } from './dumpsters.js';   // m62 back-lane dumpsters
import { makeGtaHud } from './gtahud.js';
import { carveTunnel, buildTunnel, tunnelRails, TUNNEL_REPLACES, TUNNEL, inTunnelZone, inTunnelBox } from './tunnel.js';
import { buildTomHortons, TOM_REPLACES } from './tomhortons.js';
import { buildMilitary, militaryRails, militaryCars, bridgeFns } from './military.js';
import { buildClutter } from './clutter.js';
import { buildProps as buildJunk } from './props.js';
import { buildMalls } from './malls.js';
import { buildAmbience } from './ambience.js';
import { buildAmbPeds } from './ambpeds.js';
import { buildLeaves } from './leaves.js';
import { cleanFences } from './fencefix.js';
import { tomAt } from './tomhortons.js';
import { buildPelican, PELICAN_CARS, PELICAN_LOT } from './pelican.js';
import { initNpc, updateRigs } from './npc.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PSX, psxMaterial, terrainMaterial, tex, foliageTex } from './psx.js';
import { V, Geo, Ground, Colliders, buildFences, buildYards, yardTextures, buildBuildings, buildRoads, roadPress, roadAt, buildBridges, buildTrees, buildProps, buildRiver, buildSky } from './world.js';
import { loadPlayer, makeBoard, Player } from './player.js';
import { Input, Flick } from './input.js';
import { buildCars } from './cars.js';
import { Missions } from './missions.js';
import { buildUnderpass } from './underpass.js';
import { buildBroadway, broadwayPrep } from './broadway.js';
import { buildChurches, buildBwSite } from './bw2009x.js';
import { Life, makePerson } from './life.js';
import { VehicleManager, tickSmoke } from './vehicle.js';
import { Traffic } from './traffic.js';
import { buildEdges } from './edges.js';
import { buildVictoria } from './victoria.js';
import { Interiors } from './interiors.js';
import { buildMarquee } from './marquee.js';
import { buildBuenaVista } from './bv.js';
import { buildBwNorth, NORTH_SKIP } from './bwnorth.js';
import { preTenth, buildTenth, TENTH_CARS } from './tenth.js';
import { preRuins, ruinCars, buildRuins } from './ruins.js';
import { buildLitter } from './litter.js';
import { buildCarnage } from './carnage.js';
import { buildCasino } from './casino.js';
import { buildGreystone, GREY_CARS } from './greystone.js';
import { buildDrinkSpots } from './drinkspots.js';
import { LOT063_CARS } from './bw2009.js';
import { buildLamps } from './lamps.js';
import { buildPoles } from './poles.js';
import { buildSigns } from './signs.js';
import { installSideQuests } from './sidequests.js';
import { buildVlad } from './vlad.js';
import { buildInventory } from './inventory.js';
import { buildContainers } from './containers.js';
import { buildFPView } from './fpview.js';
import { buildDoorTrans } from './doortrans.js';
import { GAS_SITES } from './tomhortons.js';
import { buildAnomalies, buildStorm } from './anomalies.js';
import { makeNav } from './nav.js';
import { buildRotary } from './rotary.js';
import { buildClowns } from './clowns.js';
import { buildRadio } from './radio.js';
import { buildTitle } from './title.js';
import { SFX } from './sfx.js';
import { MIX, BUSES } from './mix.js';
import { Easter } from './easter.js';
import { makeCapture } from './replay.js';
import { buildPenthouse, penthousePad, PENTHOUSE_ID } from './penthouse.js';
import { underClear, despike, riverWall } from './underclear.js';
import { buildSwordsman } from './swordsman.js';
import { MELEE, meleeOf } from './items.js';
import { garagePersist } from './phgarage.js';
import { buildVladBays } from './vladbays.js';
import { initGore } from './gore.js';
import { buildCripple } from './cripple.js';
import { buildPlayerFx } from './playerfx.js';
import { prepSouth, buildSouth } from './south.js';
import { buildExpo } from './expo.js';
import { buildListings } from './listings.js';
import { buildSewers } from './sewers.js';
import { installFuel } from './fuel.js';
import { installSun } from './sun.js';
import { pickQuality, saveQuality, PRESETS, chunkInstances, installCull } from './perf.js';
import { buildEsko } from './esso.js';
import { installCensus } from './census.js';
import { prepRiverLanding, buildRiverLanding } from './riverlanding.js';
import { buildSwim } from './swim.js';   // m60: swimming, diving, floes, riverbed
import { prepRail, buildRail } from './rail.js';
import { buildPitches } from './pitches.js';
import { loadRoadFix, applyRoadJoins, applyRamps, withApronPress } from './roadfix.js';
import { initShooter } from './shooter.js';
import { installFactionJobs } from './factionjobs.js';
import { buildFarms } from './farms.js';
import { buildNaturists } from './naturists.js';   // m68: Bare Bum Beach naturist camp (West beach)
import { loadEast, installEastGround, prepEastCoast, buildEastSide, FINE as EAST_FINE } from './eastside.js';
import { FEATURES as FLAGS } from './features.js';
import { buildBus } from './bus.js';
import { installPrisoner, PRISON } from './prison.js';   // m61 prisoner intro
import { installCrimeLife } from './crimelife.js';   // m73 HOOD-style crime & life layer (safehouses first)

const Q = new URLSearchParams(location.search);
const SHOT = Q.get('shot'), STEP = Q.has('step'), FIXED = Q.has('fixed') || STEP, FPS = +(Q.get('fps') || 30);
// ?step: trailer capture. No rAF loop; the capture tool calls window.__step(n) (each call = n fixed 1/FPS frames, virtual clock) and
// window.__DIR(dt, frame, G) runs at the start of every frame to drive scripted stick/camera/actions. ?nohud hides every overlay.
if (Q.has('nohud')) { const st = document.createElement('style'); st.textContent = 'body.nohud > *:not(.main3d){display:none!important}'; document.head.appendChild(st); document.body.classList.add('nohud'); }
if (Q.has('clean')) document.body.classList.add('clean');   // ?clean: trailer/footage mode, gameplay HUD hidden (dialogue still shows)
const $ = id => document.getElementById(id);
// deploy build stamp (tools/stamp_build.py): version every same-origin asset URL so a new deploy never mixes with stale cache
const BUILD = window.__BUILD; const vurl = u => (BUILD && typeof u === 'string' && !/^(blob:|data:|[a-z]+:\/\/)/i.test(u) && !/[?&]v=/.test(u)) ? u + (u.includes('?') ? '&' : '?') + 'v=' + BUILD : u;
if (BUILD) { const f0 = window.fetch.bind(window); window.fetch = (u, o) => f0(vurl(u), o); THREE.DefaultLoadingManager.setURLModifier(vurl); }
// visible error line (bottom-left, fades) so a player who hits a bug can screenshot the cause instead of a silent freeze
function errToast(e) { try { let el = $('errline'); if (!el) { el = document.createElement('div'); el.id = 'errline'; el.style.cssText = 'position:fixed;left:12px;bottom:8px;z-index:99;font:12px Questrial,sans-serif;color:#ffb0a0;text-shadow:0 1px 2px #000;pointer-events:none;max-width:70vw;opacity:.85'; document.body.appendChild(el); }
  el.textContent = 'error: ' + String(e && (e.message || e)).slice(0, 160); clearTimeout(el._t); el._t = setTimeout(() => el.remove(), 9000); } catch {} }
addEventListener('error', ev => errToast(ev.error || ev.message));
addEventListener('unhandledrejection', ev => errToast(ev.reason));

async function imageData(url) {
  const img = new Image(); img.src = vurl(url); await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
  return { w: img.width, h: img.height, d: x.getImageData(0, 0, img.width, img.height).data };
}
function dataTex(url, nearest) {
  const t = new THREE.TextureLoader().load(url); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false;
  t.magFilter = t.minFilter = nearest ? THREE.NearestFilter : THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}

async function main() {
  try { await Promise.race([Promise.all([document.fonts.load("20px Questrial"), document.fonts.load("bold 20px Questrial")]), new Promise(r => setTimeout(r, 4000))]); } catch (e) {}   // canvas sign textures draw in Questrial
  const [S, Hbuf, OW] = await Promise.all([fetch('data/scene.json').then(r => r.json()), fetch('data/height.bin').then(r => r.arrayBuffer()), fetch('data/oneway.json').then(r => r.json()).catch(() => ({}))]);
  for (const r of S.roads || []) if (OW[r.id]) r.ow = OW[r.id];   // M6b: OSM oneway carriageways (divided streets) for traffic
  const RFX = await loadRoadFix(vurl); try { applyRoadJoins(S, RFX); } catch (e) { console.warn('roadjoins', e); }   // M11 C2: East-side road joins + junction aprons
  S.buildings = S.buildings.filter(b => !TOM_REPLACES.has(b.id) && !TUNNEL_REPLACES.has(b.id));   // OSM footprints rebuilt as Vlad Norton's stores
  const meta = S.meta; const ground = new Ground(meta, new Float32Array(Hbuf));
  const EAST_ON = /[?&]east=1/.test(location.search) || (FLAGS.east && !/[?&]east=0/.test(location.search));   // ?east=0/1 overrides the gate (QA)
  let EASTD = null; if (EAST_ON) try { EASTD = await loadEast(vurl); installEastGround(EASTD, ground); window.__EASTDATA = EASTD; } catch (e) { console.warn('east load', e); EASTD = null; }   // M5b: the whole east side (8 m grid) under the LiDAR
  try { prepSouth(S, ground); prepRiverLanding(S); } catch (e) { console.warn('prepSouth', e); }
  if (EASTD) try { prepEastCoast(S, ground, EASTD); } catch (e) { console.warn('prepEastCoast', e); }   // M5b: the coast at the 2009 eastern edge
  try { prepRail(S, ground); } catch (e) { console.warn('prepRail', e); }   // M4 + M7: after the coast cut so the east loop grades the final ground
  const T = {};
  for (const n of ['asphalt', 'asphalt_old', 'concrete', 'grass_dormant', 'dirt', 'snow', 'rock', 'leaves', 'water', 'ice', 'facades', 'roofs', 'copper', 'steel', 'bridge_concrete',
    'tree_elm', 'tree_ash', 'tree_poplar', 'tree_shrub', 'tree_spruce', 'bark', 'sawhorse', 'sign_closed', 'caution', 'jersey', 'fabric', 'board', 'planks', 'fence_wood', 'chainlink']) T[n] = tex('tex/' + n + '.png');
  for (const n of ['tree_elm', 'tree_ash', 'tree_poplar', 'tree_shrub', 'tree_spruce']) T[n] = foliageTex('tex/' + n + '.png');
  T.grass = T.grass_dormant; T.sky = tex('tex/sky.png'); T.sky.wrapT = THREE.ClampToEdgeWrapping;
  ['tree_elm', 'tree_ash', 'tree_poplar', 'tree_shrub', 'tree_spruce'].forEach(n => { T[n].wrapS = T[n].wrapT = THREE.ClampToEdgeWrapping; T[n].minFilter = THREE.NearestFilter; T[n].generateMipmaps = false; });
  T.groundmap = dataTex('data/groundmap.png', false); T.rivermask = dataTex('data/rivermask.png', false);
  const [pavedImg, gmImg] = await Promise.all([imageData('data/paved.png'), imageData('data/groundmap.png')]);

  // M12 post toggles: ?grain=0/1 ?vig=0/1 ?dither=0/1 (persisted in localStorage 'exPost'); keys F7 grain, F8 vignette, F9 dither
  const POSTOPT = (() => { let o = { grain: 1, vig: 1, dither: 1 }; try { Object.assign(o, JSON.parse(localStorage.getItem('exPost') || '{}')); } catch (e) {} for (const k of ['grain', 'vig', 'dither']) if (Q.get(k) != null) o[k] = Q.get(k) === '0' ? 0 : 1; return o; })();
  // ---------- renderer at PSX internal resolution ----------
  const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.domElement.classList.add('main3d'); document.body.appendChild(renderer.domElement);
  const res = (Q.get('res') || '').split('x').map(Number);
  let IW, IH;
  const QUALITY = pickQuality(Q); window.__QUALITY = QUALITY;   // perf1: ?q=low|med|high (F6 cycles); med caps the internal buffer at 540 lines
  function resize() { { let w = innerWidth / 2, h = innerHeight / 2; if (QUALITY.resH && h > QUALITY.resH) { w *= QUALITY.resH / h; h = QUALITY.resH; } IW = res[0] || Math.round(w); IH = res[1] || Math.round(h); } renderer.setPixelRatio(1); renderer.setSize(IW, IH, false); camera.aspect = IW / IH; camera.updateProjectionMatrix(); rt.setSize(IW, IH); window.__EYES?.resize(IW, IH); post.material.uniforms.px.value.set(1 / IW, 1 / IH); PSX.uniforms.uSnap.value.set(IW / 2, IH / 2); }
  const camera = new THREE.PerspectiveCamera(62, 4 / 3, 0.25, 6000);
  const rt = new THREE.WebGLRenderTarget(16, 16, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
  // post: early-2000s compact digicam look — warm/yellow cast, lifted blacks, soft bloom, mild vignette, slight chromatic softness. No dithering.
  const post = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { t: { value: rt.texture }, px: { value: new THREE.Vector2(1 / 320, 1 / 240) }, uGrade: { value: Q.get('grade') === '0' ? 0 : 1 }, uNight: { value: 0 }, uTime: { value: 0 }, uGrain: { value: POSTOPT.grain }, uVig: { value: POSTOPT.vig }, uDither: { value: POSTOPT.dither }, uDepth: { value: null }, uSunS: { value: new THREE.Vector3(0.5, 0.5, 0) },
      uMist: { value: 0 }, uCreep: { value: 0 }, uMistCol: { value: new THREE.Color(0.7, 0.72, 0.76) }, uMistAmt: { value: 0.3 }, uCamRot: { value: new THREE.Matrix3() }, uCamPos: { value: new THREE.Vector3() }, uGndY: { value: 0 }, uProj: { value: new THREE.Vector4(1, 1, 0.25, 6000) } }, depthTest: false, depthWrite: false,   // m62 look.js
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D t; uniform sampler2D uDepth; uniform vec3 uSunS; uniform vec2 px; uniform float uGrade; uniform float uNight; uniform float uTime, uGrain, uVig, uDither; varying vec2 vUv;
      uniform float uMist, uCreep, uMistAmt, uGndY; uniform vec3 uMistCol, uCamPos; uniform mat3 uCamRot; uniform vec4 uProj;   // m62 ground mist + split-tone
      float bayer2(vec2 a){ a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
      float bayer4(vec2 a){ return bayer2(0.5 * a) * 0.25 + bayer2(a) - 0.5; }
      float h12(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float vn12(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h12(i), h12(i + vec2(1, 0)), f.x), mix(h12(i + vec2(0, 1)), h12(i + vec2(1, 1)), f.x), f.y); }   // m62
      void main(){
        vec3 c = texture2D(t, vUv).rgb;
        if (uGrade < 0.5) { gl_FragColor = vec4(c, 1.0); return; }
        vec2 d = (vUv - 0.5); float r2 = dot(d, d);
        // chromatic softness: red/blue sampled a hair apart toward the edges (cheap lens)
        vec2 ca = d * px * 2.2 * (0.4 + r2 * 3.0) / max(px.x, 1e-6) * px.x;
        c.r = mix(c.r, texture2D(t, vUv + ca).r, 0.7); c.b = mix(c.b, texture2D(t, vUv - ca).b, 0.7);
        // soft bloom from bright areas (13-tap)
        vec3 bl = vec3(0.0); float wsum = 0.0;
        for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) { if (abs(float(i)) + abs(float(j)) > 3.0) continue; vec2 o = vec2(float(i), float(j)) * px * 2.5; vec3 s = texture2D(t, vUv + o).rgb; float w = 1.0 / (1.0 + float(i*i + j*j)); bl += max(s - 0.78, 0.0) * w; wsum += w; }
        c += bl / wsum * 0.9;   // M10: toned down (sun read as a blown-out halo)
        vec3 sunAdd = vec3(0.0);   // m26: sun disc/halo/shafts are added AFTER the grade - the highlight shoulder below is non-monotonic above ~0.9, so the brightest pixel (the sun) came out dim grey
        if (uSunS.z > 0.001) { vec2 sd = (vUv - uSunS.xy) * vec2(px.y / px.x, 1.0); float rd = length(sd), acc = 0.0;   // m24 sun pass: crepuscular shafts = radial march toward the sun over the sky mask (depth past ~1.5 km); 14 taps, skipped far from the sun (perf)
          if (rd < 1.6) { vec2 dl = (uSunS.xy - vUv) / 14.0; vec2 q = vUv + dl * h12(gl_FragCoord.xy); float w = 1.0;
            for (int i = 0; i < 14; i++) { q += dl; float sk = step(0.99983, texture2D(uDepth, clamp(q, 0.0, 1.0)).r); acc += sk * w; w *= 0.89; } acc *= 1.22; }
          float skyHere = step(0.99983, texture2D(uDepth, vUv).r);   // m24 sun v2: stronger shafts + a sun disc/halo that buildings and trees occlude
          sunAdd = vec3(1.0, 0.86, 0.64) * (acc / 9.0 * 0.46 * exp(-rd * 1.3) + exp(-rd * 6.0) * 0.24 + skyHere * (exp(-rd * 18.0) * 0.30 + smoothstep(0.032, 0.022, rd) * 0.55)) * uSunS.z; }
        // M12 (user t387u 'resident evil og / silent hill og'): cold, desaturated PS1 survival-horror grade. Day stays bright overcast
        // (lifted mids), shadows sink deeper, faint green-grey cast; optional film grain + vignette; 4x4 ordered dither into 5-bit colour.
        float l = dot(c, vec3(0.299, 0.587, 0.114));
        c = mix(vec3(l), c, mix(0.90, 0.76, uNight));                                  // m24 t416u: day colours read true (was 0.62 = crushed); night stays muted
        if (uCreep > 0.5) { float sw = 1.0 - smoothstep(0.06, 0.45, l); c = mix(c, mix(vec3(l), c, 0.82) * vec3(0.93, 0.98, 1.07), sw * 0.55); c *= mix(vec3(1.0), vec3(1.02, 1.0, 0.975), smoothstep(0.55, 0.95, l)); }   // m62 cool desaturated shadows, faintly warm highlights (GTA IV)
        c *= mix(vec3(1.0, 0.995, 0.985), vec3(0.92, 0.97, 1.06), uNight);             // m24: neutral day (the green cast made asphalt/grass/sky read olive vs the 2009 refs), cold blue night
        c = c * mix(1.04, 0.92, uNight) + vec3(0.02, 0.022, 0.02) * (1.0 - 0.8 * uNight);
        { vec3 cs = clamp(c, 0.0, 1.0); c = mix(c, cs * cs * (3.0 - 2.0 * cs) + max(c - 1.0, 0.0), 0.22 + 0.38 * uNight); }   // S-curve: day gentler (m24), night deep shadows. m26: clamped - the raw cubic went negative above 1.5 and turned the sun disc BLUE
        c = c / (1.0 + max(c - 0.88, 0.0) * 1.4);                                       // highlight shoulder
        c += sunAdd * (1.0 - 0.5 * uNight);
        if (uVig > 0.5) c *= 1.0 - smoothstep(0.10, 0.62, r2) * mix(0.26, 0.45, uNight);
        if (uGrain > 0.5) c += (h12(gl_FragCoord.xy + fract(uTime * 7.31) * 113.0) - 0.5) * mix(0.045, 0.07, uNight);
        if (uDither > 0.5) c = floor(c * 31.0 + 0.5 + bayer4(gl_FragCoord.xy)) / 31.0;  // PS1 15-bit colour with ordered dither
        gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
      }` }));
  const postScene = new THREE.Scene(); postScene.add(post); const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  resize(); addEventListener('resize', resize);
  addEventListener('keydown', e => { const k = { F7: 'grain', F8: 'vig', F9: 'dither' }[e.code]; if (!k) return; e.preventDefault(); POSTOPT[k] = POSTOPT[k] ? 0 : 1; post.material.uniforms['u' + { grain: 'Grain', vig: 'Vig', dither: 'Dither' }[k]].value = POSTOPT[k]; try { localStorage.setItem('exPost', JSON.stringify(POSTOPT)); } catch (er) {} });   // M12 post toggles

  const scene = new THREE.Scene();

  // m35: interior pockets sit ~30 km off-map (y -30000). Hundreds of outdoor meshes opt out of frustum culling (PSX snapping, shader
  // displacement), so inside a mall the whole city was still submitted: ~5.3k draw calls for a room. While the camera is in a pocket,
  // anything that opted out of culling and sits > 3 km away is hidden for that render only (visibility restored right after, so game
  // logic never sees it). Instanced and skinned meshes are left alone — crowds and zombies can live in the pocket.
  { const _rr = renderer.render.bind(renderer), _v = new THREE.Vector3(); let cand = [], age = 1e9, hid = [];
    const rebuild = (c) => { cand = []; scene.traverse(o => { if (o.frustumCulled !== false || !(o.isMesh || o.isLine || o.isPoints) || o.isInstancedMesh || o.isSkinnedMesh || !o.geometry) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const bs = o.geometry.boundingSphere; if (!bs || !isFinite(bs.radius)) return;
      _v.copy(bs.center).applyMatrix4(o.matrixWorld); const sc = o.matrixWorld.getMaxScaleOnAxis(); if (_v.distanceTo(c.position) - bs.radius * sc > 3000) cand.push(o); }); age = 0; };
    renderer.render = (s, c) => { if (s !== scene || !c || c.position.z < 20000 || window.__NOPOCKETCULL) { if (c && c.position.z < 20000) age = 1e9; return _rr(s, c); }
      if (++age > 600) rebuild(c); /* once on entering a pocket, then every ~20 s */ for (const o of cand) if (o.visible) { o.visible = false; hid.push(o); } try { return _rr(s, c); } finally { for (const o of hid) o.visible = true; hid.length = 0; } };
    window.__POCKETCULL = () => cand.length; }
  const SKY = buildSky(T); scene.add(SKY); const DEV = /[?&](dev|step)(&|=|$)/.test(location.search) || /^(localhost|127\.0\.0\.1)$/.test(location.hostname); window.__DEV = DEV; if (DEV) window.__QA = { renderer, SKY, PSX, rtCtor: THREE.WebGLRenderTarget };   // M8d: QA hooks only behind the dev flag (?dev / ?step / localhost)
  window.__scene = scene; window.__camera = camera;   // (was swallowed by the comment above; __cam left alone: interiors uses it for the cam controller)
  scene.fog = new THREE.Fog(0xb4b8bc, 10, 125);   // built-in fog for the few unlit (MeshBasic) props/signs, synced to the PSX fog every frame
  penthousePad(S, ground); try { despike(ground); riverWall(S, ground); } catch (e) { console.warn('despike', e); } try { underClear(S, ground); } catch (e) { console.warn('underclear', e); } try { applyRamps(S, ground, RFX, EASTD, EAST_FINE); } catch (e) { console.warn('ramps', e); } const TUNH = carveTunnel(ground); const [fb0, fb1, fb2, fb3] = S.play.bounds; try { ground.press = withApronPress(roadPress(EASTD ? S.roads.concat(EASTD.roads) : S.roads), RFX); } catch (e) { console.warn('roadPress', e); } const terrain = EASTD ? ground.mesh(terrainMaterial(T, meta), EAST_FINE, true) : ground.mesh(terrainMaterial(T, meta), [fb0 - 120, fb1 - 120, Math.min(fb2 + 120, S.play.fineMaxX ?? 1e9), Math.max(fb3 + 120, 1040)]); scene.add(terrain);
  TUNH.restore(); S.grind = S.grind.filter(([, pts]) => !pts.some(q => inTunnelZone(q[0], q[1], 0.3, false))); S.grind.push(...tunnelRails((x, y) => ground.at(x, y)), ...militaryRails(S));   // roads/props drape at grade; re-carved for physics after the world is built
  { // 11th St E tunnel: foot/cycle paths stop at the ramp walls (the ramp slab is the path) — split them around the corridor
    const out = []; for (const r of S.roads) { if (!['footway', 'path', 'cycleway', 'steps', 'pedestrian'].includes(r.k) || !r.pts.some(q => inTunnelZone(q[0], q[1], 0.5))) { out.push(r); continue; }
      let run = [], hr = []; const flush = () => { if (run.length >= 2) out.push({ ...r, pts: run, h: r.h ? hr : r.h }); run = []; hr = []; };
      r.pts.forEach((q, i) => { if (inTunnelZone(q[0], q[1], 0.5)) flush(); else { run.push(q); if (r.h) hr.push(r.h[i]); } }); flush(); }
    S.roads = out; }
  // far skirt beyond the data region (fogged) — M4: below sea level, so the island is ringed by water at the horizon
  const skirt = new THREE.Mesh(new THREE.RingGeometry(2600, 9000, 32, 1).rotateX(-Math.PI / 2).translate(-170, -3, 0), psxMaterial({ map: T.grass_dormant, tint: 0xb0a890 }));
  skirt.material.uniforms.uUvScale.value.set(400, 400); scene.add(skirt);

  const [xb0, yb0, xb1, yb1] = S.play.bounds;
  const playBox = (x, y) => (x > xb0 - 30 && x < xb1 + 30 && y > yb0 - 30 && y < yb1 + 30) || (S.play.extra || []).some(e => x > e[0] - 20 && x < e[2] + 20 && y > e[1] - 20 && y < e[3] + 20);
  const col = new Colliders(8);
  // no invisible walls (user): the outer play ring is replaced by the river (lethal ice), the quarantine fence and wreck pileups
  // (edges.js). The small inner rings are the freeway jersey runs, which are drawn.
  for (const r of S.play.walls.slice(1)) col.addRing(r, r.length > 2);
  try { broadwayPrep(S); } catch (e) { console.warn('broadwayPrep', e); }
  let TENTH_SKIP = []; try { TENTH_SKIP = preTenth(S); } catch (e) { console.warn('preTenth', e); } try { TENTH_SKIP.push(...preRuins(S)); } catch (e) { console.warn('preRuins', e); }
  const B = buildBuildings(S, ground, T, col, playBox, new Set([PENTHOUSE_ID, ...NORTH_SKIP, ...TENTH_SKIP])); scene.add(B.group);
  scene.add(buildRoads(S, ground, T));
  if (EASTD) for (const r of EASTD.roads) { if (r.oneway) r.ow = r.oneway; S.roads.push(r); }   // east-side drivable streets for traffic / life / the map (their meshes stream in eastside.js)
  yardTextures(T); scene.add(buildYards(S, ground, T, col, playBox));
  scene.add(buildBridges(S, ground, T, col));
  // bare late-November trees: near-LOD meshes + card sizes (tools/make_bare_trees.py)
  T.bark_dead = tex('tex/bark_dead.jpg');
  let treeProtos = null, treeCards = {};
  try {
    treeCards = await fetch('models/trees/cards.json').then(r => r.json()); treeProtos = {};
    const gl = new GLTFLoader();
    await Promise.all(['elm', 'ash', 'poplar', 'shrub'].map(async sp => { treeProtos[sp] = await Promise.all([0, 1, 2].map(async k => { const g = await gl.loadAsync(`models/trees/bare_${sp}_${k}.glb`); const gs = []; g.scene.updateMatrixWorld(true); g.scene.traverse(o => { if (o.isMesh) { const x = o.geometry.clone().applyMatrix4(o.matrixWorld); for (const a of Object.keys(x.attributes)) if (!['position', 'normal', 'uv'].includes(a)) x.deleteAttribute(a); gs.push(x); } }); return mergeGeometries(gs); })); }));
  } catch (e) { console.warn('trees', e); treeProtos = null; }
  // 11th St E tunnel: keep trees out of the ramp pits; the west (115 11th St E) end gets the huge old spruce + a big bare elm (2013/14 refs)
  
  { // no tree may poke through any bridge deck: drop trees within half-width + 5 m of a deck line whose deck is above the tree base
    const segs = []; for (const b of S.bridges || []) for (let i = 0; i < b.pts.length - 1; i++) segs.push([b.pts[i], b.pts[i + 1], (b.w || 10) / 2 + 5]);
    S.trees = S.trees.filter(t => { for (const [a, c, hw] of segs) { const dx = c[0] - a[0], dy = c[1] - a[1], L = dx * dx + dy * dy || 1; let u = ((t[0] - a[0]) * dx + (t[1] - a[1]) * dy) / L; if (u < 0 || u > 1) continue;
      if (Math.hypot(t[0] - a[0] - dx * u, t[1] - a[1] - dy * u) < hw && a[2] + (c[2] - a[2]) * u > (t[2] ?? ground.at(t[0], t[1])) + 1.5) return false; } return true; });
  }
  S.trees = S.trees.filter(t => !PELICAN_LOT.some(([xa, xb, ya, yb]) => t[0] > xa - 1 && t[0] < xb + 1 && t[1] > ya - 1 && t[1] < yb + 1));   // Pelican Market lot is paved (satellite)
  // Penthouse frontage (user layout photos): one big bare boulevard elm at the Y-split, a tall spruce in the lawn left of the entrance
  S.trees = S.trees.filter(t => !(t[0] > -478 && t[0] < -438 && t[1] > 296 && t[1] < 313) && !(Math.abs(t[0] + 445.9) < 0.5 && Math.abs(t[1] - 315.2) < 0.5));
  S.trees.push([-445.9, 315.6, ground.at(-445.9, 315.6), 'elm', 1.45, 250], [-446.0, 304.5, ground.at(-446.0, 304.5), 'spruce', 1.3, 90]);
  S.trees.push([-640.0, 452.0, ground.at(-640, 452), 'spruce', 1.75, 20], [-649.5, 439.5, ground.at(-649.5, 439.5), 'spruce', 1.35, 140], [-641.5, 438.5, ground.at(-641.5, 438.5), 'elm', 1.3, 75]);
  // satellite canopy infill (tools/sat_trees.py): cul-de-sac / tunnel back yards and the wooded slope at the Sask Cres underpass
  try { for (const [x, y, sp, sc, rot] of await fetch('data/sat_trees.json').then(r => r.json())) S.trees.push([x, y, ground.at(x, y), sp, sc, rot]); } catch (e) { console.warn('sat_trees', e); }
  // M11 (user: no trees/debris on roads): the three east-bank scene.json trees whose trunks stand inside a carriageway (audit r4notes/TODO.md)
  S.trees = S.trees.filter(t => ![[198.0, -969.8], [-600.1, 570.8], [-96.5, 506.2]].some(([x, y]) => Math.abs(t[0] - x) < 0.3 && Math.abs(t[1] - y) < 0.3));
  S.trees = S.trees.filter(t => !inTunnelZone(t[0], t[1], 1.2));   // 11th St E tunnel: nothing grows in the ramps or on the wall caps
  const trees = buildTrees(S, T, col, playBox, treeProtos, treeCards); scene.add(trees);
  scene.add(buildRiver(S, T));
  try { const P = await fetch('data/parkour.json').then(r => r.json());
    { const cell = 12, bg = new Map(); for (const b of S.buildings) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of b.f) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } for (let i = Math.floor(x0 / cell); i <= Math.floor(x1 / cell); i++) for (let j = Math.floor(y0 / cell); j <= Math.floor(y1 / cell); j++) { const k = i + ',' + j; (bg.get(k) || bg.set(k, []).get(k)).push(b.f); } }
      const inP = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
      const inB = (x, y) => (bg.get(Math.floor(x / cell) + ',' + Math.floor(y / cell)) || []).some(f => inP(x, y, f));
      // satellite + street-grid check (tools/fence_drop.py): drop inferred fences that run skewed across yards or show no line in the imagery
      try { const FD = new Set((await fetch('data/fence_drop.json').then(r => r.json())).drop); P.barriers = P.barriers.filter((b, i) => !FD.has(i)); } catch (e) { console.warn('fence_drop', e); }
      // satellite: the Penthouse rear lot and front lawn are open (no lot-line fences between the building and the lane / 10th St)
      P.barriers = P.barriers.filter(b => b.src?.startsWith('osm') || !b.pts.some(([x, y]) => x > -522 && x < -400 && y > 266.5 && y < 320));
      // refs/penthouse_south: chain-link (not wood board) along the south side of the gravel lane behind the Penthouse
      for (const b of P.barriers) if (b.k === 'fence' && b.pts.every(([x, y]) => x > -540 && x < -395 && y > 248 && y < 266.5)) { b.style = 'chainlink'; b.h = Math.min(b.h || 1.5, 1.5); }
      // Vlad's Gas Bar forecourt (Broadway/8th): open lot, no fence across the pumps (fence pieces fully inside the lot are dropped)
      for (const G of GAS_SITES) { const [x0, x1, y0, y1] = G.lot; P.barriers = P.barriers.filter(b => !b.pts.some(([x, y]) => x > x0 + 1 && x < x1 - 1 && y > y0 + 1 && y < y1 - 1)); }
      let r = cleanFences(P.barriers, inB); const r2 = cleanFences(r.barriers, inB); r = { ...r2, dropped: r.dropped + r2.dropped }; console.log('fences', P.barriers.length, '->', r.barriers.length, 'runs; dropped', r.dropped, 'of', r.pieces, 'pieces'); window.__FENCES = { before: P.barriers.length, after: r.barriers.length, dropped: r.dropped, pieces: r.pieces }; P.barriers = r.barriers; }
    scene.add(buildFences(P, ground, T, col)); } catch (e) { console.warn('fences', e); }
  const PH = await buildPenthouse(S, ground, T, col, scene);
  // pier plinths under the Buckwold (skateable ledges)
  { const g = []; for (const [x, y, a, sx, sy] of S.plinths) { const z = ground.at(x, y); g.push(new THREE.BoxGeometry(sx, 0.55, sy).rotateY(a * Math.PI / 180).translate(x, z + 0.22, -y)); }
    if (g.length) { const m = new THREE.Mesh(mergeGeometries(g), psxMaterial({ map: T.bridge_concrete })); m.frustumCulled = false; scene.add(m); } }
  let BWY = null; try { BWY = buildBroadway({ S, ground, T, col }); scene.add(BWY.group); } catch (e) { console.warn('broadway', e); }
  try { const BWN = buildBwNorth({ S, ground, col, scene }); window.__BWN = BWN.counts; } catch (e) { console.warn('bwnorth', e); }
  try { scene.add(buildChurches({ S, ground, col })); scene.add(buildBwSite({ S, ground, col })); } catch (e) { console.warn('bw2009 churches/site', e); }
  try { scene.add(buildUnderpass(ground, T, col, Geo)); } catch (e) { console.warn('underpass', e); }
  // 2007 parked cars (original models) — the old CC0 car set is removed
  const PARKED = await fetch('data/east/parked.json').then(r => r.json()).catch(() => []);   // M12d: 2009-ref curb parking density (tools/m12_parked.py)
  let CARS = null; try { CARS = await buildCars(ground, col, [...PARKED, ...GREY_CARS, ...LOT063_CARS, ...(PH?.cars || []), ...PELICAN_CARS, ...(BWY?.cars || []), ...(() => { try { return ruinCars(BWY?.cars, S); } catch (e) { console.warn('ruinCars', e); return []; } })(), ...militaryCars(S), ...TENTH_CARS, { m: 'silverado', x: -189.2, y: 683.6, z: 13.52, a: 114, c: 'maroon', wreck: true } /* Ron's pickup at the Traffic Bridge break (LW2) */]); scene.add(CARS); } catch (e) { console.warn('cars', e); }
  const PROPS = buildProps(S, ground, T, col, null); scene.add(PROPS);

  // light drifting flurries (PS2-style soft round flakes, camera-relative box, wind drift) — hidden indoors and in the tunnel
  const NF = 520, FB = 26, fp = new Float32Array(NF * 3), fph = new Float32Array(NF); for (let i = 0; i < NF; i++) { fp[i * 3] = (Math.random() - 0.5) * 2 * FB; fp[i * 3 + 1] = (Math.random() - 0.5) * 2 * FB * 0.6; fp[i * 3 + 2] = (Math.random() - 0.5) * 2 * FB; fph[i] = Math.random() * 6.28; }
  const flakeTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d'), gr = x.createRadialGradient(8, 8, 0, 8, 8, 8); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(245,248,252,0.8)'); gr.addColorStop(1, 'rgba(240,244,250,0)'); x.fillStyle = gr; x.fillRect(0, 0, 16, 16); const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; return t; })();
  const flur = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(fp, 3)), new THREE.PointsMaterial({ color: 0xf2f4f8, map: flakeTex, size: 0.09, sizeAttenuation: true, transparent: true, depthWrite: false, opacity: 0.85, fog: false }));
  flur.frustumCulled = false; flur.renderOrder = 5; scene.add(flur);
  const inTunnel = (x, y, h) => inTunnelBox(x, y, h);

  // ---------- grind lines (real curbs, OSM stairs handrails, OSM benches, jersey barriers, pier plinths) ----------
  const glines = [], gcell = 6, ggrid = new Map(), gk = (i, j) => i * 73856093 ^ j * 19349663;
  const addGrindLine = (kind, pts) => {
    const P = pts.map(p => ({ x: p[0], y: p[1], z: kind === 'rail_abs' ? p[2] : ground.at(p[0], p[1]) + (kind === 'curb' ? 0.25 : p[2] + (kind === 'bench' ? 0.04 : 0)) }));
    const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y));
    const li = glines.push({ kind, P, cum, L: cum[cum.length - 1] }) - 1;
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i], b = P[i + 1];
      for (let x = Math.floor(Math.min(a.x, b.x) / gcell); x <= Math.floor(Math.max(a.x, b.x) / gcell); x++) for (let y = Math.floor(Math.min(a.y, b.y) / gcell); y <= Math.floor(Math.max(a.y, b.y) / gcell); y++) {
        const k = gk(x, y); let arr = ggrid.get(k); if (!arr) ggrid.set(k, arr = []); arr.push([li, i]);
      }
    }
  };
  for (const [kind, pts] of S.grind) addGrindLine(kind === 'rail_abs' ? 'rail_abs' : kind, pts);
  window.__addGrind = (kind, pts) => addGrindLine(kind, pts);   // late modules (tenth.js, ruins.js): kind 'rail_abs' with [x,y,zAbs] points
  const world = {
    ground, col, surface: (x, y, zMax) => { const s = col.surfaceAt(x, y, zMax, ground), r = roadAt(x, y); return r !== null && r > s && r - s < 0.45 && (zMax === undefined || r <= zMax + 0.3) ? r : s; },   // stand on the drawn road strip, not the terrain under it
    paved(x, y) {
      if (PH && PH.paved(x, y)) return true;
      if (window.__SOUTH?.paved(x, y)) return true;
      if (window.__EAST?.paved(x, y)) return true;
      const [bx0, by0, pw, ph] = S.play.paved; const i = Math.floor(x - bx0), j = ph - 1 - Math.floor(y - by0);
      if (i >= 0 && j >= 0 && i < pw && j < ph && pavedImg.d[(j * pw + i) * 4] > 127) return true;
      const r = meta.region, gi = Math.floor((x - r[0]) / 2), gj = gmImg.h - 1 - Math.floor((y - r[1]) / 2);
      if (gi < 0 || gj < 0 || gi >= gmImg.w || gj >= gmImg.h) return false; const c = gmImg.d[(gj * gmImg.w + gi) * 4]; return c === 6 || c === 7;
    },
    findGrind(x, y, z, yaw) {
      const arr = ggrid.get(gk(Math.floor(x / gcell), Math.floor(y / gcell))); if (!arr) return null;
      const hx = Math.cos(yaw), hy = Math.sin(yaw); let best = null;
      for (const [li, i] of arr) {
        const L = glines[li], a = L.P[i], b = L.P[i + 1], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1;
        let t = ((x - a.x) * dx + (y - a.y) * dy) / l2; t = Math.max(0, Math.min(1, t));
        const cx = a.x + dx * t, cy = a.y + dy * t, d = Math.hypot(x - cx, y - cy); if (d > 0.6) continue;
        const lz = a.z + (b.z - a.z) * t; if (z < lz - 0.45 || z > lz + 0.4) continue;
        const ln = Math.sqrt(l2), dot = (hx * dx + hy * dy) / ln; if (Math.abs(dot) < 0.45) continue;
        if (!best || d < best.d) best = { d, line: li, kind: L.kind, s: L.cum[i] + ln * t, dir: dot > 0 ? 1 : -1 };
      }
      return best;
    },
    grindPos(G) {
      const L = glines[G.line]; if (G.s < 0 || G.s > L.L) return null;
      let i = 1; while (i < L.cum.length - 1 && L.cum[i] < G.s) i++;
      const a = L.P[i - 1], b = L.P[i], t = (G.s - L.cum[i - 1]) / ((L.cum[i] - L.cum[i - 1]) || 1);
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, yaw: Math.atan2(b.y - a.y, b.x - a.x) };
    },
  };

  // ---------- player (spawns ON the board, outside the Penthouse Apartments, facing the river) ----------
  const model = await loadPlayer(T);
  try { initNpc(model); } catch (e) { console.warn('npc', e); }
  const player = new Player(scene, model, makeBoard(T), world);
  const spawnAt = () => { if (PRISON.on) { player.spawn(PRISON.spawn[0], PRISON.spawn[1], PRISON.spawn[2]); } else if (PH) { player.spawn(PH.entrance.x, PH.entrance.y + 4.5, Math.PI / 2); } else { const sp = S.play.spawn; player.spawn(sp[0], sp[1], 0); } player.mode = 'skate'; player.sub = 'ground'; };
  spawnAt();

  // ---------- input: GTA on foot, Skate on the board (keyboard+mouse w/ pointer lock, or gamepad) ----------
  const input = new Input(renderer.domElement); const flick = new Flick();
  const ui = { paused: false, tab: false, page: 'main' };
  const GAME_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyE', 'KeyC', 'KeyQ', 'KeyJ', 'KeyK', 'KeyL', 'KeyU', 'KeyI', 'KeyR', 'Digit1', 'Digit2', 'ShiftLeft', 'ShiftRight']);
  addEventListener('keydown', e => {
    if (e.repeat) return;
    if (window.__GH?.open && (e.code === 'Escape' || e.code === 'KeyM')) { window.__GH.toggle(false); if (!SHOT) renderer.domElement.requestPointerLock?.(); return; }
    if (e.code === 'KeyM' && !ui.paused) { window.__GH?.toggle(true); return; }
    if (ui.paused && !window.__GH?.open && menuKey(e.code)) { e.preventDefault(); return; }
    if (e.code === 'Escape' || e.code === 'KeyP') { if (e.code === 'KeyP' || !input.locked) setPause(!ui.paused); return; }
    if (e.code === 'Tab') { e.preventDefault(); if (!ui.paused && !window.__TITLE && !MS?.blocking) window.__INV?.toggle(); return; }   // t367u: Tab toggles the Pip-Boy/Tarkov inventory (STATS tab = the old scoreboard)
    if (ui.paused) return;
    if (PH?.state.inside && editorKey(e)) return;
    if (player.driving) return;
    if (GAME_KEYS.has(e.code)) player.keyDown(e.code);
  });
  addEventListener('keyup', e => { if (e.code === 'Tab') { e.preventDefault(); return; } if (GAME_KEYS.has(e.code)) player.keyUp(e.code); });
  addEventListener('blur', () => { ui.tab = false; for (const k of [...player.keys]) player.keyUp(k); });
  input.onUnlock = () => { if (!SHOT && !ui.tab && !ed.on && !window.__INV?.open) setPause(true); };
  input.onPad = id => player.pop('Controller connected', 2);
  function setPause(on) {
    if (on === ui.paused && on) return; if (window.__TITLE && on) return;
    ui.paused = on; player.paused = on; $('pause').style.display = on ? 'flex' : 'none'; showPage('main'); if (on) SFX.select(); else SFX.back();
    if (on) { for (const k of [...player.keys]) player.keyUp(k); if (document.pointerLockElement) document.exitPointerLock(); }
    else renderer.domElement.requestPointerLock?.();
  }
  // M7d pause menu: keyboard / gamepad navigation, Map, Jobs & Crews (faction standing + job list), Audio (mix buses), Quit to Title
  let msel = 0, quitArm = false;
  const mItems = () => { const pg = document.querySelector(`#pause .page[data-p="${ui.page}"]`); return pg ? [...pg.querySelectorAll('button, .slrow')] : []; };
  const mHi = () => { const it = mItems(); msel = Math.max(0, Math.min(it.length - 1, msel)); it.forEach((el, i) => el.classList.toggle('sel', i === msel)); it[msel]?.scrollIntoView?.({ block: 'nearest' }); };
  function renderJobs() { const MSx = MS, el = $('pjobs'); if (!MSx || !el) return; const F = MSx.FACTIONS || {}, R = MSx.S?.rep || {}, tier = MSx.repTier || (() => '');
    let h = '<h2>STANDING</h2>'; for (const [k, f] of Object.entries(F)) { const r = R[k] ?? 0, w = Math.abs(r) / 2, l = r >= 0 ? 50 : 50 - w; h += `<div class="jf"><span class="nm" style="color:${f.color}">${f.name}</span><span class="rb"><u></u><i style="left:${l}%;width:${w}%;background:${f.color}"></i></span><span class="tr">${r > 0 ? '+' : ''}${r} · ${tier(r)}</span></div>`; }
    h += '<h2>JOBS</h2>'; const D = MSx.S?.done || {}; for (const d of MSx.defs || []) { if (d.hidden?.(MSx)) continue; const done = !!D[d.id], locked = d.requires && !D[d.requires], act = MSx.active?.def === d || MSx.active === d;
      const st = act ? '<span class="st" style="color:#ffd23a">ACTIVE</span>' : done ? '<span class="st" style="color:#7ad07a">DONE ✓</span>' : locked ? '<span class="st" style="color:#8a8268">LOCKED</span>' : '<span class="st" style="color:#e8e6e0">AVAILABLE</span>';
      h += `<div class="jl">${st}<b style="color:${F[d.faction]?.color || '#f2efe6'}">${(d.title || d.id).replace(/^.*? — /, '')}</b> · ${d.giver || ''}</div>`; }
    el.innerHTML = h; }
  function renderAudio() { const el = $('paudio'); if (!el) return; el.innerHTML = BUSES.map(([k, n]) => { const v = Math.round(MIX.get(k) * 100); return `<div class="slrow" data-bus="${k}"><span>${n}</span><span class="bar"><i style="width:${v}%"></i></span><b>${v}</b></div>`; }).join('');
    el.querySelectorAll('.slrow').forEach(r => r.addEventListener('mousedown', (e) => { const b = r.querySelector('.bar').getBoundingClientRect(); if (e.clientX >= b.left) { MIX.set(r.dataset.bus, (e.clientX - b.left) / b.width); SFX.move(); const i = mItems().indexOf(r); renderAudio(); msel = i; mHi(); } })); }
  function pInfo() { const el = $('pinfo'); if (!el) return; const h = DAY?.h ?? 12, hh = Math.floor(h), mm = Math.floor((h - hh) * 60); const area = window.__GH?.area || ''; el.textContent = `${area ? area.toUpperCase() + ' · ' : ''}${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} · NOV 2007`; }
  function showPage(p) { ui.page = p; quitArm = false; const qb = document.querySelector('#pause [data-go="quit"]'); if (qb) qb.textContent = 'Quit to Title';
    if (p === 'jobs') renderJobs(); if (p === 'audio') renderAudio(); if (p === 'main') pInfo();
    for (const el of document.querySelectorAll('#pause .page')) el.style.display = el.dataset.p === p ? 'block' : 'none'; msel = 0; mHi(); }
  function mGo(g, b) { if (g === 'resume') setPause(false); else if (g === 'respawn') { PH?.state.inside && PH.exit(player); spawnAt(); setPause(false); }
    else if (g === 'map') { setPause(false); setTimeout(() => window.__GH?.toggle(true), 0); }
    else if (g === 'audiodef') { MIX.reset(); renderAudio(); mHi(); SFX.select(); }
    else if (g === 'quit') { if (!quitArm) { quitArm = true; b.textContent = 'Quit to Title — confirm (your progress is saved)'; SFX.move(); } else location.reload(); }
    else { showPage(g); SFX.select(); } }
  function menuKey(c) { if (!ui.paused) return false; const it = mItems();
    if (c === 'ArrowUp' || c === 'KeyW') { msel = (msel - 1 + it.length) % it.length; mHi(); SFX.move(); return true; }
    if (c === 'ArrowDown' || c === 'KeyS') { msel = (msel + 1) % it.length; mHi(); SFX.move(); return true; }
    const cur = it[msel];
    if ((c === 'ArrowLeft' || c === 'ArrowRight' || c === 'KeyA' || c === 'KeyD') && cur?.classList.contains('slrow')) { const k = cur.dataset.bus, d = (c === 'ArrowRight' || c === 'KeyD') ? 0.05 : -0.05; MIX.set(k, Math.round((MIX.get(k) + d) * 20) / 20); renderAudio(); mHi(); SFX.move(); return true; }
    if (c === 'Enter' || c === 'Space') { if (cur?.tagName === 'BUTTON') cur.click(); return true; }
    if (c === 'Escape' || c === 'Backspace') { if (ui.page !== 'main') { showPage('main'); SFX.back(); } else setPause(false); return true; }
    return false; }
  document.querySelectorAll('#pause [data-go]').forEach(b => b.addEventListener('click', () => mGo(b.dataset.go, b)));
  document.querySelector('#pause')?.addEventListener('mousemove', (e) => { const it = mItems(), i = it.indexOf(e.target.closest('button, .slrow')); if (i >= 0 && i !== msel) { msel = i; mHi(); } });
  // gamepad buttons -> the same actions as keys
  const PADMAP = { a: 'Space', y: 'KeyE', x: 'KeyC', b: 'KeyQ' }, PAD_BOARD = { a: 'Space', x: 'KeyJ', b: 'KeyK', y: 'KeyL' };
  function padEdges() {
    for (const ev of input.edges.splice(0)) {
      const [kind, b] = ev.a.split('_');
      if (kind === 'pad' && b === 'start') { setPause(!ui.paused); continue; }
      if (ui.paused && kind === 'pad' && !window.__GH?.open) { const m = { du: 'ArrowUp', dd: 'ArrowDown', dl: 'ArrowLeft', dr: 'ArrowRight', a: 'Enter', b: 'Escape' }[b]; if (m) { menuKey(m); continue; } }
      if (b === 'back') { ui.tab = kind === 'pad'; continue; }
      if (ui.paused) continue;
      if (PH?.state.inside && ed.on && kind === 'pad') { if (b === 'a') PH.commit(); else if (b === 'b') PH.remove(player.p.x, player.p.y); else if (b === 'lb') cycle(-1); else if (b === 'rb') cycle(1); else if (b === 'x') PH.rotate(Math.PI / 4); else if (b === 'y') toggleEd(); continue; }
      if (kind === 'pad' && (b === 'dd' || (b === 'y' && VEH?.driving))) { VEH?.toggle(); continue; }   // D-pad down (or Y while driving): get in / out of a car   // D-pad down: get in / out of a car
      if (b === 'dl' || b === 'dr') { if (kind === 'pad' && !player.driving) player.selectSlot(b === 'dl' ? 'primary' : 'secondary'); continue; }
      // on the board (cheapskate-style layout): A ollie · X flip · B grab · Y grind · LB/RB spin · LT/RT revert · D-pad up step off
      const onBoard = player.mode === 'skate' && !player.driving;
      if (b === 'lb' || b === 'rb') { const c = b === 'lb' ? 'SpinL' : 'SpinR'; if (kind === 'pad') player.keyDown(c); else player.keyUp(c); continue; }
      if (onBoard && b === 'du') { if (kind === 'pad') player.keyDown('KeyE'); else player.keyUp('KeyE'); continue; }
      const code = onBoard ? PAD_BOARD[b] : PADMAP[b]; if (!code) continue;
      if (kind === 'pad') player.keyDown(code); else player.keyUp(code);
    }
  }

  // ---------- room editor (5th-floor unit only) ----------
  const ed = PH ? PH.ed : { on: false };
  const cycle = d => { ed.cat = (ed.cat + d + PH.CATALOG.length) % PH.CATALOG.length; };
  const toggleEd = () => { ed.on = !ed.on; if (!ed.on) PH.clearGhost(); };
  function editorKey(e) {
    if (e.code === 'KeyF') { toggleEd(); return true; }
    if (!ed.on) return false;
    const m = { BracketLeft: () => cycle(-1), BracketRight: () => cycle(1), KeyR: () => PH.rotate(Math.PI / 4), Enter: () => PH.commit(), KeyX: () => PH.remove(player.p.x, player.p.y), Backspace: () => PH.remove(player.p.x, player.p.y), KeyG: () => PH.pickUp(player.p.x, player.p.y) };
    if (m[e.code]) { m[e.code](); return true; } return false;
  }
  renderer.domElement.addEventListener('mousedown', e => { if (ed.on && e.button === 0 && input.locked) PH.commit(); });
  // mouse wheel: cycles primary/secondary (room editor: cycles items; Shift+wheel zooms the camera)
  let wheelT = 0;
  addEventListener('wheel', e => { if (ed.on) { cycle(e.deltaY > 0 ? 1 : -1); return; }
    // t369u: the wheel zooms continuously from far third person ALL the way into first person (below 1.2 = FP). Slots: R / 1 / 2.
    if (ui.paused || player.driving || !e.deltaY || window.__INV?.open) return; const st = Math.min(1.2, Math.abs(e.deltaY) / 100) * 0.45 * Math.sign(e.deltaY);
    cam.dist = cam.dist < 1.2 ? (st > 0 ? 1.25 : 0.6) : Math.max(0.6, Math.min(9, cam.dist + st * (cam.dist > 4 ? 1.6 : 1))); if (cam.dist < 1.2) cam.dist = 0.6; });
  // slot switch HUD flash: icon + item name, centre-right, fades after ~1.2 s
  { const fl = document.createElement('div'); fl.id = 'slotflash'; fl.style.cssText = 'position:fixed;right:4.5%;top:22%;display:flex;align-items:center;gap:10px;font-family:Questrial,Arial;font-size:20px;color:#fff;text-shadow:0 0 3px #000,1px 1px 2px #000;opacity:0;transition:opacity .25s;pointer-events:none;z-index:30;background:rgba(0,0,0,.35);padding:6px 12px 6px 8px;border-radius:4px';
    fl.innerHTML = '<img style="width:42px;height:42px;filter:drop-shadow(0 0 2px #000)"><div><small style="display:block;font-size:12px;letter-spacing:2px;color:#cfe8a0"></small><b></b></div>'; document.body.appendChild(fl); let to = 0;
    window.__slotFlash = (P) => { const it = P.loadout[P.activeSlot]; const w = it ? (/skate/i.test(it) ? { icon: 'skateboard' } : (window.__weaponOf?.(it) || { icon: 'pistol-gun' })) : null;
      fl.querySelector('img').src = `icons/${w ? w.icon : 'skateboard'}.svg`; fl.querySelector('img').style.opacity = it ? 1 : 0.3; fl.querySelector('small').textContent = P.activeSlot.toUpperCase(); fl.querySelector('b').textContent = it || 'empty';
      fl.style.opacity = 1; clearTimeout(to); to = setTimeout(() => fl.style.opacity = 0, 1200); }; }

  // ---------- camera rig ----------
  // on foot: GTA follow cam — mouse/right stick orbit, recentres behind you once you move and stop looking.
  // on board: Skate cam — low and close behind the board, follows the board heading; mouse look is a temporary offset.
  const cam = { yaw: Math.PI / 2, pitch: 0.18, dist: 4.2, off: 0, lastLook: -10, cur: null };
  const sunDir = new THREE.Vector3(-0.55, 0.32, 0.45).normalize();   // low November sun from the south-west, behind cloud
  const _sv = new THREE.Vector3(); let SUN = null; try { SUN = installSun({ renderer, scene, camera, sunDir, Q, quality: QUALITY }); } catch (e) { console.warn('sun', e); }   // m24 sun pass: shadow cascade (sun.js)
  const clock = new THREE.Clock(); let frames = 0;
  if (FIXED) clock.getDelta = function () { this.elapsedTime += 1 / FPS; return 1 / FPS; };   // virtual clock: animation time follows frames, not wall time
  const fixedCam = setupShot(SHOT, player, cam, S, ground, PH);
  const tmp = new THREE.Vector3();
  // t359u camera: on foot = over-the-shoulder TPS rig (shoulder offset, Z swaps, RMB aim: arm 2.1 m, FOV 70->50, slower look,
  // recoil kick), on board = low chase cam that frames tricks (pivot 1.0 m, arm 3.3, pulls back + up in the air, FOV 70->84 with
  // speed). Both share a lagged pivot (vertical lag on board kills grind/ramp jitter), a foot<->board blend, and a two-stage
  // collision probe (pivot->shoulder, shoulder->camera) so the camera never ends up inside a wall.
  const rig = { sk: 0, piv: null, dsm: 4.2, sh: 0, air: 0, fov: 70, fp: 0 };
  let FPV = null; try { FPV = buildFPView({ scene, camera, player, input }); window.__FPV = FPV; } catch (e) { console.warn('fpview', e); }
  function updateCamera(dt) {
    const skate = player.mode === 'skate' && player.sub !== 'bail';
    const SHT = window.__SHOOT; SHT?.update(dt, !!(MS?.cross && MS.cross.style.display === 'block'));
    const aimK = skate ? 0 : (SHT?.st.aimK || 0), ls = SHT && !skate ? SHT.lookScale() : 1;
    const L = input.takeLook(); const looked = L.x || L.y;
    if (looked) { cam.lastLook = clock.elapsedTime; }
    rig.sk += ((skate ? 1 : 0) - rig.sk) * Math.min(1, dt * 4); if (SHOT || dt === 0) rig.sk = skate ? 1 : 0;
    rig.air += ((skate && player.sub === 'air' ? 1 : 0) - rig.air) * Math.min(1, dt * 3);
    if (skate) {
      // chase: yaw follows the heading at 2/s (4/s steering); in the air it follows the travel line (not the spin) so tricks stay framed
      cam.off -= L.x * 0.0035; cam.pitch = Math.max(-0.15, Math.min(1.0, cam.pitch + L.y * 0.0025));
      const follow = (Math.abs(input.move().x) > 0.01 ? 4 : 2);
      if (clock.elapsedTime - cam.lastLook > 0.35) { cam.off *= Math.max(0, 1 - dt * follow); cam.pitch += ((0.27 + 0.1 * rig.air) - cam.pitch) * Math.min(1, dt * follow); }
      const target = (player.sub === 'air' && player.vh != null ? player.vh : player.yaw) + cam.off; let d = target - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      cam.yaw += d * Math.min(1, dt * follow);
      cam.want = 3.3 + 0.6 * rig.air;
    } else {
      cam.yaw -= L.x * 0.0035 * ls; cam.pitch = Math.max(rig.fp > 0.5 ? -1.35 : -0.6, Math.min(rig.fp > 0.5 ? 1.35 : 1.2, cam.pitch + L.y * 0.0025 * ls)); cam.off = 0;
      const moving = Math.hypot(player.hv.x, player.hv.y) > 0.6;
      if (rig.fp < 0.5 && aimK < 0.05 && moving && clock.elapsedTime - cam.lastLook > 1.6 && player.sub !== 'hang') { let d = player.yaw - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); cam.yaw += d * Math.min(1, dt * 1.3); cam.pitch += (0.2 - cam.pitch) * Math.min(1, dt); }
      const base = PH?.state.inside ? 3.4 : 3.9; cam.want = base + (2.1 - base) * aimK; if (PH?.state.inside && clock.elapsedTime - cam.lastLook > 1.6 && aimK < 0.05) cam.pitch += (0.32 - cam.pitch) * Math.min(1, dt);
    }
    if (window.__SWIM?.on && !skate) cam.want = window.__SWIM.under ? 1.85 : 2.05;   // m62b: closer swim cam (the default 3.9 m TPS arm made the swimmer look tiny)
    const sk = rig.sk, kick = SHT && !skate ? SHT.cam() : { kickP: 0, kickY: 0, side: 1 };
    const zoom = cam.want * cam.dist / 4.2;
    const h = (window.__SWIM?.on && !skate) ? (window.__SWIM.under ? 0.2 : 0.42) : (1.55 * (1 - sk) + 1.0 * sk + 0.05 * aimK);
    { const vt = Math.max(0, Math.min(1, ((player.v || 0) - 4) / 8)); const fv = skate ? 70 + 14 * vt + 3 * rig.air : 70 - 20 * aimK; rig.fov += (fv - rig.fov) * Math.min(1, dt * (aimK > 0.02 ? 14 : 4)); if (SHOT || dt === 0) rig.fov = fv; if (Math.abs(camera.fov - rig.fov) > 0.01) { camera.fov = rig.fov; camera.updateProjectionMatrix(); } }
    // lagged pivot: horizontal follows tight, vertical lags more on the board (grinds/ramps/landings don't shake the frame)
    const want = V(player.p.x, player.p.y, player.z + h);
    if (!rig.piv || SHOT || dt === 0 || rig.piv.distanceToSquared(want) > 400) rig.piv = want.clone();
    else { const kh = Math.min(1, dt * (aimK > 0.5 ? 30 : 16)), kv = Math.min(1, dt * (skate ? 5 : 10)); rig.piv.x += (want.x - rig.piv.x) * kh; rig.piv.z += (want.z - rig.piv.z) * kh; rig.piv.y += (want.y - rig.piv.y) * kv; rig.piv.y = Math.max(want.y - 0.6, Math.min(want.y + 0.6, rig.piv.y)); }
    const tgt = rig.piv;
    const yaw = cam.yaw + kick.kickY, pitch = cam.pitch - kick.kickP;
    const cp = Math.max(Math.cos(pitch), 1e-3), dx = -Math.cos(yaw) * Math.cos(pitch), dy = -Math.sin(yaw) * Math.cos(pitch);
    // shoulder: offset to the camera's right (side=+1) / left; zero on the board
    const rx = Math.sin(yaw), ry = -Math.cos(yaw);   // right vector (x east, y north) for heading yaw
    let shW = (0.55 + 0.2 * aimK) * (kick.side || 1) * (1 - sk);
    if (Math.abs(shW) > 0.05) { const sg = Math.sign(shW), hs = col.probe(player.p.x, player.p.y, rx * sg, ry * sg, Math.abs(shW) + 0.25, player.z + 0.3, 0.6); if (hs) shW = sg * Math.max(0, Math.min(Math.abs(shW), hs.t - 0.25)); }
    rig.sh += (shW - rig.sh) * Math.min(1, dt * 10); if (SHOT || dt === 0) rig.sh = shW; if (Math.abs(rig.sh) > Math.abs(shW) && Math.sign(rig.sh) === Math.sign(shW || rig.sh)) rig.sh = shW;
    const sx = tgt.x + rx * rig.sh, sy = -tgt.z + ry * rig.sh;   // shoulder point (world x/y)
    // collision: pull in against walls/buildings/trees between the shoulder point and the camera (snap in, ease out)
    let dist = zoom;
    const hit = col.probe(sx, sy, dx / cp, dy / cp, zoom * cp, player.z + 0.3, 0.6);
    if (hit) dist = Math.min(dist, Math.max(0.5, hit.t / cp - 0.3));
    if (SHOT || dt === 0 || dist < rig.dsm) rig.dsm = dist; else rig.dsm += (dist - rig.dsm) * Math.min(1, dt * 4);
    const look = V(sx, sy, tgt.y);
    const p = look.clone().add(tmp.set(dx * rig.dsm, Math.sin(pitch) * rig.dsm, -dy * rig.dsm));
    if (!window.__SWIM?.camClamp(p)) { const gz = world.surface(p.x, -p.z, p.y + 0.5) + 0.35; if (p.y < gz) p.y = gz; }   // m60: the swim cam may go under water
    if (PH?.state.inside) { const c = PH.uz + 2.25; if (p.y > c) p.y = c; }
    { const ic = window.__INT?.ceilAt(); if (ic != null) { const c = ic - 0.35; if (p.y > c) p.y = c; } }
    // M9d first person: blend the camera from the TPS rig into the eyes (body hidden, viewmodel on)
    const fpOn = cam.dist < 1.2 && !skate && player.mode === 'walk' && !player.driving && !SHOT; rig.fp += ((fpOn ? 1 : 0) - rig.fp) * Math.min(1, dt * 9); if (dt === 0) rig.fp = fpOn ? 1 : 0; if (rig.fp < 0.002) rig.fp = 0; if (rig.fp > 0.995) rig.fp = 1;
    window.__FP = rig.fp > 0.5; player.fpMode = window.__FP;
    if (rig.fp > 0) { const eh = player.fpSlide > 0 ? 0.95 : player.fpCrouch ? 1.12 : 1.62, bob = Math.sin((FPV?.st.bob || 0) * 2) * 0.025 * Math.min(1, Math.hypot(player.hv.x, player.hv.y) / 4);
      rig.eye = (rig.eye ?? eh) + (eh - (rig.eye ?? eh)) * Math.min(1, dt * 12);
      const eye = V(player.p.x + Math.cos(cam.yaw) * 0.08, player.p.y + Math.sin(cam.yaw) * 0.08, player.z + rig.eye + bob); p.lerp(eye, rig.fp); }
    if (!player.driving && (rig.fp > 0 || rig.fpWas)) { player.obj.visible = rig.fp <= 0.6; } rig.fpWas = rig.fp > 0;
    cam.cur = p; camera.position.copy(p);
    if (rig.fp > 0.5) camera.lookAt(p.x - dx * 10, p.y - Math.sin(pitch) * 10, p.z + dy * 10); else camera.lookAt(look.x - dx * 10, look.y - Math.sin(pitch) * 10, look.z + dy * 10);
    if (rig.fp > 0.5) { const fv = 72 - 20 * (input.rmb ? 1 : 0); rig.fpfov = (rig.fpfov ?? 72) + (fv - (rig.fpfov ?? 72)) * Math.min(1, dt * 14); camera.fov = rig.fpfov; camera.updateProjectionMatrix(); }
    FPV?.update(dt, rig.fp > 0.6, cam);
    if (window.__QUEASY > 0) { const q = Math.min(1, window.__QUEASY), tt = clock.elapsedTime; camera.rotation.z += Math.sin(tt * 1.9) * 0.07 * q; camera.position.y += Math.sin(tt * 1.3) * 0.08 * q; }   // Rot Bloom sickness
  }

  let DT = null; try { DT = buildDoorTrans(); window.__DOORT = DT; const Q = (window.__DOORQ ||= []); for (const d of Q) DT.addDoor(d); Q.push = (...a) => { for (const d of a) DT.addDoor(d); return DT.doors.length; }; } catch (e) { console.warn('doortrans', e); }
  let MS = null; try { MS = new Missions({ scene, camera, player, ground, col }); window.__MS = MS; } catch (e) { console.warn('missions', e); }
  try { initShooter({ input, player }); } catch (e) { console.warn('shooter', e); }
  const DAY = makeDay({ PSX, sky: SKY, post, Q, sunDir, save: MS?.S }); window.__DAY = DAY; try { installLook({ PSX, post, camera, ground, QUALITY, Q, player }); } catch (e) { console.warn('look', e); } if (window.__QA) window.__QA.post = post; if (window.__pinFog) { DAY.fogPinned = true; PSX.uniforms.uFog.value.set(...window.__pinFog); } for (const L of (PH?.litLights || [])) DAY.addLight({ ...L, k: () => DAY.n || 0 }); for (const L of (PH?.garLights || [])) DAY.addLight({ ...L, k: L.night ? () => DAY.n || 0 : () => 1 });
  for (const L of (PH?.unitx?.LAMPS || []).slice(0, 4)) DAY.addLight({ pos: L.p, col: L.c.clone().multiplyScalar(0.8), r: L.rad, k: () => (PH.state.inside ? 1 : 0) });
  if (PH?.unitx) addEventListener('keydown', (e) => { if (e.code !== 'KeyT' || e.repeat || !PH.state.inside) return; const bd = PH.unitx.bed; if (Math.hypot(player.p.x - bd.x, player.p.y - bd.y) > 1.9) return; e.stopImmediatePropagation(); sleepInUnit(); }, true);
  function sleepInUnit() { if (PH._sleeping) return; PH._sleeping = true; let f = document.getElementById('sleepfade'); if (!f) { f = document.createElement('div'); f.id = 'sleepfade'; f.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;transition:opacity 1.2s;pointer-events:none;z-index:50;display:flex;align-items:center;justify-content:center;color:#d8d0c0;font:600 28px Questrial,sans-serif;letter-spacing:4px'; document.body.appendChild(f); }
    f.textContent = 'zzz'; requestAnimationFrame(() => (f.style.opacity = '1'));
    setTimeout(() => { const from = DAY.h, h = from < 6 ? 8 : from >= 20 ? 8 + 24 : from + 6; DAY.set(h % 24); if (LIFE) { LIFE.hp = 100; LIFE.dead = false; } player.cripple = {}; player.stam = 1; player.winded = false; window.dispatchEvent(new CustomEvent('exhibit-sleep', { detail: { from, to: DAY.h } }));
      f.textContent = 'Rested · ' + DAY.clock(); setTimeout(() => { f.style.opacity = '0'; PH._sleeping = false; player.pop?.('Slept it off: full health, injuries mended', 3); }, 1100); }, 1300); } for (const L of (BWY?.lights || [])) DAY.addLight({ ...L, k: () => DAY.n || 0 });
  TUNH.recarve(); try { buildTunnel({ scene, ground, col, saved: TUNH.saved, T, DAY, terrainMat: terrain.children[0]?.material }); } catch (e) { console.warn('tunnel', e); }
  let LIFE = null; try { LIFE = new Life({ scene, S, ground, col, player, missions: MS, camera }); MS.life = LIFE; LIFE.respawn = () => { VEH?.driving && VEH.exit(); PH?.state.inside && PH.exit(player); spawnAt(); }; window.__LIFE = LIFE; } catch (e) { console.warn('life', e); }
  let GH = null; try { GH = makeGtaHud({ S, player, life: LIFE, missions: MS, PH, DAY, ui, camera }); window.__GH = GH; } catch (e) { console.warn('gtahud', e); }
  let PEL = null; try { PEL = buildPelican({ scene, ground, DAY }); } catch (e) { console.warn('pelican', e); }
  try { buildTomHortons({ scene, ground, col, life: LIFE, makePerson }); } catch (e) { console.warn('tom', e); }
  try {   // PS2-density OSM clutter; keep it out of buildings, the Penthouse lot, the tunnel pits and Vlad Norton's lots
    const cell = 12, bgrid = new Map(); for (const b of S.buildings) { const f = b.f; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of f) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      for (let i = Math.floor((x0 - 1) / cell); i <= Math.floor((x1 + 1) / cell); i++) for (let j = Math.floor((y0 - 1) / cell); j <= Math.floor((y1 + 1) / cell); j++) { const k = i + ',' + j; (bgrid.get(k) || bgrid.set(k, []).get(k)).push(f); } }
    const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
    const skip = (x, y) => { for (const [dx, dy] of [[0, 0], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]]) for (const f of bgrid.get(Math.floor((x + dx) / cell) + ',' + Math.floor((y + dy) / cell)) || []) if (inPoly(x + dx, y + dy, f)) return true;
      return (x > -500 && x < -420 && y > 270 && y < 330) || (x > -660 && x < -556 && y > 425 && y < 470) || inTunnelZone(x, y, 1) || !!tomAt(x, y, 30) || (x > -615 && x < -570 && y > 560 && y < 840); };
    const CL = buildClutter({ scene, S, ground, col, T, skip }); window.__CLUTTER = CL.counts; console.log('clutter', JSON.stringify(CL.counts));
    try { window.__DUMPSTERS = buildDumpsters({ scene, S, ground, col, T, skip }).n; } catch (e) { console.warn('dumpsters', e); }   // m62
  } catch (e) { console.warn('clutter', e); }
  try { window.__SOUTH = buildSouth({ scene, S, ground, T, col, DAY }); } catch (e) { console.warn('south', e); }
  (window.__TICKS ||= []).push(() => SKY.position.copy(camera.position));   // M5b: the dome follows the camera (the island now runs 7 km east of the origin)
  if (EASTD) try { const EA = buildEastSide({ scene, S, ground, T, col, DAY, treeCards, camera }); window.__EAST = EA; (window.__TICKS ||= []).push(() => EA.update()); EA.update(); } catch (e) { console.warn('east', e); }
  try { const RL = buildRiverLanding({ scene, S, ground, T, col, DAY, player, MS }); window.__RL = RL; (window.__TICKS ||= []).push(() => RL.update()); } catch (e) { console.warn('riverlanding', e); }
  try { window.__MIL = buildMilitary({ scene, S, col, life: LIFE, makePerson, DAY, T }); } catch (e) { console.warn('military', e); }
  let INT = null; try { INT = new Interiors({ scene, ground, col, player }); } catch (e) { console.warn('interiors', e); }
  let VIC = null; try { VIC = buildVictoria({ scene, ground, col, life: LIFE, missions: MS, player }); window.__VIC = VIC; MS?.addDef(VIC.def); } catch (e) { console.warn('victoria', e); }
  try { const RADIO = buildRadio({ input }); window.__RADIO = RADIO; (window.__TICKS ||= []).push(dt => RADIO.update(dt)); } catch (e) { console.warn('radio', e); }
  let CLOWNS = null; try { if (LIFE) { CLOWNS = buildClowns({ life: LIFE, player, ground, MS }); window.__CLOWNS = CLOWNS; (window.__TICKS ||= []).push(dt => CLOWNS.update(dt)); } } catch (e) { console.warn('clowns', e); }
  let TITLE = null;
  let BVD = null; try { BVD = buildBuenaVista({ scene, S, ground, col, life: LIFE, makePerson }); window.__BV = BVD; (window.__TICKS ||= []).push(dt => BVD.update?.(dt)); } catch (e) { console.warn('buenavista', e); }
  try { const TEN = buildTenth({ scene, S, ground, col }); window.__TENTH = TEN; } catch (e) { console.warn('tenth', e); }
  buildSigns({ scene, T }).then(r => { window.__SIGNS = r; }).catch(e => console.warn('signs', e));   // M12d generic storefront signs + awnings
  buildPoles({ scene, ground, T, col }).then(r => { window.__POLES = r; }).catch(e => console.warn('poles', e));   // M12d back-lane power poles + lines
  buildLamps({ scene, ground, player, DAY: window.__DAY || DAY, col }).then(r => { window.__LAMPS = r; }).catch(e => console.warn('lamps', e));   // M12d sodium pools (per-pixel ground patches + point lights), old box + east tiles
  buildCarnage({ scene, ground, T, col, player }).then(r => { window.__CARNAGE = r; }).catch(e => console.warn('carnage', e));   // M12b ramps/bodies/blood/debris/loot
  (window.__TICKS ||= []).push(function litterOnce() { const j = window.__TICKS.indexOf(litterOnce); if (j >= 0) window.__TICKS.splice(j, 1); try { window.__LITTER = buildLitter({ scene, S, ground, player }); } catch (e) { console.warn('litter', e); } });   /* first frame: deck/curb surfaces exist by then */
  try { const RU = buildRuins({ scene, S, ground, col, cx: S._bwcx }); window.__RUINS = RU; (window.__TICKS ||= []).push(dt => RU.update(dt)); } catch (e) { console.warn('ruins', e); }
  let ROT = null; try { ROT = buildRotary({ scene, S, ground, col, T }); window.__ROT = ROT; (window.__TICKS ||= []).push(dt => ROT.update(dt)); } catch (e) { console.warn('rotary', e); }
  try { const NAV = makeNav({ col, ground, scene, player }); (window.__TICKS ||= []).push(dt => NAV.update(dt)); } catch (e) { console.warn('nav', e); }
  try { const AN = buildAnomalies({ scene, ground, player, life: LIFE, missions: MS }); window.__ANOM = AN; (window.__TICKS ||= []).push(dt => AN.update(dt)); } catch (e) { console.warn('anomalies', e); }
  try { const ST = buildStorm({ scene, camera }); window.__STORM = ST; (window.__TICKS ||= []).push(dt => ST.update(dt)); } catch (e) { console.warn('storm', e); }
  try { window.__INV = buildInventory({ player, MS, life: LIFE }); } catch (e) { console.warn('inventory', e); }
  try { window.__CARS = CARS; const CT = buildContainers({ scene, player, MS, camera, life: LIFE }); window.__CONT = CT; (window.__TICKS ||= []).push(() => CT.update()); } catch (e) { console.warn('containers', e); }
  try { const SW = buildSwordsman({ scene, S, life: LIFE, MS }); window.__SW = SW; } catch (e) { console.warn('swordsman', e); }
  if (window.__QA) { window.__meleeOf = meleeOf; window.__MELEE_TABLE = MELEE.map(([re, m]) => [String(re), m]); window.__MELEESTAT = {}; }
  try { const VL = buildVlad({ INT, life: LIFE, GAS: GAS_SITES[0] }); window.__VLAD = VL; if (VL) (window.__TICKS ||= []).push(dt => VL.update(dt)); } catch (e) { console.warn('vlad', e); }
  let MQ = null; try { MQ = buildMarquee({ scene, ground, col, life: LIFE, missions: MS, player, INT, VIC }); window.__MQ = MQ; (window.__TICKS ||= []).push(dt => MQ.update(dt)); } catch (e) { console.warn('marquee', e); }
  try { const EX = buildExpo({ scene, S, ground, T, col, DAY, INT, life: LIFE, MS, player, CLOWNS }); (window.__TICKS ||= []).push(dt => EX.update(dt)); } catch (e) { console.warn('expo', e); }
  try { buildGreystone({ scene, ground, col, T }); } catch (e) { console.warn('greystone', e); }   // m21 Greystone 8th St E strip (0.63 / A-OK TIRE)
  try { buildDrinkSpots({ scene, ground, col }); } catch (e) { console.warn('drinkspots', e); }   // m24 Jones / Vitaminwater machines + coolers (caps currency)
  try { const CA = buildCasino({ scene, ground, T, col, INT, MS }); window.__CASINO = CA; (window.__TICKS ||= []).push(dt => CA.update(dt)); } catch (e) { console.warn('casino', e); }   // M12c Emerald Casino (real name, closed)
  try { window.__LST = buildListings({ INT, PH, player }); } catch (e) { console.warn('listings', e); }   // M9e: listing-based interiors (1202 Victoria, The Clothes Cafe, Penthouse commons)
  try { window.__SEW = buildSewers({ INT, MS, life: LIFE, scene, ground, col, T }); } catch (e) { console.warn('sewers', e); }   // m24 item 5: Nutana storm sewer + gators
  // m24 polish 1: prewarm shader programs for things first drawn later (sewer cell, manhole door scene, census crowd) so the first visit doesn't stall on a compile
  setTimeout(() => { try { const sg = window.__SEW?.def?.g; if (sg && renderer.compileAsync) { const v = sg.visible; sg.visible = true; renderer.compileAsync(sg, camera, scene).catch(() => {}); sg.visible = v; } window.__DOORT?.prewarm?.(renderer); } catch (e) { console.warn('prewarm', e); } }, 0);
  // m24 r2: Broadway's 2 first-visit programs were distance-hidden transparent ShaderMaterials (never in a compile pass); compile every hidden mesh once too
  setTimeout(() => { try { if (!renderer.compileAsync) return; const hid = []; scene.traverse(o => { if (!o.visible) { hid.push(o); o.visible = true; } }); const n0 = renderer.info.programs.length; renderer.compileAsync(scene, camera).then(() => { window.__PREWARM = { hidden: hid.length, before: n0, after: renderer.info.programs.length }; }).catch(() => {}); for (const o of hid) o.visible = false; } catch (e) { console.warn('prewarm2', e); } }, 50);
  if (LIFE) installCensus({ scene, life: LIFE, ground, renderer, camera }).catch(e => console.warn('census', e));   // m24 item 7: 219,900 zombies + characters
  try { const RAIL = buildRail({ scene, S, ground, T, col, DAY, player, MS, life: LIFE }); window.__RAIL = RAIL; if (RAIL) (window.__TICKS ||= []).push(dt => RAIL.update(dt)); } catch (e) { console.warn('rail', e); }
  if (EASTD) buildPitches({ scene, ground, T, col }).then(r => { window.__PITCHES = r; }).catch(e => console.warn('pitches', e));   // M10e east lawns (OSM sports grounds, east bank)
  if (EASTD) try { window.__FARMS = buildFarms({ scene, ground, T, col, treeCards, E: EASTD }); } catch (e) { console.warn('farms', e); }   // M8b north farmland
  try { const BUS = buildBus({ scene, S, ground, T, col, DAY, player, MS, life: LIFE }); window.__BUS = BUS; if (BUS) (window.__TICKS ||= []).push(dt => BUS.update(dt)); } catch (e) { console.warn('bus', e); }
  // m27 (user t424u: Rockstar / Dead Rising pass): make-everything-a-weapon street junk, the procedural city soundscape, survivors doing
  // ordinary things, wind-blown leaves (off the lanes). ?noamb skips the soundscape + leaves, ?noprops the junk (perf A/B)
  let PROPSM = null; if (!Q.has('noprops')) try { PROPSM = buildJunk({ scene, S, ground, col, player, life: LIFE, MS }); (window.__TICKS ||= []).push(dt => PROPSM.update(dt)); } catch (e) { console.warn('props', e); }
  if (!Q.has('nomalls')) try { const MALLS = buildMalls({ scene, ground, col, INT, life: LIFE, MS, player, props: PROPSM, camera }); if (MALLS) (window.__TICKS ||= []).push(dt => MALLS.update(dt)); } catch (e) { console.warn('malls', e); }   // m29+: walk-in mall interiors (Dead Rising)
  if (!Q.has('noamb')) { try { const AMB = buildAmbience({ S, player, camera, life: LIFE }); (window.__TICKS ||= []).push(dt => AMB.update(dt)); } catch (e) { console.warn('ambience', e); }
    try { const LV = buildLeaves({ scene, ground, player, inLane: PROPSM?.inLane }); (window.__TICKS ||= []).push(dt => LV.update(dt)); } catch (e) { console.warn('leaves', e); } }
  try { const AP = buildAmbPeds({ scene, life: LIFE, makePerson, col, ground }); if (AP) (window.__TICKS ||= []).push(dt => AP.update(dt)); } catch (e) { console.warn('ambpeds', e); }
  try { const JOBS = installFactionJobs({ MS, life: LIFE, ground }); window.__JOBS = JOBS; MS?.gate?.(); } catch (e) { console.warn('factionjobs', e); }   // t359u: six faction jobs
  if (EASTD && !Q.has('nonat')) try { const NATS = buildNaturists({ scene, ground, col, life: LIFE, MS, E: EASTD }); if (NATS) (window.__TICKS ||= []).push(dt => NATS.update(dt)); } catch (e) { console.warn('naturists', e); }   // m68
  installSideQuests({ MS, life: LIFE }).then(d => { window.__SQ = d; MS?.gate?.(); }).catch(e => console.warn('sidequests', e));   // M13: eight East-side side quests
  // M6c: split the merged city-sized static meshes into culled 220 m chunks + fog-distance cull (was ~9 M tris every frame)
  let CHUNK = null; if (new URLSearchParams(location.search).get('chunk') !== '0') try { const inGrp = (o, nm) => { for (let q = o; q; q = q.parent) if (nm.includes(q.name)) return true; return false; };
    scene.updateMatrixWorld(true); CHUNK = chunkStatic(scene, { skip: [o => (inGrp(o, ['eastside']) && !inGrp(o, ['eastcoast'])) || inGrp(o, ['cars', 'traffic', 'npcs', 'player'])] }); if (window.__QA) window.__QA.CHUNK = CHUNK; } catch (e) { console.warn('chunker', e); }
  // perf1: city-wide InstancedMeshes split into 400 m cells + per-render frustum cull of opted-out meshes (main camera and sun shadow camera)
  let PCH = null, PCULL = null; if (Q.get('pcull') !== '0') { try { PCH = chunkInstances(scene); } catch (e) { console.warn('perf chunks', e); } try { PCULL = installCull(renderer, scene, { getSunCam: () => SUN?.cam, mainCamera: camera }); } catch (e) { console.warn('perf cull', e); } }
  window.__PERF = { PCH, PCULL, QUALITY };
  const applyQuality = (n) => { Object.assign(QUALITY, PRESETS[n]); saveQuality(n); resize(); try { SUN?.setQuality(QUALITY); } catch (e) {} window.__NORAYS = !QUALITY.rays || undefined; };
  if (!QUALITY.rays) window.__NORAYS = true;
  addEventListener('keydown', e => { if (e.code !== 'F6') return; e.preventDefault(); const L = ['low', 'med', 'high'], n = L[(L.indexOf(QUALITY.name) + 1) % 3]; applyQuality(n); player.pop?.(`Quality: ${n.toUpperCase()}`, 1.8); });
  window.__SETPIECES = { INT, VIC, MQ };
  let EYES = null; try { EYES = new EyeFX({ camera, rt }); EYES.lists = [() => MS?.zombies || [], () => LIFE?.zombies || []]; EYES.hordes = () => LIFE?.hordes || []; EYES.hordeEye = LIFE?.hordeGeo?.userData?.eye; EYES.resize(IW, IH); window.__EYES = EYES; } catch (e) { console.warn('eyes', e); }
  post.material.uniforms.uDepth.value = rt.depthTexture || null;   // m24 sun pass: god-ray sky mask
  try { if (EYES && renderer.compileAsync) renderer.compileAsync(EYES.scene, camera).catch(() => {}); } catch (e) { console.warn('eyes prewarm', e); }   // m24 r2: the 2 Broadway first-visit programs = EyeFX ribbon + glow (own scene, first drawn when lit eyes appear)
  let EGG = null; try { EGG = new Easter({ scene, ground, player, missions: MS }); window.__EGG = EGG; } catch (e) { console.warn('easter', e); }
  let VEH = null; try { VEH = new VehicleManager({ scene, ground, col, player, input, cars: CARS }); window.__VEH = VEH; } catch (e) { console.warn('vehicle', e); }
  try { garagePersist(VEH); } catch (e) { console.warn('garage persist', e); }
  try { buildEsko({ scene, col, ground }); } catch (e) { console.warn('esko', e); }   // m24 polish 6: 2009 Esso pumps (parody ESKO)
  try { installFuel(); } catch (e) { console.warn('fuel', e); }   // m24 item 6: gas, pumps, jerry cans, siphoning
  // warm orange high-pressure sodium street lights at night (some dead, a few flickering — it's the end of the world)
  try { const lamps = PROPS.userData.lamps || [], lens = PROPS.userData.lens, SOD = new THREE.Color(2.0, 1.05, 0.34); let hsh = 1;
    for (const L of lamps) { hsh = (hsh * 16807) % 2147483647; const r = hsh / 2147483647; if (r < 0.18) continue; const fl = r > 0.93, ph = r * 100;
      DAY.addLight({ pos: V(L.x, L.y, L.z), col: SOD, r: 16, pri: 1.25, k: () => { const n = DAY.n || 0; if (n < 0.25) return 0; const f = fl ? (Math.sin(performance.now() / 1000 * 13 + ph) > -0.2 ? 1 : 0.1) : 1; return Math.min(1, (n - 0.25) * 2.5) * 0.85 * f; } }); }
    // the light pools: one merged additive decal mesh (a point light each would blow the 8-light budget)
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; { const x = cv.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.72)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); }   // M4: stronger pools
    const pos = [], uv = [], idx = []; const RP = 9.5; let hs2 = 1;
    for (const L of lamps) { hs2 = (hs2 * 16807) % 2147483647; if (hs2 / 2147483647 < 0.18) continue; const n0 = pos.length / 3;
      for (const [dx, dy, u, v] of [[-RP, -RP, 0, 0], [RP, -RP, 1, 0], [RP, RP, 1, 1], [-RP, RP, 0, 1]]) { const x = L.x + dx, y = L.y + dy, g = ground.at(x, y), sz = world.surface ? world.surface(x, y, g + 1.5) : g; pos.push(x, Math.max(g, Number.isFinite(sz) ? sz : g) + 0.09, -y); uv.push(u, v); }
      idx.push(n0, n0 + 1, n0 + 2, n0, n0 + 2, n0 + 3); }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); pg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); pg.setIndex(idx);
    const pools = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), color: 0xff9a36, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -3 }));
    pools.frustumCulled = false; pools.renderOrder = 2; pools.name = 'sodium-pools'; scene.add(pools);
    (window.__TICKS ||= []).push(() => { const n = DAY.n || 0; if (lens) lens.visible = n > 0.3; pools.visible = n > 0.25; pools.material.opacity = Math.min(1, (n - 0.25) * 2.5); }); } catch (e) { console.warn('sodium', e); }
  try { initGore(scene, ground); } catch (e) { console.warn('gore', e); }
  try { if (LIFE) { const CR = buildCripple({ player, life: LIFE }); (window.__TICKS ||= []).push(dt => CR.update(dt)); } } catch (e) { console.warn('cripple', e); }
  try { buildPlayerFx({ player, input, scene, cam: camera, camState: cam }); } catch (e) { console.warn('playerfx', e); }
  try { const VB = buildVladBays({ scene, col, ground, GAS: GAS_SITES[0], VEH, life: LIFE, player }); if (VB) { for (const L of VB.lights) DAY.addLight({ ...L, k: () => 1 }); (window.__TICKS ||= []).push(dt => VB.update(dt)); window.__VB = VB; } } catch (e) { console.warn('vlad bays', e); }
  let EDGES = null; try { EDGES = buildEdges({ scene, S, ground, col, life: LIFE, cars: CARS, player }); window.__EDGES = EDGES; } catch (e) { console.warn('edges', e); }
  try { const SWIM = buildSwim({ scene, S, ground, T, player, renderer, camera, cam, sky: SKY, DAY }); window.__SWIM = SWIM; (window.__TICKS ||= []).push(dt => SWIM.update(dt)); } catch (e) { console.warn('swim', e); }   // m60
  let TRAF = null; try { TRAF = new Traffic({ scene, S, ground, col, player, cars: CARS, life: LIFE, veh: VEH }); window.__TRAF = TRAF; } catch (e) { console.warn('traffic', e); }
  const CAP = makeCapture({ input, ground }); window.__REC = CAP.REC; window.__REPLAY = CAP.REPLAY; window.__CINE = CAP.CINE;
  let PRIS = null; try { PRIS = installPrisoner({ scene, S, ground, col, player, life: LIFE, DAY, PSX, camera, cam, MS }); } catch (e) { console.warn('prisoner', e); }   // m61
  try { const CRIME = installCrimeLife({ scene, ground, player, MS, INT, PH, DAY, life: LIFE }); if (CRIME) (window.__TICKS ||= []).push(dt => CRIME.update(dt)); } catch (e) { console.warn('crimelife', e); }   // m73
  const SETS = buildCutSets(scene); window.__SETS = SETS;   // cutscene-only interiors (5th-floor hall, rec room); usage __SETS.play('hall'|'rec', __CINE) lint-ok
  // ---- start-up safety net: never leave the player/camera under the terrain or at NaN, and never let one exception kill the loop ----
  const fin = v => Number.isFinite(v);
  const terrainAt = (x, y) => { const g = ground.at(x, y); return fin(g) ? g : 0; };
  let holdT = STEP ? 0 : 0.6, guardN = 0;   // hold the player still for the first moments after load (camera settles, nothing moves under the map)
  function guardPlayer() {
    if (VEH?.driving || PH?.state.inside || window.__INT?.inside || CAP.CINE.active || fixedCam) return;
    if (!fin(player.p.x) || !fin(player.p.y) || !fin(player.z) || !fin(player.v ?? 0)) { spawnAt(); cam.cur = null; if (guardN++ < 5) console.warn('guard: player NaN → respawn at the Penthouse'); return; }
    if (player.sub === 'swim') return;   // m60: divers are below the terrain sheet on purpose (swim.js keeps them above the bed)
    const g = terrainAt(player.p.x, player.p.y);
    if (player.z < g - 1.2 && !inTunnel(player.p.x, player.p.y, player.z)) { player.z = world.surface(player.p.x, player.p.y, g + 2) + 0.05; player.vz = 0; if (player.sub === 'air') player.sub = 'ground'; cam.cur = null; if (guardN++ < 5) console.warn('guard: player below terrain → snapped up'); }
  }
  function guardCamera() {
    const c = camera.position;
    if (!fin(c.x) || !fin(c.y) || !fin(c.z)) { cam.cur = null; c.copy(V(player.p.x - Math.cos(player.yaw) * 4, player.p.y - Math.sin(player.yaw) * 4, player.z + 2)); camera.lookAt(V(player.p.x, player.p.y, player.z + 1.2)); if (guardN++ < 5) console.warn('guard: camera NaN'); return; }
    if (PH?.state.inside || window.__INT?.inside || CAP.CINE.active || fixedCam || window.__POST || c.z > 20000) return;
    if (window.__SWIM?.on) return;   // m60: swim.js camClamp keeps the camera between the bed and the surface
    const g = terrainAt(c.x, -c.z);
    if (c.y < g + 0.25 && !inTunnel(c.x, -c.z, c.y)) { c.y = world.surface(c.x, -c.z, g + 2) + 0.4; if (cam.cur) cam.cur.y = c.y; }
    // 11th St E tunnel: keep the chase cam under the ceiling and between the walls while the player is inside
    { const pz = VEH?.driving ? (VEH.active?.z ?? player.z) : player.z, px = VEH?.driving ? (VEH.active?.x ?? player.p.x) : player.p.x, py = VEH?.driving ? (VEH.active?.y ?? player.p.y) : player.p.y;
      if (inTunnelBox(px, py, pz) || (inTunnelBox(c.x, -c.z, c.y - 1) && pz < TUNNEL.F + 2)) { const top = TUNNEL.F + TUNNEL.clear - 0.25, y0 = TUNNEL.yc - TUNNEL.w / 2 + 0.3, y1 = TUNNEL.yc + TUNNEL.w / 2 - 0.3; if (c.x > TUNNEL.x0 - 4 && c.x < TUNNEL.x1 + 4) { if (c.y > top) c.y = top; const cy = -c.z; if (cy < y0) c.z = -y0; else if (cy > y1) c.z = -y1; if (cam.cur) { cam.cur.y = c.y; cam.cur.z = c.z; } } } }
  }
  let frameErrs = 0;
  function frame() {
    try { frameBody(); } catch (e) { if (frameErrs++ < 5) { console.error('frame error', e); errToast(e); } }
    if (!STEP) requestAnimationFrame(frame);
  }
  function frameBody() {
    let dt = Math.min(clock.getDelta(), 0.05); if (FIXED) dt = 1 / FPS; frames++; if (window.__DIR) window.__DIR(dt, frames, window.__G); CAP.tick(dt);
    input.flickMode = player.mode === 'skate'; input.poll(dt); padEdges();
    DT?.update(dt, camera.aspect); if (!DT?.active) DT?.updateDoors(player, camera);
    if (!ui.paused && !window.__INV?.open && !DT?.active) {
      const mv = MS?.blocking ? { x: 0, y: 0 } : (window.__AXIS || input.move()); player.axis.x = mv.x; player.axis.y = mv.y; player.sprint = input.sprint();
      if (player.mode === 'skate') for (const ev of flick.update(input.flick, dt)) player.flickEvent(ev);
      if (input.pad && player.mode === 'skate') { const tr = Math.max(input.pad.lt || 0, input.pad.rt || 0) > 0.5; if (tr && !cam.trig) player.keyDown('Revert'); else if (!tr && cam.trig) player.keyUp('Revert'); cam.trig = tr; }
      if (holdT > 0) { holdT -= dt; player.v = 0; player.vz = 0; player.hv = { x: 0, y: 0 }; player.sync(dt); }
      else if (VEH?.driving) VEH.update(SHOT ? 1 / 30 : dt); else if ((!fixedCam || fixedCam.animate !== false) && !LIFE?.dead) player.update(SHOT ? 1 / 30 : dt, cam.yaw);
      guardPlayer(); EDGES?.update(SHOT ? 1 / 30 : dt); TRAF?.update(SHOT ? 1 / 30 : dt); tickSmoke(SHOT ? 1 / 30 : dt, scene);
      MS?.update(SHOT ? 1 / 30 : dt); LIFE?.update(SHOT ? 1 / 30 : dt); VIC?.update(SHOT ? 1 / 30 : dt); INT?.update(SHOT ? 1 / 30 : dt, clock.elapsedTime); for (const f of window.__TICKS || []) f(SHOT ? 1 / 30 : dt); EGG?.update(SHOT ? 1 / 30 : dt);
      PEL?.update(post.material.uniforms.uNight.value); BWY?.update(post.material.uniforms.uNight.value);
      if (PH && PH.lit) PH.lit.visible = post.material.uniforms.uNight.value > 0.35;
      if (PH) { if (PH.update(player, dt, clock.elapsedTime) === 'enter' && !CAP.CINE.active) SETS.play('hall', CAP.CINE); if (PH.state.inside && ed.on) PH.ghostAt(player.p.x, player.p.y, player.yaw); }
      if (PH?.state.inside && PH.unitx) { PH.unitx.update(dt, clock.elapsedTime, 1 - (DAY?.n || 0)); const bd = PH.unitx.bed, near = Math.hypot(player.p.x - bd.x, player.p.y - bd.y) < 1.9; if (near && !PH._bedHint) { player.pop?.('T — sleep (heal + mend injuries)', 2.5); } PH._bedHint = near; }
    }
    if (VEH?.driving && (!fixedCam || fixedCam.follow)) VEH.updateCamera(camera, SHOT ? 1 / 30 : dt, input.takeLook());
    else if (TITLE?.active) { TITLE.update(SHOT ? 1 / 30 : dt); TITLE.camera(camera); }
    else if (!fixedCam || fixedCam.follow) updateCamera(SHOT ? 1 / 30 : dt);
    else { if (fixedCam.fov && camera.fov !== fixedCam.fov) { camera.fov = fixedCam.fov; camera.updateProjectionMatrix(); } camera.position.copy(fixedCam.pos); camera.lookAt(fixedCam.look); }
    if (CAP.CINE.active) CAP.CINE.apply(camera, dt);
    if (window.__POST) window.__POST(camera, dt, window.__G);   // trailer: scripted camera / handheld layer (after follow + CINE)
    guardCamera();
    trees.userData.update(camera.position.x, -camera.position.z);
    // flurries around camera
    const fpos = flur.geometry.attributes.position;
    { const wt = clock.elapsedTime, wx = Math.sin(wt * 0.11) * 0.6 + 0.35, wz = Math.cos(wt * 0.07) * 0.3;
      for (let i = 0; i < NF; i++) { let x = fpos.getX(i) + (wx + Math.sin(wt * 1.3 + fph[i]) * 0.35) * dt, y = fpos.getY(i) - dt * (0.7 + (i % 5) * 0.08), z = fpos.getZ(i) + (wz + Math.cos(wt * 1.1 + fph[i]) * 0.3) * dt;
        if (y < -FB * 0.6) y += FB * 1.2; if (x > FB) x -= 2 * FB; if (x < -FB) x += 2 * FB; if (z > FB) z -= 2 * FB; if (z < -FB) z += 2 * FB; fpos.setXYZ(i, x, y, z); } }
    fpos.needsUpdate = true; flur.position.copy(camera.position);
    flur.visible = !PH?.state.inside && !inTunnel(camera.position.x, -camera.position.z, camera.position.y) && camera.position.z < 20000;   // cutscene sets live off-map at y -30000
    skirt.visible = camera.position.z < 20000;   // the far prairie skirt's huge PSX-snapped tris bleed over interior pockets (x ≥ 4000)
    flur.material.color.setScalar(0.95 - 0.72 * (window.__DAY?.n || 0));
    PSX.uniforms.uSunDirV.value.copy(sunDir).transformDirection(camera.matrixWorldInverse);
    PSX.uniforms.uUpV.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse);
    DAY.update(ui.paused ? 0 : dt, clock.elapsedTime, camera); window.__FOGOVR?.(PSX.uniforms); scene.fog.color.copy(PSX.uniforms.uFogCol.value); scene.fog.near = PSX.uniforms.uFog.value.x; scene.fog.far = PSX.uniforms.uFog.value.y * 1.1; CHUNK?.update(camera, PSX.uniforms.uFog.value.y * 1.1); PCH?.update(camera, PSX.uniforms.uFog.value.y * 1.5); CARS?.userData.cull?.(camera, PSX.uniforms.uFog.value.y * 1.1); GH?.update(dt, cam.yaw); PSX.uniforms.uTime.value = clock.elapsedTime; CARS?.userData.update(clock.elapsedTime);
    updateRigs(SHOT ? 1 / 30 : dt, camera); camera.updateMatrixWorld(); EYES?.update(SHOT ? 1 / 30 : dt, player);
    if (DT?.active && !window.__NORENDER) { renderer.setRenderTarget(null); renderer.render(DT.scene, DT.cam); if (window.__INT) window.__INT.fade.style.opacity = String(DT.fade()); if (DT.st.t + 0.06 >= DT.DUR && window.__INT) setTimeout(() => window.__INT.fade.style.opacity = '0', 40); }
    else if (!window.__NORENDER) { try { if (window.__NOSUN) PSX.uniforms.uShadowOn.value = 0; else SUN?.update(SHOT ? 1 / 30 : dt); } catch (e) { console.warn('sun', e); SUN = null; }
      { const su = post.material.uniforms.uSunS.value, D = window.__DAY; _sv.copy(camera.position).addScaledVector(sunDir, 2000).project(camera); const on = _sv.z < 1 && post.material.uniforms.uDepth.value && !window.__INT?.inside && camera.position.z < 20000;
        const ux = _sv.x * 0.5 + 0.5, uy = _sv.y * 0.5 + 0.5, edge = 1 - Math.min(1, Math.max(0, Math.max(-ux, ux - 1, -uy, uy - 1) / 0.45)); su.set(ux, uy, on && !window.__NORAYS ? edge * (1 - (D?.n || 0)) * Math.min(1, Math.max(0, ((D?.sunAlt ?? 0) - 1) / 6)) * 0.85 : 0); } post.material.uniforms.uTime.value = performance.now() / 1000; renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(postScene, postCam); EYES?.render(renderer); }   // __NORENDER: trailer preview fast-forward   // eyes after the grade: never yellowed or fogged
    hud(player, ui, PH, input);
    if (SHOT && frames === (fixedCam?.frames || 40)) window.__shotReady = true;
  }
  if (DEV) window.__step = (n = 1) => { for (let i = 0; i < n; i++) frame(); return frames; };
  if (DEV) window.__sim = (sec) => { for (let i = 0; i < sec * 60; i++) player.update(1 / 60, cam.yaw); return player; };
  if (window.__QA) window.__QA.spawnZombie = (x, y) => LIFE?.spawnAt(x, y);   // QA hook (dev flag only)
  window.__G = { player, cam, input, flick, camera, CINE: CAP.CINE, get LIFE() { return LIFE; }, get MS() { return MS; }, get EGG() { return EGG; }, PH, DAY, ground, col, S, get VEH() { return VEH; }, post, flur, scene };
  if (!SHOT && !STEP) { spawnAt(); cam.cur = null; }
  if (!STEP) { try { updateCamera(0); camera.updateMatrixWorld(); if (renderer.compileAsync) await Promise.race([renderer.compileAsync(scene, camera), new Promise(r => setTimeout(r, 12000))]); } catch (e) { console.warn('precompile', e); } }
  $('load').remove();
  // EXHiBiT title screen: live 3D shot of the collapsed Traffic Bridge + HL2-style menu (title.js); skipped for scripted shots unless ?shot=title
  { if (!SHOT || SHOT === 'title') { try { TITLE = buildTitle({ camera, scene, ground, S, DAY, PSX, player, onStart: () => { ui.title = false; cam.cur = null; renderer.domElement.requestPointerLock?.(); PRIS?.onStart?.(); } }); ui.title = true; window.__TITLEUI = TITLE; } catch (e) { console.warn('title', e); } } } window.__player = player; window.__S = S; window.__PH = PH; window.__cam = cam;
  frame();
}

// ---------- HUD: speedometer + trick HUD only. Tab = scoreboard/inventory. Credits & controls live in the pause menu ----------
function hud(p, ui, PH, input) {
  // HUD speed in Source-style u/s: 1 m = 39.37 u (inches), so a ~6.3 m/s run reads ~250 u/s like CS. Horizontal speed only.
  const ups = Math.round(Math.abs(p.driving ? (p.carV || 0) : p.mode === 'skate' ? p.v : p.speed) * 39.37);
  $('spd').textContent = String(Math.min(ups, 9999)).padStart(3, '0');
  $('combo').textContent = p.combo.length ? `${p.combo.slice(-5).join(' + ')}` : '';
  $('mult').textContent = p.combo.length ? `${Math.round(p.comboPts)} x ${p.comboMult}` : '';
  $('msg').textContent = p.msgT > 0 ? p.msg : '';
  $('pops').innerHTML = p.pops.map(q => `<div style="opacity:${Math.min(1, q.life / q.max * 2)};transform:translateY(${(1 - q.life / q.max) * -30}px)">${q.t}</div>`).join('');
  const bal = $('bal'); const show = p.sub === 'grind' || p.sub === 'manual'; bal.style.display = show ? 'block' : 'none';
  if (show) bal.firstChild.style.left = (97 + Math.max(-1, Math.min(1, p.balance)) * 97) + 'px';
  const tab = $('tab'); tab.style.display = ui.tab && !ui.paused ? 'flex' : 'none';
  if (ui.tab || (window.__INV?.open && window.__INV.st.tab === 'STATS')) {
    const MSv = window.__MS, SV = MSv?.S;
    window.__statsHTML = () => `<table>` + $('sb').innerHTML + `</table>`;
    $('sb').innerHTML = `<tr><th>STAT</th><th>VALUE</th></tr><tr><td>Skate score</td><td>${p.score}</td></tr><tr><td>Best combo</td><td>${p.stats.best}${p.stats.bestName ? ' — ' + p.stats.bestName : ''}</td></tr><tr><td>Tricks</td><td>${p.stats.tricks}</td></tr>`
      + (SV ? `<tr><th>FACTION</th><th>REPUTATION</th></tr>` + Object.entries(MSv.FACTIONS).filter(([k]) => k === 'lanewatch' || SV.rep[k]).map(([k, f]) => `<tr><td style="color:${f.color}">${f.name} <small>(${f.turf})</small>${f.blurb ? `<br><small style="opacity:.72;font-size:10px">${f.blurb}</small>` : ""}</td><td>${SV.rep[k] || 0} · ${MSv.repTier(SV.rep[k] || 0)}</td></tr>`).join('')
      + `<tr><th>MISSION</th><th>BEST</th></tr>` + MSv.defs.map(d => `<tr><td>${d.title}${SV.done[d.id] ? ' ✓' : ''}</td><td>${SV.boards[d.id]?.[0]?.score ?? '—'}</td></tr>`).join('') : '');
    $('inv').innerHTML = ['primary', 'secondary'].map(k => `<div class="slot${p.activeSlot === k ? ' act' : ''}"><b>${k.toUpperCase()}${p.activeSlot === k ? ' ◂' : ''}</b>${p.loadout[k] || 'empty'}</div>`).join('') + `<div class="slot dim"><b>RULES</b>any item fits either slot · R swaps · ride if either slot holds a board</div><div class="slot dim"><b>BAG</b>${Object.entries(SV?.inv || {}).filter(([, n]) => n > 0).map(([k, n]) => `${k} ×${n}`).join(', ') || 'empty'}</div><div class="slot${SV?.cos?.fedora ? '' : ' dim'}"><b>HAT</b>${SV?.cos?.fedora ? `Treason Fedora — ${SV.cos.fedoraOn ? 'worn' : 'off'} (O)` : '???'}</div>`;
  }
  const edp = $('ed');
  if (PH?.state.inside) { edp.style.display = 'block'; edp.innerHTML = PH.ed.on ? `EDIT ROOM · <b>${PH.CATALOG[PH.ed.cat].replace(/_/g, ' ')}</b><br>[ ] / wheel item · R rotate · click/Enter place · G pick up · X remove · F done` : 'F — edit room · walk to the yellow marker to leave'; }
  else edp.style.display = 'none';
}

// scripted camera positions for screenshots (?shot=...)
// shots of things built after setupShot runs (interiors): resolve pos/look on first use
function lazyShot(f, ready) { let r = null; const g = () => r ??= (window.__INT && (!ready || ready()) ? f() : null), Z = new THREE.Vector3(); return { get pos() { return g()?.pos || Z; }, get look() { return g()?.look || Z; }, frames: 80 }; }
function setupShot(name, player, cam, S, ground, PH) {
  // M4 fix (errs.mjs): setupShot lives outside main()'s scope — DAY resolves lazily through window.__DAY
  const DAY = new Proxy({}, { get: (t, k) => { const d = window.__DAY, v = d?.[k]; return typeof v === 'function' ? v.bind(d) : v; }, set: (t, k, v) => { if (window.__DAY) window.__DAY[k] = v; return true; } });
  if (!name) return null;
  const at = (x, y, dz = 0) => V(x, y, Math.max(0.05, ground.at(x, y)) + dz);
  const shots = {
    aerial: () => { DAY.fogPinned = true; PSX.uniforms.uFog.value.set(500, 2600); return { pos: at(-1250, -1100, 230), look: at(-450, -150, 0) }; },
    street: () => ({ pos: at(-700, -334, 1.7), look: at(-560, -337, 3) }),
    river: () => { DAY.fogPinned = true; PSX.uniforms.uFog.value.set(200, 1700); return { pos: at(-335, 662, 3.2), look: at(60, 1180, 30) }; },
    buckwold: () => ({ pos: at(-540, 680, 1.8), look: at(-600, 745, 9) }),
    underbridge: () => { player.spawn(-575, 600, Math.PI); return { pos: at(-562, 596, 2.2), look: at(-600, 610, 3.5), frames: 50 }; },
    military: () => ({ pos: V(-597, 588, 20.2), look: V(-589, 700, 18.5), frames: 30 }),
    ...(() => { const F = bridgeFns(S); if (!F.E) return {}; const P = (u, y, h) => { const a = F.at(F.E, y), x = a.x + u * Math.sin(a.yaw), yy = y - u * Math.cos(a.yaw); return V(x, yy, F.deck(x, yy) + h); };
      const mk = (c, l) => () => ({ pos: P(...c), look: P(...l), frames: 30 });
      return { milA: mk([-3.5, 592, 1.7], [1.5, 610, 1.4]), milB: mk([-3.8, 606, 1.7], [3.0, 626, 1.2]), milC: mk([-3.0, 650, 1.7], [3.0, 668, 1.6]), milD: mk([-3.4, 704, 1.7], [3.0, 722, 1.4]),
        milE: mk([-3.4, 733, 1.9], [4.5, 746, 5.0]), milF: mk([-5.0, 754, 1.6], [0.5, 771, 2.0]), milG: mk([-3.4, 790, 1.7], [2.5, 812, 1.2]), milair: mk([-16, 630, 22], [2, 700, 0]), milH: mk([4.8, 655, 1.7], [-1.0, 640, 1.0]) }; })(),
    militarymid: () => ({ pos: V(-602, 640, 21), look: V(-586, 700, 18.5), frames: 30 }),
    militarypad: () => ({ pos: V(-603, 742, 24), look: V(-585, 772, 19), frames: 30 }),
    traffic: () => ({ pos: at(-262, 688, 2.4), look: at(-200, 750, 9) }),
    char: () => { player.spawn(-480, -470, 0); return { pos: at(-480 + 2.3, -470 - 0.8, 1.4), look: at(-480, -470, 1.0), frames: 60, animate: true }; },
    third: () => { player.spawn(-600, -335.5, 0); player.mode = 'skate'; player.v = 0; Object.assign(cam, { yaw: 0.35, pitch: 0.22, dist: 4.6 }); return { follow: true, frames: 40 }; },
    walk3: () => { player.spawn(-560, -335.5, 0.4); Object.assign(cam, { yaw: 0.4, pitch: 0.3, dist: 5 }); return { follow: true, frames: 40 }; },
    grind: () => { const S2 = S; let best; for (const [k, pts] of S2.grind) { if (k !== 'curb' || pts.length < 5) continue; const d = Math.hypot(pts[0][0] + 545, pts[0][1] + 346); if (!best || d < best.d) best = { d, pts }; }
      const [a, b] = best.pts; player.mode = 'skate'; player.p.x = a[0] + (b[0] - a[0]) * 0.1; player.p.y = a[1] + (b[1] - a[1]) * 0.1; player.yaw = Math.atan2(b[1] - a[1], b[0] - a[0]);
      player.z = ground.at(player.p.x, player.p.y) + 0.8; player.vz = 0; player.v = 3; player.sub = 'air'; player.balance = 0;
      Object.assign(cam, { yaw: player.yaw - 1.0, pitch: 0.2, dist: 3.4 }); player.update = (dt) => { Player.prototype.update.call(player, dt, cam.yaw); player.balance = 0; cam.yaw = player.yaw - 1.0; }; return { follow: true, frames: 24 }; },
    skate: () => { player.spawn(-600, -335.5, 0); player.mode = 'skate'; player.sub = 'air'; player.z += 0.75; player.vz = 0.5; player.trick = { name: 'Kickflip', dur: 10, t: 1.3, roll: 1, yaw: 0 }; player.v = 0; player.play('Jump_Loop', 0); player.mixer.update(0.4); return { pos: at(-597.2, -338.6, 1.5), look: at(-600, -335.5, 1.4), frames: 30, animate: false }; },
    spawn: () => { PH && player.spawn(PH.entrance.x, PH.entrance.y + 4.5, Math.PI / 2); player.mode = 'skate'; Object.assign(cam, { yaw: Math.PI / 2, pitch: 0.12 }); return { follow: true, frames: 40 }; },
    spawnback: () => { PH && player.spawn(PH.entrance.x, PH.entrance.y + 4.5, Math.PI / 2); player.mode = 'skate'; return { pos: at(PH.entrance.x + 6, PH.entrance.y + 24, 2.0), look: at(PH.entrance.x - 4, PH.entrance.y - 4, 8), frames: 40, animate: false }; },
    entrance2: () => ({ pos: at(PH.entrance.x - 4.5, PH.entrance.y + 8, 1.7), look: at(PH.entrance.x + 0.5, PH.entrance.y - 1, 1.2), frames: 40 }),
    entrance: () => ({ pos: at(PH.entrance.x + 2.5, PH.entrance.y + 9, 1.7), look: at(PH.entrance.x - 0.5, PH.entrance.y - 2, 1.8), frames: 40 }),
    phvest: () => { const gz = PH.floorZ ?? ground.at(-460.9, 298.5); return { pos: V(-457.7, 295.7, gz + 1.6), look: V(-459.8, 291.0, gz + 1.15), frames: 40 }; },
    phrear: () => ({ pos: at(-447, 266.5, 1.7), look: at(-460, 280, 3.0), frames: 50 }),
    phrear2: () => ({ pos: at(-419, 266, 1.7), look: at(-440, 277, 3.5), frames: 50 }),
    bwtop: () => { window.__pinFog = [700, 1500]; PSX.uniforms.uFog.value.set(700, 1500); return { pos: V(227, 252, ground.at(227, 252) + 270), look: V(226.98, 252, ground.at(227, 252)), frames: 40 }; },
    phortho: () => { window.__pinFog = [3000, 5000]; PSX.uniforms.uFog.value.set(3000, 5000); return { pos: V(-455, 289, ground.at(-455, 289) + 900), look: V(-455, 289.02, ground.at(-455, 289)), fov: 6.6, frames: 40 }; },   // near-orthographic (no roof parallax) for the satellite compare
    phtop: () => { window.__pinFog = [400, 900]; PSX.uniforms.uFog.value.set(400, 900); return { pos: V(-455, 289, ground.at(-455, 289) + 95), look: V(-455, 289.02, ground.at(-455, 289)), frames: 40 }; },
    lobbyin: () => { const gz = PH.floorZ ?? ground.at(-460.9, 298.5); return { pos: V(-460.2, 295.6, gz + 1.6), look: V(-461.6, 284.0, gz + 1.2), frames: 40 }; },
    lobby: () => ({ pos: V(PH.entrance.x + 0.8, PH.entrance.y + 0.2, ground.at(PH.entrance.x, PH.entrance.y) + 1.7), look: V(PH.entrance.x - 1.5, PH.entrance.y - 9, ground.at(PH.entrance.x, PH.entrance.y) + 1.3), frames: 40 }),
    unit: () => { PH.enter(player); Object.assign(cam, { yaw: Math.PI - 0.45, pitch: 0.3 }); return { follow: true, frames: 50 }; },
    unitview: () => { PH.enter(player); return { pos: V(PH.unitSpawn.x + 1.5, PH.unitSpawn.y - 3.5, PH.uz + 1.6), look: V(PH.unitSpawn.x - 6, PH.unitSpawn.y + 3, PH.uz + 1.2), frames: 50, animate: false }; },
    slope: () => ({ pos: at(-380, 470, 2), look: at(-470, 300, 14), frames: 40 }),
    block: () => ({ pos: at(-590, -290, 30), look: at(-650, -370, 0), frames: 40 }),
    vladDiner: () => lazyShot(() => { const d = window.__INT.list.find(d => d.id === 'vlads'); window.__INT.goIn(d); const O = d.O; return { pos: V(O.x + 4.2, O.y + 3.2, O.h + 1.75), look: V(O.x + 9.6, O.y + 8.6, O.h + 1.3), frames: 60 }; }, () => window.__INT?.list?.some(d => d.id === 'vlads')),
    vladCounter: () => lazyShot(() => { const d = window.__INT.list.find(d => d.id === 'vlads'); window.__INT.goIn(d); const O = d.O; return { pos: V(O.x + 9.0, O.y + 5.6, O.h + 1.6), look: V(O.x + 9.4, O.y + 8.5, O.h + 1.45), frames: 60 }; }, () => window.__INT?.list?.some(d => d.id === 'vlads')),
    clownBlood: () => lazyShot(() => { const Lf = window.__LIFE; import('./blood.js').then(B => { B.initBlood(window.__scene, ground); B.pool(224, 252, 'clown'); B.splat(225.4, 250.6, 'clown', 0.6, 1); B.splat(223, 253.5, 'clown', 0.5, 0); B.pool(219.5, 255, 'zombie'); B.splat(218.6, 256.2, 'human', 0.6); const k = setInterval(() => B.spray(224, 252, ground.at(224, 252) + 1.3, 'clown', 1, 0.3, 30), 400); setTimeout(() => clearInterval(k), 60000); }); return { pos: at(228.5, 247, 2.4), look: at(222.5, 254, 0.2), frames: 70 }; }, () => window.__LIFE),
    peter: () => { window.__DAY?.set(15.0); return { pos: at(253.0, 450.6, 1.95), look: at(257.1, 451.7, 1.25), frames: 70 }; },   // Peter Frost close: rocking chair, rifle across the lap, small '!' overhead
    darlene: () => lazyShot(() => { const m = window.__MS.markers.find(m => m.userData.def.giver?.startsWith('Darlene')); const n = m?.userData.npc; if (m) m.userData.def.roam = null; const x = n ? n.position.x : -460, y = n ? -n.position.z : 317; return { pos: at(x + 3.2, y - 2.6, 1.75), look: at(x, y, 1.3), frames: 70 }; }, () => window.__MS?.markers?.length),
    navmesh: () => lazyShot(() => { player.spawn(-466, 384, Math.PI / 2); window.__NAV.update(0.5); window.__NAV.debug(true); return { pos: at(-452, 352, 26), look: at(-468, 390, 0), frames: 70 }; }, () => window.__NAV),
    stJoseph: () => ({ pos: at(214, -24, 1.8), look: at(192, -7, 6), frames: 60 }),
    augustana: () => ({ pos: at(230, -200, 1.8), look: at(253, -184, 6), frames: 60 }),
    flags: () => ({ pos: at(229, -47, 2.4), look: at(241.5, -62.5, 9.0), frames: 60 }),   // Vlad's Gas Bar: Canada · Métis · Russia
    anomaly: () => ({ pos: at(-288.5, 491.5, 2.4), look: at(-296, 484, 0.5), frames: 60 }),
    anomalyRose: () => ({ pos: at(-198, 597, 1.8), look: at(-205, 590, 1.0), frames: 60 }),
    anomalyBurn: () => ({ pos: at(-33, 634, 1.8), look: at(-40, 628, 1.2), frames: 60 }),
    storm: () => ({ pos: at(-150, 600, 4), look: at(-1150, 640, 120), frames: 60 }),
    vladGas: () => ({ pos: at(238, -56, 2.4), look: at(256, -92, 2.8), frames: 60 }),
    thAud: () => lazyShot(() => { const d = window.__INT.list.find(d => d.id === 'theatre'); window.__INT.goIn(d); const O = d.O; return { pos: V(O.x + 24, O.y + 8, O.h + 3.2), look: V(O.x + 38, O.y + 8, O.h + 1.8), frames: 60 }; }),
    thLobby: () => lazyShot(() => { const d = window.__INT.list.find(d => d.id === 'theatre'); window.__INT.goIn(d); const O = d.O; return { pos: V(O.x + 0.8, O.y + 1.2, O.h + 2.2), look: V(O.x + 6, O.y + 13, O.h + 1.0), frames: 60 }; }),
    thBooth: () => lazyShot(() => { const d = window.__INT.list.find(d => d.id === 'theatre'); window.__INT.goIn(d); const O = d.O; return { pos: V(O.x + 11.6, O.y + 4.2, O.h + 4.6), look: V(O.x + 9.4, O.y + 0.9, O.h + 3.6), frames: 60 }; }),
    thBack: () => lazyShot(() => { const d = window.__INT.list.find(d => d.id === 'theatre'); window.__INT.goIn(d); const O = d.O; return { pos: V(O.x + 41, O.y + 9.5, O.h + 2.0), look: V(O.x + 44.6, O.y + 3, O.h + 1.2), frames: 60 }; }),
    title: () => ({ pos: at(-150, 850, 18), look: at(-216, 735, 4.5), frames: 90 }),   // title.js drives the camera
    r9_063: () => ({ pos: at(236, 194, 1.7), look: at(256, 226, 3.5), frames: 60 }),   // m24: 0.63 at 835 Broadway (bw01 framing)
    r9_stjoe: () => ({ pos: at(229, 4, 1.7), look: at(200, -10, 7), frames: 60 }),
    r9_aug: () => ({ pos: at(222, -200, 1.7), look: at(250, -184, 7), frames: 60 }),
    r9_blondo: () => ({ pos: at(219, 196, 1.7), look: at(205, 222, 4), frames: 60 }),
    r9_dairy: () => ({ pos: at(224, 316, 1.7), look: at(238, 336, 4.5), frames: 60 }),
    r9_farnam: () => ({ pos: at(228, 418, 1.7), look: at(209, 438, 6.5), frames: 60 }),
    r9_site: () => ({ pos: at(226, 46, 1.7), look: at(196, 72, 12), frames: 60 }),
    r9_gas: () => ({ pos: at(224, -52, 1.7), look: at(250, -80, 4), frames: 60 }),
    r9_theatre: () => ({ pos: at(229, 350, 1.7), look: at(240, 369, 8), frames: 60 }),
    r9_infinity: () => ({ pos: at(219, 84, 1.7), look: at(205, 100, 3.5), frames: 60 }),
    n_school: () => ({ pos: at(236, 496, 1.7), look: at(258, 504, 3.5), frames: 60 }),        // bw39/40 shelter, red benches, school
    n_corner: () => ({ pos: at(233, 512, 1.7), look: at(207, 521, 4), frames: 60 }),          // bw42 corner office, planter, mural box
    n_south: () => ({ pos: at(231, 548, 2.0), look: at(232, 480, 4), frames: 60 }),           // bw43 panorama south
    n_tower: () => ({ pos: at(207, 548, 1.7), look: at(240, 578, 16), frames: 60 }),   // camera was inside the Five Corners Cafe footprint (its roof read as a 'stray grey plane')          // bw44/47 The Broadway tower
    n_614: () => ({ pos: at(191.9, 582.1, 1.7), look: at(206.7, 595.5, 3), frames: 60 }),     // bw46 614 Broadway / Roastery
    n_lot: () => ({ pos: at(176.5, 600.5, 1.7), look: at(202, 622, 4), frames: 60 }),         // bw48 610 (Odd Fellows 2009) + lot + condo
    n_bridge: () => ({ pos: at(172, 608, 1.7), look: at(128, 676, 4), frames: 60 }),          // bw49/50 bridge south end
    n_deck: () => ({ pos: V(118, 688, 31.4), look: V(150, 645, 31), frames: 60 }),            // on the deck looking back south
    bvStreet: () => ({ pos: at(-372, -336, 1.7), look: at(-440, -344, 3), frames: 60 }),
    alley715: () => ({ pos: at(-464.2, 326.5, 1.7), look: at(-465.5, 350, 1.4), frames: 60 }),        // bw67: 715 garage left, enclosure right
    alleyNorth: () => ({ pos: at(-465, 386, 1.7), look: at(-465.5, 430, 1.6), frames: 60 }),          // bw69/70: thickets, cedar fence, pickup
    construct: () => ({ pos: at(-462.5, 396, 2.4), look: at(-474, 409, 1.4), frames: 60 }),           // the house going up, garage OPEN to the alley
    constructFront: () => ({ pos: at(-478, 428.5, 2.2), look: at(-479, 412, 2.2), frames: 60 }),
    tenthE: () => ({ pos: at(-420, 321, 1.7), look: at(-560, 318, 4), frames: 60 }),                  // 10th St lamps, elms, apartments
    tenthApt: () => ({ pos: at(-520, 330, 1.7), look: at(-556, 296, 9), frames: 60 }),
    collapse: () => lazyShot(() => { const c = window.__RUINS.info.collapsed; return { pos: at(c.x + 5, c.y + 16, 3.6), look: at(c.x, c.y, 1.6), frames: 60 }; }, () => window.__RUINS?.info?.collapsed),
    bwDecay: () => ({ pos: at(222, 90, 1.7), look: at(228, 190, 4), frames: 60 }),
    bwDecay2: () => ({ pos: at(226, 300, 1.7), look: at(220, 420, 4), frames: 60 }),
    barrel: () => ({ pos: at(212, 112, 1.7), look: at(208.5, 120, 1.2), frames: 60 }),
    bvLane: () => ({ pos: at(-232, -390, 1.7), look: at(-320, -391, 3), frames: 60 }),
    bvCheckpoint: () => ({ pos: at(-136, -339, 2.2), look: at(-168, -346, 1.4), frames: 60 }),
    bvAerial: () => ({ pos: at(-300, -250, 60), look: at(-420, -420, 0), frames: 60 }),
    clowns: () => { window.__lazyClowns = true; return lazyShot(() => { const c = window.__CLOWNS; if (c && !window.__clownShot) { window.__clownShot = c.spawnAt(-60, -250, 4); for (const [i, m] of window.__clownShot.entries()) { m.userData.path = null; m.userData.x = -60 + i * 1.6; m.userData.y = -250 + (i % 2) * 1.2; } } return { pos: at(-56, -244, 1.8), look: at(-59, -250, 1.2), frames: 60 }; }, () => window.__CLOWNS); },
    rotary: () => { window.__DAY?.set(15.2); return { pos: at(-262, 612, 3.0), look: at(-200, 640, 2.0), frames: 70 }; },
    rotaryDusk: () => { window.__DAY?.set(17.3); return { pos: at(-300, 618, 2.6), look: at(-200, 645, 3.0), frames: 70 }; },
    rotaryCamp: () => { window.__DAY?.set(17.4); window.__pinFog = [40, 400]; return { pos: at(-420, 632, 5.0), look: at(-500, 610, 2.0), frames: 70 }; },
    ruins: () => { window.__DAY?.set(15.0); window.__pinFog = [60, 500]; return { pos: at(-170, 700, 9.0), look: at(-207, 742, 1.0), frames: 70 }; },
    thRoof: () => { window.__DAY?.set(15); return { pos: at(250, 360, 9.5), look: at(268, 371, 4.6), frames: 50 }; },
    thFront: () => { window.__DAY?.set(15); return { pos: at(232, 366, 1.8), look: at(243, 370, 1.6), frames: 50 }; },
    vicA: () => { window.__DAY?.set(14); return { pos: at(236, 444, 4.5), look: at(256, 456, 1.2), frames: 50 }; },
    vicP: () => { window.__DAY?.set(15); return { pos: at(250.4, 450.2, 1.9), look: at(257, 451.7, 1.2), frames: 50 }; },
    vicS: () => { window.__DAY?.set(15); return { pos: at(250.5, 460.5, 1.4), look: at(254.4, 463.6, 0.9), frames: 50 }; },
    vicSign: () => { window.__DAY?.set(15); return { pos: at(243.5, 474, 1.7), look: at(249.2, 477, 1.1), frames: 50 }; },
    lineupC: () => ({ pos: at(-462.2, 195.2, 1.6), look: at(-463.4, 200, 0.85), frames: 40 }),
    lineupR: () => ({ pos: at(-453.0, 196.0, 1.0), look: at(-456.5, 200.2, 0.7), frames: 40 }),
    lineupT: () => ({ pos: at(-466.0, 204.6, 1.7), look: at(-466.6, 200, 0.8), frames: 40 }),
    lineup: () => ({ pos: at(-448, 191, 2.0), look: at(-461, 201, 0.7), frames: 40 }),
    carclose2: () => ({ pos: at(-399.5, 392.0, 0.9), look: at(-402.5, 388.0, 0.7), frames: 40 }),
    carlow: () => ({ pos: at(-462, 196.5, 0.45), look: at(-458, 200, 0.6), frames: 40 }),
    carclose: () => ({ pos: at(-405, 394, 1.7), look: at(-401.7, 387.3, 0.8), frames: 40 }),
    blockade: () => ({ pos: at(-600, 530, 2.2), look: at(-600, 552, 1.0), frames: 40 }),
    blockade2: () => { player.spawn(-603, 540, Math.PI / 2); player.mode = 'walk'; return { pos: at(-606, 535, 1.6), look: at(-600, 547, 1.0), frames: 44 }; },
    underslope: () => ({ pos: at(-612, 583, 1.9), look: at(-662, 606, 4.0), frames: 40 }),
    sasksv: () => ({ pos: at(-545, 578.5, 1.7), look: at(-640, 579, 4.0), frames: 40 }),
    sasksv2: () => ({ pos: at(-660, 579, 1.7), look: at(-560, 580, 4.0), frames: 40 }),
    hat: () => { const iv = setInterval(() => { const e = window.__EGG; if (e) { e.S.cos.fedora = true; e.S.cos.fedoraOn = true; e.apply(); clearInterval(iv); } }, 30); player.spawn(-480, -470, 0); return { pos: at(-480 + 1.6, -470 - 0.6, 1.75), look: at(-480, -470, 1.55), frames: 60, animate: true }; },
    boardB: () => { player.spawn(-480, -470, 0); player.mode = 'walk'; return { pos: at(-482.4, -469.6, 1.55), look: at(-480, -470, 1.15), frames: 60, animate: true }; },
    boardS: () => { player.spawn(-480, -470, 0); player.mode = 'walk'; return { pos: at(-480.3, -472.4, 1.4), look: at(-480, -470, 1.1), frames: 60, animate: true }; },
    boardF: () => { player.spawn(-480, -470, 0); player.mode = 'walk'; return { pos: at(-477.6, -470.3, 1.5), look: at(-480, -470, 1.15), frames: 60, animate: true }; },
    boardR: () => { player.spawn(-480, -470, 0); player.mode = 'skate'; return { pos: at(-479.2, -471.3, 0.55), look: at(-480, -470, 0.25), frames: 60, animate: true }; },
    boardR2: () => { player.spawn(-480, -470, 0); player.mode = 'skate'; return { pos: at(-481.8, -468.9, 1.3), look: at(-480, -470, 0.4), frames: 60, animate: true }; },
    hatspot: () => ({ pos: at(-572, 590, 1.8), look: at(-566.2, 583.6, 0.3), frames: 40 }),
    camp: () => ({ pos: at(-498, 589, 4.5), look: at(-505, 614, 0.5), frames: 70 }),
    lobbyrear: () => ({ pos: V(PH.entrance.x, 278.0, ground.at(PH.entrance.x, 278) + 1.7), look: V(PH.entrance.x, 292, ground.at(PH.entrance.x, 284) + 1.0), frames: 40 }),
    hall: () => { const k = window.__SETS.keys.hallWalk[1]; window.__SETS.show('hall'); return { pos: V(k.pos[0], k.pos[1], k.pos[2]), look: V(k.look[0], k.look[1], k.look[2]), frames: 20 }; },
    rec: () => { const k = window.__SETS.keys.recPan[0]; window.__SETS.show('rec'); return { pos: V(k.pos[0], k.pos[1], k.pos[2]), look: V(k.look[0], k.look[1], k.look[2]), frames: 20 }; },
    rec2: () => { const k = window.__SETS.keys.recPan[1]; window.__SETS.show('rec'); return { pos: V(k.pos[0], k.pos[1], k.pos[2]), look: V(k.look[0], k.look[1], k.look[2]), frames: 20 }; },
    nightsky: () => ({ pos: at(-466.5, 302.5, 17.5), look: at(-760, 640, 95), frames: 40 }),
    hud: () => ({ pos: at(-495, 596, 2.6), look: at(-505, 608, 1.4), frames: 30, hud: true }),
    tunnelE: () => ({ pos: at(-572, 445, 2.2), look: V(-600, 445, TUNNEL.F + 1.4), frames: 40 }),
    tunnelW: () => ({ pos: at(-638, 445, 2.2), look: V(-612, 445, TUNNEL.F + 1.4), frames: 40 }),
    tunnelIn: () => ({ pos: V(-588, 445.6, TUNNEL.F + 1.8), look: V(-618, 445, TUNNEL.F + 1.3), frames: 40 }),
    culdesac: () => ({ pos: at(-627.5, 437.5, 1.7), look: at(-650, 419, 2.2), frames: 40 }),
    culdesac2: () => ({ pos: at(-640.0, 437.0, 1.7), look: at(-622, 432, 1.6), frames: 40 }),
    tomh: () => ({ pos: at(221, -88, 2.2), look: at(247, -106, 2.8), frames: 50 }),
    tomh2: () => ({ pos: at(246.5, -94.5, 1.75), look: at(249.6, -101, 1.9), frames: 50 }),
    pelican: () => ({ pos: at(-738, -872, 1.7), look: at(-712, -860, 2.4), frames: 40 }),
    phlawn: () => ({ pos: at(-494, 322, 1.8), look: at(-509, 304, 0.6), frames: 40 }),
    phsite: () => ({ pos: at(-449, 319, 10), look: at(-461, 302, 0.5), frames: 50 }),
    phwide: () => ({ pos: at(-428, 325, 1.7), look: at(-456, 300, 4.0), frames: 50 }),
    phwalk: () => ({ pos: at(-445.2, 321.5, 1.6), look: at(-447, 300, 1.2), frames: 50 }),
    phfront: () => ({ pos: at(-452, 323, 1.7), look: at(-462, 300, 5.5), frames: 50 }),
    phfront2: () => ({ pos: at(-484, 323, 1.7), look: at(-466, 301, 4.5), frames: 50 }),
    briefing: () => ({ follow: true, frames: 40 }),
    camp2: () => ({ pos: at(-472, 606, 2.0), look: at(-515, 612, 1.0), frames: 70 }),
    trafficbr: () => ({ pos: at(-150, 600, 6.0), look: at(-205, 742, 2.0), frames: 40 }),
    trafficbr2: () => ({ pos: at(-150, 700, 9.0), look: at(-205, 742, 3.0), frames: 40 }),
    horde: () => ({ pos: at(128, 600, 2.2), look: at(140, 650, 1.5), frames: 50 }),
    eyes: () => { player.spawn(-428, 378.5, Math.PI); const zs = [];
      const iv = setInterval(() => { const M = window.__MS, Lf = window.__LIFE; if (!M || !Lf) return; clearInterval(iv);
        for (const [x, y] of [[-434.5, 380.2], [-436.5, 377.0], [-439.5, 379.4], [-443, 376.5]]) { const z = M.spawnZombie(x, y); M.zombies.splice(M.zombies.indexOf(z), 1); Object.assign(z.userData, { x, y, zone: 'heavy', speed: 1.5, aggro: 30, biteT: 0, dead: false, wx: 0, wy: 0, wt: 0, ambient: true }); Lf.zombies.push(z); zs.push(z); }
        Lf.godT = 1e9; const k = setInterval(() => { if ((window.__EYES?.t || 0) > 1.05) { Lf.killZombie(zs[0], 'player', { x: -433.5, y: 384.5 }, 1.6); clearInterval(k); } }, 10); }, 30);
      return { pos: at(-431.0, 376.6, 1.62), look: at(-436.5, 378.8, 1.55), frames: 44, animate: true }; },
    horde2: () => ({ pos: at(30, 650, 14.0), look: at(90, 735, 26.0), frames: 50 }),
    taped: () => ({ pos: at(-588, 532, 2.4), look: at(-600, 546, 0.8), frames: 40 }),
    drive: () => { const iv = setInterval(() => { if (window.__VEH) { window.__VEH.enter(); window.__VEH.yaw += 0; clearInterval(iv); } }, 30); return { follow: true, frames: 60 }; },
    drivefp: () => { const iv = setInterval(() => { const v = window.__VEH; if (v) { v.enter(); v.setFp(true); clearInterval(iv); } }, 30); return { follow: true, frames: 60 }; },
    theatre: () => ({ pos: at(214, 352, 1.7), look: at(244, 372, 5.0), frames: 40 }),
    broadway: () => ({ pos: at(227.5, 205, 1.8), look: at(229.5, 300, 3.0), frames: 40 }),
    bwramp: () => ({ pos: at(235.0, 307.5, 1.6), look: at(240.8, 313.0, 0.1), frames: 40 }),
    bwnews: () => ({ pos: at(243.6, 318.2, 1.6), look: at(240.6, 315.6, 0.7), frames: 40 }),
    bwwin: () => ({ pos: at(240.6, 345, 1.7), look: at(244.5, 351, 1.4), frames: 40 }),
    broadway2: () => ({ pos: at(242.0, 321, 1.75), look: at(239.6, 372, 2.4), frames: 40 }),
    broadway3: () => ({ pos: at(233, 240, 1.7), look: at(212.5, 262, 3.0), frames: 40 }),
    broadway4: () => ({ pos: at(222, 92, 2.2), look: at(240, 125, 2.6), frames: 40 }),
    police8th: () => ({ pos: at(212, -62, 1.8), look: at(220, -46, 1.0), frames: 40 }),
    street: () => ({ pos: at(-300, 60, 1.7), look: at(-294, 82, 1.0), frames: 40 }),
    bank: () => ({ pos: at(-470, 420, 2.0), look: at(-470, 560, -2), frames: 40 }),
    lane: () => ({ pos: at(-60, -594, 1.7), look: at(30, -597, 1.2), frames: 40 }),
    lane2: () => ({ pos: at(-116, -720, 1.7), look: at(-113, -630, 1.2), frames: 40 }),
    yards: () => ({ pos: at(-100, -560, 14), look: at(-40, -610, 0), frames: 40 }),
    houses2: () => ({ pos: at(-700, -200, 1.7), look: at(-700, -150, 3), frames: 40 }),
    houses: () => ({ pos: at(-640, -320, 1.7), look: at(-600, -336, 3), frames: 40 }),
    tape: () => { const t = S.tapes[0]; return { pos: at(t.x + 4, t.y - 9, 2.0), look: at(t.x, t.y, 1.0) }; },
    barrier: () => { const b = S.barriers[0]; return { pos: at(b.x - 9, b.y - 12, 3), look: at(b.x, b.y, 0.8) }; },
  };
  const r = (shots[name] || shots.aerial)(); player.sync(0); return r;
}

main().catch(e => { console.error('MAINERR ' + (e && e.stack || e)); const l = document.getElementById('load'); if (l) l.textContent = 'ERROR: ' + e.message; });
