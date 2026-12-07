// The humpback whale (v2): its mesh (buildHumpback, used by meshWhale in world.js) and its skin and flipper flap
// (HBK_WGSL, part of W_ANIM in shaders.js: hbkSkin and hbkBump in fsBig, hbkFlap in vsBig).
// HBK: the humpback's shape as numbers (model space as below), the studio's creature editor edits them; buildHumpback
// reads them, and HBK_WGSL's constants (hbkConsts) are written from them. top / bot: the back's and the belly's line
// [x, y]; hw: the half width [x, w]; hump: the rise under the dorsal fin; mouth: its corner (x0, y0) and how far it rises
// to the snout; flipper: its root (x, y on the flank), length and direction (zr: where the root leaves the body, set by
// the build); fluke: the span of each fluke and dx, the whole tail moved along x; dorsal: its root from x0 back to the
// tip at x1, h tall, chord at the root
const HBK = {
  eye: { x: 0.228, y: -0.034, r: 0.015 },
  top: [[-.476, .010], [-.45, .022], [-.42, .036], [-.38, .052], [-.32, .070], [-.24, .089], [-.15, .102], [-.05, .109],
    [.05, .110], [.15, .104], [.22, .093], [.29, .081], [.35, .066], [.41, .048], [.45, .034], [.48, .022], [.5, .010]],
  bot: [[-.476, -.010], [-.45, -.024], [-.42, -.036], [-.38, -.051], [-.32, -.073], [-.24, -.101], [-.14, -.130], [-.04, -.150],
    [.06, -.161], [.16, -.164], [.25, -.157], [.33, -.137], [.39, -.110], [.44, -.078], [.475, -.054], [.5, -.030]],
  hw: [[-.476, .006], [-.45, .010], [-.42, .016], [-.38, .026], [-.32, .044], [-.24, .073], [-.14, .098], [-.04, .115],
    [.06, .122], [.16, .120], [.25, .110], [.33, .096], [.39, .080], [.44, .058], [.475, .044], [.5, .032]],
  hump: { x: -0.168, h: 0.01, w: 0.045 },
  mouth: { x0: 0.245, y0: -0.047, rise: 0.034 },
  flipper: { x: 0.165, y: -0.08, len: 0.3, dir: [-0.3, -0.43, 0.85], zr: 0.1146 },
  fluke: { span: 0.22, dx: 0 },
  dorsal: { x0: -0.158, x1: -0.198, h: 0.036, chord: 0.05 },
};
// HBK_WGSL's constants from HBK (the half width table, the eye, the mouth line, the flipper, the flukes)
const hbkConsts = (D) => {
  const f = (v) => { const t = String(+(+v).toFixed(5)); return t.includes('.') || t.includes('e') ? t : t + '.'; };
  const W = D.hw.slice().sort((a, b) => a[0] - b[0]), E = D.eye, M = D.mouth, F = D.flipper;
  return `const HBK_N = ${W.length};\nconst HBK_K = array<vec2f, ${W.length}>(${W.map((r) => `vec2f(${f(r[0])}, ${f(r[1])})`).join(', ')});\n`
    + `const HBE = vec3f(${f(E.x)}, ${f(E.y)}, ${f(E.r / 0.015)}); // the eye: x, y, size\nconst HBK_M = vec3f(${f(M.x0)}, ${f(M.y0)}, ${f(M.rise)});\n`
    + `const HBK_F = vec4f(${f(F.x)}, ${f(F.y)}, ${f(F.zr)}, ${f(F.len)}); const HBK_FD = vec3f(${f(F.dir[0])}, ${f(F.dir[1])}, ${f(F.dir[2])});\n`
    + `const HBK_FL = vec2f(${f(D.fluke.span)}, ${f(D.fluke.dx)});\n`;
};
/* ==== BEGIN HUMPBACK GEOMETRY (JS) ==== */
// buildHumpback(M, low) -> instance of M (the simulation's mesh builder class, `m0` in index.html).
// Uses only: new M(), m.v(x,y,z,aux), m.tri(a,b,c), m.quad(a,b,c,d), m.p (flat position array).
// Model space: length 1 along x, tail (fluke notch) near x=-0.5, snout at x=+0.5, y up, z sideways.
// aux per vertex -> part in the shader (part = round(aux*4)):
//   1.00 body (4) · 0.25 flukes (1) · 0.50 pectoral flippers (2) · 0.75 dorsal fin (3) · 0.00 head tubercles (0)
//   Flipper vertices carry aux 0.40..0.60 instead of 0.50: still part 2, and (aux-.4)/.2 is how much of the flap the vertex
//   follows (0 at the root on the body, 1 past the hinge). hbkFlap() in the WGSL uses it; the hinge is outside the body.
// Fin roots are flared and lie flush on the body; their normals are blended into the body's (build() is wrapped for that).
function buildHumpback(M, low, D = HBK) {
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
  let seed = 90210;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const P = i => [m.p[3 * i], m.p[3 * i + 1], m.p[3 * i + 2]];
  const triN = (a, b, c) => { const A = P(a); return crs(sub(P(b), A), sub(P(c), A)); };
  // Connects rings of vertex indices with quads; the winding is chosen so the probed quad faces `dir`.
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
  // Catmull-Rom through [x, value] keys
  const cr = (K, x) => {
    if (x <= K[0][0]) return K[0][1];
    if (x >= K[K.length - 1][0]) return K[K.length - 1][1];
    let i = 0; while (x > K[i + 1][0]) i++;
    const p0 = K[max(i - 1, 0)][1], p1 = K[i][1], p2 = K[i + 1][1], p3 = K[min(i + 2, K.length - 1)][1];
    const t = (x - K[i][0]) / (K[i + 1][0] - K[i][0]);
    return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
  };

  // ---------------- body profile (side + top silhouette taken from the reference renders) ----------------
  const srt = (L) => L.slice().sort((a, b) => a[0] - b[0]);
  const TOP = srt(D.top), BOT = srt(D.bot), HW = srt(D.hw);
  const X0 = -0.476, X1 = 0.5;
  // mouth line height along the head (mirrored exactly in the WGSL hbkMouthY)
  const MO = D.mouth, mouthY = x => { const t = clamp((x - MO.x0) / (0.5 - MO.x0), 0, 1); return MO.y0 + MO.rise * (1 - pow(1 - t, 2.2)) - 0.008 * t * t * t; };
  const prof = x => {
    let T = cr(TOP, x) + D.hump.h * exp(-(((x - D.hump.x) / D.hump.w) ** 2)); // hump under the dorsal fin
    let B = cr(BOT, x), W = cr(HW, x);
    const y0 = B + 0.45 * (T - B);
    let k = 1;
    if (x > 0.462) k = sqrt(max(0, 1 - ((x - 0.462) / (X1 - 0.462)) ** 2));
    if (x < -0.462) k = sqrt(max(0, 1 - ((x + 0.462) / (X0 + 0.462)) ** 2));
    T = y0 + (T - y0) * k; B = y0 - (y0 - B) * k; W *= k;
    return [T, B, W, y0];
  };
  const pTop = x => mix(1.7, 2.0, sst(-0.44, -0.3, x)) * mix(1, 1.22, sst(0.26, 0.42, x)); // keel at the tail, flat rostrum
  const pBot = x => mix(1.65, 2.05, sst(-0.44, -0.3, x));
  const surf = (x, th) => {
    const [T, B, W, y0] = prof(x), c = cos(th), s = sin(th), e = s > 0 ? pTop(x) : pBot(x);
    let z = W * sgn(c) * pow(abs(c), 2 / e);
    let y = y0 + (s > 0 ? T - y0 : y0 - B) * sgn(s) * pow(abs(s), 2 / e);
    const wh = sst(MO.x0 - 0.013, MO.x0 + 0.025, x); // lips: lower jaw a little wider than the rostrum, a crease between them
    if (wh > 0) {
      const d = y - mouthY(x), lower = sst(0.005, -0.005, d), g = exp(-((d / 0.0042) ** 2));
      z *= 1 + wh * (0.035 * lower - 0.025 * (1 - lower) - 0.05 * g);
      x -= 0.0035 * g * wh * sst(0.44, 0.5, x);
    }
    { // raised socket around the eye (fine lid wrinkles are in the shader)
      const dx = x - D.eye.x, dy = (y - D.eye.y) * 1.2, g = exp(-(dx * dx + dy * dy) / (D.eye.r * D.eye.r));
      z *= 1 + 0.045 * g;
    }
    return [x, y, z];
  };

  // ---------------- body loft ----------------
  const NR = low ? 120 : 250, NS = low ? 52 : 100, rings = [];
  for (let i = 0; i < NR; i++) {
    const t = (i + 0.5) / NR, x = X0 + (X1 - X0) * (0.5 - 0.5 * cos(PI * t)), r = [];
    for (let j = 0; j < NS; j++) r.push(m.v(...surf(x, (j / NS) * TAU), 1));
    rings.push(r);
  }
  skin(rings, true, NR >> 1, NS >> 2, [0, 1, 0]);
  const tailC = m.v(X0, prof(X0)[3], 0, 1), noseC = m.v(X1 + 0.001, prof(X1)[3], 0, 1);
  fan(tailC, rings[0], [-1, 0, 0]);
  fan(noseC, rings[NR - 1], [1, 0, 0]);

  // surface point + outward normal at (x, theta)
  const surfN = (x, th) => {
    const p = surf(x, th), a = sub(surf(x + 1e-4, th), surf(x - 1e-4, th)), b = sub(surf(x, th + 1e-3), surf(x, th - 1e-3));
    let n = nrm(crs(a, b));
    if (dot(n, sub(p, [x, prof(x)[3], 0])) < 0) n = n.map(v => -v);
    return [p, n];
  };
  // nearest-ish point of the body surface to p (same cross-section, same direction from the axis) + its normal
  const onBody = p => {
    const [T, B, W, y0] = prof(p[0]), zc = p[2] / W, ys = p[1] > y0 ? (p[1] - y0) / (T - y0) : (p[1] - y0) / (y0 - B);
    const e = ys > 0 ? pTop(p[0]) : pBot(p[0]);
    return surfN(p[0], Math.atan2(sgn(ys) * pow(abs(ys), e / 2), sgn(zc) * pow(abs(zc), e / 2)));
  };
  const NB = new Map(); // vertex index -> [body normal, blend weight]
  const thetaAtY = (x, y) => { let a = -PI / 2 + 1e-3, b = PI / 2 - 1e-3; for (let i = 0; i < 40; i++) { const c = (a + b) / 2; surf(x, c)[1] < y ? (a = c) : (b = c); } return (a + b) / 2; };

  // ---------------- domes: head tubercles, tail-stock knuckles ----------------
  const dome = (p, n, r, h, aux) => {
    const seg = low ? 7 : 10, K = 3, up = nrm(abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]);
    const t1 = nrm(crs(n, up)), t2 = crs(n, t1), R = [];
    for (let k = 0; k <= K; k++) {
      const a = (k / (K + 1)) * (PI / 2), rad = k ? r * cos(a) : r * 1.05, hh = k ? h * sin(a) * 1.15 : -0.6 * h, ring = [];
      for (let j = 0; j < seg; j++) {
        const q = (j / seg) * TAU, cq = cos(q) * rad, sq = sin(q) * rad;
        ring.push(m.v(p[0] + t1[0] * cq + t2[0] * sq + n[0] * hh, p[1] + t1[1] * cq + t2[1] * sq + n[1] * hh, p[2] + t1[2] * cq + t2[2] * sq + n[2] * hh, aux));
      }
      R.push(ring);
    }
    skin(R, true, K - 1, 0, n);
    fan(m.v(p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h, aux), R[K], n);
  };
  const knob = (x, th, r, mir) => {
    const [p, n] = surfN(x, th);
    dome(p, n, r, r * 0.55, 0);
    if (mir) dome([p[0], p[1], -p[2]], [n[0], n[1], -n[2]], r * (0.92 + rnd() * 0.16), r * 0.55, 0);
  };
  const jit = a => (rnd() - 0.5) * a;
  for (const x of [0.468, 0.444, 0.42, 0.396, 0.372, 0.35]) knob(x + jit(0.004), PI / 2, 0.0062 + jit(0.0016), false); // midline row
  for (let x = 0.482; x > 0.29; x -= 0.024) { const xx = x + jit(0.006); knob(xx, thetaAtY(xx, mouthY(xx) + 0.011 + jit(0.003)), 0.006 + jit(0.0018), true); } // upper lip row
  for (let x = 0.458; x > 0.33; x -= 0.03) { const xx = x + jit(0.006), yT = prof(xx)[0], yL = mouthY(xx) + 0.011; knob(xx, thetaAtY(xx, mix(yL, yT, 0.55) + jit(0.004)), 0.005 + jit(0.001), true); } // rostrum side row
  for (let x = 0.488; x > 0.36; x -= 0.03) { const xx = x + jit(0.005); knob(xx, thetaAtY(xx, mouthY(xx) - 0.012 + jit(0.003)), 0.0052 + jit(0.001), true); } // lower jaw row
  for (const [x, th] of [[0.493, -0.55], [0.488, -0.95], [0.478, -1.25], [0.49, -PI / 2 + 0.05]]) knob(x, th, 0.006, th > -1.5); // chin cluster
  for (let i = 0; i < 6; i++) { const x = -0.245 - i * 0.034, [p, n] = surfN(x, PI / 2); dome(p, n, 0.0072 - i * 0.0006, 0.0042 - i * 0.0004, 1); } // knuckles

  // ---------------- generic wing (flippers, flukes, dorsal fin) ----------------
  // f(u) -> {o: spine point, c: unit chord dir towards the leading edge, t: unit thickness dir, le, te, th}
  // aux: number or u -> number. uf > 0: the part u < uf is a fillet that bends onto the body surface (flush root, blended normals).
  const wing = (nu, nv, f, apex, aux, uf = 0) => {
    const R = [], ax = typeof aux == 'function' ? aux : () => aux;
    for (let i = 0; i <= nu; i++) {
      const u = i / nu, F = f(u), ring = [], w = uf ? sst(0, uf, u) : 1;
      for (let j = 0; j < nv; j++) {
        const q = (j / nv) * TAU, X = cos(q), Y = sin(q);
        const al = X > 0 ? X * F.le : X * F.te, tk = Y * F.th * (X > 0 ? 1 : pow(1 + X, 0.75));
        let p = [F.o[0] + F.c[0] * al + F.t[0] * tk, F.o[1] + F.c[1] * al + F.t[1] * tk, F.o[2] + F.c[2] * al + F.t[2] * tk];
        let nb = null;
        if (w < 1) {
          const [pb, n] = onBody(p);
          const off = mix(-0.0005, 0.0006, sst(0, 0.3 * uf, u)); // root edge tucked just under the skin, no visible rim
          p = [0, 1, 2].map(k => mix(pb[k] + n[k] * off, p[k], w));
          nb = [n, 1 - sst(0, uf * 0.9, u)];
        }
        const id = m.v(p[0], p[1], p[2], ax(u));
        if (nb) NB.set(id, nb);
        ring.push(id);
      }
      R.push(ring);
    }
    const F = f(0.5);
    skin(R, true, nu >> 1, nv >> 2, F.t);
    fan(m.v(apex[0], apex[1], apex[2], ax(1)), R[nu], sub(apex, f(0.9).o));
  };

  // pectoral flippers: ~1/3 of body length, scalloped leading edge, swept back and down
  for (const s of [1, -1]) {
    const FL = D.flipper, S0 = surf(FL.x, thetaAtY(FL.x, FL.y)); // root starts on the body surface, below and behind the eye
    const root = [S0[0], S0[1], S0[2] * s], dir = nrm([FL.dir[0], FL.dir[1], FL.dir[2] * s]), L = FL.len;
    const spine = u => [root[0] + dir[0] * u * L - 0.055 * u * u, root[1] + dir[1] * u * L + 0.02 * u * u, root[2] + dir[2] * u * L];
    const f = u => {
      u *= 0.985;
      const o = spine(u), tg = nrm(sub(spine(u + 0.01), spine(u - 0.01)));
      const c = nrm(sub([1, 0, 0], tg.map(v => v * tg[0])));
      let t = nrm(crs(tg, c)); if (t[1] < 0) t = t.map(v => -v);
      const tipK = u > 0.82 ? sqrt(max(0.0, 1 - ((u - 0.82) / 0.172) ** 2)) : 1;
      const ch = (0.064 + 0.055 * sst(0.14, 0.0, u) - 0.016 * sst(0.45, 0.85, u)) * tipK;
      const knobs = 0.0065 * pow(max(0, sin(PI * (u - 0.2) * 24)), 0.65) * sst(0.18, 0.3, u) * sst(0.99, 0.88, u);
      return { o, c, t, le: ch * 0.38 + knobs * tipK, te: ch * 0.62 + 0.0015 * sin(u * 47), th: (0.0165 * (1 - 0.55 * u) + 0.0018 + 0.028 * sst(0.14, 0.0, u)) * (0.35 + 0.65 * tipK) };
    };
    const e = spine(1);
    wing(low ? 44 : 80, low ? 16 : 28, f, [e[0] - 0.004, e[1], e[2]], u => 0.4 + 0.2 * sst(0.03, 0.16, u), 0.12);
    if (s > 0) buildHumpback.flipRoot = root, buildHumpback.flipHinge = spine(0.1); // for reference only
  }

  // flukes: pointed swept tips, notch in the middle, serrated trailing edge (mirrored in WGSL hbkFlukeTE)
  const SPAN = D.fluke.span, FDX = D.fluke.dx;
  const xLE = s => FDX - 0.44 - 0.07 * pow(s, 1.6) - 0.03 * pow(s, 4);
  const xTE = s => FDX - 0.52 - 0.022 * s * s * s + 0.03 * exp(-((s / 0.07) ** 2))
    - 0.0035 * sqrt(abs(sin(s * PI * 11))) * sst(0.12, 0.3, s) * sst(1, 0.84, s) - 0.0012 * sin(s * 97 + 1.3) * sst(0.1, 0.3, s);
  for (const sd of [1, -1]) {
    const f = s => {
      s *= 0.99;
      const xl = xLE(s), xt = xTE(s), xo = xl - 0.36 * (xl - xt);
      return { o: [xo, 0.008 * s * s, sd * s * SPAN], c: [1, 0, 0], t: [0, 1, 0], le: xl - xo, te: xo - xt, th: 0.0105 * pow(1 - s, 0.8) + 0.0014 };
    };
    wing(low ? 36 : 56, low ? 12 : 16, f, [(xLE(1) + xTE(1)) / 2 - 0.002, 0.008, sd * SPAN * 1.004], 0.25);
  }

  // dorsal fin: small and hooked, sitting on the hump
  {
    const DF = D.dorsal, Tb = prof(DF.x0 - 0.012)[0];
    const f = u => {
      const o = [mix(DF.x0, DF.x1, pow(u, 1.25)), mix(Tb - 0.01, Tb - 0.01 + DF.h, u), 0];
      return { o, c: nrm([1, 0.35 * u, 0]), t: [0, 0, 1], le: mix(DF.chord, 0.006, pow(u, 0.7)), te: mix(0.022, 0.006, u), th: mix(0.0085, 0.0022, u) };
    };
    wing(low ? 12 : 20, low ? 10 : 14, f, [DF.x1 - 0.014, Tb - 0.006 + DF.h, 0], 0.75, 0.3);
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
/* ==== END HUMPBACK GEOMETRY (JS) ==== */
const HBK_WGSL = /*wgsl*/`
// ==== BEGIN HUMPBACK SKIN (WGSL) ====
${hbkConsts(HBK)}
// Self-contained except for ss() and sat(), which index.html already defines (and the viewer defines too).
// Everything works in the whale's model space: o = position before animation (x tail->snout, -0.5..0.5),
// on = model-space normal, part = 0 tubercle · 1 flukes · 2 flippers · 3 dorsal · 4 body, fw = pixel footprint in model units.
fn hbkHash(p: vec3f) -> f32 { var q = fract(p * vec3f(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
fn hbkNoise(p: vec3f) -> f32 {
  let i = floor(p); let f = fract(p); let u = f * f * (3. - 2. * f);
  return mix(mix(mix(hbkHash(i), hbkHash(i + vec3f(1., 0., 0.)), u.x), mix(hbkHash(i + vec3f(0., 1., 0.)), hbkHash(i + vec3f(1., 1., 0.)), u.x), u.y),
             mix(mix(hbkHash(i + vec3f(0., 0., 1.)), hbkHash(i + vec3f(1., 0., 1.)), u.x), mix(hbkHash(i + vec3f(0., 1., 1.)), hbkHash(i + vec3f(1., 1., 1.)), u.x), u.y), u.z);
}
fn hbkFbm(p: vec3f) -> f32 { var a = .5; var s = 0.; var q = p; for (var i = 0; i < 4; i++) { s += a * hbkNoise(q); q = q * 2.03 + vec3f(17.1, 31.7, 5.3); a *= .5; } return s / .9375; }
// mouth line height (same formula as mouthY in buildHumpback)
fn hbkMouthY(x: f32) -> f32 { let t = clamp((x - HBK_M.x) / (.5 - HBK_M.x), 0., 1.); return HBK_M.y + HBK_M.z * (1. - pow(1. - t, 2.2)) - .008 * t * t * t; }
// body half width (same keys as HW in buildHumpback, linear between them, same nose rounding)
fn hbkHalfW(x: f32) -> f32 {
  var K = HBK_K;
  var w = K[HBK_N - 1].y;
  for (var i = 0; i < HBK_N - 1; i++) { if (x <= K[i + 1].x) { w = mix(K[i].y, K[i + 1].y, clamp((x - K[i].x) / (K[i + 1].x - K[i].x), 0., 1.)); break; } }
  if (x > .462) { w *= sqrt(max(0., 1. - pow((x - .462) / .038, 2.))); }
  return max(w, .004);
}
// fluke trailing edge x at span s = |z| / 0.22 (same as xTE in buildHumpback)
fn hbkFlukeTE(s: f32) -> f32 {
  return HBK_FL.y - .52 - .022 * s * s * s + .03 * exp(-pow(s / .07, 2.)) - .0035 * sqrt(abs(sin(s * 34.5575))) * ss(.12, .3, s) * ss(1., .84, s)
    - .0012 * sin(s * 97. + 1.3) * ss(.1, .3, s);
}
// flipper coordinates: x = span 0 (root)..1 (tip), y = chord position, +1 leading edge .. -1 trailing edge
fn hbkFlipUV(o: vec3f) -> vec2f {
  let d = normalize(HBK_FD); let q = vec3f(o.x - HBK_F.x, o.y - HBK_F.y, abs(o.z) - HBK_F.z);
  let u = clamp(dot(q, d) / HBK_F.w, 0., 1.);
  let sp = d * u * HBK_F.w + vec3f(-.055 * u * u, .02 * u * u, 0.);
  let c = normalize(vec3f(1., 0., 0.) - d * d.x);
  let tipK = select(1., sqrt(max(.02, 1. - pow((u - .82) / .172, 2.))), u > .82);
  let ch = (.064 + .055 * ss(.14, 0., u) - .016 * ss(.45, .85, u)) * tipK;
  let a = dot(q - sp, c);
  return vec2f(u, select(a / (ch * .62), a / (ch * .38), a > 0.));
}
// throat pleats: x = distance to the nearest groove (0 in the groove .. .5 on the ridge), y = how much of the pleated throat is here
fn hbkPleats(o: vec3f, on: vec3f) -> vec2f {
  let u = o.z / hbkHalfW(o.x);
  let k = u * 12.5 + .35 * (hbkNoise(vec3f(o.x * 26., u * 2., 3.7)) - .5) + .1 * sin(o.x * 31.);
  let f = abs(fract(k + .5) - .5);
  let rg = ss(-.03, .08, o.x) * ss(.492, .468, o.x) * ss(-.1, -.42, on.y + .3 * (hbkNoise(o * vec3f(14., 9., 14.)) - .5));
  return vec2f(f, rg);
}
fn hbkEye(o: vec3f) -> f32 { return length(vec2f(o.x - HBE.x, (o.y - HBE.y) * 1.2)) / HBE.z; }

// Pectoral flap for vsBig (kind 0, part 2). The flipper bends about a hinge OUTSIDE the body (|z|=.1402, y=-.0927, the
// point where the flipper leaves the body); aux .40->.60 says how much of the swing a vertex follows, so the root that
// lies on the body stays put and the flare bends smoothly. aux = the vertex input's n.w.
fn hbkFlap(p: ptr<function, vec3f>, nn: ptr<function, vec3f>, aux: f32, ph: f32) {
  let w = clamp((aux - .4) / .2, 0., 1.);
  let sd = sign((*p).z); let a = .16 * sin(ph * .5 + 1.) * w; let ca = cos(a); let sa = sin(a);
  let q = vec2f(abs((*p).z) - .1402, (*p).y + .0927);
  (*p).z = sd * (q.x * ca - q.y * sa + .1402); (*p).y = q.x * sa + q.y * ca - .0927;
  let m = vec2f((*nn).z * sd, (*nn).y); (*nn).z = sd * (m.x * ca - m.y * sa); (*nn).y = m.x * sa + m.y * ca;
}

// height (model units) for bump mapping; take dpdx/dpdy of it in uniform control flow (see the integration guide)
fn hbkBodyH(o: vec3f, on: vec3f, fw: f32) -> f32 {
  let fine = ss(.0022, .0007, fw);
  let pl = hbkPleats(o, on);
  var h = .0024 * (1. - (1. - 2. * pl.x) * (1. - 2. * pl.x)) * pl.y * ss(.0045, .0016, fw);
  // eye: raised socket, thick lid rim, bulging eyeball, wrinkles round it
  let e = hbkEye(o); let se = ss(.01, .04, abs(o.z));
  let ang = atan2(o.y - HBE.y, o.x - HBE.x);
  let ca = vec2f(cos(ang), sin(ang)) * 2.2;   // seamless around the eye
  let wa = hbkNoise(vec3f(ca, 2.)); let wb = hbkNoise(vec3f(ca * 2.3, 7.));
  h += se * (.0024 * exp(-pow(e / .018, 2.)) + .0018 * exp(-pow((e - .0084 - .0012 * (wa - .5)) / .0024, 2.)) + .0012 * sat(1. - pow(e / .0068, 2.))
    + .00055 * sin((e + .0025 * (wa - .5) + .0015 * (wb - .5)) * 520.) * ss(.03, .016, e) * ss(.0105, .0145, e) * (.4 + .9 * wb) * fine);
  h += .003 * exp(-pow((o.x - .338) / .009, 2.)) * exp(-pow(o.z / .016, 2.)) * ss(.3, .7, on.y);
  let d = o.y - hbkMouthY(o.x);
  h -= .0015 * exp(-pow(d / .0025, 2.)) * ss(.235, .255, o.x);
  return h;
}
fn hbkHeight(o: vec3f, on: vec3f, part: i32, fw: f32) -> f32 {
  if (part < 0) { return 0.; }
  var h = 0.;
  if (part == 4) { h += hbkBodyH(o, on, fw); }
  if (part == 2) { let rk = 1. - ss(.02, .13, hbkFlipUV(o).x); if (rk > .001) { h += hbkBodyH(o, on, fw) * rk * rk * rk; } }
  return h;
}

// Bumped world normal. The height gradient is taken in model space (finite differences, so it is smooth across
// triangles) and carried to world space with the model->world rotation recovered from the derivatives of the
// model position (ox, oy = dpdx/dpdy(op)) and the world position (wx, wy = dpdx/dpdy(wp)): R*ox = wx/esc for every
// triangle, so the result has no per-triangle facets. n = world normal, on = model normal, esc = world units per model unit.
fn hbkBump(n: vec3f, on: vec3f, o: vec3f, ox: vec3f, oy: vec3f, wx: vec3f, wy: vec3f, esc: f32, part: i32, fw: f32) -> vec3f {
  if (part < 0) { return n; }
  let e = .0004;
  let h0 = hbkHeight(o, on, part, fw);
  let g = (vec3f(hbkHeight(o + vec3f(e, 0., 0.), on, part, fw), hbkHeight(o + vec3f(0., e, 0.), on, part, fw), hbkHeight(o + vec3f(0., 0., e), on, part, fw)) - h0) / e;
  let gt = g - on * dot(g, on);
  let bc = cross(oy, on); let ca = cross(on, ox); let ab = cross(ox, oy);
  let det = dot(ox, bc);
  if (abs(det) < 1e-30 || esc <= 0.) { return n; }
  let k = vec3f(dot(bc, gt), dot(ca, gt), dot(ab, gt)) / det;
  return normalize(n - (k.x * wx + k.y * wy) / esc - k.z * n);
}
struct HbkSkin { alb: vec3f, gloss: f32, sv: f32 };
// body skin (part 4); also blended onto the fin roots so fin and body read as one surface
fn hbkBody(o: vec3f, on: vec3f, sd: f32, fw: f32, n1: f32, n2: f32, n3: f32) -> HbkSkin {
  let DARK = vec3f(.017, .020, .027);
  let GREY = vec3f(.075, .080, .088);
  let WHITE = vec3f(.62, .63, .62);
  var r: HbkSkin;
  r.gloss = .42; r.sv = 0.;
  var alb = DARK * (.75 + .55 * n2) * (.9 + .2 * n3);
  alb = mix(alb, GREY * (.8 + .4 * n2), ss(.58, .78, n1) * .25);
  // underside: dark grey belly, pleated throat that is white with black blotches
  let ub = ss(-.05, -.4, on.y + .3 * (n1 - .5));
  alb = mix(alb, mix(GREY * (.8 + .5 * n2), WHITE * .45, ss(.62, .72, n1) * .5), ub);
  let pl = hbkPleats(o, on);
  var pw = mix(WHITE * (.82 + .22 * n2), vec3f(.03, .032, .036), ss(.52, .64, n1 + .35 * (n2 - .5)));
  pw = mix(GREY * 1.3, pw, ss(.02, .17, o.x));
  let gv = ss(.0045, .0016, fw);
  pw *= 1. - .8 * mix(.2, ss(.11, .02, pl.x), gv);
  alb = mix(alb, pw, pl.y);
  // small white spots and pale scratches on the back and flanks
  let q = o * vec3f(95., 110., 110.); let cid = floor(q);
  let ofs = vec3f(hbkHash(cid + 1.3), hbkHash(cid + 2.7), hbkHash(cid + 5.1)) - .5;
  let spk = ss(.17, .08, length(fract(q) - .5 - ofs * .5)) * step(.9, hbkHash(cid + sd)) * ss(-.3, .2, on.y) * (1. - pl.y);
  alb = mix(alb, WHITE * .8, spk * mix(.12, .85, ss(.012, .005, fw)));
  let sc = ss(.03, .0, abs(hbkNoise(o * vec3f(24., 60., 60.) + sd) - .5)) * step(.62, hbkNoise(o * 7. + 9.));
  alb = mix(alb, GREY * 3., sc * .18 * (1. - pl.y) * ss(.004, .0015, fw));
  // head: chin barnacles, pale lower lip, the mouth crease, the eye, the blowholes
  let d = o.y - hbkMouthY(o.x);
  let chin = ss(.44, .49, o.x) * ss(.004, -.01, d);
  alb = mix(alb, WHITE * (.6 + .5 * n3), chin * ss(.45, .6, n2 + .3 * n1) * .8);
  let lip = ss(.0, .003, -d) * ss(.013, .006, -d) * ss(.25, .28, o.x);
  alb = mix(alb, GREY * 2.2 * (.7 + .6 * n2), lip * .6);
  alb *= 1. - .85 * ss(.0028, .0008, abs(d)) * ss(.24, .26, o.x);
  // eye (as in the reference: no white): darker lid skin, a black crease, a glossy dark-grey eyeball, a black pupil
  let e = hbkEye(o); let se = ss(.01, .04, abs(o.z));
  alb = mix(alb, alb * .7, ss(.02, .009, e) * se);
  alb = mix(alb, vec3f(.01, .01, .012), ss(.0086, .0073, e) * ss(.0058, .0068, e) * se);
  let eb = ss(.0068, .006, e) * se;
  alb = mix(alb, vec3f(.03, .031, .034) * (.85 + .3 * n3), eb);
  let pu = length(vec2f((o.x - HBE.x) / 1.5, (o.y - HBE.y) * 1.25)) / HBE.z;
  alb = mix(alb, vec3f(.005, .005, .006), ss(.0034, .0027, pu) * eb);
  r.gloss = mix(.42, .85, eb);
  let slit = ss(.0026, .001, abs(abs(o.z) - .0055 - (o.x - .32) * .1)) * ss(.316, .321, o.x) * ss(.346, .341, o.x) * ss(.5, .8, on.y);
  alb = mix(alb, vec3f(.004), slit);
  r.alb = alb;
  return r;
}
fn hbkSkin(o: vec3f, on: vec3f, part: i32, sd: f32, fw: f32) -> HbkSkin {
  let DARK = vec3f(.017, .020, .027);
  let GREY = vec3f(.075, .080, .088);
  let WHITE = vec3f(.62, .63, .62);
  let n1 = hbkFbm(o * vec3f(11., 15., 15.) + sd * 13.);
  let n2 = hbkFbm(o * vec3f(45., 55., 55.) + sd * 7. + 3.);
  let n3 = hbkNoise(o * 260. + sd * 5.);
  var r: HbkSkin;
  r.gloss = .42; r.sv = 0.;
  var alb = DARK * (.75 + .55 * n2) * (.9 + .2 * n3);
  if (part == 4) {
    let bd = hbkBody(o, on, sd, fw, n1, n2, n3);
    alb = bd.alb; r.gloss = bd.gloss;
  } else if (part == 1) {
    // flukes: blue-black on top, patterned grey/white below, pale serrated trailing edge
    let up = vec3f(.016, .02, .031) * (.75 + .5 * n2);
    let under = mix(GREY * 1.4, WHITE * .75, ss(.45, .62, n1 + .2 * n2));
    alb = mix(under, up, ss(-.2, .25, on.y));
    let s = abs(o.z) / HBK_FL.x;
    let rim = ss(.007, .001, o.x - hbkFlukeTE(s));
    alb = mix(alb, WHITE * .7 * (.7 + .5 * n3), rim * .8);
    alb = mix(alb, GREY * 2., ss(.85, .98, s) * .4);
    r.gloss = .38;
  } else if (part == 2) {
    // flippers: dark mottled top, white underside, white knobbed leading edge
    let uv = hbkFlipUV(o);
    let topC = mix(vec3f(.04, .043, .05) * (.8 + .4 * n2), WHITE * .6, ss(.6, .78, n1 + .25 * (n2 - .5)) * .5);
    let undC = mix(WHITE * (.8 + .25 * n2), vec3f(.06), ss(.62, .72, n1) * .6);
    alb = mix(undC, topC, ss(-.25, .25, on.y));
    let edge = ss(.62, .97, uv.y);
    alb = mix(alb, WHITE * (.75 + .3 * n3), edge * .7);
    alb = mix(alb, WHITE * .7, ss(.86, 1., uv.x) * .5 + ss(-.8, -1., uv.y) * .3);
    alb *= 1. - .5 * ss(.68, .75, hbkNoise(o * 180.)) * max(edge, ss(.8, .95, uv.x)) * ss(.004, .0015, fw);
    r.gloss = .35;
    let rk = 1. - ss(.02, .13, uv.x); // flared root: same skin as the body it grows from
    if (rk > .001) { let bd = hbkBody(o, on, sd, fw, n1, n2, n3); alb = mix(alb, bd.alb, rk); r.gloss = mix(r.gloss, bd.gloss, rk); }
  } else if (part == 3) {
    alb = mix(alb, GREY * 2., ss(.6, .75, n1) * .4);
    r.gloss = .4;
  } else {
    // tubercles: skin-dark knobs, some flecked pale like the reference
    alb = mix(DARK * 1.9 * (.8 + .4 * n2), WHITE * .5, ss(.5, .9, n3) * .55 + ss(.6, .75, n1) * .25);
    r.gloss = .32;
  }
  r.alb = alb;
  return r;
}
// ==== END HUMPBACK SKIN (WGSL) ====
`;
