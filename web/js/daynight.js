// Day/night cycle. A full 24 h day = 24 real minutes (1 real second = 1 game minute; half of GTA's 48). Saved with the game.
// Sun + moon: real late-November path at 52.1°N (Saskatoon): declination −19.7°, solar noon ≈ 12:45 CST, sunrise ≈ 08:35 / sunset
// ≈ 16:55 (≈ 8.3 h of daylight), low southern arc (noon altitude ≈ 18°). Both rise in the east and set in the west. The moon lags the
// sun by its phase (full moon rises at sunset), its declination mirrors the sun's at full, and the phase advances 1/29.5 per day.
// Days are overcast grey; nights are clear and dark (dead city, no light pollution): stars + Milky Way + aurora (world.js buildSky).
// ?time=HH[.h] start hour (trailer), ?night = 23:00, ?timelock freezes the clock. Missions can pin a time (def.time).
import * as THREE from 'three';
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const RAD = Math.PI / 180, LAT = 52.12 * RAD, DEC = -19.7 * RAD, NOON = 12.75;
// alt/az → three.js direction (x = east, y = up, z = -north)
function skyDir(H, dec, out) {
  const sa = Math.sin(LAT) * Math.sin(dec) + Math.cos(LAT) * Math.cos(dec) * Math.cos(H), alt = Math.asin(sa);
  const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(LAT) - Math.tan(dec) * Math.cos(LAT)) + Math.PI;   // from north, clockwise
  out.set(Math.cos(alt) * Math.sin(az), Math.sin(alt), -Math.cos(alt) * Math.cos(az)); return alt;
}
export function makeDay({ PSX, sky, post, Q, sunDir, save }) {
  const U = PSX.uniforms, D = {}, N = { uSky: new THREE.Color(0.09, 0.11, 0.16), uGround: new THREE.Color(0.03, 0.035, 0.045), uFogCol: new THREE.Color(0.022, 0.03, 0.05) };
  const DUSK = { uSky: new THREE.Color(0.42, 0.36, 0.40), uFogCol: new THREE.Color(0.40, 0.32, 0.32) };
  for (const k of ['uSky', 'uGround', 'uFogCol', 'uSunCol']) D[k] = U[k].value.clone();
  const MOONCOL = new THREE.Color(0.10, 0.13, 0.17);
  // M11 (user: 'the day/night cycle should start in day, the map is a bit too dark'): every session starts at 11:00 (crisp late-morning
  // light, ~6 h before dark) instead of 15:00 / the saved clock (which often resumed at dusk or night). ?resumeclock restores the old behaviour.
  const start = Q.has('night') ? 23 : Q.has('time') ? parseFloat(Q.get('time')) : (Q.has('resumeclock') && save && save.clock != null ? save.clock : 11.0);
  // M11: brighter day — lift the overcast sky/ground fill and the sun a little (night colours untouched, they lerp to N)
  D.uSky.multiplyScalar(0.88); D.uGround.multiplyScalar(0.94); D.uSunCol.setRGB(1.50, 1.26, 0.89);   /* m24 sun v2 (review: 'barely changes'): sun ~1.7x, ambient down so shade reads */   /* m24 sun pass: warm low sun carries more of the light (shadows read), ambient a touch lower; average stays bright */ D.uFogCol.set(0.66, 0.70, 0.765);   /* M12: Silent Hill haze — pale neutral grey fog (bright overcast day, not brown) */
  const api = { h: start, phase: save?.moonPhase ?? 0.6, rate: Q.has('timelock') ? 0 : 1 / 60, n: 0, dusk: 0, sunAlt: 0, moonAlt: 0,
    sun: new THREE.Vector3(), moon: new THREE.Vector3(), lights: [], _pl: [],
    set(h) { api.h = ((h % 24) + 24) % 24; api.apply(); },
    clock() { const m = Math.floor(api.h * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; },
    isNight() { return api.n > 0.5; },
    // light: { pos: Vector3 | () => Vector3 (three coords), col: Color, r, k: () => 0..1 }
    addLight(L) { api.lights.push(L); return L; },
    apply() {
      const Hs = (api.h - NOON) * 15 * RAD, sa = api.sunAlt = skyDir(Hs, DEC, api.sun) / RAD;
      const ma = api.moonAlt = skyDir(Hs - api.phase * 2 * Math.PI, -DEC * -Math.cos(api.phase * 2 * Math.PI), api.moon) / RAD;
      const n = api.n = sm(3, -9, sa), dusk = api.dusk = Math.exp(-Math.pow((sa + 2) / 6, 2));
      const moonLit = Math.sin(api.phase * Math.PI) * sm(-2, 8, ma);
      for (const k of ['uSky', 'uGround', 'uFogCol']) { U[k].value.copy(D[k]).lerp(N[k], n); if (DUSK[k]) U[k].value.lerp(DUSK[k], dusk * 0.35); }
      U.uSunCol.value.copy(D.uSunCol).multiplyScalar(sm(-3, 10, sa)).add(MOONCOL.clone().multiplyScalar(moonLit * n));
      if (sunDir) { if (sa > -3) sunDir.copy(api.sun); else sunDir.copy(api.moon); if (sunDir.y < 0.05) { sunDir.y = 0.05; sunDir.normalize(); } }
      if (sky) { const u = sky.userData.u; u.uNight.value = n; u.uDusk.value = dusk; u.uSunD.value.copy(api.sun); u.uMoonD.value.copy(api.moon); u.uPhase.value = api.phase; if (u.uFogC) u.uFogC.value.copy(U.uFogCol.value); }
      if (!api.fogPinned) U.uFog.value.set(34 - 28 * n, 330 - 235 * n);   // m24 t416u: day fog starts 34 m, reads to ~330 m (mid-distance no longer washed pale); blue-grey aerial perspective. Night still 6-95 m   // M12: denser SH haze (14-150 m day, near streets clear; night 6-95 m)   // M11: day reads further (16-175 m, was 10-125); night unchanged (6-95 m)
      if (post) post.material.uniforms.uNight.value = n;
    },
    update(dt, t, cam) {
      const prev = api.h; api.h = (api.h + dt * api.rate) % 24; if (api.h < prev) api.phase = (api.phase + 1 / 29.5) % 1;
      if (sky) sky.userData.u.uTime.value = t; api.apply();
      // pick the 8 strongest nearby point lights
      const c = cam.position, pl = api._pl; pl.length = 0;
      for (const L of api.lights) { const k = L.k ? L.k() : 1; if (k <= 0.01) continue; const p = typeof L.pos === 'function' ? L.pos() : L.pos; if (!p) continue; const d = p.distanceTo(c); if (d > 70) continue; pl.push([d / (k + 0.2) * (L.pri || 1), p, L, k]); }
      pl.sort((a, b) => a[0] - b[0]);
      for (let i = 0; i < 8; i++) { const e = pl[i]; if (e) { U.uPL.value[i].set(e[1].x, e[1].y, e[1].z, e[2].r); U.uPLc.value[i].set(e[2].col.r * e[3], e[2].col.g * e[3], e[2].col.b * e[3]); } else { U.uPL.value[i].set(0, -1e5, 0, 0.001); U.uPLc.value[i].set(0, 0, 0); } }
      if (save && (api._sv = (api._sv || 0) + dt) > 10) { api._sv = 0; save.clock = api.h; save.moonPhase = api.phase; }
    } };
  api.apply(); return api;
}
