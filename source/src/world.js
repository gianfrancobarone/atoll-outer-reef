// ============================================================================
// world layout + procedural content generation (load-time only)
// ============================================================================

// The shape of the atoll is in W_DENS (shaders.js). Here: what is placed by hand on it, and everything that grows on it.
// coral heads in the lagoon and pinnacles off the wall: ax, az, bx, bz, radius, top, overhang, waist
// The lagoon's 9 are not all alike, as in a real lagoon: most are plain knolls or domes (no overhang, no waist), three
// are mushrooms, their tops spread towards the light and their feet eaten away by borers and scouring sand (overhang
// 2.6-3.2, waist 1.8-2.2: rubble lies at their feet, below), two in between, and one has grown right up to the
// shallows and spread flat (its top 2.3 m down, as far up as the rock goes: a table-topped head)
const MESAS_ALL = [
  [-12, 8, -7, 15, 6, -3.4, 3.2, 2.2], [19, -15, 19, -15, 5.5, -2.3, 1.2, 0.4], [-24, -22, -28, -17, 4.5, -5.5, 0.3, 0],
  [31, 17, 35, 21, 5.5, -3.2, 2.8, 1.8], [2, 36, 2, 36, 4, -6.5, 0.2, 0], [-38, 6, -38, 6, 3.6, -8.5, 0, 0],
  [7, -37, 11, -39, 4, -6, 1.3, 0.5], [-4, -12, -4, -12, 3, -9, 0.4, 0], [40, -8, 40, -8, 3.2, -8, 2.6, 2],
  [128, -30, 131, -24, 7, -9, 2.5, 2],   // pinnacle in the blue off the east pass
  [-96, 96, -96, 96, 6, -16, 2, 1.5],    // pinnacle off the island
];
// How much of the reef is grown, as shares of what it once had (they were what slowed the inner reef most: 0.3 of
// them kept it sharp). Set here (CORALS_D, CARPETS_D) and, to test, from the address, 0 to 1 (1: all there were,
// 3.3 times the default): ?corals= the corals and sponges, ?carpets= the carpets of small soft corals on the rock,
// ?fish= the fish in every school and reef group (default all)
const CORALS_D = 0.3, CARPETS_D = 0.3;
const QF = (k, d) => { const m = (self.location?.search || '').match(new RegExp('[?&]' + k + '=([0-9.]+)')); return m ? Math.min(1, Math.max(0, +m[1])) : d; };
const CORALS_F = QF('corals', CORALS_D), CARPETS_F = QF('carpets', CARPETS_D), FISH_F = QF('fish', 1);
// (all 9 of the lagoon's coral heads; ?heads=few in the address: only 2 (the 1st, by viewpoint 1, and the 4th), to
// test what they cost; the pinnacles off the wall always kept. And the lagoon's seagrass meadows: ?grass=off leaves
// them out, to test what they cost)
const HEADS_KEEP = /[?&]heads=few/.test(self.location?.search || '') ? [0, 3] : null;
const GRASS_ON = !/[?&]grass=off/.test(self.location?.search || '');
const MESAS = HEADS_KEEP ? MESAS_ALL.filter((m, i) => i > 8 || HEADS_KEEP.includes(i)) : MESAS_ALL;
// vertical ring arches: cx, cy, cz, yaw, major radius, minor radius, y squash
const ARCHES = [
  [36, -20, -93, -2.77, 8, 2, 1.25],     // on the lip of the wall: swim through it into the blue
  [-70, -16, 52, 0.6, 5, 1.5, 1.2],
];
// carved tunnels: ax, ay, az, radius, bx, by, bz
const HOLES = [
  [68.4, -15, 86.2, 3.2, 79.6, -28, 100.3],   // chimney from the terrace down to the face of the wall
  [-36.2, -28, -106, 4, -28, -26, -82],       // cavern in the wall, floored with sand
];
// passes through the rim: ax, az, bx, bz, radius, softness, depth of the floor
const CLEARS = [
  [50, 4, 118, 14, 7, 9, -15],
  [-36, -42, -84, -92, 3.5, 6, -10],
];
// nominal distance from the centre: the lagoon ends near 50, the reef flat is 65-79, the wall drops near 107
const atollShape = (th) => 1 + 0.11 * sin(2 * th + 0.6) + 0.06 * sin(3 * th - 1.2) + 0.035 * sin(5 * th + 2);
const rN = (x, z) => hypot(x, z) / atollShape(atan2(z, x));
// the sea floor around the atoll (the same function as sandH in shaders.js)
const sandH = (x, z) => {
  const R = sqrt(x * x + z * z), d = R > 95 ? R - 95 : 0, k = d > 60 ? 1 : d / 60;
  const a = 1.1 * sin(x * 0.021 + 2.1 * sin(z * 0.013)) * sin(z * 0.017 + 1.7 * sin(x * 0.011));
  const b = 0.45 * sin(x * 0.05 + 1.3 * sin(z * 0.031)) + 0.3 * sin(z * 0.073 + 1.7 * sin(x * 0.041));
  const c = 0.3 * sin(x * 0.19 + 2 * sin(z * 0.11)) * sin(z * 0.23 + 1.5 * sin(x * 0.13));
  let h = sin(x * 0.083 + 1.9 * sin(z * 0.047)) * sin(z * 0.071 + 2.3 * sin(x * 0.039)); h = h > 0 ? h : 0;
  const h0 = -30 - 0.12 * d - 0.33 * (d - 400 * (1 - exp(-d / 400))) + (a + b + c - 1.4 * h * h * h) * k * k * (3 - 2 * k);
  return PIN.on ? max(h0, pinShelf(x, z)) : h0; // (and out at sea, the shelf round the pinnacle: pinnacle.js)
};
// 0 over the reef, 1 in the open sea
const oceanAt = (x, z) => sstep(101, 127, rN(x, z));
// patches of soft coral on the rock
const covAt = (x, z) => sstep(0.5, 0.62, fbm(x * 0.045, 7, z * 0.045, 3)) * sstep(0.3, 0.55, fbm(x * 0.17, 1, z * 0.17, 2));

// meshes that are drawn per culling cell (ids in main.js)
// barrel sponges 4-6, tube sponges 9, table corals 26 27 48 49, then the branching corals, each followed by its LOD
const BRANCH = [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [3, 0], [3, 1]]; // [kind, variant], meshes 28 + 2j
const PROPM = [4, 5, 6, 9, 26, 27, 48, 49, ...BRANCH.map((b, j) => 28 + 2 * j)], PROPL = PROPM.map((m) => m > 27 && m < 48 ? m + 1 : -1);
const STAG = [28, 30, 32], FAN = [34, 36, 38], FING = [40, 42], TREE = [44, 46], TABLE = [26, 27, 48, 49];
// the wreck: x, y, z, yaw
const WRECK = [69, -15.5, -49, 0.62];

const fract = (x) => x - floor(x);
function primBuffer() {
  const a = [];
  for (const m of MESAS) a.push(m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7]);
  for (const m of ARCHES) a.push(m[0], m[1], m[2], m[3], m[4], m[5], m[6], 0);
  for (const m of HOLES) a.push(m[0], m[1], m[2], m[3], m[4], m[5], m[6], 0);
  for (const m of CLEARS) a.push(m[0], m[1], m[2], m[3], m[4], m[5], m[6], 0);
  return new Float32Array(a);
}

// ---------------------------------------------------------------- terrain mesh from the density grid
function buildTerrain(D) {
  const sn = surfaceNets(D, NX, NY, NZ), nv = sn.nv, gp = sn.pos;
  const smp = sampler3(D, NX, NY, NZ);
  const vb = new ArrayBuffer(nv * 16), vf = new Float32Array(vb), v8 = new Int8Array(vb);
  const wp = new Float32Array(nv * 3), wn = new Float32Array(nv * 3);
  for (let k = 0; k < nv; k++) {
    const x = gp[k * 3], y = gp[k * 3 + 1], z = gp[k * 3 + 2], e = 0.8;
    let nx = smp(x - e, y, z) - smp(x + e, y, z), ny = smp(x, y - e, z) - smp(x, y + e, z), nz = smp(x, y, z - e) - smp(x, y, z + e);
    const l = hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const X = OX + x * VS, Y = OY + y * VS, Z = OZ + z * VS;
    wp[k * 3] = vf[k * 4] = X; wp[k * 3 + 1] = vf[k * 4 + 1] = Y; wp[k * 3 + 2] = vf[k * 4 + 2] = Z;
    wn[k * 3] = nx; wn[k * 3 + 1] = ny; wn[k * 3 + 2] = nz;
    v8[k * 16 + 12] = round(nx * 127); v8[k * 16 + 13] = round(ny * 127); v8[k * 16 + 14] = round(nz * 127); v8[k * 16 + 15] = 127;
  }
  // bucket quads into the XZ culling grid
  const nq = sn.ni / 6, key = new Uint8Array(nq), cnt = new Uint32Array(CELLS * CELLS + 1);
  const lo = new Float32Array(CELLS * CELLS).fill(1e9), hi = new Float32Array(CELLS * CELLS).fill(-1e9);
  for (let q = 0; q < nq; q++) {
    const a = sn.idx[q * 6] * 3;
    const c = clamp(floor((wp[a] - OX) / CELLW), 0, CELLS - 1) + CELLS * clamp(floor((wp[a + 2] - OZ) / CELLW), 0, CELLS - 1);
    key[q] = c; cnt[c + 1]++;
    for (let j = 0; j < 6; j++) { const y = wp[sn.idx[q * 6 + j] * 3 + 1]; if (y < lo[c]) lo[c] = y; if (y > hi[c]) hi[c] = y; }
  }
  for (let c = 0; c < CELLS * CELLS; c++) cnt[c + 1] += cnt[c];
  const ib = new Uint32Array(sn.ni), fill = cnt.slice();
  for (let q = 0; q < nq; q++) { const o = fill[key[q]]++ * 6; for (let j = 0; j < 6; j++) ib[o + j] = sn.idx[q * 6 + j]; }
  return { vb, ib, nv, wp, wn, smp, start: cnt, lo, hi };
}

