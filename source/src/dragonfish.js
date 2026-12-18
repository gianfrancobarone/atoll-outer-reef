// The dragonfish (v2): its mesh (buildDragonfish, used by meshDragon in world.js) and its skin (DRG_WGSL, part of
// W_ANIM in shaders.js: drgSkin in fsBig's dragonfish branch).
// DRK: the dragonfish's shape as numbers (model space: length 1 along x, tail -0.5, snout +0.5, y up), the studio's
// creature editor edits them; buildDragonfish reads them, and DRG_WGSL's constants (drgConsts) are written from them
const DRK = {
  eye: { x: 0.455, y: 0.0065, r: 0.0072 },
  // body: [x, half height, half width, centre y]
  body: [[-0.5, 0.008, 0.005, 0], [-0.42, 0.022, 0.012, 0], [-0.2, 0.04, 0.022, 0], [0.1, 0.05, 0.028, 0], [0.32, 0.055, 0.032, 0],
    [0.42, 0.045, 0.03, -0.004], [0.48, 0.022, 0.02, -0.008], [0.5, 0.005, 0.006, -0.01]],
  mouth: { y0: -0.021, rise: 0.01, x0: 0.415 },          // the mouth line: y0 at its corner, rising by rise to the snout from x0
  dorsal: { x0: -0.296, x1: -0.4, h: 0.034, rays: 9 },    // from x0 back to x1, h tall
  anal: { x0: -0.292, x1: -0.418, h: 0.032, rays: 11 },
  tail: { x: -0.484, root: 0.0095, len: 0.066, spread: 0.05, rays: 12 },
  teethUp: [[0.493, 0.008], [0.484, 0.013], [0.473, 0.017], [0.462, 0.009], [0.451, 0.014], [0.44, 0.008], [0.429, 0.011], [0.419, 0.006]], // [x, length]
  teethLo: [[0.497, 0.017], [0.488, 0.009], [0.477, 0.014], [0.465, 0.007], [0.454, 0.012], [0.443, 0.007], [0.432, 0.009]],
  barbel: [[0.44, -0.035, 0], [0.43, -0.08, 0.002], [0.42, -0.12, 0.004], [0.4, -0.17, 0.003], [0.38, -0.22, 0], [0.35, -0.27, -0.003]], // (then to the lure)
  lure: { x: 0.32, y: -0.33, r: 0.014 },
};
// DRG_WGSL's constants from DRK (the body table, the eye, the mouth line, the fins, the lure)
const drgConsts = (D) => {
  const f = (v) => { const t = String(+(+v).toFixed(5)); return t.includes('.') || t.includes('e') ? t : t + '.'; };
  const E = D.eye, M = D.mouth, T = D.tail, B = D.body.slice().sort((a, b) => a[0] - b[0]);
  return `const DRG_N = ${B.length};\nconst DRG_K = array<vec4f, ${B.length}>(${B.map((r) => `vec4f(${f(r[0])}, ${f(r[1])}, ${f(r[2])}, ${f(r[3] || 0)})`).join(', ')});\n`
    + `const DRG_E = vec3f(${f(E.x)}, ${f(E.y)}, ${f(E.r / 0.0072)}); // the eye: x, y, size\nconst DRG_M = vec3f(${f(M.y0)}, ${f(M.rise)}, ${f(M.x0)});\n`
    + `const DRG_D = vec4f(${f(D.dorsal.x0)}, ${f(D.dorsal.x1)}, ${f(D.anal.x0)}, ${f(D.anal.x1)}); const DRG_R = vec3f(${f(D.dorsal.rays)}, ${f(D.anal.rays)}, ${f(T.rays)});\n`
    + `const DRG_T = vec4f(${f(T.x)}, ${f(T.root)}, ${f(T.len)}, ${f(T.spread)}); const DRG_L = vec2f(${f(D.lure.x)}, ${f(D.lure.y)});\n`;
};
/* ==== BEGIN DRAGONFISH GEOMETRY (JS) ==== */
// buildDragonfish(M, low) -> instance of M (the simulation's mesh class, `m0` in index.html).
// Uses only: new M(), m.v(x,y,z,aux), m.tri, m.quad, m.p. Same model space and body as the old dragonfish ($r):
// length 1 along x, tail at x=-0.5, snout at x=+0.5, y up, z sideways; the chin barbel hangs to (0.32,-0.31).
// aux -> part: 1.00 body (4) · 0.75 fins: dorsal, anal, caudal (3) · 0.50 barbel (2) · 0.25 lure bulb (1) · 0.00 teeth (0)
function buildDragonfish(M, low, D = DRK) {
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
  // Catmull-Rom through rows [x, ...values] (same as index.html's Bt)
  const Bt = (K, x) => {
    let o = 0; while (o < K.length - 2 && K[o + 1][0] < x) o++;
    const s = K[max(o - 1, 0)], n = K[o], l = K[o + 1], i = K[min(o + 2, K.length - 1)], r = clamp((x - n[0]) / (l[0] - n[0]), 0, 1);
    return n.map((_, a) => 0.5 * (2 * n[a] + (l[a] - s[a]) * r + (2 * s[a] - 5 * n[a] + 4 * l[a] - i[a]) * r * r + (3 * n[a] - s[a] - 3 * l[a] + i[a]) * r * r * r));
  };

  // ---------------- body: the old profile [x, half height, half width, centre y], finer and with eye + mouth ----------------
  const BODY = D.body.slice().sort((a, b) => a[0] - b[0]).map((r) => [r[0], r[1], r[2], r[3] || 0]);
  const top = x => { const r = Bt(BODY, x); return r[3] + r[1]; }, bot = x => { const r = Bt(BODY, x); return r[3] - r[1]; };
  const mouthY = x => D.mouth.y0 + D.mouth.rise * sst(D.mouth.x0, 0.5, x); // mouth line, corner under the eye -> snout tip
  const EYE = [D.eye.x, D.eye.y], ES = D.eye.r / 0.0072;
  const surf = (x, th) => {
    const [, h, w, c] = Bt(BODY, x), s = sin(th), co = cos(th);
    const y = c + h * s;
    let z = w * co;
    const me = sst(D.mouth.x0 - 0.01, D.mouth.x0 + 0.015, x);                                 // mouth crease
    if (me > 0) z *= 1 - 0.07 * me * exp(-(((y - mouthY(x)) / 0.0025) ** 2));
    const de = Math.hypot(x - EYE[0], y - EYE[1]);                  // the big eye bulges a little
    z *= 1 + 0.14 * exp(-((de / (0.008 * ES)) ** 2));
    return [x, y, z];
  };
  const NR = low ? 70 : 130, NS = low ? 16 : 30, R0 = -0.5, R1 = 0.5, rings = [];
  for (let d = 0; d <= NR; d++) {
    const x = R0 + (R1 - R0) * (0.5 - 0.5 * cos((d / NR) * PI)), r = [];
    for (let j = 0; j < NS; j++) r.push(m.v(...surf(x, (j / NS) * TAU), 1));
    rings.push(r);
  }
  skin(rings, true, NR >> 1, NS >> 2, [0, 1, 0]);
  fan(m.v(R0 - 0.002, 0, 0, 1), rings[0], [-1, 0, 0]);
  fan(m.v(R1 + 0.002, -0.01, 0, 1), rings[NR], [1, 0, 0]);
  const surfZ = (x, y) => { const [, h, w, c] = Bt(BODY, x), s = clamp((y - c) / h, -1, 1); return w * sqrt(max(0, 1 - s * s)); };

  // ---------------- tube (same rotation-minimising frame as index.html's m0.tube) ----------------
  const tube = (pts, rad, sides, closeTip, aux) => {
    const R = []; let r = 0.31, p = 0.9, a = 0.3;
    for (let f = 0; f < pts.length; f++) {
      const u = pts[f], b = pts[max(f - 1, 0)], x = pts[min(f + 1, pts.length - 1)];
      const t = nrm(sub(x, b));
      let mm = nrm([p * t[2] - a * t[1], a * t[0] - r * t[2], r * t[1] - p * t[0]]);
      r = t[1] * mm[2] - t[2] * mm[1]; p = t[2] * mm[0] - t[0] * mm[2]; a = t[0] * mm[1] - t[1] * mm[0];
      const C = typeof rad == 'function' ? rad(f) : rad, ring = [];
      for (let q = 0; q < sides; q++) {
        const F = (q / sides) * TAU;
        ring.push(m.v(u[0] + (mm[0] * cos(F) + r * sin(F)) * C, u[1] + (mm[1] * cos(F) + p * sin(F)) * C, u[2] + (mm[2] * cos(F) + a * sin(F)) * C, aux));
      }
      R.push(ring);
    }
    const mid = pts.length >> 1, out = sub(m.p.slice(3 * R[mid][0], 3 * R[mid][0] + 3), pts[mid]);
    skin(R, true, max(0, mid - 1), 0, out);
    if (closeTip) { const e = pts[pts.length - 1]; fan(m.v(e[0], e[1], e[2], aux), R[R.length - 1], sub(e, pts[pts.length - 2])); }
  };

  // ---------------- teeth: long, thin, curved fangs that show outside the closed mouth ----------------
  const fang = (x, y, s, L, up, rad) => {
    const z0 = surfZ(x, y) - 0.0006, pts = [];
    for (let k = 0; k <= 5; k++) {
      const u = k / 5, yy = y + (up ? 1 : -1) * L * u;
      const zz = mix(z0, max(surfZ(x - 0.004 * u, yy) + 0.0012, 0.002), sst(0, 0.6, u)) + 0.0015 * sin(u * PI);
      pts.push([x - 0.006 * u * u * L / 0.015, yy, s * zz]);        // tips curve back
    }
    tube(pts, f => rad * (1 - 0.88 * (f / 5)) + 0.0002, low ? 4 : 6, true, 0);
  };
  const UP = D.teethUp, LO = D.teethLo;
  for (const s of [1, -1]) {
    for (const [x, L] of UP) fang(x, mouthY(x) + 0.002, s, L, false, 0.0011 + 0.035 * L);
    for (const [x, L] of LO) fang(x, mouthY(x) - 0.002, s, L, true, 0.0011 + 0.035 * L);
  }

  // ---------------- fins: thin closed membranes whose rays stick out past the edge ----------------
  // P0(u) base point (inside the body), P1(u) tip point, th(u) half thickness at the base
  const ribbon = (nu, nv, P0, P1, th, aux, dir) => {
    const R = [];
    for (let i = 0; i <= nu; i++) {
      const u = i / nu, a = P0(u), b = P1(u), t = th(u), ring = [];
      for (let j = 0; j < nv; j++) {
        const q = (j / nv) * TAU, along = (1 - cos(q)) / 2, zz = sin(q) * t * (1 - 0.8 * along);
        ring.push(m.v(mix(a[0], b[0], along), mix(a[1], b[1], along), mix(a[2], b[2], along) + zz, aux));
      }
      R.push(ring);
    }
    skin(R, true, nu >> 1, nv >> 2, [0, 0, 1]);
    const c0 = P0(0), c1 = P1(0), e0 = P0(1), e1 = P1(1);
    fan(m.v((c0[0] + c1[0]) / 2, (c0[1] + c1[1]) / 2, 0, aux), R[0], dir[0]);
    fan(m.v((e0[0] + e1[0]) / 2, (e0[1] + e1[1]) / 2, 0, aux), R[nu], dir[1]);
  };
  const rays = (u, n) => 0.88 + 0.12 * pow(abs(cos(PI * n * u)), 0.5);   // ray tips at u = k/n
  const NU = low ? 40 : 84, NV = low ? 8 : 10;
  // dorsal and anal fins, far back and opposite each other (rays slant back)
  const finBack = (x0, x1, H, nr, up) => ribbon(NU, NV,
    u => { const x = mix(x0, x1, u); return [x, up ? top(x) - 0.004 : bot(x) + 0.004, 0]; },
    u => { const x = mix(x0, x1, u), h = H * (0.62 + 0.38 * sst(0, 0.3, u)) * (1 - 0.3 * sst(0.75, 1, u)) * rays(u, nr); return [x - 0.75 * h, (up ? top(x) : bot(x)) + (up ? 1 : -1) * h, 0]; },
    u => 0.0022 * (1 - 0.4 * u), 0.75, [[1, 0, 0], [-1, 0, 0]]);
  finBack(D.dorsal.x0, D.dorsal.x1, D.dorsal.h, D.dorsal.rays, true);
  finBack(D.anal.x0, D.anal.x1, D.anal.h, D.anal.rays, false);
  // caudal fin: small and forked, rays fanning out from the tail
  const T = D.tail;
  ribbon(NU, NV,
    u => { const s = u * 2 - 1; return [T.x, T.root * s, 0]; },
    u => { const s = u * 2 - 1, L = T.len * (0.55 + 0.45 * pow(abs(s), 1.4)) * rays(u, T.rays); return [T.x - L, T.spread * s * (0.45 + 0.55 * abs(s)), 0]; },
    u => 0.0026, 0.75, [[0, -1, 0], [0, 1, 0]]);

  // ---------------- chin barbel and its lure (as the old model) ----------------
  const LU = D.lure, BB = [...D.barbel, [LU.x, LU.y + 0.02, 0]], nb = BB.length - 1;
  tube(BB, f => 0.0018 - 0.0008 * f / nb, low ? 4 : 6, false, 0.5);
  {
    const lr = LU.r / 0.014, L = [[LU.x - 0.02, 0.002, 0.002, LU.y], [LU.x - 0.01, 0.012 * lr, 0.012 * lr, LU.y], [LU.x + 0.005, LU.r, LU.r, LU.y], [LU.x + 0.02, 0.002, 0.002, LU.y]], R = [];
    for (let d = 0; d <= 8; d++) {
      const x = LU.x - 0.02 + 0.04 * (0.5 - 0.5 * cos((d / 8) * PI)), g = Bt(L, x), ring = [];
      for (let j = 0; j < 10; j++) { const h = (j / 10) * TAU; ring.push(m.v(x, g[3] + g[1] * sin(h), g[2] * cos(h), 0.25)); }
      R.push(ring);
    }
    skin(R, true, 4, 2, [0, 1, 0]);
    fan(m.v(LU.x - 0.022, LU.y, 0, 0.25), R[0], [-1, 0, 0]); fan(m.v(LU.x + 0.022, LU.y, 0, 0.25), R[8], [1, 0, 0]);
  }
  return m;
}
/* ==== END DRAGONFISH GEOMETRY (JS) ==== */
const DRG_WGSL = /*wgsl*/`
// ==== BEGIN DRAGONFISH SKIN (WGSL) ====
${drgConsts(DRK)}
// Self-contained except for ss() and the uniform g (g.cam.w = time), which index.html already defines.
// o = model-space position before animation (x tail -> snout, -0.5..0.5), on = model-space normal,
// part = 0 teeth · 1 lure bulb · 2 barbel · 3 fins · 4 body, sd = per-fish seed.
fn drgHash(p: vec3f) -> f32 { var q = fract(p * vec3f(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
fn drgNoise(p: vec3f) -> f32 {
  let i = floor(p); let f = fract(p); let u = f * f * (3. - 2. * f);
  return mix(mix(mix(drgHash(i), drgHash(i + vec3f(1., 0., 0.)), u.x), mix(drgHash(i + vec3f(0., 1., 0.)), drgHash(i + vec3f(1., 1., 0.)), u.x), u.y),
             mix(mix(drgHash(i + vec3f(0., 0., 1.)), drgHash(i + vec3f(1., 0., 1.)), u.x), mix(drgHash(i + vec3f(0., 1., 1.)), drgHash(i + vec3f(1., 1., 1.)), u.x), u.y), u.z);
}
// body centre line and half height (the BODY keys of buildDragonfish, linear between keys)
fn drgBody(x: f32) -> vec2f {
  var K = DRG_K;
  var r = vec2f(K[DRG_N - 1].w, K[DRG_N - 1].y);
  if (x <= K[0].x) { r = vec2f(K[0].w, K[0].y); }
  for (var i = 0; i < DRG_N - 1; i++) {
    if (x >= K[i].x && x <= K[i + 1].x) { let t = (x - K[i].x) / (K[i + 1].x - K[i].x); r = vec2f(mix(K[i].w, K[i + 1].w, t), mix(K[i].y, K[i + 1].y, t)); break; }
  }
  return r;
}
fn drgMouthY(x: f32) -> f32 { return DRG_M.x + DRG_M.y * ss(DRG_M.z, .5, x); }

// alb: albedo · gloss · emi: light the fish makes · sv / met: mirror sheen and its tint · fa: opacity (alpha-to-coverage)
struct DrgSkin { alb: vec3f, gloss: f32, emi: vec3f, sv: f32, met: vec3f, fa: f32 };
fn drgSkin(o: vec3f, on: vec3f, part: i32, sd: f32) -> DrgSkin {
  var r: DrgSkin; r.fa = 1.; r.sv = 0.; r.met = vec3f(0.); r.emi = vec3f(0.); r.gloss = .3;
  let pul = .85 + .15 * sin(g.cam.w * 1.3 + sd * 9.);
  let n1 = drgNoise(o * vec3f(60., 90., 90.) + sd * 7.);
  if (part == 4) {
    // velvet-black, scaleless skin; only a faint blue-bronze sheen at grazing angles
    r.alb = vec3f(.0075, .007, .0085) * (.75 + .5 * n1);
    r.gloss = .28; r.sv = .05; r.met = vec3f(.05, .06, .12);
    let B = drgBody(o.x); let yr = (o.y - B.x) / max(B.y, .002);
    let side = ss(.0, .005, abs(o.z));
    // photophores: tiny blue-white lights, one row low on each flank and one along the belly edge (staggered)
    let ph = ss(-.43, -.39, o.x) * ss(.425, .39, o.x);
    let a = o.x * 46.;
    let dA = ss(.0022, .0011, length(vec2f((fract(a) - .5) / 46., (yr + .42) * B.y)));
    let dB = ss(.002, .001, length(vec2f((fract(a + .5) - .5) / 46., (yr + .8) * B.y)));
    let dots = (dA + dB * .9) * ph * side;
    r.alb = mix(r.alb, vec3f(.10, .12, .14), dots);
    r.emi = vec3f(.45, .75, 1.) * dots * 9. * pul;
    // mouth line
    r.alb *= 1. - .8 * ss(.0015, .0005, abs(o.y - drgMouthY(o.x))) * ss(DRG_M.z - .005, DRG_M.z + .01, o.x);
    // eye: black pupil in a dark, mirror-like iris that throws back a green glint
    let e = length(vec2f(o.x - DRG_E.x, o.y - DRG_E.y)) / DRG_E.z; let se = ss(.004, .012, abs(o.z));
    let iris = ss(.0072, .0064, e) * se; let pupil = ss(.0044, .0038, e) * se;
    r.alb = mix(r.alb, vec3f(.012, .02, .018), iris);
    r.alb = mix(r.alb, vec3f(.002), pupil);
    r.sv = mix(r.sv, .8, iris * (1. - pupil)); r.met = mix(r.met, vec3f(.15, .7, .55), iris * (1. - pupil));
    r.gloss = mix(r.gloss, .95, iris);
    r.emi += vec3f(.02, .08, .06) * iris * (1. - pupil) * pul;
    // the red light under the eye (suborbital photophore), with a white-hot core
    let q = length(vec2f((o.x - DRG_E.x + .021 * DRG_E.z) / 1.6, o.y - DRG_E.y + .013 * DRG_E.z)) / DRG_E.z;
    let red = ss(.0062, .0042, q) * se; let core = ss(.0028, .0014, q) * se;
    r.alb = mix(r.alb, vec3f(.3, .05, .08), red);
    r.emi += (vec3f(1., .12, .2) * red + vec3f(1., .75, .8) * core) * 10. * pul;
  } else if (part == 3) {
    // fins: an almost clear membrane stretched over pale rays
    var u = 0.; var nr = 9.; var h = 0.;
    if (o.x < DRG_T.x + .01) {                           // caudal: rays fan out from the tail
      let t = clamp((DRG_T.x - o.x) / (DRG_T.z * .909), 0., 1.);
      let s = clamp(o.y / mix(DRG_T.y, DRG_T.w, t), -1., 1.);
      u = (s + 1.) * .5; nr = DRG_R.z; h = DRG_T.x - o.x;
    } else {                                              // dorsal (above) or anal (below), rays slanting back
      let B = drgBody(o.x); let up = o.y > B.x;
      h = select(B.x - B.y - o.y, o.y - B.x - B.y, up);
      let xb = o.x + .75 * max(h, 0.);
      u = select((xb - DRG_D.z) / (DRG_D.w - DRG_D.z), (xb - DRG_D.x) / (DRG_D.y - DRG_D.x), up); nr = select(DRG_R.y, DRG_R.x, up);
    }
    let ray = pow(abs(cos(3.14159 * nr * u)), 14.);
    r.alb = mix(vec3f(.02, .02, .025), vec3f(.32, .33, .36), ray);
    r.fa = max(mix(.28, .95, ray), ss(.008, .0, h));
    r.gloss = .45;
  } else if (part == 2) {
    // chin barbel: a pale, see-through filament with a faint glow towards the lure
    r.alb = vec3f(.22, .23, .25); r.gloss = .5; r.fa = .85;
    r.emi = vec3f(.08, .12, .18) * .6 * pul * ss(-.05, -.3, o.y);
  } else if (part == 1) {
    // the lure: pink-red light with a white core
    let c = length(vec2f((o.x - DRG_L.x - .005) / .6, o.y - DRG_L.y));
    r.alb = vec3f(.45, .25, .27); r.gloss = .7;
    r.emi = mix(vec3f(1., .16, .25), vec3f(1., .85, .9), ss(.012, .004, c)) * 8. * pul;
  } else {
    // teeth: glassy, faintly ivory fangs
    r.alb = vec3f(.8, .78, .72); r.gloss = .9; r.sv = .35; r.met = vec3f(.05);
  }
  return r;
}
// ==== END DRAGONFISH SKIN (WGSL) ====
`;
