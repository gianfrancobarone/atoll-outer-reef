// ============================================================================
// quality level, chosen before anything is built
// ============================================================================
// LV: 0 High, 1 Medium, 2 Low. ULT: Ultra, High with the surface's true mirror under the water (stored as level 3).
// Medium and Low keep every 2nd / 4th leaf, glint and pebble and bake fewer shadows;
// Medium takes fewer light shaft steps (22, not 34); Low also drops anti-aliasing and uses coarser meshes, cheaper
// filtering and fewer light shaft (12) and torch beam steps.
// localStorage.abyssal = "level,pixels,detail". abyssalLoad is set while the world is built: still set on the next
// visit means that load crashed the tab, so this one runs a level lower.
const mob = matchMedia('(pointer:coarse)').matches, mem = navigator.deviceMemory;
const keep = (k, v) => { try { localStorage[k] = v; } catch {} };
let SV = [], LV, bad;
try { SV = (localStorage.abyssal || '').split(','); bad = localStorage.abyssalLoad; } catch {}
// the level in the address (?q=0..2, set by the Detail buttons) wins: it works where localStorage does not, as in a
// page opened from a file
const QP = /[?&]q=([0-3])/.exec(location.search || '');
if (QP) SV[0] = QP[1];
LV = SV[0] ? +SV[0] : mob ? (mem > 7 ? 1 : 2) : mem <= 4 ? 2 : 0;
let ULT = LV === 3; if (ULT) LV = 0;
if (bad && ULT) { ULT = false; SV = [0]; keep('abyssal', 0); } else if (bad && LV < 2) { SV = [++LV]; keep('abyssal', LV); }
const QL = ULT ? 3 : LV; // (the level as kept)
const THIN = 1 << LV, SHADOW = LV ? 2048 : 4096, AA = LV > 1 ? 1 : 4, WATER = LV > 1 ? 256 : 512, RAYN = LV > 1 ? 12 : LV ? 22 : 34, BEAMN = LV > 1 ? 10 : 20;
// UWL: under water the picture is shown at this share of the brightness above it (main.js, the exposure); from above,
// what is seen through the surface is shown at it too (fog() in shaders.js, the jellies), so it matches what you see
// just under it
const UWL = 0.41;