// ---------------------------------------------------------------- instance stores
// SCHB: the reef fish schools' behaviour, as edited in the studio (Behaviours tab; empty: as they always were). By
// school number, in the order of SCH below (its 15 big schools, then the small clouds over the coral, then the
// clownfish at their anemones: Wd.sch lists them). Each entry may give:
//   count: fish in the school; path: [[x, y, z], ...], a closed loop the school swims round instead of its circle (a
//   cloud's loop round its grazing point too); speed: m/s along it; spread: how loose the school is (1 as it was);
//   bob: [height (m), bobs per lap]; graze: [x, y, z, radius], a cloud's grazing point (the studio makes its path)
// The same at every detail level: the old reef fish (Low, High) and the species that take their place (Ultra).
// mode: 'graze' (its own motion: round its spot, hugging the coral, hiding, ...) or 'path' (it swims its path: path,
// path2, swap, speed, spread, bob above). Both kept: the Behaviours tab switches between them. In graze mode: graze,
// the spot [x, y, z, radius] (y: its depth; for the coral-huggers their band over the coral decides), and gz: { speed
// (x its own), dir (1 or -1: x its own way round), spread (x), bob: [height (m), rises per lap], band (m: higher or
// lower over the coral), hide (x), pulse (x: the raiding pulses) }, each one left out: as it was. An entry with no mode
// (saved before there was one): a path makes it 'path', otherwise 'graze' (schMigrate).
// count, vary, size and sdev: either mode.
const schMode = (b) => (b && b.mode) || (b && b.path && b.path.length >= 3 ? 'path' : 'graze');
// (old saves: the mode, and a grazing school's spread, bob and speed carried over from what they were set to as a path)
function schMigrate(S) {
  for (const j in SCHB) {
    const b = SCHB[j], s = S[j]; if (!b || b.mode) continue;
    b.mode = schMode(b);
    if (b.mode === 'graze' && !b.gz && (b.spread != null || b.bob || b.speed != null)) {
      b.gz = {}; if (b.spread != null) b.gz.spread = b.spread; if (b.bob) b.gz.bob = b.bob.slice();
      if (b.speed != null && s) b.gz.speed = +(b.speed / Math.max(0.01, Math.abs(1.9 * (s[8] || 1) * 0.82))).toFixed(2);
    }
  }
}
// a school's fish data: home x, y, z, radius, and its loop's turn rate (sign: the way round): its own, or in graze mode
// where its spot is, as fast (in m/s) at any radius, times its speed and way round
function schHome(s, b) {
  const G = schMode(b) === 'graze' && b ? b : null, g = G && G.graze, z = (G && G.gz) || {}, R = g ? Math.max(0.2, +g[3]) : s[3];
  return [g ? +g[0] : s[0], g ? +g[1] : s[1], g ? +g[2] : s[2], R, s[6] * 1.9 / R * (s[8] || 1) * (z.speed ?? 1) * (z.dir ?? 1)];
}
const SCHB = {
  // convictTang school (banded), home [-26, -9, -19.5]
  3: {count: 260, spread: 0.35, speed: 0.2, path: [[-11, -9, -19.5], [-12.14, -9, -22.94], [-15.39, -9, -25.86], [-20.26, -9, -27.81], [-26, -9, -28.5], [-31.74, -9, -27.81], [-36.61, -9, -25.86], [-39.86, -9, -22.94], [-41, -9, -19.5], [-39.86, -9, -16.06], [-37.74, -9, -13.1], [-33.91, -9, -9.59], [-26, -9, -9.19], [-19.56, -9, -10.33], [-15.39, -9, -13.14], [-12.14, -9, -16.06]], mode: "path"},
  // barracuda school (silver), home [20, -22, -130]
  10: {count: 420, speed: 0.55, spread: 0.5, bob: [1.9, 3], swap: 0.5, path: [[44, -3.9, -130], [42.17, -3.9, -135.51], [36.97, -3.9, -140.18], [29.19, -3.9, -148.82], [18.85, -3.9, -148.82], [10.75, -3.9, -143.31], [4.03, -3.9, -137.28], [-7.52, -3.91, -131.59], [-15.62, -3.9, -121.59], [-7.86, -3.9, -114.35], [23.33, -3.9, -118.14], [36.43, -3.9, -119.35], [42.17, -3.9, -124.49]], path2: [[44, -2, -130], [45.52, -2, -142.29], [56.49, -2, -147.93], [61.98, -2, -142.89], [71.17, -2, -134.76], [74.45, -2, -123.45], [73.76, -2, -102.86], [54.46, -2, -95.67], [45.26, -2, -99.26], [39.2, -2, -107.34], [41, -2, -120.81]], mode: "path"},
  // chromis cloud (blue), home [102.3, -19.2, 4.2]: hidden
  16: {count: 0, mode: "graze"},
  // chromis cloud (blue), home [74.9, -18.3, -54.5]: hidden
  18: {count: 0, mode: "graze"},
  // convictTang cloud (banded), home [72.9, -5.5, -29.8]
  22: {spread: 0.55, graze: [72.93, -4.77, -29.82, 2.96], mode: "graze", gz: {spread: 0.55}},
  // chromis cloud (blue), home [37.2, -5.5, 52.2]
  27: {spread: 0.35, mode: "graze", gz: {spread: 0.35}},
  // chromis cloud (blue), home [-72.4, -3.5, 43.9]: hidden
  32: {spread: 1.3, count: 0, mode: "graze", gz: {spread: 1.3}},
  // chromis cloud (blue), home [28.1, -10.4, 47.6]: hidden
  39: {count: 0, mode: "graze"},
  // chromis cloud (blue), home [45.4, -18.7, 105.4]: hidden
  59: {count: 0, mode: "graze"},
  // chromis cloud (blue), home [-46.4, -17.4, -81.8]: hidden
  70: {spread: 0.65, count: 0, mode: "graze", gz: {spread: 0.65}},
  // chromis cloud (blue), home [77.5, -18.2, 85.9]: hidden
  80: {count: 0, mode: "graze"},
  // chromis cloud (blue), home [-19.8, -12.8, -29.7]: hidden
  83: {count: 0, mode: "graze"},
  // chromis cloud (blue), home [34.9, -6.5, -7.3]: hidden
  88: {count: 0, mode: "graze"},
  // chromis cloud (blue), home [93.4, -18.6, 67.9]: hidden
  90: {count: 0, mode: "graze"},
  // chromis cloud (blue), home [-46.6, -16.3, -78.4]: hidden
  93: {count: 0, mode: "graze"},
  // chromis cloud (blue), home [-67.8, -4.2, 48.4]: hidden
  103: {count: 0, mode: "graze"},
  // lyretail cloud (orange), home [-39, -29.5, -115]
  120: {graze: [16.83, -26.7, -106.9, 2.5], count: 3, size: 2.61, sdev: 0.5, gz: {band: 4, speed: 1.9, bob: [0.25, 0.4], pulse: 3, spread: 2.4}, mode: "graze", path: [[-16.84, -27.9, -104.77], [-19.42, -16.07, -100.82], [22.55, -17.68, -103.81], [20.35, -18.25, -107.87], [5.55, -18.48, -105.47], [1.57, -20.32, -106.99], [-4.94, -22.96, -108.17], [-11.88, -26.68, -106.4]], speed: 0.2, vary: 1},
  // titan cloud (yellow), home [-96.7, -30.5, 58.2]
  122: {graze: [-93.14, -19.5, 80.78, 5.5], gz: {band: 0.15, bob: [0.08, 0], pulse: 0, speed: 3.2}, size: 2.72, mode: "graze"},
  // titan cloud (yellow), home [98.5, -29.8, -41.6]
  123: {gz: {band: 0.3, bob: [0.35, 1]}, graze: [134.36, -29.8, -44.83, 8.6], count: 1, size: 1.46, sdev: 0.14, mode: "graze"},
};
// SCHX: the schools and fish added in the studio (Behaviours), after all the game's own in SCH, in this order. Each
// has id, its key: a number from a counter (SCHX_NEXT, the next one to give), always one more than any given before,
// never given again, even once its behaviour is deleted (as a database's key); from 1000 on, clear of the game's own
// schools' numbers. And name, b (its behaviour, as an
// entry of SCHB: it gets the number the school has in SCH) and at: [x, y, z] its home; then either
//   of: a copy of one of the game's schools (its number in SCH): everything else as that school's (on Ultra its
//   species too, wherever it is) (Clone);
//   or sp: the species (REEF_SPECIES id) of a fish added anew (Add fish, 1.6), its own row: R (m, the radius it
//   swims round), count, size (its row's size), dir (+-1, the way round), speed, kind (the old fish standing in for it
//   on Low and High, 0-6 as SCH's; none: on Ultra only).
const SCHX = [
  { id: 1000, name: "Lyretail grouper 2", of: 120, at: [-29, -29.5, -115],
    b: {graze: [50.99, -26.7, -82.46, 2.5], count: 3, size: 4, sdev: 0, gz: {band: 1.5, speed: 4, bob: [0.25, 0.4], pulse: 3, spread: 3.6}, mode: "graze", path: [[-6.84, -27.9, -104.77], [-9.42, -16.07, -100.82], [32.55, -17.68, -103.81], [30.35, -18.25, -107.87], [15.55, -18.48, -105.47], [11.57, -20.32, -106.99], [5.06, -22.96, -108.17], [-1.88, -26.68, -106.4]], speed: 0.2, vary: 1} },
  { id: 1001, name: "Titan triggerfish 3", of: 123, at: [108.5, -29.8, -41.6],
    b: {gz: {band: 0.05, bob: [0.35, 1]}, graze: [143.59, -29.8, -26.12, 2.1], count: 1, size: 1.46, sdev: 0.14, mode: "graze"} },
  { id: 1002, name: "Yellow tang", sp: "yellowTang", at: [-195.11, -58.44, 167.05], R: 2.52, count: 1, size: 0.161, dir: 1, speed: 0.11, kind: 1,
    b: {mode: "graze", graze: [-96.29, -16, 94.64, 0.8], count: 24, sdev: 0.28, size: 1.73, gz: {bob: [0, 1.2], spread: 0.25}} },
  { id: 1003, name: "Lyretail grouper", sp: "lyretail", at: [-86.57, -13.22, 100.4], R: 2.5, count: 1, size: 0.65, dir: 1, speed: 0.1, kind: 2,
    b: {mode: "graze", graze: [-101.27, -34.6, 104.94, 0.8], count: 1, size: 4, sdev: 0.115, gz: {band: -0.8, pulse: 0.3, bob: [0.2, 0.1], speed: 0.15}} },
  { id: 1004, name: "Lyretail anthias", sp: "anthias", at: [-89.77, -10.8, 33.82], R: 6, count: 1, size: 0.2, dir: 1, speed: 0.1, kind: 2,
    b: {mode: "graze", graze: [-101.8, -14.2, 95.32, 2.1], count: 34, gz: {band: 0.4, spread: 0.3}, size: 1.63} },
  { id: 1005, name: "Lyretail grouper", sp: "lyretail", at: [-21.07, -27.48, -95.33], R: 2.5, count: 1, size: 0.65, dir: 1, speed: 0.1, kind: 2,
    b: {mode: "graze", graze: [-29.68, -28.2, -97.4, 1.2], count: 2, gz: {spread: 2, band: 0, pulse: 0.35, speed: 0.45}, size: 4, sdev: 0.295, vary: 2.8} },
  { id: 1006, name: "Convict tang", sp: "convictTang", at: [78.36, -19.49, -45.09], R: 6, count: 1, size: 0.22, dir: 1, speed: 0.1, kind: 5,
    b: {mode: "graze", graze: [77.59, -21.7, -53.9, 6], count: 57, gz: {spread: 0.25}} },
];
// DENS (1.6): the dens placed in the studio (Behaviours: Add fish, one of a den): each { id (its key, from the same
// counter as SCHX's, SCHX_NEXT), name, kind (DEN_KINDS, den.js), at: [x, y, z] the hole's mouth, dir: [yaw, pitch]
// (degrees: the way out of the hole; yaw 0 along +x, 90 along +z; pitch up), len (m, the creature's length); and if
// it has its own: out (how much of it is out at rest, of its length), shy (how near a diver may come, in its
// lengths), wait (s, before it comes out again), cave (its rock's size, x its kind's), form (its rock: 0 a coral head,
// 1 fallen rocks), shape (its rock's shape number), hours }. The den is a rock with a hollow in it (den.js: buildCave),
// at its mouth, facing dir; the creature and its rock move as one
const DENS = [
  {"id": 1011, "name": "Giant moray", "kind": "moray", "at": [75.22, -19.5, -54.29], "dir": [0, 45], "len": 2.33, "cave": 0.66, "out": 0.22, "shape": 22185},
  {"id": 1012, "name": "Giant moray", "kind": "moray", "at": [-28.71, -29.55, -81.47], "dir": [-98, 29], "len": 3.28, "out": 0.54, "form": 1, "shape": 58208, "cave": 0.6},
  {"id": 1013, "name": "Giant moray", "kind": "moray", "at": [-46.14, -6.35, -69.41], "dir": [-52, 60], "len": 1.73, "form": 0, "cave": 1.02, "out": 0.42, "shape": 76831},
];
const SCHX_NEXT = 1014;
// (1.6) The added schools (SCHX) as rows of SCH after the game's own (nSch0 on), each with its id (r.id), its
// behaviour put in SCHB at its number; a fish added anew its species (r.sp) and, with no old fish to stand in for it,
// on Ultra only (r.ultra)
function schAdd(SCH, nSch0, X, B) {
  for (const c of X) {
    let r;
    if (c.sp != null) { r = [+c.at[0], +c.at[1], +c.at[2], c.R ?? 3, c.count ?? 1, c.size ?? 0.6, c.dir ?? 1, c.kind ?? 1, c.speed ?? 0.1]; r.sp = c.sp; if (c.kind == null) r.ultra = 1; }
    else { const o = SCH[c.of]; if (!o || c.of >= nSch0) continue; r = o.slice(); r[0] = +c.at[0]; r[1] = +c.at[1]; r[2] = +c.at[2]; r.of = c.of; }
    r.id = c.id; r.name = c.name; SCH.push(r);
    if (c.b) B[SCH.length - 1] = c.b;
  }
}
// (1.6) how many fish a school has now: none if it is not there at this hour (hoursOn, quality.js), or is on Ultra only
// and this is Low or High
const schCount = (s, b) => (!hoursOn(b) || (s.ultra && !RFON) ? 0 : b && b.count != null ? Math.max(0, b.count | 0) : s[4]);
function makeWorld(D, T, flyPts, POSES) {
  const gi = (x, y, z) => x + NX * (y + NY * z);
  const smp = T.smp;
  const Dw = (x, y, z) => smp((x - OX) / VS, (y - OY) / VS, (z - OZ) / VS);
  const nCells = CELLS * CELLS;
  const cellOf = (x, z) => clamp(floor((x - OX) / CELLW), 0, CELLS - 1) + CELLS * clamp(floor((z - OZ) / CELLW), 0, CELLS - 1);
  const big = Array.from({ length: nCells }, () => []), small = Array.from({ length: nCells }, () => []);
  // Medium and Low keep every 2nd / 4th leaf (but every kelp stem), made wider; the random stream is the same
  let nth = 0;
  const leaf = (L, x, y, z, len, yaw, tilt, wid, hA, type, s1, s2, bend) => { if (type === 1 || !(nth++ % THIN)) L[cellOf(x, z)].push(x, y, z, len, yaw, tilt, type === 1 ? wid : wid * (1 + LV / 2), hA, type, s1, s2, bend); };
  const glint = (...a) => { nth++ % THIN || glints.push(...a); };
  const solids = []; // per mesh id: arrays of 12 floats
  const props = PROPM.map(() => Array.from({ length: nCells }, () => []));
  const solid = (mesh, x, y, z, sc, q, mat, seed, ts = 1, bob = 0) => { const pi = PROPM.indexOf(mesh); (pi >= 0 ? props[pi][cellOf(x, z)] : (solids[mesh] ||= [])).push(x, y, z, sc, q[0], q[1], q[2], q[3], mat, seed, ts, bob); };
  const chunks = Array.from({ length: NCHUNK }, () => Array.from({ length: nCells }, () => []));
  const glints = [];
  const rel = (i, f, r) => { const p = POSES[i]; let fx = p[3] - p[0], fz = p[5] - p[2]; const l = hypot(fx, fz); fx /= l; fz /= l; return [p[0] + fx * f - fz * r, p[2] + fz * f + fx * r]; };
  const bubbles = [];

  // --- surface queries
  const fl = [];
  const floorsAt = (x, z) => {
    const ix = clamp(round((x - OX) / VS), 1, NX - 2), iz = clamp(round((z - OZ) / VS), 1, NZ - 2);
    fl.length = 0; let ceil = 3;
    for (let gy = NY - 2; gy >= 0; gy--) {
      const d = D[gi(ix, gy, iz)], da = D[gi(ix, gy + 1, iz)];
      if (da <= 0 && d > 0) { const y = OY + (gy + d / (d - da)) * VS; fl.push(y, min(ceil, 0) - y); } else if (da > 0 && d <= 0) ceil = OY + (gy + 0.5) * VS;
    }
    return fl;
  };
  const grad = (x, y, z) => {
    const e = 0.6; let nx = Dw(x - e, y, z) - Dw(x + e, y, z), ny = Dw(x, y - e, z) - Dw(x, y + e, z), nz = Dw(x, y, z - e) - Dw(x, y, z + e);
    const l = hypot(nx, ny, nz) || 1; return [nx / l, ny / l, nz / l];
  };
  // march from outside along -n to the surface
  const snap = (x, y, z, n) => {
    let px = x + n[0] * 2.5, py = y + n[1] * 2.5, pz = z + n[2] * 2.5, prev = Dw(px, py, pz);
    if (prev > 0) return null;
    for (let i = 0; i < 24; i++) {
      const qx = px - n[0] * 0.25, qy = py - n[1] * 0.25, qz = pz - n[2] * 0.25, d = Dw(qx, qy, qz);
      if (d > 0) { const t = prev / (prev - d); const p = [mix(px, qx, t), mix(py, qy, t), mix(pz, qz, t)]; return p.concat(grad(p[0], p[1], p[2])); }
      px = qx; py = qy; pz = qz; prev = d;
    }
    return null;
  };
  const pickV = () => ((rnd() * T.nv) | 0) * 3;
  const tangent = (n) => { let t = abs(n[1]) < 0.9 ? [n[2], 0, -n[0]] : [1, 0, 0]; const l = hypot(...t); t = t.map((v) => v / l); return [t, [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]]]; };
  const nearFly = (x, y, z, r) => { for (const p of flyPts) if (hypot(x - p[0], z - p[2]) < r && y < p[1] + 3 && y > p[1] - 13) return true; return false; };
  const nearPose = (x, z, r = 3) => { for (const p of POSES) if (hypot(x - p[0], z - p[2]) < r) return true; return false; };
  // --- height of the highest floor in every column of the grid, and where that floor is sand: flat, and below the
  // reach of the reef flat. Rock is never flat (the density adds its detail everywhere but on the sand).
  const HT = new Float32Array(NX * NZ).fill(-99), SAND = new Float32Array(NX * NZ);
  for (let iz = 1; iz < NZ - 1; iz++) for (let ix = 1; ix < NX - 1; ix++) for (let gy = NY - 2; gy >= 0; gy--) {
    const d = D[gi(ix, gy, iz)], da = D[gi(ix, gy + 1, iz)];
    if (da <= 0 && d > 0) { HT[ix + NX * iz] = OY + (gy + d / (d - da)) * VS; break; }
  }
  {
    const t = new Float32Array(NX * NZ);
    for (let iz = 3; iz < NZ - 3; iz++) for (let ix = 3; ix < NX - 3; ix++) {
      const i = ix + NX * iz, h = HT[i]; if (h > -7.5 || h < -34) continue;
      let m = 0; for (const o of [2, -2, 2 * NX, -2 * NX, 2 + 2 * NX, 2 - 2 * NX, -2 + 2 * NX, -2 - 2 * NX, 3, -3, 3 * NX, -3 * NX]) m = max(m, abs(HT[i + o] - h));
      t[i] = sstep(0.62, 0.38, m);
    }
    for (let n = 0; n < 2; n++) {
      for (let i = NX + 1; i < NX * NZ - NX - 1; i++) SAND[i] = (t[i - 1] + 2 * t[i] + t[i + 1] + t[i - NX] + t[i + NX]) / 6;
      t.set(SAND);
    }
  }
  const ci = (x, z) => clamp(round((x - OX) / VS), 1, NX - 2) + NX * clamp(round((z - OZ) / VS), 1, NZ - 2);
  const sandAt = (x, z) => SAND[ci(x, z)], topAt = (x, z) => HT[ci(x, z)];
  // how much grows at a spot: the fore reef and the coral heads are the richest, the sand nearly bare
  const patch = (x, z) => 0.12 + 0.88 * sstep(0.36, 0.6, fbm(x * 0.06, 3, z * 0.06, 3));
  const rich = (x, y, z, rn) => {
    if (y > -2.4 || y < sandH(x, z) + 0.3) return 0;
    const dp = y < -30 ? mix(0.35, 1, sstep(-55, -30, y)) : 1;
    if (rn > 101) return 0.95 * dp;
    if (rn > 79) return 1;
    if (rn > 56) return 0.75;
    return 0.85;
  };

  // --- corals and sponges. Each kind keeps to its own depths and grows in stands: an area has a kind that dominates
  // it, and there are bare stretches in between. S staghorn, G finger, B table, M massive, F sea fan, T soft coral tree,
  // P barrel sponge, U tube sponges; the numbers are how common each is in that habitat.
  const HAB = {
    flat: [['G', 3], ['S', 3], ['M', 3], ['B', 0.5], ['U', 0.5]],
    upper: [['S', 3], ['M', 2.5], ['G', 1.5], ['B', 1.2], ['F', 0.7], ['T', 0.6]],
    lower: [['M', 2.5], ['F', 2.5], ['T', 2], ['P', 1.5], ['U', 1.2], ['S', 0.6], ['B', 0.4]],
    ledge: [['F', 2.5], ['P', 2], ['U', 2], ['T', 2], ['M', 1]],
    steep: [['F', 4], ['U', 2], ['T', 2], ['P', 0.6]],
    head: [['S', 2.5], ['M', 2.5], ['G', 2], ['F', 1], ['B', 0.7], ['U', 0.7]],
  };
  const pickKind = (L, x, z) => {
    if (rnd() < 0.6) return L[floor(fbm(x * 0.03, 21, z * 0.03, 2) * L.length * 3) % L.length][0];
    let t = 0; for (const e of L) t += e[1];
    let u = rnd() * t; for (const e of L) if ((u -= e[1]) < 0) return e[0];
    return L[0][0];
  };
  const any = (a) => a[rnd() * a.length | 0];
  // --- anemones: on the reef's sunlit tops and ledges, 1.5-15 m down (they need light for the algae living in them),
  // x, y, z, size, tilt x, tilt z, seed, colour. Most of them keep two or three clownfish. Placed first: the corals,
  // rocks and soft things that follow keep clear of them (nearA)
  rseed(15);
  const anem = [], clowns = [];
  // (none any more: small and hard to spot for the triangles they cost; the loop is kept, run no times)
  for (let i = 0; i < 0 && anem.length < 56 * 8; i++) {
    const k = pickV(), x = T.wp[k], y = T.wp[k + 1], z = T.wp[k + 2], ny = T.wn[k + 1];
    if (ny < 0.8 || y > -1.5 || y < -15 || y < sandH(x, z) + 0.5 || sandAt(x, z) > 0.3 || nearFly(x, y, z, 2) || nearPose(x, z, 3)) continue;
    let near = false; for (let j = 0; j < anem.length; j += 8) if (hypot(anem[j] - x, anem[j + 2] - z) < 6) { near = true; break; }
    if (near) continue;
    const sc = rr(0.6, 1.1);
    anem.push(x, y - 0.03, z, sc, T.wn[k] * 0.6, T.wn[k + 2] * 0.6, rnd(), rnd() * 4 | 0);
    if (rnd() < 0.7) clowns.push([x, y + sc * 0.45, z, 0.18 + sc * 0.25, 2 + (rnd() * 2 | 0), 0.1, rnd() < 0.5 ? 1 : -1, 6, 0.11]);
  }

  const nearA = (x, y, z, r) => { for (let j = 0; j < anem.length; j += 8) if (abs(anem[j + 1] - y) < r + 1 && hypot(anem[j] - x, anem[j + 2] - z) < r + anem[j + 3] * 0.6) return true; return false; };

  const spots = [];
  rseed(6);
  for (let i = 0; i < 76000 * CORALS_F; i++) {
    const k = pickV(), x = T.wp[k], y = T.wp[k + 1], z = T.wp[k + 2], ny = T.wn[k + 1];
    if (ny < -0.3 || nearFly(x, y, z, 2.5) || nearPose(x, z, 4) || nearA(x, y, z, 1.6)) continue;
    const rn = rN(x, z), sand = sandAt(x, z), up = ny > 0.72;
    let dn = rich(x, y, z, rn) * patch(x, z);
    if (up && sand > 0.5) dn *= 0.03;
    if (!up) dn *= 1.6;
    if (rnd() > dn) continue;
    const wall = rn > 101;
    const kind = pickKind(!up ? HAB.steep : wall ? HAB.ledge : rn <= 56 ? HAB.head : y > -6.5 ? HAB.flat : y > -14 ? HAB.upper : HAB.lower, x, z);
    const n0 = [T.wn[k], ny, T.wn[k + 2]], [t1, t2] = tangent(n0), sd = rnd();
    const cnt = kind === 'S' ? 2 + (rnd() * 5 | 0) : kind === 'G' || kind === 'U' ? 2 + (rnd() * 3 | 0) : kind === 'B' ? 1 + (rnd() < 0.15) : 1 + (rnd() * 2 | 0);
    const spread = kind === 'B' ? 1.6 : 0.5 + cnt * 0.15;
    for (let j = 0; j < cnt; j++) {
      const a = j ? rr(-1, 1) * spread : 0, b = j ? rr(-1, 1) * spread : 0;
      const s = snap(x + t1[0] * a + t2[0] * b, y + t1[1] * a + t2[1] * b, z + t1[2] * a + t2[2] * b, n0);
      if (!s) continue;
      // corals grow towards the light, fans and sponges more straight out of the rock; none stands quite upright
      const lift = kind === 'F' || kind === 'T' ? (wall ? 0.55 : 1.2) : kind === 'B' ? 3 : kind === 'S' || kind === 'G' ? 1.4 : 1.1;
      let ux = s[3] + rr(-0.22, 0.22), uy = s[4] + lift, uz = s[5] + rr(-0.22, 0.22); const l = hypot(ux, uy, uz); ux /= l; uy /= l; uz /= l;
      const q = qMul(qFromY(ux, uy, uz), qAxis(0, 1, 0, rnd() * TAU)), big = rnd() < 0.1, seed = fract(sd + rr(-0.012, 0.012));
      if (kind === 'M') {
        const sc = rr(0.3, 0.9) * (big ? 1.4 : 1), qq = qRand();
        chunks[(sc > 1.15 ? 3 : 0) + (rnd() * 3 | 0)][cellOf(s[0], s[2])].push(s[0], s[1] + sc * 0.25, s[2], sc, qq[0], qq[1], qq[2], qq[3], 6, seed, sc > 1.15 ? 0 : LV ? 96 : 130, 0);
        continue;
      }
      const mesh = kind === 'S' ? any(STAG) : kind === 'G' ? any(FING) : kind === 'B' ? any(TABLE) : kind === 'F' ? any(FAN) : kind === 'T' ? any(TREE) : kind === 'U' ? 9 : 4 + (rnd() * 3 | 0);
      const sc = kind === 'F' ? rr(0.5, 1.5) * (wall ? 1.5 : 1) * (big ? 1.4 : 1) : kind === 'T' ? rr(0.5, 1.5) : kind === 'S' ? rr(0.45, 1.4) : kind === 'G' ? rr(0.4, 1.1) : kind === 'B' ? rr(0.4, 1.2) * (big ? 1.7 : 1) : kind === 'U' ? rr(0.5, 1.3) : rr(0.4, 1.0) * (big ? 1.9 : 1);
      const sink = (kind === 'B' ? 0.04 : 0.12) * sc;
      solid(mesh, s[0] - ux * sink, s[1] - uy * sink, s[2] - uz * sink, sc, q, kind === 'F' || kind === 'T' ? 7 : kind === 'P' || kind === 'U' ? 4 : 5, seed, 1, 0);
    }
    if (kind === 'P' && rnd() < 0.2) spots.push([x + n0[0], y + n0[1] + 0.5, z + n0[2]]);
  }

  // --- rock: chunks bedded into every surface (on the reef half of them are massive corals), rubble, loose rocks
  rseed(10);
  for (let i = 0; i < 46000; i++) {
    const k = pickV(), x = T.wp[k], y = T.wp[k + 1], z = T.wp[k + 2], ny = T.wn[k + 1];
    if (y < sandH(x, z) || y > -2.5 || (ny > 0.8 && rnd() < 0.6) || nearFly(x, y, z, 3) || nearPose(x, z, 5) || nearA(x, y, z, 1.6)) continue;
    if (sandAt(x, z) > 0.5 && ny > 0.8 && rnd() < 0.93) continue;
    if (ny < 0.5 && rnd() < 0.5) continue;
    const coral = ny > 0.25 && y > -34 && rnd() < 0.42 * patch(x, z);
    const sc = (0.3 + 1.7 * pow(rnd(), 3)) * (ny > 0.8 ? 0.5 : 1) * (coral ? 0.6 : 1), q = qRand();
    chunks[(sc > 1.15 ? 3 : 0) + (rnd() * 3 | 0)][cellOf(x, z)].push(x - T.wn[k] * sc * 0.3, y - ny * sc * (coral ? 0.1 : 0.3), z - T.wn[k + 2] * sc * 0.3, sc, q[0], q[1], q[2], q[3], coral ? 6 : 1, rnd(), sc > 1.15 ? 0 : LV ? 96 : 130, 0);
  }
  rseed(11);
  for (let i = 0; i < 150000; i++) { // coral rubble
    const k = pickV(), x = T.wp[k] + rr(-0.4, 0.4), z = T.wp[k + 2] + rr(-0.4, 0.4), y = T.wp[k + 1];
    if (T.wn[k + 1] < 0.8 || y < sandH(x, z) || nearFly(x, y, z, 1.3) || nearA(x, y, z, 0.6)) continue;
    const sa = sandAt(x, z); if (sa > 0.5 && rnd() < 0.8) continue;
    const sc = 0.05 + 0.3 * pow(rnd(), 2), q = qRand();
    nth++ % THIN || chunks[6][cellOf(x, z)].push(x, y - sc * 0.25, z, sc, q[0], q[1], q[2], q[3], 1, rnd(), 44, 0);
  }
  // broken coral at the feet of the undercut coral heads (overhang over 2 m): fallen from their eaten-away waists, in a
  // ring on the sand round each, thickest close in; a few bigger lumps among it
  rseed(12);
  for (let h = 0; h < 9 && h < MESAS.length; h++) {
    const M = MESAS[h]; if (M[6] < 2) continue;
    for (let i = 0; i < 260; i++) {
      const u = rnd(), a = rnd() * TAU, d = M[4] + 1.5 + 4 * u * u, t = rnd(), cx = mix(M[0], M[2], t), cz = mix(M[1], M[3], t);
      const x = cx + cos(a) * d, z = cz + sin(a) * d, y = topAt(x, z);
      if (y > -2.5 || nearFly(x, y, z, 1.3) || nearPose(x, z, 3)) continue;
      const big = rnd() < 0.08, sc = big ? rr(0.35, 0.8) : 0.06 + 0.3 * pow(rnd(), 2), q = qRand();
      chunks[big ? rnd() * 3 | 0 : 6][cellOf(x, z)].push(x, y - sc * 0.25, z, sc, q[0], q[1], q[2], q[3], big ? 6 : 1, rnd(), big ? (LV ? 96 : 130) : 44, 0);
    }
  }
  rseed(9);
  for (let i = 0; i < 4000; i++) {
    const k = pickV(), x = T.wp[k], y = T.wp[k + 1], z = T.wp[k + 2];
    if (T.wn[k + 1] < 0.8 || y < -40 || y > -5 || sandAt(x, z) < 0.3 || nearFly(x, y, z, 5) || nearPose(x, z, 4) || nearA(x, y, z, 1.6)) continue;
    const sc = rr(0.2, 0.9) * (rnd() < 0.08 ? 2 : 1);
    solid(rnd() * 4 | 0, x, y + sc * 0.15, z, sc, qRand(), 1, rnd(), 1, 0);
  }

  // --- soft things that sway
  const cluster = (x, y, z, n, type, lmin, lmax, wmin, wmax, tmax, sway, sp = 0.5) => {
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU, r = rnd() * sp, L = rr(lmin, lmax);
      leaf(big, x + cos(a) * r, y - 0.15, z + sin(a) * r, L, a, rr(0.05, tmax), rr(wmin, wmax), sway, type, rnd(), rnd(), rr(0.3, 0.8));
    }
  };
  rseed(3);
  for (let i = 0; i < 46000; i++) {
    const k = pickV(), x = T.wp[k], y = T.wp[k + 1], z = T.wp[k + 2], ny = T.wn[k + 1];
    if (y > -3 || y < sandH(x, z) + 0.2 || nearFly(x, y, z, 3) || nearPose(x, z, 5) || nearA(x, y, z, 2.6)) continue;
    const rn = rN(x, z), dn = rich(x, y, z, rn) * patch(x + 40, z - 70), u = rnd(), sand = sandAt(x, z);
    if (sand > 0.5 && ny > 0.7) continue;
    const hue = fbm(x * 0.03, 5, z * 0.03, 2);
    if (ny > 0.6 && u < 0.11 * dn) cluster(x, y, z, 7 + rnd() * 12 | 0, hue > 0.55 ? 3 : hue > 0.42 ? 4 : 6, 0.8, rn > 77 ? 2.6 : 1.8, 0.05, 0.11, 0.45, 1.6); // sea whips and plumes
    else if (ny > 0.7 && u < 0.2 * dn) cluster(x, y, z, 10 + rnd() * 10 | 0, 8, 0.3, 0.8, 0.14, 0.22, 0.55, 1.2, 0.15); // Sargassum bushes (1.6: were broad green blades, like kelp, not of a coral reef)
    else if (ny < -0.35 && u < 0.35) { // under the overhangs (1.6: were curtains of 0.5-2.2 m blades hanging straight down)
      if (rnd() < 0.25) { // now and then a small sea fan, growing out from the ceiling
        let ux = T.wn[k] + rr(-0.35, 0.35), uy = ny, uz = T.wn[k + 2] + rr(-0.35, 0.35); const l = hypot(ux, uy, uz); ux /= l; uy /= l; uz /= l;
        const sc = rr(0.3, 0.7), q = qMul(qFromY(ux, uy, uz), qAxis(0, 1, 0, rnd() * TAU));
        solid(any(FAN), x - ux * 0.1 * sc, y - uy * 0.1 * sc, z - uz * 0.1 * sc, sc, q, 7, rnd(), 1, 0);
      } else { // a bunch of short, puffy, see-through soft corals (Dendronephthya), one colour a bunch
        const n = 7 + rnd() * 9 | 0, c = rnd();
        for (let j = 0; j < n; j++) leaf(big, x + rr(-0.2, 0.2), y + 0.05, z + rr(-0.2, 0.2), rr(0.12, 0.38), rnd() * TAU, PI - rr(0, 1.1), rr(0.15, 0.24), 0, 9, rnd(), fract(c + rr(-0.03, 0.03)), rr(0.3, 0.7));
      }
    } else if (ny > -0.2 && ny < 0.75 && u < 0.1 * dn + 0.02) { // whips standing off the wall
      const yaw = atan2(T.wn[k + 2], T.wn[k]), n = 4 + rnd() * 7 | 0, t = hue > 0.5 ? 6 : hue > 0.4 ? 4 : 3;
      for (let j = 0; j < n; j++) leaf(big, x, y, z, rr(0.6, rn > 101 ? 2.4 : 1.4), yaw + rr(-0.8, 0.8), rr(0.5, 1.2), rr(0.05, 0.1), 0.5, t, rnd(), rnd(), rr(0.15, 0.5));
    }
  }
  // sea grass meadows on the sand of the lagoon (none with ?grass=off in the address: GRASS_ON); Halophila in the deeper parts
  rseed(4);
  for (let i = 0; i < (GRASS_ON ? 520000 : 0); i++) {
    const a = rnd() * TAU, r = sqrt(rnd()) * 66, x = cos(a) * r, z = sin(a) * r;
    if (sandAt(x, z) < 0.75 || nearPose(x, z, 1.5)) continue;
    const m = sstep(0.47, 0.6, fbm(x * 0.05, 2, z * 0.05, 3)) * sstep(0.25, 0.5, fbm(x * 0.3, 8, z * 0.3, 2));
    if (rnd() > m) continue;
    const y = topAt(x, z), yw = rnd() * TAU;
    // (1.6: deeper in the lagoon, where less light gets down, more and more of it Halophila instead of the long blades:
    // from ~13 m, about half of it at 18 m and below; in patches, as the meadows' own pattern)
    if (rnd() < sstep(13, 18, -y) * 0.55 * sstep(0.3, 0.6, fbm(x * 0.08 + 3, 5, z * 0.08, 2)) * 1.6) {
      for (let j = 0; j < 2; j++) {   // (2 plants, 4 leaves: about as many as a tuft of blades, 3)
        const px = x + rr(-0.15, 0.15), pz = z + rr(-0.15, 0.15), yh = rnd() * TAU;
        for (let h = 0; h < 2; h++) leaf(small, px, y - 0.02, pz, rr(0.06, 0.1), yh + h * PI + rr(-0.4, 0.4), rr(0.4, 1), rr(0.03, 0.045), 0, 10, rnd(), rnd(), rr(0.2, 0.5));
      }
      continue;
    }
    for (let j = 0; j < 3; j++) leaf(small, x + rr(-0.12, 0.12), y - 0.06, z + rr(-0.12, 0.12), rr(0.22, 0.7), yw + rr(-1, 1), rr(0.05, 0.5), rr(0.035, 0.06), 0, 2, rnd(), rnd(), rr(0.3, 0.75));
  }
  // (1.6) seagrass beyond the lagoon, on the reef's sand, only where there is light enough for it (none with ?grass=off):
  // on sheltered sand under ~10 m small, patchy meadows of the lagoon's grass, shorter and sparser; deeper, to ~30 m,
  // sparse patches of Halophila (tiny paired oval leaves on short stalks, type 10), thinning out as the light fades.
  // Below ~30 m none: too little light. (Seagrass is rare on the wave-swept outer slope: the noise masks keep it to
  // patches, the deep ones thin)
  rseed(16);
  for (let i = 0; i < (GRASS_ON ? 600000 : 0); i++) {
    const x = OX + 2 + rnd() * (NX * VS - 4), z = OZ + 2 + rnd() * (NZ * VS - 4);
    if (x * x + z * z < 66 * 66 || sandAt(x, z) < 0.6 || nearPose(x, z, 1.5)) continue;
    const y = topAt(x, z), d = -y;
    if (d < 1.5 || d > 30) continue;
    const m = sstep(0.38, 0.52, fbm(x * 0.045 + 7, 2, z * 0.045, 3)) * sstep(0.25, 0.5, fbm(x * 0.3, 9, z * 0.3, 2)) * sstep(0.6, 0.85, sandAt(x, z));
    if (d < 10) {
      if (rnd() > m) continue;
      const yw = rnd() * TAU;
      for (let j = 0; j < 3; j++) leaf(small, x + rr(-0.12, 0.12), y - 0.06, z + rr(-0.12, 0.12), rr(0.1, 0.35), yw + rr(-1, 1), rr(0.05, 0.5), rr(0.03, 0.05), 0, 2, rnd(), rnd(), rr(0.3, 0.75));
    } else {
      if (rnd() > m * sstep(31, 16, d)) continue;
      for (let j = 0; j < 4; j++) { // a few plants: each a pair of leaves on stalks, from the runner in the sand
        const px = x + rr(-0.15, 0.15), pz = z + rr(-0.15, 0.15), yw = rnd() * TAU;
        for (let h = 0; h < 2; h++) leaf(small, px, y - 0.02, pz, rr(0.06, 0.1), yw + h * PI + rr(-0.4, 0.4), rr(0.4, 1), rr(0.03, 0.045), 0, 10, rnd(), rnd(), rr(0.2, 0.5));
      }
    }
  }
  // carpets of small soft corals on the rock
  rseed(5);
  for (let i = 0; i < 560000 * CARPETS_F; i++) {
    const k = pickV(), ny = T.wn[k + 1];
    if (ny < 0.55) continue;
    const x = T.wp[k] + rr(-0.45, 0.45), z = T.wp[k + 2] + rr(-0.45, 0.45), y = T.wp[k + 1];
    if (y < sandH(x, z) + 0.2 || y > -2.6 || nearPose(x, z, 2) || sandAt(x, z) > 0.4 || nearA(x, y, z, 0.5)) continue;
    const m = covAt(x, z), u = rnd();
    if (u > m * 0.9 + 0.05) continue;
    const hue = fbm(x * 0.021, 11, z * 0.021, 2), t = hue > 0.56 ? 7 : hue > 0.44 ? 5 : 4;
    for (let j = 0; j < 4; j++) leaf(small, x + rr(-0.1, 0.1), y - 0.05, z + rr(-0.1, 0.1), rr(0.1, t === 7 ? 0.5 : 0.32), rnd() * TAU, rr(0.05, 0.8), rr(0.04, 0.085), 0, t, rnd(), rnd(), rr(0.3, 0.75));
    if (rnd() < 0.1) glint(x, y + rr(0.08, 0.25), z, 0, rnd(), 0.6 + rnd() * 0.4, rr(0.01, 0.02), 0);
  }

  // --- set piece: the wreck, come to rest on the fore reef with its bow over the drop
  const gy = (x, z) => { const f = floorsAt(x, z); return f.length ? f[f.length - 2] : -45; };
  solid(11, WRECK[0], WRECK[1], WRECK[2], 1, qMul(qAxis(0, 1, 0, WRECK[3]), qMul(qAxis(0, 0, 1, -0.34), qAxis(1, 0, 0, 0.3))), 3, 0.5, 1, 0);

  // --- bubbles
  const VENTS = [];
  rseed(13);
  for (const s of spots) if (rnd() < 0.3) VENTS.push(s);
  for (let i = 0; i < 26; i++) { const a = rnd() * TAU, r = rr(4, 100), x = cos(a) * r, z = sin(a) * r, y = topAt(x, z); if (y > -50 && y < -4) VENTS.push([x, y, z]); }
  for (const v of VENTS) {
    const n = 70 + rnd() * 60 | 0, y0 = v[1];
    for (let i = 0; i < n; i++) {
      const sz = rnd() < 0.24 ? rr(0.1, 0.3) : rr(0.025, 0.08);
      bubbles.push(v[0] + rr(-0.3, 0.3), y0, v[2] + rr(-0.3, 0.3), sz, rnd(), rr(1.1, 2.4) * (0.6 + sz * 3), -y0 - 0.2, rr(0.05, 0.16));
    }
  }

  // --- pack leaves (36 bytes: 8 floats + 4 unorm8), sorted by culling cell
  const pack = (L, step = 1, wm = 1) => {
    let n = 0; const start = new Uint32Array(nCells + 1);
    for (let c = 0; c < nCells; c++) { start[c] = n; n += Math.ceil(L[c].length / 12 / step); }
    start[nCells] = n;
    const buf = new ArrayBuffer(n * 36), f = new Float32Array(buf), u8 = new Uint8Array(buf), lo = new Float32Array(nCells).fill(1e9), hi = new Float32Array(nCells).fill(-1e9);
    let k = 0;
    for (let c = 0; c < nCells; c++) { const a = L[c]; for (let i = 0; i < a.length; i += 12 * step, k++) {
      for (let j = 0; j < 8; j++) f[k * 9 + j] = a[i + j];
      f[k * 9 + 6] *= wm;
      u8[k * 36 + 32] = a[i + 8]; u8[k * 36 + 33] = a[i + 9] * 255; u8[k * 36 + 34] = a[i + 10] * 255; u8[k * 36 + 35] = a[i + 11] * 255;
      const y = a[i + 1], l = a[i + 3]; if (y - l < lo[c]) lo[c] = y - l; if (y + l > hi[c]) hi[c] = y + l;
    } }
    return { buf, n, start, lo, hi };
  };

  // --- half-res volume: r = openness, g = skylight
  const hx = NX / 2, hy = NY / 2, hz = NZ / 2, volD = new Uint8Array(hx * hy * hz * 2);
  let Lp = new Float32Array(hx * hz).fill(1), Ln = new Float32Array(hx * hz), tmp = new Float32Array(hx * hz);
  for (let y = hy - 1; y >= 0; y--) {
    for (let z = 0; z < hz; z++) for (let x = 0; x < hx; x++) { const i = x + hx * z; tmp[i] = (Lp[x > 0 ? i - 1 : i] + 2 * Lp[i] + Lp[x < hx - 1 ? i + 1 : i]) * 0.25; }
    for (let z = 0; z < hz; z++) for (let x = 0; x < hx; x++) {
      const i = x + hx * z, b = (tmp[z > 0 ? i - hx : i] + 2 * tmp[i] + tmp[z < hz - 1 ? i + hx : i]) * 0.25;
      const g0 = gi(x * 2, y * 2, z * 2);
      const d = (D[g0] + D[g0 + 1] + D[g0 + NX] + D[g0 + NX + 1] + D[g0 + NX * NY] + D[g0 + NX * NY + 1] + D[g0 + NX * NY + NX] + D[g0 + NX * NY + NX + 1]) * 0.125;
      const o = x + hx * (y + hy * z);
      const l = b * clamp(0.5 - d / 1.5, 0, 1);
      Ln[i] = l;
      volD[o * 2] = clamp(0.5 - d / 12, 0, 1) * 255; volD[o * 2 + 1] = min(1, b) * 255;
    }
    const t = Lp; Lp = Ln; Ln = t;
  }

  // --- ground map: r soft coral cover, g how deep the bottom is (0-60 m: the top of the rock or sand in that column;
  // for the surface's mirror, under the water, to find where its rays meet the reef), b open sea, a sand
  const gm = new Uint8Array(512 * 512 * 4);
  for (let j = 0; j < 512; j++) for (let i = 0; i < 512; i++) {
    const x = (i + 0.5) / 512 * 384 - 192, z = (j + 0.5) / 512 * 384 - 192, o = (i + 512 * j) * 4;
    let h = sandH(x, z);
    for (let y = NY - 2; y >= 0; y--) { const d0 = D[i + NX * (y + NY * j)]; if (d0 > 0) { const d1 = D[i + NX * (y + 1 + NY * j)]; h = max(h, OY + (y + d0 / max(d0 - d1, 1e-6)) * VS); break; } }
    gm[o] = covAt(x, z) * 255; gm[o + 1] = clamp(-h / 60, 0, 1) * 255; gm[o + 2] = oceanAt(x, z) * 255; gm[o + 3] = SAND[i + NX * j] * 255;
  }

  // --- fish. A school circles its centre: x, y, z, radius, count, size, direction, kind, speed
  // kinds: 0 silver, 1 yellow, 2 orange, 3 blue, 4 banded, 5 blue and yellow, 6 clownfish (7 sardines and 8
  // lanternfish are drawn by vsSard and vsDeep)
  const fish = [];
  rseed(14);
  const SCH = [
    [19, -9, -15, 17, 420, 0.24, 1, 1], [-9.5, -6, 11.5, 26, 460, 0.22, -1, 5], [33, -8, 19, 19, 300, 0.2, 1, 3], [-26, -9, -19.5, 15, 260, 0.2, -1, 4],
    [2, -10, 36, 12, 200, 0.2, 1, 2], [0, -7, 0, 40, 300, 0.3, 1, 0],
    [84, -9, 9, 9, 260, 0.26, 1, 5], [129.5, -6, -27, 13, 700, 0.24, -1, 0, 1.3], [-96, -12, 96, 12, 500, 0.22, 1, 5, 1.2],
    [126, -16, 40, 26, 380, 0.34, 1, 0], [20, -22, -130, 24, 420, 0.3, -1, 0], [-128, -20, -30, 28, 380, 0.32, 1, 5], [-60, -18, 124, 24, 340, 0.3, -1, 0],
    [150, -12, -70, 34, 70, 0.9, 1, 0, 0.8], [-20, -14, -150, 30, 60, 0.85, -1, 0, 0.8],
  ];
  // small clouds hovering over the coral
  for (let i = 0; i < 4000 && SCH.length < 120; i++) {
    const k = pickV(), x = T.wp[k], y = T.wp[k + 1], z = T.wp[k + 2];
    if (T.wn[k + 1] < 0.8 || y < -30 || y > -5.5 || sandAt(x, z) > 0.3 || rN(x, z) > 104 || nearPose(x, z, 3)) continue;
    const R = rr(1.6, 3.4);
    if (topAt(x + R, z) > y + 1.2 || topAt(x - R, z) > y + 1.2 || topAt(x, z + R * 0.6) > y + 1.2 || topAt(x, z - R * 0.6) > y + 1.2) continue;
    SCH.push([x, y + rr(1.6, 2.6), z, R, 30 + rnd() * 50 | 0, rr(0.12, 0.17), rnd() < 0.5 ? 1 : -1, 1 + (rnd() * 4 | 0), rr(0.1, 0.22)]);
  }
  SCH.push(...clowns);
  // the lyretail groupers' own (reef/species/11_lyretail.js), fixed: one alone by the cavern in the wall and three near
  // the bottom of the chimney, at the foot of the outer wall over the sand (29-31 m down); 0.65 m long, slow; on Low and
  // High the old orange-red fish (kind 2)
  SCH.push([-39, -29.5, -115, 2.5, 1, 0.65, 1, 2, 0.1], [83.5, -30.5, 105, 4, 3, 0.65, -1, 2, 0.1]);
  // the titan triggerfish's own (reef/species/12_titan.js), fixed: one alone west and one east, low over the sand at the
  // foot of the outer wall (about 30 m down); 0.6 m long, slow; on Low and High the old yellow fish (kind 1)
  SCH.push([-96.7, -30.5, 58.2, 3, 1, 0.6, 1, 1, 0.1], [98.5, -29.8, -41.6, 3, 1, 0.6, -1, 1, 0.1]);
  const nSch0 = SCH.length;
  schAdd(SCH, nSch0, SCHX, SCHB);
  const schR = [];
  schMigrate(SCH);
  SCH.forEach((s, j) => { const H = schHome(s, SCHB[j]), ss = ((s[7] || 0) + rr(0.2, 0.8)) / 6, n = Math.round(schCount(s, SCHB[j]) * FISH_F); schR.push([fish.length / 8, n]); for (let i = 0; i < n; i++) fish.push(H[0], H[1], H[2], H[3], rnd(), H[4], s[5], ss); });
  const mantas = [];
  for (const m of MANTAS) { const i = MANTA_C.indexOf(m); mantas.push(...m.slice(0, 6), mantaSz(i), m[7]); } // (its size: mantaSz, shaders.js)

  // --- drifting particles
  const snow = new Float32Array(9000 * 4);
  for (let i = 0; i < snow.length; i++) snow[i] = rnd();

  const sol = { data: [], ranges: [] }; let si = 0;
  for (let m = 0; m < 12; m++) { const a = solids[m] || []; sol.ranges.push([si, a.length / 12]); si += a.length / 12; for (let i = 0; i < a.length; i++) sol.data.push(a[i]); }
  const packC = (L) => {
    let n = 0; const start = new Uint32Array(nCells + 1);
    for (let c = 0; c < nCells; c++) { start[c] = n; n += L[c].length / 12; }
    start[nCells] = n;
    const data = new Float32Array(n * 12), lo = new Float32Array(nCells).fill(1e9), hi = new Float32Array(nCells).fill(-1e9);
    let k = 0;
    for (let c = 0; c < nCells; c++) { const a = L[c]; for (let i = 0; i < a.length; i += 12) { for (let j = 0; j < 12; j++) data[k++] = a[i + j]; lo[c] = min(lo[c], a[i + 1] - 3); hi[c] = max(hi[c], a[i + 1] + 3); } }
    return { data, n, start, lo, hi };
  };
  return { gy, glints: new Float32Array(glints), chunks: chunks.map(packC), props: props.map(packC), big: pack(big), bigF: pack(big, 2, 1.5), small: pack(small), solids: { data: new Float32Array(sol.data), ranges: sol.ranges }, bubbles: new Float32Array(bubbles), volD, gm, fish: new Float32Array(fish), sch: SCH, schR, nSch0, mantas: new Float32Array(mantas), anem: new Float32Array(anem), snow };
}

