// ?seed=N : deterministic Math.random (mulberry32) for repeatable worlds/capture. Imported first by main.js.
const q = new URLSearchParams(location.search);
if (q.has('seed')) { let a = (parseInt(q.get('seed'), 10) || 1) >>> 0; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const SEEDED = q.has('seed');
