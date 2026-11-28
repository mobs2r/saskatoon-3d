// Example mod script. Only runs if the player ticks "Allow scripts" for this mod in the mod manager (F10).
// The game calls the default export once, after the Dead Rising systems are up, with a small helper API.
export default function init(api) {
  api.pop('Curling Night mod loaded', '#7aff5a');
  let t = 0, warned = false;
  api.onTick((dt) => {
    t += dt;
    if (!warned && t > 30) { warned = true; api.lloyd('Lloyd here. Heard the Curling Night mod is on. Rocks everywhere.'); }
  });
  window.__EXAMPLE_MOD_HOOK = true;   // the QA checks this flag
}
