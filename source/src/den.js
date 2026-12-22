// ==== DEN CREATURES (1.6) ====
// Creatures that wait in a den: a hole in the rock (a dark cylinder going into it) and the creature that lives in it,
// out to its shoulders, drawing back in when a diver comes too close and coming out again later. General: DEN_KINDS
// holds the kinds (the giant moray first; an octopus, a mantis shrimp, a lobster, a goby by its burrow, a garden eel
// ... can follow), each with its numbers (editable in the studio's creature editor), its mesh, its shader (where each
// point of it goes in the den, and its skin) and how shy it is; DENS (world.js) the dens placed in the studio's
// Behaviours, each with its kind, its spot, the way the hole goes into the rock, its size and its hours.
//
// The den: a rock with a hollow in it (buildCave: a coral head or fallen rocks), the creature living in it, both one
// (placed, turned and sized together); the rocks may sink into the reef as wished. Dark inside of itself (how shut
// in each point of the rocks is, worked out once), deeper in darker; only the torch lights it well.

// MYK: the giant moray (Gymnothorax javanicus) as numbers. Model space: length 1 along x, tail -0.5, snout +0.5, y up,
// z to its left. Traced from the reference model's profile and the photos.
const MYK = {
  // body: [x, half height, half width, centre y] (head deep and muscular behind the eyes, body laterally flattened,
  // more so to the tail) (edited in the fish editor, 1.6)
  body: [[-.48, .004, .002, .032], [-.403, .025, .004, .035], [-.328, .029, .008, .031], [-.129, .036, .014, .02], [.046, .042, .021, .016], [.21, .05, .024, .008], [.3214, .0471, .025, .0069], [.3743, .0435, .024, .0055], [.405, .0397, .022, .0062], [.434, .0366, .021, .0055], [.4511, .0313, .021, .003], [.4635, .0281, .019, -.002], [.4806, .0195, .013, -.0028], [.4916, .0141, .0104, -.0048], [.4957, .0087, .0056, -.0077], [.499, .004, .0008, -.008]],
  // the mouth: its corner (x0, y0 there) and the line forward to the snout (y at the tip); the jaw opens round the corner
  mouth: { x0: .4742, y0: -.0102, tip: -.0049, open: .32, breath: 3.6 },
  eye: { x: .4799, y: .006, r: .0033 },
  gill: { x: .3732, y: .0001, r: .006 },
  nostril: { x: .492, y: .001, r: .002 },
  // the fins: one long fold along the back from just behind the head, one along the belly ([x, height] along them)
  dorsal: [[.409, .001], [.368, .021], [.341, .024], [.197, .023], [-.001, .025], [-.19, .015], [-.246, .011], [-.317, .003]],
  anal: [[.059, .003], [.053, .014], [-.25, .011], [-.42, .011], [-.482, .007]],
  // its den: one rock with a hollow it lives in (buildCave): form 0 a coral head, 1 fallen rocks, 2 either (by each
  // den's shape number); each den may have its own (DENS form, shape); size, of its length (each den may have it bigger
  // or smaller: DENS cave); style 0 grown over as the reef's (coralline crusts, turf, sponges), 1 bare dark rock
  cave: { form: 0, size: .85, style: 0 },
  // its look, by part (the fish editor's Look): gloss x, sheen x (the water seen in its skin at a glancing angle), metal
  // (that sheen tinted by its own colour), brightness x, colour x
  look: {
    body: { gloss: 3, sheen: 1, metal: 0, bright: 2.25, sat: 3 },
    fins: { gloss: 3, sheen: 1, metal: 0, bright: 2.25, sat: 3 },
    eye: { gloss: .63, sheen: .37, metal: 0, bright: 2.99, sat: .79 },
  },
  // its wear and dirt (as the reef fish's Filth): amount, map (0 blotches, 1 speckles, 2 chaotic spots, 3 scratches, 4
  // all four), scale, wavy edges, relief, grime (-1) .. wear (1), on the fins
  filth: { amount: .6, type: 4, scale: 1, edges: 1.46, relief: 1.8, tone: -1, fins: 1.5 },
  // how much one moray differs from the next (its tint, brightness, colour, blotches' contrast, filth), by its den
  vary: { amount: 1 },
  // how it moves: wave (the slow wave along the part that is out, x; 1 is three times the first), restless (how often and how much it comes
  // further out or draws back, x; each den may have its own: DENS restless)
  anim: { wave: 3, restless: 1 },
};
  // its den, for its length: the hole's radius and depth


// a value along a table [[x, ...]], smooth between its rows (Catmull-Rom; rows sorted by x)
function denProf(T, x, k) {
  const R = T.slice().sort((a, b) => a[0] - b[0]), n = R.length;
  if (x <= R[0][0]) return R[0][k]; if (x >= R[n - 1][0]) return R[n - 1][k];
  let i = 0; while (i < n - 2 && x > R[i + 1][0]) i++;
  const a = R[Math.max(i - 1, 0)][k], b = R[i][k], c = R[i + 1][k], d = R[Math.min(i + 2, n - 1)][k], t = (x - R[i][0]) / (R[i + 1][0] - R[i][0]);
  return 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
}

