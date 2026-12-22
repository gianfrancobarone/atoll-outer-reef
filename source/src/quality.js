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
// the time of day: TOD 'day'; 'full', night under a full moon high in the sky, its light strong, the sky pale round it and
// only the brighter stars showing; 'stars', night with no moon, only starlight, the sky full of stars, the Milky Way
// across it and now and then a shooting star, the sea dark (the torch does the work). The night is meant to be a
// surprise: with TIME_LIVE (for release) a visit is night one time in NIGHT_ODDS (full moon or starry, even odds).
// Without it (while the night is being tuned) it is day unless chosen, for that visit only: ?time=day|full|stars in the
// address (developer mode's key 8 (main.js) reloads with it; the detail buttons keep it). Not kept between visits (it
// was once, in localStorage.atollTime: cleared, so a night tried once doesn't stay)
const TIME_LIVE = false, NIGHT_ODDS = 10;
const TOD = (() => {
  const m = /[?&]time=(day|full|stars)/.exec(location.search || ''); if (m) return m[1];
  try { delete localStorage.atollTime; } catch {}
  if (!TIME_LIVE) return 'day';
  return Math.random() < 1 / NIGHT_ODDS ? (Math.random() < 0.5 ? 'full' : 'stars') : 'day';
})();
const NIGHT = TOD !== 'day', MOON = TOD === 'full' ? 1 : 0;
// (1.6) The hour each light mode stands for: day noon, night midnight (dawn about 6 and dusk about 18, when they come).
// Every behaviour (the studio's Behaviours) may say at which hours its creatures are there: hours, 24 characters, '1'
// there or '0' not, from midnight on (none: always). hoursOn(e): is it there now. SIMHOUR is the hour the game goes by
// (the studio's preview may set another)
const HOUR = NIGHT ? 0 : 12; let SIMHOUR = HOUR;
const hoursOn = (e) => !e || typeof e.hours !== 'string' || e.hours.length !== 24 || e.hours[SIMHOUR] !== '0';
// NIGHTX: how bright the night is shown, against the day (the eye's own adaptation folded in): the picture's exposure
// scaled by it; the moon takes the sun's place and lights everything as the sun did
const NIGHTX = !NIGHT ? 1 : MOON ? 0.3 : 0.04; // (the full moon low: its light comes in slanting, through more water; shown the brighter)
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
