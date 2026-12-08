/* ==== BEGIN REEF FISH: GEOMETRY (JS) ==== */
// REEF_GEO.build(M, S, lod) -> an instance of M (the game's mesh builder class, Mesh in math.js), ready for .build().
// S = a species' geometry (REEF_SPECIES[k].geo): every reef fish is built the same way from outlines traced on a side
// view (model space: total length 1 along x, snout at +0.5, tail tips at -0.5, y up, z = the fish's side):
//   top, bot      upper and lower body outline [[x, y], ...] (any order)      wid   half thickness [[x, w], ...]
//   lens          section shape (1 = ellipse, higher = flatter sides, pointed back and belly)
//   sect          optional, replaces lens: [{ x, p: [[z, y], ...] }] stations along the body, each the half section
//                 between the top (0, 1) and the bottom (0, -1) in a unit box (z x width, y over the height); blended
//   dorsal, anal  { edge: [[x, y], ...] from the front of the fin base to its rear, spines: [fraction, count, depth] }
//   dorsal2       a second dorsal fin (goatfish, scad...), same form
//   barbels       [{ a: [x, y], b: [x, y], r }] thin feelers under the chin (goatfish), a pair each (moves like the pelvics)
//   tail          { root: [x, yTop, yBottom], edge: [[x, y], ...] trailing edge from the upper tip to the lower tip }
//   pec           { A: [x, y], B: [x, y] root (A upper), edge: [[x, y], ...] from the tip to the lower rear corner, tilt }
//   pel           { A, B, edge, spread }      eye  { x, y, r }      mouth { tip, corner, bend, th, lip } (the
//   lips: the line and thickness its rfLips call paints (the studio's editor keeps the two the same); lip > 0: lips in the
//   mesh too, that thick)
// aux per vertex -> part in the shader (and how far out from the fin root, 0..1, for fin motion):
//   1.00 body · 0.80 eye · dorsal 0.04..0.14 · anal 0.16..0.26 · tail 0.28..0.38 · pectoral 0.40..0.50 · pelvic 0.52..0.62
const REEF_GEO = (() => {
  const { sin, cos, abs, pow, PI, hypot, sqrt } = Math;
  const TAU = PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const cr = (K, x) => { // monotone cubic through [x, value] keys (x ascending): smooth, no overshoot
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
  const along = L => {
    const d = [0]; for (let i = 1; i < L.length; i++) d.push(d[i - 1] + hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]));
    const T = d[d.length - 1];
    return u => {
      const s = clamp(u, 0, 1) * T; let i = 0; while (i < L.length - 2 && d[i + 1] < s) i++;
      const f = (s - d[i]) / Math.max(d[i + 1] - d[i], 1e-9);
      return [L[i][0] + (L[i + 1][0] - L[i][0]) * f, L[i][1] + (L[i + 1][1] - L[i][1]) * f];
    };
  };
  const smooth = (L, k = 3) => { for (let r = 0; r < k; r++) { const o = [L[0]]; for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1]; o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } o.push(L[L.length - 1]); L = o; } return L; };
  const asc = L => L.slice().sort((a, b) => a[0] - b[0]);
  // S.sect -> [{ x, p: 33 points (z, y) from the top (0, 1) to the bottom (0, -1), even along the curve }] or null
  const NSEC = 33;
  function sectProfiles(sect) {
    if (!sect || !sect.length) return null;
    return sect.slice().sort((a, b) => a.x - b.x).map(st => {
      const C = [[0, 1], ...st.p, [0, -1]], D = [];
      // a smooth curve through the points (Catmull-Rom), sampled finely, then evenly spaced along its length
      for (let i = 0; i < C.length - 1; i++) {
        const p0 = C[Math.max(0, i - 1)], p1 = C[i], p2 = C[i + 1], p3 = C[Math.min(C.length - 1, i + 2)];
        for (let k = 0; k < 16; k++) {
          const t = k / 16, t2 = t * t, t3 = t2 * t;
          D.push([0, 1].map(j => .5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
        }
      }
      D.push([0, -1]);
      const E = along(D), p = [];
      for (let k = 0; k < NSEC; k++) { const q = E(k / (NSEC - 1)); p.push([Math.max(0, q[0]), q[1]]); }
      return { x: st.x, p };
    });
  }
  // a default section (from lens) for a new station: interior points of the half section, top to bottom
  const lensSection = (lens, n = 7) => { const o = []; for (let k = 1; k < n - 1; k++) { const a = PI / 2 - PI * k / (n - 1); o.push([+pow(abs(cos(a)), lens).toFixed(4), +sin(a).toFixed(4)]); } return o; };
  // the outline functions of a species (cached on it)
  function shape(S) {
    if (S._f) return S._f;
    const TOP = asc(S.top), BOT = asc(S.bot), WID = asc(S.wid), lens = S.lens || 1.15;
    const top = x => cr(TOP, x), bot = x => cr(BOT, x);
    const wid = x => Math.min(cr(WID, x), (top(x) - bot(x)) * (S.wmax ?? .45));   // S.wmax: allow a flat snout wider than tall
    const X0 = Math.max(TOP[0][0], BOT[0][0]), X1 = Math.min(TOP[TOP.length - 1][0], BOT[BOT.length - 1][0]);
    // the body's cross-section: one shape for the whole fish (lens), or S.sect: stations along the body, each a half
    // section drawn on its +z side in a unit box (z 0..1 x the width, y -1..1 over the height), blended between stations
    const SEC = sectProfiles(S.sect);
    const profAt = x => {
      if (!SEC) return null;
      if (x <= SEC[0].x) return SEC[0].p;
      if (x >= SEC[SEC.length - 1].x) return SEC[SEC.length - 1].p;
      let i = 0; while (x > SEC[i + 1].x) i++;
      const A = SEC[i], B = SEC[i + 1], u = (x - A.x) / (B.x - A.x), w = u * u * (3 - 2 * u);
      return A.p.map((q, k) => [q[0] + (B.p[k][0] - q[0]) * w, q[1] + (B.p[k][1] - q[1]) * w]);
    };
    const bodyAt = (x, a) => {
      const yt = top(x), yb = bot(x), yc = (yt + yb) / 2, hy = (yt - yb) / 2, c = cos(a), s = sin(a);
      const P = profAt(x);
      if (!P) return [x, yc + hy * s, wid(x) * Math.sign(c) * pow(abs(c), lens)];
      // the angle -> how far down the half section (0 top, 1 bottom), the other side mirrored
      const t = clamp((PI / 2 - Math.asin(clamp(s, -1, 1))) / PI, 0, 1), f = t * (P.length - 1), i = Math.min(P.length - 2, Math.floor(f)), r = f - i;
      const zn = P[i][0] + (P[i + 1][0] - P[i][0]) * r, yn = P[i][1] + (P[i + 1][1] - P[i][1]) * r;
      return [x, yc + hy * yn, wid(x) * (c < 0 ? -1 : 1) * zn];
    };
    const skinZ = (x, y) => {
      const yt = top(x), yb = bot(x), yc = (yt + yb) / 2, hy = (yt - yb) / 2; const s = clamp((y - yc) / hy, -1, 1);
      const P = profAt(x);
      if (!P) return wid(x) * pow(sqrt(1 - s * s), lens);
      for (let i = 0; i < P.length - 1; i++) {
        const a0 = P[i][1], a1 = P[i + 1][1];
        if ((s <= a0 && s >= a1) || (s >= a0 && s <= a1)) { const r = Math.abs(a1 - a0) < 1e-9 ? 0 : (s - a0) / (a1 - a0); return wid(x) * Math.max(0, P[i][0] + (P[i + 1][0] - P[i][0]) * r); }
      }
      return 0;
    };
    return (S._f = { top, bot, wid, X0, X1, bodyAt, skinZ, profAt });
  }
  // the pectoral hinge (root points with their z on the skin): used by the mesh and by the shader constants
  function pecRoot(S) {
    const f = shape(S), p = S.pec, zr = f.skinZ(p.A[0], p.A[1]) + .004;
    return { A: [p.A[0], p.A[1], zr], B: [p.B[0], p.B[1], zr] };
  }
  function build(M, S, lod) {
    lod = lod === true ? 1 : lod || 0;
    const m = new M(), F = shape(S);
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const P = i => [m.p[3 * i], m.p[3 * i + 1], m.p[3 * i + 2]];
    const face = (ids, out) => {
      const A = P(ids[0]), B = P(ids[1]), C = P(ids[2]);
      let n = crs(sub(B, A), sub(C, A));
      if (dot(n, n) < 1e-16 && ids.length === 4) { const D = P(ids[3]); n = crs(sub(C, A), sub(D, A)); }
      const ctr = [(A[0] + B[0] + C[0]) / 3, (A[1] + B[1] + C[1]) / 3, (A[2] + B[2] + C[2]) / 3];
      const o = typeof out === 'function' ? out(ctr) : out, flip = dot(n, o) < 0;
      if (ids.length === 4) flip ? m.quad(ids[0], ids[3], ids[2], ids[1]) : m.quad(ids[0], ids[1], ids[2], ids[3]);
      else flip ? m.tri(ids[0], ids[2], ids[1]) : m.tri(ids[0], ids[1], ids[2]);
    };
    const { top, bot, X0, X1, bodyAt, skinZ } = F;
    // ---------------- body ----------------
    const NI = [56, 30, 16][lod], NJ = [32, 20, 12][lod], rings = [];
    for (let i = 0; i <= NI; i++) {
      const t = i / NI, x = X0 + (X1 - .006 - X0) * (1 - pow(1 - t, 1.25)), R = [];
      for (let j = 0; j < NJ; j++) { const q = bodyAt(x, j / NJ * TAU); R.push(m.v(q[0], q[1], q[2], 1)); }
      rings.push(R);
    }
    const outB = c => { const yc = (top(c[0]) + bot(c[0])) / 2; return [0, c[1] - yc, c[2]]; };
    for (let i = 0; i < NI; i++) for (let j = 0; j < NJ; j++) face([rings[i][j], rings[i + 1][j], rings[i + 1][(j + 1) % NJ], rings[i][(j + 1) % NJ]], outB);
    // a blunt, rounded snout (S.blunt = radius, e.g. the barracuda's duck-bill jaw): a few more rings shrinking on a
    // quarter circle in front of the last one, instead of a cone to a point
    if (S.blunt) {
      const xL = X1 - .006, yc = (top(xL) + bot(xL)) / 2, NB = lod > 1 ? 2 : 4, last = rings[NI].map(P);
      for (let k = 1; k <= NB; k++) {
        const ph = k / (NB + 1) * PI / 2, c = cos(ph);
        rings.push(last.map(p => m.v(xL + S.blunt * sin(ph), yc + (p[1] - yc) * c, p[2] * c, 1)));
        const i = rings.length - 2;
        for (let j = 0; j < NJ; j++) face([rings[i][j], rings[i + 1][j], rings[i + 1][(j + 1) % NJ], rings[i][(j + 1) % NJ]], c2 => [S.blunt * .6, c2[1] - yc, c2[2]]);
      }
    }
    {
      const RL = rings[rings.length - 1];
      const tip = S.blunt ? m.v(X1 - .006 + S.blunt, (top(X1 - .006) + bot(X1 - .006)) / 2, 0, 1) : m.v(X1 + .004, (top(X1) + bot(X1)) / 2 - .002, 0, 1), R = RL;
      for (let j = 0; j < NJ; j++) face([tip, R[j], R[(j + 1) % NJ]], [1, 0, 0]);
      const ce = m.v(X0, (top(X0) + bot(X0)) / 2, 0, 1), R0 = rings[0];
      for (let j = 0; j < NJ; j++) face([ce, R0[j], R0[(j + 1) % NJ]], [-1, 0, 0]);
    }
    // ---------------- lips (mouth.lip > 0): an upper and a lower lip along the mouth line on each side, half sunk in the
    // skin, as thick as the painted ones (rfLips: th, thicker toward the front) times lip; they take the species' own
    // colours (the shader paints the lips where they lie). mouth: { tip, corner, bend, th, lip }, as its rfLips call
    const Mo = S.mouth;
    if (Mo && Mo.lip > 0) {
      const NL = [14, 9, 6][lod], SD = [6, 5, 4][lod];
      for (const sd of [1, -1]) for (const up of [1, -1]) {
        const pts = [], R = [];
        for (let k = 0; k <= NL; k++) {
          const t = 0.03 + 0.95 * k / NL, x = Mo.corner[0] + (Mo.tip[0] - Mo.corner[0]) * t, w = Mo.th * (0.6 + 0.4 * t);
          const y = Mo.corner[1] + (Mo.tip[1] - Mo.corner[1]) * t + Mo.bend * t * (1 - t) + up * w * 0.5;
          const r = w * 0.5 * Mo.lip * (0.35 + 0.65 * Math.min(1, t / 0.3)) * (up < 0 ? 0.9 : 1);
          pts.push([x, y, sd * Math.max(0, skinZ(x, y) - r * 0.35)]); R.push(r);
        }
        m.tube(pts, (k) => R[k], SD, true, () => 1);
      }
    }
    // ---------------- fins: double-sided sheets, rays from root to edge ----------------
    const sheet = (root, edge, NU, NV, zOf, th, aux0, mirror) => {
      for (const sd of mirror ? [1, -1] : [1]) {
        const G = [[], []];
        for (let L = 0; L < 2; L++) for (let iu = 0; iu <= NU; iu++) {
          const u = iu / NU, r = root(u), e = edge(u), row = [];
          for (let iv = 0; iv <= NV; iv++) {
            const v = iv / NV, x = r[0] + (e[0] - r[0]) * v, y = r[1] + (e[1] - r[1]) * v;
            if (L === 1 && iv === NV) { row.push(G[0][iu][iv]); continue; }
            const z0 = zOf(x, y, v, u), t = iv === NV ? 0 : th(u, v);
            row.push(m.v(x, y, sd * (z0 + (L ? -t : t)), aux0 + .1 * v));
          }
          G[L].push(row);
        }
        for (let L = 0; L < 2; L++) {
          const out = [0, 0, sd * (L ? -1 : 1)];
          for (let iu = 0; iu < NU; iu++) for (let iv = 0; iv < NV; iv++) {
            const a = G[L][iu][iv], b = G[L][iu + 1][iv], c = G[L][iu + 1][iv + 1], d = G[L][iu][iv + 1];
            if (iv === NV - 1) { face([a, b, c], out); face([a, c, d], out); } else face([a, b, c, d], out);
          }
        }
        for (const iu of [0, NU]) for (let iv = 0; iv < NV; iv++) {
          const a = G[0][iu][iv], b = G[0][iu][iv + 1], c = G[1][iu][iv + 1], d = G[1][iu][iv];
          const out = [iu ? -1 : 1, 0, 0];
          if (b === c) face([a, b, d], out); else face([a, b, c, d], out);
        }
      }
    };
    const NU = [40, 18, 8][lod], NV = [6, 3, 2][lod];
    const spiky = (sp, u) => { if (!sp) return 0; const [fr, n, dp] = sp, k = u / fr; return k < 1 ? dp * pow(.5 - .5 * cos(TAU * k * n), 1.5) * (1 - k * .6) : 0; };
    // dorsal and anal fins along the back / belly; spines in front (the edge dips between their tips)
    for (const [fin, aux, onTop] of [[S.dorsal, .04, 1], [S.dorsal2, .04, 1], [S.anal, .16, 0]]) {
      if (!fin) continue;
      const E = along(smooth(fin.edge)), xs = fin.edge[0][0], xe = fin.edge[fin.edge.length - 1][0];
      const root = u => { const x = xs + (xe - xs) * u; return [x, onTop ? top(x) - .008 : bot(x) + .008]; };
      const edge = u => { const e = E(u), r = root(u), nt = spiky(fin.spines, u); return [e[0] + (r[0] - e[0]) * nt, e[1] + (r[1] - e[1]) * nt]; };
      sheet(root, edge, onTop ? NU * 2 : NU, NV, () => 0, (u, v) => .0045 * pow(1 - v, 1.3) + .0005, aux, false);
    }
    if (S.tail) {
      const T = S.tail, TE = along(smooth(T.edge, 2));
      sheet(u => [T.root[0], T.root[1] + (T.root[2] - T.root[1]) * u], TE, NU, NV + (lod > 1 ? 0 : 2), () => 0, (u, v) => .0055 * pow(1 - v, 1.4) + .0004, .28, false);
    }
    if (S.pec) {
      const p = S.pec, PR = pecRoot(S), TR = along(smooth(p.edge, 2)), zr = PR.A[2];
      const kx = p.B[0] - p.A[0], ky = p.B[1] - p.A[1], kl = hypot(kx, ky);
      const dist = (x, y) => abs((x - p.A[0]) * ky - (y - p.A[1]) * kx) / kl;
      sheet(u => [p.A[0] + kx * u, p.A[1] + ky * u], TR, NU >> 1, NV, (x, y) => zr + dist(x, y) * (p.tilt ?? .22), (u, v) => .0035 * pow(1 - v, 1.2) + .0005, .40, true);
    }
    if (S.pel) {
      const p = S.pel, TE = along(smooth(p.edge, 2));
      sheet(u => [p.A[0] + (p.B[0] - p.A[0]) * u, p.A[1] + (p.B[1] - p.A[1]) * u], TE, lod > 1 ? 3 : 8, NV, (x, y, v) => .012 + (p.spread ?? .035) * v, (u, v) => .003 * (1 - v) + .0005, .52, true);
    }
    for (const bb of S.barbels || []) {
      // a thin tapering tube, one each side of the chin
      const NS = lod > 1 ? 3 : 6, NL = lod > 1 ? 3 : 7;
      for (const sd of [1, -1]) {
        const ring = [];
        for (let k = 0; k <= NL; k++) {
          const u = k / NL, x = bb.a[0] + (bb.b[0] - bb.a[0]) * u, y = bb.a[1] + (bb.b[1] - bb.a[1]) * u, r = bb.r * (1 - .7 * u), zc = sd * (.012 + .004 * u), row = [];
          for (let j = 0; j < NS; j++) { const an = j / NS * TAU; row.push(m.v(x, y + r * cos(an), zc + r * sin(an), .52 + .1 * u)); }
          ring.push(row);
        }
        for (let k = 0; k < NL; k++) for (let j = 0; j < NS; j++) {
          const j2 = (j + 1) % NS, x = bb.a[0] + (bb.b[0] - bb.a[0]) * (k + .5) / NL, y = bb.a[1] + (bb.b[1] - bb.a[1]) * (k + .5) / NL;
          face([ring[k][j], ring[k + 1][j], ring[k + 1][j2], ring[k][j2]], c => [0, c[1] - y, c[2] - sd * .014]);
        }
      }
    }
    if (S.eye) {
      const { x: ex, y: ey, r: er } = S.eye, NR = [6, 4, 2][lod], NA = [20, 12, 8][lod], ez = skinZ(ex, ey) - .004, h = er * (S.eye.dome ?? .42);
      for (const sd of [1, -1]) {
        const c = m.v(ex, ey, sd * (skinZ(ex, ey) + .0012 + h), .8), R = [];   // (centre: the skin there, + the dome)
        for (let k = 1; k <= NR; k++) {
          const al = k / NR * PI / 2, row = [];
          // the eye follows the skin under it (on a strongly curved head, near the top or the snout, a flat eye would
          // sink into the head on one side): each ring sits on the local skin, raised by the dome
          for (let j = 0; j < NA; j++) { const b = j / NA * TAU, px = ex + er * sin(al) * cos(b), py = ey + er * sin(al) * sin(b); row.push(m.v(px, py, sd * (skinZ(px, py) + .0012 + h * cos(al)), .8)); }
          R.push(row);
        }
        for (let j = 0; j < NA; j++) face([c, R[0][j], R[0][(j + 1) % NA]], [0, 0, sd]);
        for (let k = 0; k < NR - 1; k++) for (let j = 0; j < NA; j++) face([R[k][j], R[k + 1][j], R[k + 1][(j + 1) % NA], R[k][(j + 1) % NA]], [0, 0, sd]);
      }
    }
    return m;
  }
  return { build, shape, pecRoot, lensSection };
})();
/* ==== END REEF FISH: GEOMETRY (JS) ==== */