// buildMoray(M, low, D): its mesh in model space. aux (the part, in the normal's w): 1 the body above the mouth's line,
// 0.8 below it (the lower jaw, where it is ahead of the mouth's corner: the shader opens it), 0.6 the fins, 0.4 the
// roof of the mouth, 0.2 its floor (with the lower jaw): both dark, with teeth along their edges.
// Each ring is two arcs, above and below the mouth's line, meeting at two points doubled (one each), so the jaw can
// open without tearing; behind the corner the two arcs just meet.
function buildMoray(M, low, D = MYK) {
  const m = new M(), B = D.body, Mo = D.mouth;
  const NU = low ? 8 : 14, NL = low ? 6 : 10;
  // the rings' x: closer together at the head
  const X = [], NR = low ? 56 : 120;
  for (let k = 0; k <= NR; k++) { const u = k / NR; X.push(0.5 - (1 - Math.pow(1 - u, 1.9)) * 1.0); }
  X.reverse(); // (tail to snout)
  const yLine = (x) => (x <= Mo.x0 ? Mo.y0 : Mo.y0 + (Mo.tip - Mo.y0) * (x - Mo.x0) / (0.5 - Mo.x0));
  const ringOf = (x) => {
    const h = Math.max(denProf(B, x, 1), 0.0006), w = Math.max(denProf(B, x, 2), 0.0005), c = denProf(B, x, 3);
    const s = Math.max(-0.92, Math.min(0.92, (yLine(x) - c) / h)), a0 = Math.asin(s);
    const P = (t) => [x, c + h * Math.sin(t), w * Math.cos(t)];
    const up = [], lo = [];
    for (let j = 0; j <= NU; j++) up.push(P(a0 + (Math.PI - 2 * a0) * j / NU));
    for (let j = 0; j <= NL; j++) lo.push(P(Math.PI - a0 + (Math.PI + 2 * a0) * j / NL));
    return { up, lo, h, w, c };
  };
  const R = X.map((x) => { const r = ringOf(x); return { up: r.up.map((p) => m.v(p[0], p[1], p[2], 1)), lo: r.lo.map((p) => m.v(p[0], p[1], p[2], 0.8)) }; });
  for (let k = 0; k < R.length - 1; k++) {
    for (let j = 0; j < NU; j++) m.quad(R[k].up[j], R[k + 1].up[j], R[k + 1].up[j + 1], R[k].up[j + 1]);
    for (let j = 0; j < NL; j++) m.quad(R[k].lo[j], R[k + 1].lo[j], R[k + 1].lo[j + 1], R[k].lo[j + 1]);
  }
  // the snout's and the tail's tips
  const tipY = denProf(B, 0.5, 3), t1 = m.v(0.5003, tipY + 0.002, 0, 1), t2 = m.v(0.5003, tipY - 0.002, 0, 0.8), L = R[R.length - 1];
  for (let j = 0; j < NU; j++) m.tri(L.up[j], t1, L.up[j + 1]);
  for (let j = 0; j < NL; j++) m.tri(L.lo[j], t2, L.lo[j + 1]);
  const T0 = R[0], tt = m.v(-0.5004, denProf(B, -0.5, 3), 0, 1);
  for (let j = 0; j < NU; j++) m.tri(T0.up[j + 1], tt, T0.up[j]);
  for (let j = 0; j < NL; j++) m.tri(T0.lo[j + 1], tt, T0.lo[j]);
  // the mouth's inside: its roof and its floor, across from one side's lip to the other's, ahead of the corner, a
  // little in from the lips (so the open mouth is dark, not a slit through the head)
  for (const [arc, aux, dy] of [['up', 0.4, 0.0015], ['lo', 0.2, -0.0015]]) {
    const row = [];
    for (let k = 0; k < X.length; k++) {
      const x = X[k]; if (x < Mo.x0 - 0.004) continue;
      const r = ringOf(x), a = r[arc][0], b = r[arc][arc === 'up' ? NU : NL];
      row.push([m.v(x, a[1] + dy, a[2] * 0.97, aux), m.v(x, b[1] + dy, b[2] * 0.97, aux)]);
    }
    for (let k = 0; k < row.length - 1; k++) m.quad(row[k][0], row[k + 1][0], row[k + 1][1], row[k][1]);
  }
  // and down its middle, from the roof to the floor, the throat (so no line of sight goes in at one side and out at
  // the other); its lower edge goes with the floor
  { const row = [];
    for (let k = 0; k < X.length; k++) {
      const x = X[k]; if (x < Mo.x0 - 0.004 || x > 0.497) continue;
      const r = ringOf(x), u = r.up[0][1] + 0.0015, l = r.lo[0][1] - 0.0015;
      row.push([m.v(x, u, 0, 0.4), m.v(x, l, 0, 0.2)]);
    }
    for (let k = 0; k < row.length - 1; k++) m.quad(row[k][0], row[k + 1][0], row[k + 1][1], row[k][1]); }
  const nB = m.p.length / 3;
  // the fins: thin folds along the back and the belly (a single sheet, drawn from both sides), from the body's edge out
  const fin = (F, top) => {
    const x0 = Math.max(...F.map((q) => q[0])), x1 = -0.5, N = low ? 24 : 60, row = [];
    for (let k = 0; k <= N; k++) {
      const x = x0 + (x1 - x0) * k / N, h = denProf(B, x, 1), c = denProf(B, x, 3), fh = Math.max(denProf(F, x, 1), 0), e = top ? c + h * 0.985 : c - h * 0.985;
      row.push([m.v(x, e, 0, 0.6), m.v(x, top ? e + fh : e - fh, 0, 0.6)]);
    }
    for (let k = 0; k < N; k++) m.quad(row[k][0], row[k + 1][0], row[k + 1][1], row[k][1]);
  };
  fin(D.dorsal, true); fin(D.anal, false);
  // (built with the section's own normals (an ellipse's), so the doubled points along the mouth's line show no seam; the
  // fins': across, the shader turns them to the side seen)
  const b0 = m.build.bind(m); m.build = () => { let k = 0; return b0((x, y, z, nx, ny, nz) => { const a = m.aux[k++]; return a > 0.7 ? nrmOf(D, x, y, z) : a > 0.5 ? [0, 0, 1] : [0, a > 0.3 ? -1 : 1, 0]; }); };
  return m;
}
function nrmOf(D, x, y, z) { const B = D.body, h = Math.max(denProf(B, x, 1), 0.0006), w = Math.max(denProf(B, x, 2), 0.0005), c = denProf(B, x, 3), dy = (y - c) / (h * h), dz = z / (w * w), l = Math.hypot(dy, dz) || 1; return [0, dy / l, dz / l]; }

