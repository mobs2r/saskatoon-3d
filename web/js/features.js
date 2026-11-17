// feature gates for staged deploys (a milestone can ship with the next one's work switched off)
// east: M5b whole East side + coast at the 2009 edge (eastside.js). ?east=0 / ?east=1 override it for QA.
const EAST_DEFAULT = true;
const q = typeof location !== 'undefined' ? location.search : '';
export const FEATURES = { east: /[?&]east=1/.test(q) || (EAST_DEFAULT && !/[?&]east=0/.test(q)) };