// ---------------------------------------------------------------- procedural meshes
function meshChunk(sd, sub = 2, det = sub > 2) {
  if (LV > 1 && sub > 1) sub--; // Low: a quarter of the triangles
  rseed(100 + sd);
  const pl = []; for (let i = 0; i < 4; i++) { const q = qRand(); pl.push([q[0], q[1], q[2], rr(0.8, 0.98)]); const l = hypot(q[0], q[1], q[2]) || 1; pl[i][0] /= l; pl[i][1] /= l; pl[i][2] /= l; }
  return icosphere(sub, (x, y, z) => {
    let r = 1 + (fbm(x * 1.6 + sd, y * 1.6, z * 1.6, 2) - 0.5) * 0.9 + (det ? (fbm(x * 4 + sd, y * 4, z * 4, 2) - 0.5) * 0.25 : 0);
    let px = x * r, py = y * r * 0.8, pz = z * r;
    for (const p of pl) { const d = px * p[0] + py * p[1] + pz * p[2] - p[3]; if (d > 0) { px -= p[0] * d; py -= p[1] * d; pz -= p[2] * d; } }
    return [px, py, pz];
  });
}
// rocks of the slope, each its own shape: slabs, stumps, blocks and lumps, broken by a few flat faces
function meshRock(v) {
  rseed(300 + v * 11);
  const ax = [[1.5, 0.45, 1.1], [0.75, 1.35, 0.8], [1.2, 0.8, 0.7], [1, 0.9, 1], [1.6, 0.6, 0.6], [0.9, 0.55, 1.4], [1.1, 1.1, 0.75], [0.8, 0.7, 0.8]][v], amp = rr(0.7, 1.3), f1 = rr(1.2, 2.2), sd = v * 7.3;
  const pl = []; for (let i = 3 + (rnd() * 4 | 0); i > 0; i--) { const q = qRand(), l = hypot(q[0], q[1], q[2]) || 1; pl.push([q[0] / l, q[1] / l, q[2] / l, rr(0.62, 0.95)]); }
  return icosphere(LV > 1 ? 2 : 3, (x, y, z) => {
    const rg = 1 - abs(fbm(x * 2.6 + sd, y * 2.6, z * 2.6, 2) * 2 - 1);
    const r = 1 + (fbm(x * f1 + sd, y * f1, z * f1, 3) - 0.5) * amp + rg * rg * 0.22 + (fbm(x * 5 + sd, y * 5, z * 5, 2) - 0.5) * 0.2;
    let px = x * r, py = y * r, pz = z * r;
    for (const p of pl) { const d = px * p[0] + py * p[1] + pz * p[2] - p[3]; if (d > 0) { px -= p[0] * d; py -= p[1] * d; pz -= p[2] * d; } }
    return [px * ax[0], py * ax[1], pz * ax[2]];
  });
}
function meshLathe(prof, seg, lump, ribs = 0) {
  const m = new Mesh(), rings = [];
  for (const [r, h, ao] of prof) { const ring = []; for (let s = 0; s < seg; s++) { const a = s / seg * TAU, rl = r * (1 + lump * (fbm(cos(a) * 1.5 + h * 2, h * 3, sin(a) * 1.5, 2) - 0.5) + 0.07 * cos(ribs * a + h * 1.5)); ring.push(m.v(cos(a) * rl, h, sin(a) * rl, ao)); } rings.push(ring); }
  for (let k = 0; k < rings.length - 1; k++) for (let s = 0; s < seg; s++) { const s2 = (s + 1) % seg; m.quad(rings[k][s], rings[k + 1][s], rings[k + 1][s2], rings[k][s2]); }
  return m;
}
// Branching corals, grown by a stochastic L-system: a branch is a few segments that wander, and it ends in a few
// shorter, thinner branches, `depth` times over. A kind is a set of rules, a variant another roll of the dice with the
// rules themselves bent a little. All of it comes from a fixed seed: the same colonies on every visit.
// kinds: 0 staghorn, 1 sea fan (grows in a plane), 2 finger coral, 3 soft coral tree
const CSPEC = [
  { n0: [2, 4], depth: 3, len: 0.45, lk: 0.8, r: 0.08, rk: 0.78, spread: 0.8, up: [-0.1, 0.5], wob: 0.3, kids: [2, 3], sides: 6 },
  { n0: [1, 1], depth: 4, len: 0.5, lk: 0.78, r: 0.055, rk: 0.74, spread: 0.85, up: [-0.1, 0.5], wob: 0.3, flat: 1, kids: [2, 3], sides: 5 },
  { n0: [5, 9], depth: 1, len: 0.5, lk: 0.7, r: 0.11, rk: 0.86, spread: 0.45, up: [0.4, 1], wob: 0.2, kids: [1, 2], sides: 7 },
  { n0: [1, 2], depth: 4, len: 0.62, lk: 0.7, r: 0.07, rk: 0.68, spread: 1.15, up: [0, 0.7], wob: 0.45, kids: [2, 4], sides: 5 },
];
function meshCoral(kind, variant = 0, lo = LV > 1) {
  rseed(200 + kind * 31 + variant * 7);
  const S = CSPEC[kind], m = new Mesh(), fan = S.flat;
  const len0 = S.len * rr(0.8, 1.25), spread = S.spread * rr(0.75, 1.3), lk = S.lk * rr(0.92, 1.08), wob = S.wob * rr(0.7, 1.4), lean = [rr(-0.3, 0.3), fan ? 0 : rr(-0.3, 0.3)];
  const nrm = (v) => { const l = hypot(...v) || 1; return v.map((c) => c / l); };
  const br = (p, d, r, len, depth) => {
    const pts = [p]; let q = p;
    for (let i = 0; i < 3; i++) { d = nrm([d[0] + rr(-wob, wob), d[1] + rr(-0.1, 0.3), d[2] + (fan ? rr(-0.05, 0.05) : rr(-wob, wob))]); q = [q[0] + d[0] * len / 3, q[1] + d[1] * len / 3, q[2] + d[2] * len / 3]; pts.push(q); }
    if (!depth) pts.push([q[0] + d[0] * r * 1.6, q[1] + d[1] * r * 1.6, q[2] + d[2] * r * 1.6]);
    if (lo === 2 && !depth) { /* (the coarsest: no twigs at the tips) */ } else if (lo) m.tube(depth ? [pts[0], pts[3]] : [pts[0], pts[3], pts[4]], (k) => (k > 1 ? r * 0.36 : r * (1 - 0.22 * k)) * 1.25, 3, true, (k) => clamp(1 - (depth + 1 - k) / (S.depth + 2), 0, 1));
    else m.tube(pts, (k) => k > 3 ? r * 0.36 : r * (1 - 0.22 * k / 3), S.sides, true, (k) => clamp(1 - (depth + 1 - k / 3) / (S.depth + 2), 0, 1));
    if (depth > 0) { const n = S.kids[0] + (rnd() * (S.kids[1] - S.kids[0] + 1) | 0); for (let i = 0; i < n; i++) br(q, nrm([d[0] + rr(-spread, spread), d[1] + rr(S.up[0], S.up[1]), d[2] + (fan ? rr(-0.08, 0.08) : rr(-spread, spread))]), r * S.rk, len * lk * rr(0.8, 1.15), depth - 1); }
  };
  const n0 = S.n0[0] + (rnd() * (S.n0[1] - S.n0[0] + 1) | 0);
  for (let i = 0; i < n0; i++) br([rr(-0.08, 0.08) * n0, 0, fan ? 0 : rr(-0.08, 0.08) * n0], nrm([lean[0] + rr(-0.5, 0.5), 1, fan ? 0 : lean[1] + rr(-0.5, 0.5)]), S.r, len0, S.depth);
  return m;
}
function meshTubes() {
  rseed(210);
  const m = new Mesh();
  for (let i = 0; i < 9; i++) {
    const a = rnd() * TAU, r0 = rr(0, 0.28), h = rr(0.45, 1.1), rad = rr(0.07, 0.12), lean = rr(0.05, 0.3), pts = [];
    for (let k = 0; k <= 4; k++) pts.push([cos(a) * (r0 + lean * k / 4 * h), h * k / 4, sin(a) * (r0 + lean * k / 4 * h)]);
    m.tube(pts, (k) => rad * (0.8 + 0.25 * k / 4), 12, false, (k) => 0.35 + 0.65 * k / 4);
    // rim + dark throat
    const e = pts[4], n = m.p.length / 3, c = m.v(e[0], e[1] - rad * 1.2, e[2], 0.05);
    for (let s2 = 0; s2 < 12; s2++) m.tri(n - 12 + s2, n - 12 + (s2 + 1) % 12, c);
  }
  return m;
}
// table corals: a short stalk under a plate, or under tiers of them. Variants: one plate, three tiers, a plate with a
// piece broken off, two tiers. The outline of each plate is its own lobed shape; aux = light (dark below, pale rim)
function meshTable(v) {
  rseed(230 + v * 13);
  const m = new Mesh(), seg = LV > 1 ? 10 : 20, tiers = [1, 3, 1, 2][v];
  for (let t = 0; t < tiers; t++) {
    const R = tiers > 1 ? rr(0.55, 1) * (1 - t * 0.18) : 1, y0 = t * rr(0.3, 0.42), ox = t ? rr(-0.35, 0.35) : 0, oz = t ? rr(-0.35, 0.35) : 0, tilt = rr(-0.16, 0.16), sd = rnd() * 9;
    const gap = v === 2 ? rnd() * TAU : -9, el = rr(0.75, 1), ea = rnd() * TAU;
    const prof = [[0, 0, 0.3], [0.13, 0, 0.35], [0.1, 0.22, 0.3], [0.45, 0.4, 0.35], [0.92, 0.5, 0.6], [1.03, 0.56, 1], [0.96, 0.6, 0.97], [0.6, 0.585, 0.8], [0.25, 0.57, 0.7], [0, 0.56, 0.62]], rings = [];
    for (const [r, h, ao] of prof) {
      const ring = [];
      for (let s = 0; s < seg; s++) {
        const a = s / seg * TAU; let lob = 1;
        if (r > 0.4) {
          const da = abs(atan2(sin(a - gap), cos(a - gap)));
          lob = (1 + 0.34 * (fbm(cos(a) * 1.3 + sd, sd, sin(a) * 1.3, 2) - 0.5) + 0.05 * cos(7 * a + sd)) * (1 - (1 - el) * abs(cos(a - ea))) * (1 - 0.5 * sstep(0.9, 0.3, da));
        }
        const x = cos(a) * r * R * lob, z = sin(a) * r * R * lob;
        ring.push(m.v(ox + x, y0 * (r > 0.2 ? 1 : 0.5) + h + x * tilt * (r > 0.2 ? 1 : 0), oz + z, ao));
      }
      rings.push(ring);
    }
    for (let k = 0; k < rings.length - 1; k++) for (let s = 0; s < seg; s++) { const s2 = (s + 1) % seg; m.quad(rings[k][s], rings[k + 1][s], rings[k + 1][s2], rings[k][s2]); }
  }
  return m;
}
// sunken ship (bow at +x): keel with stem and stern posts, curved ribs, hull planking with a breach,
// raised stern castle with transom, deck remnants, two masts with yards, bowsprit
function meshShip() {
  rseed(220);
  const m = new Mesh(), Lh = 17, B = 5.6, Dp = 7.6;
  const hb = (x) => B * pow(max(1 - pow(abs(x / Lh), x < 0 ? 3.6 : 2.6), 0), 0.5);
  const dp = (x) => Dp * (1 - 0.36 * pow(abs(x / Lh), 2.5));
  const sheer = (x) => 0.5 + (x > 0 ? 3.0 : 3.8) * pow(abs(x / Lh), 2.2);
  const pt = (x, ph, off = 0) => { const b = hb(x) + off, d = dp(x) + off, s = sheer(x); return [x, s - (d + s) * pow(max(cos(ph), 0), 0.66), b * Math.sign(ph) * pow(abs(sin(ph)), 0.8)]; };
  const out = (p) => { const l = hypot(p[1] + 0.5, p[2] * 1.3) || 1; return [0, (p[1] + 0.5) / l, p[2] * 1.3 / l]; };
  const up = () => [0, 1, 0];
  const keel = [];
  for (let i = 0; i <= 44; i++) { const x = mix(-Lh - 1.0, Lh + 2.4, i / 44), e = max(abs(x) / Lh - 0.78, 0) * 4.2; keel.push([x, -dp(clamp(x, -Lh, Lh)) - 0.3 + e * e * e * 4.2, 0]); }
  m.sweep(keel, 0.55, 0.95, up);
  for (let x = -Lh + 0.7; x < Lh - 0.3; x += 0.8) {
    const a0 = rnd() < 0.1 ? rr(-0.9, -0.2) : -PI / 2, a1 = rnd() < 0.1 ? rr(0.2, 0.9) : PI / 2, pts = [];
    for (let i = 0; i <= 16; i++) pts.push(pt(x, mix(a0, a1, i / 16)));
    m.sweep(pts, 0.24, 0.3, out);
  }
  const holeX = rr(-6, 2), holeS = rnd() < 0.5 ? 1 : -1;
  const BR = [[holeX, holeS * 0.8, 3.2, 0.42], [7, -holeS * 0.95, 2.4, 0.34], [12, holeS * 0.5, 1.7, 0.28], [-11, -holeS * 0.55, 2.1, 0.3]];
  const holed = (x, ph) => { for (const h of BR) { const a = (x - h[0]) / h[2], b = (ph - h[1]) / h[3]; if (a * a + b * b < 1 + 0.45 * sin(x * 3.1 + ph * 9)) return true; } return false; };
  const NS = 14, xs = []; for (let x = -Lh + 0.35; x <= Lh - 0.3; x += 0.85) xs.push(x);
  for (let j = 0; j < NS; j++) {
    const p0 = mix(-1.5, 1.5, j / NS), p1 = mix(-1.5, 1.5, (j + 1) / NS), sg = p0 + p1 < 0 ? -1 : 1, lo = sg < 0 ? p1 : p0, hi = sg < 0 ? p0 : p1;
    let pv = null;
    for (const x of xs) {
      const cu = [m.v(...pt(x, lo, 0.27)), m.v(...pt(x, hi, 0.14)), m.v(...pt(x, lo, 0.1)), m.v(...pt(x, hi, 0.1))];
      if (pv && !holed(x - 0.42, (p0 + p1) / 2)) {
        if (sg > 0) { m.quad(pv[0], pv[1], cu[1], cu[0]); m.quad(pv[2], cu[2], cu[3], pv[3]); }
        else { m.quad(pv[0], cu[0], cu[1], pv[1]); m.quad(pv[2], pv[3], cu[3], cu[2]); }
      }
      pv = cu;
    }
  }
  for (const sgn of [-1, 1]) {
    let pts = []; for (let x = -Lh + 0.6; x <= Lh - 0.6; x += 1) pts.push(pt(x, sgn * PI / 2, 0.2)); m.sweep(pts, 0.3, 0.28, up);
    // stern castle bulwarks
    for (let j = 0; j < 3; j++) { pts = []; for (let x = -Lh + 0.4; x <= -Lh + 8.5 - j; x += 0.9) pts.push([x, sheer(x) + 0.55 + j * 0.86, sgn * (max(hb(x), 2.6) + 0.15)]); m.sweep(pts, 0.82, 0.09, () => [0, 0, sgn]); }
  }
  // transom
  for (let y = -3; y < sheer(-Lh) + 3; y += 0.86) { const w = max(1.2, 2.9 * sstep(-4.5, 1.5, y)); if (rnd() < 0.9) m.sweep([[-Lh + 0.35, y, -w], [-Lh + 0.35, y, w]], 0.82, 0.1, () => [1, 0, 0]); }
  for (let x = -Lh + 2; x < Lh - 2; x += rr(1.8, 3.2)) m.sweep([[x, sheer(x) - 0.25, -hb(x)], [x, sheer(x) - 0.2, 0], [x, sheer(x) - 0.25, hb(x)]], 0.26, 0.26, up);
  for (let z = -3.9; z <= 3.9; z += 0.62) { let x = -Lh + rr(1, 5); while (x < Lh - 4) { const x1 = min(x + rr(3, 9), Lh - 3.5); if (rnd() < 0.6) { const pts = []; for (let xx = x; xx <= x1; xx += 1) if (hb(xx) > abs(z) + 0.3) pts.push([xx, sheer(xx) - 0.05, z]); if (pts.length > 1) m.sweep(pts, 0.56, 0.07, up); } x = x1 + rr(0.5, 3); } }
  // foremast with yard, broken main mast, bowsprit
  m.sweep([[7, -Dp + 0.6, 0], [7.1, 1, 0], [7.4, 8, 0.3], [7.8, 15, 0.8]], (k) => 0.62 - k * 0.1, (k) => 0.62 - k * 0.1, () => [1, 0, 0]);
  m.sweep([[7.5, 9.5, -5.2], [7.5, 9.6, 0.3], [7.5, 9.2, 5.6]], 0.26, 0.26, up);
  m.sweep([[7.7, 13.2, -3.2], [7.7, 13.3, 3.6]], 0.2, 0.2, up);
  m.sweep([[-3, -Dp + 0.6, 0], [-3.2, 1, 0.2], [-3.9, 6, 1.0], [-5.2, 9.5, 2.6]], (k) => 0.74 - k * 0.1, (k) => 0.74 - k * 0.1, () => [1, 0, 0]);
  m.sweep([[Lh + 1.4, 2.6, 0], [Lh + 8, 5.2, 0.2]], 0.34, 0.34, up);
  return m;
}
// manta ray: span along x (half span = 1), nose +z; aux = span coordinate for the flap animation. Its shape is MNK
// (the studio's Fish editor edits it): wing rows [|x| along the span, leading edge z, trailing edge z, half
// thickness], a Catmull-Rom through them (their x increasing); the tail from z0 back len, its radius at the root; the
// cephalic fins (the "horns" either side of the mouth) through their points [x, y, z] (the right one; the left
// mirrored), radius r at the root
const MNK = {
  wing: [[0, 0.4701, -0.48, 0.204], [0.025, 0.4768, -0.4643, 0.1998], [0.05, 0.4941, -0.4527, 0.1921], [0.08, 0.5174, -0.4402, 0.1789], [0.105, 0.5386, -0.4306, 0.1655],
    [0.13, 0.5428, -0.4214, 0.1508], [0.155, 0.5148, -0.4125, 0.1357], [0.18, 0.4726, -0.4039, 0.1211], [0.21, 0.4354, -0.394, 0.1048], [0.25, 0.4063, -0.3811, 0.0866],
    [0.3, 0.3741, -0.3657, 0.0697], [0.37, 0.3261, -0.3451, 0.0549], [0.45, 0.2667, -0.3231, 0.045], [0.55, 0.1858, -0.2981, 0.036], [0.65, 0.097, -0.2767, 0.0279],
    [0.75, -0.0008, -0.2607, 0.0202], [0.84, -0.0983, -0.2525, 0.0137], [0.91, -0.1815, -0.2517, 0.009], [0.96, -0.2456, -0.2549, 0.006], [1, -0.256, -0.26, 0.004]],
  tail: { z0: -0.451, len: 0.528, r: 0.01 }, // (set in the fish editor: shorter and finer)
  ceph: { pts: [[0.12, -0.02, 0.48], [0.135, -0.05, 0.6], [0.115, -0.09, 0.69], [0.085, -0.125, 0.74]], r: 0.045 },
  mouth: MNK_MOUTH, // (in shaders.js: fsManta reads it as MNM)
};
function meshManta(S = MNK) {
  const m = new Mesh(), NU = 72, M = 22, rings = [], W = S.wing.slice().sort((a, b) => a[0] - b[0]);
  for (let j = 0; j <= NU; j++) {
    const u = j / NU * 2 - 1, q = profAt(W, abs(u)), zt = q[2], zl = max(q[1], zt + 0.004), th = max(q[3], 0.002), ring = [];
    const Mo = S.mouth, mc = Mo && Mo.d > 0 ? sstep(Mo.w, Mo.w * 0.75, abs(u)) * Mo.d : 0; // (the mouth cut in: across the front, at its height)
    for (let k = 0; k < M; k++) { const a = k / M * TAU, y = th * sin(a) * (0.62 + 0.38 * cos(a)); ring.push(m.v(u, y, mix(zt, zl, 0.5 + 0.5 * cos(a)) - (mc ? mc * max(0, cos(a)) ** 2 * exp(-(((y - Mo.y) / max(th * 0.18, 0.004)) ** 2)) : 0), u)); }
    rings.push(ring);
  }
  for (let j = 0; j < NU; j++) for (let k = 0; k < M; k++) { const k2 = (k + 1) % M; m.quad(rings[j][k], rings[j + 1][k], rings[j + 1][k2], rings[j][k2]); }
  const T = S.tail, tail = []; for (let i = 0; i <= 8; i++) tail.push([0, 0, T.z0 - i * T.len / 9]);
  const n0 = m.p.length / 3;
  m.tube(tail, (k) => T.r * (1 - k / 9), 4, true);
  for (let k = n0; k < m.aux.length; k++) m.aux[k] = 0;
  for (const sx of [-1, 1]) { // cephalic fins
    const n1 = m.p.length / 3, C = S.ceph, n = C.pts.length;
    m.tube(C.pts.map((p) => [sx * p[0], p[1], p[2]]), (k) => C.r * (1 - k / (n + 0.4)), 6, true);
    for (let k = n1; k < m.aux.length; k++) m.aux[k] = sx * 0.1;
  }
  return m;
}
// Catmull-Rom through the rows of a profile table [s, a, b, c...] (s increasing), at s
function profAt(P, s) {
  let i = 0; while (i < P.length - 2 && P[i + 1][0] < s) i++;
  const p0 = P[max(i - 1, 0)], p1 = P[i], p2 = P[i + 1], p3 = P[min(i + 2, P.length - 1)], u = clamp((s - p1[0]) / (p2[0] - p1[0]), 0, 1);
  return p1.map((_, k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u * u + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * u * u * u));
}
// a body of revolution along x from a profile of [x, half height, half width, height of the axis]; closed at both ends.
// sq squares the section off (below 1), fb flattens the belly (the lower half that much less deep)
function loft(m, P, NU, M, aux = 1, sq = 1, fb = 0) {
  const x0 = P[0][0], x1 = P[P.length - 1][0], rings = [];
  for (let j = 0; j <= NU; j++) {
    const x = x0 + (x1 - x0) * (0.5 - 0.5 * cos(j / NU * PI)), q = profAt(P, x), r = []; // rings bunch up at the ends
    for (let k = 0; k < M; k++) { const a = k / M * TAU, s = sin(a), c = cos(a); r.push(m.v(x, q[3] + q[1] * Math.sign(s) * pow(abs(s), sq) * (s < 0 ? 1 - fb : 1), q[2] * Math.sign(c) * pow(abs(c), sq), aux)); }
    rings.push(r);
  }
  for (let j = 0; j < NU; j++) for (let k = 0; k < M; k++) { const k2 = (k + 1) % M; m.quad(rings[j][k], rings[j + 1][k], rings[j + 1][k2], rings[j][k2]); }
  const a = P[0], b = P[P.length - 1], ca = m.v(a[0] - 0.002, a[3], 0, aux), cb = m.v(b[0] + 0.002, b[3], 0, aux);
  for (let k = 0; k < M; k++) { const k2 = (k + 1) % M; m.tri(ca, rings[0][k], rings[0][k2]); m.tri(cb, rings[NU][k2], rings[NU][k]); }
}
// a thin fin: fn(u, v) gives a point of its middle surface and the half thickness there as a vector; two faces,
// each wound to face the way its thickness points
function fin(m, NU, NV, fn, aux) {
  const [p0, t0] = fn(0.5, 0.5), [pu] = fn(0.5 + 0.5 / NU, 0.5), [pv] = fn(0.5, 0.5 + 0.5 / NV);
  const du = pu.map((v, i) => v - p0[i]), dv = pv.map((v, i) => v - p0[i]);
  const flip = (du[1] * dv[2] - du[2] * dv[1]) * t0[0] + (du[2] * dv[0] - du[0] * dv[2]) * t0[1] + (du[0] * dv[1] - du[1] * dv[0]) * t0[2] < 0;
  for (const sd of [1, -1]) {
    const g = [];
    for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) { const [p, t] = fn(i / NU, j / NV); g.push(m.v(p[0] + t[0] * sd, p[1] + t[1] * sd, p[2] + t[2] * sd, aux)); }
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
      const a = g[i * (NV + 1) + j], b = g[(i + 1) * (NV + 1) + j], c = g[(i + 1) * (NV + 1) + j + 1], d = g[i * (NV + 1) + j + 1];
      if ((sd > 0) !== flip) m.quad(a, b, c, d); else m.quad(a, d, c, b);
    }
  }
}
// a fin swept along a straight axis from `root` along `dir` (length len), its section an ellipse: chord(l) along `ch`,
// thickness(l) across it, the leading edge towards +ch
function blade(m, root, dir, ch, len, chord, thick, aux, NK = 14, M = 10) {
  const dl = hypot(...dir), D = dir.map((v) => v / dl), k0 = ch[0] * D[0] + ch[1] * D[1] + ch[2] * D[2];
  let C = ch.map((v, i) => v - D[i] * k0); const cl = hypot(...C); C = C.map((v) => v / cl);
  const N = [D[1] * C[2] - D[2] * C[1], D[2] * C[0] - D[0] * C[2], D[0] * C[1] - D[1] * C[0]];
  const pts = [];
  for (let k = 0; k <= NK; k++) {
    const l = k / NK, c = chord(l), t = thick(l), r = [];
    for (let s = 0; s < M; s++) {
      const a = s / M * TAU, u = cos(a) * c * (cos(a) > 0 ? 0.42 : 0.58), w = sin(a) * t; // blunt leading edge, long trailing one
      r.push(m.v(root[0] + D[0] * l * len + C[0] * u + N[0] * w, root[1] + D[1] * l * len + C[1] * u + N[1] * w, root[2] + D[2] * l * len + C[2] * u + N[2] * w, aux));
    }
    pts.push(r);
  }
  for (let k = 0; k < NK; k++) for (let s = 0; s < M; s++) { const s2 = (s + 1) % M; m.quad(pts[k][s], pts[k][s2], pts[k + 1][s2], pts[k + 1][s]); }
  const e = m.v(root[0] + D[0] * len * 1.01, root[1] + D[1] * len * 1.01, root[2] + D[2] * len * 1.01, aux);
  for (let s = 0; s < M; s++) m.tri(pts[NK][s], pts[NK][(s + 1) % M], e);
}
// Humpback whale, 1 long: head +x, back +y (humpback.js). aux (normal.w) marks the parts for the shaders: 1 body,
// .75 dorsal fin, .4-.6 flippers (how much of the flap a vertex follows), .25 flukes, 0 the head's tubercles
function meshWhale() { return buildHumpback(Mesh, LV > 1); }
// MRK: the blue marlin's shape as numbers (head +x, back +y, 1 long), the studio's creature editor edits them and
// meshMarlin reads them. body: [x, half depth, half width, axis height]; jawUp / jawLo: the jaws' stations [x, plane,
// height above it, depth below it, half width] (the upper jaw runs on into the bill); the fins standing on the outline
// (dorsal, dorsal2, anal, anal2): H their height [x, h] along their root (the first and last x: where the root starts
// and ends), t their half thickness at the root; pec: root R and tip T [x, y, z], chord at the root; pel: from x0 back to
// x1, its tip y1 down, z0 to z1 out; keel: on the tail stock, x0 to x1; tailUp / tailLo: each lobe's outer and inner
// edges [x, y]; eye: MRK_EYE (shaders.js, the shader's MRE)
const MRK = {
  eye: MRK_EYE,
  body: [[-0.372, 0.011, 0.0054, -0.001], [-0.345, 0.0173, 0.0117, -0.001], [-0.309, 0.019, 0.016, -0.001], [-0.273, 0.0236, 0.02, -0.0036],
    [-0.236, 0.0309, 0.024, -0.0055], [-0.2, 0.0418, 0.031, -0.0055], [-0.164, 0.0545, 0.036, -0.0055], [-0.127, 0.0627, 0.042, -0.0082],
    [-0.091, 0.0673, 0.047, -0.0091], [-0.055, 0.069, 0.051, -0.0073], [-0.018, 0.0709, 0.054, -0.0036], [0.018, 0.0745, 0.0565, 0],
    [0.055, 0.08, 0.057, 0.0009], [0.09, 0.0818, 0.0585, 0.0009], [0.127, 0.079, 0.0585, 0.0018], [0.164, 0.0773, 0.055, 0.0009],
    [0.2, 0.0664, 0.052, 0.0036], [0.236, 0.0518, 0.046, 0.0018], [0.273, 0.0336, 0.036, -0.0036],
    [0.285, 0.027, 0.029, -0.006]],
  jawUp: [[0.255, -0.014, 0.042, 0, 0.034], [0.285, -0.0118, 0.0335, 0, 0.0298], [0.3, -0.0095, 0.0235, 0, 0.025], [0.32, -0.0082, 0.0195, 0, 0.018],
    [0.335, -0.0066, 0.016, 0, 0.0125], [0.345, -0.005, 0.0145, 0.0004, 0.0105], [0.36, 0.001, 0.0085, 0.003, 0.0065], [0.375, 0.0045, 0.005, 0.005, 0.005],
    [0.39, 0.005, 0.0044, 0.0044, 0.0044], [0.43, 0.0054, 0.003, 0.003, 0.003], [0.47, 0.0054, 0.0019, 0.0019, 0.0019], [0.5, 0.0054, 0.0004, 0.0004, 0.0004]],
  jawLo: [[0.255, -0.014, 0, 0.024, 0.034], [0.285, -0.0118, 0, 0.0218, 0.0298], [0.3, -0.0095, 0, 0.016, 0.025], [0.32, -0.0082, 0, 0.011, 0.017],
    [0.333, -0.0068, 0, 0.0068, 0.011], [0.34, -0.0072, 0, 0.0042, 0.007], [0.346, -0.0078, 0, 0.0012, 0.0025], [0.348, -0.008, 0, 0.0003, 0.0008]],
  dorsal: { t: 0.0055, nu: 48, nv: 12, H: [[-0.19, 0.001], [-0.1, 0.006], [-0.07, 0.011], [0.04, 0.013], [0.064, 0.015], [0.082, 0.0195], [0.1, 0.029], [0.109, 0.037],
    [0.118, 0.06], [0.127, 0.079], [0.136, 0.093], [0.145, 0.09], [0.155, 0.079], [0.164, 0.065], [0.173, 0.047], [0.182, 0.019], [0.19, 0]] },
  dorsal2: { t: 0.003, nu: 8, nv: 4, H: [[-0.302, 0], [-0.29, 0.012], [-0.279, 0.022], [-0.268, 0.02], [-0.258, 0.012], [-0.25, 0]] },
  anal: { t: 0.0045, nu: 20, nv: 8, H: [[-0.175, 0], [-0.17, 0.035], [-0.164, 0.08], [-0.155, 0.075], [-0.145, 0.069], [-0.136, 0.061], [-0.127, 0.051],
    [-0.118, 0.042], [-0.109, 0.034], [-0.1, 0.025], [-0.091, 0.0145], [-0.082, 0]] },
  anal2: { t: 0.003, nu: 8, nv: 4, H: [[-0.266, 0], [-0.255, 0.015], [-0.245, 0.022], [-0.236, 0.018], [-0.227, 0.0137], [-0.218, 0.0073], [-0.207, 0]] },
  pec: { R: [0.153, -0.014, 0.054], T: [0.055, -0.064, 0.115], chord: 0.034 },
  pel: { x0: 0.165, x1: 0.06, y1: -0.128, z0: 0.008, z1: 0.02 },
  keel: { x0: -0.372, x1: -0.298 },
  tailUp: { outer: [[-0.499, 0.145], [-0.491, 0.144], [-0.476, 0.14], [-0.462, 0.133], [-0.447, 0.124], [-0.433, 0.113], [-0.418, 0.1], [-0.404, 0.085],
    [-0.389, 0.069], [-0.375, 0.051], [-0.36, 0.035], [-0.345, 0.016]], inner: [[-0.499, 0.145], [-0.491, 0.137], [-0.476, 0.124], [-0.462, 0.107], [-0.447, 0.089], [-0.433, 0.069], [-0.418, 0.045], [-0.411, 0.033],
    [-0.405, 0.002], [-0.345, 0]] },
  tailLo: { outer: [[-0.506, -0.176], [-0.491, -0.173], [-0.476, -0.165], [-0.462, -0.156], [-0.447, -0.145], [-0.433, -0.133], [-0.418, -0.12],
    [-0.404, -0.104], [-0.389, -0.085], [-0.375, -0.067], [-0.36, -0.049], [-0.345, -0.029]], inner: [[-0.506, -0.174], [-0.491, -0.158], [-0.476, -0.144], [-0.462, -0.124], [-0.447, -0.102], [-0.433, -0.078], [-0.418, -0.053],
    [-0.411, -0.04], [-0.405, -0.002], [-0.345, 0]] },
};
function meshMarlin(MK = MRK) {
  // Blue marlin, 1 long from the bill's tip (x .5) to the tips of the tail (x -.5): head +x, back +y. Measured off side,
  // top, bottom and front views of the animal: the body deepest just behind the head (x .09) and slightly flattened
  // sideways, tapering long and straight to a slender tail stock with a keel on either side; the head ending in the
  // upper jaw drawn out into the bill, the short lower jaw beneath. Every fin a closed foil with its root buried in the
  // body: the first dorsal tall and swept back with a hollow back edge, running on low along most of the back; small
  // second dorsal and anal fins near the tail; a sickle-shaped first anal fin; the long, narrow, pointed pectorals;
  // the slender pelvic rods; the tall, thin crescent of the tail. Parts: 1 body (and bill, jaw, keels), .75 dorsal and
  // anal fins, .5 pectoral and pelvic fins, .25 the tail.
  const m = new Mesh();
  // x, half depth, half width, axis height
  const P = MK.body.slice().sort((a, b) => a[0] - b[0]), X0 = P[0][0], X1 = P[P.length - 1][0];
  // (the head ends where the jaws begin; they grow out of it)
  const at = (x) => profAt(P, clamp(x, X0, X1)), top = (x) => { const q = at(x); return q[3] + q[1]; }, bot = (x) => { const q = at(x); return q[3] - q[1]; };
  loft(m, P, 110, 26);
  // The jaws, each a half cone: the upper domed above and flat beneath, the lower flat above and domed beneath, the two
  // flat faces on the one plane, from y -.0118 at x .285 (where the head ends and they take over, just as wide and as
  // deep as it there; behind that they lie inside it). The mouth's corner under the eye; the lower jaw a long slim
  // wedge, its underside rising straight to its tip at x .348; shut from the corner forward, then in its last quarter
  // (from x .328) dropping a little away from the upper, open by 0.003 at its tip. The upper jaw flat beneath as far as
  // that, then rounding out underneath into the bill, round to its point. Stations: x, the plane (or for the bill its
  // axis), height above it, depth below it, half width
  halfCone(m, MK.jawUp, 1);
  halfCone(m, MK.jawLo, 1);
  const th = (u) => pow(sin(PI * u), 0.75); // thickness across a chord: none at either edge
  // a fin standing on the body's outline: from x0 back to x1 (u across, 1 the leading edge), its height above (sy 1) or
  // below (sy -1) the outline at each x from the table H, its half thickness t at the root
  const crest = (x0, x1, H, sy, t, NU, NV, aux) => foil(m, NU, NV, (u, v) => {
    const x = mix(x1, x0, u), h = pl(H, x), y = sy > 0 ? top(x) - 0.004 + v * h : bot(x) + 0.004 - v * h;
    return [[x, y, 0], [0, 0, t * pow(1 - v, 0.7) * th(u) + 0.0003]];
  }, aux);
  // (a fin from its table H: its root from the first x to the last)
  const fin = (F, sy) => { const H = F.H.slice().sort((a, b) => a[0] - b[0]); crest(H[H.length - 1][0], H[0][0], H, sy, F.t, F.nu, F.nv, 0.75); };
  // first dorsal: rising from x .19 to the apex (x .136, 0.093 above the back), its back edge falling steeply and
  // hollow to x .105, then low along the back, ever lower, to x -.19 (heights measured column by column off the side view)
  fin(MK.dorsal, 1);
  fin(MK.dorsal2, 1); // second dorsal
  // first anal fin: a triangle pointing down and back, from x -.082 down to its point (x -.164, 0.08 below the belly),
  // the back edge falling almost straight to x -.174
  fin(MK.anal, -1);
  fin(MK.anal2, -1); // second anal
  for (const sd of [1, -1]) {
    // pectorals: long, narrow and pointed, curving back like a sickle; root x .13-.17 a little below the middle of the flank, just behind
    // the gill cover's edge (not under it), the tip out
    // 0.115 to the side and down at x .07
    const R = [MK.pec.R[0], MK.pec.R[1], sd * MK.pec.R[2]], T = [MK.pec.T[0], MK.pec.T[1], sd * MK.pec.T[2]];
    foil(m, 8, 16, (u, v) => {
      const c = MK.pec.chord * pow(1 - v, 0.85) + 0.002, bx = -0.012 * sin(PI * v) * v;
      const cx = mix(R[0], T[0], v) + bx, cy = mix(R[1], T[1], pow(v, 0.9)), cz = mix(R[2], T[2], v);
      const sy = T[1] - R[1], sz = T[2] - R[2], nl = hypot(sy, sz);
      const t = (0.005 * pow(1 - v, 0.7) * th(u)) + 0.0003;
      return [[cx - c * 0.62 + c * u, cy, cz], [0, -sz / nl * t, sy / nl * t]];
    }, 0.5);
    // pelvic fins: two slender rods under the pectorals, from x .165 back to x .06
    foil(m, 4, 10, (u, v) => {
      const c = 0.012 * pow(1 - v, 0.6) + 0.001, x = mix(MK.pel.x0, MK.pel.x1, v), y = mix(bot(MK.pel.x0) + 0.006, MK.pel.y1, pow(v, 0.85)), z = sd * mix(MK.pel.z0, MK.pel.z1, v);
      return [[x - c * 0.5 + c * u, y, z], [0, 0, (0.003 * pow(1 - v, 0.6) * th(u) + 0.0003) * sd]];
    }, 0.5);
    // the keels on the tail stock, x -.30 to -.37
    foil(m, 8, 4, (u, v) => {
      const x = mix(MK.keel.x0, MK.keel.x1, u), w = at(x)[2], e = sstep(0, 0.25, u) * sstep(1, 0.6, u);
      return [[x, at(x)[3], sd * (w - 0.002 + v * 0.008 * e)], [0, 0.0025 * (1 - v) * th(u) + 0.0002, 0]];
    }, 1);
  }
  // the tail: a tall, thin crescent; a fan from the tail stock to the fork at x -.405, then two slender lobes to tips at
  // x -.5 (0.145 up, 0.176 down). Each lobe a foil reaching back column by column between its inner and outer edges, as
  // measured off the side view
  const srt = (L) => L.slice().sort((a, b) => a[0] - b[0]);
  for (const L of [MK.tailUp, MK.tailLo]) { const O = srt(L.outer), I = srt(L.inner), xt = O[0][0]; foil(m, 8, 24, (u, v) => {
    const x = mix(-0.35, xt, v);
    return [[x, mix(pl(I, x), pl(O, x), u), 0], [0, 0, 0.006 * pow(1 - v, 0.6) * th(u) + 0.0003]];
  }, 0.25); }
  return m;
}
// A jaw or bill: a ring at each station [x, y0, up, down, w], its upper half an ellipse (w wide, up high above y0) and
// its lower half one down deep below it; up or down 0 makes that side flat. Each quad wound to face outwards; open at
// the root (inside the head), closed at the tip
function halfCone(m, S, aux) {
  const K = 24, R = [];
  for (const [x, y0, u, d, w] of S) {
    const r = [];
    for (let k = 0; k < K; k++) { const a = (k / K) * 2 * PI, s = sin(a); r.push(m.v(x, y0 + s * (s > 0 ? u : d), w * cos(a), aux)); }
    R.push(r);
  }
  const P = (i) => [m.p[i * 3], m.p[i * 3 + 1], m.p[i * 3 + 2]];
  for (let j = 0; j + 1 < R.length; j++) {
    const [x, y0] = S[j];
    for (let k = 0; k < K; k++) {
      const a = R[j][k], b = R[j + 1][k], c = R[j + 1][(k + 1) % K], e = R[j][(k + 1) % K];
      const A = P(a), B = P(b), C = P(c), E = P(e);
      const n = [(B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]), (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]), (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])];
      const o = [0, (A[1] + E[1]) * 0.5 - y0, (A[2] + E[2]) * 0.5];
      if (n[1] * o[1] + n[2] * o[2] >= 0) m.quad(a, b, c, e); else m.quad(a, e, c, b);
    }
  }
  const t = R[R.length - 1], [xt, yt] = S[S.length - 1], tip = m.v(xt + 0.002, yt, 0, aux);
  for (let k = 0; k < K; k++) m.tri(t[k], tip, t[(k + 1) % K]);
}
// A closed fin: fn(u, v) gives a point of its middle surface and the half thickness there as a vector, which should be
// zero along the edges (v = 0, v = 1) and the tip (u = 1); the two faces share the edge vertices, so the fin is
// watertight (no gap along its edges, however thin they are). u = 0 is the root, buried in the body.
// (aux a number, or a function of (u, v): the first dorsal's root carries how near the back it is, for the shading)
function foil(m, NU, NV, fn, aux) {
  const [p0, t0] = fn(0.5, 0.5), [pu] = fn(0.5 + 0.5 / NU, 0.5), [pv] = fn(0.5, 0.5 + 0.5 / NV);
  const du = pu.map((v, i) => v - p0[i]), dv = pv.map((v, i) => v - p0[i]);
  const flip = (du[1] * dv[2] - du[2] * dv[1]) * t0[0] + (du[2] * dv[0] - du[0] * dv[2]) * t0[1] + (du[0] * dv[1] - du[1] * dv[0]) * t0[2] < 0;
  const top = [], bot = [];
  for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
    const [p, t] = fn(i / NU, j / NV), edge = j === 0 || j === NV || i === NU, ax = typeof aux === 'function' ? aux(i / NU, j / NV) : aux;
    const a = m.v(p[0] + t[0], p[1] + t[1], p[2] + t[2], ax);
    top.push(a); bot.push(edge ? a : m.v(p[0] - t[0], p[1] - t[1], p[2] - t[2], ax));
  }
  for (const [g, sd] of [[top, 1], [bot, -1]]) for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
    const a = g[i * (NV + 1) + j], b = g[(i + 1) * (NV + 1) + j], c = g[(i + 1) * (NV + 1) + j + 1], d = g[i * (NV + 1) + j + 1];
    if ((sd > 0) !== flip) m.quad(a, b, c, d); else m.quad(a, d, c, b);
  }
}
// piecewise linear through [[x, y], ...] (x increasing)
const pl = (T, x) => { let i = 0; while (i < T.length - 2 && T[i + 1][0] < x) i++; const [a, b] = [T[i], T[i + 1]], f = clamp((x - a[0]) / (b[0] - a[0]), 0, 1); return a[1] + (b[1] - a[1]) * f; };
// Blacktip reef shark, 1 long: head +x, back +y, measured off side, top, front and bottom views of the animal (p below
// is the fraction of the length back from the snout, x = 0.5 - p). A broad, flat, rounded head; the body deepest near
// the first dorsal; a tall, narrow tail stock running straight on into the tail. Every fin is a closed foil whose root
// is buried in the body. Parts as for the whale: 1 body, .75 dorsal fins and the anal fin, .5 pectoral and pelvic
// fins, .25 the tail. (The mouth, eye and gill slits are painted on, in fsBig.)
// SHK: the blacktip's (and the grey reef shark's) shape as numbers, the studio's creature editor edits them
// (body: [p, half depth, half width, centre height (optional)]; the fins: where their roots and tips are, as fractions
// of the length back from the snout (p), heights and drops as fractions of the length; see meshShark for each)
const SHK = {
  eye: SHK_EYE, // (in shaders.js: the shader reads it as SHE)
  body: null, // (below: S)
  dorsal: { lead0: 0.355, lead: 0.09, leadPow: 0.9, trail0: 0.475, trail: 0.03, trailPow: 0.6, cap: 0.74, height: 0.108, thick: 0.012 },
  dorsal2: { lead0: 0.66, lead: 0.03, trail0: 0.71, trail: 0.01, height: 0.027, thick: 0.005 },
  anal: { lead0: 0.66, lead: 0.03, trail0: 0.71, trail: 0.01, height: 0.027, thick: 0.005 },
  pec: { lead0: 0.255, lead: 0.145, leadPow: 1.6, trail0: 0.36, trail: 0.04, bow: 0.02, cap: 0.76, y0: -0.035, drop: 0.1, z0: 0.045, out: 0.135, thick: 0.014 },
  pel: { lead0: 0.53, lead: 0.04, trail0: 0.59, y0: -0.04, drop: 0.02, z0: 0.015, out: 0.04, thick: 0.006 },
  tailUp: null, tailLo: null, tailThick: 0.016, // (below: UP, LO)
  lowLobe: { y0: -0.006, drop: 0.064, front0: 0.79, front: 0.05, back0: 0.875, back: 0.035, thick: 0.012 },
  throat: 0.405,
  mouth: SHK_MOUTH, // (in shaders.js: the shader reads it as SHM)
};
function meshShark(SK = SHK) {
  const m = new Mesh();
  // p: half depth, half width
  // (the snout a rounded cap: over its first 5% the width grows nearly as the square root of the distance from the
  // tip, the depth a little faster still, so it is round seen from the side too; then the head's outline rises
  // evenly, without the kinks it had, and with no point at the tip)
  const S = [[0.00112, 0.00591, 0.00889], [0.00313, 0.00866, 0.01407], [0.00612, 0.01115, 0.01905], [0.01013, 0.01346, 0.02388], [0.01513, 0.01565, 0.02861], [0.02113, 0.01774, 0.03325], [0.02813, 0.01975, 0.03782], [0.03613, 0.02169, 0.04233], [0.04325, 0.0232, 0.0459], [0.05, 0.0245, 0.049], [0.075, 0.0315, 0.0575], [0.1, 0.0378, 0.0645],
    [0.125, 0.0438, 0.07], [0.15, 0.05, 0.074], [0.2, 0.058, 0.08], [0.25, 0.064, 0.076], [0.3, 0.068, 0.074], [0.35, 0.07, 0.071], [0.4, 0.071, 0.0675],
    [0.45, 0.07, 0.0605], [0.5, 0.06, 0.0545], [0.55, 0.054, 0.05], [0.6, 0.048, 0.0425], [0.65, 0.037, 0.0365], [0.7, 0.034, 0.031], [0.75, 0.02, 0.025],
    [0.78, 0.017, 0.019], [0.82, 0.015, 0.012], [0.86, 0.012, 0.007], [0.88, 0.006, 0.004]];
  if (!SHK.body) SHK.body = S;
  const P = SK.body.slice().sort((a, b) => b[0] - a[0]).map(([p, h, wd, yc]) => [0.5 - p, h, wd, yc || 0]);
  const half = (p) => profAt(P, 0.5 - p);
  loft(m, P, 170, 72, 1, 0.96, 0.08); // (finely: the mouth's opening is drawn by where its points lie, jaw() in shaders.js)
  const th = (v) => pow(sin(PI * v), 0.75); // thickness across a chord: none at either edge
  // a fin's leading and trailing edges at span s (edges(s) -> [lead, trail]); beyond s0 they close in a half ellipse
  // round the chord's middle line instead of meeting in a point: a rounded tip
  const capped = (s, s0, edges) => {
    const [a, b] = edges(s); if (s <= s0) return [a, b];
    const [a0, b0] = edges(s0), h = (b0 - a0) * 0.5 * sqrt(max(0, 1 - ((s - s0) / (1 - s0)) ** 2)), c = (a + b) * 0.5;
    return [c - h, c + h];
  };
  // first dorsal: leading edge from p .365 up to the apex at p .455, the trailing edge curving in down to p .475; the
  // apex rounded (the top quarter of its height an elliptic cap). Its foot a fillet, as a living fin grows out of the
  // back: on each side the surface leaves the back tangent to it and bends up into the fin's face in an arc (radius
  // 0.012, less towards the fin's edges, none at them), tangent to that too, so the light runs on without a crease. The
  // back near the ridge is taken as the circle of its curvature there (radius W^2/H); below where the arc meets it the
  // surface runs on just under the skin and turns in, out of sight inside the body, to close the fin. V: 0-.1 that
  // hidden part, .1-.32 the arc, then
  // the fin proper up to its apex
  const fil = (u, V) => {
    const D = SK.dorsal, edges = (s) => capped(s, D.cap, (w) => [D.lead0 + D.lead * pow(w, D.leadPow), D.trail0 - D.trail * pow(w, D.trailPow)]);
    const finY = (q, v) => q[3] + q[1] - 0.012 + v * D.height, finT = (v) => D.thick * pow(1 - v, 0.7) * th(u);
    // where the fin's face meets the arc: found from the foot's chord (two rounds are plenty)
    let [pl_, pt] = edges(0.15), q = half(mix(pt, pl_, u)), top = q[3] + q[1], rc = q[2] * q[2] / q[1], rf = 0.012 * pow(th(u), 0.5), vf = 0.15, t0 = finT(vf), yf = top;
    for (let it = 0; it < 2; it++) {
      yf = top - rc + sqrt(max(0, (rc + rf) ** 2 - (t0 + rf) ** 2));
      vf = clamp((yf - top + 0.012) / D.height, 0, 0.6); [pl_, pt] = edges(vf); q = half(mix(pt, pl_, u)); top = q[3] + q[1]; rc = q[2] * q[2] / q[1]; t0 = finT(vf);
    }
    const x = 0.5 - mix(pt, pl_, u);
    if (V >= 0.32) { // the fin proper
      const v = mix(vf, 1, (V - 0.32) / 0.68), [l2, t2] = edges(v), q2 = half(mix(t2, l2, u));
      return [[0.5 - mix(t2, l2, u), finY(q2, v), 0], [0, 0, finT(v)]];
    }
    // the arc: from where it meets the back round to the fin's face, about its centre (t0 + rf, yf)
    const cbx = 0, cby = top - rc, cfx = t0 + rf, cfy = yf, d = hypot(cfx - cbx, cfy - cby) || 1;
    const pcx = cbx + (cfx - cbx) * rc / d, pcy = cby + (cfy - cby) * rc / d;
    if (V >= 0.1) {
      // (the short way round: the arc's concave side faces the corner between back and fin)
      const a0 = atan2(pcy - cfy, pcx - cfx), da = (PI - a0) - TAU * Math.round((PI - a0) / TAU), f = (V - 0.1) / 0.22, a = a0 + da * f;
      return [[x, cfy + rf * sin(a), 0], [0, 0, max(0, cfx + rf * cos(a))]];
    }
    // hidden: on past the arc's foot a little way down the back, just under its skin (so no edge of it can show where
    // the body's facets dip below the true curve), then in to the middle, inside the body
    const ac = atan2(pcy - cby, pcx - cbx), ae = ac - 0.14, rin = rc - 0.0015;
    const qx = cbx + cos(ae) * rin, qy = cby + sin(ae) * rin;
    if (V >= 0.05) { const f = (V - 0.05) / 0.05; return [[x, mix(qy, pcy, f), 0], [0, 0, max(0, mix(qx, pcx, f))]]; }
    const f = V / 0.05;
    return [[x, mix(qy - 0.008, qy, f), 0], [0, 0, max(0, qx * f)]];
  };
  foil(m, 12, 34, fil, 0.75);
  // the throat: a black disc across the inside of the head just behind the jaw (x .405), the shape of the body's own
  // cross-section there at 95.5% of its size, so its edge lies just inside the skin all round, down to the bottom; the
  // points of its lower edge move down with the jaw as the skin beside them does (vsBig, vsShark), so it never leaves
  // the body, open or shut, and what shows through the open mouth is its dark, not the water beyond (part 0, painted
  // near black in fsBig)
  {
    const xd = SK.throat, q = half(0.5 - xd), K = 48, ctr = m.v(xd, q[3], 0, 0), r = [];
    for (let k = 0; k < K; k++) {
      const a = k / K * TAU, sn = sin(a), cs = cos(a);
      r.push(m.v(xd, q[3] + 0.955 * q[1] * Math.sign(sn) * pow(abs(sn), 0.96) * (sn < 0 ? 1 - 0.08 : 1), 0.955 * q[2] * Math.sign(cs) * pow(abs(cs), 0.96), 0));
    }
    for (let k = 0; k < K; k++) m.tri(ctr, r[k], r[(k + 1) % K]);
  }
  // second dorsal and anal fin, small, p .66-.71
  for (const [F, sy] of [[SK.dorsal2, 1], [SK.anal, -1]]) foil(m, 6, 6, (u, v) => {
    const pl_ = F.lead0 + F.lead * v, pt = F.trail0 - F.trail * pow(v, 0.6), p = mix(pt, pl_, u), q = half(p);
    return [[0.5 - p, q[3] + sy * (q[1] - 0.006 + v * F.height), 0], [0, 0, F.thick * pow(1 - v, 0.7) * th(u)]];
  }, 0.75);
  for (const sd of [1, -1]) {
    // pectorals: broad and falcate, root p .26-.36 low on the flank, tip out 0.18 and down 38 degrees, at p .40
    // (the tip rounded: the outer quarter of the span an elliptic cap)
    foil(m, 26, 10, (u, v) => {
      const F = SK.pec, [pl_, pt] = capped(u, F.cap, (s) => [F.lead0 + F.lead * pow(s, F.leadPow), F.trail0 + F.trail * s - F.bow * sin(PI * s)]), p = mix(pt, pl_, v);
      return [[0.5 - p, F.y0 - F.drop * u, sd * (F.z0 + F.out * u)], [0, F.thick * pow(1 - u, 0.6) * th(v), 0]];
    }, 0.5);
    // pelvic fins, small, p .53-.59
    foil(m, 6, 6, (u, v) => {
      const F = SK.pel, pl_ = F.lead0 + F.lead * u, pt = F.trail0, p = mix(pt, pl_, v);
      return [[0.5 - p, F.y0 - F.drop * u, sd * (F.z0 + F.out * u)], [0, F.thick * pow(1 - u, 0.6) * th(v), 0]];
    }, 0.5);
  }
  // the tail: upper lobe from the stock (p .78) up to its tip (p 1, 0.13 up), its lower edge rising from the fork
  // (p .875) with the notch near the tip; lower lobe from the stock down to its point (p .84, 0.07 down)
  const UP = [[0.78, 0.016], [0.825, 0.038], [0.875, 0.061], [0.925, 0.09], [0.975, 0.115], [1, 0.13]];
  const LO = [[0.78, -0.016], [0.875, -0.004], [0.925, 0.042], [0.945, 0.066], [0.955, 0.06], [0.975, 0.085], [1, 0.13]];
  if (!SHK.tailUp) { SHK.tailUp = UP; SHK.tailLo = LO; }
  const TU = SK.tailUp.slice().sort((a, b) => a[0] - b[0]), TL = SK.tailLo.slice().sort((a, b) => a[0] - b[0]);
  const p0 = min(TU[0][0], TL[0][0]), p1 = max(TU[TU.length - 1][0], TL[TL.length - 1][0]);
  foil(m, 22, 8, (u, v) => {
    const p = p0 + (p1 - p0) * u, yu = pl(TU, p), yl = pl(TL, p);
    return [[0.5 - p, mix(yl, yu, v), 0], [0, 0, SK.tailThick * pow(1 - u, 0.8) * th(v)]];
  }, 0.25);
  foil(m, 10, 8, (u, v) => {
    // u from the root down to the point; v across, from the trailing edge (back, the fork) to the leading edge
    const F = SK.lowLobe, y = F.y0 - F.drop * u, pf = F.front0 + F.front * pow(u, 0.8), pb = F.back0 - F.back * pow(u, 0.9), p = mix(pb, pf, v);
    return [[0.5 - p, y, 0], [0, 0, F.thick * pow(1 - u, 0.8) * th(v)]];
  }, 0.25);
  return m;
}
// Black dragonfish, 1 long: head +x (dragonfish.js). aux marks the parts: 1 body, .75 fins, .5 the chin barbel, .25
// its lure, 0 the fangs
function meshDragon() { return buildDragonfish(Mesh, LV > 1); }
function meshAnemone() {
  const m = new Mesh();
  m.tube([[0, -0.05, 0], [0, 0.1, 0], [0, 0.2, 0], [0, 0.24, 0]], (k) => [0.26, 0.3, 0.34, 0.36][k], 16, true, () => 0);
  // the tentacles rise towards the light, the inner ones nearly upright, the outer leaning out, their tips drooping a
  // little: 320 thin ones (160 on Low)
  const NT = LV > 1 ? 160 : 320;
  for (let i = 0; i < NT; i++) {
    const a = i * 2.39996, q = sqrt((i + 0.5) / NT), r = 0.05 + 0.31 * q, L = 0.3 + 0.12 * q + 0.06 * sin(i * 7.1), el = 1.35 - 0.6 * q, ca = cos(a), sa = sin(a);
    const pts = []; for (let k = 0; k <= 4; k++) { const f = k / 4, h = r + L * f * cos(el); pts.push([ca * h, 0.24 + L * f * sin(el) - 0.08 * f * f * L, sa * h]); }
    m.tube(pts, (k) => (k === 4 ? 0.0085 : 0.006 - 0.0005 * k), 4, true, (k) => k / 4);
  }
  return m;
}
// The sardine (the fish editor: Sardine; the sardine ball, vsSard): its body as rings round its middle, nose (+x) to
// tail, each [x, centre height, half height, half width]; its tail fin (its root, the upper and lower tips, the fork);
// its eye (SDK_EYE in shaders.js). Its own: the lanternfish keep the old fish (meshFish). Made from the old fish, slimmed
// as the sardine shader had slimmed it (0.68 high, 0.85 wide)
const SDK = {
  body: [[0.5, 0, 0.0068, 0.0085], [0.3, 0, 0.0884, 0.0425], [0.05, 0, 0.1156, 0.0553], [-0.22, 0, 0.0612, 0.0255], [-0.34, 0, 0.0238, 0.0102]],
  tail: { root: -0.33, up: [-0.56, 0.136], lo: [-0.56, -0.136], fork: -0.47 },
  eye: SDK_EYE, // (in shaders.js: fsFish reads it as SDE)
};
function meshSardine(S = SDK) {
  const m = new Mesh(), B = S.body.slice().sort((a, b) => b[0] - a[0]), rings = [], N = 8;
  for (const [x, yc, h, w] of B) { const r = []; for (let k = 0; k < N; k++) { const a = k / N * TAU; r.push(m.v(x, yc + sin(a) * h, cos(a) * w)); } rings.push(r); }
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < N; k++) { const k2 = (k + 1) % N; m.quad(rings[i][k], rings[i + 1][k], rings[i + 1][k2], rings[i][k2]); }
  const T = S.tail, yr = B[B.length - 1][1], a = m.v(T.root, yr, 0), b = m.v(T.up[0], T.up[1], 0), c = m.v(T.fork, yr, 0), d = m.v(T.lo[0], T.lo[1], 0);
  m.tri(a, b, c); m.tri(a, c, d);
  return m;
}
function meshFish() {
  const m = new Mesh();
  const X = [0.5, 0.3, 0.05, -0.22, -0.34], H = [0.01, 0.13, 0.17, 0.09, 0.035], Wd = [0.01, 0.05, 0.065, 0.03, 0.012], rings = [];
  for (let i = 0; i < 5; i++) { const r = []; for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; r.push(m.v(X[i], sin(a) * H[i], cos(a) * Wd[i])); } rings.push(r); }
  for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) { const k2 = (k + 1) % 6; m.quad(rings[i][k], rings[i + 1][k], rings[i + 1][k2], rings[i][k2]); }
  const a = m.v(-0.33, 0, 0), b = m.v(-0.56, 0.2, 0), c = m.v(-0.47, 0, 0), d = m.v(-0.56, -0.2, 0);
  m.tri(a, b, c); m.tri(a, c, d);
  return m;
}