// The den's rocks (1.6): one rock, as the reef makes them, with a hollow in it; its mouth at the den's origin (x 0,
// facing +x), the hollow running back into it and bending away, so its end is never seen. Two forms (CAVE_FORMS):
// 0 a coral head (a massive coral's lumpy dome, the hole in its side: where a giant moray most often lives on the
// outer reef), 1 fallen rocks (a flat slab below, a block holding up a second slab leaning across, rubble behind: the
// crooked gap left among them). Either is shapes melted into each other (a distance field), the hollow dug out of it,
// made rough, then its surface taken (surface nets): one rock, no joins, each den its own by its shape number.
// Sizes in its unit U (a creature of length 1 x its kind's cave size). Its darkness inside is worked out once here
// (aux: how open each point is to the water round it, 0 shut in .. 1 open), so the hollow is dark of itself, deeper
// in darker, as a real one; only the torch lights it well.
const CAVE_FORMS = ['Coral head', 'Fallen rocks'];
function caveNoise(x, y, z) { // (smooth value noise, 0..1)
  const h = (i, j, k) => { const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz, u = (t) => t * t * (3 - 2 * t);
  const L = (a, b, t) => a + (b - a) * t, ux = u(fx), uy = u(fy), uz = u(fz);
  return L(L(L(h(ix, iy, iz), h(ix + 1, iy, iz), ux), L(h(ix, iy + 1, iz), h(ix + 1, iy + 1, iz), ux), uy), L(L(h(ix, iy, iz + 1), h(ix + 1, iy, iz + 1), ux), L(h(ix, iy + 1, iz + 1), h(ix + 1, iy + 1, iz + 1), ux), uy), uz);
}
const cvSmin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const cvSmax = (a, b, k) => -cvSmin(-a, -b, k);
// (a piece: an ellipsoid or a rounded box, placed and turned: yaw round y, then tilt round x (roll) and round z (pitch))
function cvPiece(kind, c, h, rr, yaw = 0, roll = 0, pitch = 0, rnd = null, nc = 0) {
  // (a stone ('r'): a box cut across its corners and faces by nc planes at random, as a broken one)
  const cuts = []; for (let k = 0; k < nc; k++) { let n = [rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1]; const l = Math.hypot(...n) || 1; n = n.map((v) => v / l); cuts.push([...n, (Math.abs(n[0]) * h[0] + Math.abs(n[1]) * h[1] + Math.abs(n[2]) * h[2]) * (0.5 + rnd() * 0.32)]); }
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cr = Math.cos(roll), sr = Math.sin(roll), cp = Math.cos(pitch), sp = Math.sin(pitch);
  // (world from local: Ry * Rx * Rz; its inverse to bring a point in)
  const Rz = [[cp, -sp, 0], [sp, cp, 0], [0, 0, 1]], Rx = [[1, 0, 0], [0, cr, -sr], [0, sr, cr]], Ry = [[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]];
  const mul = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
  const R = mul(Ry, mul(Rx, Rz));
  return (x, y, z) => {
    const px = x - c[0], py = y - c[1], pz = z - c[2];
    const lx = R[0][0] * px + R[1][0] * py + R[2][0] * pz, ly = R[0][1] * px + R[1][1] * py + R[2][1] * pz, lz = R[0][2] * px + R[1][2] * py + R[2][2] * pz;
    if (kind === 'e') { const k0 = Math.hypot(lx / h[0], ly / h[1], lz / h[2]), k1 = Math.hypot(lx / (h[0] * h[0]), ly / (h[1] * h[1]), lz / (h[2] * h[2])); return k1 > 1e-6 ? k0 * (k0 - 1) / k1 : -Math.min(...h); }
    const qx = Math.abs(lx) - h[0] + rr, qy = Math.abs(ly) - h[1] + rr, qz = Math.abs(lz) - h[2] + rr;
    let d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - rr;
    for (const q of cuts) d = cvSmax(d, lx * q[0] + ly * q[1] + lz * q[2] - q[3], 0.03);
    return d;
  };
}
// (the hollow: a tube from the mouth back to xe, straight at first (the creature lies in it), then bending away (bz
// sideways, by down), narrowing from r0 to r1, its mouth's rim made uneven (irr), wider than tall (as))
function cvTube(o) {
  return (x, y, z) => {
    const t = Math.max(Math.min(x, 0.6), o.xe), u = Math.max(0, -0.4 - t), cy = -0.02 - o.by * u * u, cz = o.bz * u * u;
    const dy = y - cy, dz = z - cz, q = Math.hypot(dy, dz / o.as) || 1e-6;
    const r = (o.r0 + (o.r1 - o.r0) * Math.min(1, Math.max(0, -t / 0.7))) * (1 + o.irr * (caveNoise(dz / (q * o.as) * 1.6 + o.s, dy / q * 1.6, t * 2.4) - 0.5) * 2);
    return Math.hypot(q - r < 0 ? 0 : q - r, Math.max(o.xe - x, 0)) + Math.min(q - r, 0) * (x >= o.xe ? 1 : 0);
  };
}
function caveField(form, seed) {
  let s = (Math.abs(seed | 0) % 100000) + 1; const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const j = (a) => (rnd() * 2 - 1) * a, o1 = rnd() * 50, o2 = rnd() * 50;
  let base, tube, rough, kRough, cut;
  if (form === 1) { // fallen rocks
    const P = [
      cvPiece('b', [-0.5 + j(0.06), -0.3, 0.05 + j(0.05)], [0.8 + j(0.08), 0.13 + j(0.02), 0.7 + j(0.08)], 0.025, j(0.25), j(0.06), j(0.05), rnd, 8),       // (the slab below)
      cvPiece('b', [-0.52 + j(0.06), -0.02 + j(0.03), -0.32], [0.46 + j(0.08), 0.25, 0.16 + j(0.03)], 0.03, j(0.18), j(0.08), j(0.08), rnd, 8),           // (the block holding the other up)
      cvPiece('b', [-0.5 + j(0.05), 0.12, 0.23], [0.6 + j(0.08), 0.1 + j(0.02), 0.48 + j(0.04)], 0.03, j(0.2), 0.5 + j(0.06), j(0.09), rnd, 9),          // (the slab leaning across)
      cvPiece('b', [-1.1 + j(0.05), -0.08, j(0.06)], [0.24, 0.26 + j(0.04), 0.4], 0.03, j(0.5), j(0.1), j(0.1), rnd, 6),                                  // (a stone behind)
    ];
    const extra = []; for (let k = 0, n = 1 + Math.floor(rnd() * 3); k < n; k++) { const sz = rnd() > 0.5 ? 1 : -1, r = 0.1 + rnd() * 0.1; extra.push(cvPiece('b', [-0.15 - rnd() * 1.0, -0.3 + r * 0.4, sz * (0.66 + rnd() * 0.22)], [r * 1.3, r, r * 1.1], 0.02, rnd() * 3, j(0.4), j(0.4), rnd, 5)); }
    base = (x, y, z) => { let d = P[0](x, y, z); d = cvSmin(d, P[1](x, y, z), 0.06); d = cvSmin(d, P[2](x, y, z), 0.05); d = cvSmin(d, P[3](x, y, z), 0.08); for (const e of extra) d = cvSmin(d, e(x, y, z), 0.04); return d; };
    const T = { xe: -0.95, r0: 0.13, r1: 0.11, bz: j(0.4), by: 0.1, as: 1.15, irr: 0.12, s: o1 }; tube = cvTube(T);
    cut = [-0.03, 0.08, -0.02, T.xe, T.by, T.bz, 0.15, 0.26]; // (the gap among the stones, roughly)
    rough = [0.065, 1.7, 0.016, 7.5]; kRough = 0.025;
  } else { // a coral head
    const sx = 0.74 * (1 + j(0.1)), sy = 0.6 * (1 + j(0.12)), sz = 0.84 * (1 + j(0.1)), C = [-0.6 + j(0.05), -0.08, j(0.08)];
    const P = [cvPiece('e', C, [sx, sy, sz], 0, j(0.5))];
    for (let k = 0, n = 4 + Math.floor(rnd() * 3); k < n; k++) { // (its lobes, grown out of it)
      const a = rnd() * Math.PI * 2, e = 0.25 + rnd() * 0.85, r = 0.2 + rnd() * 0.17;
      const dx = Math.cos(a) * Math.cos(e), dy = Math.sin(e), dz = Math.sin(a) * Math.cos(e);
      if (dx > 0.55 && dy < 0.6) continue; // (none on its face, about the hole)
      P.push(cvPiece('e', [C[0] + dx * sx * 0.72, C[1] + dy * sy * 0.78, C[2] + dz * sz * 0.72], [r * 1.1, r * 0.85, r * 1.1], 0));
    }
    const pits = []; for (let k = 0, n = 2 + Math.floor(rnd() * 3); k < n; k++) { // (small holes in it besides)
      const a = (rnd() * 1.4 + 0.35) * (rnd() > 0.5 ? 1 : -1) * Math.PI * 0.5 + (rnd() > 0.7 ? Math.PI : 0), e = rnd() * 0.9;
      pits.push(cvPiece('e', [C[0] + Math.cos(a) * Math.cos(e) * sx, C[1] + Math.sin(e) * sy, C[2] + Math.sin(a) * Math.cos(e) * sz], [0.04 + rnd() * 0.05, 0.03 + rnd() * 0.03, 0.04 + rnd() * 0.05], 0, rnd() * 3));
    }
    base = (x, y, z) => { let d = P[0](x, y, z); for (let k = 1; k < P.length; k++) d = cvSmin(d, P[k](x, y, z), 0.17); for (const p of pits) d = cvSmax(d, -p(x, y, z), 0.04); return d; };
    const T = { xe: -1.0, r0: 0.13, r1: 0.12, bz: j(0.7), by: 0.25, as: 1.55, irr: 0.38, s: o1 }; tube = cvTube(T);
    cut = [-0.02, 0, 0.1, T.xe, T.by, T.bz, 0.19, 0.29]; // (the hole, a little wider than it)
    rough = [0.075, 2.6, 0.028, 6.5]; kRough = 0.05;
  }
  const field = (x, y, z) => {
    let d = base(x, y, z);
    if (d < 0.25) d += rough[0] * (caveNoise(x * rough[1] + o1, y * rough[1], z * rough[1] + o2) - 0.5) * 2 + rough[2] * (caveNoise(x * rough[3] + o2, y * rough[3] + 3, z * rough[3]) - 0.5) * 2;
    d = cvSmax(d, -(y + 0.44), 0.06);       // (its foot, flat, down in the reef)
    return cvSmax(d, -tube(x, y, z), kRough); // (the hollow)
  };
  // (its hollow as the reef is cut by it, so no reef rock shows in it (S_B denCut): [centre y, z at the mouth, how far
  // out in front of the mouth, how deep (x), how it bends down and sideways, its half height and half width], in U)
  field.cut = cut;
  return field;
}
// The rock's mesh, for a form (0, 1) and a shape number: low (Medium, Low) coarser.
function buildCave(M, low, form = 0, seed = 1) {
  const m = new M(), f = caveField(form, seed), h = low ? 0.06 : 0.04;
  const X0 = -1.6, Y0 = -0.5, Z0 = -1.2, NX = Math.ceil(2.1 / h) + 1, NY = Math.ceil(1.5 / h) + 1, NZ = Math.ceil(2.4 / h) + 1;
  const G = new Float32Array(NX * NY * NZ), id = (i, j, k) => (k * NY + j) * NX + i;
  for (let k = 0; k < NZ; k++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const v = f(X0 + i * h, Y0 + j * h, Z0 + k * h);
    G[id(i, j, k)] = (i === 0 || j === 0 || k === 0 || i === NX - 1 || j === NY - 1 || k === NZ - 1) ? Math.max(v, 0.01) : v;
  }
  // (the field anywhere, from the grid)
  const at = (x, y, z) => {
    const fx = (x - X0) / h, fy = (y - Y0) / h, fz = (z - Z0) / h;
    if (fx < 0 || fy < 0 || fz < 0 || fx >= NX - 1 || fy >= NY - 1 || fz >= NZ - 1) return 1;
    const i = fx | 0, j = fy | 0, k = fz | 0, u = fx - i, v = fy - j, w = fz - k, a = id(i, j, k), sx = 1, sy = NX, sz = NX * NY;
    const L = (p, q, t) => p + (q - p) * t;
    return L(L(L(G[a], G[a + sx], u), L(G[a + sy], G[a + sx + sy], u), v), L(L(G[a + sz], G[a + sx + sz], u), L(G[a + sy + sz], G[a + sx + sy + sz], u), v), w);
  };
  const grad = (x, y, z) => { const e = h * 0.5, g = [at(x + e, y, z) - at(x - e, y, z), at(x, y + e, z) - at(x, y - e, z), at(x, y, z + e) - at(x, y, z - e)], l = Math.hypot(...g) || 1; return g.map((c) => c / l); };
  // (surface nets: a point in each cell the surface crosses, at the mean of where it crosses the cell's edges)
  const CX = NX - 1, CY = NY - 1, CZ = NZ - 1, cid = (i, j, k) => (k * CY + j) * CX + i, CV = new Int32Array(CX * CY * CZ).fill(-1);
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const cv = new Float32Array(8);
  for (let k = 0; k < CZ; k++) for (let j = 0; j < CY; j++) for (let i = 0; i < CX; i++) {
    let neg = 0;
    for (let c = 0; c < 8; c++) { cv[c] = G[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (cv[c] < 0) neg++; }
    if (neg === 0 || neg === 8) continue;
    let px = 0, py = 0, pz = 0, n = 0;
    for (const [a, b] of E) {
      const va = cv[a], vb = cv[b]; if ((va < 0) === (vb < 0)) continue;
      const t = va / (va - vb);
      px += (a & 1) + t * ((b & 1) - (a & 1)); py += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1)); pz += (a >> 2) + t * ((b >> 2) - (a >> 2)); n++;
    }
    CV[cid(i, j, k)] = m.v(X0 + (i + px / n) * h, Y0 + (j + py / n) * h, Z0 + (k + pz / n) * h, 1);
  }
  // (a face across each grid edge the surface crosses, joining the points of the four cells round it)
  for (let k = 1; k < CZ; k++) for (let j = 1; j < CY; j++) for (let i = 1; i < CX; i++) {
    const g0 = G[id(i, j, k)] < 0;
    if (g0 !== (G[id(i + 1, j, k)] < 0)) { const q = [cid(i, j - 1, k - 1), cid(i, j, k - 1), cid(i, j, k), cid(i, j - 1, k)].map((c) => CV[c]); if (q.every((v) => v >= 0)) m.quad(...q); }
    if (g0 !== (G[id(i, j + 1, k)] < 0)) { const q = [cid(i - 1, j, k - 1), cid(i, j, k - 1), cid(i, j, k), cid(i - 1, j, k)].map((c) => CV[c]); if (q.every((v) => v >= 0)) m.quad(...q); }
    if (g0 !== (G[id(i, j, k + 1)] < 0)) { const q = [cid(i - 1, j - 1, k), cid(i, j - 1, k), cid(i, j, k), cid(i - 1, j, k)].map((c) => CV[c]); if (q.every((v) => v >= 0)) m.quad(...q); }
  }
  // (how open each point is: rays round its outward side, marched through the field, each stopped by rock within reach)
  const DIRS = []; for (let k = 0, nd = low ? 24 : 40; k < nd; k++) { const y = 1 - 2 * (k + 0.5) / nd, r = Math.sqrt(1 - y * y), a = k * 2.39996; DIRS.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
  const NRM = [];
  for (let vi = 0; vi < m.aux.length; vi++) {
    const x = m.p[vi * 3], y = m.p[vi * 3 + 1], z = m.p[vi * 3 + 2], n = grad(x, y, z); NRM.push(n);
    let open = 0, tot = 0;
    for (const d of DIRS) {
      const c = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; if (c <= 0.05) continue; tot += c;
      let hit = false; for (let s = 0.05; s < 1.3; s += 0.055) { if (at(x + n[0] * 0.03 + d[0] * s, y + n[1] * 0.03 + d[1] * s, z + n[2] * 0.03 + d[2] * s) < 0) { hit = true; break; } }
      if (!hit) open += c;
    }
    m.aux[vi] = Math.max(0, Math.min(1, tot ? open / tot : 1));
  }
  const b0 = m.build.bind(m); m.build = () => { let k = 0; return b0(() => NRM[k++]); };
  return m;
}
// (a den's rocks: its form (its own, else its kind's: 2 = either, by its shape number) and shape number (its own, else
// from its key))
const caveForm = (d, K) => { const f = d.form ?? ((K.spec.cave && K.spec.cave.form) | 0); return f === 2 ? (caveShape(d) % 2) : f | 0; };
const caveShape = (d) => d.shape ?? ((+d.id || 7) * 7919 % 9973);

// The kinds. Each: name; spec (its numbers: the creature editor's), mesh(M, low), wgsl(spec) (its pose and skin:
// dkPose, dkSkin), len (its usual length, m: Behaviours' default), shy (how close a diver may come, in its lengths,
// before it draws back), back / out (how fast it draws back in and comes out again, m/s), wait (s before coming out
// again), outK (how much of it is out of the hole at rest, of its length), hide (how far in it draws back, of its length),
// its den's rocks: buildCave, their form, size and look in spec.cave
const DEN_KINDS = {
  moray: { name: 'Giant moray', spec: MYK, len: 2.2, shy: 1.1, back: 1.4, out: 0.07, wait: 9, outK: 0.3, hide: 0.15,
    mesh: (M, low, D) => buildMoray(M, low, D), wgsl: (D) => moraWGSL(D) },
};
const DEN_IDS = Object.keys(DEN_KINDS);

// the moray's shader part: the jaw (dkPose, in model space) and the skin (dkSkin)
const f4 = (v) => { const s = String(+(+v).toFixed(5)); return s.includes('.') || s.includes('e') ? s : s + '.'; };
// (its constants, from its numbers: the body's centre line, half height and half width sampled for the skin's use, the
// mouth, the eye, the gill opening, the nostrils; the creature editor writes them anew as you edit)
function moraConsts(D) {
  const Mo = D.mouth, E = D.eye, G = D.gill, N = D.nostril;
  const XS = []; for (let k = 0; k <= 32; k++) XS.push(-0.5 + k / 32);
  return `const MRY_C = array<f32, 33>(${XS.map((x) => f4(denProf(D.body, x, 3))).join(', ')});
const MRY_H = array<f32, 33>(${XS.map((x) => f4(denProf(D.body, x, 1))).join(', ')});
const MRY_W = array<f32, 33>(${XS.map((x) => f4(denProf(D.body, x, 2))).join(', ')});
const MRY_MO = vec4f(${f4(Mo.x0)}, ${f4(Mo.y0)}, ${f4(Mo.tip)}, ${f4(Mo.open)});
const MRY_BR = ${f4(Mo.breath)};
const MRY_EYE = vec3f(${f4(E.x)}, ${f4(E.y)}, ${f4(E.r)});
const MRY_GILL = vec3f(${f4(G.x)}, ${f4(G.y)}, ${f4(G.r)});
const MRY_NOS = vec3f(${f4(N.x)}, ${f4(N.y)}, ${f4(N.r)});
const MRY_LK = array<vec4f, 6>(${['body', 'fins', 'eye'].map((g) => { const L = { gloss: 1, sheen: 1, metal: 0, bright: 1, sat: 1, ...((D.look || {})[g] || {}) }; return `vec4f(${f4(L.gloss)}, ${f4(L.sheen)}, ${f4(L.metal)}, 0.), vec4f(${f4(L.bright)}, ${f4(L.sat)}, 0., 0.)`; }).join(', ')});
const MRY_FL = array<vec4f, 2>(${(() => { const F = { amount: .34, type: 4, scale: 1, edges: .5, relief: .5, tone: 0, fins: .5, ...(D.filth || {}) }; return `vec4f(${f4(F.amount)}, ${f4(F.type)}, ${f4(F.scale)}, ${f4(F.edges)}), vec4f(${f4(F.relief)}, ${f4(F.tone)}, ${f4(F.fins)}, 0.)`; })()});
const MRY_VY = ${f4((D.vary || {}).amount ?? 1)};
const MRY_AN = vec4f(${f4((D.anim || {}).wave ?? 1)}, 0., 0., 0.);`;
}
const moraWGSL = (D) => moraConsts(D) + '\n' + MORA_FN;
const MORA_FN = /*wgsl*/`
fn mryW(x: f32) -> f32 { return mryAt(MRY_W, x); }
fn mryAt(T: array<f32, 33>, x: f32) -> f32 { var A = T; let u = clamp((x + .5) * 32., 0., 31.999); let i = i32(u); return mix(A[i], A[i + 1], fract(u)); }
// the jaw: below the mouth's line and ahead of its corner, opened round the corner by an angle: slow breaths, the
// mouth gaping and closing (its own rhythm, sd), now and then wider
fn dkPose(l: ptr<function, vec3f>, ln: ptr<function, vec3f>, part: i32, t: f32, sd: f32) {
  if (part != 1 && part != 4) { return; }
  let ph = t * 6.2831853 / MRY_BR + sd * 40.;
  let wide = ss(.6, .95, sin(t * .21 + sd * 17.)) * .6;
  let an = MRY_MO.w * (.25 + .75 * (.5 - .5 * cos(ph))) * (1. + wide);
  let w = ss(MRY_MO.x - .006, MRY_MO.x + .03, (*l).x);
  let a = -an * w; let c = cos(a); let s = sin(a);
  let p = (*l).xy - MRY_MO.xy; (*l) = vec3f(MRY_MO.xy + vec2f(p.x * c - p.y * s, p.x * s + p.y * c), (*l).z);
  let n = (*ln).xy; (*ln) = vec3f(n.x * c - n.y * s, n.x * s + n.y * c, (*ln).z);
}
// cellular noise: (the nearest point's distance, the second's, the nearest's own random number) in 3D
fn mryCell(p: vec3f, sd: f32) -> vec3f {
  let i = floor(p); let f = fract(p); var d1 = 9.; var d2 = 9.; var rn = 0.;
  for (var z = -1; z <= 1; z++) { for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
    let o = vec3f(f32(x), f32(y), f32(z)); let h = dnH3(i + o + sd * 13.7);
    let d = length(o + h - f); if (d < d1) { d2 = d1; d1 = d; rn = fract(h.x * 7.13 + h.z * 3.7); } else if (d < d2) { d2 = d; }
  } } }
  return vec3f(d1, d2, rn);
}
struct DkMat { alb: vec3f, gloss: f32, eye: f32 };
// the skin: brownish yellow, greener olive along the back, paler below; dark leopard blotches, bigger and joined into a
// network towards the tail, fine and crowded on the head; a dark blotch round the gill opening; the eye pale blue-grey
// round a black pupil, ringed dark; the inside of the mouth dark (its far side, seen through the open jaw)
// (1.6) how it moves, beyond dkPose: the wave along its part out (x)
fn dkAnim() -> vec4f { return MRY_AN; }
// (1.6) after its colours (dkSkin): this moray's own (its variation, by its seed: a seed of 1 or more is the kind's own,
// none), its wear and dirt (as the reef fish's Filth: rfFilth), and its look by part (body, fins, eye: MRY_LK).
// sh: its sheen x, mt: metal, dn: the bumps' tilt of its normal
struct DkLk { m: DkMat, sh: f32, mt: f32, dn: vec3f };
fn dkLook(m0: DkMat, o: vec3f, part: i32, sd0: f32, inside: bool, dist: f32) -> DkLk {
  var r: DkLk; r.m = m0; r.sh = 1.; r.mt = 0.; r.dn = vec3f(0.);
  let sd = fract(sd0); let vy = select(MRY_VY, 0., sd0 >= 1.);
  // (the skin unrolled, as dkSkin's; the texture read whatever the part, so it stays in uniform control flow)
  let c = mryAt(MRY_C, o.x); let h = max(mryAt(MRY_H, o.x), .002); let w = max(mryW(o.x), .002);
  let th = atan2((o.y - c) / h, o.z / w);
  let q = select(vec2f(o.x, (th + 1.5708) * (h + w) * .5), vec2f(o.x, o.y + .1), part == 2) * 7.;
  let A = MRY_FL[0]; let B = MRY_FL[1];
  let off = vec2f(fract(sd * 7.31), fract(sd * 3.77)) * 9. + select(0., 4.3, o.z < 0.);
  let p = q * vec2f(3., 3.6) * max(A.z, .05) + off;
  let w0 = textureSample(tD, sR, p * .45 + .31); let w1 = textureSample(tD, sR, p * 2.3 + .77);
  let pw = p + ((w0.rg - .5) * 1.4 + (w1.ba - .5) * .5) * A.w;
  let n1 = textureSample(tD, sR, pw * .3); let n2 = textureSample(tD, sR, pw * 1.1 + 1.3);
  let n3 = textureSample(tD, sR, p * 4.2 + 2.9);
  let n4 = textureSample(tD, sR, vec2f(pw.x * .5, pw.y * 6.) + 5.1);
  if (inside || part >= 3) { return r; }
  let gp = select(select(0, 1, part == 2), 2, m0.eye > .5); // (its part: body 0, fins 1, eye 2; not named g: that is the shared block)
  let la = MRY_LK[gp * 2]; let lb = MRY_LK[gp * 2 + 1];
  var m = m0;
  // its variation: tint (warmer, cooler), brightness, colour, the blotches' contrast, the filth's amount
  let h1 = fract(sd * 7.13 + .21) * 2. - 1.; let h2 = fract(sd * 13.7 + .53) * 2. - 1.; let h3 = fract(sd * 23.1 + .17) * 2. - 1.;
  let h4 = fract(sd * 31.9 + .71) * 2. - 1.; let h5 = fract(sd * 5.3 + .37) * 2. - 1.;
  if (gp != 2) {
    m.alb *= (1. + .16 * vy * h1) * vec3f(1. + .08 * vy * h2, 1. + .02 * vy * h2, 1. - .1 * vy * h2);
    let l0 = dot(m.alb, vec3f(.3, .59, .11)); m.alb = max(mix(vec3f(l0), m.alb, 1. + .25 * vy * h3), vec3f(0.));
    m.alb = max(mix(vec3f(.22, .19, .09), m.alb, 1. + .22 * vy * h4), vec3f(0.));   // (the blotches darker or fainter)
    // its wear and dirt (rfFilth: blotches, speckles, chaotic spots, scratches; grime or wear)
    let am = A.x * max(0., 1. + vy * .45 * h5) * select(1., B.z, part == 2);
    let fine = ss(.6, .25, dist * .004 * max(A.z, .05) * 8.);
    let t = A.y; let all = ss(3.5, 4., t);
    let wk = vec4f(sat(1. - abs(t)), sat(1. - abs(t - 1.)), sat(1. - abs(t - 2.)), sat(1. - abs(t - 3.))) * (1. - all) + all * .65;
    let bl = n1.a + (n2.b - .5) * .5;
    var dk = (ss(.5, .62, bl) * .7 + sat(.5 - n2.a) * .5) * wk.x;
    var lt = ss(.42, .3, bl) * .6 * wk.x;
    dk += ss(.66, .74, n3.a) * fine * wk.y;
    let cs = max(ss(.68, .72, n2.a + (n3.b - .5) * .25), ss(.74, .77, n3.b) * fine) * ss(.3, .55, n1.b + (w1.r - .5) * .4);
    dk += cs * select(.4, 1., n1.g > .5) * wk.z; lt += cs * select(.9, .2, n1.g > .5) * wk.z;
    let sc = ss(.08, .0, abs(fract(n4.a * 3. + pw.y * .4) - .5)) * ss(.55, .75, n1.r) * fine;
    lt += sc * wk.w;
    let tn = B.y;
    dk = sat(dk * am * (1. - .7 * max(tn, 0.)) * (1. + .5 * max(-tn, 0.)));
    lt = sat(lt * am * (1. - .7 * max(-tn, 0.)) * (1. + .5 * max(tn, 0.)));
    m.alb = mix(m.alb, m.alb * vec3f(.5, .53, .45), dk);
    m.alb = mix(m.alb, m.alb * .55 + vec3f(.26, .26, .23), lt);
    m.gloss *= 1. - .5 * sat(dk + lt);
    r.dn = ((n2.rgb - .5) * .7 + (n3.gbr - .5) * .5 * fine) * B.x * .35 * (.4 + .6 * am);
  }
  // its look
  m.gloss = sat(m.gloss * la.x); r.sh = la.y; r.mt = la.z;
  let lu = dot(m.alb, vec3f(.3, .59, .11)); m.alb = max(mix(vec3f(lu), m.alb, lb.y) * lb.x, vec3f(0.));
  r.m = m;
  return r;
}
fn dkSkin(o: vec3f, on: vec3f, part: i32, sd: f32, inside: bool) -> DkMat {
  var m: DkMat; m.gloss = .45; m.eye = 0.;
  if (inside || part >= 3) {
    // the mouth's inside: dark, with a row of small pale teeth just in from each lip
    m.alb = vec3f(.1, .04, .035); m.gloss = .25;
    if (part >= 3) {
      let ed = 1. - abs(o.z) / max(mryAt(MRY_H, o.x) * .55, .002);
      let th = ss(.12, .05, ed) * ss(.35, .15, abs(fract(o.x * 520. + sd * 3.) - .5)) * ss(MRY_MO.x + .004, MRY_MO.x + .014, o.x);
      m.alb = mix(m.alb, vec3f(.78, .74, .62), th); m.gloss = mix(m.gloss, .8, th);
    }
    return m;
  }
  let c = mryAt(MRY_C, o.x); let h = max(mryAt(MRY_H, o.x), .002);
  let v = clamp((o.y - c) / h, -1.2, 1.2);                       // (-1 belly .. 1 back)
  var alb = mix(vec3f(.5, .44, .2), vec3f(.36, .34, .14), ss(-.2, .9, v));
  alb = mix(alb, vec3f(.62, .56, .32), ss(-.3, -.95, v) * .6);
  alb *= .9 + .2 * fract(sd * 7.3);
  // the blotches: the head's fine speckles (x > .37) to the tail's big joined ones
  let hd = ss(.34, .41, o.x);
  // (on the skin's own sheet: along the body and round it, as it would be unrolled, the seam along the belly)
  let w = max(mryW(o.x), .002); let th = atan2((o.y - c) / h, o.z / w);
  let q0 = select(vec2f(o.x, (th + 1.5708) * (h + w) * .5), vec2f(o.x, o.y + .1), part == 2);   // (the fins: flat, as they are)
  // the body's blotches (big, each its own size, joined into a network towards the tail) and the head's speckles:
  // two patterns, blended
  let qb = q0 * 70. + vec2f(sd * 31., sd * 17.); let wb = qb + sin(qb.yx * 1.3 + sd * 5.) * .3;
  let cb = mryCell(vec3f(wb, sd * 7.), sd);
  let net = ss(.05, .16, cb.y - cb.x);                           // (1 inside a cell, 0 on the lines between)
  let blot = ss(.6, .38, cb.x + (cb.z - .5) * .22);              // (each blotch its own size)
  let tl = ss(.05, -.45, o.x);                                   // (towards the tail: the network)
  let qh = q0 * 175. + vec2f(sd * 13., sd * 29.); let wh = qh + sin(qh.yx * 1.1 + sd * 3.) * .25;
  let ch = mryCell(vec3f(wh, sd * 3.), sd);
  var dk = mix(mix(blot * .85, max(blot * .7, (1. - net) * .9), tl), ss(.42, .26, ch.x) * .8, hd);
  dk *= ss(-1.15, -.55, v) * .7 + .3;                              // (fainter on the belly)
  alb = mix(alb, vec3f(.102, .075, .035), dk);
  // the dark blotch round the gill opening, and the opening itself
  let gd = length(vec2f((o.x - MRY_GILL.x) * .7, o.y - MRY_GILL.y));
  alb = mix(alb, vec3f(.08, .06, .04), ss(MRY_GILL.z * 1.9, MRY_GILL.z * 1.1, gd) * .6);
  alb = mix(alb, vec3f(.02, .015, .01), ss(MRY_GILL.z * 1.1, MRY_GILL.z * .6, gd));
  if (part == 2) { alb = mix(alb * .8, vec3f(.3, .26, .12), .25); m.gloss = .3; }      // (the fins: a little darker)
  // the eye (both sides): its rim, a pale blue-grey iris, a black pupil
  let ed = length(vec2f(o.x - MRY_EYE.x, o.y - MRY_EYE.y)) / MRY_EYE.z;
  if (ed < 1.35 && abs(o.z) > .004) {
    var e = mix(vec3f(.38, .208, .514), vec3f(.38, .208, .514), ss(.25, .95, ed));   // the eye: its iris, paler in the middle
    e = mix(e, vec3f(0), ss(.48, .4, ed));                                    // the eye: its pupil
    alb = mix(alb, e, ss(1.05, .9, ed)); alb = mix(alb, vec3f(.38, .208, .514), ss(.9, 1.05, ed) * ss(1.35, 1.1, ed)); // the eye: its dark rim
    m.eye = ss(1., .7, ed); m.gloss = mix(m.gloss, 1., m.eye);
  }
  // the tube nostrils at the snout's tip
  alb = mix(alb, vec3f(.08, .07, .04), ss(MRY_NOS.z * 1.3, MRY_NOS.z * .7, length(vec2f(o.x - MRY_NOS.x, o.y - MRY_NOS.y))));
  // the lips: a little paler along the mouth's line
  let ly = select(MRY_MO.y, MRY_MO.y + (MRY_MO.z - MRY_MO.y) * (o.x - MRY_MO.x) / (.5 - MRY_MO.x), o.x > MRY_MO.x);
  alb = mix(alb, alb * 1.25 + vec3f(.03, .03, .01), ss(.004, .001, abs(o.y - ly)) * ss(MRY_MO.x - .01, MRY_MO.x + .01, o.x));
  m.alb = alb;
  return m;
}
`;

// The den shader: the frame of a den (its axis out of the rocks, its sides), the creature's pose in it (straight back
// into the hollow; its part out bending a little, swaying, its head turning to a diver near it), the dark inside it
// (only the torch lights it well), and its rocks. The kind's part (dkPose, dkSkin) is joined in; the rest is the same
// for every kind.
const DEN_WGSL = (K, D) => DEN_KINDS[K].wgsl(D) + /*wgsl*/`
fn dnH3(p: vec3f) -> vec3f { var q = fract(p * vec3f(.1031, .103, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yxx) * q.zyx); }
struct DnO { @builtin(position) cp: vec4f, @location(0) wp: vec3f, @location(1) n: vec3f, @location(2) op: vec3f,
  @location(3) @interpolate(flat) pt: f32, @location(4) @interpolate(flat) sd: f32, @location(5) @interpolate(flat) P0: vec3f,
  @location(6) @interpolate(flat) Dr: vec4f, @location(7) @interpolate(flat) dp: f32, @location(8) ao: f32 };
// the den's frame: D its axis (out of the rock), S its side, U its up
fn dnFrame(D: vec3f) -> mat3x3f {
  let U0 = select(vec3f(0., 1., 0.), vec3f(0., 0., 1.), abs(D.y) > .95);
  let S = normalize(cross(D, U0)); let U = cross(S, D); return mat3x3f(D, U, S);
}
// a: (mouth x, y, z, length m); b: (axis x, y, z, how far out its snout is, m); c: (its rocks' unit U m, how deep its
// hollow goes m, seed, look: 1 its rocks mirrored, + 2 x their style)
@vertex fn vsDen(@location(0) p: vec3f, @location(1) nn: vec4f, @location(2) a: vec4f, @location(3) b: vec4f, @location(4) c: vec4f) -> DnO {
  var o: DnO;
  let len = a.w; if (len <= 0.) { o.cp = vec4f(0., 0., 2., 1.); return o; }
  let w = nn.w; let pt = select(select(select(select(0, 1, w < .9), 2, w < .7), 3, w < .5), 4, w < .3);   // (0 body above the mouth's line, 1 below it, 2 fins, 3 the mouth's roof, 4 its floor)
  let still = c.z < 0.; let t = select(g.cam.w, 0., still); let sd = abs(c.z); // (a seed below 0: held still (the studio's editor, swim off))
  var l = p; var ln = nn.xyz;
  dkPose(&l, &ln, pt, t, sd);
  let F = dnFrame(b.xyz); let D = F[0]; let U = F[1]; let S = F[2];
  let out = b.w; let s = (.5 - l.x) * len;                       // (how far back from the snout)
  let ax = out - s;                                                // (along the axis from the mouth: + outside)
  // its part out (1.6: calmer): the head lifted a little and held, now and then turning slowly to look about (and
  // towards a diver close by); behind it, a small slow wave along the body (the kind's dkAnim().x)
  // (1.6) a scuba diver (g.dn[0].z: 1, set each frame by denFrame) is watched: from 12 m it turns its head to follow
  // them, fully from 4 m, until they come so close that it hides (denStep); in its hole it still looks out at them
  let cv = g.cam.xyz - a.xyz; let near = ss(12., 4., length(cv)) * step(.5, g.dn[0].z);
  let la = max(dot(cv, D), .3);
  let lk = clamp(vec2f(dot(cv, S), dot(cv, U)) / la, vec2f(-1.), vec2f(1.)) * .55 * near * select(1., 0., still);
  let lx = sin(t * .071 + sd * 23.) * .7 + sin(t * .029 + sd * 5.) * .3;                       // (where it looks: slow)
  let sw = vec2f(.13 * lx * abs(lx), .085 + .025 * sin(t * .13 + sd * 11.)) + lk;
  let e = sat(ax / max(out, .05));
  // (1.6: x3; the head steady over its first few cm, then the wave along the body, and on into its hole: there no wider
  // than the hole has room for (its half width, about .12 of the rock's unit c.x, less the body's own, two thirds of
  // what is left), eased to that from about the middle of the part out, and settling to a third of it past where the
  // hollow begins to bend (.4 of the unit in), as a moray's hidden body lies against the walls)
  let A0 = dkAnim().x * .033 * len;
  let Ain = min(A0, max(0., .12 * c.x - .03 * len) * .65);
  let Aw = select(Ain * (1. - .67 * ss(-.4 * c.x, -.65 * c.x, ax)), mix(Ain, A0, sat(ax / max(out * .5, .05))), ax >= 0.);
  let wv = Aw * sin((s / len) * 11. - t * 1.25 + sd * 20.) * ss(.04 * len, .04 * len + .45 * max(out, .05), s);
  // (its head in its hole, when it is in: turned towards the diver as far as the hole has room for)
  let hf = ss(.3 * len, 0., s) * (1. - e) * step(ax, 0.);
  let room = max(0., .12 * c.x - .03 * len) * .65;
  let off = (S * sw.x + U * sw.y) * out * e * e + S * wv + (S * lk.x + U * lk.y) * room * hf;
  let tn = normalize(D + (S * sw.x + U * sw.y) * 2. * e * step(0., ax) + (S * lk.x + U * lk.y) * .7 * hf);
  let S2 = normalize(S - tn * dot(S, tn)); let U2 = cross(S2, tn);
  let ctr = a.xyz + D * ax + off;
  o.wp = ctr + U2 * l.y * len + S2 * l.z * len;
  o.n = tn * ln.x + U2 * ln.y + S2 * ln.z;
  o.cp = g.vp * vec4f(o.wp, 1.);
  // (its darkness starts where the rock's opening really is: a little out from the mouth's point, .1 of the rock's unit)
  let opn = c.x * .1;
  o.op = l; o.pt = f32(pt); o.sd = sd; o.P0 = a.xyz + D * opn; o.Dr = vec4f(D, c.x); o.dp = c.y + opn; o.ao = 1.;
  return o;
}
// its rocks (their mesh: CAVE_PILE for a unit U, mouth at 0 facing +x; aux: how open each point is), turned to face the
// way the den does, mirrored for some dens (each den's own look)
@vertex fn vsCave(@location(0) p0: vec3f, @location(1) nn: vec4f, @location(2) a: vec4f, @location(3) b: vec4f, @location(4) c: vec4f) -> DnO {
  var o: DnO;
  if (a.w <= 0.) { o.cp = vec4f(0., 0., 2., 1.); return o; }
  let mr = select(1., -1., fract(c.w * .5) > .25);
  let p = vec3f(p0.x, p0.y, p0.z * mr); let ln = vec3f(nn.x, nn.y, nn.z * mr);
  let F = dnFrame(b.xyz); let D = F[0]; let U = F[1]; let S = F[2];
  o.wp = a.xyz + (D * p.x + U * p.y + S * p.z) * c.x;
  o.n = normalize(D * ln.x + U * ln.y + S * ln.z);
  o.cp = g.vp * vec4f(o.wp, 1.);
  o.op = p; o.pt = floor(c.w * .5); o.sd = abs(c.z); o.P0 = a.xyz; o.Dr = vec4f(D, c.x); o.dp = c.y; o.ao = max(nn.w, 0.);
  return o;
}
// light reaching a point in the hollow: less the deeper in, and the narrower it is there (the torch's own, coming in
// with the view, much less so)
fn dnDark(ax: f32, r: f32) -> f32 { return select(1., exp(ax / max(r * .9, .02)) * .93 + .015, ax < 0.); }
// value noise and a little of it at several scales (the rocks' crusts and stains)
fn dnV(p: vec3f) -> f32 {
  let i = floor(p); let f = fract(p); let u = f * f * (3. - 2. * f);
  let a = dnH3(i).x; let b = dnH3(i + vec3f(1., 0., 0.)).x; let c = dnH3(i + vec3f(0., 1., 0.)).x; let d = dnH3(i + vec3f(1., 1., 0.)).x;
  let e = dnH3(i + vec3f(0., 0., 1.)).x; let f2 = dnH3(i + vec3f(1., 0., 1.)).x; let g2 = dnH3(i + vec3f(0., 1., 1.)).x; let h = dnH3(i + vec3f(1., 1., 1.)).x;
  return mix(mix(mix(a, b, u.x), mix(c, d, u.x), u.y), mix(mix(e, f2, u.x), mix(g2, h, u.x), u.y), u.z);
}
fn dnF(p: vec3f) -> f32 { return dnV(p) * .55 + dnV(p * 2.3 + 7.1) * .3 + dnV(p * 5.1 + 3.3) * .15; }
fn dnLight(wp: vec3f, n0: vec3f, alb: vec3f, gloss: f32, eye: f32, dk: f32, sh: f32, mt: f32) -> vec3f {
  let V = normalize(g.cam.xyz - wp); var n = n0;
  let z = zone(wp); let dist = length(wp - g.cam.xyz);
  // (lit as the reef round it is: the sun cut by its shadow map; the water's light by how open the spot is, from the
  // light volume (as the reef's rock: near and further out along its normal))
  // (far from the reef, past both (as the studio's spot, out at sea): open water, in the sun, as the reef's rock does)
  let far = max(abs(wp.x), abs(wp.z)) > 400.;
  let v1 = select(vol(wp + n * 1.5), vec4f(1.), far); let v2 = select(vol(wp + n * 4.5), vec4f(1.), far); let skyo = v1.g;
  let ao = sat((v1.r - .5) * 8.) * .55 + sat((v2.r - .5) * 2.7) * .45;
  let ca = caus(wp, dist); let L = g.sun.xyz; let E = sunE(wp.y, z) * select(shadow4(wp + n * .35), 1., far);
  let ndl = dot(n, L); let ndv = max(dot(n, V), .001); let R = reflect(-V, n);
  let fillN = vec3f(n.x, n.y * .7 + .2, n.z);
  var c = alb * (E * sat(ndl) * (.3 + ca * .7) + (amb(wp, fillN, skyo, z) * .85 + side(wp, n, sat((v2.r - .5) * 2.7), z) * .4 + fogIn(wp, n, 40., z, L) * (.65 + .35 * skyo) * 1.2) * ao) * dk;
  // (1.6) its sheen: the water seen in its skin at a glancing angle, added over its colour as the reef fish's (it no
  // longer takes the colour's place, so it does not darken as it turns), shaded as its spot is; metal: tinted by it
  let rc = mix(vec3f(1.), alb * 3., sat(mt * .5)) * (1. + mt * .3);
  let gr = pow(1. - ndv, 3.);
  c += (amb(wp, R, skyo, z) + fogIn(wp, R, 40., z, L)) * gr * (.15 + gloss * .4) * sh * rc * ao * dk;
  let rl = sat(dot(R, L)); let Fr = .04 + .3 * gr;
  c += E * (pow(rl, mix(30., 220., gloss)) * mix(.6, 4., gloss) * Fr * rc + pow(rl, 900.) * 25. * Fr * eye) * step(0., ndl) * dk;
  let TE = torch(wp); let TL = tdir(wp); let rt = sat(dot(R, TL));
  c += TE * (alb * sat(dot(n, TL)) + pow(rt, mix(30., 220., gloss)) * mix(.6, 4., gloss) * (.04 + Fr) + pow(rt, 600.) * 12. * eye);
  return fog(c, wp, z);
}
@fragment fn fsDen(i: DnO, @builtin(front_facing) ff0: bool) -> @location(0) vec4f {
  let ff = ff0 != (g.mis.w == 1.);
  let ax = dot(i.wp - i.P0, i.Dr.xyz); if (ax < -i.dp) { discard; }   // (the rest of it, past the hollow's back: in the rock)
  let pt = i32(i.pt + .5);
  var n = normalize(i.n); let V = normalize(g.cam.xyz - i.wp);
  // (the body's far side seen through the open jaw: the inside of the mouth; the fins: turned to the side seen)
  let inside = pt != 2 && !ff;
  if (pt == 2 || inside) { n = select(n, -n, dot(n, V) < 0.); }
  var m = dkSkin(i.op, normalize(i.n), pt, i.sd, inside);
  // (1.6) this one's own colours, its wear and dirt, its look by part (the kind's dkLook)
  let lk = dkLook(m, i.op, pt, i.sd, inside, length(i.wp - g.cam.xyz)); m = lk.m;
  n = normalize(n + lk.dn * (1. - abs(dot(n, lk.dn))));
  let dk = dnDark(ax, i.Dr.w * .12) * select(1., .25, inside);
  return vec4f(fin(dnLight(i.wp, n, m.alb, m.gloss, m.eye, dk, lk.sh, lk.mt)).rgb, 1.);
}
// its rock: shaded as the reef's own (shaders.js fsS), its grain continuing theirs (the same detail textures, in the
// world, from three sides, and their bump): style 0 grown over (fallen rocks: the reef's limestone, its beds, coralline
// crusts and turf; a coral head: the reef's massive corals, their maze of ridges), 1 bare (the slope's bare rock,
// grey-brown); dark where shut in (its darkness, worked out once: ao), the hollow darkest
struct DnT { h: f32, c: f32, n: vec3f };
fn dnTri(p: vec3f, n: vec3f, s: f32) -> DnT {
  var w = pow(abs(n), vec3f(4.)); w /= (w.x + w.y + w.z);
  let x = textureSample(tD, sR, p.zy * s); let y = textureSample(tD, sR, p.xz * s); let z = textureSample(tD, sR, p.xy * s);
  var o: DnT;
  o.h = x.b * w.x + y.b * w.y + z.b * w.z;
  o.c = x.a * w.x + y.a * w.y + z.a * w.z;
  let a = x.rg * 2. - 1.; let b = y.rg * 2. - 1.; let c = z.rg * 2. - 1.;
  o.n = vec3f(0., a.y, a.x) * w.x + vec3f(b.x, 0., b.y) * w.y + vec3f(c.x, c.y, 0.) * w.z;
  return o;
}
@fragment fn fsCave(i: DnO) -> @location(0) vec4f {
  let n0 = normalize(i.n); let p = i.wp; let dist = length(p - g.cam.xyz);
  let A = dnTri(p, n0, .1); let B = dnTri(p, n0, .43); let C = dnTri(p, n0, 1.9); let F = dnTri(p, n0, 6.7); let fk = ss(10., 1.5, dist);
  let big = textureSample(tD, sR, p.xz * .013 + p.y * .021).a;
  let big2 = textureSample(tD, sR, p.zx * .031 + p.y * .043 + .37).a;
  let hgt = A.h * .5 + B.h * .35 + C.h * .15;
  let sty = i.pt - 2. * floor(i.pt * .5); let frm = floor(i.pt * .5); // (its look: 0 grown over, 1 bare; its form: 0 a coral head, 1 fallen rocks)
  var alb: vec3f; var bump = 1.7; var sgro = 0.; var gloss = .1;
  if (sty < .5 && frm < .5) {
    // a massive coral (as the reef's: domes with a maze of ridges, the contour lines of the detail's height)
    let hue = fract(i.sd * 3.17);
    alb = mix(vec3f(.50, .42, .13), vec3f(.52, .38, .24), fract(hue * 5.));
    if (hue > .45) { alb = vec3f(.22, .40, .22); }
    if (hue > .65) { alb = vec3f(.42, .30, .14); }
    if (hue > .85) { alb = vec3f(.30, .44, .56); }
    let mz = abs(fract((B.h * .6 + C.h * .4) * 9. + i.sd) - .5) * 2.;
    alb *= (.42 + .8 * ss(.1, .75, mz)) * (.7 + .5 * A.h);
    alb = mix(alb, vec3f(.9, .95, .7) * alb * 2.2, ss(.75, 1., mz) * .5);
    // (where it is old: grey dead patches, crusts and turf, as the reef's rock)
    let dead = ss(.5, .62, big2 * .7 + A.c * .4);
    alb = mix(alb, vec3f(.34, .31, .27) * (.5 + 1.1 * A.c) * (.7 + .6 * B.h), dead * .8);
    alb = mix(alb, vec3f(.05, .16, .07), dead * ss(-.1, .6, n0.y) * ss(.3, .52, B.c * .55 + big * .5) * .7);
    sgro = (mz - .5) * .8 * (1. - dead); gloss = .3; bump = .9;
  } else {
    // the reef's limestone (bare: the slope's rock, grey-brown, nothing growing on it)
    let bare = f32(sty > .5);
    let st = p.y * .55 + A.h * 1.6 + big * 5. + big2 * 3.;
    let bed = hs(floor(st)); let sf = fract(st);
    alb = mix(vec3f(.15, .145, .14), vec3f(.42, .37, .29), sat(A.c * 1.5 - .25));
    alb = mix(alb, mix(vec3f(.30, .21, .12), vec3f(.24, .25, .17), bed), ss(.42, .66, big) * .6);
    alb *= mix(.76, 1.15, bed) * (1. - .4 * ss(.12, .0, sf) * (1. - abs(n0.y)));
    let enc = ss(.44, .58, big2 * .6 + B.c * .5) * ss(.3, .6, hgt);
    let ecol = mix(mix(vec3f(.50, .13, .22), vec3f(.46, .30, .09), ss(.42, .58, A.c)), vec3f(.34, .20, .46), ss(.55, .7, big));
    alb = mix(alb, ecol * (.5 + .8 * B.h), enc * .8 * (1. - bare));
    alb = mix(alb, vec3f(.34, .31, .27) * (.5 + 1.1 * A.c) * (.7 + .6 * B.h), bare * .85);
    alb = mix(alb, vec3f(.62, .60, .54) * (.5 + .7 * C.h), ss(.60, .70, B.c * .6 + C.c * .5) * .5);
    let alg = ss(-.1, .6, n0.y) * ss(.3, .52, B.c * .55 + big * .5);
    alb = mix(alb, vec3f(.05, .16, .07), alg * .7 * (1. - bare));
    sgro = -ss(.14, .0, sf) * (1. - abs(n0.y)) * 1.2;
  }
  alb *= (.22 + 1.3 * hgt) * mix(1., .62 + .76 * F.h, fk);
  let n = normalize(n0 + (A.n * .85 + B.n * .65 + C.n * .45 * ss(60., 12., dist) + F.n * .5 * fk) * bump + vec3f(0., sgro * .5, 0.));
  let ao = i.ao; let dk = ao * ao * .97 + .03;
  return vec4f(fin(dnLight(i.wp, n, alb, gloss, 0., dk, 1., 0.)).rgb, 1.);
}
`;

// How each den's creature moves in its hole, each frame: out to its rest (outK of its length, x its mood of the moment:
// see below), back in fast when a diver comes within shy x its length, out again slowly once the
// diver has gone and it has waited. S: { out, wait } per den (kept from frame to frame). Returns how far out (m).
function denStep(S, d, K, dt, t, cx, cy, cz) {
  const L = d.len, dx = cx - d.P[0], dy = cy - d.P[1], dz = cz - d.P[2], dist = Math.hypot(dx, dy, dz);
  // (1.6) its mood: every 15 to 60 s (sooner, and further from its usual, the more restless it is: its den's restless,
  // else its kind's anim.restless) it settles on how far out it would be: now and then only its head, now and then
  // half its body, mostly about its usual; it moves there slowly
  const rs = Math.max(0, d.restless ?? ((K.spec.anim && K.spec.anim.restless) ?? 1));
  if (S.f == null) { S.f = 1; S.ft = 1; S.next = t + 4 + Math.random() * 20; }
  if (t >= S.next || t < S.next - 120) {
    const u = Math.random(), f = u < 0.15 ? 0.35 : u < 0.4 ? 1.3 + Math.random() * 0.45 : u < 0.5 ? 0.6 : 0.8 + Math.random() * 0.35;
    S.ft = Math.max(0.2, 1 + (f - 1) * Math.min(rs, 2)); S.next = t + (15 + Math.random() * 45) / Math.max(rs, 0.25);
  }
  S.f += (S.ft - S.f) * Math.min(1, dt * 0.12);
  const rest = Math.min(L * 0.6, L * (d.outK ?? K.outK) * S.f * (1 + 0.04 * Math.sin(t * 0.13 + d.seed * 31)));
  const shy = L * (d.shy ?? K.shy);
  if (dist < shy) S.wait = d.wait ?? K.wait;
  else S.wait = Math.max(0, S.wait - dt);
  const tgt = S.wait > 0 ? -(K.hide ?? 0.15) * L : rest;
  const v = tgt < S.out ? K.back : K.out;
  S.out += Math.max(-v * dt, Math.min(v * dt, tgt - S.out));
  return S.out;
}
// ==== END DEN CREATURES ====
