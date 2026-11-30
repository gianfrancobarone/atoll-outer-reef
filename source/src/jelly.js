// The crystal jelly (Aequorea victoria), on High detail only: its mesh (buildCrystalJelly) and its shader (JLY_WGSL,
// compiled with the shared header S_B: vsJelly, fsJelly). A nearly invisible glassy bell with white radial canals,
// frilly gonads, a four-lipped mouth tube, 72 thin tentacles and a ring of green lights on its margin, dark at rest:
// they light up, in waves round the margin, when you come closer than 1-2 m. Where they are is worked out in main.js
// (jellies()).
/* ==== BEGIN CRYSTAL JELLY GEOMETRY (JS) ==== */
// buildCrystalJelly(M, low) -> instance of M (the simulation's mesh class, `m0` in index.html).
// Uses only: new M(), m.v(x,y,z,aux), m.tri, m.quad, m.p.
// Model space: bell of radius 0.5 (diameter 1) centred on the y axis, bell margin at y=0, apex at y=+0.26,
// tentacles hanging down to y=-0.95. The vertex shader scales it by the bell diameter in metres.
// aux -> part: 1.00 outer bell (4) · 0.75 inner bell + velum (3) · 0.50 tentacles (2) · 0.25 manubrium (1) · 0.00 marginal bulbs (0)
function buildCrystalJelly(M, low) {
  const m = new M();
  const { sin, cos, sqrt, abs, pow, PI, max, min } = Math;
  const TAU = PI * 2;
  const mix = (a, b, t) => a + (b - a) * t;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const P = i => [m.p[3 * i], m.p[3 * i + 1], m.p[3 * i + 2]];
  const triN = (a, b, c) => { const A = P(a); return crs(sub(P(b), A), sub(P(c), A)); };
  let seed = 4242;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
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
  // surface of revolution of a profile [[r, y, aux], ...] around the y axis
  const SEG = low ? 40 : 72;
  const revolve = (prof, probeI, probeDir, rOf) => {
    const R = prof.map(([r, y, a]) => Array.from({ length: SEG }, (_, j) => {
      const q = (j / SEG) * TAU, rr = rOf ? rOf(r, y, q) : r;
      return m.v(rr * cos(q), y, rr * sin(q), a);
    }));
    skin(R, true, probeI, 0, probeDir(prof[probeI]));
    return R;
  };

  // ---------------- the bell: a saucer of jelly, thick at the top, thin at the margin ----------------
  const NB = low ? 12 : 22, prof = [];
  for (let i = 0; i <= NB; i++) { const f = (i / NB) * (PI / 2); prof.push([max(0.003, 0.5 * pow(sin(f), 0.92)), 0.26 * pow(cos(f), 0.85), 1]); }
  prof.push([0.497, -0.004, 1], [0.488, -0.008, 0.75]);                                  // rounded margin
  for (let i = NB; i >= 0; i--) { const f = (i / NB) * (PI / 2); prof.push([max(0.003, 0.476 * pow(sin(f), 0.95)), 0.175 * pow(cos(f), 0.85) - 0.006, 0.75]); }
  const bell = revolve(prof, 3, p => [0, 1, 0]);
  fan(m.v(0, 0.262, 0, 1), bell[0], [0, 1, 0]);
  fan(m.v(0, 0.17, 0, 0.75), bell[bell.length - 1], [0, -1, 0]);

  // velum: the thin shelf of tissue just inside the margin
  revolve([[0.474, -0.007, 0.75], [0.44, -0.014, 0.75], [0.405, -0.02, 0.75], [0.405, -0.017, 0.75], [0.44, -0.011, 0.75], [0.474, -0.004, 0.75]], 1, () => [0, -1, 0]);

  // manubrium: the mouth tube hanging from the centre, with four frilly lips
  {
    const MP = [[0.05, 0.168], [0.058, 0.12], [0.06, 0.06], [0.056, 0.0], [0.06, -0.035], [0.075, -0.06], [0.06, -0.075]];
    const R = MP.map(([r, y], i) => Array.from({ length: SEG / 2 }, (_, j) => {
      const q = (j / (SEG / 2)) * TAU, lip = i >= 4 ? 0.35 * cos(4 * q) * (i - 3) / 3 : 0;
      return m.v(r * (1 + lip) * cos(q), y, r * (1 + lip) * sin(q), 0.25);
    }));
    skin(R, true, 2, 0, [1, 0, 0]);
    fan(m.v(0, -0.07, 0, 0.25), R[R.length - 1], [0, -1, 0]);
  }

  // ---------------- tentacles: a fringe of many thin, long tentacles, each from a small bulb ----------------
  const NT = low ? 36 : 72, TS = low ? 3 : 4, TN = low ? 8 : 12;
  const tube = (pts, rad, aux) => {
    const R = []; let r = 0.31, p = 0.9, a = 0.3;
    for (let f = 0; f < pts.length; f++) {
      const u = pts[f], t = nrm(sub(pts[min(f + 1, pts.length - 1)], pts[max(f - 1, 0)]));
      const mm = nrm([p * t[2] - a * t[1], a * t[0] - r * t[2], r * t[1] - p * t[0]]);
      r = t[1] * mm[2] - t[2] * mm[1]; p = t[2] * mm[0] - t[0] * mm[2]; a = t[0] * mm[1] - t[1] * mm[0];
      const C = rad(f / (pts.length - 1)), ring = [];
      for (let q = 0; q < TS; q++) { const F = (q / TS) * TAU; ring.push(m.v(u[0] + (mm[0] * cos(F) + r * sin(F)) * C, u[1] + (mm[1] * cos(F) + p * sin(F)) * C, u[2] + (mm[2] * cos(F) + a * sin(F)) * C, aux)); }
      R.push(ring);
    }
    const mid = pts.length >> 1, out = sub(P(R[mid][0]), pts[mid]);
    skin(R, true, mid - 1, 0, out);
    const e = pts[pts.length - 1]; fan(m.v(e[0], e[1], e[2], aux), R[R.length - 1], sub(e, pts[pts.length - 2]));
  };
  for (let k = 0; k < NT; k++) {
    const q = ((k + 0.5) / NT) * TAU + (rnd() - 0.5) * 0.03, c = cos(q), s = sin(q);
    const L = 0.35 + 0.6 * pow(rnd(), 0.7), out = 0.015 + 0.03 * rnd();
    const pts = [];
    for (let i = 0; i <= TN; i++) { const u = i / TN, rr = 0.488 + out * sin(u * PI * 0.8) - 0.03 * u; pts.push([rr * c, -0.006 - L * u, rr * s]); }
    tube(pts, u => 0.0028 * (1 - 0.6 * u) + 0.0006, 0.5); // (hair-thin: about 1 mm at the root on a 20 cm jelly)
    // marginal bulb at the base of the tentacle
    tube([[0.49 * c, 0.002, 0.49 * s], [0.492 * c, -0.006, 0.492 * s], [0.49 * c, -0.016, 0.49 * s]], u => 0.009 * sin(PI * (0.15 + 0.7 * u)) + 0.002, 0);
  }
  return m;
}
/* ==== END CRYSTAL JELLY GEOMETRY (JS) ==== */
const JLY_WGSL = /*wgsl*/`
// one beat: a quick contraction, then a slow relaxation (0 relaxed .. 1 contracted)
fn jlyBeat(x: f32) -> f32 { let f = fract(x); return select(1. - ss(.28, 1., f), ss(0., .28, f), f < .28); }
fn jlyRot(v: vec3f, ax: f32, az: f32) -> vec3f {
  let a = vec3f(v.x, v.y * cos(ax) - v.z * sin(ax), v.y * sin(ax) + v.z * cos(ax));
  return vec3f(a.x * cos(az) - a.y * sin(az), a.x * sin(az) + a.y * cos(az), a.z);
}
fn jlyH3(p: vec3f) -> vec3f { var q = fract(p * vec3f(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yxx) * q.zyx); }
struct JO { @builtin(position) cp: vec4f, @location(0) wp: vec3f, @location(1) n: vec3f, @location(2) op: vec3f, @location(3) @interpolate(flat) pd: vec4f, @location(4) @interpolate(flat) dz: f32 };
// Each jelly in view, worked out on the CPU (main.js, jellies()): a = its place (before it drifts) and bell diameter
// in metres, b.x its seed
@vertex fn vsJelly(@location(0) p: vec3f, @location(1) n: vec4f, @location(2) ia: vec4f, @location(3) ib: vec4f) -> JO {
  var o: JO;
  var C = ia.xyz; let S = ia.w; let seed = ib.x;
  let t = g.cam.w;
  let ph = t / (1.7 + .8 * fract(seed * 7.3)) + seed * 3.;
  let k = jlyBeat(ph);
  C += vec3f(sin(t * .045 + seed * 6.), .35 * sin(t * .09 + seed * 4.), cos(t * .05 + seed * 5.)) * 1.2;
  C.y += .05 * S * sin(ph * TAU - 1.2);
  let part = i32(n.w * 4. + .5);
  var l = p; var ln = n.xyz;
  let a = atan2(p.z, p.x);
  if (part == 2) {                                                // tentacles: follow the margin, trail and sway
    let u = clamp(-p.y / .95, 0., 1.);
    let sh = mix(1. - .15 * k, 1. - .05 * k, u);
    // each jelly its own tentacle length (0.6-1.6x) and its own pattern of long and short ones (0.6-1.4x each,
    // from its seed and the tentacle's place round the margin), each slowly stretching and drawing in (+-15%)
    let ti = floor((a / TAU + .5) * 72.); let hj = jlyH3(vec3f(seed * 97., ti, 5.));
    let st = mix(.6, 1.6, fract(seed * 41.3 + .13)) * mix(.6, 1.4, hj.x) * (1. + .15 * sin(t * (.07 + .05 * hj.y) + hj.z * 30.));
    l = vec3f(p.x * sh, p.y * st + .08 * k * u, p.z * sh);
    l += vec3f(sin(t * .8 + a * 3. + u * 4. + seed * 9.), .3 * sin(t * .6 + a * 5. + u * 3.), cos(t * .7 + a * 2. + u * 3.5 + seed * 5.)) * .07 * pow(u, 1.4) * st;
  } else {                                                        // bell, velum, bulbs, mouth: the margin squeezes in
    let sh = 1. - .15 * k * (1. - clamp(p.y / .26, 0., 1.));
    l = vec3f(p.x * sh, p.y * (1. + .1 * k), p.z * sh);
  }
  // every jelly its own shape: bell width and height each up to 20% more or less than the model, apart
  let wx = 1. + .2 * (2. * fract(seed * 13.7 + .31) - 1.); let hy = 1. + .2 * (2. * fract(seed * 29.3 + .57) - 1.);
  l = vec3f(l.x * wx, l.y * hy, l.z * wx); ln = normalize(vec3f(ln.x / wx, ln.y / hy, ln.z / wx));
  let tx = .18 * sin(t * .21 + seed * 7.); let tz = .18 * cos(t * .17 + seed * 4.);
  l = jlyRot(l, tx, tz); ln = jlyRot(ln, tx, tz);
  let w = C + l * S;
  o.cp = g.vp * vec4f(w, 1.); o.wp = w; o.n = ln; o.op = p; o.pd = vec4f(f32(part), seed, k, S);
  // how close the diver may come before it lights up: a new random distance (1-2 m) about every 20 s, blended,
  // so every encounter is different
  let q = t / 20. + seed * 7.; let qi = floor(q);
  let near = 1. + mix(jlyH3(vec3f(seed * 97., qi, 1.)).x, jlyH3(vec3f(seed * 97., qi + 1., 1.)).x, ss(.9, 1., fract(q)));
  o.dz = ss(near + .25, near - .25, distance(C, g.cam.xyz));     // disturbed: the diver came closer than that
  return o;
}
// premultiplied colour: nearly clear jelly that shows by the light it scatters, white canals and gonads, and the
// green light organs around the margin. Like the real animal they are dark at rest and only light up when disturbed:
// when the diver comes closer than the jelly's current distance (random, 1-2 m, a new one about every 20 s), waves of green light run round the margin and every light point flickers;
// they fade again as the diver moves away. (The light is the jelly's own: it needs no light source.)
@fragment fn fsJelly(i: JO, @builtin(front_facing) ff: bool) -> @location(0) vec4f {
  let part = i32(i.pd.x + .5); let o = i.op; let k = i.pd.z;
  let V = normalize(g.cam.xyz - i.wp); var n = normalize(i.n); if (!ff) { n = -n; }
  let ndv = abs(dot(n, V)); let rim = pow(1. - ndv, 2.);
  let z = zone(i.wp);
  let rad = length(o.xz); let ang = atan2(o.z, o.x);
  var a = .08 + .42 * rim; var tint = vec3f(.93, .96, 1.); var emi = vec3f(0.);
  let TE = torch(i.wp); let TEs = TE * .12;                          // torch light scattered by the jelly stays soft
  let t = g.cam.w;
  let wave = .5 + .5 * sin(ang * 3. - t * 5. + i.pd.y * 20.);          // light running round the margin
  let dotId = floor(ang / TAU * 100. + .5);
  let flick = .6 + .4 * sin(t * (7. + 5. * fract(dotId * .618)) + dotId);
  let glow = .015 + i.dz * (.9 + 1.6 * wave) * flick;
  if (part == 4 || part == 3) {
    let cn = 100.; let q = abs(fract(ang / TAU * cn + .5) - .5) * TAU * max(rad, .01) / cn;
    let canal = ss(.0034, .001, q) * ss(.07, .1, rad) * ss(.5, .47, rad);
    a = max(a, canal * .6);
    if (part == 3) {
      let gon = ss(.009 * (1. + .5 * sin(rad * 160. + ang * 3.)), .002, q) * ss(.16, .2, rad) * ss(.43, .38, rad);
      a = max(a, gon * .6); tint = mix(tint, vec3f(.95, .93, 1.), gon);
    }
    a = max(a, ss(.1, .07, rad) * .22);                              // stomach
    let dts = ss(.0036, .0012, length(vec2f((fract(ang / TAU * cn) - .5) * TAU * rad / cn, rad - .485)));
    let band = ss(.012, .0, abs(rad - .485)) * ss(.03, .0, abs(o.y));
    emi = vec3f(.25, 1., .45) * (dts * 4. * ss(.02, .0, abs(o.y)) + band * .3) * glow;
    a = max(a, band * .2);
  } else if (part == 2) {
    a = .2 + .3 * rim; tint = vec3f(.95, .97, 1.);
    emi = vec3f(.2, .8, .4) * ss(-.03, -.006, o.y) * .8 * glow;
  } else if (part == 1) {
    a = .12 + .3 * rim; tint = vec3f(.93, .88, .96);
  } else {
    a = .35; emi = vec3f(.25, 1., .45) * .7 * glow;
  }
  let L = g.sun.xyz;
  let sc = sunE(i.wp.y, z) * (.25 + .75 * pow(sat(dot(-V, L) * .5 + .5), 4.));
  // (bright: the glassy tissue scatters the light round it, so up close it reads white against the water, not grey)
  // (and the light of the water round it, which it scatters too: so close up, with little water between you and it,
  // it stays as white as it looks from afar, not grey)
  let wl = fogIn(i.wp, -V, 60., z, L) * 1.6;
  var c = tint * (sc * 2.4 + amb(i.wp, n, 1., z) * 2.6 + side(i.wp, n, 1., z) * 1.2 + TEs * (.6 + rim) + wl);
  // (the water between it and you, as fog() does: from above the surface only the part under it, and at the
  // brightness things under water have, UWL)
  let v = i.wp - g.cam.xyz; let d0 = length(v); let rd = v / d0; var ro = g.cam.xyz; var d = d0; var kk = 1.;
  if (ro.y > 0.) { let ts = ro.y / max(-rd.y, 1e-6); ro += rd * ts; d = max(d0 - ts, 0.); kk = ${UWL}; }
  let T = exp(-SIG.g * d) * ss(.2, .6, d0);
  c = c * T + fogIn(ro, rd, d, z, g.sun.xyz) * (1. - T);
  a *= mix(.25, 1., T) * ss(30., 22., d0);                            // gone before the edge of the placement area
  if (part == 2) { a *= mix(.35, 1., ss(8., 2., d0)); }               // (the thin tentacles fade to a haze with distance)
  // (like glass, it lets most of what is behind it through: it hides only 35% of what its own light covers, so in
  // front of bright sand it is a faint glassy shape, never a darker disc)
  return vec4f(min((c * a + emi * exp(-SIG.g * d) * ss(30., 22., d0)) * kk, vec3f(20.)), a * .35);
}
`;
