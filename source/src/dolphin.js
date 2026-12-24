// The spinner dolphin (Stenella longirostris): from dolphin_studio.html (its mesh, shader and swim / jump maths, as
// built there); the pod's behaviour is main.js's (dolphins()). The shader is compiled after W_SURF (it uses its sky()).
/* ==== BEGIN SPINNER DOLPHIN GEOMETRY (JS) ==== */
// buildSpinnerDolphin(M, low) -> instance of M (the simulation's mesh builder class, `m0` in index.html).
// Uses only: new M(), m.v(x,y,z,aux), m.tri(a,b,c), m.quad(a,b,c,d), m.p (flat position array), and wraps m.build.
// Model space: length 1 along x, fluke tips at x=-0.5, beak tip at x=+0.5, y up, z = the animal's right side.
// Proportions measured on the reference renders (side, top, bottom, front) of a spinner dolphin (Stenella longirostris).
// aux per vertex -> part in the shader (part = round(aux*4)):
//   1.00 body (4) · 0.25 flukes (1) · 0.40..0.60 flippers (2) · 0.75 dorsal fin (3)
//   Flipper vertices carry aux 0.40..0.60: (aux-.4)/.2 is how much of the flipper's flap the vertex follows
//   (0 at the root on the body, 1 past the hinge). dlpFlap() in the WGSL uses it; the hinge sits outside the body.
// Fin roots are flared and lie flush on the body; their normals are blended into the body's (build() is wrapped for that).
// DLK: the spinner dolphin's shape as numbers, keyed on t = x + 0.5 (0 the flukes' tips, 1 the beak's tip), the
// studio's creature editor edits them and buildSpinnerDolphin reads them. H: half height [t, h]; C: the centre line
// [t, y]; W: half width [t, w]; eye: at t, s (its height in the section, -1 belly .. 1 back), r its lid's radius (the
// shader's DLE); dorsal: its leading and trailing edges' roots (t), the apex's t and height; flipper: root (t, s),
// direction, length; fluke: span, dt (the flukes moved along). (The shader's body tables DLP_T, DLP_C, DLP_H are a
// coarser copy of H and C.)
const DLK = {
  eye: { t: 0.865, s: 0.05, r: 0.0066 },
  H: [[.05, .007], [.08, .0095], [.11, .013], [.16, .022], [.21, .032], [.26, .043], [.31, .052], [.36, .061], [.41, .067], [.46, .074],
    [.51, .080], [.565, .085], [.615, .085], [.665, .079], [.715, .072], [.77, .065], [.82, .054], [.87, .039], [.89, .032], [.905, .025], [.92, .0185],
    [.94, .0138], [.96, .0115], [.98, .0085], [.995, .005]],
  C: [[.05, -.031], [.11, -.029], [.16, -.021], [.21, -.014], [.26, -.009], [.31, -.005], [.36, .001], [.41, .007], [.46, .012], [.51, .014],
    [.565, .013], [.615, .011], [.665, .007], [.715, .002], [.77, -.002], [.82, -.005], [.87, -.010], [.92, -.017], [.96, -.021], [1, -.024]],
  W: [[.05, .0055], [.08, .008], [.11, .0115], [.14, .0165], [.17, .0225], [.23, .0325], [.32, .044], [.41, .052], [.50, .060], [.59, .0645],
    [.68, .0645], [.77, .058], [.815, .0535], [.86, .0465], [.885, .039], [.903, .029], [.92, .0175], [.937, .0122], [.96, .0098], [.98, .0075], [.995, .0045]],
  dorsal: { le: 0.615, te: 0.493, apex: 0.512, h: 0.09 },
  flipper: { t: 0.8, s: -0.42, dir: [-0.84, -0.46, 0.29], len: 0.152 },
  fluke: { span: 0.122, dt: 0 },
  // the mouth line: its height in the section (-1 belly .. +1 back) at the beak's tip (at t1) and at the gape's corner (t0
  // and behind); crease: how deep the groove between the jaws is cut, full: how much fuller the lower jaw is (of the width)
  mouth: { tip: -0.08, corner: -0.32, t0: 0.885, t1: 0.995, crease: 0.1, full: 0.03 },
};
function buildSpinnerDolphin(M, low, D = DLK) {
  const m = new M();
  const { sin, cos, sqrt, abs, exp, pow, PI, max, min } = Math;
  const TAU = PI * 2, sgn = Math.sign;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const P = i => [m.p[3 * i], m.p[3 * i + 1], m.p[3 * i + 2]];
  const triN = (a, b, c) => { const A = P(a); return crs(sub(P(b), A), sub(P(c), A)); };
  const skin = (R, wrap, pi, pj, dir) => {
    const n = R[0].length, a = R[pi][pj], b = R[pi + 1][pj], c = R[pi + 1][(pj + 1) % n];
    const flip = dot(triN(a, b, c), dir) < 0;
    for (let i = 0; i < R.length - 1; i++)
      for (let j = 0; j < (wrap ? n : n - 1); j++) {
        const A = R[i][j], B = R[i + 1][j], C = R[i + 1][(j + 1) % n], D = R[i][(j + 1) % n];
        flip ? m.quad(A, D, C, B) : m.quad(A, B, C, D);
      }
  };
  const fan = (ctr, ring, dir) => {
    const n = ring.length, flip = dot(triN(ctr, ring[0], ring[1]), dir) < 0;
    for (let j = 0; j < n; j++) flip ? m.tri(ctr, ring[(j + 1) % n], ring[j]) : m.tri(ctr, ring[j], ring[(j + 1) % n]);
  };
  const cr = (K, x) => { // monotone cubic (Fritsch-Carlson) through [x, value] keys: smooth, never overshoots (no bumps)
    const n = K.length;
    if (x <= K[0][0]) return K[0][1];
    if (x >= K[n - 1][0]) return K[n - 1][1];
    let i = 0; while (x > K[i + 1][0]) i++;
    const sl = j => (K[j + 1][1] - K[j][1]) / (K[j + 1][0] - K[j][0]);
    const tan = j => {
      if (j === 0) return sl(0);
      if (j === n - 1) return sl(n - 2);
      const a = sl(j - 1), b = sl(j);
      if (a * b <= 0) return 0;
      const wa = 2 * (K[j + 1][0] - K[j][0]) + (K[j][0] - K[j - 1][0]), wb = (K[j + 1][0] - K[j][0]) + 2 * (K[j][0] - K[j - 1][0]);
      return (wa + wb) / (wa / a + wb / b);
    };
    const h = K[i + 1][0] - K[i][0], t = (x - K[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * K[i][1] + (t3 - 2 * t2 + t) * h * tan(i) + (-2 * t3 + 3 * t2) * K[i + 1][1] + (t3 - t2) * h * tan(i + 1);
  };

  // ---------------- body profile, keyed on t = x + 0.5 (0 fluke tips, 1 beak tip) ----------------
  // half height H, centre line C (the beak sits low), half width W
  const srt = (L) => L.slice().sort((a, b) => a[0] - b[0]);
  const H = srt(D.H), C = srt(D.C), W = srt(D.W);
  const T0 = 0.045, T1 = 1.0;
  // mouth: the crease between the jaws runs from the beak tip back to the gape just below/behind the eye
  const MO = D.mouth, mouthS = t => mix(MO.tip, MO.corner, sst(MO.t1, MO.t0, t)); // section height (-1 belly .. +1 back) of the mouth line
  const prof = t => {
    let h = cr(H, t), c = cr(C, t), w = cr(W, t), k = 1;
    if (t > 0.985) k = sqrt(max(0, 1 - ((t - 0.985) / (T1 - 0.985)) ** 2));
    if (t < 0.07) k = sqrt(max(0, 1 - ((t - 0.07) / (T0 - 0.07)) ** 2));
    return [h * k, c, w * k];
  };
  // cross-section exponents: keeled tail stock (pointed top and bottom), full round belly, round head
  const eTop = t => mix(1.45, 2.05, sst(0.18, 0.4, t));
  const eBot = t => mix(1.5, 2.25, sst(0.2, 0.45, t)) - 0.15 * sst(0.85, 0.95, t);
  const surf = (t, th) => {
    const [h, c, w] = prof(t), cs = cos(th), s = sin(th), e = s > 0 ? eTop(t) : eBot(t);
    let z = w * sgn(cs) * pow(abs(cs), 2 / e);
    const sy = sgn(s) * pow(abs(s), 2 / e);
    let y = c + h * sy;
    // mouth crease: a fine groove between the jaws along the beak, the lower jaw a touch fuller
    const wm = sst(MO.t0 - 0.005, MO.t0 + 0.015, t) * sst(0.999, 0.99, t);
    if (wm > 0) {
      const d = (sy - mouthS(t)) * h, g = exp(-((d / 0.0016) ** 2)), lower = sst(0.001, -0.001, d);
      z *= 1 - wm * (MO.crease * g - MO.full * lower);
    }
    { // eye socket: a soft bulge around the eye
      const dt = (t - D.eye.t) / (0.011 * D.eye.r / 0.0066), dy = (sy - D.eye.s) / 0.22, g = exp(-(dt * dt + dy * dy));
      z *= 1 + 0.06 * g;
    }
    return [t - 0.5, y, z];
  };

  // ---------------- body loft ----------------
  const NR = low ? 96 : 190, NS = low ? 32 : 56, rings = [];
  for (let i = 0; i < NR; i++) {
    const u = (i + 0.5) / NR, t = T0 + (T1 - T0) * (0.5 - 0.5 * cos(PI * u));
    const r = [];
    for (let j = 0; j < NS; j++) r.push(m.v(...surf(t, (j / NS) * TAU), 1));
    rings.push(r);
  }
  skin(rings, true, NR >> 1, NS >> 2, [0, 1, 0]);
  fan(m.v(T0 - 0.5, prof(T0)[1], 0, 1), rings[0], [-1, 0, 0]);
  fan(m.v(T1 - 0.5 + 0.0005, prof(T1)[1], 0, 1), rings[NR - 1], [1, 0, 0]);

  const surfN = (t, th) => {
    const p = surf(t, th), a = sub(surf(t + 1e-4, th), surf(t - 1e-4, th)), b = sub(surf(t, th + 1e-3), surf(t, th - 1e-3));
    let n = nrm(crs(a, b));
    if (dot(n, sub(p, [t - 0.5, prof(t)[1], 0])) < 0) n = n.map(v => -v);
    return [p, n];
  };
  // body surface point in the same cross-section and direction from the axis as p, + its normal
  const onBody = p => {
    const t = p[0] + 0.5, [h, c, w] = prof(t), zc = p[2] / w, ys = (p[1] - c) / h;
    const e = ys > 0 ? eTop(t) : eBot(t);
    return surfN(t, Math.atan2(sgn(ys) * pow(abs(ys), e / 2), sgn(zc) * pow(abs(zc), e / 2)));
  };
  const thetaAtS = (t, sy, side) => { // angle of the section point at height sy (-1..1) on side +1/-1
    const e = sy > 0 ? eTop(t) : eBot(t), s = sgn(sy) * pow(abs(sy), e / 2), th = Math.asin(clamp(s, -1, 1));
    return side > 0 ? th : PI - th;
  };
  const NB = new Map(); // vertex index -> [body normal, blend weight]

  // ---------------- generic wing (flippers, flukes, dorsal fin) ----------------
  // f(u) -> {o: chord-centre point, c: unit chord dir towards the leading edge, t: unit thickness dir, le, te, th}
  // uf > 0: the part u < uf is a fillet that bends onto the body surface (flush root, blended normals).
  const wing = (nu, nv, f, apex, aux, uf = 0) => {
    const R = [], ax = typeof aux == 'function' ? aux : () => aux;
    for (let i = 0; i <= nu; i++) {
      const u = i / nu, F = f(u), ring = [], w = uf ? sst(0, uf, u) : 1;
      for (let j = 0; j < nv; j++) {
        const q = (j / nv) * TAU, X = cos(q), Y = sin(q);
        const al = X > 0 ? X * F.le : X * F.te, tk = Y * F.th * (X > 0 ? pow(1 - pow(X, 6), 0.5) * 0.3 + 0.7 * sqrt(1 - X * X) : pow(1 + X, 0.8));
        let p = [F.o[0] + F.c[0] * al + F.t[0] * tk, F.o[1] + F.c[1] * al + F.t[1] * tk, F.o[2] + F.c[2] * al + F.t[2] * tk];
        let nb = null;
        if (w < 1) {
          const [pb, n] = onBody(p);
          const off = mix(-0.0004, 0.0005, sst(0, 0.3 * uf, u));
          p = [0, 1, 2].map(k => mix(pb[k] + n[k] * off, p[k], w));
          nb = [n, 1 - sst(0, uf * 0.9, u)];
        }
        const id = m.v(p[0], p[1], p[2], ax(u));
        if (nb) NB.set(id, nb);
        ring.push(id);
      }
      R.push(ring);
    }
    skin(R, true, nu >> 1, nv >> 2, f(0.5).t);
    fan(m.v(apex[0], apex[1], apex[2], ax(1)), R[nu], sub(apex, f(0.92).o));
  };

  // dorsal fin: tall, nearly upright triangle; leading edge sweeps back to the apex, trailing edge slightly concave
  {
    const tLE = D.dorsal.le, tTE = D.dorsal.te, tAp = D.dorsal.apex, HT = D.dorsal.h;
    const back = t => { const [h, c] = prof(t); return c + h; };
    const f = u => {
      const uu = u * 0.985;
      const le = mix(tLE, tAp + 0.004, pow(uu, 1.2));                        // leading edge t, slightly convex
      const te = mix(tTE, tAp - 0.002, uu) + 0.016 * sin(PI * pow(uu, 0.8)) * (1 - 0.3 * uu); // trailing edge t, concave (hollowed forward)
      const y = mix(back((le + te) / 2) - 0.006, back(0.55) + HT, uu);
      const mid = (le + te) / 2;
      return { o: [mid - 0.5, y, 0], c: [1, 0, 0], t: [0, 0, 1], le: (le - te) / 2, te: (le - te) / 2, th: mix(0.0135, 0.0022, pow(uu, 0.75)) };
    };
    wing(low ? 14 : 24, low ? 10 : 16, f, [tAp - 0.5 + 0.001, prof(0.55)[1] + prof(0.55)[0] + HT + 0.002, 0], 0.75, 0.22);
  }

  // flippers: from the lower flank just behind and below the eye, swept back, down and a little out;
  // curved leading edge, pointed-round tip, dark (colour in the shader)
  const FLIP = { t: D.flipper.t, s: D.flipper.s, dir: nrm(D.flipper.dir), L: D.flipper.len };
  for (const sd of [1, -1]) {
    const S0 = surf(FLIP.t, thetaAtS(FLIP.t, FLIP.s, 1));
    const root = [S0[0], S0[1], S0[2] * sd], dir = [FLIP.dir[0], FLIP.dir[1], FLIP.dir[2] * sd], L = FLIP.L;
    const spine = u => [root[0] + dir[0] * u * L - 0.03 * u * u, root[1] + dir[1] * u * L - 0.01 * u * u, root[2] + dir[2] * u * L];
    const f = u => {
      u *= 0.985;
      const o = spine(u), tg = nrm(sub(spine(u + 0.01), spine(u - 0.01)));
      const c = nrm(sub([1, 0, 0.0], tg.map(v => v * tg[0])));
      let t = nrm(crs(tg, c)); if (t[1] < 0) t = t.map(v => -v);
      // slender, curved, pointed: widest a third of the way out, the tip swept back
      const tipK = u > 0.6 ? sqrt(max(0, 1 - ((u - 0.6) / 0.39) ** 2)) : 1;   // elliptical end: a rounded tip
      const ch = (0.034 + 0.010 * sin(PI * min(u / 0.6, 1)) - 0.005 * sst(0.1, 0.0, u)) * tipK;
      return { o, c, t, le: ch * (0.4 + 0.15 * u), te: ch * (0.6 - 0.15 * u), th: (0.0055 * pow(1 - 0.85 * u, 1.6) + 0.0007) * (0.5 + 0.5 * sqrt(tipK)) };   // half as thick, thinning steadily from the root to the tip
    };
    const e = spine(1);
    wing(low ? 26 : 44, low ? 12 : 20, f, [e[0] - 0.003, e[1] - 0.001, e[2]], u => 0.4 + 0.2 * sst(0.04, 0.17, u), 0.13);
    if (sd > 0) buildSpinnerDolphin.flipRoot = root, buildSpinnerDolphin.flipHinge = spine(0.11), buildSpinnerDolphin.flipDir = dir;
  }

  // flukes: swept, pointed tips, concave trailing edge with a small median notch
  const SPAN = D.fluke.span, FDT = D.fluke.dt;
  const tLE = s => FDT + 0.105 - 0.083 * pow(s, 1.25);
  const tTE = s => FDT + 0.046 - 0.038 * pow(s, 1.7) + 0.006 * exp(-((s / 0.05) ** 2));
  for (const sd of [1, -1]) {
    const f = s => {
      s *= 0.99;
      const tl = tLE(s), tt = tTE(s), to = tl - 0.38 * (tl - tt), c = prof(0.07)[1];
      return { o: [to - 0.5, c + 0.004 * s * s, sd * s * SPAN], c: [1, 0, 0], t: [0, 1, 0], le: tl - to, te: to - tt, th: 0.0085 * pow(1 - s, 0.85) + 0.0012 };
    };
    wing(low ? 22 : 36, low ? 10 : 14, f, [(tLE(1) + tTE(1)) / 2 - 0.5 - 0.004, prof(0.07)[1] + 0.004, sd * SPAN * 1.006], 0.25);
  }

  const build = m.build;
  m.build = function (t) { // blend fin-root normals into the body's, so fins and body read as one surface
    let k = 0;
    return build.call(this, (x, y, z, nx, ny, nz) => {
      let r = t ? t(x, y, z, nx, ny, nz) : [nx, ny, nz];
      const b = NB.get(k++);
      if (b) { const l = Math.hypot(r[0], r[1], r[2]) || 1; r = [0, 1, 2].map(i => mix(r[i] / l, b[0][i], b[1])); }
      return r;
    });
  };
  return m;
}
/* ==== END SPINNER DOLPHIN GEOMETRY (JS) ==== */

// the shader's mouth line (DLK.mouth): tip and corner height in the section, the corner's t, the tip's t
const dlmConst = (M) => `const DLM = vec4f(${M.tip}, ${M.corner}, ${M.t0}, ${M.t1});`; // (no comment in the WGSL: the game's is on one line)
const DLP_WGSL = /*wgsl*/`
// ==== BEGIN SPINNER DOLPHIN (WGSL) ====
// Own pipeline: vsDolphin + fsDolphin. Needs from index.html's shared header (vt): the uniform g, ss, sat, TAU, zone, vol,
// caus, sunE, amb, side, torch, tdir, fog, fin, shadow1. Nothing else in index.html's shaders is touched.
// Mesh: buildSpinnerDolphin() (model length 1, x tail -> beak, y up, z right side). Parts: 4 body, 1 flukes, 2 flippers, 3 dorsal.
// Instance (3 x vec4, the game's 48-byte instance layout, locations 2..4), written by JS every frame:
//   a = (position xyz in metres, body length in metres rounded to mm + seed*0.0009; <= 0 hides it)
//       the seed (0..1, hidden in the sub-millimetre part, DLP.pack does it) gives every dolphin its own skin
//   b = (forward unit vector xyz = where the beak points, roll in radians about it)
//   c = (stroke phase in radians, stroke amplitude 0..1.4, vertical body arc, sideways body arc)
//       arcs are curvatures in 1/body-length: + vertical = beak and flukes up (back hollow), + sideways = bends to the right side
struct DlpO {
  @builtin(position) cp: vec4f,
  @location(0) wp: vec3f,
  @location(1) n: vec3f,
  @location(2) op: vec3f,
  @location(3) on: vec3f,
  @location(4) lt: f32,
  @location(5) @interpolate(flat) pt: f32,
  @location(6) @interpolate(flat) sd: f32,
};
const DLE = vec3f(${DLK.eye.t}, ${DLK.eye.s}, ${DLK.eye.r / 0.0066}); // the eye: t, its height in the section, size (DLK.eye)
fn dlpHash(p: vec3f) -> f32 { var q = fract(p * vec3f(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
fn dlpNoise(p: vec3f) -> f32 {
  let i = floor(p); let f = fract(p); let u = f * f * (3. - 2. * f);
  return mix(mix(mix(dlpHash(i), dlpHash(i + vec3f(1., 0., 0.)), u.x), mix(dlpHash(i + vec3f(0., 1., 0.)), dlpHash(i + vec3f(1., 1., 0.)), u.x), u.y),
             mix(mix(dlpHash(i + vec3f(0., 0., 1.)), dlpHash(i + vec3f(1., 0., 1.)), u.x), mix(dlpHash(i + vec3f(0., 1., 1.)), dlpHash(i + vec3f(1., 1., 1.)), u.x), u.y), u.z);
}
// body section along t = x + .5: centre line and half height (same keys as the mesh, linear here)
const DLP_T = array<f32, 16>(.05, .11, .16, .21, .26, .36, .46, .565, .665, .77, .82, .87, .905, .94, .96, 1.);
const DLP_C = array<f32, 16>(-.031, -.029, -.021, -.014, -.009, .001, .012, .013, .007, -.002, -.005, -.010, -.0145, -.0188, -.021, -.024);
const DLP_H = array<f32, 16>(.007, .013, .022, .032, .043, .061, .074, .085, .079, .065, .054, .039, .025, .0138, .0115, .004);
${dlmConst(DLK.mouth)}
fn dlpSec(t: f32) -> vec2f {
  var r = vec2f(DLP_C[0], DLP_H[0]);
  for (var i = 0; i < 15; i++) {
    let a = DLP_T[i]; let b = DLP_T[i + 1];
    if (t >= a) { let k = sat((t - a) / (b - a)); r = vec2f(mix(DLP_C[i], DLP_C[i + 1], k), mix(DLP_H[i], DLP_H[i + 1], k)); }
  }
  return r;
}
// ---------------- animation ----------------
// up-and-down stroke: the flukes do the work, the head heaves a little; the wave runs back along the body
fn dlpWave(x: f32, ph: f32, amp: f32) -> f32 {
  let env = .009 + .088 * pow(ss(.2, -.5, x), 1.4);
  return amp * env * sin(ph - 3.3 * (.2 - x));
}
// point on a circular arc of curvature k at arclength x (x along, y across), and the arc's angle
fn dlpArc(x: f32, k: f32) -> vec3f {
  if (abs(k) < 1e-3) { return vec3f(x, .5 * k * x * x, k * x); }
  let a = k * x;
  return vec3f(sin(a) / k, (1. - cos(a)) / k, a);
}
fn dlpRot(v: vec2f, a: f32) -> vec2f { let c = cos(a); let s = sin(a); return vec2f(v.x * c - v.y * s, v.x * s + v.y * c); }
// flippers: one hinge per side, just outside the body (aux .4..6 = how much a vertex follows), lift = + raises the tips
fn dlpFlap(l: ptr<function, vec3f>, ln: ptr<function, vec3f>, aux: f32, lift: f32, pitch: f32) {
  let w = sat((aux - .4) / .2);
  if (w <= 0.) { return; }
  let sd = sign((*l).z);
  let h = vec3f(.2856, -.0363, .0563 * sd);
  // lift: about the body's long axis; pitch: about the side axis (leading edge up / down)
  var q = *l - h; var n = *ln;
  let la = lift * w * sd;
  let yz = dlpRot(vec2f(q.z, q.y), la); q = vec3f(q.x, yz.y, yz.x);
  let nyz = dlpRot(vec2f(n.z, n.y), la); n = vec3f(n.x, nyz.y, nyz.x);
  let xy = dlpRot(q.xy, pitch * w); q = vec3f(xy, q.z);
  let nxy = dlpRot(n.xy, pitch * w); n = vec3f(nxy, n.z);
  *l = h + q; *ln = n;
}
@vertex fn vsDolphin(@location(0) p: vec3f, @location(1) nn: vec4f, @location(2) a: vec4f, @location(3) b: vec4f, @location(4) c: vec4f) -> DlpO {
  var o: DlpO;
  let Ls = a.w;
  if (Ls <= 0. || distance(a.xyz, g.cam.xyz) > 300. + Ls) { o.cp = vec4f(0., 0., 2., 1.); return o; }
  let part = i32(nn.w * 4. + .5);
  let ph = c.x; let amp = c.y; let kv = c.z; let kh = c.w;
  var l = p; var ln = nn.xyz;
  // one of a kind (bvM, shaders.js): a little deeper or slimmer, wider or narrower, by its own seed
  let bm = bvM(fract(Ls * 1000.), BIV[4]); l = vec3f(l.x, l.y * bm.x, l.z * bm.y); ln = vec3f(ln.x, ln.y / bm.x, ln.z / bm.y);
  // flippers: a slow paddle with the stroke, held out when turning, tucked flat against the body when gliding / in the air
  let glide = ss(.35, .05, amp);
  let lift = (.06 * sin(ph * .5 + 1.) - .28 * glide + .1) + .55 * kh * sign(p.z) + .25 * kv;
  if (part == 2) { dlpFlap(&l, &ln, nn.w, lift, .12 * sin(ph + 2.) * (1. - glide) - .25 * kh * sign(p.z)); }
  // flukes: they pitch through each stroke a quarter beat ahead of the tail stock (lift on both strokes)
  if (l.x < -.4) {
    let pv = vec2f(-.43, -.03);
    let fa = amp * .45 * cos(ph - 3.3 * .63) * ss(-.42, -.47, l.x);
    let q = dlpRot(l.xy - pv, fa); l = vec3f(q + pv, l.z);
    let nq = dlpRot(ln.xy, fa); ln = vec3f(nq, ln.z);
  }
  // vertical: stroke wave on top of the body arc
  let e = .004;
  let d = dlpWave(l.x, ph, amp);
  let dd = (dlpWave(l.x + e, ph, amp) - dlpWave(l.x - e, ph, amp)) / (2. * e);
  let av = dlpArc(l.x, kv);
  let al = av.z + atan(dd);
  let sy = dlpRot(vec2f(0., l.y), al);
  var X = av.x - sin(av.z) * d + sy.x;
  var Y = av.y + cos(av.z) * d + sy.y;
  let nv = dlpRot(ln.xy, al); ln = vec3f(nv, ln.z);
  // sideways arc (turning)
  let ah = dlpArc(X, kh);
  let sz = dlpRot(vec2f(0., l.z), ah.z);
  let Z = ah.y + sz.y; X = ah.x + sz.x;
  let nh = dlpRot(vec2f(ln.x, ln.z), ah.z); ln = vec3f(nh.x, ln.y, nh.y);
  // orientation: forward, then roll about it
  let T = normalize(b.xyz);
  let rf = select(vec3f(0., 1., 0.), vec3f(1., 0., 0.), abs(T.y) > .999);
  let S0 = normalize(cross(T, rf)); let U0 = cross(S0, T);
  let cr = cos(b.w); let sr = sin(b.w);
  let S = S0 * cr + U0 * sr; let U = U0 * cr - S0 * sr;
  let w = a.xyz + (T * X + U * Y + S * Z) * Ls;
  o.cp = g.vp * vec4f(w, 1.);
  o.wp = w;
  o.n = T * ln.x + U * ln.y + S * ln.z;
  o.op = p; o.on = nn.xyz;
  o.lt = shadow1(w);
  o.pt = f32(part);
  o.sd = sat(fract(Ls * 1000. + 1e-4) / .9);
  return o;
}
// ---------------- skin ----------------
// distance from p to segment ab (2D)
fn dlpSeg(p: vec2f, a: vec2f, b: vec2f) -> f32 { let pa = p - a; let ba = b - a; let h = sat(dot(pa, ba) / dot(ba, ba)); return length(pa - ba * h); }
struct DlpMat { alb: vec3f, gloss: f32, eye: f32 };
fn dlpFbm(p: vec3f) -> f32 { return dlpNoise(p) * .5 + dlpNoise(p * 2.03 + 7.1) * .3 + dlpNoise(p * 4.1 + 3.3) * .2; }
fn dlpSkin(o: vec3f, on: vec3f, part: i32, sd: f32) -> DlpMat {
  var m: DlpMat;
  let t = o.x + .5;
  let sec = dlpSec(t);
  let s = (o.y - sec.x) / max(sec.y, 1e-4);
  // ---- this dolphin: its own greys, cape line, grime, scars (sd = per-dolphin seed 0..1) ----
  let r1 = fract(sin(sd * 91.7 + 1.3) * 43758.55); let r2 = fract(sin(sd * 57.3 + 4.1) * 24634.63);
  let r3 = fract(sin(sd * 33.1 + 7.7) * 15731.74); let r4 = fract(sin(sd * 77.9 + 2.9) * 31337.13);
  let so = vec3f(sd * 37., r1 * 19., r2 * 23.);                       // offsets the noise patterns per dolphin
  let tint = vec3f(1. + (r4 - .5) * .06, 1., 1. - (r4 - .5) * .06);  // slightly warmer or cooler grey
  let CAPE = vec3f(.095, .118, .148) * mix(.72, 1.3, r1) * tint;
  let FLANK = vec3f(.255, .29, .33) * mix(.82, 1.15, r2) * tint;
  let BELLY = vec3f(.62, .67, .71) * mix(.9, 1.04, r3);
  let DARK = vec3f(.026, .033, .044) * mix(.85, 1.25, r1);
  // large soft blotches, medium mottling, fine grain
  let big = dlpFbm(o * vec3f(7., 11., 11.) + so);
  let mid = dlpFbm(o * vec3f(26., 40., 40.) + so * 1.7);
  let fine = dlpNoise(o * vec3f(160., 220., 220.) + so);
  var alb: vec3f;
  if (part == 4) {
    // cape: dark back; dips lowest under the dorsal fin, high over the shoulder, onto the melon and the whole upper beak
    let sc = select(select(select(select(select(mix(-.25, .12, ss(.06, .26, t)), mix(.12, .36, ss(.26, .42, t)), t > .26),
      mix(.36, .2, ss(.42, .55, t)), t > .42), mix(.2, .66, ss(.55, .74, t)), t > .55), mix(.66, .38, ss(.74, .87, t)), t > .74),
      mix(.38, -.1, ss(.87, .93, t)), t > .87);
    let sc2 = sc + (r3 - .5) * .14 + (big - .5) * .22 + (mid - .5) * .06;    // each dolphin's cape line sits and waves differently
    // belly: white below a line from the lower jaw, under the flipper, back to the vent; ends on the tail stock
    let sb = select(select(select(mix(-1.05, -.62, ss(.18, .4, t)), mix(-.62, -.45, ss(.4, .72, t)), t > .4),
      mix(-.45, -.25, ss(.72, .84, t)), t > .72), mix(-.25, -.08, ss(.88, .99, t)), t > .84);
    let mouth = mix(DLM.x, DLM.y, ss(DLM.w, DLM.z, t));
    let sbb = select(sb, min(sb, mouth - .02), t > DLM.z) + (mid - .5) * .1;
    alb = mix(BELLY, FLANK, ss(sbb - .06, sbb + .07, s));
    alb = mix(alb, CAPE, ss(sc2 - .16, sc2 + .1, s));
    // a slightly paler lower flank band from the flipper to the tail (the light grey stripe in the photos)
    alb *= 1. + .18 * ss(.25, .0, abs(s - mix(-.25, -.3, t))) * ss(.2, .35, t) * ss(.82, .7, t) * (1. - ss(sc2 - .2, sc2, s));
    // grime: uneven, slightly dirty greys - darker smudges and paler worn patches, more of them on some dolphins
    let dirt = mix(.25, .6, r2);
    alb *= 1. - dirt * .55 * ss(.5, .78, big) - .24 * ss(.52, .8, mid) + .18 * ss(.58, .85, dlpFbm(o * vec3f(18., 30., 30.) + so.zxy));
    // speckles: small dark spots on the flanks and belly (older animals have more)
    let spk = ss(.80, .86, dlpNoise(o * vec3f(140., 190., 190.) + so * 3.)) * mix(.0, .7, r3) * ss(.1, .3, t) * ss(.85, .75, t) * ss(.3, -.2, s);
    alb *= 1. - spk * .5;
    // beak: upper jaw dark, lower jaw pale with a dark tip; dark lips along the mouth line
    let bk = ss(.905, .925, t);
    alb = mix(alb, mix(DARK * 1.2, alb, ss(mouth + .04, mouth - .04, s) * ss(.975, .955, t)), bk);
    alb = mix(alb, DARK * .8, ss(.05, .015, abs(s - mouth)) * ss(DLM.z - .005, DLM.z + .015, t));
    // eye: an almond-shaped, slightly bulging dark eye (dark brown-black iris, wet) inside a soft dark eye patch,
    // with the dark stripe back to the flipper and a thin line forward to the beak, as in the photos
    let q = vec2f(t, o.y);
    let ey = vec2f(DLE.x, sec.x + DLE.y * sec.y);
    let flp = vec2f(.80, -.0285);
    let gape = vec2f(.908, -.0165);
    let dq = (q - ey) / DLE.z;
    let dEye = length(dq * vec2f(.78, 1.25));                          // almond: longer than tall
    let epatch = length(dq * vec2f(.6, 1.1));                         // a small eye patch, stretched along the body
    let stripe = min(dlpSeg(q, ey, flp) - .0028 * ss(.80, .86, t) - .0012, dlpSeg(q, ey, gape) - .0007);
    alb = mix(alb, DARK * 1.5, ss(.0030, .0008, stripe + (fine - .5) * .0010) * .9);
    alb = mix(alb, DARK * 1.8, ss(.0085, .0058, epatch) * .85);
    let lid = ss(.0066, .0056, dEye) - ss(.0054, .0047, dEye);        // the eyelid rim: a paler grey ring
    alb = mix(alb, FLANK * .55, lid * .7);
    m.eye = ss(.0052, .0045, dEye);
    let iris = mix(vec3f(.004, .004, .005), vec3f(.034, .022, .014), ss(.0016, .0042, dEye)); // black pupil, dark brown iris
    alb = mix(alb, iris, m.eye);
    // blowhole: a small dark crescent on top of the head
    let bh = length(vec2f((t - .8) * 1., o.z) * vec2f(1., 1.6));
    alb = mix(alb, DARK, ss(.0012, .0004, abs(bh - .0045)) * ss(.0, .5, on.y) * step(t, .8 + .002));
    // rake marks: faint pale scratches (from other dolphins' teeth); how many depends on the dolphin
    let rk = fract(o.x * 70. + o.y * 40. + dlpNoise(o * 20. + so) * 1.5);
    let rk2 = fract(o.x * 55. - o.y * 60. + dlpNoise(o * 17. + so.yzx) * 1.5);
    let scarA = ss(mix(.82, .6, r4), .9, dlpNoise(o * vec3f(6., 18., 6.) + 4. + so));
    alb *= 1. + .2 * (ss(.04, .0, abs(rk - .5)) + ss(.03, .0, abs(rk2 - .5)) * .7) * scarA * ss(.2, .7, t) * ss(.88, .7, t);
    m.gloss = mix(.62 - .12 * dirt, .85, m.eye);
  } else {
    // fins: cape grey (flippers darker), with the same grime; flukes a little paler underneath
    alb = select(CAPE * .9, DARK * 1.6, part == 2);
    if (part == 1) { alb = mix(alb, FLANK * .8, ss(.1, -.5, on.y) * .5); }
    alb *= 1. - .3 * ss(.5, .8, big) + .12 * ss(.6, .85, mid);
    m.eye = 0.;
    m.gloss = .55;
  }
  m.alb = alb * (.92 + .16 * fine) * (.88 + .24 * mid);
  return m;
}
@fragment fn fsDolphin(i: DlpO, @builtin(front_facing) ff0: bool) -> @location(0) vec4f {
  if (g.mis.w == 1. && i.wp.y > 0.) { discard; } // (in the mirror only what is under the water)
  let ff = ff0 != (g.mis.w == 1.);
  let o = i.op;
  var n = normalize(i.n);
  let V = normalize(g.cam.xyz - i.wp);
  if (dot(n, V) < 0. && !ff) { n = -n; }
  let dist = length(i.wp - g.cam.xyz);
  let z = zone(i.wp); let vv = vol(i.wp); let skyo = vv.g;
  let ca = caus(i.wp, dist);
  let on = normalize(i.on);
  let pt = i32(i.pt + .5);
  let mat = dlpSkin(o, on, pt, i.sd);
  let malb = bvAlb(mat.alb, i.sd, BIV[4]); // (one of a kind: its own colours, bvAlb in shaders.js)
  let L = g.sun.xyz;
  // above the surface (leaps): full sunlight, sky light and sky reflections instead of the water's
  let air = i.wp.y > 0.;
  let E = select(sunE(i.wp.y, z), SUNC * .8, air) * min(i.lt + .3, 1.);
  let ndl = dot(n, L); let ndv = max(dot(n, V), .001);
  let R = reflect(-V, n);
  let gloss = mat.gloss;
  // wet skin: diffuse grey with a clear, fairly sharp sheen (water film), Fresnel at grazing angles
  let F = .028 + .972 * pow(1. - ndv, 5.) * (.3 + .7 * gloss);
  let fillN = vec3f(n.x, n.y * .7 + .2, n.z);
  // light from the water all around: what the surface 'sees' along its normal (the same scattering the game's fog uses),
  // so a grey flank under water reads lighter than the water behind it, as in the photos
  let skyN = sky(normalize(vec3f(n.x, abs(n.y) * .6 + .4, n.z)));
  let wl = select(fogIn(i.wp, n, 40., z, L) * (.65 + .35 * skyo), skyN * mix(.25, .55, n.y * .5 + .5), air);
  var c = malb * (1. - F) * (E * sat(ndl) * (.3 + ca * .7) + (amb(i.wp, fillN, skyo, z) * .8 + side(i.wp, n, 1., z) * .4) * select(1., .25, air) + wl * 1.6);
  var env = amb(i.wp, R, skyo, z) * 1.2 + fogIn(i.wp, R, 40., z, L) * 1.2 + sunE(i.wp.y, z) * ss(-.1, .85, R.y) * .9;
  if (air) { env = select(mix(vec3f(.01, .094, .26), sky(normalize(vec3f(R.x, 0., R.z))), .85), sky(R), R.y > 0.); }
  c += env * F;
  let rl = sat(dot(R, L)); let lit = step(0., ndl);
  c += E * (pow(rl, mix(30., 260., gloss)) * mix(.8, 6., gloss) * (.04 + F) + pow(rl, 900.) * 30. * F * mat.eye) * lit;
  c += malb * E * ca * .3 * ss(-.3, .35, on.y) * sat(ndl);
  let TE = torch(i.wp); let TL = tdir(i.wp); let rt = sat(dot(R, TL));
  c += TE * (malb * sat(dot(n, TL)) + (pow(rt, mix(30., 260., gloss)) * mix(.8, 6., gloss)) * (.04 + F));
  // seen from above the water, a dolphin in the air is not fogged by the water
  if (air && g.cam.y > 0.) { return vec4f(fin(c).rgb, 1.); }
  // (1.7) bioluminescence (bioG): the water touching it lit up, the glow strongest at the edges of its outline, along its
  // back, belly, fins and beak, as in the photographs of dolphins in a bloom
  let bio = select(bioG() * (.15 + 1.1 * pow(1. - ndv, 2.)) * exp(-SIG.g * dist * .5), vec3f(0.), air);
  return vec4f(fin(fog(c, i.wp, z) + bio).rgb, 1.);
}
// ==== END SPINNER DOLPHIN (WGSL) ====
`;

/* ==== BEGIN SPINNER DOLPHIN ANIMATION (JS) ==== */
// Swim and jump poses for the spinner dolphin. Pure maths, no GPU: the game's own code decides where the pod goes.
// Units: metres, seconds, radians. World y is up, the sea surface is y = 0.
//
// SWIMMING (the path is yours):  each frame, for each dolphin
//   d.ph += DLP.beat(speed, L) * dt;                       // stroke phase
//   DLP.pack(arr, i, pos, fwd, roll, d.ph, DLP.amp(speed, L), archV, turnH, L, d.seed);   // d.seed: Math.random() once per dolphin
//   archV: small vertical body arc (e.g. -0.3..0.3 when diving/climbing), turnH: sideways arc ~ (turn rate rad/s) * L / speed.
//
// JUMPING:  const J = DLP.jump(type, opts)  -> J.dur (s), J.dist (m forward), J.pose(t) for 0 <= t <= J.dur
//   types: 'arc' (plain leap), 'porpoise' (3 low skimming leaps), 'spin' (spinning leap, opts.spins 1..7), 'flip' (tail-over-head)
//   opts: { depth: start/end depth below the surface (default 2.5), speed: swim speed before/after (default 3),
//           L: body length (default 2), spins: turns for 'spin' (default 4), hops: leaps for 'porpoise' (default 3) }
//   The jump starts at the dolphin's position (depth = opts.depth), swimming level along `heading`, and ends level at the
//   same depth J.dist metres further on, swimming at opts.speed: hand control back to your path there.
//   Each frame:  const p = J.pose(t);  d.ph += p.rate * dt;
//                const I = DLP.place(p, start, heading);   // start = [x, y, z] where the jump began, heading = unit [hx, hz]
//                DLP.pack(arr, i, I.pos, I.fwd, I.roll, d.ph, p.amp, p.kv, 0, L, d.seed);
//   p.air is true while the body is above the water: when it changes, that is the exit / entry (for splashes, bubbles).
const DLP = (() => {
  const { sin, cos, atan2, sqrt, PI, min, max, abs, hypot } = Math;
  const G = 9.81, TAU = PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  // stroke rate: about one beat per 0.85 body lengths travelled, never slower than ~0.55 beats/s
  const beat = (speed, L = 2) => TAU * max(0.55, abs(speed) / (0.85 * L));
  const amp = (speed, L = 2) => clamp(0.28 + 0.42 * abs(speed) / L, 0.28, 1.25);
  // cubic Hermite segment between two states (p, v) over duration T
  const herm = (p0, v0, p1, v1, T) => s => {
    const u = clamp(s / T, 0, 1), u2 = u * u, u3 = u2 * u;
    const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
    const d00 = 6 * u2 - 6 * u, d10 = 3 * u2 - 4 * u + 1, d01 = -6 * u2 + 6 * u, d11 = 3 * u2 - 2 * u;
    return {
      p: [h00 * p0[0] + h10 * T * v0[0] + h01 * p1[0] + h11 * T * v1[0], h00 * p0[1] + h10 * T * v0[1] + h01 * p1[1] + h11 * T * v1[1]],
      v: [(d00 * p0[0] + d10 * T * v0[0] + d01 * p1[0] + d11 * T * v1[0]) / T, (d00 * p0[1] + d10 * T * v0[1] + d01 * p1[1] + d11 * T * v1[1]) / T],
    };
  };
  const ang = v => atan2(v[1], v[0]);
  // unwrap b towards a (so pitch blends take the short way)
  const near = (a, b) => b + TAU * Math.round((a - b) / TAU);
  // 0..1 ramp whose rate rises over the first a, is constant, and falls over the last b (spin up / spin down)
  const trap = (u, a, b) => {
    u = clamp(u, 0, 1); const area = 1 - a / 2 - b / 2;
    const v = u < a ? u * u / (2 * a) : u < 1 - b ? a / 2 + (u - a) : a / 2 + (1 - a - b) + (b / 2 - (1 - u) * (1 - u) / (2 * b));
    return v / area;
  };

  function jump(type, o = {}) {
    const L = o.L || 2, D = max(0.8, o.depth || 2.5), vs = o.speed || 3;
    const vk = o.vk || 1; // (the game: each leap a little stronger or weaker, its height 15% either way)
    const P = {
      arc: { v0: vk * 7.2, a: 0.72, spins: 0 },
      porpoise: { v0: vk * 6.2, a: 0.46, spins: 0 },
      spin: { v0: vk * 8.0, a: 1.0, spins: clamp(o.spins == null ? 4 : o.spins, 1, 7) },
      flip: { v0: vk * 7.6, a: 0.95, spins: 0 },
    }[type];
    if (!P) throw new Error('DLP.jump: unknown type ' + type);
    const hops = type === 'porpoise' ? clamp(o.hops || 3, 1, 6) : 1;
    const ex = [P.v0 * cos(P.a), P.v0 * sin(P.a)];
    const Tair = 2 * ex[1] / G;
    const segs = []; let t = 0, x = 0;
    const add = (kind, T, f, extra = {}) => { segs.push({ kind, t0: t, T, f, ...extra }); t += T; };
    // 1. approach: from level swimming at depth D, accelerate up to the exit point
    {
      const xe = D / Math.tan(P.a) * 1.25 + 0.8 * L;
      const len = hypot(xe, D) * 1.12, T = len / ((vs + P.v0) / 2);
      add('up', T, herm([0, -D], [vs, 0], [xe, 0], ex, T)); x = xe;
    }
    for (let k = 0; k < hops; k++) {
      // 2. air: ballistic
      const x0 = x;
      add('air', Tair, s => ({ p: [x0 + ex[0] * s, ex[1] * s - 0.5 * G * s * s], v: [ex[0], ex[1] - G * s] }));
      x += ex[0] * Tair;
      if (k < hops - 1) { // porpoise: short shallow dip to the next leap
        const T = 0.75, x1 = x, d = 0.75;
        const mid = [x1 + ex[0] * T * 0.5, -d];
        const A = herm([x1, 0], [ex[0], -ex[1]], mid, [ex[0] * 1.05, 0], T / 2), B = herm(mid, [ex[0] * 1.05, 0], [x1 + ex[0] * T, 0], ex, T / 2);
        add('dip', T, s => (s < T / 2 ? A(s) : B(s - T / 2)));
        x += ex[0] * T;
      }
    }
    // 3. re-entry and recovery: glide down and level out at depth D, back to swimming speed
    {
      // (the game: the water brakes it, its speed falling exponentially from the entry speed to its swimming speed, time
      // constant tq: 0.45 s head first, 0.2 s on its side after a spin, 0.18 s on its back after a tail-over-head; it
      // goes about the vertical entry speed x tq deep, then eases to its depth without plunging below it)
      const ent = [ex[0], -ex[1]], T = 1.4 + 0.25 * D + (type === 'flip' ? 0.6 : 0) + (type === 'spin' ? 0.4 : 0);
      const tq = { arc: 0.45, porpoise: 0.45, spin: 0.2, flip: 0.18 }[type], x0 = x, E0 = Math.exp(-T / tq);
      const xe = x0 + vs * T + (ent[0] - vs) * tq * (1 - E0);
      add('down', T, (s) => {
        const e = Math.exp(-s / tq), u = clamp(s / T, 0, 1), w = u * u * (3 - 2 * u), wd = 6 * u * (1 - u) / T, yb = ent[1] * tq * (1 - e);
        return { p: [x0 + vs * s + (ent[0] - vs) * tq * (1 - e), yb * (1 - w) - D * w], v: [vs + (ent[0] - vs) * e, ent[1] * e * (1 - w) - yb * wd - D * wd] };
      });
      x = xe;
    }
    const dur = t, dist = x;
    const airT0 = segs.find(s => s.kind === 'air').t0, airT1 = segs.filter(s => s.kind === 'air').pop();
    const lastAirEnd = airT1.t0 + airT1.T;
    const upSeg = segs[0], downSeg = segs[segs.length - 1];

    function pose(time) {
      const tt = clamp(time, 0, dur);
      let sg = segs[0];
      for (const s of segs) if (tt >= s.t0) sg = s;
      const s = tt - sg.t0, st = sg.f(s);
      let pitch = ang(st.v), roll = 0, kv = 0, a = amp(vs, L), rate = beat(vs, L);
      const air = sg.kind === 'air';
      const u = s / sg.T;
      if (sg.kind === 'up') { a = mix(amp(vs, L), 1.3, sst(0, 0.5, u)) * (1 - 0.6 * sst(0.85, 1, u)); rate = beat(mix(vs, P.v0 * 1.15, sst(0, 0.6, u)), L); kv = -0.25 * sst(0.7, 1, u); }
      if (air) { a = 0.12 * (1 - u); rate = beat(P.v0, L) * 0.6; kv = -0.55 * (G * L / (ex[0] * ex[0])) * (type === 'spin' ? 0.4 : 1); }
      if (sg.kind === 'dip') { a = 0.9; rate = beat(P.v0, L); kv = 0.15 * sin(PI * u); }
      if (sg.kind === 'down') { a = mix(0.15, amp(vs, L), sst(0.35, 0.9, u)); rate = beat(hypot(st.v[0], st.v[1]), L); kv = 0.3 * sin(PI * u) * (1 - u); } // (the beat follows its braked speed)
      // spinning leap: spin starts underwater just before the exit, most turns in the air, the last bit after landing;
      // the body does not follow the arc all the way down, so it lands flat-ish on its side (the big splash)
      if (type === 'spin') {
        const tS = airT0 - 0.35, tE = lastAirEnd + 0.3;
        roll = P.spins * TAU * trap((tt - tS) / (tE - tS), 0.12, 0.12);
        if (air) pitch = P.a + (ang(st.v) - P.a) * 0.55;
        if (sg.kind === 'down') pitch = mix(P.a - 2 * P.a * 0.55, ang(st.v), sst(0, 0.45, u));
      }
      // tail-over-head: a forward somersault — the flukes swing over the head, the body curls (belly inside)
      if (type === 'flip') {
        if (air) { pitch = P.a - (PI + P.a - 0.35) * sst(0.05, 0.95, u); kv = -2.4 * sin(PI * u) * (0.6 + 0.4 * u); }
        if (sg.kind === 'down') {
          const p0 = -PI + 0.35, p1 = near(-TAU, ang(st.v) - TAU);
          pitch = mix(p0, p1, sst(0, 0.55, u)); kv = -1.2 * (1 - sst(0, 0.5, u));
        }
      }
      // never exactly vertical (keeps the shader's frame stable when a flip passes through vertical)
      const cp = cos(pitch);
      if (abs(cp) < 0.05) pitch = near(pitch, atan2((sin(pitch) >= 0 ? 1 : -1) * 0.99875, (cp >= 0 ? 1 : -1) * 0.05));
      return { x: st.p[0], y: st.p[1], pitch, roll, kv, amp: a, rate, air, phase: sg.kind };
    }
    return { type, dur, dist, pose, exitT: airT0, entryT: lastAirEnd, height: ex[1] * ex[1] / (2 * G), airTime: Tair };
  }
  // jump pose -> world position, forward vector and roll; start = [x,y,z] where the jump began, heading = [hx, hz] unit
  function place(p, start, heading) {
    const h = heading, c = cos(p.pitch), s = sin(p.pitch);
    const pos = [start[0] + h[0] * p.x, p.y, start[2] + h[1] * p.x];
    const fwd = [h[0] * c, s, h[1] * c];
    const roll = p.roll + (c < 0 ? PI : 0); // past vertical the shader's frame flips: compensate
    return { pos, fwd, roll };
  }
  // write one instance (12 floats) at slot i of a Float32Array — the layout vsDolphin reads
  // seed (0..1, optional): each dolphin's own skin (greys, cape line, grime, scars). Keep it fixed per dolphin.
  // It rides in the sub-millimetre part of the length (length is rounded to whole millimetres).
  function pack(arr, i, pos, fwd, roll, ph, a, kv, kh, L, seed = 0) {
    const o = i * 12;
    arr[o] = pos[0]; arr[o + 1] = pos[1]; arr[o + 2] = pos[2]; arr[o + 3] = L > 0 ? Math.round(L * 1000) / 1000 + clamp(seed, 0, 1) * 0.0009 : 0;
    arr[o + 4] = fwd[0]; arr[o + 5] = fwd[1]; arr[o + 6] = fwd[2]; arr[o + 7] = roll;
    arr[o + 8] = ph % (TAU * 64); arr[o + 9] = a; arr[o + 10] = kv; arr[o + 11] = kh;
  }
  return { beat, amp, jump, place, pack, MAX: 24 };
})();
/* ==== END SPINNER DOLPHIN ANIMATION (JS) ==== */
