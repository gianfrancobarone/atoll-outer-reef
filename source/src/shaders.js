// ============================================================================
// WGSL sources
// ============================================================================

const W_NOISE = /*wgsl*/`
fn ss(a: f32, b: f32, x: f32) -> f32 { let t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
fn h31(p: vec3f) -> f32 { var q = fract(p * vec3f(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
fn h33(p: vec3f) -> vec3f { var q = fract(p * vec3f(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yxx) * q.zyx); }
fn vn(p: vec3f) -> f32 {
  let i = floor(p); let f = fract(p); let u = f * f * (3. - 2. * f);
  return mix(mix(mix(h31(i), h31(i + vec3f(1., 0., 0.)), u.x), mix(h31(i + vec3f(0., 1., 0.)), h31(i + vec3f(1., 1., 0.)), u.x), u.y),
             mix(mix(h31(i + vec3f(0., 0., 1.)), h31(i + vec3f(1., 0., 1.)), u.x), mix(h31(i + vec3f(0., 1., 1.)), h31(i + vec3f(1., 1., 1.)), u.x), u.y), u.z);
}
fn fbm(p: vec3f, n: i32) -> f32 {
  var a = .5; var s = 0.; var q = p;
  for (var i = 0; i < n; i++) { s += a * vn(q); q = q * 2.03 + vec3f(17.1, 31.7, 5.3); a *= .5; }
  return s / (1. - 2. * a);
}
fn wor(p: vec3f) -> f32 {
  let i = floor(p); let f = fract(p); var d = 9.;
  for (var x = -1; x <= 1; x++) { for (var y = -1; y <= 1; y++) { for (var z = -1; z <= 1; z++) {
    let o = vec3f(f32(x), f32(y), f32(z)); let r = o + h33(i + o) - f; d = min(d, dot(r, r));
  } } }
  return sqrt(d);
}
`;

// ---------------------------------------------------------------- terrain density (compute)
const W_DENS = W_NOISE + /*wgsl*/`
struct U { n: vec4u, o: vec4f, c: vec4u };
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var<storage, read_write> D: array<f32>;
@group(0) @binding(2) var<storage, read> P: array<vec4f>;
fn smax(a: f32, b: f32, k: f32) -> f32 { let h = max(k - abs(a - b), 0.) / k; return max(a, b) + h * h * k * .25; }
fn smin(a: f32, b: f32, k: f32) -> f32 { return -smax(-a, -b, k); }
fn seg2(p: vec2f, a: vec2f, b: vec2f) -> f32 { let pa = p - a; let ba = b - a; let h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0., 1.); return length(pa - ba * h); }
fn seg3(p: vec3f, a: vec3f, b: vec3f) -> f32 { let pa = p - a; let ba = b - a; let h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0., 1.); return length(pa - ba * h); }
// The atoll, from the centre out: a sandy lagoon with coral heads, the back reef, a reef flat just under the surface
// the fore reef with its spurs and sand grooves, a terrace, and the wall: a steep drop
// with ledges and undercuts to the sand at 30 m. The sand is not in this grid: it is a function (sandH), drawn as a
// mesh that follows the camera (W_SAND) and sloping down for ever.
fn dens(p: vec3f) -> f32 {
  let w = vec3f(fbm(p * .04 + 11., 3), fbm(p * .04 + 47., 3), fbm(p * .04 + 83., 3)) - .5;
  let q = p + w * vec3f(9., 4., 9.);
  let th = atan2(q.z, q.x);
  let shp = 1. + .11 * sin(2. * th + .6) + .06 * sin(3. * th - 1.2) + .035 * sin(5. * th + 2.);
  let r = length(q.xz) / shp;
  let nl = fbm(vec3f(q.xz * .02, 3.), 4) - .5;
  let ns = fbm(vec3f(q.xz * .09, 9.), 3) - .5;
  // floor height along the radius
  let lag = -14. - 3. * ss(50., 8., r) + 5. * nl + .7 * ns;
  var h = mix(lag, -3.6 + 2.2 * nl + ns, ss(50., 65., r));
  let f = ss(79., 102., r);
  h = mix(h, -20.5 + 4. * nl + ns, pow(f, 1.25));
  let gph = fract(th * 4.61549 + w.x * 1.6 + nl * 1.5);
  let gr = ss(.21, .06, abs(gph - .5));
  let wf = ss(75., 83., r) * ss(105., 96., r);
  h -= 3.4 * gr * wf;
  // passes through the rim
  var clr = 0.; var pd = 0.;
  let kc = (u.c.x + u.c.y + u.c.z) * 2u;
  for (var i = 0u; i < u.c.w; i++) {
    let a = P[kc + i * 2u]; let b = P[kc + i * 2u + 1u];
    let c = 1. - ss(0., b.y, seg2(q.xz, a.xy, a.zw) - b.x);
    if (c > clr) { clr = c; pd = b.z; }
  }
  h = mix(h, min(h, pd + 2.5 * nl), clr);
  var d = h - p.y;
  // the wall
  let rw = 107. + 9. * (fbm(vec3f(q.x * .028, 1., q.z * .028), 3) - .5) + 6. * (fbm(vec3f(q.x * .06, p.y * .085, q.z * .06) + 5., 3) - .5)
    + 2.4 * sin(p.y * .2 + w.y * 4.) - 3.2 * ss(-20., -27., p.y) * ss(-44., -31., p.y) + 1.5 * sin(th * 11. + nl * 6.);
  d = smin(d, (rw - r) * .9, 5.);
  // coral heads and pinnacles
  var dm = -1e3;
  let tn = 2. * (fbm(vec3f(q.xz * .09, 2.), 3) - .5);
  var k = 0u;
  for (var i = 0u; i < u.c.x; i++) {
    let a = P[k]; let b = P[k + 1u]; k += 2u;
    let yr = clamp((p.y - h) / (b.y - h), 0., 1.3);
    var e = seg2(q.xz, a.xy, a.zw) - b.x;
    e -= b.z * ss(.3, .92, yr) + 3. * (1. - yr) * (1. - yr) - b.w * ss(.0, .5, yr) * (1. - ss(.5, 1., yr));
    dm = smax(dm, smin(-e, b.y + tn - p.y, 3.), 2.5);
  }
  d = smax(d, dm, 3.);
  for (var i = 0u; i < u.c.y; i++) {
    let a = P[k]; let b = P[k + 1u]; k += 2u;
    var rr = p + w * 3. - a.xyz;
    let cs = cos(a.w); let sn = sin(a.w);
    rr = vec3f(cs * rr.x + sn * rr.z, rr.y / b.z, -sn * rr.x + cs * rr.z);
    d = smax(d, b.y - length(vec2f(length(rr.xy) - b.x, rr.z)), 1.5);
  }
  // rock detail: next to none on the sand of the lagoon, the grooves and the passes
  let hg = p.y - h;
  let reef = ss(54., 64., r) * (1. - .88 * max(gr * wf, clr));
  let rk = max(mix(.07, 1., ss(.6, 4.5, hg)), max(reef, ss(-.5, 2., dm)));
  d += rk * ((.5 - wor(p * .17 + w * 2.)) * 3.4 + (.5 - wor(p * .41 + 7.)) * 1.3 + (fbm(p * .3, 3) - .5) * 2.2);
  d += rk * 2.0 * (abs(fract(p.y * .21 + w.y * 2.2) - .5) - .25) * ss(-4., -9., p.y);
  for (var i = 0u; i < u.c.z; i++) {
    let a = P[k]; let b = P[k + 1u]; k += 2u;
    d = smin(d, seg3(p + w * 2., a.xyz, b.xyz) - a.w, 2.);
  }
  // nothing comes closer to the surface than the reef flat
  return min(d, -2.1 - p.y);
}
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) id: vec3u) {
  if (any(id >= u.n.xyz)) { return; }
  var d = dens(u.o.xyz + vec3f(id) * u.o.w);
  if (id.x == 0u || id.z == 0u || id.x == u.n.x - 1u || id.z == u.n.z - 1u || id.y == u.n.y - 1u) { d = -1.; }
  D[id.x + u.n.x * (id.y + u.n.y * id.z)] = d;
}
`;

// ---------------------------------------------------------------- fullscreen helpers
const W_FS = /*wgsl*/`
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32(i32(i & 1u) * 4 - 1), f32(i32(i >> 1u) * 4 - 1), 0., 1.); }
`;

// rock detail texture (tileable): rg = slope, b = height, a = mottling
const W_DETAIL = W_NOISE + W_FS + /*wgsl*/`
fn hp(p: vec2f, per: f32) -> f32 { return h31(vec3f(p - per * floor(p / per), per)); }
fn tn(p: vec2f, per: f32) -> f32 {
  let i = floor(p); let f = fract(p); let u = f * f * (3. - 2. * f);
  return mix(mix(hp(i, per), hp(i + vec2f(1., 0.), per), u.x), mix(hp(i + vec2f(0., 1.), per), hp(i + vec2f(1., 1.), per), u.x), u.y);
}
fn tf(uv: vec2f, per: f32, n: i32) -> f32 { var a = .5; var s = 0.; var pr = per; for (var i = 0; i < n; i++) { s += a * tn(uv * pr + f32(i) * 7.3, pr); pr *= 2.; a *= .5; } return s / (1. - 2. * a); }
fn tw(p: vec2f, per: f32) -> vec3f {
  let i = floor(p); let f = fract(p); var d = vec2f(9.); var id = 0.;
  for (var x = -1; x <= 1; x++) { for (var y = -1; y <= 1; y++) {
    let o = vec2f(f32(x), f32(y)); let c = i + o; let cw = c - per * floor(c / per);
    let hh = h33(vec3f(cw, per)); let r = o + hh.xy - f; let l = dot(r, r);
    if (l < d.x) { d.y = d.x; d.x = l; id = hh.z; } else if (l < d.y) { d.y = l; }
  } }
  return vec3f(sqrt(d), id);
}
fn H(uv: vec2f) -> f32 {
  let wq = uv + .11 * (vec2f(tf(uv, 3., 4), tf(uv + .5, 3., 4)) - .5);
  let f = tf(wq, 3., 8);
  let r1 = 1. - abs(tf(wq + 1.7, 5., 6) * 2. - 1.);
  let cr = min(abs(tf(wq + 4.1, 4., 5) * 2. - 1.) * 7., 1.);
  let cr2 = min(abs(tf(wq.yx + 2.3, 9., 4) * 2. - 1.) * 9., 1.);
  let pt = tw(wq * 29., 29.);
  let pit = (1. - ss(.0, .34, pt.x)) * step(.62, pt.z);
  return f * .50 + r1 * r1 * .24 + cr * cr2 * .26 - pit * .07;
}
@fragment fn fs(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let uv = fc.xy / 1024.; let e = 1. / 1024.;
  let h = H(uv);
  let gx = H(uv + vec2f(e, 0.)) - H(uv - vec2f(e, 0.)); let gy = H(uv + vec2f(0., e)) - H(uv - vec2f(0., e));
  let s = clamp(vec2f(gx, gy) * 1024. * .5 * .075, vec2f(-1.), vec2f(1.));
  return vec4f(-s * .5 + .5, h, tf(uv + 3.7, 3., 5));
}
`;

// blit / mip / bloom chain
const W_BLIT = W_FS + /*wgsl*/`
@group(0) @binding(0) var t: texture_2d<f32>;
@group(0) @binding(1) var s: sampler;
fn uvOf(fc: vec4f, k: f32) -> vec2f { return fc.xy * k / vec2f(textureDimensions(t)); }
@fragment fn fsMip(@builtin(position) fc: vec4f) -> @location(0) vec4f { return textureSampleLevel(t, s, uvOf(fc, 2.), 0.); }
fn kar(c: vec3f) -> vec4f { let w = 1. / (1. + max(c.r, max(c.g, c.b))); return vec4f(c * w, w); }
@fragment fn fsDown0(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let uv = uvOf(fc, 2.); let e = 1. / vec2f(textureDimensions(t));
  let a = kar(min(textureSampleLevel(t, s, uv + e * vec2f(-1., -1.), 0.).rgb, vec3f(24.)));
  let b = kar(min(textureSampleLevel(t, s, uv + e * vec2f(1., -1.), 0.).rgb, vec3f(24.)));
  let c = kar(min(textureSampleLevel(t, s, uv + e * vec2f(-1., 1.), 0.).rgb, vec3f(24.)));
  let d = kar(min(textureSampleLevel(t, s, uv + e * vec2f(1., 1.), 0.).rgb, vec3f(24.)));
  let m = a + b + c + d;
  return vec4f(m.rgb / m.a, 1.);
}
@fragment fn fsDown(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let uv = uvOf(fc, 2.); let e = 1. / vec2f(textureDimensions(t));
  return (textureSampleLevel(t, s, uv + e * vec2f(-1., -1.), 0.) + textureSampleLevel(t, s, uv + e * vec2f(1., -1.), 0.)
        + textureSampleLevel(t, s, uv + e * vec2f(-1., 1.), 0.) + textureSampleLevel(t, s, uv + e * vec2f(1., 1.), 0.)) * .25;
}
@fragment fn fsUp(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let uv = uvOf(fc, .5); let e = .75 / vec2f(textureDimensions(t));
  return (textureSampleLevel(t, s, uv + e * vec2f(-1., -1.), 0.) + textureSampleLevel(t, s, uv + e * vec2f(1., -1.), 0.)
        + textureSampleLevel(t, s, uv + e * vec2f(-1., 1.), 0.) + textureSampleLevel(t, s, uv + e * vec2f(1., 1.), 0.)) * .25;
}
`;

// animated water texture: r = caustic, ba = surface slope
const W_WATER = W_FS + /*wgsl*/`
@group(0) @binding(0) var<uniform> tm: vec4f;
fn caus(uv: vec2f, t: f32) -> f32 {
  let p = uv * 6.2831853;
  var i = p; var c = 0.;
  for (var n = 1; n <= 5; n++) {
    let tt = t * (1. - 3.5 / f32(n));
    i = p + vec2f(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    let s = sin(i.x + tt); let k = cos(i.y + tt);
    c += abs(s * k) / (1.25 * sqrt(s * s + k * k) + 1e-4);
  }
  c = 1.17 - pow(c / 5., 1.4);
  return pow(abs(c), 8.);
}
const WK = array<vec3f, 10>(vec3f(1., 2., 1.), vec3f(-2., 1., .9), vec3f(3., 1., .6), vec3f(1., -4., .5), vec3f(4., 3., .4),
  vec3f(-3., 5., .32), vec3f(6., -2., .28), vec3f(5., 7., .2), vec3f(-8., 3., .18), vec3f(2., 11., .14));
@fragment fn fs(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let uv = fc.xy / ${WATER}.; let t = tm.x;
  let c = caus(uv, t * .45 + 23.);
  let wu = uv + .02 * vec2f(sin(6.2831853 * (uv.y * 2. + .1 * t)), cos(6.2831853 * (uv.x * 3. - .07 * t)));
  var s = vec2f(0.);
  for (var i = 0; i < 10; i++) {
    let k = WK[i];
    s += k.xy * k.z * cos(dot(k.xy, wu) * 6.2831853 + t * (.5 + .35 * sqrt(length(k.xy))) * select(-1., 1., (i & 1) == 0) + f32(i) * 1.7);
  }
  // (green: a second, slower and broader caustic pattern, for the deeper water: see caus() below)
  let c2 = caus(uv.yx + .31, t * .2 + 57.);
  return vec4f(c, c2, s * .06);
}
`;

// ---------------------------------------------------------------- shared scene code
// mantas: x, y, z, radius of the circle, phase, speed (signed), size, seed. Here, not in world.js, because the shaders
// that receive their shadow need to know where they are
// The mantas and the blacktip reef sharks share the reef, drawn anew on every visit: 4-6 of them, 1 or 2 mantas and
// the rest blacktips, 3-5 (with only 4, 1 manta and 3 blacktips; the grey reef shark is not counted). The mantas swim these circles (picked from the candidates below at
// random); the blacktips' paths are worked out in main.js, so the shaders need only the mantas.
const MANTA_C = [[100, -9.5, 12, 6, 0.029, -0.08, 3.0, 0.4], [-18, -9, 30, 8, 1, 0.09, 2.5, 0.1], [140, -14, -60, 22, 0.3, 0.06, 4.8, 0.7], [-130, -18, 130, 20, 5, -0.075, 3.8, 0.55], [40, -20, -134, 18, 2.2, 0.07, 4.4, 0.85]];
// MTB, BTB: the mantas' and the blacktips' behaviour as edited in the studio (its Behaviours tab; empty: as they always
// were). MTB by manta (its place in MANTA_C): path [[x, y, z], ...], a closed loop it swims instead of its circle;
// speed (m/s); bob [height (m), rises per lap]. BTB by blacktip (1st: the circle or figure-eight over the reef; 2nd and
// 3rd: round the lagoon; 4th and 5th: circles over the reef): path, its waypoints each at their own depth; speed (its
// pace, m/s); rise: true, now and then up until its fin cuts the surface. Any of them (and a big school in SCHB, and the grey reef shark's GRB) may have a second path, path2, and
// swap: the chance that each time it comes to where the two meet it takes the other one. In the studio all five of each are there, to edit any; the game still picks some at random.
// (BTB: the blacktips' paths, fixed, the same every visit, laid out once with the game's own path finder clear of the
// rock: the 1st, 4th and 5th a circle over the reef with its figure-eight (path2: taken 3 times in 10 where they
// meet; each a circle round the middle of the one drawn, just touching the first, so it turns off along its way), the 2nd round the lagoon, the 3rd the same ring the other way 3 m down, rising to the surface now and then
// (rise). A blacktip with no entry here gets a path worked out when the game starts, as before.)
const MTB = {
  0: {path: [[146.17, -9.5, 4.6], [132.16, -9.5, -7.24], [112.78, -9.5, -1.49], [102.3, -9.5, 7.84], [102.3, -9.5, 16.16], [113.45, -9.5, 19.82], [130.56, -9.5, 16.99]],speed: 1.25},
  1: {speed: 0.75,bob: [0.25, 2]},
  2: {bob: [0.5, 2],path: [[162, -5.8, -60], [160.33, -5.8, -53.69], [155.56, -5.8, -48.33], [148.42, -5.8, -44.76], [140, -5.8, -43.5], [120.92, -5.8, -43.35], [99.94, -5.8, -45.31], [94.79, -5.8, -63.95], [101.72, -5.8, -72.51], [120.38, -5.8, -75.17], [131.05, -5.8, -76.06], [140, -5.8, -76.5], [148.42, -5.8, -75.24], [155.56, -5.8, -71.67], [160.33, -5.8, -66.31]],speed: 0.9},
};
const BTB = {
  0: {path: [[20.19, -10.71, 25.96], [17.32, -10.71, 25.26], [13.92, -10.71, 25.81], [11.41, -10.71, 27.37], [9.41, -10.71, 30.17], [8.76, -10.71, 33.05], [9.35, -10.71, 36.44], [10.95, -10.71, 38.93], [13.78, -10.71, 40.89], [16.68, -10.71, 41.5], [19.6, -10.71, 41.03], [22.52, -10.71, 39.22], [24.24, -10.71, 36.81], [25, -10.71, 33.45], [24.49, -10.71, 30.54], [22.63, -10.71, 27.64]],path2: [[14.76, -10.71, 25.56], [10.81, -10.71, 25.74], [7.1, -10.71, 24.4], [4.19, -10.71, 21.74], [2.51, -10.71, 18.17], [2.33, -10.71, 14.23], [3.68, -10.71, 10.52], [6.34, -10.71, 7.6], [9.91, -10.71, 5.93], [13.85, -10.71, 5.75], [17.56, -10.71, 7.09], [20.48, -10.71, 9.75], [22.15, -10.71, 13.32], [22.33, -10.71, 17.26], [20.99, -10.71, 20.97], [18.33, -10.71, 23.89]],swap: 0.3},
  1: {path: [[52.57, -9.5, 0], [52.98, -9.5, 8.53], [51.77, -9.5, 16.58], [49.21, -9.5, 24.97], [45.52, -9.5, 33.14], [40.46, -9.5, 40.75], [34.14, -9.5, 46.66], [25.83, -9.5, 50.6], [16.59, -9.5, 51.4], [7.58, -9.5, 49.29], [0.11, -9.5, 45.72], [-6.63, -9.5, 41.78], [-12.73, -9.5, 38.8], [-18.67, -9.5, 37], [-25.61, -9.5, 35.36], [-32.92, -9.5, 32.84], [-39.81, -9.5, 28.7], [-45.27, -9.5, 23.24], [-49.73, -9.5, 16.18], [-52.95, -9.5, 8.27], [-55.05, -9.5, -0.26], [-55.77, -9.5, -8.71], [-54.58, -9.5, -17.76], [-50.89, -9.5, -26.13], [-45.21, -9.5, -32.59], [-37.59, -9.5, -37.5], [-29.48, -9.5, -40.69], [-21.71, -9.5, -43.03], [-14.82, -9.5, -45.17], [-7.54, -9.5, -47.55], [0.12, -9.5, -49.35], [7.62, -9.5, -49.56], [15.35, -9.5, -47.54], [22.12, -9.5, -43.33], [27.68, -9.5, -37.83], [32.15, -9.5, -32.38], [36.75, -9.5, -26.75], [41.59, -9.5, -21.11], [46.4, -9.5, -14.86], [50.17, -9.5, -8.08]]},
  2: {path: [[50.17, -3, -8.08], [46.4, -3, -14.86], [41.59, -3, -21.11], [36.75, -3, -26.75], [32.15, -3, -32.38], [27.68, -3, -37.83], [22.12, -3, -43.33], [15.35, -3, -47.54], [7.62, -3, -49.56], [0.12, -3, -49.35], [-7.54, -3, -47.55], [-14.82, -3, -45.17], [-21.71, -3, -43.03], [-29.48, -3, -40.69], [-37.59, -3, -37.5], [-45.21, -3, -32.59], [-50.89, -3, -26.13], [-54.58, -3, -17.76], [-55.77, -3, -8.71], [-55.05, -3, -0.26], [-52.95, -3, 8.27], [-49.73, -3, 16.18], [-45.27, -3, 23.24], [-39.81, -3, 28.7], [-32.92, -3, 32.84], [-25.61, -3, 35.36], [-18.67, -3, 37], [-12.73, -3, 38.8], [-6.63, -3, 41.78], [0.11, -3, 45.72], [7.58, -3, 49.29], [16.59, -3, 51.4], [25.83, -3, 50.6], [34.14, -3, 46.66], [40.46, -3, 40.75], [45.52, -3, 33.14], [49.21, -3, 24.97], [51.77, -3, 16.58], [52.98, -3, 8.53], [52.57, -3, 0]],rise: true},
  3: {path: [[-39.99, -9.99, -10.48], [-42.54, -9.99, -12.85], [-45.32, -9.99, -13.9], [-48.79, -9.99, -13.83], [-51.94, -9.99, -12.36], [-53.96, -9.99, -10.18], [-55.2, -9.99, -6.93], [-55.13, -9.99, -3.95], [-53.76, -9.99, -0.77], [-51.21, -9.99, 1.6], [-48.43, -9.99, 2.65], [-44.96, -9.99, 2.58], [-41.81, -9.99, 1.11], [-39.79, -9.99, -1.07], [-38.55, -9.99, -4.32], [-38.62, -9.99, -7.3]],path2: [[-44.42, -9.99, -13.71], [-48.05, -9.99, -15.53], [-50.7, -9.99, -18.61], [-51.98, -9.99, -22.47], [-51.68, -9.99, -26.53], [-49.85, -9.99, -30.16], [-46.77, -9.99, -32.81], [-42.91, -9.99, -34.08], [-38.86, -9.99, -33.78], [-35.23, -9.99, -31.96], [-32.57, -9.99, -28.88], [-31.3, -9.99, -25.02], [-31.6, -9.99, -20.96], [-33.43, -9.99, -17.33], [-36.5, -9.99, -14.68], [-40.36, -9.99, -13.41]],swap: 0.3},
  4: {path: [[-1.57, -11.56, -29.77], [-3.98, -11.56, -27.26], [-7.63, -11.56, -25.71], [-11.11, -11.56, -25.72], [-14.34, -11.56, -27], [-17.16, -11.56, -29.79], [-18.48, -11.56, -33.01], [-18.52, -11.56, -36.49], [-17.01, -11.56, -40.15], [-14.53, -11.56, -42.59], [-11.33, -11.56, -43.95], [-7.85, -11.56, -44.04], [-4.16, -11.56, -42.57], [-1.69, -11.56, -40.13], [-0.29, -11.56, -36.95], [-0.25, -11.56, -32.98]],path2: [[-6.55, -11.56, -26.02], [-10.07, -11.56, -24.08], [-12.71, -11.56, -21.07], [-14.16, -11.56, -17.33], [-14.25, -11.56, -13.31], [-12.96, -11.56, -9.52], [-10.45, -11.56, -6.39], [-7.01, -11.56, -4.31], [-3.08, -11.56, -3.53], [0.89, -11.56, -4.14], [4.4, -11.56, -6.07], [7.05, -11.56, -9.09], [8.5, -11.56, -12.83], [8.58, -11.56, -16.84], [7.29, -11.56, -20.64], [4.78, -11.56, -23.77], [1.35, -11.56, -25.85], [-2.59, -11.56, -26.63]],swap: 0.3},
};
// RULES: the open-water swimmers that come by wherever you are, as edited in the studio (their rules, not a path):
//   sardines: { count (fish), radius (m), depth (m), bob: [height (m), seconds per rise and fall], arrive (s: how slowly
//   it drifts in), chance (that one comes, each time it may) };
//   dolphins: { pod: [least, most] and calves: [least, most] (how many: picked when the game starts), ring (m beyond
//   the grey reef shark's ring round the atoll), depth (m), speed (m/s), gap: [min, max] (s
//   between passes), leap: [min, max] (s between leaps on patrol) }.
// whale, marlin: { hours, name } only (1.6; their numbers: their rows of BIGS below). Any entry here, in MTB, BTB,
// GRB and SCHB may have hours (when it is there: hoursOn, quality.js) and a name (the studio's own label).
// (The whales, the marlin and the grey reef shark: their rows of BIGS below.) GRB: the grey reef shark's own route,
// { path: [[x, y, z], ...] }, a closed loop round the reef; each pass it swims the stretch of it by you, instead of a
// new route round the atoll.
//   dragonfish: { chance (that a 40 m square of the deep floor has one), floor (m: only where it is deeper), height (m
//   over the floor), radius (m, its loop), speed (m/s) };
//   lanternfish: { chance (that a 40 m cell of dark water has a shoal), depth (m: only below), clear (m over the floor),
//   count (in a shoal, up to 24), radius: [least, most] (m, their loops), speed (m/s) };
//   jellies: { chance (that a 30 m column of the upper water has a group), top, bottom (m: the depths they hang
//   between), size: [least, most] (m across), swarm (the chance a group is a swarm of 15-20) }.
const RULES = {sardines: {},dolphins: {},dragonfish: {},lanternfish: {},jellies: {chance: 0.1,top: 2.5,bottom: 22},whale: {},marlin: {}}, GRB = {};
const NREEF = 4 + (Math.random() * 3 | 0), NMANTA = self.STUDIO ? MANTA_C.length : NREEF > 4 && Math.random() < 0.5 ? 2 : 1;
const MANTAS = self.STUDIO ? MANTA_C.slice() : MANTA_C.map((m) => [Math.random(), m]).sort((a, b) => a[0] - b[0]).slice(0, NMANTA).map((m) => m[1]);
const NSHARK = self.STUDIO ? 5 : NREEF - NMANTA;
// (the mantas whose shadow the shaders work out from their circle: those that swim one)
const MSH = MANTAS.filter((m) => !(MTB[MANTA_C.indexOf(m)] && MTB[MANTA_C.indexOf(m)].path) && hoursOn(MTB[MANTA_C.indexOf(m)])),   // (1.6: none from one not there at this hour)
  MSH1 = MSH.length ? MSH : [[1e5, 0, 1e5, 1, 0, 0, 1, 0]];
// The big swimmers live out over deep water only, where the floor is 100 m down or more (from about 420 m off the
// centre of the atoll, far beyond the reef). While you are out there, now and then one comes by: a long straight pass
// with a gentle weave, roughly along the slope and on its seaward side, that begins about 150 m away (where the water
// has all but swallowed it), goes by 8-35 m from where you were when it began and
// goes on as far again. If it is still in sight at the end it dives, down into the dark, until it is lost from view.
// A pass that would take it over water less than 105 m deep does not happen. The grey reef shark is the exception: it
// roams the drop-off round the reef instead (roamPass in main.js). main.js swimmers() runs them; here for the same
// reason as the mantas (the shaders need to know how many).
//   length (m), kind (0 whale, 1 marlin, 4 grey reef shark), body lengths swum per tail beat, speed (m/s), half the pass (m), depth, depth
//   swing, nearest approach min, max (m), pause between passes min, max (s), follows (index or -1), aside, above (m),
//   behind (s)
const BIGS = [
  [13, 0, 0.7, 2.4, 150, -8.5, 1.2, 15, 35, 10, 30, -1, 0, 0, 0],   // humpback cow, 7-10 m down, near the surface
  [5, 0, 1.07, 2.4, 150, -8.5, 1.2, 0, 0, 0, 0, 0, 3.5, 2, 2.5],     // her calf, at her side, a little above and behind:
                                                                    // 0.45 beats a second (hers 0.26), smaller strokes
  [3.4, 1, 0.9, 3.5, 150, -25, 3.5, 8, 25, 10, 30, -1, 0, 0, 0],     // blue marlin, 21-29 m down, at a cruise
  [5.5, 4, 0.7, 1.4, 200, -17, 3, 6, 30, 30, 90, -1, 0, 0, 0],      // grey reef shark, the boss of the reef: bigger than
                                                                    // the blacktips (themselves twice life size), patrolling
                                                                    // round the atoll near the bottom (its route: greyPath
                                                                    // in main.js; depth and approach here unused)
];
// ---- individuals: no two of a kind quite alike, as the reef fish (reef/wgsl.js). VARQ: ?vary= in the address (0 all
// alike, 1 the default, up to 10). In the studio off (every one the creature as edited) until the fish editor's
// Variation is ticked. BIV: each creature's own, from the fish editor (Individuals): size (x its default length) and
// vary (x the default variation: 11% in size, either way, and a little in girth and colour)
const VARQ = (() => { const v = parseFloat(new URLSearchParams(location.search).get('vary')); return isFinite(v) ? Math.min(10, Math.max(0, v)) : 1; })();
let BIG_VAR = self.STUDIO ? 0 : VARQ;
const BIV = { shark: { size: 1, vary: 1 }, grey: { size: 1, vary: 1 }, marlin: { size: 1, vary: 1 }, humpback: { size: 1, vary: 1 }, dolphin: { size: 1, vary: 1 }, manta: { size: 1, vary: 1 }, dragonfish: { size: 1, vary: 1 }, sardine: { size: 1, vary: 1 }, lantern: { size: 1, vary: 1 } };
const BIVK = Object.keys(BIV), BVR = Math.random();
// a normal draw round 0 (sd 1), cut at 2.2 either way
const gaussJS = () => { const u = Math.random() || 1e-9, v = Math.random(); return Math.max(-2.2, Math.min(2.2, Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2831853 * v))); };
// how much one kind differs, and a new one's size: its creature's size times a draw round 1 (11% at the default)
const bivK = (k) => BIG_VAR * BIV[k].vary;
const bivDraw = (k) => Math.max(0.1, 1 + 0.11 * bivK(k) * gaussJS()), bivSize = (k) => BIV[k].size * bivDraw(k);
// (each manta's own draw, MDR: its size is MANTA_C's, times the Behaviours' (MTB size), its creature's and this)
// (the big swimmers' own: BIVB their creature in BIV by kind; BSD the seed of each one's looks, BFS a follower's (the
// calf's) size, drawn with each pass, main.js startPass)
const BIVB = { 0: 'humpback', 1: 'marlin', 4: 'grey' }, BSD = BIGS.map(() => Math.random()), BFS = BIGS.map((b) => bivSize(BIVB[b[1]]));
const MDR = MANTA_C.map(() => bivDraw('manta')), mantaSz = (i) => MANTA_C[i][6] * ((MTB[i] && MTB[i].size) || 1) * BIV.manta.size * MDR[i];
// (the shaders' copy, in the order of BIV: BIV how much each differs, BIS its size; BVR new each visit, so the same
// seeds make other faces. The studio swaps the line when they change: bivFix)
const bivWGSL = () => `var<private> BIV: array<f32, 9> = array<f32, 9>(${BIVK.map((k) => bivK(k).toFixed(3)).join(', ')}); var<private> BIS: array<f32, 9> = array<f32, 9>(${BIVK.map((k) => BIV[k].size.toFixed(3)).join(', ')}); const BVR: f32 = ${BVR.toFixed(4)};`;
const BIV_LINE0 = bivWGSL(), bivFix = (code) => code.split(BIV_LINE0).join(bivWGSL());
// the clouds stand in one arc of the horizon, 90 to 180 degrees wide, somewhere else on every visit
const CLOUDW = (0.25 + Math.random() * 0.25).toFixed(4), CLOUDC = Math.random().toFixed(4);
// (1.7) The night's glowing plankton (dinoflagellates: each flashes for a moment when the water round it is stirred): its
// colour as bright on the screen as it is meant to be (so divided by NIGHTX, the night's exposure: it makes its own
// light), in the foam and the drifting specks' twinkles (W_SPR); the dolphins' and whales' glow has its own (bioG). PKE:
// how many of them leave a glowing trail at once (main.js, plankton), each with PKH points of where it has been
const PKE = 20, PKH = 10, PKN = LV ? 1 : PKE * (PKH + 1);
const S_G = /*wgsl*/`
const PLK_GLOW = vec3f(.1, .62, 1.) * ${NIGHT ? (0.32 / NIGHTX).toFixed(4) : '0.'};
// tp: torch position, brightness (0 off); td: its direction; bg: the big swimmers, 3 per one (main.js swimmers())
// sc0: the sardine school's centre and radius (0: none), sc1: its seed; dv0, dv1: a lanternfish shoal and a dragonfish
// called up in developer mode (w > 0: there); mt: where the hunting marlin is and was 0.6, 1.2 ... 3 s ago (w: how
// hard the sardines still shy from that spot)
struct G { vp: mat4x4f, sm: mat4x4f, cam: vec4f, right: vec4f, up: vec4f, fwd: vec4f, sun: vec4f, res: vec4f, mis: vec4f, tp: vec4f, td: vec4f, bg: array<vec4f, ${BIGS.length * 3}>, sc0: vec4f, sc1: vec4f, dv0: vec4f, dv1: vec4f, mt: array<vec4f, 6>, wk: array<vec4f, 62>, sp: array<vec4f, 192>, bt: array<vec4f, 12>, rl: array<vec4f, 4>, dn: array<vec4f, 65>, wh: array<vec4f, 4>, pk: array<vec4f, ${PKN}> }; // (sp: the live splashes, splash.js)
// the lagoon's water (z = 0; the open ocean's at z = 1 in sg(), PCOL, KDZ). SIG: how fast the view is hazed, per
// colour; WCOL: the haze's colour. Clearer and bluer than it was (.058, .0235, .0195 and .16, .58, .90: a milky teal-
// green veil even at 10-15 m): half of a thing's blue is now replaced by haze at ~50 m (was ~35), its green at ~37 m
// (~30), and the haze leans to cyan-blue rather than teal
const SIG = vec3f(.052, .0185, .0140);
const KD = vec3f(.056, .0245, .0170);
const WCOL = vec3f(.10, .50, .93);
const KDZ = vec3f(.072, .030, .0125);
const PCOL = vec3f(.055, .37, .95);
const SUNC = vec3f(1.7, 1.6, 1.45);
const TAU = 6.2831853;
const LOW = ${LV > 1};
fn sat(x: f32) -> f32 { return clamp(x, 0., 1.); }
fn ss(a: f32, b: f32, x: f32) -> f32 { let t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
fn ign(p: vec2f) -> f32 { return fract(52.9829189 * fract(dot(p, vec2f(.06711056, .00583715)))); }
fn hs(x: f32) -> f32 { return fract(sin(x * 127.1) * 43758.5453); }
fn kd(z: f32) -> vec3f { return mix(KD, KDZ, z); }
fn sg(z: f32) -> vec3f { return mix(SIG, vec3f(.050, .0175, .0115), z); }
fn fin(c: vec3f) -> vec4f { return vec4f(min(max(c, vec3f(0.)), vec3f(40.)), 1.); }
const KDF = vec3f(.070, .029, .0125);
// Below the reef the light dies out: past 30 m every metre takes another 3% of it, so it is half gone by 55 m and all but
// gone by 150. The slope goes on down for ever; down there only the torch shows anything.
const DK = .03;
fn deep(y: f32) -> f32 { return exp(-DK * max(-y - 30., 0.)); }
// The torch: a spot from the diver's hand, a cool white that loses its red first on the way out. Returns the light
// arriving at p (for a surface facing the torch); the way back to the eye is fog()'s.
const TORC = vec3f(.95, .97, 1.);
fn torch(p: vec3f) -> vec3f {
  if (g.tp.w <= 0.) { return vec3f(0.); }
  let v = p - g.tp.xyz; let d2 = dot(v, v); let d = sqrt(d2);
  let cs = dot(v, g.td.xyz) / max(d, 1e-4);
  let cone = ss(.83, .975, cs) + .1 * ss(.55, .86, cs);
  return TORC * (g.tp.w * cone / (d2 + 3.)) * exp(-SIG * d);
}
fn tdir(p: vec3f) -> vec3f { return normalize(g.tp.xyz - p); }
// the night sky's own light: a deep blue, lighter down to the horizon, paler and bluer under the full
// moon, a glow round the moon; in the picture's light (so divided by NIGHTX). The sky draws its stars, its moon and its
// clouds over it; the haze over the far sea is this, so the far pinnacle melts into it as by day
fn nightBase(rd: vec3f) -> vec3f {
  let y = max(rd.y, 0.); let mu = max(dot(rd, g.sun.xyz), 0.);
  var c = select(mix(vec3f(.024, .05, .125), vec3f(.005, .016, .06), 1. - exp(-y * 4.)), mix(vec3f(.08, .14, .27), vec3f(.025, .06, .19), 1. - exp(-y * 3.)), ${MOON === 1});
  if (${MOON === 1}) { c += vec3f(.16, .2, .3) * pow(mu, 10.) * .4 + vec3f(.3, .3, .32) * pow(mu, 120.) * .9; } // (the moon's glow; the starry night has none)
  return c / ${NIGHTX};
}
${PIN_HDR}
// the sea floor around the atoll: sand at 30 m under the wall, then a slope that steepens to 1 in 2 and never ends
// (the same function as sandH in world.js)
fn sandH(p: vec2f) -> f32 {
  let R = length(p); let x = max(R - 95., 0.);
  // swells a few hundred metres across, smaller waves on them, hollows here and there
  let a = 1.1 * sin(p.x * .021 + 2.1 * sin(p.y * .013)) * sin(p.y * .017 + 1.7 * sin(p.x * .011));
  let b = .45 * sin(p.x * .05 + 1.3 * sin(p.y * .031)) + .3 * sin(p.y * .073 + 1.7 * sin(p.x * .041));
  let c = .3 * sin(p.x * .19 + 2. * sin(p.y * .11)) * sin(p.y * .23 + 1.5 * sin(p.x * .13));
  let h = max(sin(p.x * .083 + 1.9 * sin(p.y * .047)) * sin(p.y * .071 + 2.3 * sin(p.x * .039)), 0.);
  let h0 = -30. - .12 * x - .33 * (x - 400. * (1. - exp(-x / 400.))) + (a + b + c - 1.4 * h * h * h) * ss(0., 60., x);
  return select(h0, max(h0, pinShelf(p)), PIN_ON); // (and out at sea, the shelf round the pinnacle: pinnacle.js)
}
// small dunes on the sand: crests 2-3 m apart that fork and die out, steeper on one side
fn mdune(p: vec2f) -> f32 {
  let q = vec2f(p.x * .83 + p.y * .56, p.y * .83 - p.x * .56);
  let ph = q.x * 2.6 + 1.8 * sin(q.y * .31 + .7 * sin(q.x * .17)) + .9 * sin(q.y * .9);
  return .065 * (sin(ph) + .25 * sin(2. * ph + 1.2)) * (.6 + .4 * sin(q.y * .13 + q.x * .07));
}
fn mduneG(p: vec2f) -> vec2f { let e = .07; return vec2f(mdune(p + vec2f(e, 0.)) - mdune(p - vec2f(e, 0.)), mdune(p + vec2f(0., e)) - mdune(p - vec2f(0., e))) / (2. * e); }
// The shadow map is baked once, so what moves is not in it. Mantas get theirs here: each is where its circle puts it
// at this moment (as in vsManta), and darkens what lies under it along the sun, softer the higher it swims.
fn mantaSh(p: vec3f) -> f32 {
  var M = array<vec4f, ${MSH1.length * 2}>(${MSH1.map((m) => `vec4f(${m.slice(0, 4).map((v) => v.toFixed(3)).join(',')}),vec4f(${m.slice(4).map((v) => v.toFixed(3)).join(',')})`).join(',')});
  var sh = 1.; let L = g.sun.xyz;
  for (var i = 0; i < ${MSH1.length}; i++) {
    let a = M[i * 2]; let b = M[i * 2 + 1];
    if (abs(p.x - a.x) > a.w + 30. || abs(p.z - a.z) > a.w + 30.) { continue; }
    let ta = g.cam.w * b.y + b.x;
    let P = a.xyz + vec3f(a.w * cos(ta), 2.5 * sin(2. * ta + b.w), a.w * .75 * sin(ta));
    let s = (P.y - p.y) / L.y; if (s < .4) { continue; }
    let T = normalize(vec2f(-a.w * sin(ta), a.w * .75 * cos(ta))) * sign(b.y);
    let r = (p + L * s - P).xz;
    let dk = abs(dot(r, T) + .1 * b.z) / (.7 * b.z) + abs(r.x * T.y - r.y * T.x) / (1.05 * b.z);
    let soft = min(.1 + s * .025, .6);
    sh = min(sh, 1. - .8 * ss(1. + soft, 1. - soft, dk) * ss(60., 15., s));
  }
  // the whales and the marlin: a soft ellipse, the length of the body and a quarter as wide
  for (var i = 0; i < ${BIGS.length}; i++) {
    let a = g.bg[i * 3]; let T = g.bg[i * 3 + 1].xyz;
    let s = (a.y - p.y) / L.y; if (s < .4 || s > 60.) { continue; }
    let r = (p + L * s - a.xyz).xz; let sz = a.w;
    if (dot(r, r) > sz * sz) { continue; }
    let t2 = normalize(T.xz);
    let e = vec2f(dot(r, t2) / (.5 * sz), (r.x * t2.y - r.y * t2.x) / (.13 * sz));
    let soft = min(.15 + s * .03, .7);
    sh = min(sh, 1. - .65 * ss(1. + soft, 1. - soft, length(e)) * ss(60., 15., s));
  }
  // the blacktips (main.js, btShadow): the same, slimmer (body and fins about an eighth of the length wide); near the
  // bottom, so sharper
  for (var i = 0; i < 6; i++) {
    let a = g.bt[i * 2]; if (a.w <= 0.) { continue; }
    let s = (a.y - p.y) / L.y; if (s < .3 || s > 40.) { continue; }
    let r = (p + L * s - a.xyz).xz; let sz = a.w;
    if (dot(r, r) > sz * sz) { continue; }
    let t2 = g.bt[i * 2 + 1].xy;
    let e = vec2f(dot(r, t2) / (.5 * sz), (r.x * t2.y - r.y * t2.x) / (.12 * sz));
    let soft = min(.1 + s * .03, .7);
    sh = min(sh, 1. - .6 * ss(1. + soft, 1. - soft, length(e)) * ss(40., 10., s));
  }
  return sh;
}
// The light the water scatters towards the eye along a ray of length d. The water's own light at height y goes as
// exp(k y), times deep(y) below 30 m: the integral is taken exactly in the two stretches (above and below 30 m), and up
// to the surface at most, so looking up from the deep shows the glow of the water above, fading smoothly with the angle.
fn fseg(y0: f32, v: f32, s: vec3f, kk: vec3f, c0: f32, t0: f32, t1: f32) -> vec3f {
  if (t1 <= t0) { return vec3f(0.); }
  var a = s - kk * v; a = select(a, vec3f(1e-4), abs(a) < vec3f(1e-4));
  // exp(kk * y(t) + c0 - s t) at both ends, in one exponent each (it never overflows, however deep)
  return (exp(kk * y0 + c0 - a * t0) - exp(kk * y0 + c0 - a * t1)) / a;
}
fn fogIn(ro: vec3f, rd: vec3f, d0: f32, z: f32, sun: vec3f) -> vec3f {
  let k = mix(KD, KDF, z); let s = sg(z); let y0 = ro.y; let v = rd.y;
  var d = d0; if (y0 < 0. && v > 0.) { d = min(d, -y0 / v); }
  let tc = select(1e9, (-30. - y0) / v, abs(v) > 1e-6);
  var I = vec3f(0.);
  if (y0 < -30.) {
    I += fseg(y0, v, s, k + DK, DK * 30., 0., select(d, min(d, tc), v > 0.));
    if (v > 0.) { I += fseg(y0, v, s, k, 0., tc, d); }
  } else {
    I += fseg(y0, v, s, k, 0., 0., select(d, min(d, tc), v < 0.));
    if (v < 0.) { I += fseg(y0, v, s, k + DK, DK * 30., tc, d); }
  }
  let mu = max(dot(rd, sun), 0.);
  let m2 = mu * mu;
  return mix(WCOL, PCOL, z) * s * I * (1.22 + .3 * m2 * m2);
}
`;

const S_B = S_G + /*wgsl*/`
@group(0) @binding(0) var<uniform> g: G;
// (1.7) the dolphins' and whales' bioluminescence (main.js, plankton): its colour as bright as it is to show on the
// screen, g.wh[1].w (0 off; by night its own level, the night's exposure taken out; in the studio by day, G, another)
fn bioG() -> vec3f { return vec3f(.16, .5, 1.) * g.wh[1].w; }   // (an electric blue, as in the photographs)
// (1.6) The dens' hollows (den.js), as they cut the reef: a point of the reef's rock, sand or corals inside one is not
// drawn, so only the den's own rock (dark as it should be) shows in it. dn[0].x: how many; each 4: (mouth, U), (the
// way out, how deep), (bending down, sideways, half height, half width), (centre y, z at the mouth, how far in front)
fn denCut(p: vec3f) -> bool {
  let n = i32(g.dn[0].x);
  for (var k = 0; k < n; k++) {
    let a = g.dn[1 + k * 4]; let v = p - a.xyz; let R = a.w * 1.4;
    if (dot(v, v) > R * R) { continue; }
    let b = g.dn[2 + k * 4]; let c = g.dn[3 + k * 4]; let e = g.dn[4 + k * 4];
    let U0 = select(vec3f(0., 1., 0.), vec3f(0., 0., 1.), abs(b.y) > .95);
    let S = normalize(cross(b.xyz, U0)); let Uu = cross(S, b.xyz);
    let q = vec3f(dot(v, b.xyz), dot(v, Uu), dot(v, S)) / a.w;
    if (q.x > e.z || q.x < b.w) { continue; }
    let u = max(0., -.4 - q.x);
    let dy = (q.y - (e.x - c.x * u * u)) / c.z; let dz = (q.z - (e.y + c.y * u * u)) / c.w;
    if (dy * dy + dz * dz < 1.) { return true; }
  }
  return false;
}
${BIV_LINE0}
// one of a kind: a normal draw (cut at 2.2) from its seed; its depth and width (4% and 3.5% at v = 1); its colours
// (brightness 6%, colour strength 10%)
fn bvG(s0: f32) -> f32 {
  let s = s0 + BVR * 17.31;
  let a = max(fract(sin(s * 127.1 + 311.7) * 43758.5453), 1e-4); let b = fract(sin(s * 269.5 + 183.3) * 43758.5453);
  return clamp(sqrt(-2. * log(a)) * cos(6.2831853 * b), -2.2, 2.2);
}
fn bvM(sd: f32, v: f32) -> vec2f { return max(vec2f(.5), 1. + v * vec2f(.04 * bvG(sd * 1.7 + .11), .035 * bvG(sd * 2.3 + .57))); }
fn bvAlb(a: vec3f, sd: f32, v: f32) -> vec3f {
  if (v <= 0.) { return a; }
  let y = dot(a, vec3f(.3, .59, .11));
  let c = mix(vec3f(y), a, max(0., 1. + v * .1 * bvG(sd * 3.1 + .29))) * max(.2, 1. + v * .06 * bvG(sd * 4.7 + .83));
  return max(c, vec3f(0.));
}
@group(0) @binding(1) var sR: sampler;
@group(0) @binding(2) var sC: sampler;
@group(0) @binding(3) var sS: sampler_comparison;
@group(0) @binding(4) var tSh: texture_depth_2d;
@group(0) @binding(5) var tW: texture_2d<f32>;
@group(0) @binding(6) var tD: texture_2d<f32>;
@group(0) @binding(7) var tV: texture_3d<f32>;
@group(0) @binding(8) var tM: texture_2d<f32>;
@group(0) @binding(9) var tC: texture_2d<f32>;
@group(0) @binding(10) var tPv: texture_2d<f32>; // (the mirror's picture, Ultra)
@group(0) @binding(11) var tSt: texture_2d<f32>; // (the real stars by night: stars.js)
@group(0) @binding(12) var tMn: texture_2d<f32>; // (the moon's face by night: stars.js)
fn shUV(p: vec3f) -> vec3f { let s = g.sm * vec4f(p, 1.); return vec3f(s.x * .5 + .5, .5 - s.y * .5, min(s.z, .9999) - .0007); }
fn shadow1(p: vec3f) -> f32 { let s = shUV(p); return textureSampleCompareLevel(tSh, sS, s.xy, s.z); }
fn shadow4(p: vec3f) -> f32 {
  let s = shUV(p); let e = 1.8 / ${SHADOW}.;
  return (textureSampleCompareLevel(tSh, sS, s.xy + vec2f(-e, -e), s.z) + textureSampleCompareLevel(tSh, sS, s.xy + vec2f(e, -e), s.z)
        + textureSampleCompareLevel(tSh, sS, s.xy + vec2f(-e, e), s.z) + textureSampleCompareLevel(tSh, sS, s.xy + vec2f(e, e), s.z)) * .25;
}
fn shadow9(p: vec3f) -> f32 {
  if (LOW) { return shadow1(p); }
  let s = shUV(p); let e = 2.1 / ${SHADOW}.; var a = 0.;
  for (var x = -1; x <= 1; x++) { for (var y = -1; y <= 1; y++) { a += textureSampleCompareLevel(tSh, sS, s.xy + vec2f(f32(x), f32(y)) * e, s.z); } }
  return a / 9.;
}
fn cuv(p: vec3f) -> vec2f { return p.xz - g.sun.xz * (p.y / g.sun.y); }
// ---- depth-aware caustics (prefix cau) ----
// Two layers of the game's caustic texture tW: r = fine net from short ripples (fast), g = broad bands from longer swell (slow).
// Depth h below the surface sets: which layer shows, how blurred it is (sun-disc + scattering blur, through the mip chain),
// how sharp the lines are, and how much contrast is left. The average brightness keeps the game's original curve,
// so the scene's exposure does not change; only the pattern does.
fn cauLod(T:f32,h:f32,d:f32)->f32{
  let tx=T/f32(textureDimensions(tW).x);            // metres per texel for a layer that repeats every T metres
  let w=max(.0085*h,d*1.6/max(g.res.y,1.));          // blur width: sun disc + scattering grows with depth; or one screen pixel at distance d
  return clamp(log2(max(w,1e-5)/tx),0.,4.);
}
fn cauE(k:f32)->f32{let x=k-1.;return exp(.0054+x*(.1432+x*(.1116-.0079*x)));}   // mean of r^k over the texture (measured, k 1..4), keeps every layer at mean 1
fn cauP(p:vec3f,d:f32)->vec3f{
  let q=cuv(p);let h=max(-p.y,0.);
  // fine net: cells of about 30 cm, thin bright lines over an even floor near the surface, washed out by about 9 m
  let Tf=1.6;let lf=cauLod(Tf,h,d);let kf=mix(3.,1.5,ss(.5,7.,h));let o=vec2f(.004,.0025);
  let f=pow(vec3f(textureSampleLevel(tW,sR,q/Tf+o,lf).r,textureSampleLevel(tW,sR,q/Tf,lf).r,textureSampleLevel(tW,sR,q/Tf-o,lf).r),vec3f(kf))*(.45/cauE(kf))+.55;
  // broad bands: cells of about 1.4 m, slower, the only pattern left deeper down
  let Tc=7.;let lc=cauLod(Tc,h,d);let kc=mix(2.2,1.2,ss(3.,22.,h));
  let b=pow(textureSampleLevel(tW,sR,q.yx/Tc+.37,lc).g,kc)*(.75/cauE(kc))+.25;
  let P=mix(vec3f(b),f*(.6+.4*b),ss(9.,1.5,h));
  return min(mix(vec3f(1.),P,ss(32.,8.,h)*ss(100.,35.,d)),vec3f(6.));   // contrast fades with depth (faint by 25 m, flat by 32 m) and with distance
}
fn caus(p:vec3f,d:f32)->vec3f{let M=mix(3.18,.33,max(ss(35.,100.,d),ss(-14.,-50.,p.y)));return M*cauP(p,d);}
fn caus2(p:vec3f,d:f32)->f32{let M=mix(2.2,.33,max(ss(35.,100.,d),ss(-14.,-50.,p.y)));return M*dot(cauP(p,d),vec3f(1./3.));}
fn sunE(y: f32, z: f32) -> vec3f { return SUNC * exp(kd(z) * (min(y, 0.) / g.sun.y)) * (.5 + .5 * sat(-y / 30.)) * deep(y); }
fn vol(p: vec3f) -> vec4f { return textureSampleLevel(tV, sC, (p - vec3f(-192., -56., -192.)) / vec3f(384., 60., 384.), 0.); }
fn amb(p: vec3f, n: vec3f, sky: f32, z: f32) -> vec3f {
  let up = n.y * .5 + .5;
  return mix(vec3f(.22, .60, .80), vec3f(.10, .44, .86), z) * exp(kd(z) * min(p.y, 0.) * 1.2) * (.3 + .7 * sky) * (.24 + .76 * up * up) * 1.3 * (.55 + .45 * sat(-p.y / 30.)) * deep(p.y) + vec3f(.003, .010, .016) * deep(p.y);
}
fn zone(p: vec3f) -> f32 { return mix(g.sun.w, textureSampleLevel(tM, sC, p.xz / 384. + .5, 0.).b, .2); }
fn side(p: vec3f, n: vec3f, open: f32, z: f32) -> vec3f { return mix(WCOL, PCOL, z) * exp(kd(z) * min(p.y, 0.)) * deep(p.y) * open * (1. - abs(n.y)) * .7; }
// skylight at most 150 m along the ray: past that, terrain and the background behind it (vsB) get the same haze
fn fog(c: vec3f, wp: vec3f, z: f32) -> vec3f {
  var ro = g.cam.xyz; let v = wp - ro; var d = length(v); let rd = v / d;
  // from above the water: only the part of the way below the surface is through water (a thing in the air is seen as
  // it is), so what is under the surface shows through it, hazed by the water between it and the surface
  // (and shown at the brightness it has under water, UWL of that above, so it does not brighten as your head comes up)
  var k = 1.;
  // (in the mirror, from the camera's reflection above the surface: the way is all water, the camera up to the surface
  // (the same length, the other way up) then down to the thing)
  if (g.mis.w == 1. && ro.y > 0. && rd.y < 0.) {
    let ts = min(ro.y / -rd.y, d); let ps = ro + rd * ts;
    let ins = fogIn(vec3f(ro.x, -ro.y, ro.z), vec3f(rd.x, -rd.y, rd.z), ts, z, g.sun.xyz) + exp(-sg(z) * ts) * fogIn(ps, rd, d - ts, z, g.sun.xyz);
    return c * exp(-sg(z) * d) * ss(230., 185., d) + ins * (.58 + .42 * vol(ps + rd * min(d - ts, 150.)).g);
  }
  if (ro.y > 0.) {
    if (wp.y >= 0.) { return c; }
    let ts = ro.y / max(-rd.y, 1e-6); ro += rd * ts; d = max(d - ts, 0.); k = ${UWL};
  }
  return (c * exp(-sg(z) * d) * ss(230., 185., d) + fogIn(ro, rd, d, z, g.sun.xyz) * (.58 + .42 * vol(ro + rd * min(d, 150.)).g)) * k;
}
fn qrot(q: vec4f, v: vec3f) -> vec3f { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
${splWGSL()}`;

// ---------------------------------------------------------------- solid meshes (terrain, rocks, set pieces, sponges, coral)
const W_SOLID = S_B + /*wgsl*/`
struct VI { @location(0) p: vec3f, @location(1) n: vec4f, @location(2) a: vec4f, @location(3) b: vec4f, @location(4) c: vec4f };
struct VO { @builtin(position) cp: vec4f, @location(0) wp: vec3f, @location(1) n: vec3f, @location(2) op: vec3f, @location(3) on: vec3f,
  @location(4) @interpolate(flat) m: vec4f, @location(5) @interpolate(flat) q: vec4f, @location(6) ao: f32,
  @location(7) @interpolate(flat) lf: f32 };
// Level of detail without popping (High, Ultra): a piece drawn in two versions blends from one to the other over a band
// of distances [LODA, LODB] (m, scaled by the detail factor g.mis.z, as main.js's drawCells scales its ranges), each piece
// by its own distance (lf: 0 before the band, 1 past it). The blend is within the pixel (fsL): of its 4 antialiasing
// samples the detailed version takes some and the simpler one exactly the others. LODM: 0 no blend (every other
// pipeline, and fs), 1 the detailed version (fading out across the band), 2 the simpler one (fading in)
override LODM: f32 = 0.;
override LODA: f32 = 10.;
override LODB: f32 = 14.;
@vertex fn vs(i: VI) -> VO {
  var o: VO;
  var sc = i.a.w;
  if ((i.c.x < 1.5 || i.c.x > 5.5) && i.c.z > 1.5 && g.res.x > 0.) { sc *= 1. - ss(i.c.z * .7, i.c.z, distance(i.a.xyz, g.cam.xyz) / g.mis.z); }
  var w = i.a.xyz + qrot(i.b, i.p * sc);
  w.y += sin(g.cam.w * .3 + i.c.y * 40.) * i.c.w;
  o.cp = g.vp * vec4f(w, 1.); o.wp = w; o.n = qrot(i.b, i.n.xyz); o.op = i.p * i.a.w + i.c.y * 37.; o.on = i.n.xyz;
  o.m = i.c; o.q = i.b; o.ao = i.n.w;
  o.lf = select(0., ss(LODA * g.mis.z, LODB * g.mis.z, distance(i.a.xyz, g.cam.xyz)), LODM > .5);
  return o;
}
struct TP { h: f32, c: f32, n: vec3f };
fn tri(p: vec3f, n: vec3f, s: f32) -> TP {
  var w = pow(abs(n), vec3f(4.)); w /= (w.x + w.y + w.z);
  let x = textureSample(tD, sR, p.zy * s); let y = textureSample(tD, sR, p.xz * s); let z = textureSample(tD, sR, p.xy * s);
  var o: TP;
  o.h = x.b * w.x + y.b * w.y + z.b * w.z;
  o.c = x.a * w.x + y.a * w.y + z.a * w.z;
  let a = x.rg * 2. - 1.; let b = y.rg * 2. - 1.; let c = z.rg * 2. - 1.;
  o.n = vec3f(0., a.y, a.x) * w.x + vec3f(b.x, 0., b.y) * w.y + vec3f(c.x, c.y, 0.) * w.z;
  return o;
}
@fragment fn fs(i: VO, @builtin(front_facing) ff0: bool) -> @location(0) vec4f { if (denCut(i.wp)) { discard; } return fsS(i, ff0); }
// the blend (LODM 1, 2): k of the pixel's 4 samples go to the detailed version, the other 4 - k to the simpler one, k
// from lf (a per-pixel noise spreading the steps between whole samples), the samples in an order turned per pixel so
// the pattern does not line up; a pixel with none of a version's samples is not shaded for it
struct FL { @location(0) c: vec4f, @builtin(sample_mask) m: u32 };
@fragment fn fsL(i: VO, @builtin(front_facing) ff0: bool) -> FL {
  if (denCut(i.wp)) { discard; }
  let n = ign(i.cp.xy + fract(i.m.y * 7.31) * 17.); let k = u32(clamp(floor(4. * (1. - i.lf) + n), 0., 4.));
  let r = u32(ign(i.cp.yx * 1.7 + 3.1) * 4.) & 3u; let km = (1u << k) - 1u; let near = ((km << r) | (km >> (4u - r))) & 15u;
  var o: FL; o.m = select(near, ~near & 15u, LODM > 1.5);
  if (o.m == 0u) { discard; }
  o.c = fsS(i, ff0); return o;
}
fn fsS(i: VO, ff0: bool) -> vec4f {
  let ff = ff0 != (g.mis.w == 1.); if (g.mis.w == 1. && i.wp.y > 0.) { discard; } // (the mirror: faces turned, nothing above the water)
  // (the pinnacle's part under the water, seen from above past the surface's own quad: the open sea's surface is drawn
  // there instead, over the background, so it is not drawn)
  if (g.cam.y > 0. && i.wp.y < -.05 && length(i.wp.xz - g.cam.xz) > 860.) { discard; }
  let mat = i32(i.m.x + .5); let sd = i.m.y; let fl_ = select(-1., 1., ff);
  let on = normalize(i.on) * fl_; let n0 = normalize(i.n) * fl_;
  let dist = length(i.wp - g.cam.xyz);
  let ts = select(1., i.m.z, mat >= 3 && mat <= 5);
  let A = tri(i.op, on, .1 * ts); let B = tri(i.op, on, .43 * ts); let C = tri(i.op, on, 1.9 * ts); let F = tri(i.op, on, 6.7 * ts); let fk = ss(10., 1.5, dist) * f32(mat <= 2 || mat == 6);
  let Wd = textureSample(tD, sR, vec2f(i.op.x * .06, (i.op.y + i.op.z) * .7));
  let big = textureSample(tD, sR, i.op.xz * .013 + i.op.y * .021).a;
  let big2 = textureSample(tD, sR, i.op.zx * .031 + i.op.y * .043 + .37).a;
  var sgro = 0.;
  let sk = textureSample(tD, sR, vec2f((i.op.x + i.op.z) * .33, i.op.y * .035));
  let sk2 = textureSample(tD, sR, vec2f((i.op.x - i.op.z) * 1.1, i.op.y * .11));
  let gm = textureSample(tM, sC, i.wp.xz / 384. + .5);
  let ca = caus(i.wp, dist);
  let hgt = A.h * .5 + B.h * .35 + C.h * .15;
  var bump = 1.7; var gloss = .1; var alb = vec3f(0.); var emi = vec3f(0.); var vao = 1.; var flu = 0.;
  let flt = ss(.72, .93, n0.y);
  var sand = 0.;
  if (mat <= 2) {
    let bare = f32(mat == 2);
    // reef limestone (2: the bare rock of the slope, grey-brown, nothing growing on it): pale beds, crusts of coralline algae (pink, mauve, ochre), green turf on what faces up
    let st = i.op.y * .55 + A.h * 1.6 + big * 5. + big2 * 3.;
    let bed = hs(floor(st)); let sf = fract(st);
    alb = mix(vec3f(.15, .145, .14), vec3f(.42, .37, .29), sat(A.c * 1.5 - .25));
    alb = mix(alb, mix(vec3f(.30, .21, .12), vec3f(.24, .25, .17), bed), ss(.42, .66, big) * .6);
    alb *= mix(.76, 1.15, bed) * (1. - .4 * ss(.12, .0, sf) * (1. - abs(on.y)));
    let enc = ss(.44, .58, big2 * .6 + B.c * .5) * ss(.3, .6, hgt);
    let ecol = mix(mix(vec3f(.50, .13, .22), vec3f(.46, .30, .09), ss(.42, .58, A.c)), vec3f(.34, .20, .46), ss(.55, .7, big));
    alb = mix(alb, ecol * (.5 + .8 * B.h), enc * .8 * (1. - bare));
    alb = mix(alb, vec3f(.34, .31, .27) * (.5 + 1.1 * A.c) * (.7 + .6 * B.h), bare * .85);
    alb = mix(alb, vec3f(.62, .60, .54) * (.5 + .7 * C.h), ss(.60, .70, B.c * .6 + C.c * .5) * .5);
    let alg = ss(-.1, .6, n0.y) * ss(.3, .52, B.c * .55 + big * .5);
    alb = mix(alb, vec3f(.05, .16, .07), alg * .7 * (1. - bare));
    alb *= (.22 + 1.3 * hgt) * mix(1., .62 + .76 * F.h, fk);
    sgro = -ss(.14, .0, sf) * (1. - abs(on.y)) * 1.2;
    if (mat == 0) {
      let mg = flt * sat(gm.r * 1.5 - .45 + (B.c - .5) * 1.6) * ss(.35, .6, A.h);
      alb = mix(alb, mix(vec3f(.30, .04, .16), vec3f(.07, .22, .20), ss(.45, .6, big2)) * (.4 + .9 * B.h), mg * .8);
      flu = mg * .35;
      // coral sand: pale, with darker grains and a little rubble showing through
      sand = ss(.3, .62, gm.a + (B.c - .5) * .3) * ss(.62, .86, n0.y);
      let sc = mix(vec3f(.25, .23, .185), vec3f(.39, .365, .30), sat(C.h * 1.3 - .1)) * (.86 + .28 * F.c * fk + .14 * (1. - fk)) * (.9 + .2 * A.c);
      alb = mix(alb, sc, sand);
      // where the reef stands in the sand of the slope it is dusted with it
      alb = mix(alb, sc, ss(1.1, .1, i.wp.y - sandH(i.wp.xz)) * ss(.1, .6, n0.y) * .85);
    }
  } else if (mat == 3) {
    alb = mix(vec3f(.13, .085, .05), vec3f(.36, .25, .14), Wd.b) * (.6 + .5 * B.h);
    let pk = fract(atan2(i.op.z, 2. - i.op.y) * 7.);
    alb *= .35 + .65 * ss(0., .12, min(pk, 1. - pk));
    alb = mix(alb, vec3f(.08, .22, .16), ss(.5, .7, A.c) * .6);
    alb = mix(alb, mix(vec3f(.45, .12, .20), vec3f(.45, .32, .10), ss(.4, .6, big)) * (.5 + .8 * C.h), ss(.52, .66, B.c * .6 + big2 * .5) * .7);
    gloss = .2; bump = .7;
  } else if (mat == 4) {
    // sponges: rust, orange, a few purple or yellow
    let hue = fract(sd * 7.31);
    alb = mix(vec3f(.60, .17, .08), vec3f(.64, .35, .10), fract(hue * 3.));
    if (hue > .62) { alb = vec3f(.44, .18, .42); }
    if (hue > .84) { alb = vec3f(.70, .56, .10); }
    alb *= (.45 + .75 * B.h) * (.7 + .3 * C.h);
    vao = i.ao * i.ao; gloss = .2; bump = 1.4; flu = .55;
  } else if (mat == 5) {
    // branching and table corals: earthy with pale growing tips, some blue, pink or green colonies
    let hue = fract(sd * 5.73);
    alb = mix(vec3f(.50, .30, .12), vec3f(.66, .48, .22), fract(hue * 4.));
    if (hue > .32) { alb = vec3f(.82, .26, .36); }
    if (hue > .48) { alb = vec3f(.42, .56, .12); }
    if (hue > .62) { alb = vec3f(.16, .34, .74); }
    if (hue > .76) { alb = vec3f(.52, .26, .74); }
    if (hue > .88) { alb = vec3f(.92, .42, .10); }
    alb *= (.45 + .75 * B.h) * (.42 + .9 * i.ao * i.ao);
    alb = mix(alb, vec3f(.95, .86, .70), ss(.9, 1., i.ao) * .3);
    emi = alb * .008; flu = .7; gloss = .22; bump = 1.3;
  } else if (mat == 6) {
    // massive corals: domes with a maze of ridges (the contour lines of the detail height)
    let hue = fract(sd * 3.17);
    alb = mix(vec3f(.50, .42, .13), vec3f(.52, .38, .24), fract(hue * 5.));
    if (hue > .45) { alb = vec3f(.22, .40, .22); }
    if (hue > .65) { alb = vec3f(.42, .30, .14); }
    if (hue > .85) { alb = vec3f(.30, .44, .56); }
    let mz = abs(fract((B.h * .6 + C.h * .4) * 9. + sd) - .5) * 2.;
    alb *= (.42 + .8 * ss(.1, .75, mz)) * (.7 + .5 * A.h);
    alb = mix(alb, vec3f(.9, .95, .7) * alb * 2.2, ss(.75, 1., mz) * .5);
    sgro = (mz - .5) * .8;
    flu = .6; gloss = .3; bump = .9;
  } else {
    // sea fans: red, orange, purple or yellow, paler towards the tips
    let hue = fract(sd * 5.73);
    alb = mix(vec3f(.78, .07, .06), vec3f(.92, .30, .05), fract(hue * 3.));
    if (hue > .55) { alb = vec3f(.52, .14, .70); }
    if (hue > .8) { alb = vec3f(.90, .66, .10); }
    alb *= (.45 + .7 * B.h) * (.5 + .9 * i.ao * i.ao);
    alb = mix(alb, vec3f(1., .8, .65), ss(.8, 1., i.ao) * .3);
    emi = alb * .012; flu = .8; gloss = .25; bump = 1.2;
  }
  if (mat >= 4) { alb *= .72 + .56 * hs(sd * 17.3); alb = mix(alb, vec3f(dot(alb, vec3f(.3, .5, .2))), hs(sd * 29.1) * .4); }
  bump *= 1. - .8 * sand;
  var dg = vec2f(0.); if (sand > .01) { dg = mduneG(i.wp.xz) * sand * ss(140., 40., dist); }
  let rip = sand * cos((i.wp.x * .8 + i.wp.z * .35) * 4. + A.c * 14. + big * 30.) * .5 * ss(60., 20., dist);
  let N = normalize(qrot(i.q, normalize(on + (A.n * .85 + B.n * .65 + C.n * .45 * ss(60., 12., dist) + F.n * .5 * fk) * bump + vec3f(.8, sgro, .35) * vec3f(rip, 1., rip) - vec3f(dg.x, 0., dg.y))));
  let L = g.sun.xyz; let V = normalize(g.cam.xyz - i.wp);
  // (far from the reef, the pinnacle out at sea: outside the reef's light volume and its shadow map; its own openness,
  // baked into its mesh, instead)
  let far = max(abs(i.wp.x), abs(i.wp.z)) > 400.;
  if (far && i.wp.y > 0.) {
    // above the water: the sun and the open sky, the rock wet and dark at the waterline with a line of foam, a glint
    // where it is wet, and the haze over the sea with distance
    let ndA = sat(dot(N, L));
    let wl = .03 * sin(i.wp.x * 3. + g.cam.w * 1.1) * sin(i.wp.z * 2.7 - g.cam.w * .9);
    let wet = ss(1.8, .0, i.wp.y - wl);
    let skyA = mix(vec3f(.28, .38, .44), vec3f(.55, .75, 1.05), N.y * .5 + .5);
    let aoA = i.ao * ss(.0, .6, hgt + .3);
    var ca2 = alb * (1. - .5 * wet) * (SUNC * ndA * 1.05 + skyA * .6 * aoA);
    ca2 += SUNC * pow(sat(dot(N, normalize(V + L))), 40.) * .25 * wet;
    let fo = ss(.3, .0, abs(i.wp.y - wl - .05)) * (.55 + .45 * sin(i.wp.x * 13. + i.wp.z * 11. + g.cam.w * 1.7)) * ss(.3, .6, B.c);
    ca2 = mix(ca2, vec3f(1.2, 1.25, 1.3) * (.55 + .45 * sat(ndA + .5)), fo * .8);
    // (the haze: none to speak of close by, coming in with distance, about 15% at 1 km, all but white by PIN_VIS)
    return fin(mix(ca2, pinHaze(-V), 1. - exp(-3.9 * pow(dist / PIN_VIS, 2.))));
  }
  let v1 = select(vol(i.wp + n0 * 1.5), vec4f(1., i.ao, 0., 0.), far); let v2 = select(vol(i.wp + n0 * 4.5), vec4f(.5 + .5 * i.ao, 1., 0., 0.), far);
  let ao = select((sat((v1.r - .5) * 8.) * .55 + sat((v2.r - .5) * 2.7) * .45), i.ao, far) * vao * mix(ss(.12, .6, hgt), 1., sand);
  let z = zone(i.wp);
  // (1.6: and a nearer look too: a small coral or rock under a ledge, lifted .35, could be looked at from inside the reef
  // above it and read as in the sun)
  let E = sunE(i.wp.y, z) * select(min(min(shadow9(i.wp + n0 * .35), shadow1(i.wp + n0 * .12)), shadow1(i.wp + n0 * .02)) * mantaSh(i.wp), 1., far);
  let ndl = sat(dot(N, L));
  let am = (amb(i.wp, N, v1.g, z) + side(i.wp, N, sat((v2.r - .5) * 2.7), z)) * ao;
  let dl = E * ndl * (.10 + mix(vec3f(.33), ca, ss(.1, .45, dot(n0, L))) * 2.5);
  // the torch brings back the reds the water took away
  let TE = torch(i.wp); let TL = tdir(i.wp); let tdl = sat(dot(N, TL));
  let tl = TE * tdl * (.5 + .5 * ao);
  var c = alb * (dl + am + tl) + emi + alb * flu * dot(dl + am + tl, vec3f(.1, .5, .5));
  let H = normalize(V + L);
  c += E * (.25 + ca) * pow(sat(dot(N, H)), mix(10., 70., gloss)) * gloss * ndl * 1.8;
  c += TE * pow(sat(dot(N, normalize(V + TL))), mix(10., 70., gloss)) * gloss * tdl * 1.8;
  c += (amb(i.wp, reflect(-V, N), v1.g, z) + side(i.wp, reflect(-V, N), sat((v2.r - .5) * 2.7), z)) * ao * (.08 + gloss) * .6 * pow(1. - sat(dot(N, V)), 2.5);
  return fin(fog(c, i.wp, z));
}
`;

// ---------------------------------------------------------------- leaves (kelp, grasses, ground cover)
const W_LEAF = S_B + /*wgsl*/`
override ROWS: f32 = 7.;
override FAR: f32 = 150.;
struct LI { @location(0) a: vec4f, @location(1) b: vec4f, @location(2) c: vec4f };
struct LO { @builtin(position) cp: vec4f, @location(0) wp: vec3f, @location(1) n: vec3f, @location(2) uv: vec2f,
  @location(3) @interpolate(flat) col: vec3f, @location(4) @interpolate(flat) pr: vec4f,
  @location(5) @interpolate(flat) sd: vec2f, @location(6) @interpolate(flat) spc: vec3f, @location(7) @interpolate(flat) mt: vec4f };
fn sway(p: vec2f, h: f32, t: f32) -> vec2f {
  let ph = dot(p, vec2f(.031, .017));
  let a = .024 * pow(max(h, 0.), 1.25);
  return a * (vec2f(sin(t * .5 + ph + h * .09), cos(t * .37 + ph * 1.3 + h * .07)) + .35 * vec2f(sin(t * 1.3 + ph * 3. + h * .3), cos(t * 1.1 + ph * 2. + h * .23)));
}
fn shape2(v: f32) -> f32 { return sin(3.14159 * sat(v)); }
fn pal(h: f32) -> vec3f {
  if (h < .3) { return vec3f(1., .62, .08); }
  if (h < .6) { return vec3f(.12, 1., .22); }
  if (h < .8) { return vec3f(.2, .85, 1.); }
  return vec3f(1., .3, .8);
}
@vertex fn vs(@builtin(vertex_index) vi: u32, i: LI) -> LO {
  var o: LO;
  let u = f32(vi & 1u) * 2. - 1.; let v = sin(f32(vi >> 1u) / (ROWS - 1.) * 1.5708);
  let ty = i32(i.c.x * 255. + .5); let s1 = i.c.y; let s2 = i.c.z;
  let t = g.cam.w;
  let len = i.a.w; let hA = i.b.w;
  let cy = cos(i.b.x); let sy = sin(i.b.x); let ct = cos(i.b.y); let st = sin(i.b.y);
  let d = vec3f(st * cy, ct, st * sy); let pe = vec3f(ct * cy, -st, ct * sy); let sd = vec3f(-sy, 0., cy);
  // per type: x sparkle prob, y translucency, z iridescence, w emissive
  // mt (1.6): x wet gloss (a sharp highlight and the sky in it), y soft sheen at the edges (velvet), z dust and tiny
  // growths on old blades, w the outline cut out of the blade (1 leaflets and floats: Sargassum; 2 lobed: soft corals; 3 stalk and oval leaf: Halophila)
  var col = vec3f(0.); var pr = vec4f(0.); var spc = vec3f(0.); var shp = vec2f(.75, .7); var wav = 1.; var fls = 1.; var mt = vec4f(0.);
  let hsel = hs(s1 * 13.7 + s2 * 71.3);
  switch ty {
    case 0 { col = mix(vec3f(.11, .125, .022), vec3f(.04, .10, .04), s1); col = mix(col, vec3f(.25, .17, .025), step(.72, s2)); pr = vec4f(.24, .9, 0., 0.); spc = pal(hsel * .72); shp = vec2f(.5, .32); wav = 1.9; }
    case 1 { col = vec3f(.10, .11, .035); pr = vec4f(0., .2, 0., 0.); shp = vec2f(.05, .1); wav = .3; fls = .3; }
    case 2 { col = mix(vec3f(.07, .22, .07), vec3f(.16, .30, .10), s1); col = mix(col, vec3f(.26, .24, .08), step(.85, s2)); pr = vec4f(.03, 1.0, .1, 0.); spc = vec3f(.6, 1., .9); shp = vec2f(.45, .35); wav = 2.2; mt = vec4f(.6, .12, .55, 0.); }
    case 3 { col = mix(vec3f(.02, .05, .065), vec3f(.05, .03, .08), s1); col = mix(col, vec3f(.09, .03, .09), step(.8, s2)); pr = vec4f(.2, .85, .55, .02); spc = mix(vec3f(.5, .35, 1.), vec3f(.2, 1., .7), step(.6, hsel)); shp = vec2f(.7, .6); wav = 2.4; mt = vec4f(.25, .45, 0., 0.); }
    case 4 { col = mix(vec3f(.30, .15, .02), vec3f(.42, .25, .04), s1); pr = vec4f(.2, 1., .1, 0.); spc = vec3f(1., .85, .5); shp = vec2f(.5, .4); wav = 1.8; mt = vec4f(.2, .35, .08, 0.); }
    case 5 { col = mix(vec3f(.85, .05, .40), vec3f(.60, .10, .80), step(.7, s1)); col = mix(col, vec3f(.95, .25, .55), step(.75, s2)); pr = vec4f(.22, .8, 0., .30); spc = vec3f(1., .35, .8); shp = vec2f(.6, .6); fls = 2.; mt = vec4f(.1, .6, 0., 0.); }
    case 6 { col = mix(vec3f(.80, .16, .16), vec3f(.92, .36, .42), s1); pr = vec4f(.06, 1., 0., .10); spc = vec3f(1., .5, .5); shp = vec2f(.4, .3); wav = 2.; mt = vec4f(.2, .4, 0., 0.); }
    // Sargassum (1.6): golden-brown bushes on the reef tops, each blade a stem with leaflets and small round floats (cut
    // out of the blade in the fragment shader: mt.w 1), glossy
    case 8 { col = mix(vec3f(.30, .19, .045), vec3f(.44, .31, .08), s1); col = mix(col, vec3f(.36, .30, .10), step(.8, s2)); pr = vec4f(.04, .9, .04, 0.); spc = vec3f(1., .85, .45); shp = vec2f(.15, .15); wav = 1.2; mt = vec4f(.55, .15, .12, 1.); }
    // Halophila (1.6): the small seagrass of deeper sand, a bright green oval leaf on a short stalk (mt.w 3), thin and see-through
    case 10 { col = mix(vec3f(.10, .30, .07), vec3f(.20, .44, .12), s1); pr = vec4f(0., 1.1, 0., 0.); spc = vec3f(.8, 1., .6); shp = vec2f(.9, .9); wav = .5; fls = .5; mt = vec4f(.45, .1, .3, 3.); }
    // hanging soft corals (1.6, Dendronephthya): short, puffy and see-through under the overhangs, pink, orange, lilac or
    // ivory (one colour a bunch: s2), the outline lobed (mt.w 2), white spicules glinting
    case 9 { col = select(select(select(vec3f(.92, .86, .78), vec3f(.72, .42, .92), s2 < .75), vec3f(.98, .50, .18), s2 < .5), vec3f(.95, .32, .52), s2 < .25) * (.85 + .3 * s1); pr = vec4f(.35, 1.25, 0., .08); spc = vec3f(1., .95, .9); shp = vec2f(.35, .45); wav = .6; fls = .6; mt = vec4f(.15, .6, 0., 2.); }
    default { col = mix(vec3f(.05, .40, .36), vec3f(.10, .52, .58), s1); pr = vec4f(.1, .9, .2, .04); spc = vec3f(.3, 1., .9); shp = vec2f(.6, .5); mt = vec4f(.15, .55, 0., 0.); }
  }
  pr.x = step(hs(s1 * 91.7 + s2 * 37.1 + i.b.x), pr.x);
  let k = (i.c.w - .3) * 2.0 + sin(t * (.8 + s1) * fls + s2 * 40. + hA * .25) * .10 * fls;
  let wph = v * (3. + 5. * s2) + s1 * 30. + t * 1.1;
  let wv = sin(wph) * .12 * wav;
  let kq = k * 1.7; let ka = select(kq, .06, abs(kq) < .06);
  let sK = sin(ka * v); let cK = cos(ka * v);
  let c = i.a.xyz + len * (d * (sK / ka) + pe * ((1. - cK) / ka + wv * v));
  let sl = sK + wv + cos(wph) * .10 * wav * v * (3. + 5. * s2);
  let N = normalize(pe * cK - d * sl); let T0 = normalize(d * cK + pe * sl);
  let tw = (s1 - .5) * 2.4 * v + sin(t * .9 + s2 * 20.) * .25 * v;
  let S = sd * cos(tw) + N * sin(tw); let N2 = N * cos(tw) - sd * sin(tw);
  let shape = pow(max(sin(3.14159 * pow(v, shp.x)), 0.), shp.y);
  let shp_ = g.res.x == 0.;
  // (far away, plants grow in: from nothing at far to full over its last 45%, so they come up gradually, never pop)
  let cd = distance(i.a.xyz, g.cam.xyz); let far = FAR * g.mis.z;
  let nearK = select(1. - ss(26., 40., cd), 0., shp_);
  let farK = select((1. - ss(far * .55, far, cd)) * ss(.6, 2.2, distance(c, g.cam.xyz)) * ss(len * 1.1 + .5, len * 2.2 + 1.2, distance(i.a.xyz + d * (len * .5), g.cam.xyz)), 1., shp_);
  let ruf = sin(v * 10. + s2 * 30. + t * .6) * i.b.z * .36 * u * shape2(v) * nearK;
  var p = c + S * (u * farK * select(i.b.z * .5 * shape, select(max(i.b.z * .5, .09) * shape, 0., ty == 1), shp_));
  p += N2 * ruf;
  let sw = sway(i.a.xz, hA + (p.y - i.a.y), t);
  p.x += sw.x; p.z += sw.y;
  o.cp = g.vp * vec4f(p, 1.); o.wp = p; o.n = normalize(N2 + S * u * .55 - T0 * cos(v * 10. + s2 * 30. + t * .6) * u * .7 * nearK); o.uv = vec2f(u, v);
  o.col = col; o.pr = pr; o.sd = vec2f(s1, s2); o.spc = spc; o.mt = mt;
  return o;
}
struct GO { @builtin(position) cp: vec4f, @location(0) uv: vec2f, @location(1) @interpolate(flat) col: vec3f };
@vertex fn vsGl(@builtin(vertex_index) vi: u32, @location(0) a: vec4f, @location(1) b: vec4f) -> GO {
  var o: GO; let q = vec2f(f32(vi & 1u), f32(vi >> 1u)) * 2. - 1.; let t = g.cam.w;
  var p = a.xyz; let sw = sway(a.xz, a.w, t); p.x += sw.x; p.z += sw.y;
  p += .1 * vec3f(sin(t * .7 + b.x * 50.), sin(t * .9 + b.x * 70.), cos(t * .8 + b.x * 90.));
  let d = length(p - g.cam.xyz);
  if (d > 120. || dot(p - g.cam.xyz, g.fwd.xyz) < -1.) { o.cp = vec4f(0., 0., 2., 1.); return o; }
  let tw = pow(.5 + .5 * sin(t * (.35 + .9 * hs(b.x)) + b.x * 100.), 4.);
  let sz = min(max(b.z, d * .0026), d * .0045);
  let w = p + (g.right.xyz * q.x + g.up.xyz * q.y) * sz;
  o.cp = g.vp * vec4f(w, 1.); o.uv = q;
  let z = zone(p);
  let lit = .3 * deep(p.y) + 1.8 * shadow1(p) * sunE(p.y, z).g + 1.5 * torch(p).g;
  let e = b.z / sz;
  o.col = pal(b.y) * (.12 + tw * 1.7) * lit * e * e * exp(-SIG.g * d) * ss(.4, 1.5, d) * 17.;
  return o;
}
@fragment fn fsGl(i: GO) -> @location(0) vec4f {
  let r = dot(i.uv, i.uv);
  return vec4f(min(i.col * exp(-r * 7.) * (1. - ss(.7, 1., r)), vec3f(10.)), 0.);
}
@fragment fn fs(i: LO, @builtin(front_facing) ff0: bool) -> @location(0) vec4f {
  let ff = ff0 != (g.mis.w == 1.);
  let dist = length(i.wp - g.cam.xyz);
  let ca = caus2(i.wp, dist);
  var n = normalize(i.n); if (!ff) { n = -n; }
  let V = normalize(g.cam.xyz - i.wp); let L = g.sun.xyz;
  let z = zone(i.wp);
  let lt = textureSample(tD, sR, vec2f(i.uv.x * .13 + i.sd.x * 3.7, i.uv.y * .8 + i.sd.y * 5.3));
  let dt = textureSample(tD, sR, vec2f(i.uv.x * .9 + i.sd.x * 7.1, i.uv.y * 9. + i.sd.y * 3.3));   // (fine: the dust's grains)
  // the outline cut out of the blade (1.6): Sargassum's stem, leaflets and floats; the soft corals' lobes. Far off it
  // fills in gradually (no shimmer)
  var flt = 0.;
  if (i.mt.w > .5) {
    let ck = ss(32., 14., dist); let u = i.uv.x; let v = i.uv.y;
    var sdf = 0.;
    if (i.mt.w < 1.5) {
      let N = 5. + 4. * i.sd.x; let r = v * N; let f = fract(r) - .5; let sdd = select(-1., 1., fract(r * .5) < .5);
      let lf = length(vec2f((u - sdd * .5) / .5, f / .42)) - 1.;                  // a leaflet, sides taking turns
      let bl = length(vec2f((u + sdd * .45) / .2, (f - .15) / .2)) - 1.;           // a float on the other side
      flt = ss(.1, -.1, bl) * step(.2, v);
      sdf = min(min(lf, bl), (abs(u) - .1) * 8.);
      sdf = select(sdf, (abs(u) - .1) * 8., v < .2);                                // the bare stem at its base
    } else if (i.mt.w > 2.5) {
      // (Halophila: a stalk, then the oval leaf)
      sdf = select(min(length(vec2f(u / .95, (v - .68) / .32)) - 1., (abs(u) - .12) * 6.), (abs(u) - .12) * 6., v < .36);
    } else {
      // (puffs of polyps along a short stalk: round lobes, bigger towards the tip, the stalk bare near the rock)
      let N2 = 3.5 + 2. * i.sd.x; let fv = fract(v * N2 + i.sd.y * 3.) - .5; let rw = mix(.35, .95, ss(.1, .7, v));
      sdf = min(length(vec2f(u / rw, fv / .55)) - 1., (abs(u) - .18) * 3.);
      sdf = select(sdf, (abs(u) - .18) * 3., v < .12);
    }
    if (sdf > (1. - ck) * 3.) { discard; }
  }
  let vv = vol(i.wp + vec3f(0., .8, 0.));
  // (its shadow looked at a step towards the sun, so a blade does not shade itself; and (1.6) a shorter step, and at
  // itself, as well: on a wall's shaded side, or under a ledge, the steps end in the rock, in front of the face the
  // shadow map keeps, and read as sun)
  let E = sunE(i.wp.y, z) * min(min(shadow1(i.wp + L * .3), shadow1(i.wp + L * .08)), shadow1(i.wp));
  let ndl = dot(n, L);
  var alb = i.col * (.72 + .28 * ss(0., .25, abs(i.uv.x))) * mix(.5, 1.12, i.uv.y) * (1. - .45 * ss(30., 8., dist) * ss(.6, 1., sin(i.uv.y * 40. - abs(i.uv.x) * 7. + i.sd.x * 40.))) * (.58 + .42 * ss(0., .13, abs(i.uv.x))) * (.5 + 1.0 * lt.b) * (.65 + .7 * lt.a);
  // dust and tiny growths (1.6): old blades, towards their tips, grey-tan sediment in grains and a few pink crusts
  let dm = i.mt.z * ss(.15, .9, i.uv.y) * (.3 + .7 * i.sd.y) * ss(.4, .62, dt.a + (lt.b - .5) * .6);
  alb = mix(alb, vec3f(.40, .37, .29) * (.8 + .4 * dt.b), dm * .75);
  alb = mix(alb, vec3f(.75, .42, .48), i.mt.z * ss(.74, .78, dt.b) * ss(.5, .9, i.uv.y) * i.sd.y);
  alb = mix(alb, alb * 1.35 + vec3f(.06, .05, .01), flt);                       // Sargassum's floats: paler, golden
  let ndv = sat(dot(n, V));
  let ir = .5 + .5 * cos(TAU * (vec3f(0., .33, .67) + ndv * 1.1 + i.sd.x * .22 + i.uv.y * .5 + .55));
  alb = mix(alb, alb * .5 + ir * vec3f(.15, .13, .30), i.pr.z * (1. - ndv) * .8);
  let tr = (max(-ndl, 0.) * .85 + .15) * i.pr.y;
  let trc = alb * mix(vec3f(1.), vec3f(1.5, 1.4, .75), sat(i.pr.y) * (1. - i.pr.z));
  // (1.6) how open its spot is: looked at above it and (the darker) at itself (on a cliff, or under a ledge, the look
  // above it could be in open water past the edge, or in the rock, and the plant glowed in the shade), and in the dark
  // as little left as the reef's rock has
  let vr = min(vv.r, vol(i.wp).r);
  let aov = sat((vr - .5) * 6.) * mix(.4, 1., i.uv.y);
  let am = (amb(i.wp, n, vv.g, z) + amb(i.wp, -n, vv.g, z) * i.pr.y * .55 * vec3f(1.1, 1.15, .7) + side(i.wp, n, sat((vr - .5) * 4.), z) * .6) * (.08 + .92 * aov);
  var c = E * (.06 + ca * 1.5) * (alb * max(ndl, 0.) + trc * tr) + alb * am;
  let H = normalize(V + L);
  c += E * (pow(sat(dot(n, H)), 40.) * (.45 + ir * i.pr.z * 2.) + pow(sat(dot(n, H)), 9.) * .07) + am * ir * i.pr.z * pow(1. - ndv, 3.) * 1.5;
  c += E * trc * i.pr.y * pow(sat(dot(-V, L)), 3.) * 1.2;
  // wet gloss (1.6): a sharp highlight and the bright water above caught in the blade, less where it is dusty; the
  // floats glossiest. And a soft sheen at the edges, as velvet (soft corals, whips)
  let gl = i.mt.x * (1. - dm * .8) * (1. + flt);
  let fr = pow(1. - ndv, 4.);
  c += E * pow(sat(dot(n, H)), 90.) * gl * 2.2 + (amb(i.wp, reflect(-V, n), vv.g, z) * .5 + E * .08) * fr * gl;
  c += (am + E * .25) * alb * pow(1. - ndv, 2.2) * i.mt.y * 1.4;
  c += alb * i.pr.w * (.5 * (.1 + .9 * aov) + 3. * dot(am + E * .3, vec3f(.1, .5, .5))); // (its glow: faint where shut in)
  let TE = torch(i.wp); let TL = tdir(i.wp); let tdl = dot(n, TL);
  c += TE * (alb * max(tdl, 0.) + trc * max(-tdl, 0.) * i.pr.y * .6 + pow(sat(dot(n, normalize(V + TL))), 40.) * .3 + pow(sat(dot(n, normalize(V + TL))), 90.) * gl * 1.5);
  // sparkle: whole-leaf glints that twinkle slowly
  let tw = pow(.5 + .5 * sin(g.cam.w * (.5 + i.sd.y * 1.4) + i.sd.x * 90.), 5.);
  let m = ss(.2, .0, abs(i.uv.y - (.35 + .45 * i.sd.y))) * (1. - i.uv.x * i.uv.x);
  let lit = .35 * deep(i.wp.y) + E.g * 1.2 + TE.g * 1.5;
  c += i.spc * i.pr.x * (.1 + tw) * m * lit * .6;
  return fin(fog(c, i.wp, z));
}
`;

// ---------------------------------------------------------------- the sand floor outside the reef
// a grid around the camera, finer close by, its heights from sandH: nothing is stored and it has no edge
const W_SAND = S_B + /*wgsl*/`
const GN = ${LV > 1 ? 96 : 160}u;
struct VO { @builtin(position) cp: vec4f, @location(0) wp: vec3f };
@vertex fn vs(@builtin(vertex_index) vi: u32) -> VO {
  var o: VO;
  let q = vi / 6u; let k = vi % 6u;
  let c = vec2u(q % GN, q / GN) + vec2u(u32(k == 1u || k == 4u || k == 5u), u32(k == 2u || k == 3u || k == 5u));
  let u = vec2f(c) / f32(GN) * 2. - 1.;
  let xz = floor(g.cam.xz * .5) * 2. + sign(u) * (26. * abs(u) + 224. * abs(u) * u * u);
  o.wp = vec3f(xz.x, sandH(xz), xz.y);
  o.wp.y += mdune(xz) * ss(40., 12., distance(o.wp, g.cam.xyz));
  o.cp = g.vp * vec4f(o.wp, 1.);
  return o;
}
@fragment fn fs(i: VO) -> @location(0) vec4f {
  if (denCut(i.wp)) { discard; }
  let p = i.wp.xz; let e = .35;
  let n0 = normalize(vec3f(sandH(p - vec2f(e, 0.)) - sandH(p + vec2f(e, 0.)), 2. * e, sandH(p - vec2f(0., e)) - sandH(p + vec2f(0., e))));
  let dist = length(i.wp - g.cam.xyz); let fk = ss(10., 1.5, dist);
  let A = textureSample(tD, sR, p * .1); let C = textureSample(tD, sR, p * 1.9); let F = textureSample(tD, sR, p * 6.7);
  let big = textureSample(tD, sR, p * .013).a;
  var alb = mix(vec3f(.25, .23, .185), vec3f(.39, .365, .30), sat(C.b * 1.3 - .1)) * (.86 + .28 * F.a * fk + .14 * (1. - fk)) * (.9 + .2 * A.a);
  let df = ss(140., 40., dist); let mg = mduneG(p) * df;
  alb *= (.8 + .4 * ss(.3, .7, big)) * (1. + 1.6 * mdune(p) * df);
  let rip = cos((p.x * .8 + p.y * .35) * 4. + A.a * 14. + big * 30.) * .5 * ss(60., 20., dist);
  let dn = (A.rg * 2. - 1.) * .25 + (C.rg * 2. - 1.) * .12 * ss(60., 12., dist);
  let N = normalize(n0 + vec3f(dn.x + .8 * rip - mg.x, 0., dn.y + .35 * rip - mg.y));
  let L = g.sun.xyz; let z = zone(i.wp);
  let v1 = vol(i.wp + n0 * 1.5); let v2 = vol(i.wp + n0 * 4.5);
  let ao = sat((v1.r - .5) * 8.) * .55 + sat((v2.r - .5) * 2.7) * .45;
  // a second look a step down-sun: right at the foot of a wall the sand is too close to the face that shades it for
  // the shadow map to tell, and a strip of light would run along it
  // (1.6) and a third, at the sand itself: right under the reef's edge, the point lifted for the first can be in the
  // rock, past the underside the shadow map keeps (the reef goes in by its back faces), and a strip of light ran along
  // the reef's foot; the sand casts no shadow, so so low a look is safe
  let E = sunE(i.wp.y, z) * min(min(shadow9(i.wp + n0 * .35), shadow1(i.wp + n0 * .1 - normalize(vec3f(L.x, 0., L.z)) * .7)), shadow4(i.wp + n0 * .04)) * mantaSh(i.wp);
  let ca = caus(i.wp, dist);
  let c = alb * (E * sat(dot(N, L)) * (.10 + mix(vec3f(.33), ca, .5 * ss(50., 12., dist)) * 2.5) + (amb(i.wp, N, v1.g, z) + side(i.wp, N, sat((v2.r - .5) * 2.7), z)) * ao
    + torch(i.wp) * sat(dot(N, tdir(i.wp))));
  return fin(fog(c, i.wp, z));
}
`;

// shadows of the rocks of the slope (they are not in the baked shadow map either): a soft dark patch laid on the sand
// under each one, shifted the way the sun throws it, multiplied into the picture
const W_DECAL = S_B + /*wgsl*/`
struct VO { @builtin(position) cp: vec4f, @location(0) uv: vec2f, @location(1) f: f32 };
@vertex fn vs(@builtin(vertex_index) vi: u32, @location(2) a: vec4f) -> VO {
  var o: VO;
  let k = vi % 6u; let c = vec2f(f32(k == 1u || k == 4u || k == 5u), f32(k == 2u || k == 3u || k == 5u)) * 2. - 1.;
  let L = g.sun.xyz; let h = a.w * 2.1;
  let xz = a.xz + L.xz / L.y * -(a.w * .5) + c * h;
  let w = vec3f(xz.x, sandH(xz), xz.y);
  let d = distance(w, g.cam.xyz);
  o.cp = g.vp * vec4f(w + vec3f(0., .05 + d * .004, 0.), 1.); o.uv = c;
  o.f = exp(-sg(zone(w)).y * d) * ss(-.5, .3, a.y + a.w - w.y);
  return o;
}
@fragment fn fs(i: VO) -> @location(0) vec4f {
  let d = length(i.uv);
  return vec4f(vec3f(1. - (.5 * ss(.95, .45, d) + .3 * ss(.5, .25, d)) * i.f), 1.);
}
`;

// ---------------------------------------------------------------- fish, mantas, the whales and the marlin
const MARLIN_I = BIGS.findIndex((b) => b[1] === 1 && b[11] < 0);
// the blacktip's (and the grey reef shark's) eye on the mesh: its centre (x, y) and the blacktip's eye radius (the grey's
// in proportion). The studio's fish editor moves and sizes it
const SHK_EYE = { x: 0.425, y: 0.004, r: 0.0115 };
// the sardine's eye (SDK.eye in world.js, set in the fish editor): where on its mesh, its radius (0.038: the old fish's)
const SDK_EYE = { x: 0.34, y: 0.024, r: 0.03 };
// the marlin's eye (an ellipse, its rim at r): the same, for the shader's MRE
const MRK_EYE = { x: 0.266, y: 0.013, r: 0.0098 };
// the blacktip's (and grey reef shark's) mouth, a U under the head: x where its middle is (the front), k how fast it
// sweeps back going out (x = x - k z^2), hinge where the lower jaw turns down, w its half width. jaw() and fsBig read
// it as SHM; the studio's fish editor moves it
const SHK_MOUTH = { x: 0.435, k: 26, hinge: 0.375, w: 0.04 };
// the manta's mouth (MNK.mouth, world.js): a wide slit across the front of its head between the cephalic fins. z where
// it opens (the head's front), y its height, w its half width, d how deep the mesh is cut in along it (0: painted
// only), lip: how far its rim shows paler. meshManta and fsManta read it (MNM)
const MNK_MOUTH = { z: 0.47, y: -0.01, w: 0.1, d: 0, lip: 0.5 };
const mnmConst = (M) => `const MNM = vec4f(${M.z}, ${M.y}, ${M.w}, ${M.lip});`; // (MNK.mouth: where it opens, its height, half width, rim; no comment in the WGSL: the game's is on one line)
const shmConst = (M) => `const SHM = vec4f(${M.x}, ${M.k}, ${M.hinge}, ${M.w});`; // (SHK_MOUTH: the U's front, its sweep, the hinge, half width; no comment in the WGSL: the game's is on one line)
const W_ANIM = S_B + HBK_WGSL + DRG_WGSL + /*wgsl*/`
// hashes for placing the creatures of the deep (the same as the terrain's)
const SHE = vec3f(${SHK_EYE.x}, ${SHK_EYE.y}, ${SHK_EYE.r / 0.0115}); // (SHK_EYE: x, y, size)
const SDE = vec3f(${SDK_EYE.x}, ${SDK_EYE.y}, ${SDK_EYE.r / 0.038}); // (SDK_EYE: the sardine's eye, x, y, size)
const MRE = vec3f(${MRK_EYE.x}, ${MRK_EYE.y}, ${MRK_EYE.r / 0.0098}); // (MRK_EYE)
${shmConst(SHK_MOUTH)}
${mnmConst(MNK_MOUTH)}
fn ah31(p: vec3f) -> f32 { var q = fract(p * vec3f(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
fn ah33(p: vec3f) -> vec3f { var q = fract(p * vec3f(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yxx) * q.zyx); }
struct VI { @location(0) p: vec3f, @location(1) n: vec4f, @location(2) a: vec4f, @location(3) b: vec4f };
struct VO { @builtin(position) cp: vec4f, @location(0) wp: vec3f, @location(1) n: vec3f, @location(2) op: vec3f, @location(3) @interpolate(flat) sd: f32, @location(4) lt: f32, @location(5) @interpolate(flat) kn: f32 };
@vertex fn vsFish(i: VI) -> VO {
  var o: VO;
  let s = i.b.x; let h = vec3f(hs(s), hs(s + .37), hs(s + .71));
  let R = i.a.w; let t = g.cam.w;
  let ta = t * i.b.y + i.b.w * 6.3 + (h.x - .5) * (26. / R);
  let ph = i.b.w * 17.;
  let sm = min(1., R / 9.); let vy = 2.2 * sm;
  var P = i.a.xyz + vec3f(R * cos(ta), vy * sin(3. * ta + ph), R * .6 * sin(ta));
  var T = normalize(vec3f(-R * sin(ta), 3. * vy * cos(3. * ta + ph), R * .6 * cos(ta))) * sign(i.b.y);
  // a school edited in the studio (SCHB, main.js): main.js has each fish where its path takes it (a.w < -1: a.xyz the
  // place, a.w + 2 the pitch, b.y the heading), its place in the school already in it
  let ed = R < -1.;
  if (ed) { let pt = R + 2.; P = i.a.xyz; T = vec3f(cos(pt) * cos(i.b.y), sin(pt), cos(pt) * sin(i.b.y)); }
  var S = normalize(cross(vec3f(0., 1., 0.), T)); var Up = cross(T, S);
  // each fish rolls a little now and then, so its mirror flanks catch the light from above (that is when fish flash)
  let rl = .32 * sin(t * (.9 + h.x) + s * 40.) * sin(t * .37 + s * 17.);
  let S2 = S * cos(rl) + Up * sin(rl); Up = Up * cos(rl) - S * sin(rl); S = S2;
  // clownfish (kind 6) keep within a hand's breadth of their anemone
  let off = (S * ((h.y - .5) * 5. + sin(t * .6 + s * 40.) * .5) + Up * ((h.z - .5) * 3.2 + cos(t * .5 + s * 31.) * .4)) * mix(.45, 1., sm) * select(1., .1, i.b.w * 6. >= 6.) * select(1., 0., ed);
  // no two alike: 15% either way in size, and in length, depth and girth
  var l = i.p * i.b.z * (.85 + .3 * h.z) * (vec3f(.85) + .3 * vec3f(hs(s + .13), hs(s + .53), hs(s + .91)));
  l.z += sin(t * 9. + s * 50. + l.x * 5.) * .22 * (.25 * i.b.z - l.x);
  let w = P + off + T * l.x + Up * l.y + S * l.z;
  o.cp = g.vp * vec4f(w, 1.); o.wp = w; o.n = T * i.n.x + Up * i.n.y + S * i.n.z; o.op = i.p; o.sd = s;
  o.lt = shadow1(w); o.kn = floor(i.b.w * 6.);
  return o;
}
// The sardine's colours (the fish editor: Sardine): a dark blue-green back over silver flanks and belly, a row of dark
// spots along the flank, a grey tail; op: the place on its mesh (meshSardine, world.js), sd: its own seed
fn sardAlb(op: vec3f, sd: f32) -> vec3f {
  var alb = mix(vec3f(.78, .82, .86), vec3f(.04, .17, .26), ss(.0, .061, op.y)); // the belly and flanks, the back
  let spot = ss(.016, .01, length(fract(vec2f(op.x * 9., 0.)) - vec2f(.5, 0.)) * .1 + abs(op.y - .024) / .68);
  alb = mix(alb, vec3f(.05, .1, .15), spot * .7); // the spots along the flank
  alb *= .82 + .36 * hs(sd + .29);
  alb = mix(alb, vec3f(.4, .45, .5), ss(-.3, -.36, op.x)); // the tail
  // (its look: the fish editor's brightness and colour strength, here)
  return alb;
}
// (end of sardAlb)
@fragment fn fsFish(i: VO) -> @location(0) vec4f {
  let L = g.sun.xyz; let V = normalize(g.cam.xyz - i.wp);
  // the tail fin is a single sheet: light it from the side that is seen
  var n = normalize(i.n); if (i.op.x < -.33 && dot(n, V) < 0.) { n = -n; }
  let z = zone(i.wp); let vv = vol(i.wp);
  let top = ss(-.05, .2, i.op.y); let k = i32(i.kn + .5);
  var alb = mix(vec3f(.50, .68, .80), vec3f(.10, .22, .40), top);
  alb = mix(alb, vec3f(.95, .8, .3), step(.86, fract(i.sd * 7.7)) * .6);
  if (k == 1) { alb = mix(vec3f(.98, .80, .10), vec3f(.80, .52, .04), top); }
  else if (k == 2) { alb = mix(vec3f(1., .46, .14), vec3f(.85, .20, .30), ss(.1, -.3, i.op.x)); }
  else if (k == 3) { alb = mix(vec3f(.20, .72, .95), vec3f(.04, .22, .80), top); }
  else if (k == 4) { alb = mix(vec3f(.92, .92, .86), vec3f(.05, .05, .07), ss(.42, .5, abs(fract(i.op.x * 3.2 + .1) - .5) * 2.)); alb = mix(alb, vec3f(.95, .78, .1), ss(-.2, -.34, i.op.x)); }
  else if (k == 5) { alb = mix(vec3f(.55, .78, .92), vec3f(.08, .30, .70), top); alb = mix(alb, vec3f(.98, .82, .12), max(ss(.05, .0, abs(i.op.y - .04)), ss(-.2, -.36, i.op.x))); }
  else if (k == 6) {
    // clownfish: orange, three white bands edged in black
    alb = vec3f(1., .38, .04);
    let bd = min(min(abs(i.op.x - .2), abs(i.op.x + .01) * 1.2), abs(i.op.x + .27) * 1.6);
    alb = mix(alb, vec3f(.02), ss(.06, .05, bd)); alb = mix(alb, vec3f(.95), ss(.045, .035, bd));
  }
  else if (k == 8) { alb = vec3f(.03, .035, .05); }
  alb *= .82 + .36 * hs(i.sd + .29);
  if (k == 7) { alb = sardAlb(i.op, i.sd); } // (the sardine: its own colours)
  if (k == 7 || k == 8) { alb = bvAlb(alb, i.sd, BIV[select(8, 7, k == 7)]); } // (and each a little different: bvAlb)
  // (the eye: where the old fish has it; the sardine's where its editor put it, SDE: x, y, size)
  let ep = select(vec3f(.34, .035, 1.), SDE, k == 7);
  let ey = length(i.op.xy - ep.xy) / ep.z; let eye = ss(.038, .03, ey);
  let E = sunE(i.wp.y, z) * i.lt;
  var c = alb * (E * (.25 + .75 * sat(dot(n, L))) + amb(i.wp, n, vv.g, z) * 1.3);
  c += E * pow(sat(dot(n, normalize(V + L))), 24.) * 1.6 + vec3f(.3, .6, .7) * pow(1. - sat(dot(n, V)), 3.) * .25 * vv.g * deep(i.wp.y);
  let TE = torch(i.wp); let TL = tdir(i.wp);
  c += TE * (alb * sat(dot(n, TL)) + pow(sat(dot(n, normalize(V + TL))), 24.) * 1.2);
  // the scales are mirrors: silver fish most, sardines all over, the coloured ones a little, the dark deep ones not
  var sv = .3;
  if (k == 0) { sv = .85; } else if (k == 6) { sv = .12; } else if (k == 7) { sv = .95 * (1. - ss(.027, .068, i.op.y) * .6); } else if (k == 8) { sv = .05; }
  sv *= ss(-.45, -.3, i.op.x); // not the tail fin
  // every scale a little mirror of its own, tilted its own way: the flank glitters as it turns. Scales in rows, each
  // row half a scale along from the last, each one domed (its tilt changes across it) with a faint dark rim
  let su = i.op.xy * vec2f(60., 40.); let row = floor(su.y); let sx = su.x + row * .5; let cell = vec2f(floor(sx), row);
  let f2 = vec2f(fract(sx), fract(su.y)) - .5;
  let sc = ah33(vec3f(cell, i.sd * 91.));
  let ns = normalize(n + (sc - .5) * .22 + vec3f(f2.x, f2.y, 0.) * .2);
  sv *= 1. - eye;
  c = c * (1. - .55 * sv) + skin(i.wp, ns, V, z, vv.g, E, i.sd) * sv * (1. - .12 * ss(.34, .5, length(f2)));
  // the eye, over all that: a pale ring, a black pupil and a wet glint
  let ec = vec3f(.85, .85, .8) * (amb(i.wp, n, vv.g, z) * 1.3 + E * .5);
  c = mix(c, ec, eye); c = mix(c, vec3f(.003), ss(.024, .018, ey));
  c += (E + TE) * pow(sat(dot(n, normalize(V + L))), 60.) * 2. * ss(.024, .018, ey);
  if (k == 8) {
    // lanternfish: rows of blue lights along the belly and a bright one under the eye
    let ph = ss(.42, .15, length(vec2f(fract(i.op.x * 9.) - .5, (i.op.y + .06) * 7.))) * ss(.32, -.3, i.op.x) + ss(.045, .02, length(i.op.xy - vec2f(.38, -.03)));
    c += vec3f(.25, .65, 1.) * ph * (10. + 4. * sin(g.cam.w * 2. + i.sd * 30.));
  }
  return fin(fog(c, i.wp, z));
}
// Fish scales and the marlin's silver flanks are made of mirrors (guanine crystals): they show the water around in
// the direction they reflect, bright above, dark below, with a flash where they catch the sun or the torch, a faint
// rainbow at grazing angles, and much of it even seen straight on
fn skin(p: vec3f, n: vec3f, V: vec3f, z: f32, sky: f32, E: vec3f, sd: f32) -> vec3f {
  let R = reflect(-V, n); let ndv = sat(dot(n, V));
  // what a mirror shows: the bright water overhead (the light coming down), the sun's glint, the torch's
  let env = amb(p, R, sky, z) * 1.4 + side(p, R, 1., z) * .5 + sunE(p.y, z) * ss(-.15, .7, R.y) * 1.6
    + E * (pow(sat(dot(R, g.sun.xyz)), 14.) * 3. + pow(sat(dot(R, g.sun.xyz)), 90.) * 12.) + torch(p) * (pow(sat(dot(R, tdir(p))), 16.) * 2. + pow(sat(dot(R, tdir(p))), 80.) * 8.);
  let ir = .78 + .22 * cos(TAU * (vec3f(0., .33, .67) + ndv * 1.4 + sd * 3.));
  return env * ir * (.4 + .6 * pow(1. - ndv, 3.));
}
@vertex fn vsManta(i: VI) -> VO {
  var o: VO;
  let t = g.cam.w; let R = i.a.w; let sz = i.b.z;
  let ta = t * i.b.y + i.b.x;
  var P = i.a.xyz + vec3f(R * cos(ta), 2.5 * sin(2. * ta + i.b.w), R * .75 * sin(ta));
  var T = normalize(vec3f(-R * sin(ta), 5. * cos(2. * ta + i.b.w) * 1., R * .75 * cos(ta))) * sign(i.b.y);
  // a manta edited in the studio (MTB, main.js): main.js has it where its path takes it (a.w < -1: a.w + 2 its pitch,
  // b.x its heading, b.y's sign the way it turns)
  if (R < -1.) { let pt = R + 2.; P = i.a.xyz; T = vec3f(cos(pt) * cos(i.b.x), sin(pt), cos(pt) * sin(i.b.x)); }
  var S = normalize(cross(vec3f(0., 1., 0.), T)); var Up = cross(T, S);
  let bank = -.28 * sign(i.b.y);
  let S2 = S * cos(bank) + Up * sin(bank); Up = Up * cos(bank) - S * sin(bank); S = S2;
  let u = i.n.w; let au = abs(u);
  let fp = t * 1.25 + i.b.w * 5. - au * 1.2;
  let amp = .36 * pow(au, 1.6);
  var l = i.p;
  l.y += amp * sin(fp) - .1 * sin(t * 1.25 + i.b.w * 5.);
  let tail = ss(-.5, -1.9, l.z) * step(au, .001);
  l.x += tail * sin(t * .8 + l.z * 2.) * .12;
  let sl = (.576 * pow(au, .6) * sin(fp) - .43 * pow(au, 1.6) * cos(fp)) * sign(u);
  let ln = normalize(vec3f(i.n.x - sl * i.n.y, i.n.y + sl * i.n.x, i.n.z));
  // one of a kind (bvM): a little thicker or thinner, its wings a little wider or narrower; o.sd: its own markings
  let bm = bvM(i.b.w, BIV[5]); let lb = vec3f(l.x * bm.y, l.y * bm.x, l.z); let lnb = vec3f(ln.x / bm.y, ln.y / bm.x, ln.z);
  let w = P + (S * lb.x + Up * lb.y + T * lb.z) * sz;
  o.cp = g.vp * vec4f(w, 1.); o.wp = w; o.n = S * lnb.x + Up * lnb.y + T * lnb.z; o.op = i.p; o.sd = fract(i.b.w + BVR);
  o.lt = 1.; o.kn = 0.;
  return o;
}
@fragment fn fsManta(i: VO) -> @location(0) vec4f {
  let dist = length(i.wp - g.cam.xyz);
  let ca = caus(i.wp, dist);
  let tx = textureSample(tD, sR, i.op.xz * .9 + i.sd);
  let n = normalize(i.n + (vec3f(tx.r, 0., tx.g) - vec3f(.5, 0., .5)) * .5); let L = g.sun.xyz; let V = normalize(g.cam.xyz - i.wp);
  let z = zone(i.wp); let vv = vol(i.wp);
  let top = ss(-.2, .25, normalize(i.n).y);
  let au = abs(i.op.x);
  let gill = ss(.25, .0, abs(au - .13) * 8.) * ss(.04, .12, i.op.z) * ss(.34, .26, i.op.z) * ss(.2, .8, sin(i.op.z * 110.));
  var belly = vec3f(1) * (.6 + .6 * tx.b) * (1. - .7 * gill);
  belly = mix(belly, vec3f(.239, .22, .275), sat(ss(.45, .9, au + tx.a * .35) + ss(-.1, -.4, i.op.z + tx.b * .2) * .7));
  var back = vec3f(0) + vec3f(.141, .122, .192) * ss(.5, .75, tx.a);
  back = mix(back, vec3f(.141, .122, .192), ss(.25, .0, abs(au - .26) * 3.5 + abs(i.op.z - .12) * 5.) * .8);
  var alb = mix(belly, back, top);
  // the mouth (MNM): a dark slit across the front of the head, its rim (the lips) a little paler round it
  let mfr = ss(MNM.x - .06, MNM.x - .025, i.op.z) * ss(MNM.z, MNM.z * .82, abs(i.op.x));
  let mdy = abs(i.op.y - MNM.y);
  alb = mix(alb, min(alb * 1.5 + .05, vec3f(1.)), ss(.02, .01, mdy) * ss(.002, .006, mdy) * mfr * MNM.w);
  alb = mix(alb, vec3f(.01, .012, .015), ss(.006, .0025, mdy) * mfr);
  alb = bvAlb(alb, i.sd, BIV[5]); // (one of a kind: its own colours)
  let E = sunE(i.wp.y, z) * shadow4(i.wp + n * .3);
  let ndv = sat(dot(n, V));
  let ir = .5 + .5 * cos(TAU * (vec3f(0., .33, .67) + ndv * 1.1 + tx.a * 1.5 + .55));
  let fillN = vec3f(n.x, abs(n.y) * .55 + .25, n.z);
  var c = alb * (E * sat(dot(n, L)) * (.3 + ca) + amb(i.wp, fillN, vv.g, z) * 1.1 + side(i.wp, n, 1., z) * .8);
  c += ir * vec3f(.141, .122, .192) * (.07 + .22 * tx.b) * (.4 + E.g * .2 * mix(.33, ca.g, top)) * (1. - top * .3);
  c += E * pow(sat(dot(n, normalize(V + L))), 30.) * .5 * (.3 + ca);
  let sky = amb(i.wp, vec3f(0., 1., 0.), vv.g, z);
  // the light that reaches the underside comes up from below, scattered by the water and thrown back by the bottom:
  // soft and even, without the caustics' pattern (that is sunlight focused by the waves, and falls only on what faces
  // up to it; the belly had been given it too, reading as the surface's ripples painted on it)
  c += alb * sky * .15 * (1. - top) + sky * pow(1. - ndv, 3.) * .35;
  let TE = torch(i.wp); let TL = tdir(i.wp);
  c += TE * (alb * sat(dot(n, TL)) + pow(sat(dot(n, normalize(V + TL))), 30.) * .5);
  return fin(fog(c, i.wp, z));
}
// ---- the whales, the marlin (meshWhale, meshMarlin), the sharks and the dragonfish: they share one output and fsBig.
// Whales and marlin: one draw per mesh, the instance is the swimmer, and where it is comes in the uniforms: g.bg[3i]
// position + length, [3i + 1] heading, [3i + 2] kind, tail beats per second, seed, slenderness. kn.x = kind x 10 +
// part (kinds 0 whale, 1 marlin, 2 shark, 3 dragonfish)
struct BO { @builtin(position) cp: vec4f, @location(0) wp: vec3f, @location(1) n: vec3f, @location(2) op: vec3f, @location(3) on: vec3f,
  @location(4) @interpolate(flat) kn: vec2f, @location(5) lt: f32 };
// the travelling wave down the body: up and down for a whale (its flukes beat vertically), side to side for the
// fish. It runs back along the body, from head to tail (the head at +x: sin(ph + k x), so each point lags the one
// ahead of it and the tail fin lags the tail stock, swinging after it like the second arm of a double pendulum; it had
// been sin(ph - k x), a wave running forward, the fin turning ahead of the body), a quarter faster than the animal
// swims forward (one beat covers stride x 1.25 body lengths of wave), so the tail pushes against the water as it would
// (amp: for a whale how big its strokes are; for the rest how hard it is working its tail (main.js, effort: wider
// strokes as it speeds up, narrower as it slows), the whale's own also scaled by it)
fn unpackPh(v: f32) -> vec2f { let q = floor(v / 512.); return vec2f(v - q * 512., .6 + q / 63.); } // (phase, effort)
fn bwave(x: f32, ph: f32, kind: i32, amp: f32) -> f32 {
  if (kind == 0) { return (.003 + .05 * amp * pow(ss(.1, -.56, x), 1.6)) * sin(ph + x * mix(5.5, 7.2, amp)); }
  // the marlin (like a tuna) keeps its body stiff and swings its tail from the narrow stock: a wave about one body long
  // that is next to nothing ahead of the middle (the bill hardly moves)
  if (kind == 1) { return amp * (.002 + .06 * pow(ss(.0, -.45, x), 2.2)) * sin(ph + x * 6.1); }
  // a shark: a long, shallow wave (longer than the body) that sweeps mostly the rear half and the tail, not an eel's
  if (kind == 2 || kind == 4) { return amp * (.003 + .042 * pow(ss(.05, -.5, x), 2.1)) * sin(ph + x * 3.8); }
  // the dragonfish: a slow eel-like ripple all down its length
  return (.004 + .035 * pow(ss(.45, -.5, x), 1.3)) * sin(ph + x * 9.);
}
// bends p (and its normal) with the wave: vertically for a whale, sideways for the rest
fn bend(p: ptr<function, vec3f>, nn: ptr<function, vec3f>, ph: f32, kind: i32, amp: f32) {
  let x = (*p).x; let d = bwave(x, ph, kind, amp); let sl = (bwave(x + .01, ph, kind, amp) - bwave(x - .01, ph, kind, amp)) * 50.; let ln = *nn;
  if (kind == 0) { (*p).y += d; *nn = vec3f(ln.x - sl * ln.y, ln.y + sl * ln.x, ln.z); }
  else { (*p).z += d; *nn = vec3f(ln.x - sl * ln.z, ln.y, ln.z + sl * ln.x); }
}
// A shark's mouth: these breathe partly by swimming with it a little open, so it is never quite shut, and opens and
// closes slowly, on a rhythm of its own (about 7 s); 0.15-1 of the most it opens
fn mouthOpen(t: f32, sd: f32) -> f32 { return .15 + .85 * (.5 + .5 * sin(t * .9 + sd * 31.)); }
// The lower jaw let down: the strip of the underside between the mouth's U (x = .435 - 26 z^2 as first made, SHM now,
// as painted in fsBig) and back to the hinge (x .375 (SHM.z), a little behind the eye: the whole underside of the jaw swings down as one, a long
// even drop, not a bump under the chin) turns down about it, by up to 0.25 rad (at its widest the front of the lower
// lip 0.015 down, 6 cm on a 4 m shark), the front most. The skin behind the upper lip stretches across the opening,
// gently over 0.02 (twice the mouth's inside, so the triangles shear evenly and the lips stay smooth): fsBig paints
// the first 0.009 of it as the mouth's inside, teeth and all (its dark middle see-through when open); the rest is the
// lower jaw's front
fn jaw(l: ptr<function, vec3f>, ln: ptr<function, vec3f>, p: vec3f, n: vec3f, a: f32) -> f32 {
  let ma = p.x - (SHM.x - SHM.y * p.z * p.z); let wl = ss(0., -.02, ma);
  let w = wl * ss(SHM.w, SHM.w * .725, abs(p.z)) * ss(-.25, -.5, n.y); let lv = p.x - SHM.z;
  if (w <= 0. || lv <= 0.) { return wl; }
  let th = .25 * a * w;
  (*l).y -= th * lv; (*l).x -= .5 * th * th * lv;
  let c = cos(th); let s = sin(th);
  *ln = vec3f((*ln).x * c + (*ln).y * s, -(*ln).x * s + (*ln).y * c, (*ln).z);
  return wl;
}
// The throat's disc (meshShark) following the jaw: each point of its edge moved as the skin just outside it is, by
// jaw() with the skin's outward direction there (from the axis out through the point), so it stays just inside
fn throatJaw(l: ptr<function, vec3f>, ln: ptr<function, vec3f>, p: vec3f, a: f32) {
  let r = vec2f(p.y + .002, p.z);
  if (length(r) < .004) { return; }
  let d = normalize(r);
  _ = jaw(l, ln, p, vec3f(0., d.x, d.y), a);
}
// A shark's tooth, in a cell along the jaw (c -.5 to .5 across it, y 0 at its base to 1 at its point): a flat
// triangular blade, broad at the base, its point leaning a little towards the mouth's corner (sg: which side), its
// edges finely serrated
fn sharkTooth(c: f32, y: f32, sg: f32) -> f32 {
  let xc = c - .16 * sg * y; let hw = .46 * (1. - y) - .025 * step(.5, fract(y * 10.));
  return ss(hw + .015, hw - .015, abs(xc)) * step(0., y) * ss(1.01, .98, y); // (crisp edges: no dark rim round it)
}
// The body following its path round a bend, as a fish's does, not turning stiffly about its middle like a plank: each
// point of it set onto the arc its path draws, the head ahead on it and the tail behind, and turned with it. K: the
// path's curvature towards the side S (as place() makes it), times the body's length; 0 going straight
fn curve(l: ptr<function, vec3f>, ln: ptr<function, vec3f>, K: f32) {
  let x = (*l).x; let th = K * x; let c = cos(th); let s = sin(th);
  (*l).z += .5 * K * x * x;
  *ln = vec3f((*ln).x * c - (*ln).z * s, (*ln).y, (*ln).x * s + (*ln).z * c);
}
fn place(o: ptr<function, BO>, P: vec3f, T: vec3f, l: vec3f, ln: vec3f, p: vec3f, sz: f32) {
  let S = normalize(cross(vec3f(0., 1., 0.), T)); let Up = cross(T, S);
  let w = P + (T * l.x + Up * l.y + S * l.z) * sz;
  (*o).cp = g.vp * vec4f(w, 1.); (*o).wp = w; (*o).n = T * ln.x + Up * ln.y + S * ln.z; (*o).op = p; (*o).on = normalize(ln);
}
@vertex fn vsBig(@builtin(instance_index) ii: u32, @location(0) p: vec3f, @location(1) n: vec4f) -> BO {
  var o: BO;
  let A = g.bg[ii * 3u]; let C = g.bg[ii * 3u + 2u];
  let P = A.xyz; let sz = A.w;
  if (sz <= 0. || distance(P, g.cam.xyz) > 320. + sz) { o.cp = vec4f(0., 0., 2., 1.); return o; } // lost in the blue
  let kind = i32(C.x + .5); let part = i32(n.w * 4. + .5);
  // the tail's phase comes from main.js, which counts the beats from the distance each has swum (so they stay in step
  // however fast it goes); C.w: for a whale how big its strokes are (a calf's are smaller), for the marlin and the grey
  // reef shark its girth (the grey reef shark is the blacktip's body made stockier: 20%, 10% either way)
  let pe = unpackPh(C.y); let ph = pe.x; // (and pe.y: how hard it is working its tail)
  var l = p; var ln = n.xyz;
  // one of a kind (bvM): a little deeper or slimmer, wider or narrower, by its own seed (C.z: new each pass)
  let bk = select(select(1, 2, kind == 1), 3, kind == 0); let bm = bvM(C.z, BIV[bk]);
  l = vec3f(l.x, l.y * bm.x, l.z * bm.y); ln = vec3f(ln.x, ln.y / bm.x, ln.z / bm.y);
  // the grey reef shark's eye bulges from the skin, a low dome over it (0.0024 high at its middle), not painted on flat
  if (kind == 4 && part == 4 && abs(p.z) > .01) { let ed = length(vec2f(p.x - SHE.x, p.y - SHE.y)) / (.0072 * SHE.z); let eu = sat(1. - ed * ed); l += n.xyz * .0024 * SHE.z * eu * eu; }
  // and the marlin's: a wider dome over its elliptical eye (marlinEye)
  if (kind == 1 && part == 4 && abs(p.z) > .01) { let eu = sat(1. - pow(marlinEye(p) / .0118, 2.)); l += n.xyz * .0022 * eu * eu; }
  // the flippers rise and fall slowly, hinged just outside the body (their roots stay on it)
  if (kind == 0 && part == 2) { hbkFlap(&l, &ln, n.w, ph); }
  if (kind == 1 || kind == 4) {
    // no two marlin quite alike: girth 5% either way (C.w), the normals following; the grey reef shark 8-32% stockier
    let k = select(1., C.w, C.w > 0.); l = vec3f(l.x, l.y * k, l.z * k); ln = normalize(vec3f(ln.x * k, ln.y, ln.z));
  }
  if ((kind == 2 || kind == 4) && part == 4) { _ = jaw(&l, &ln, p, n.xyz, mouthOpen(g.cam.w, C.z)); }
  if ((kind == 2 || kind == 4) && part == 0) { throatJaw(&l, &ln, p, mouthOpen(g.cam.w, C.z)); }
  bend(&l, &ln, ph, kind, select(1., C.w, kind == 0) * pe.y);
  curve(&l, &ln, g.bg[ii * 3u + 1u].w);
  place(&o, P, g.bg[ii * 3u + 1u].xyz, l, ln, p, sz);
  o.kn = vec2f(C.x * 10. + f32(part), C.z); o.lt = shadow1(o.wp);
  return o;
}
// Blacktip reef sharks: each goes round its own loop along the reef, a little above the bottom (sharkPaths in main.js
// found loops that keep clear of the rock). a: centre, radius; b: phase, angle per second (sign: direction), length,
// how round the loop is
@vertex fn vsShark(i: VI, @builtin(instance_index) ii: u32) -> BO {
  var o: BO;
  // its place along its route, worked out each frame (main.js): a: position, length; b: heading (yaw, pitch), the
  // tail's phase, the path's bend
  // (a.w: the length, plus 100 times which one it is: only those in view are in the buffer, so the instance number
  // no longer says)
  let id = floor(i.a.w / 100.); let P = i.a.xyz; let L = i.a.w - id * 100.; let t = g.cam.w; let sd = fract(id * .618 + .31 + BVR);
  if (distance(P, g.cam.xyz) > 200.) { o.cp = vec4f(0., 0., 2., 1.); return o; }
  let T = vec3f(cos(i.b.y) * cos(i.b.x), sin(i.b.y), cos(i.b.y) * sin(i.b.x));
  let part = i32(i.n.w * 4. + .5);
  var l = i.p; var ln = i.n.xyz;
  // one of a kind (bvM): its own depth and width
  let bm = bvM(sd, BIV[0]); l = vec3f(l.x, l.y * bm.x, l.z * bm.y); ln = vec3f(ln.x, ln.y / bm.x, ln.z / bm.y);
  if (part == 4) { _ = jaw(&l, &ln, i.p, i.n.xyz, mouthOpen(t, sd)); }
  if (part == 0) { throatJaw(&l, &ln, i.p, mouthOpen(t, sd)); }
  let pe = unpackPh(i.b.z); bend(&l, &ln, pe.x, 2, pe.y); // (its tail's phase, and how hard it is working it)
  curve(&l, &ln, i.b.w);
  place(&o, P, T, l, ln, i.p, L);
  o.kn = vec2f(20. + f32(part), sd); o.lt = shadow1(o.wp);
  return o;
}
// Dragonfish: they hunt near the floor. One may live in each 40 m square of the seabed round the camera (5 x 5,
// instances 0-24), if the square's lot says so (2 in 5) and the floor there lies deeper than 154 m; it swims 2-3 m
// above the floor, following it all round its loop (never more than 4 m up). Instance 27 is the one called up in
// developer mode (25 and 26 are unused). It swims slowly on a wide loop, rippling like an eel.
@vertex fn vsDragon(@builtin(instance_index) ii: u32, @location(0) p: vec3f, @location(1) n: vec4f) -> BO {
  var o: BO;
  let called = ii == 27u; var R = g.rl[0].w; // (g.rl: RULES.dragonfish and lanternfish, main.js deepUB)
  if (!called && ii > 24u) { o.cp = vec4f(0., 0., 2., 1.); return o; }
  let off = vec2f(f32(ii % 5u), f32(ii / 5u)) - 2.;
  let c2 = floor(g.cam.xz / 40.) + off; var c = vec3f(c2.x, 0., c2.y); var C = vec3f(0.);
  if (called) { if (g.dv1.w <= 0.) { o.cp = vec4f(0., 0., 2., 1.); return o; } c = vec3f(71., 73., 79.); C = g.dv1.xyz; R = 1.2; }
  let hc = ah33(c * 1.37 + 23.);
  if (!called) {
    let cx = (c2 + .5 + (hc.xz - .5) * .5) * 40.;
    C = vec3f(cx.x, 0., cx.y);
    if (ah31(c * 2.3 + 17.) > g.rl[0].x || sandH(cx) > -g.rl[0].y) { o.cp = vec4f(0., 0., 2., 1.); return o; }
  }
  // (its length: 0.575 m times its size (fish editor, BIS) and the Behaviours' (g.rl[3].x), 11% either way at the
  // default; it was 0.45-0.7)
  let t = g.cam.w; let sz = .575 * BIS[6] * g.rl[3].x * max(.1, 1. + .11 * BIV[6] * bvG(hc.y * 5.1 + 1.3)); let dir = select(-1., 1., hc.z > .5);
  // .12 m/s round its loop (the called one turns on the spot, nearly still)
  let ta = t * g.rl[1].x / R * dir + hc.x * TAU;
  var P = C + vec3f(R * cos(ta), sin(t * .1 + hc.y * 9.) * .6, R * sin(ta));
  if (!called) { P.y = sandH(P.xz) + g.rl[0].z + sin(t * .1 + hc.y * 9.) * .6; } // (2-3 m above the floor beneath it)
  let T = normalize(vec3f(-sin(ta), .0, cos(ta))) * dir;
  var l = p; var ln = n.xyz;
  let bm = bvM(hc.z, BIV[6]); l = vec3f(l.x, l.y * bm.x, l.z * bm.y); ln = vec3f(ln.x, ln.y / bm.x, ln.z / bm.y);
  bend(&l, &ln, t * 2.2 + hc.z * 20., 3, 1.);
  place(&o, P, T, l, ln, p, sz);
  o.kn = vec2f(30. + f32(i32(n.w * 4. + .5)), fract(hc.z + BVR)); o.lt = sz;
  return o;
}
// a raised contour across a distance d from its line: (the groove's shade, the ridge's light) for a contour w wide
fn emb(d: f32, w: f32) -> vec2f { return vec2f(ss(w, w * .2, abs(d + w * .3)), ss(w, w * .2, abs(d - w * .9))); }
// the marlin's eye: how far from its middle, in an ellipse half as wide again as it is tall (its rim at .0098)
fn marlinEye(o: vec3f) -> f32 { return length(vec2f((o.x - MRE.x) * .8, (o.y - MRE.y) * 1.2)) / MRE.z; }
// an eye's dome lighting: the normal n tilted by the slope of the dome's height (ehx, ehy: its screen derivatives;
// wpx, wpy the world position's; esc world metres per model unit), bump mapping without tangents, the tilt held to at
// most about 30 degrees (at the dome's edge, seen edge on, the screen's slopes can be wild)
fn eyeBump(n: vec3f, wpx: vec3f, wpy: vec3f, ehx: f32, ehy: f32, esc: f32) -> vec3f {
  let r1 = cross(wpy, n); let r2 = cross(n, wpx); let det = dot(wpx, r1);
  var tv = -sign(det) * (ehx * esc * r1 + ehy * esc * r2) / max(abs(det), 1e-20);
  tv -= n * dot(tv, n); let tl = length(tv); if (tl > .58) { tv *= .58 / tl; }
  return normalize(n + tv * step(1e-20, abs(det)));
}
@fragment fn fsBig(i: BO) -> @location(0) vec4f {
  if (g.mis.w == 1. && i.wp.y > 0.) { discard; }
  let k = i32(i.kn.x + .5); let gry = k / 10 == 4; let kind = select(k / 10, 2, gry); let part = k % 10; let o = i.op; let sd = i.kn.y;
  // (the grey reef shark, kind 4, is painted and lit as a shark, kind 2, with its own colours where gry says so)
  let V = normalize(g.cam.xyz - i.wp); let L = g.sun.xyz;
  var n = normalize(i.n); var on = normalize(i.on);
  // (for the grey reef shark's eye, below: the dome's height over the skin and how it changes across the screen,
  // worked out here, where every fragment of the draw takes the same path; esc: world metres to the body's own units.
  // The dome is (1 - d²)², flat where it meets the skin, so its edge has no steep ring catching the light)
  // (and the marlin's, the same way, its dome wider over its elliptical eye)
  let eu = select(sat(1. - pow(length(vec2f(i.op.x - SHE.x, i.op.y - SHE.y)) / (.0072 * SHE.z), 2.)), sat(1. - pow(marlinEye(i.op) / .0118, 2.)), kind == 1);
  let eh = eu * eu * select(.0024, .0022, kind == 1) * step(.01, abs(i.op.z));
  let wpx = dpdx(i.wp); let wpy = dpdy(i.wp); let ehx = dpdx(eh); let ehy = dpdy(eh);
  let opx = dpdx(i.op); let opy = dpdy(i.op);
  let esc = sqrt((dot(wpx, wpx) + dot(wpy, wpy)) / max(dot(opx, opx) + dot(opy, opy), 1e-18));
  let hbkFw = length(opx) + length(opy); // (the humpback's skin: a pixel's size on it, in its own units)
  if (part != 4 && dot(n, V) < 0.) { n = -n; } // the fins are thin: light them from the side that is seen
  let dist = length(i.wp - g.cam.xyz);
  let z = zone(i.wp); let vv = vol(i.wp); let ca = caus(i.wp, dist);
  let m1 = textureSample(tD, sR, o.xz * 2.3 + o.y * 1.7 + sd);
  let m2 = textureSample(tD, sR, vec2f(o.x * 9., o.y * 7. + o.z * 7.) + sd * 3.);
  let m3 = textureSample(tD, sR, vec2f(o.x * 23., o.y * 17. + o.z * 17.) + sd * 5.); // fine grain (a shark's denticles)
  let sh4 = shadow4(i.wp + normalize(i.n) * .3);
  let top = ss(-.3, .35, on.y);
  var alb = vec3f(0.); var gloss = .3; var emi = vec3f(0.); var sv = 0.; var lt = i.lt; var tip = 0.; var met = vec3f(0.); var fa = 1.;
  if (kind == 0) {
    // the humpback (humpback.js): blue-black above with pale speckles and scratches, the pleated white throat, the
    // tubercles, the eye on its raised socket, flippers white below with a knobbed edge, the patterned flukes
    let hb = hbkSkin(o, on, part, sd, hbkFw); alb = hb.alb; gloss = hb.gloss; sv = hb.sv;
    n = hbkBump(n, on, o, opx, opy, wpx, wpy, esc, part, hbkFw);
  } else if (kind == 1) {
    // blue marlin, after the reference views: a dark metallic navy above, deepest along the ridge, brightest low on
    // the flank; a sharp, slightly wavy line along the middle of the flank (a thin golden gleam on it) and below it
    // mirror silver; some fifteen pale steel-blue bars across the blue, from behind the head to the tail stock, breaking
    // into spots towards the back; the head blue above the eye, silver on the cheek and the gill cover (its edge a fine
    // dark curve); the big eye, black with a silver ring; the bill dark navy. The fins: the dorsal deep blue with its
    // rays showing, the anal fins silvery with blue margins, the pectorals navy above and paler beneath, the tail slate
    // blue, paler and grey-rayed in its middle, darkest towards its points. Lit as metal (below)
    let b4 = f32(part == 4);
    // the line between blue and silver: along the middle of the flank, then over the head high behind the gill cover's
    // edge (y .03 at x .2), down through the top of the eye (.016 at x .262) and along the top of the bill (.005)
    let yh = select(select(select(mix(.016, .005, ss(.262, .34, o.x)), mix(.03, .016, ss(.2, .262, o.x)), o.x < .262), .03, o.x < .2), .003, o.x < .165);
    let yb = mix(.003, yh, ss(.165, .2, o.x)) + (m1.a - .5) * .013 * ss(.25, .15, o.x) + sin(o.x * 47. + m2.a * 2.) * .003 * ss(.25, .15, o.x) + (m3.b - .5) * .004;
    let up = ss(yb - .005, yb + .005, o.y);
    let ridge = ss(.25, .95, on.y);
    let blue = mix(vec3f(.04, .075, .21), vec3f(.012, .022, .075), ridge) * (.85 + .3 * m1.b);
    let silver = vec3f(.93, .94, .95) * (.95 + .07 * m2.b);
    alb = mix(silver, blue, up);
    // the golden gleam on the line between them
    alb = mix(alb, vec3f(.72, .62, .42), ss(.006, .0, abs(o.y - yb)) * .45 * b4 * ss(.27, .2, o.x));
    // the bars: narrow, pale, a little irregular, in the blue only; spots up towards the ridge
    let bp = o.x * 203. + sin(o.y * 70. + o.x * 9.) * .5 + (m2.b - .5) * 1.2;
    let bar = ss(.45, .85, sin(bp)) * ss(-.31, -.27, o.x) * ss(.165, .145, o.x) * up * ss(.85, .45, on.y + (m1.a - .5) * .3) * b4;
    let spot = ss(.55, .85, sin(o.y * 260. + m1.a * 4.)) * ss(.3, .6, on.y);
    let bb = bar * mix(1., spot, ss(.35, .7, on.y)) * (.55 + .7 * m1.a);
    alb = mix(alb, vec3f(.3, .42, .6), bb * .6); emi = vec3f(.01, .02, .05) * bb * deep(i.wp.y);
    sv = (1. - up) * .6;
    // the skin of a living, wild fish, not a polished model: uneven blotches, lighter and darker, over the blue and the
    // silver; fine darker speckling; faint streaks along the silver; the bars stronger in some places than in others
    // (above); the line between the colours ragged (above)
    let dirt = (m1.b - .5) * .3 + (m2.a - .5) * .22 + (m3.g - .5) * .12;
    alb *= 1. + dirt * b4;
    alb *= 1. - .18 * ss(.7, .9, m3.r) * ss(.4, .7, m2.b) * b4;
    alb *= 1. + sin(o.y * 900. + m1.a * 6. + o.x * 30.) * .035 * (1. - up) * b4;
    sv *= .8 + .4 * m2.b;
    met = vec3f(.2, .3, .55) * .3 * up * (1. - bb * .5);
    // the head: carved contours, each a fine groove with a pale ridge beside it, where they were drawn on the game's own
    // picture: the gill cover's edge, a big arc bowed back to x .17 from above the eye (y .032) to below the mouth (y
    // -.046); a smaller arc inside it, x .206 at its middle, from y .022 to -.028; and the mouth's corner, from where
    // the jaws part back to under the front of the eye (x .27), its dark seam carried on forward between the jaws to
    // their tips. Only on the sides of the head
    let hs = ss(.25, .5, abs(on.z)) * b4;
    // (the gill cover, as drawn on the game's picture: a rounded shape, its top edge from x .228 back at y .034, its back
    // edge bowed to x .17, its bottom edge from y -.045 forward to x .242; the back half of a squarish ellipse)
    let gq = pow(pow(abs(o.x - .237) / .067, 2.6) + pow(abs(o.y + .005) / .04, 2.6), 1. / 2.6);
    let d1 = (gq - 1.) * .045;
    var e = emb(d1, .0017) * select(ss(.248, .238, o.x), ss(.235, .225, o.x), o.y > -.005);
    let d2 = o.x - (.206 + select(21., 43., o.y > -.003) * (o.y + .003) * (o.y + .003));
    e = max(e, emb(d2, .0015) * ss(.024, .02, o.y) * ss(-.03, -.026, o.y) * ss(.236, .226, o.x));
    // the plane where the jaws meet (as in meshMarlin): through y -.0095 at x .3, -.0082 at .32, -.0066 at .335, -.005 at .345
    let mp = select(select(select(-.0095 + (o.x - .3) * .065, -.0082 + (o.x - .32) * .1067, o.x > .32), -.0066 + (o.x - .335) * .16, o.x > .335), -.0095 + (o.x - .3) * .125, o.x < .3);
    e = max(e, emb(-(o.y - mp), .0014) * ss(.258, .266, o.x) * ss(.292, .285, o.x));
    alb = alb * (1. - .4 * e.x * hs) + vec3f(.13) * e.y * hs;
    alb *= 1. - .55 * ss(.0011, .0003, abs(o.y - mp)) * ss(.258, .266, o.x) * ss(.35, .344, o.x) * b4;
    // the mouth shut from its corner forward, a little open in the lower jaw's last quarter (0.003 at its tip): the
    // inside dark
    let mg = .003 * ss(.328, .348, o.x);
    let mi = ss(.95, .99, abs(on.y)) * ss(.324, .328, o.x) * ss(.352, .348, o.x) * ss(.0008, .0003, max(o.y - mp, mp - mg - o.y)) * b4;
    alb = mix(alb, vec3f(.1, .07, .08), mi); sv *= 1. - mi; met *= 1. - mi;
    // the bill: the head's own colours carried on (blue above, silver beneath), darkening along its length to near black
    // at the point
    let bt = ss(.33, .47, o.x) * b4;
    alb = mix(alb, vec3f(.03, .032, .04) * (1. - .2 * ss(.0, .6, on.y)), bt); sv *= 1. - bt; met *= 1. - bt;
    if (part == 3) {
      // the dorsal deep blue, its rays showing; the anal fins silvery, blue towards their margins
      let ray = .82 + .25 * ss(.3, .9, sin(o.x * 620.));
      if (o.y > 0.) { alb = vec3f(.02, .045, .17) * ray * (.8 + .4 * m1.b); sv = 0.; met = vec3f(.18, .26, .5) * .18; fa = mix(1., .5, ss(.088, .13, o.y)); }
      else { alb = mix(vec3f(.72, .76, .82), vec3f(.04, .07, .2), ss(.09, .13, -o.y)) * ray; sv = .4; met = vec3f(0.); fa = mix(1., .55, ss(.066, .1, -o.y)); }
      fa = max(fa, ss(.7, .95, sin(o.x * 620.)) * .85); // the rays more solid than the skin between them
    }
    if (part == 2) { alb = mix(vec3f(.16, .19, .26), vec3f(.012, .022, .08), ss(-.4, .4, on.y)) * (.85 + .3 * m1.b); sv = 0.; met = vec3f(.18, .26, .5) * .15; fa = mix(1., .6, ss(.068, .105, abs(o.z))); }
    if (part == 1) {
      let ang = atan2(o.y, -(o.x + .34)); let tr = .8 + .25 * ss(.2, .9, sin(ang * 90.));
      alb = mix(vec3f(.3, .33, .4), vec3f(.02, .035, .1), ss(.04, .13, abs(o.y))) * tr; sv = 0.; met = vec3f(.18, .26, .5) * .12;
      fa = max(mix(1., .55, ss(.025, .09, abs(o.y))), ss(.7, .95, sin(ang * 90.)) * .85);
    }
    // the eye, on the line between blue and silver, an ellipse: a big black pupil, a narrow grey iris, and round it a raised pale
    // rim catching the light, a fine shadow outside it
    let ey = marlinEye(o); let se = ss(.0, .01, abs(o.z)) * b4; // half as wide again as it is tall
    n = mix(n, eyeBump(n, wpx, wpy, ehx, ehy, esc), b4); // lit as the dome it sits on
    alb = mix(alb, mix(alb, vec3f(.36, .38, .41), .45), ss(.0098, .009, ey) * se); // the rim: grey, not white
    alb = mix(alb, vec3f(.24, .24, .26), ss(.0079, .0073, ey) * se);
    alb = mix(alb, vec3f(.006, .007, .01), ss(.0069, .0062, ey) * se);
    alb *= 1. - .3 * ss(.0108, .0099, ey) * ss(.0093, .0098, ey) * se;
    sv *= 1. - ss(.0112, .0096, ey) * se; met *= 1. - ss(.0112, .0096, ey) * se;
    gloss = mix(.72, .95, ss(.008, .006, ey) * se);
  } else if (kind == 2) {
    // blacktip reef shark, after the reference photos and the Blender model: a warm bronze-grey back, mottled, darker
    // along the ridge and paler down the upper flank; a dusky blue-grey streak along the flank just above the line where
    // the white belly begins (the line soft and a little wavy); the white band running up the flank above the pelvic
    // fins; every fin tipped in black that fades into the grey; a faint lateral line; the denticles in the shading.
    // The grey reef shark (gry): a darker, cooler grey above, no white band up the flank and only a hint of the streak;
    // its first dorsal plain grey; the pectorals dusky at the tips; and the whole back edge of the tail, both lobes,
    // bordered in a broad black margin
    let b4 = f32(part == 4);
    var back = mix(vec3f(.25, .245, .22), vec3f(.47, .45, .4), ss(.15, .85, m1.b)) * (.8 + .4 * m2.b);
    if (gry) { back *= vec3f(.78, .84, .9); }
    back = mix(back, back * vec3f(1.1, 1.1, 1.08), ss(.6, .1, on.y) * b4);           // paler down the upper flank
    back *= 1. - .25 * ss(.65, .95, on.y) * b4;                                          // darker along the ridge
    let belly = vec3f(.9, .89, .86) * (.92 + .12 * m2.b);
    let u = on.y + (m1.a - .5) * .22 + sin(o.x * 38. + m2.a * 3.) * .03 - .06 * ss(.3, .1, o.x) * ss(-.2, .0, o.x);
    let cs = ss(-.28, -.04, u);
    alb = mix(belly, back, cs);
    // the dusky streak along the flank, from behind the gills to the tail stock, strongest over the middle
    let stk = ss(-.1, .02, u) * ss(.42, .1, u) * ss(.32, .2, o.x) * ss(-.42, -.22, o.x) * b4;
    alb = mix(alb, vec3f(.16, .19, .24) * (.8 + .4 * m2.b), stk * select(.5, .2, gry));
    // the white band up the flank, from above the pelvic fins forward (p .45-.62), narrowing as it goes
    alb = mix(alb, belly, ss(-.13, -.09, o.x) * ss(.06, -.01, o.x) * ss(.18, -.08, on.y + (o.x + .12) * 1.6 + (m2.a - .5) * .1) * b4 * f32(!gry));
    // a faint lateral line
    alb *= 1. - .08 * ss(.005, .0, abs(o.y - .012 + o.x * .02)) * ss(-.3, -.2, o.x) * ss(.35, .25, o.x) * b4;
    // black tips: the first dorsal's top, the second dorsal's and the anal fin's, the pectorals' and the pelvics' ends,
    // the lower tail lobe's point, the upper lobe's tip and the length of its trailing edge
    if (part == 3) { tip = select(ss(.047, .055, abs(o.y)), ss(.126, .136, o.y), o.x > -.05); }
    if (part == 2) { tip = select(ss(.14, .17, abs(o.z)), ss(.04, .05, abs(o.z)), o.x < -.02); }
    if (part == 1) {
      let pp = .5 - o.x; let edge = -.004 + sat((pp - .875) / .125) * .134;
      tip = ss(-.045, -.062, o.y) + ss(-.455, -.48, o.x) + ss(.012, .002, o.y - edge) * ss(.86, .9, pp) * f32(o.y > .0);
      if (gry) {
        // the broad black margin: along the upper lobe's back edge from the fork to the tip, and the lower lobe's
        let lu = sat((-.006 - o.y) / .064); let pb = .875 - .035 * pow(lu, .9);
        tip = max(tip, ss(.022, .008, o.y - edge) * ss(.86, .885, pp) * f32(o.y > -.006));
        tip = max(tip, ss(pb - .03, pb - .01, pp) * f32(o.y < -.004));
      }
    }
    if (gry && part == 3 && o.x > -.05) { tip = 0.; }        // the first dorsal plain
    if (gry && part == 2 && o.x > -.02) { tip *= .55; }      // the pectorals only dusky at the tips
    if (part != 4) { alb = mix(back, belly, (1. - top) * .25) * .95; }   // the fins: the back's grey, paler beneath
    // the first dorsal (and its fillet) the very colour of the ridge it grows from (the back darkened there by a quarter),
    // so skin runs on into fin with no line between; its blotches and speckles come with it (below)
    if (part == 3 && o.y > 0. && o.x > -.05) { alb = back * .76; }
    alb = mix(alb, vec3f(.025, .025, .03), sat(tip) * .95);
    // the skin of a wild animal, as the marlin's: uneven blotches lighter and darker, fine dark speckling, and here and
    // there a faint pale scar, old scratches running roughly along the body
    alb *= 1. + (m1.b - .5) * .28 + (m2.a - .5) * .2 + (m3.g - .5) * .1;
    alb *= 1. - .16 * ss(.7, .9, m3.r) * ss(.4, .7, m2.b);
    let scr = ss(.0016, .0003, abs(fract(o.y * 38. + o.x * 6. + m2.b * .8) - .5) * .026) * ss(.78, .92, m1.a) * f32(part == 4);
    alb = mix(alb, alb * 1.35 + .04, scr * .5);
    n = normalize(n + (m3.rgb - .5) * vec3f(.1, .05, .1) + (vec3f(m1.r, 0., m1.g) - vec3f(.5, 0., .5)) * .1);
    if (part == 4) {
      let fl = ss(.3, .45, abs(on.z)); // on the flanks
      // five gill slits (p .18-.25), across the middle of the flank, each bowed a little backwards at its middle (as in
      // the photographs; they had bowed forwards), the last ending above the pectoral fin's root, not running down
      // under it: grooves, not painted lines, a shadow in the slit and the front lip catching the light
      // the grey reef shark's golden band: a soft golden-yellow streak from just behind and below the eye back to the gill
      // slits, where the grey of the head meets the white; painted before the slits, so they lie over it
      if (gry && part == 4) {
        let gbd = ss(-.22, -.1, u) * ss(.16, .02, u) * ss(.43, .405, o.x) * ss(.298, .325, o.x) * ss(.2, .45, abs(on.z));
        alb = mix(alb, vec3f(.74, .58, .3) * (.9 + .2 * m2.b), gbd * .75);
      }
      // In relief: each slit's front flap overlaps the skin behind it, so there is a deep dark line in the slit, a soft
      // shadow cast back from it onto the skin behind (darker with the sun ahead of the slit), and the flap's rounded
      // edge catching the light; the light also turns a little across each, as if the surface there were bent
      var gs = 0.; var gh = 0.; var gb = 0.;
      for (var k = 0; k < 5; k++) {
        let d = o.x - .318 + f32(k) * .0175 - (o.y + .006) * (o.y + .006) * 4.;
        gs = max(gs, ss(.0018, .0003, abs(d + .0004)));
        gh = max(gh, ss(.0026, .0006, abs(d - .0016)));
        gb = max(gb, ss(.0002, -.0012, d) * ss(-.0075, -.0018, d));
      }
      let gm = ss(-.032, -.024, o.y) * ss(.02, .012, o.y) * fl;
      let gl = sat(dot(n, L)) * .6 + .4;
      alb = alb * (1. - .62 * gs * gm) * (1. - .3 * gb * gm * gl) + vec3f(.09) * gh * gm * gl;
      // the mouth: a U under the head that starts just ahead of the eye (p .065 at its middle) with its corners below
      // and behind it (p .09); there the underside falls away going back, so from the side the line runs back and a
      // little down, never up (that read as a smile)
      // The U is deep and narrow enough that its corners stay on the flat of the underside (they had climbed the sides of
      // the head, and still read as a smile); at each corner a short furrow runs back and a little out, down the falling
      // underside, which turns the line down at its ends as seen from the side
      let um = ss(-.45, -.7, on.y); let ma = o.x - (SHM.x - SHM.y * o.z * o.z); let mz = ss(SHM.w * .775, SHM.w * .625, abs(o.z));
      // The mouth, opening and closing (jaw(), above). Its inside is the band of skin just behind the upper lip (ma 0
      // to -.009, mb 0 to 1), which stretches across the gap as the lower jaw drops: painted in the head's own fixed
      // coordinates, so lips, gums and teeth follow smooth curves however the triangles stretch, and on the underside
      // only, but whichever way the stretched skin faces, so that from the side too the mouth is an opening, not skin.
      // Inside: a pink gum under the upper lip, a broad one along the lower jaw, dark between; on each gum a row of white
      // teeth, always there however little it is open, those below between those above, about twenty across
      let mb = -ma / .009; let mo = mouthOpen(g.cam.w, sd);
      let inm = ss(-.03, .03, mb) * ss(1.03, .97, mb) * ss(SHM.w * 1.075, SHM.w * .775, abs(o.z)) * ss(SHM.x - .03, SHM.x - .02, o.x) * ss(-.004, -.01, o.y);
      var mc = mix(vec3f(.05, .025, .03), vec3f(.58, .28, .3) * (.85 + .2 * m2.b), max(ss(.2, .12, mb), ss(.58, .7, mb)));
      // each tooth a little different in size (5% either way), and not a flat white: the skin's own pattern there,
      // blotches and speckles, whitened to the colour of old ivory
      let sg = sign(o.z); let i1 = floor(o.z / .0028 + .5); let i2 = floor(o.z / .0028);
      let c1 = fract(o.z / .0028 + .5) - .5; let c2 = fract(o.z / .0028) - .5;
      let s1 = 1. + .1 * (hs(i1 * 1.71 + sd * 7.3) - .5); let s2 = 1. + .1 * (hs(i2 * 2.39 + sd * 5.9) - .5);
      let tth = max(sharkTooth(c1 / s1, (mb - .05) / (.3 * s1), sg), sharkTooth(c2 / s2, (.88 - mb) / (.32 * s2), sg));
      let ivory = mix(alb, vec3f(1., .98, .93), .78) * (.94 + .1 * m3.g);
      mc = mix(mc, ivory, tth);
      alb = mix(alb, mc, inm); sv *= 1. - inm;
      // open, it is a gap: between the gums, where no tooth is, the water beyond shows through (alpha to coverage, as
      // the marlin's fins), more the wider it opens
      let gap = ss(.16, .26, mb) * ss(.62, .52, mb) * (1. - tth) * inm;
      fa = mix(fa, .08, gap * ss(.25, .8, mo));
      emi += vec3f(.05, .05, .046) * tth * inm * deep(i.wp.y); // (the enamel bright even in the shade of the mouth)
      alb = mix(alb, belly * 1.06, ss(.01, .006, abs(ma - .0075)) * ss(.005, .008, abs(ma)) * mz * um * .5);
      let fa = vec2f(SHM.x - SHM.y * SHM.w * SHM.w * .49, SHM.w * .7); let fd = vec2f(-.014, .004); let fq = vec2f(o.x, abs(o.z)) - fa;
      let fu = sat(dot(fq, fd) / dot(fd, fd)); let fw = length(fq - fd * fu) / (.0019 * (1. - .5 * fu));
      alb = mix(alb, vec3f(mix(.05, .3, ss(.2, 1., fw))), ss(1.1, .8, fw) * ss(-.2, -.45, on.y) * .85);
    }
    if (part == 0) { alb = vec3f(.012, .008, .01); sv = 0.; } // the throat (meshShark): the dark beyond the open mouth
    // the eye (p .075): the blacktip's dark, with a thin golden-green ring; the grey reef shark's smaller, pale (a creamy
    // white) with an upright slit of a pupil, as in the reference painting. Wet and bright, set in a soft shadow
    let ey = length(vec2f(o.x - SHE.x, o.y - SHE.y)) / SHE.z; let se = ss(.0, .01, abs(o.z));
    if (gry) {
      // the eye's light follows its dome, not the flat skin under it, so its wet highlight slides over it as you move
      // round it, like a real eye's
      n = eyeBump(n, wpx, wpy, ehx, ehy, esc);
      let er = .00587; // (.0051, then 15% bigger)
      alb = mix(alb, vec3f(.96, .95, .91), ss(er, er - .001, ey) * se); // (the white of it whiter)
      // every six seconds or so (three times in four) it glances somewhere: the slit slides slowly a little forward,
      // back, up or down within the white (over 0.6 s), holds, and drifts back to the middle (by 3.4 s)
      let gt = g.cam.w / 6. + sd * 7.3; let gc = floor(gt); let gf = fract(gt) * 6.;
      let gw = ss(0., .6, gf) * ss(3.4, 2.3, gf) * step(.25, hs(gc * 1.37 + sd * 5.1));
      let ga = hs(gc * 3.7 + sd * 11.) * TAU; let po = vec2f(cos(ga), sin(ga) * .55) * gw * .00153;
      let pe = length(vec2f((o.x - SHE.x) / SHE.z - po.x, (o.y - SHE.y) / SHE.z - po.y) / vec2f(.0011, .0047));
      alb = mix(alb, vec3f(.012), ss(1.15, .85, pe) * ss(er, er - .0006, ey) * se);
      alb = mix(alb, vec3f(.35, .33, .28), ss(.0009, .0003, abs(ey - er + .00048)) * se * .6); // a thin darker rim
    } else {
      alb = mix(alb, vec3f(.45, .45, .28), ss(.0115, .0095, ey) * se); alb = mix(alb, vec3f(.012), ss(.0085, .0065, ey) * se);
    }
    let ern = select(.0115, .00587, gry);
    alb *= 1. - .3 * ss(ern * 1.74, ern + .0005, ey) * ss(ern + .0005, ern, ey) * se; // the socket's shadow
    gloss = mix(.38, .95, ss(ern + .0005, ern * .7, ey) * se); lt = sh4;
  } else {
    // dragonfish (dragonfish.js): velvet-black skin, rows of small blue-white lights, the red light under the eye with a
    // white core, glassy fangs, nearly clear fins over pale rays, the pink-red lure at the end of its pale barbel
    let dg = drgSkin(o, on, part, sd); alb = dg.alb; gloss = dg.gloss; emi = dg.emi; sv = dg.sv; met = dg.met; fa = dg.fa; lt = 1.;
  }
  // one of a kind: its own colours (bvAlb; BIV: 0 blacktip, 1 grey reef shark, 2 marlin, 3 humpback, 6 dragonfish)
  alb = bvAlb(alb, sd, BIV[select(select(select(6, 2, kind == 1), 3, kind == 0), select(0, 1, gry), kind == 2)]);
  // (the humpback's look, from the fish editor: its gloss, sheen and colour strength)
  if (kind == 0) { let lka = vec4f(0.44, 0.22, 0.46, 0.); let lkb = vec4f(1, 0.49, 0., 0.); gloss = sat(gloss * lka.x); sv = sv * lka.y; met = met * lka.z; let lu = dot(alb, vec3f(.3, .59, .11)); alb = max(mix(vec3f(lu), alb, lkb.y) * lkb.x, vec3f(0.)); }
  let E = sunE(i.wp.y, z) * min(lt + .3, 1.);
  let ndl = dot(n, L);
  let fillN = vec3f(n.x, n.y * .7 + .2, n.z);
  var c = alb * (E * sat(ndl) * (.3 + ca * .7) + amb(i.wp, fillN, vv.g, z) * 1.15 + side(i.wp, n, 1., z) * .6);
  let H = normalize(V + L);
  c += E * pow(sat(dot(n, H)), mix(16., 60., gloss)) * gloss * sat(ndl) * 1.2;
  // the sea's own light on the wet skin at grazing angles
  c += amb(i.wp, reflect(-V, n), vv.g, z) * pow(1. - sat(dot(n, V)), 3.) * (.15 + gloss * .4);
  if (kind == 2) {
    // like the manta: the soft light from below on the pale belly and the caustics dancing on the back, a faint sheen
    // that turns with the angle (the denticles), the thin fins glowing where the sun comes through them, and the
    // underside in the body's own shade
    let sky = amb(i.wp, vec3f(0., 1., 0.), vv.g, z); let ndv = sat(dot(n, V));
    c *= 1. - .3 * ss(-.4, -.95, on.y) * f32(part == 4);
    c += alb * sky * .15 * (1. - top) + sky * pow(1. - ndv, 3.) * .3; // (the underside's light from below, even: no caustics, as the manta's)
    c += alb * E * ca * .35 * top * sat(ndl);
    let ir = .5 + .5 * cos(TAU * (vec3f(0., .33, .67) + ndv * 1.2 + m1.a * 1.3 + .6));
    c += ir * vec3f(.18, .2, .3) * (.04 + .1 * m2.b) * (sat(ndl) * E.g * .3 + .3) * top * f32(part == 4);
    if (part != 4) { c += alb * E * sat(-dot(n, L)) * .3 * (1. - sat(tip) * .9) + alb * sky * .12; }
  }
  if (kind == 1) {
    // the marlin: the caustics playing on its back, a violet-blue sheen that turns with the angle over the blue (the
    // living fish's iridescence), the thin fins glowing where the sun comes through them
    let ndv = sat(dot(n, V)); let sky = amb(i.wp, vec3f(0., 1., 0.), vv.g, z);
    c += alb * E * ca * .3 * top * sat(ndl);
    let ir = .5 + .5 * cos(TAU * (vec3f(0., .33, .67) + ndv * 1.6 + m1.a * .8 + .55));
    c += ir * vec3f(.25, .3, .6) * (.05 + .12 * m2.b) * (sat(ndl) * E.g * .35 + .25) * length(met) * 3.;
    if (part != 4) { c += alb * E * sat(-dot(n, L)) * .35 + alb * sky * .12; }
  }
  let TE = torch(i.wp); let TL = tdir(i.wp);
  c += TE * (alb * sat(dot(n, TL)) + pow(sat(dot(n, normalize(V + TL))), mix(16., 60., gloss)) * gloss);
  // the marlin's silver is a mirror like the fish's, and its blue a coloured metal: the same reflection, tinted (met)
  let sk = skin(i.wp, n, V, z, vv.g, E, sd);
  c = c * (1. - .55 * sv) + sk * (sv + met) + emi;
  // the marlin's fins thin enough to let the water through: their outer parts, between the rays, partly see-through
  // (fa, as alpha to coverage: pipeline pBig)
  var cf = fog(c, i.wp, z);
  // out of the water (a blacktip's fin cutting the surface): lit by the open sky instead, wet and glossy, with a thin
  // collar of foam where it leaves the water. (From under the water the surface, drawn after it, covers this part;
  // from above, it covers the part under the water, which shows through it.)
  if (i.wp.y > -.08) {
    let wl = .012 * sin(i.wp.x * 9. + g.cam.w * 2.7) * sin(i.wp.z * 8. - g.cam.w * 2.1);
    let air = ss(wl - .006, wl + .006, i.wp.y);
    let skyA = mix(vec3f(.28, .38, .44), vec3f(.55, .75, 1.05), n.y * .5 + .5);
    var cair = alb * (SUNC * sat(ndl) * .9 + skyA * .75);
    cair += SUNC * pow(sat(dot(n, H)), 90.) * 1.2 + skyA * pow(1. - sat(dot(n, V)), 4.) * .45; // (wet: a sharp glint)
    // (the water running off it: a wet band just over the waterline, darker and glossier)
    cair *= 1. - .25 * ss(.12, .0, i.wp.y - wl);
    var fo = ss(.045, .0, abs(i.wp.y - wl - .012)) * (.65 + .35 * sin(i.wp.x * 37. + i.wp.z * 29. + g.cam.w * 11.));
    if (kind == 0) {
      // (1.7) the humpback, as big as it is, close up: the water draining off its back as it rolls out, in runs down the
      // curve of its flank (narrow across its length, o.x; long down the body, sliding down), each reaching its own
      // height over the water, glossy sheets whitening as they reach it; and at the waterline a ragged collar of white,
      // its thickness changing along it (no regular dashes)
      let hw = i.wp.y - wl;
      let nA = textureSampleLevel(tD, sR, vec2f(o.x * 16. + sd, hw * 1.3 + g.cam.w * .5), 0.).a;
      let nB = textureSampleLevel(tD, sR, vec2f(o.x * 67. + sd * 2.1, hw * 2.6 + g.cam.w * .9), 0.).a;
      let reach = .06 + .5 * textureSampleLevel(tD, sR, vec2f(o.x * 6.3 + sd * 3., .37), 0.).a;
      let run = ss(.58, .8, nA * .65 + nB * .45) * ss(reach, reach * .3, hw) * ss(-.01, .03, hw);
      let nc = textureSampleLevel(tD, sR, i.wp.xz * 1.3 + vec2f(g.cam.w * .07, 0.), 0.).a;
      let nd = textureSampleLevel(tD, sR, i.wp.xz * 4.1 + vec2f(0., g.cam.w * .13), 0.).a;
      let col = ss(.025 + .075 * nc, .0, abs(hw - .01 - .02 * (nd - .5))) * ss(.2, .5, nd * .6 + nc * .6);
      cair = mix(cair, cair * .7 + skyA * .32 + SUNC * pow(sat(dot(n, H)), 40.) * .5, run * .42);   // (the sheets: wet, glossy)
      fo = max(col, run * ss(.1, .0, hw) * .6);
    }
    cair = mix(cair, vec3f(1.25, 1.3, 1.35) * (.55 + .45 * sat(ndl + .5)), fo * .85);
    cf = mix(cf, cair, air);
  }
  return vec4f(fin(cf).rgb, fa);
}

// ---- sardines: one great school in open water at a time (main.js runs it; g.sc0 centre and radius, g.sc1.x seed).
// Each fish keeps its own place in three shapes the school turns through, a ball, a ring turning about itself and a
// twisting column, all milling the same way round; where the marlin charges in, the school opens around it.
fn sardAt(h: vec3f, t: f32, R: f32) -> vec3f {
  let th = h.x * TAU + t * (.22 + .1 * h.z);
  // the ball
  let r = R * (.45 + .55 * sqrt(h.y)); let la = (h.z * 2. - 1.) * 1.2;
  let pb = vec3f(r * cos(la) * cos(th), r * sin(la) * .8, r * cos(la) * sin(th));
  // the ring
  let rt = R * .42 * sqrt(h.y); let ps = h.z * TAU + t * .4; let Rt = R * 1.25 + rt * cos(ps);
  let pt = vec3f(Rt * cos(th), rt * sin(ps) * 1.2, Rt * sin(th));
  // the column
  let y = (h.z - .5) * R * 2.6; let rc = R * (.25 + .35 * sqrt(h.y)) * (1. - .3 * abs(y) / (1.3 * R)); let t2 = th + y * .15;
  let pc = vec3f(rc * cos(t2), y, rc * sin(t2));
  let m = t / 45. + g.sc1.x * 7.;
  var w = vec3f(pow(.5 + .5 * cos(TAU * (m / 3.)), 3.), pow(.5 + .5 * cos(TAU * (m / 3. - .333)), 3.), pow(.5 + .5 * cos(TAU * (m / 3. - .667)), 3.));
  w /= w.x + w.y + w.z;
  return pb * w.x + pt * w.y + pc * w.z + .45 * vec3f(sin(t * .7 + h.x * 20.), sin(t * .9 + h.y * 20.), cos(t * .8 + h.z * 20.));
}
@vertex fn vsSard(@builtin(instance_index) ii: u32, @location(0) p: vec3f, @location(1) n: vec4f) -> VO {
  var o: VO;
  let C = g.sc0;
  if (C.w <= 0. || distance(C.xyz, g.cam.xyz) > 300.) { o.cp = vec4f(0., 0., 2., 1.); return o; }
  let f = f32(ii); let h = ah33(vec3f(f * .1031, f * .3717 + g.sc1.x * 50., 7.1)); let t = g.cam.w;
  let a = sardAt(h, t, C.w); let b = sardAt(h, t + .08, C.w);
  var P = C.xyz + a; let T = normalize(b - a);
  // the hole the marlin tears stays open behind it and closes slowly: each fish shies from where the marlin is and
  // from where it was over the last 3 s, less the longer ago (main.js keeps the trail, g.mt, smoothly: no jumps)
  var push = vec3f(0.);
  for (var k = 0; k < 6; k++) {
    let M = g.mt[k]; if (M.w <= 0.) { continue; }
    let dv = P - M.xyz; let dl = length(dv); push += dv / max(dl, .01) * 4. * ss(7.5, 1., dl) * M.w;
  }
  let pl = length(push); P += push * min(1., 5.5 / max(pl, .01));
  var S = normalize(cross(vec3f(0., 1., 0.), T)); var Up = cross(T, S);
  // they roll as they mill, and as one turns its flank to the light it flashes
  let rl = .55 * sin(t * 1.7 + f * .7) + .25 * sin(t * .6 + h.y * 30.);
  let S2 = S * cos(rl) + Up * sin(rl); Up = Up * cos(rl) - S * sin(rl); S = S2;
  // (its own mesh, meshSardine: its shape from the fish editor; its length 0.285 times its size (fish editor, BIS) and
  // the Behaviours' (g.rl[3].z), 11% either way at the default, and its own depth and width (bvM))
  var l = p * (.285 * BIS[7] * g.rl[3].z * max(.1, 1. + .11 * BIV[7] * bvG(h.z * 7.3 + .4)));
  let bm = bvM(h.x * 3.3, BIV[7]); l = vec3f(l.x, l.y * bm.x, l.z * bm.y);
  l.z += sin(t * 16. + f * 1.7 + l.x * 20.) * .25 * (.06 - l.x);
  let w = P + T * l.x + Up * l.y + S * l.z;
  o.cp = g.vp * vec4f(w, 1.); o.wp = w; o.n = T * n.x + Up * n.y + S * n.z; o.op = p; o.sd = h.x;
  o.lt = 1.; o.kn = 7.;
  return o;
}
// ---- the studio's sardine, alone: held at the studio's spot (instance a: where, its size; b.x: swimming), head along +x
@vertex fn vsSardStu(i: VI) -> VO {
  var o: VO; let t = g.cam.w; let k = i.a.w;
  var l = i.p * k; let lx = i.p.x * .27;
  l.z += select(0., sin(t * 16. + lx * 20.) * .25 * (.06 - lx) / .27 * k, i.b.x > .5);
  let w = i.a.xyz + l;
  o.cp = g.vp * vec4f(w, 1.); o.wp = w; o.n = i.n.xyz; o.op = i.p; o.sd = .37; o.lt = 1.; o.kn = 7.;
  return o;
}
// ---- lanternfish: a shoal of 24 may hang in each 40 m cell of the dark water round the camera (27 cells), below 150 m
// and clear of the floor
@vertex fn vsLantern(@builtin(instance_index) ii: u32, @location(0) p: vec3f, @location(1) n: vec4f) -> VO {
  var o: VO;
  let cell = ii / 24u; let j = f32(ii % 24u);
  let off = vec3f(f32(cell % 3u), f32((cell / 3u) % 3u), f32(cell / 9u)) - 1.;
  var c = floor(g.cam.xyz / 40.) + off; var C = vec3f(0.);
  // cell 27: the shoal called up in developer mode, wherever it was put
  let called = cell == 27u;
  if (called) { if (g.dv0.w <= 0.) { o.cp = vec4f(0., 0., 2., 1.); return o; } c = vec3f(61., 67., 59.); C = g.dv0.xyz; }
  let hc = ah33(c * 1.37 + 11.);
  if (!called) {
    C = (c + .5 + (hc - .5) * .5) * 40.;
    if (ah31(c * 2.3 + 5.) > g.rl[1].y || C.y > -g.rl[1].z || C.y < sandH(C.xz) + g.rl[1].w) { o.cp = vec4f(0., 0., 2., 1.); return o; }
  }
  let hj = ah33(vec3f(j * .37, c.x * .13 + c.z * .71, c.y * .29)); let t = g.cam.w;
  if (!called && j >= g.rl[2].x) { o.cp = vec4f(0., 0., 2., 1.); return o; }
  let R = g.rl[2].y + g.rl[2].z * hj.x; let dir = select(-1., 1., hc.z > .5); let ta = t * g.rl[2].w * (1. + .667 * hj.y) * dir + hj.z * TAU;
  let P = C + vec3f(R * cos(ta), (hj.y - .5) * 4. + sin(t * .3 + hj.x * 9.) * .6, R * .7 * sin(ta));
  let T = normalize(vec3f(-R * sin(ta), .1 * cos(t * .3 + hj.x * 9.), R * .7 * cos(ta))) * dir;
  let S = normalize(cross(vec3f(0., 1., 0.), T)); let Up = cross(T, S);
  // (its length: 0.2 times its size (fish editor, BIS) and the Behaviours' (g.rl[3].y), 11% either way at the default)
  var l = p * (.2 * BIS[8] * g.rl[3].y * max(.1, 1. + .11 * BIV[8] * bvG(hj.x * 5.3 + .7)));
  let bm = bvM(hj.x * 2.9, BIV[8]); l = vec3f(l.x, l.y * bm.x, l.z * bm.y);
  l.z += sin(t * 10. + j * 3. + l.x * 30.) * .2 * (.05 - l.x);
  let w = P + T * l.x + Up * l.y + S * l.z;
  o.cp = g.vp * vec4f(w, 1.); o.wp = w; o.n = T * n.x + Up * n.y + S * n.z; o.op = p; o.sd = hj.x;
  o.lt = 1.; o.kn = 8.;
  return o;
}

// ---- sea anemones (meshAnemone): their tentacles sway with the surge and breathe in and out. a: base, size;
// b: tilt x, tilt z (towards the rock's slope), seed, colour
struct AO { @builtin(position) cp: vec4f, @location(0) wp: vec3f, @location(1) n: vec3f, @location(2) op: vec3f, @location(3) @interpolate(flat) c: vec2f,
  @location(4) f: f32, @location(5) lt: f32 };
@vertex fn vsAnem(i: VI) -> AO {
  var o: AO;
  let t = g.cam.w; let sd = i.b.z; let f = i.n.w; let fw = pow(f, 1.5);
  var l = i.p;
  l = vec3f(l.x * (1. + .05 * sin(t * .7 + sd * 5.) * f), l.y, l.z * (1. + .05 * sin(t * .7 + sd * 5.) * f));
  l += vec3f(sin(t * 1.1 + sd * 20. + i.p.z * 4.), 0., cos(t * .9 + sd * 13. + i.p.x * 4.)) * .09 * fw;
  let U = normalize(vec3f(i.b.x, 1., i.b.y)); let X = normalize(cross(U, vec3f(0., 0., 1.))); let Z = cross(X, U);
  let w = i.a.xyz + (X * l.x + U * l.y + Z * l.z) * i.a.w;
  o.cp = g.vp * vec4f(w, 1.); o.wp = w; o.n = X * i.n.x + U * i.n.y + Z * i.n.z; o.op = i.p; o.c = vec2f(sd, i.b.w); o.f = f; o.lt = shadow1(w);
  return o;
}
@fragment fn fsAnem(i: AO) -> @location(0) vec4f {
  let n = normalize(i.n); let L = g.sun.xyz; let V = normalize(g.cam.xyz - i.wp);
  let dist = length(i.wp - g.cam.xyz); let z = zone(i.wp); let vv = vol(i.wp); let ca = caus(i.wp, dist);
  let k = i32(i.c.y + .5);
  // column, tentacle and tip colours of four kinds: magnificent (red column), bubble-tip, purple, sand
  var col = vec3f(.55, .06, .2); var ten = vec3f(.55, .55, .3); var tip = vec3f(.85, .85, .6);
  if (k == 1) { col = vec3f(.3, .2, .12); ten = vec3f(.25, .5, .2); tip = vec3f(.95, .4, .5); }
  else if (k == 2) { col = vec3f(.3, .15, .35); ten = vec3f(.4, .2, .55); tip = vec3f(.9, .85, .95); }
  else if (k == 3) { col = vec3f(.45, .35, .22); ten = vec3f(.5, .4, .25); tip = vec3f(.4, .95, .5); }
  var alb = mix(col, ten, ss(.0, .05, i.f)); alb = mix(alb, tip, ss(.75, .95, i.f));
  alb *= .85 + .3 * hs(i.c.x * 7. + floor(i.op.x * 30.) + floor(i.op.z * 30.));
  // (1.6) its shadow per point, a little off its skin (taken at its corners, those in the rock at its foot read as sun),
  // and the water's light by how open its spot is (in a crevice, dim), as the reef's rock
  let E = sunE(i.wp.y, z) * min(i.lt, shadow1(i.wp + n * .08));
  let v1 = vol(i.wp + n * 1.5); let ao = select(.25 + .75 * sat((v1.r - .5) * 8.), 1., max(abs(i.wp.x), abs(i.wp.z)) > 400.);
  let am = amb(i.wp, n, vv.g, z) * ao;
  var c = alb * (E * (sat(dot(n, L)) * (.3 + ca * .8) + .15) + am * 1.2);
  // the tips glow a little (fluorescence), and the torch brings back their colour
  c += tip * dot(am + E * .2, vec3f(.1, .5, .5)) * .25 * ss(.7, 1., i.f);
  let TE = torch(i.wp); c += TE * alb * sat(dot(n, tdir(i.wp)) * .8 + .2);
  c += E * pow(sat(dot(n, normalize(V + L))), 30.) * .3 * ca;
  return fin(fog(c, i.wp, z));
}
`;

// ---------------------------------------------------------------- water surface seen from below
// the clouds, baked once at load into a strip of panorama (tC: CLA turns either side of CLOUDC, rd.y 0 to CLY), by
// raymarching real volumes: one great heap of cumulus 8 km off and a few small ones far behind it on either side. Each is
// a pile of round towers (bigger and taller in the middle) carved into cauliflower billows by cellular (Worley) noise at
// two scales and a little value noise, on a flat base; lit by marching toward the sun (Beer's law, with a softer second
// term for the light scattered many times inside), a two-lobe Henyey-Greenstein phase, and blue skylight from above,
// greyer underneath. rgb: the light it sends (premultiplied), a: how much of the sky behind it hides
const CLA = 0.11, CLY = 0.22, CLW = LV > 1 ? 1024 : 2048, CLH = LV > 1 ? 160 : 320;
const W_CLOUD = W_FS + /*wgsl*/`
@group(0) @binding(0) var<uniform> cu: vec4f;
const TAU = 6.2831853;
fn sat(x: f32) -> f32 { return clamp(x, 0., 1.); }
fn pcg(v0: vec3u) -> vec3f {
  var v = v0 * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> vec3u(16u);
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return vec3f(v) / 4294967295.;
}
fn hc(i: vec3f) -> vec3f { return pcg(bitcast<vec3u>(vec3i(i) + vec3i(4096))); }
fn hk(i: f32) -> vec3f { return pcg(vec3u(u32(i), u32(${CLOUDC} * 65536.), 7u)); }
fn worley(p: vec3f) -> f32 {
  let i = floor(p); let f = p - i; var m = 9.;
  for (var z = -1; z <= 1; z++) { for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
    let n = vec3f(f32(x), f32(y), f32(z)); let d = n + hc(i + n) - f; m = min(m, dot(d, d));
  } } }
  return sqrt(m);
}
fn vn(p: vec3f) -> f32 {
  let i = floor(p); let f = p - i; let u = f * f * (3. - 2. * f);
  return mix(mix(mix(hc(i).x, hc(i + vec3f(1, 0, 0)).x, u.x), mix(hc(i + vec3f(0, 1, 0)).x, hc(i + vec3f(1, 1, 0)).x, u.x), u.y),
             mix(mix(hc(i + vec3f(0, 0, 1)).x, hc(i + vec3f(1, 0, 1)).x, u.x), mix(hc(i + vec3f(0, 1, 1)).x, hc(i + vec3f(1, 1, 1)).x, u.x), u.y), u.z);
}
// the clouds: 0 the great heap, 1-4 small ones; xyz centre of its base (km), w its size. Their bases a little under
// the horizon (hidden by the curve of the sea, as with clouds this far off): they rise from the horizon
fn obj(k: i32) -> vec4f {
  if (k == 0) { let a = ${CLOUDC} * TAU; return vec4f(cos(a) * 10., -.12, sin(a) * 10., 1.); }
  let h = hk(f32(k) * 3. + 50.);
  // (all of each inside the baked strip, CLA either side: their middles at most .085 turn off, their widths under .014)
  let a = (${CLOUDC} + (select(-1., 1., k % 2 == 0)) * (.045 + .028 * h.x + .012 * f32((k - 1) / 2))) * TAU; let r = 16. + 10. * h.y;
  return vec4f(cos(a) * r, -.1, sin(a) * r, .35 + .3 * h.z);
}
// how much a cloud's towers fill this point (>0 inside), in its own frame (x across the line of sight, z away, base at
// y 0): a low wide body with towers rising out of it, the tallest near the middle
fn shape(q: vec3f, k: i32) -> f32 {
  var f = 1. - length(q * vec3f(1. / 2.7, 1. / .55, 1. / 1.1));
  for (var j = 0; j < 11; j++) {
    let h = hk(f32(k * 16 + j)); let h2 = hk(f32(k * 16 + j) + 500.);
    let x = (h.x * 2. - 1.) * 2.2; let env = max(1. - pow(abs(x) / 2.6, 2.), .05);
    let r = (.35 + .4 * h.y) * (.45 + .55 * env);
    let c = vec3f(x, .15 + env * (.35 + .75 * h.z * h.z), (h2.x * 2. - 1.) * .5);
    f = max(f, 1. - length(q - c) / r);
  }
  return f;
}
fn dens(q: vec3f, k: i32) -> f32 {
  if (q.y < 0.) { return 0.; }
  let f = shape(q, k);
  if (f < -.35) { return 0.; }
  let w = q + f32(k) * 17.3;
  let b = (1. - worley(w * 2.4)) * .55 + (1. - worley(w * 5.5)) * .3 + (1. - worley(w * 12.)) * .15;
  let d = f * 1.3 + (b - .55) * (.6 + .35 * sat(q.y)) + (vn(w * 9.) - .5) * .05;
  return sat(d * 5.) * smoothstep(0., .06, q.y);
}
fn hg(c: f32, g: f32) -> f32 { let g2 = g * g; return (1. - g2) / pow(1. + g2 - 2. * g * c, 1.5); }
@fragment fn fs(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let uv = fc.xy / vec2f(${CLW}., ${CLH}.);
  let a = (${CLOUDC} + (uv.x * 2. - 1.) * ${CLA}) * TAU; let ry = (1. - uv.y) * ${CLY};
  let rd = vec3f(cos(a) * sqrt(1. - ry * ry), ry, sin(a) * sqrt(1. - ry * ry));
  let L = cu.xyz; let ct = dot(rd, L);
  let ph = .55 + .45 * (hg(ct, .6) * .7 + hg(ct, -.25) * .3);   // (made more even by the light scattered many times)
  let sunC = vec3f(2.4, 2.32, 2.16);
  var T = 1.; var col = vec3f(0.);
  let jit = hc(vec3f(fc.xy, 3.)).x;
  for (var k = 0; k < 5; k++) {
    let o = obj(k);
    // (into the cloud's own frame, in units of its size)
    let rr = normalize(vec2f(o.x, o.z)); let tg = vec2f(-rr.y, rr.x);
    let to = (vec3f(0., .02, 0.) - o.xyz) / o.w;
    let ro = vec3f(dot(to.xz, tg), to.y, dot(to.xz, rr)); let dl = vec3f(dot(rd.xz, tg), rd.y, dot(rd.xz, rr));
    let Ll = vec3f(dot(L.xz, tg), L.y, dot(L.xz, rr));
    let lo = vec3f(-3.4, 0., -1.6); let hi = vec3f(3.4, 2.1, 1.6);
    let ta = (lo - ro) / dl; let tb = (hi - ro) / dl;
    let t0 = max(max(max(min(ta.x, tb.x), min(ta.y, tb.y)), min(ta.z, tb.z)), 0.);
    let t1 = min(min(max(ta.x, tb.x), max(ta.y, tb.y)), max(ta.z, tb.z));
    if (t1 <= t0) { continue; }
    let N = select(${LV > 1 ? 48 : 96}, ${LV > 1 ? 28 : 48}, k > 0);
    let dt = (t1 - t0) / f32(N); var t = t0 + dt * jit;
    let sg = 22. * o.w;   // (how thick, per unit of its own size)
    for (var i = 0; i < N; i++) {
      let q = ro + dl * t; t += dt;
      let d = dens(q, k);
      if (d > .002) {
        var acc = 0.; var ls = .05;
        for (var j = 0; j < 5; j++) { acc += dens(q + Ll * ls * (f32(j) + .5) * 1.6, k) * ls * 1.6; ls *= 1.4; }
        let tl = max(exp(-acc * sg), exp(-acc * sg * .15) * .4);
        let hy = sat(q.y / 1.6);
        let amb = mix(vec3f(.30, .33, .40), vec3f(.42, .55, .80), hy);   // (grey underneath, sky-blue above)
        let s = sunC * tl * ph + amb;
        let ab = 1. - exp(-d * sg * dt);
        col += s * ab * T; T *= 1. - ab;
        if (T < .01) { break; }
      }
    }
    if (T < .01) { break; }
  }
  return vec4f(col, 1. - T);
}`;
const W_SURF = S_B + /*wgsl*/`
struct VO { @builtin(position) cp: vec4f, @location(0) wp: vec3f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> VO {
  var o: VO;
  let p = vec2f(f32(i & 1u), f32(i >> 1u)) * 2. - 1.;
  o.wp = vec3f(g.cam.x + p.x * 900., 0., g.cam.z + p.y * 900.);
  o.cp = g.vp * vec4f(o.wp, 1.);
  return o;
}
// (near the pinnacle the sea is a grid that the waves lift (pinWave): ${SURFG} cells a side round you, closest together
// under you (some 2 m apart), further out wider)
@vertex fn vsG(@builtin(vertex_index) i: u32) -> VO {
  var o: VO;
  let c = i / 6u; let k = i % 6u;
  let cx = array<u32, 6>(0u, 1u, 0u, 1u, 1u, 0u); let cz = array<u32, 6>(0u, 0u, 1u, 0u, 1u, 1u);
  let q = vec2f(f32(c % ${SURFG}u + cx[k]), f32(c / ${SURFG}u + cz[k])) / ${SURFG}. * 2. - 1.;
  let w = q * (.12 + .88 * abs(q));
  o.wp = vec3f(g.cam.x + w.x * 900., 0., g.cam.z + w.y * 900.);
  o.wp.y = pinWave(o.wp.xz).x;
  o.cp = g.vp * vec4f(o.wp, 1.);
  return o;
}
// The sky seen with the head out of the water. Clouds are painted on the dome, in (direction round the horizon, height
// above it): ranks of cumulus with flat bases, far off and low over the sea. Their noise is the detail texture, which
// tiles round the horizon.
fn cn(uv: vec2f) -> f32 {
  return textureSampleLevel(tD, sR, uv, 1.).a * .5 + textureSampleLevel(tD, sR, uv * 2.3 + .31, 1.).a * .3 + textureSampleLevel(tD, sR, uv * 5.1 + .7, 0.).a * .2;
}
// x: how much cloud, y: how far up the cloud (0 base, 1 top)
fn bank(az: f32, y: f32, base: f32, hk: f32, sd: f32, sc: f32) -> vec2f {
  let env = textureSampleLevel(tD, sR, vec2f(az * sc * 2., sd), 5.).a;
  let tw = textureSampleLevel(tD, sR, vec2f(az * sc * 5., sd + .4), 4.).a;
  let top = base + hk * (.05 + .17 * ss(.36, .58, env) + .2 * ss(.6, .7, env) * ss(.56, .68, tw));
  let f = (y - base) / max(top - base, 1e-3);
  let n = cn(vec2f(az * sc * 7., y * 4. / hk + sd));
  let d = (n - .5) * 2.4 + .5 - f * f * 1.05 - ss(.42, .3, env) * .9;
  return vec2f(ss(.0, .1, d) * ss(-.02, .05, f), f);
}
// a fixed hash for the cumulus turrets (each world its own: CLOUDC)
// ---- the night sky, in the picture's own light (shown at NIGHTX: so divided by it here) ----
// The moon, where the sun is by day (g.sun): full and high, or a thin crescent low over the sea with the faint light
// of the earth on the rest of it; a glow round it. Stars on a cube round you, in three layers (a few bright, more
// fainter, a dust of the faintest), each its own colour from blue-white to orange, twinkling the more the lower they
// are. The Milky Way across the sky, the other side from the moon: brighter and warmer to its core, with dark lanes of
// dust along it, more faint stars in it. Shooting stars now and then. The clouds lit by the moon, dark against the stars.
// With the full moon the sky is paler and bluer, only the brighter stars show and the Milky Way all but goes.
fn nh3(p: vec3f) -> vec3f { var q = fract(p * vec3f(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yxx) * q.zyx); }
fn cubeF(rd: vec3f) -> vec3f {
  let a = abs(rd);
  if (a.x >= a.y && a.x >= a.z) { return vec3f(rd.y / a.x, rd.z / a.x, select(1., 0., rd.x > 0.)); }
  if (a.y >= a.z) { return vec3f(rd.x / a.y, rd.z / a.y, select(3., 2., rd.y > 0.)); }
  return vec3f(rd.x / a.z, rd.y / a.z, select(5., 4., rd.z > 0.));
}
// one layer of stars: N cells across each face, a star in dens of them; b0, b1 how bright (the brightest few the most)
fn starL(rd: vec3f, N: f32, dens: f32, b0: f32, b1: f32, pa: f32) -> vec3f {
  let f = cubeF(rd); let P = f.xy * N; let c = floor(P);
  let h = nh3(vec3f(c, f.z * 31.7 + N));
  if (h.x > dens) { return vec3f(0.); }
  let j = nh3(vec3f(c + 7.1, f.z + N * 1.3));
  let d = length(P - (c + .25 + .5 * j.xy)) / N * (1. + .5 * dot(f.xy, f.xy));
  let b = b0 + b1 * pow(h.y, 5.);
  let tw = 1. + (.04 + .2 * ss(.4, .0, rd.y)) * (.6 * sin(g.cam.w * (11. + 7. * j.z) + h.z * 60.) + .4 * sin(g.cam.w * (19.3 + 9. * h.x) + h.z * 23.));
  let col = mix(mix(vec3f(1., .72, .48), vec3f(1., .97, .92), ss(.0, .35, h.z)), vec3f(.72, .84, 1.), ss(.55, 1., h.z));
  return col * b * tw * exp(-d * d / (pa * pa));
}
// the real stars (stars.js): those listed in this direction's cell, each a point of its own colour, as bright as its
// magnitude says (times g.td.w, the Stars setting); under the full moon only those brighter than magnitude 3.5 show
fn realStars(rd: vec3f, pa: f32) -> vec3f {
  let f = cubeF(rd); let N = ${STAR_N}.;
  let cc = min(floor((f.xy * .5 + .5) * N), vec2f(N - 1.));
  let ci = i32(f.z * N * N + cc.y * N + cc.x);
  let hd = textureLoad(tSt, vec2i(ci % ${STAR_W}, ci / ${STAR_W}), 0);
  let lim = select(5.8, 3.6, ${MOON === 1});
  var acc = vec3f(0.);
  for (var k = 0; k < min(i32(hd.y), 16); k++) {
    let ti = i32(hd.x) + k * 2;
    let a = textureLoad(tSt, vec2i(ti % ${STAR_W}, ti / ${STAR_W}), 0); let b = textureLoad(tSt, vec2i((ti + 1) % ${STAR_W}, (ti + 1) / ${STAR_W}), 0);
    let m = a.w;
    let fl = 3. * pow(10., -.4 * m) * ss(lim + .4, lim - .6, m);
    let r = pa * (1. + .35 * sat(1.5 - m));
    let d = length(rd - a.xyz);
    // (its twinkle: a small, quick, irregular flicker, a few per cent overhead, stronger low over the horizon where its
    // light crosses more air; three quick waves out of step, never a steady pulse)
    let fq = fract(b.w * .618);
    let tw = 1. + (.04 + .2 * ss(.4, .0, rd.y)) * (.5 * sin(g.cam.w * (11. + 7. * fq) + b.w * 1.7) + .3 * sin(g.cam.w * (19.3 + 9. * fract(b.w * .371)) + b.w * 4.1) + .2 * sin(g.cam.w * (6.1 + 3. * fq) + b.w * .3));
    acc += b.rgb * fl * tw * (exp(-d * d / (r * r)) + .04 * exp(-d / (r * 4.)) * sat(1. - m) * ss(.0098, .005, d)); // (the halo kept within the cells it is listed in)
  }
  return acc;
}
fn nightSky(rd: vec3f) -> vec3f {
  let FULL = ${MOON === 1};
  let y = max(rd.y, 0.);
  let pa = 1.1 * g.up.w * 2. * g.res.w;   // (a pixel's angle)
  // the sky's own glow: deep blue overhead, a little lighter down to the horizon (the airglow); paler and bluer under
  // the full moon, more so round it
  var c = nightBase(rd) * ${NIGHTX};
  let L = g.sun.xyz; let mu = max(dot(rd, L), 0.);
  // the Milky Way: a band round the sky, its pole level with the horizon the way the moon is (so it arches high
  // across the sky, the other side), its core low on one side
  // (it rises from the horizon a quarter of the way round from the moon, arches 50 degrees up over the sky facing away
  // from it and goes down the other side; its core low over the sea where it rises)
  // (where it really is in that sky, stars.js)
  let mwP = vec3f(${MW_POLE.map((v) => v.toFixed(5)).join(', ')});
  let gc = vec3f(${MW_CORE.map((v) => v.toFixed(5)).join(', ')});
  let b2 = cross(mwP, gc);
  let lat = asin(clamp(dot(rd, mwP), -1., 1.)); let lon = atan2(dot(rd, b2), dot(rd, gc));
  let core = exp(-lon * lon / .8);
  let w = .1 + .13 * core;
  let band = exp(-pow(lat / w, 2.));
  let n1 = textureSampleLevel(tD, sR, vec2f(lon * .32, lat * 1.3 + .37), 1.).a;
  let n2 = textureSampleLevel(tD, sR, vec2f(lon * 1.1 + .2, lat * 4.2 + .71), 0.).a;
  let n3 = textureSampleLevel(tD, sR, vec2f(lon * .7 + .5, lat * 2.6 + .13), 0.).a;
  var mw = band * (.3 + .7 * n1) * (.55 + .45 * n2) * (1. + 2.4 * core);
  mw *= 1. - .8 * ss(.45, .7, n3) * exp(-pow((lat - .02 * sin(lon * 3.)) / (w * .35), 2.));   // (the dark lanes of dust)
  c += mix(vec3f(.62, .7, .9), vec3f(1., .84, .64), core) * mw * select(.13, .01, FULL) * ss(.0, .08, y) * (.5 + .5 * g.td.w);
  // the stars
  let up = ss(-.01, .06, rd.y);
  // (as many as the eye sees on a dark night: some 350 bright, 3000 fainter, and the faintest dust thickest along the
  // Milky Way; under the full moon only the bright ones, dimmed)
  // (the real ones; then, too faint to name, a scatter of fainter ones, thickest along the Milky Way)
  var st = realStars(rd, pa);
  if (!FULL) { st += starL(rd, 40., .3, .012, .03, pa) + starL(rd, 110., .1 + .55 * band, .01, .025, pa); }
  c += st * g.td.w * up * (1. - select(0., .7 * ss(.85, .99, mu), FULL));
  // shooting stars: two at most at once, now and then (every 7 s or so; under the full moon rarely), a short bright
  // streak falling across the sky
  let P = select(7., 30., FULL);
  for (var k = 0; k < 2; k++) {
    let tt = g.cam.w + f32(k) * P * .5; let id = floor(tt / P); let ft = (tt / P - id) * P;
    let h = nh3(vec3f(id, f32(k) * 9.1, 4.2)); let h2 = nh3(vec3f(id + 3.7, 1.9, f32(k)));
    let dur = .45 + .6 * h.x;
    if (ft < dur && h2.z > select(.25, .5, FULL)) {
      let az = h.y * TAU; let el = .45 + .6 * h.z;
      let s0 = vec3f(cos(el) * cos(az), sin(el), cos(el) * sin(az));
      let T = normalize(cross(s0, normalize(vec3f(h2.x - .5, .0, h2.y - .5) + vec3f(0., 1e-3, 0.))) - s0 * .2 + vec3f(0., -.35, 0.));
      let Ln = .12 + .2 * h2.x; let u = ft / dur;
      let q = rd - s0; let al = dot(q, T); let pr = length(q - T * al - s0 * dot(q, s0));
      let tl = .3;
      let a0 = Ln * (u - tl); let a1 = Ln * u;
      let along = ss(a0, a1, al) * step(al, a1 + pa);
      c += vec3f(.85, 1., .9) * 3. * along * along * exp(-pr * pr / (pa * pa * 1.4)) * sin(u * 3.1416) * up;
    }
  }
  // the moon: its disc. The full moon as the tropics show it low over the sea, huge (some five times its true size: the
  // eye's own illusion, made real) and a little golden, its real face; seen from the south, upside down against the
  // view from the north. The thin moon smaller (twice its size), lit from the side, the earth's faint light on the rest
  let MR = select(.0085, .022, FULL);
  let e1 = normalize(cross(L, vec3f(0., 1., 0.))); let e2 = cross(e1, L);
  let mp = vec2f(dot(rd, e1), dot(rd, e2)) / MR; let mr = length(mp);
  if (FULL && mr < 1.15 && dot(rd, L) > 0.) {   // (no moon in the starry sky)
    let nz = sqrt(max(1. - mr * mr, 0.)); let nn = vec3f(mp, nz);
    // (its face from NASA's map, stars.js: turned round, as the south sees it)
    let q = -mp;
    let qc = q * min(1., .985 / max(mr, 1e-4));   // (never past its rim)
    let alb = textureSampleLevel(tMn, sC, vec2f(qc.x * .5 + .5, .5 - qc.y * .5), 0.).r * 2.;
    let lit = select(ss(-.05, .08, dot(nn, normalize(vec3f(.78, -.42, -.46)))), 1., FULL);
    let disc = ss(1. + pa / MR, 1. - pa / MR, mr);   // (its edge a pixel soft)
    let tint = select(vec3f(1., .97, .9), vec3f(1., .9, .74), FULL);
    let mc = tint * alb * (.88 + .12 * nz) * select(4., 1.25, FULL) * (lit + .025 * (1. - lit));   // (the full moon's face not so bright that its seas wash out)
    c = mix(c, mc, disc);
  }
  // the clouds (the same as by day), lit by the moon, dark against the sky beyond
  let az2 = atan2(rd.z, rd.x) / TAU + g.cam.w * .00012;
  let da = fract(az2 - ${CLOUDC} + .5) - .5;
  if (abs(da) < ${CLA} && y < ${CLY}) {
    let cl = textureSampleLevel(tC, sC, vec2f(da / ${CLA} * .5 + .5, 1. - y / ${CLY}), 0.) * ss(${CLA}, ${CLA} * .9, abs(da));
    c = c * (1. - cl.a) + cl.rgb * select(.022, .14, FULL) * (1. + 1.5 * pow(mu, 8.));
  }
  return c / ${NIGHTX};
}
fn sky(rd: vec3f) -> vec3f {
  if (${NIGHT}) { return nightSky(rd); }
  let y = max(rd.y, 0.);
  // the sky: a deep blue overhead, paler down to a hazy, almost white horizon, glowing round the sun
  var c = mix(vec3f(.60, .76, .94), vec3f(.03, .22, .78), 1. - exp(-y * 4.)) * 1.5;
  c = mix(c, vec3f(1.05, 1.1, 1.15) * 1.35, exp(-y * 45.) * .55);
  let mu = max(dot(rd, g.sun.xyz), 0.);
  c += vec3f(1., .9, .7) * (pow(mu, 6.) * .2 + pow(mu, 150.) * 1.2 + ss(.9993, .9997, mu) * 40.);
  let hz = c;
  let az = atan2(rd.z, rd.x) / TAU + g.cam.w * .00012;
  // the clouds, baked at load (W_CLOUD), thinned a little by the haze between, more so low down
  let da = fract(az - ${CLOUDC} + .5) - .5;
  if (abs(da) < ${CLA} && y < ${CLY}) {
    let cl = textureSampleLevel(tC, sC, vec2f(da / ${CLA} * .5 + .5, 1. - y / ${CLY}), 0.) * ss(${CLA}, ${CLA} * .9, abs(da));   // (soft at the strip's ends)
    c = c * (1. - cl.a) + mix(cl.rgb, hz * cl.a, .12 + .45 * ss(.035, 0., y));
  }
  return c;
}
// The wake of a blacktip cutting the surface (main.js, wakeRec): two trails, its first dorsal fin's and its tail's
// (and two more for dolphins breathing, below). g.wk[0].x, .y: how many points each has; the fin's from g.wk[1], the
// tail's from g.wk[13]: where it is now, then
// where it was every .2 s before (x, z, when, how much of it was out of the water). Each found from the nearest point
// of its path: how long ago it passed there (a) and how far off it p lies (d). Two arms of foam spread from it at
// about 20 degrees either side (at .7 m/s: .25 m a second), a churned scar down the middle, a splash round it, all
// gone in about 2 s, and small ripples running out from the arms. sc: its size (the tail's trail is smaller).
// Returns (foam, the ripples' slope x, z).
fn trail(p: vec2f, b: i32, n: i32, sc: f32, ak: f32) -> vec3f {   // (ak: how strong its arms are; 1.7: a whale's streak has next to none)
  if (n < 2 || distance(p, g.wk[b].xy) > 5. * max(sc, 1.)) { return vec3f(0.); }
  let t = g.cam.w;
  var bd = 1e9; var bh = 0.; var bk = b; var bq = vec2f(0.);
  for (var k = b; k < b + n - 1; k++) {
    let A = g.wk[k].xy; let e = g.wk[k + 1].xy - A;
    let h = clamp(dot(p - A, e) / max(dot(e, e), 1e-6), 0., 1.);
    let q = A + e * h; let d = distance(p, q);
    if (d < bd) { bd = d; bh = h; bk = k; bq = q; }
  }
  let a = t - mix(g.wk[bk].z, g.wk[bk + 1].z, bh);
  let s = mix(g.wk[bk].w, g.wk[bk + 1].w, bh);
  // (past the oldest point the arms would curl round it and close the V into a loop: there they stop instead, open,
  // and they have faded out by the time the trail runs out anyway)
  var cap = 1.;
  let last = b + n - 2;
  if (bk == last && bh > .999) {
    let e = g.wk[last + 1].xy - g.wk[last].xy; let el = length(e);
    if (el > 1e-4) { cap = ss(.12, 0., dot(p - g.wk[last + 1].xy, e / el)); }
  }
  let w = (.1 + .25 * a) * sc; let x = bd - w; let fade = exp(-a * 1.5) * ss(2.2, 1.2, a) * cap;
  let arm = ss((.07 + .05 * a) * sc, 0., abs(x)) * fade;
  let scar = ss(w * .75, 0., bd) * exp(-a * 2.75) * .55 * cap;
  let nz = textureSampleLevel(tD, sR, p * .8 + t * .02, 0.).a;
  var foam = max(arm * ak, scar * mix(1.6, 1., ak)) * s * (.45 + nz);
  // the splash where it cuts the water: a ring of white round it, churning
  let df = distance(p, g.wk[b].xy);
  foam += ss(.34 * sc, .1 * sc, df) * ss(.0, .06 * sc, df) * g.wk[b].w * (.75 + .25 * sin(t * 13. + df * 40. / sc)) * ak; // (1.7: none for a whale's streak)
  let dir = (p - bq) / max(bd, 1e-4);
  let rip = cos(x * 30. / sc - a * 7.) * ss(.6 * sc, 0., abs(x)) * fade * s;
  return vec3f(sat(foam), dir * rip * .35);
}
// (four trails: the blacktip's fin and tail, then two dolphins breathing, from g.wk[25] and g.wk[37]; and (1.7) a
// whale's back rolling out as it breathes, from g.wk[49], its count and size in g.wk[61])
fn wake(p: vec2f) -> vec3f {
  let f = trail(p, 1, i32(g.wk[0].x), 1., 1.); let tl = trail(p, 13, i32(g.wk[0].y), .5, 1.);
  let d1 = trail(p, 25, i32(g.wk[0].z), .8, 1.); let d2 = trail(p, 37, i32(g.wk[0].w), .8, 1.);
  let wh = trail(p, 49, i32(g.wk[61].x), g.wk[61].y, .1);
  let ws = whaleSide(p);
  let sp = splSurf(p); // (and the splashes' foam and impact waves, splash.js)
  return vec3f(max(max(max(f.x, tl.x), max(max(d1.x, d2.x), max(wh.x, ws))), sp.x), f.yz + tl.yz + d1.yz + d2.yz + wh.yz + sp.yz);
}
// (1.7) The white water along a whale's sides while its back is out (main.js, whaleSurf): g.wh[0] = (its middle x, z,
// heading x, z), [1] = (where the part out of the water begins and ends along it, m from its middle; how strong; -),
// [2], [3]: the body's half width where the water meets it, at 8 points evenly from that beginning to that end. A thin,
// ragged, broken band of white just outside that line (as the photographs from above and the side: a few tens of cm,
// in patches, not a glow), brightest at the front, where the head throws it, and where the body is widest, round at
// the ends; on still water, the body sliding through it
fn whW(k: u32) -> f32 { return g.wh[2u + k / 4u][k % 4u]; }
fn whaleSide(p: vec2f) -> f32 {
  let A = g.wh[0]; let B = g.wh[1];
  if (B.z <= 0.) { return 0.; }
  let q = p - A.xy; let u = dot(q, A.zw); let v = abs(dot(q, vec2f(-A.w, A.z)));
  let m0 = B.x; let m1 = B.y;
  if (u < m0 - 1.5 || u > m1 + 1.5 || v > 4.) { return 0.; }
  let fu = clamp((u - m0) / max(m1 - m0, .01), 0., 1.) * 7.; let k = u32(min(floor(fu), 6.)); let hw = mix(whW(k), whW(k + 1u), fu - f32(k));
  let ue = max(m0 - u, u - m1);
  let dd = select(v - hw, length(vec2f(ue, max(v - hw, 0.))), ue > 0.);
  // (the noise stretched along the body: streaks of white water running back along it)
  let ls = vec2f(u * .45, v * 2.2);
  let n1 = textureSampleLevel(tD, sR, ls * .9 + vec2f(g.cam.w * .2, 0.), 0.).a;
  let n2 = textureSampleLevel(tD, sR, ls * 2.6 + vec2f(g.cam.w * .35, .3), 0.).a;
  let bw = .12 + .32 * n1 * ss(m0, m1, u + .3 * (m1 - m0));
  let core = ss(.1, .0, dd) * ss(-.2, -.02, dd);                       // (dense right at the waterline)
  let band = max(ss(bw, 0., dd - (n2 - .5) * .14) * ss(-.25, -.02, dd) * ss(.3, .55, n1 * .7 + n2 * .5), core * ss(.2, .45, n2));
  let patches = 1.;
  let front = .55 + .45 * ss(m0 + .4 * (m1 - m0), m1, u) + .3 * ss(.6, 1.2, hw);
  return sat(band * patches * front * 1.3) * B.z;
}
// the sea seen from above: sky mirrored at grazing angles, the water's own colour below you (turquoise over the reef)
// The surface seen from above: the sky it reflects (and the sun's glint) in rgb, and in a how much of what is under it
// shows through (blended over it: rgb + under * a). Looking down, most of it; towards the horizon, a mirror.
fn seaTop(wp: vec3f, V: vec3f, d: f32, s: vec2f) -> vec4f {
  let n = normalize(vec3f(-s.x * .45, 1., -s.y * .45));
  var R = reflect(V, normalize(vec3f(-s.x * .07, 1., -s.y * .07))); R.y = abs(R.y);
  let fr = .02 + .98 * pow(1. - sat(dot(-V, n)), 5.);
  // (only 60% of what is under it comes through: the rest is the water's own colour, turquoise over the shallows,
  // deep blue over the deep)
  let TR = .6;
  let m = textureSampleLevel(tM, sC, wp.xz / 384. + .5, 0.);
  let sh = max(1. - m.b, .45 * exp((sandH(wp.xz) + 30.) / 45.));
  let body = mix(vec3f(.008, .075, .21), vec3f(.02, .40, .44) * (1. + .9 * m.a), sh) * 1.25;
  var c = sky(normalize(R)) * fr + body * (1. - fr) * (1. - TR) * ${UWL}; // (the water's light, as bright as under it)
  c += vec3f(1., .95, .85) * pow(max(dot(normalize(R), g.sun.xyz), 0.), 260.) * ${NIGHT ? 0 : 5}.; // (the sun's broad glint; by night the moon's glitter below instead)
  // (far off the waves are too small to see and the sea, seen so slantwise, is a mirror: the sky and its clouds
  // reflected right down to the horizon, a little hazed with distance)
  let hz = ss(100., 2200., d) * .9;
  let mir = sky(normalize(vec3f(V.x, max(-V.y, .0005), V.z))) * .92;
  c = mix(c, mix(mir, sky(normalize(vec3f(V.x, .0, V.z))), ss(1500., 12000., d) * .35), hz);
  // (by night, the moon's glitter on the water: every wave facet tilted to throw its light at you, a path of light from
  // under the moon to your feet, gold-silver, long and narrow with the moon low, as the sun's at sunset (the waves'
  // tilts as a calm sea has them, after Cox and Munk); close by broken into sparkles)
  if (${NIGHT && MOON === 1}) {   // (the full moon only: the starry night has no moon)
    let H = normalize(g.sun.xyz - V);
    let t2 = (H.x * H.x + H.z * H.z) / max(H.y * H.y, 1e-4); let sg = .007;
    // (that only where each pixel holds many waves, far out; near you the glitter is the waves themselves: each small
    // ripple tilted just so flashes the moon at you)
    let far = ss(60., 300., d);
    c += vec3f(1., .9, .74) * min(select(.0015, .006, ${MOON === 1}) * exp(-t2 / sg) / (sg * 4. * max(-V.y, .02)), 2.) / ${NIGHTX} * far;
    let rp = vec2f(textureSampleLevel(tW, sR, wp.xz / 1.1 + vec2f(g.cam.w * .045, 0.), 0.).b, textureSampleLevel(tW, sR, wp.zx / .8 + vec2f(.3, g.cam.w * .037), 0.).b) - .5;
    let ns = normalize(n + vec3f(rp.x, 0., rp.y) * .35);
    c += vec3f(1., .9, .74) * pow(max(dot(reflect(V, ns), g.sun.xyz), 0.), 700.) * select(6., 24., ${MOON === 1}) / ${NIGHTX} * (1. - far);
  }
  return vec4f(c, (1. - fr) * (1. - hz) * TR);
}
@fragment fn fs(i: VO) -> @location(0) vec4f {
  let v = i.wp - g.cam.xyz; let d = length(v); let V = v / d;
  let fl = ss(260., 60., d);
  let s0 = textureSample(tW, sR, i.wp.xz / 13.).ba + textureSample(tW, sR, i.wp.zx / 4.7 + .2).ba * .7 + textureSample(tW, sR, i.wp.xz / 37. + .6).ba * .8;
  let wk = wake(i.wp.xz);
  if (g.cam.y > 0.) {
    let st = seaTop(i.wp, V, d, s0 * ss(500., 20., d) + wk.yz);
    // (the foam: white in the sun, hiding what is under it)
    let fc = vec3f(1.2, 1.25, 1.3) * (.6 + .4 * g.sun.y) * (1. + .9 * splFB); // (splash foam whiter)
    return vec4f(fin(mix(st.rgb, fc, wk.x * .9) + bioG() * .32 * pow(wk.x, 1.2) * 2. + bioG() * 1.6 * splGlow * st.a / .6).rgb, st.a * (1. - wk.x * .9)); // (1.7: splGlow, a burst of glowing plankton under it)
  }
  // (close by, the small ripples: two finer, faster layers, turned so they do not line up with the big ones, over the
  // last 18 m; there the big waves' tilt is halved, so a metre under the surface the window's edge breaks into small
  // flickering pieces, not blobs as big as the screen)
  let nr = ss(18., 2., d);
  let fq = mat2x2f(.8, .6, -.6, .8) * i.wp.xz;
  let s1 = (textureSample(tW, sR, fq / 1.3 + vec2f(.31, g.cam.w * .021)).ba + textureSample(tW, sR, fq.yx / .45 + vec2f(.77 - g.cam.w * .035, .13)).ba * .6) * nr;
  let s = s0 * fl * (1. - .5 * nr) + s1 * .9 + wk.yz;
  let n = normalize(vec3f(-s.x * .8, -1., -s.y * .8));
  let ci = sat(dot(V, -n));
  let k = 1. - 1.769 * (1. - ci * ci);
  let win = ss(0., .15, k); // (a fairly crisp edge)
  // Snell's window: the whole sky above the water, squeezed into the circle overhead, seen along each ray as the
  // surface bends it (so the waves break the clouds and the sun up and set them wobbling); outside it, the mirror
  let rr = refract(V, n, 1.33);
  let ru = select(vec3f(0., 1., 0.), normalize(rr), k > 0.);
  let fr = pow(1. - sqrt(max(k, 0.)), 5.);
  // (at the brightness it has above the water: under water the picture is shown at UWL of that, so this undoes it)
  let sky = sky(ru) * clamp(1. + 1.5 * (s.x * .6 - s.y * .8), .5, 2.) * (1. - fr) / ${UWL};
  let z = zone(i.wp);
  let R = reflect(V, n);
  // outside the window, the mirror: it throws back the bright light of the water just under it, silvery, brighter
  // and darker with the waves (not a picture of the floor: only its colour)
  let wv = sat(.6 + 1.4 * (s.x * .6 - s.y * .8));
  let refl = mix(fogIn(i.wp, R, 300., z, g.sun.xyz) * 1.15, vec3f(.6, .7, .76) * (.45 + .75 * wv), .65);
  var c = mix(refl, sky, win);
  // (the wake's foam from below: the light coming through the bubbles, bright and white)
  c = mix(c, vec3f(1.5, 1.65, 1.75) * (1. + 1.8 * splFB), wk.x * .7); // (splash foam, aerated water lit from above, brighter)
  c += bioG() * .32 * pow(wk.x, 1.2) * 2.5; // (1.8: while the dolphins glow, the plankton in the foam alight)
  var o = fin(fog(c, i.wp, z)).rgb;
  if (g.mis.w == 2.) {
    // Ultra: the mirror's own picture (the scene from the camera's reflection), where this pixel is, moved by the waves:
    // the turn the ripples give the reflected ray, against the flat surface's, seen on the screen
    let R0 = vec3f(V.x, -V.y, V.z); let dR = normalize(R) - R0; let dd = vec3f(dR.x, -dR.y, dR.z);
    let fw = max(dot(R0 * vec3f(1., -1., 1.), g.fwd.xyz), .2);
    // (less where the surface is seen nearly edge-on, near the horizon: there the shift is the largest)
    var uv = i.cp.xy * g.res.zw + clamp(vec2f(dot(dd, g.right.xyz) / g.right.w, -dot(dd, g.up.xyz) / g.up.w) * .5 / fw, vec2f(-.08), vec2f(.08)) * ss(.0, .35, V.y) * mix(1., .5, ss(3., 10., d)); // (and half as much past a few metres)
    uv = clamp(uv, vec2f(.001), vec2f(.999));
    // (lifted a little towards the old silvery tone: the light scattered in the water just under the surface)
    // (softened a little: the finest ripples and the water just under the surface blur it)
    let tx = 1.2 / vec2f(textureDimensions(tPv));
    let mp = (textureSampleLevel(tPv, sC, uv, 0.).rgb * 2. + textureSampleLevel(tPv, sC, uv + tx, 0.).rgb + textureSampleLevel(tPv, sC, uv - tx, 0.).rgb
      + textureSampleLevel(tPv, sC, uv + vec2f(tx.x, -tx.y), 0.).rgb + textureSampleLevel(tPv, sC, uv + vec2f(-tx.x, tx.y), 0.).rgb) / 6.;
    let pv = mix(mp, o, .22);
    o = mix(o, mix(pv, vec3f(1.5, 1.65, 1.75) * (1. + 1.8 * splFB), wk.x * .7) + bioG() * .32 * pow(wk.x, 1.2) * 2.5, (1. - win) * .95);
  }
  return vec4f(o, 0.); // (from below: nothing shows through)
}
// behind everything: where no terrain is drawn (it stops at ~240 m) the water looks as it does at that distance
@vertex fn vsB(@builtin(vertex_index) i: u32) -> VO {
  var o: VO;
  let p = vec2f(f32(i & 1u), f32(i >> 1u)) * 2. - 1.;
  o.wp = g.cam.xyz + g.fwd.xyz + g.right.xyz * (p.x * g.right.w) + g.up.xyz * (p.y * g.up.w);
  o.cp = vec4f(p, 1e-7, 1.);
  return o;
}
@fragment fn fsB(i: VO) -> @location(0) vec4f {
  let rd = normalize(i.wp - g.cam.xyz);
  // (from above, looking down where nothing is drawn: the open sea, the water's own light to 240 m under the surface)
  // (and past the surface's own quad, 900 m round you, high up in the air: the surface over it as the quad would draw
  // it, so there is no seam on the way to the horizon; within the quad only the water, the quad draws the surface over
  // it - drawing it here too would show the sky's reflection twice)
  if (g.cam.y > 0. && g.mis.w != 1.) {
    if (rd.y > 0.) { return fin(sky(rd)); }
    let dd = g.cam.y / max(-rd.y, 1e-4); let ps = g.cam.xyz + rd * dd;
    let deep = fog(vec3f(0.), ps + rd * 240., zone(ps));
    let q = abs(ps.xz - g.cam.xz);
    if (max(q.x, q.y) < 900.) { return fin(deep); }
    let st = seaTop(ps, rd, dd, vec2f(0.));
    return fin(st.rgb + deep * st.a);
  }
  // (in the mirror, the part of the picture below the horizon is never shown, but the waves can reach into it: the
  // water's colour at the horizon there, not black)
  let rm = select(rd, normalize(vec3f(rd.x, -.003, rd.z)), g.mis.w == 1. && rd.y > -.003);
  let p = g.cam.xyz + rm * 240.;
  return fin(fog(vec3f(0.), p, zone(p)));
}
`;

// ---------------------------------------------------------------- sprites: bubbles (alpha) and drifting particles (additive)
const W_SPR = S_B + /*wgsl*/`
struct VO { @builtin(position) cp: vec4f, @location(0) uv: vec2f, @location(1) @interpolate(flat) pr: vec4f, @location(2) wp: vec3f, @location(3) @interpolate(flat) gl: f32 };
fn quad(i: u32) -> vec2f { return vec2f(f32(i & 1u), f32(i >> 1u)) * 2. - 1.; }
@vertex fn vsBub(@builtin(vertex_index) vi: u32, @location(0) a: vec4f, @location(1) b: vec4f) -> VO {
  var o: VO; let q = quad(vi); let t = g.cam.w;
  let life = fract(t * b.y / b.z + b.x);
  let h = life * b.z;
  var p = a.xyz + vec3f(0., h, 0.);
  let wob = b.w * (.3 + h * .035);
  p.x += sin(t * 1.7 + b.x * 50. + h * .6) * wob + sin(h * .13 + b.x * 9.) * b.w * 2.;
  p.z += cos(t * 1.3 + b.x * 33. + h * .5) * wob + cos(h * .11 + b.x * 7.) * b.w * 2.;
  let sz = a.w * (.55 + .7 * life) * ss(0., .03, life) * ss(0., -1.2, p.y);
  let w = p + (g.right.xyz * q.x + g.up.xyz * q.y) * sz;
  o.cp = g.vp * vec4f(w, 1.); o.uv = q; o.wp = p;
  o.pr = vec4f(b.x, sz, shadow1(p), 0.);
  return o;
}
// your own exhaled bubbles (scuba): placed each frame by main.js (a: where, its radius; b.x its seed), shown close up
@vertex fn vsDiv(@builtin(vertex_index) vi: u32, @location(0) a: vec4f, @location(1) b: vec4f) -> VO {
  var o: VO; let q = quad(vi); let p = a.xyz;
  o.cp = g.vp * vec4f(p + (g.right.xyz * q.x + g.up.xyz * q.y) * a.w, 1.); o.uv = q; o.wp = p;
  o.pr = vec4f(b.x, a.w, shadow1(p), 1.);
  return o;
}
// your own bubbles: clear, the water seen through them; a bright silver rim (the light from above caught at the edge,
// brighter on top), a sharp white glint, the light focused low inside; those only a few pixels across, a white dot
@fragment fn fsDiv(i: VO) -> @location(0) vec4f {
  let r = length(i.uv); let aa = fwidth(r) * 1.5;
  let disc = 1. - ss(1. - aa, 1., r);
  if (disc <= 0.) { discard; }
  let small = ss(.2, .55, aa);
  let z = zone(i.wp);
  let E = sunE(i.wp.y, z) * (.25 + .75 * i.pr.z);
  let L = dot(fogIn(i.wp, vec3f(0., 1., 0.), 80., z, g.sun.xyz), vec3f(.333)) * 2.6 + dot(E, vec3f(.333)) * .5;
  let W = vec3f(.93, .98, 1.) * L;
  let rim = ss(.6, .94, r);
  let top = ss(-.7, .7, i.uv.y);
  let sp = ss(.24, .0, length(i.uv - vec2f(-.3, .45)));
  let foc = ss(.45, .0, length(i.uv - vec2f(.08, -.55)));
  var c = W * (rim * (.3 + 1.1 * top) + foc * .35) + (W * 3. + E * 2.) * sp * sp + torch(i.wp) * (rim + sp);
  var al = disc * sat(.03 + rim * .5 + sp * .7);
  c = mix(c * disc, W * 1.5 * disc, small); al = mix(al, disc * .8, small);
  let v = i.wp - g.cam.xyz; let d = length(v);
  let T = exp(-SIG.g * d) * ss(.08, .2, d);
  return vec4f(min(max(c * T + fogIn(g.cam.xyz, v / d, d, z, g.sun.xyz) * (1. - T) * al, vec3f(0.)), vec3f(20.)), al * mix(.35, 1., T));
}
@fragment fn fsBub(i: VO) -> @location(0) vec4f {
  let t = g.cam.w;
  let an = atan2(i.uv.y, i.uv.x + 1e-4);
  let big = ss(.04, .22, i.pr.y);
  let r = length(i.uv) / (.9 + big * .05 * sin(an * 3. + t * 5. + i.pr.x * 40.) + big * .02 * sin(an * 5. - t * 7.));
  let aa = fwidth(r) * 1.5;
  let disc = 1. - ss(1. - aa, 1., r);
  let rim = ss(.55, .98, r);
  let hl = ss(.34, .0, length(i.uv - vec2f(-.36, .42))) + .5 * ss(.2, .0, length(i.uv - vec2f(.4, -.42)));
  let z = zone(i.wp);
  let E = sunE(i.wp.y, z) * (.25 + .75 * i.pr.z);
  let hi = fogIn(i.wp, vec3f(0., 1., 0.), 80., z, g.sun.xyz) * 1.5;
  let lo = fogIn(i.wp, vec3f(0., -1., 0.), 80., z, g.sun.xyz);
  var c = mix(lo, hi, ss(-.5, .8, i.uv.y + rim * .4)) * (.5 + 1.2 * rim) + E * hl * 1.6 + torch(i.wp) * (hl * 1.2 + rim * .3);
  var al = disc * sat(.03 + rim * rim * rim * .9 + hl);
  let v = i.wp - g.cam.xyz; let d = length(v);
  let T = exp(-SIG.g * d) * select(ss(1.2, 3., d), ss(.08, .2, d), i.pr.w > .5); // (your own bubbles: from 10 cm)
  c = c * T + fogIn(g.cam.xyz, v / d, d, z, g.sun.xyz) * (1. - T);
  al *= mix(.35, 1., T);
  return vec4f(min(max(c * al, vec3f(0.)), vec3f(20.)), al);
}
@vertex fn vsSnow(@builtin(vertex_index) vi: u32, @location(0) a: vec4f) -> VO {
  var o: VO; let q = quad(vi); let t = g.cam.w;
  let B = 44.;
  var p = a.xyz * B + vec3f(t * .22, t * .05, t * .13) + .5 * vec3f(sin(t * .3 + a.x * 60.), sin(t * .23 + a.y * 50.), cos(t * .27 + a.z * 70.));
  p = g.cam.xyz + (fract((p - g.cam.xyz) / B + .5) - .5) * B;
  let d = length(p - g.cam.xyz);
  let sz = (.012 + .045 * a.w * a.w * a.w) * mix(.3, 1., fract(a.x * 37.1 + a.z * 11.3));
  let w = p + (g.right.xyz * q.x + g.up.xyz * q.y) * max(sz, d * .0011);
  o.cp = g.vp * vec4f(w, 1.); o.uv = q; o.wp = p;
  let fade = ss(B * .5, B * .32, d) * ss(.6, 2.5, d) * min(1., sz / (d * .0011)) * ss(-.3, -1.5, p.y);
  let tw = .6 + .4 * sin(t * (1. + a.w * 2.) + a.x * 100.);
  // (1 in 20, out in the open ocean, is a brown speck instead of a white one: carried in pr.z, as 2 + its size)
  let br = step(.95, fract(a.x * 53.7 + a.y * 17.3 + a.z * 7.1)) * step(.5, zone(p));
  o.pr = vec4f(fade * tw, shadow1(p), a.w + 2. * br, d);
  // (1.7) by night, about one speck in six is a plankton that flashes now and then on its own: once every 8-14 s,
  // for half a second, rising fast and fading
  if (${NIGHT}) { let x = fract(t / (8. + 6. * fract(a.z * 31.7)) + a.y * 13.7); o.gl = step(.83, fract(a.y * 71.3 + a.x * 5.1)) * ss(0., .02, x) * ss(.07, .015, x) * fade; }
  return o;
}
@fragment fn fsSnow(i: VO) -> @location(0) vec4f {
  let r = length(i.uv);
  let m = ss(1., .2, r);
  let z = zone(i.wp);
  // in the torch's beam the drifting specks light up
  let br = step(1.5, i.pr.z); let sz = i.pr.z - 2. * br;
  let tint = mix(mix(vec3f(1.), vec3f(.7, 1., .9), sz), vec3f(.62, .42, .24), br);
  let c = (sunE(i.wp.y, z) * i.pr.y * .8 + amb(i.wp, vec3f(0., 1., 0.), 1., z) * .3 + torch(i.wp) * .6) * tint;
  var cc = c * m * m * i.pr.x * exp(-SIG.g * i.pr.w);
  if (${NIGHT}) { cc += PLK_GLOW * 9. * (exp(-r * r * 4.) + .2 * exp(-r * r)) * i.gl * exp(-SIG.g * i.pr.w * .5); } // (1.7: a plankton flashing)
  return vec4f(min(max(cc, vec3f(0.)), vec3f(${NIGHT ? (4 / NIGHTX).toFixed(2) : '8.'})), 0.);
}
${!LV ? `
// (1.7) The glowing trail: the water lit up round a dolphin or a whale and behind it, as in the photographs of dolphins
// in a bloom: a real volume of glowing water, not a surface, so it reads from any side (looking down its length from
// behind, through more of it, brighter). Its density: a tube along the path it has just swum (g.pk, for each of PKE: [0]
// = (its body's half girth, how much (0-1), how many points, -), then where it is now and where it was every .25 s
// before: x, y, z, when), soft across (a Gaussian, as wide as its body where it is, wider the older) and fading along
// it over 2.5 s, thinner as it spreads. Made of 24 soft 3D blobs close along the path (closer than their width, so they
// run together): the light a line of sight gathers through each is exact (for a Gaussian, its density times the
// spacing times exp(-d^2/s^2), d the line's distance from its middle), so each pixel sums 24 of those. Drawn on one
// square per animal, turned to you, round the sphere that holds its trail, at its near side (so nearer things hide it,
// not farther ones); you inside it: over the whole view
const PK_N = 24u;
fn pkPt(b: u32, n: u32, u: f32) -> vec4f { let x = clamp(u, 0., f32(n - 1u)); let i = min(u32(x), n - 2u); return mix(g.pk[b + 1u + i], g.pk[b + 2u + i], x - f32(i)); }
fn pkSig(E: vec4f, a: f32) -> f32 { return E.x * (.8 + 1.8 * min(a, 2.5)); }
@vertex fn vsFog(@builtin(vertex_index) vi: u32, @builtin(instance_index) e: u32) -> VO {
  var o: VO; o.cp = vec4f(0., 0., 2., 1.);
  let b = e * ${PKH + 1}u; let E = g.pk[b]; let n = u32(E.z);
  if (n < 2u || E.y <= 0.) { return o; }
  var lo = g.pk[b + 1u].xyz; var hi = lo; var len = 0.;
  for (var j = 1u; j < n; j++) { let p = g.pk[b + 1u + j].xyz; lo = min(lo, p); hi = max(hi, p); len += distance(p, g.pk[b + j].xyz); }
  let c = (lo + hi) * .5; let R = length(hi - lo) * .5 + pkSig(E, 2.5) * 2.2;
  let q = quad(vi); let V = c - g.cam.xyz; let dc = length(V);
  var X: vec3f;
  if (dc < R * 1.05) { X = g.cam.xyz + g.fwd.xyz * .3 + (g.right.xyz * q.x + g.up.xyz * q.y) * 3.; }   // (you in it)
  else { let k = (dc - R) / dc; X = g.cam.xyz + V * k + (g.right.xyz * q.x + g.up.xyz * q.y) * R * k * dc / sqrt(dc * dc - R * R) * 1.05; }
  o.cp = g.vp * vec4f(X, 1.); o.uv = q; o.wp = X;
  o.pr = vec4f(E.y, len / f32(PK_N - 1u), f32(e), 0.);
  return o;
}
@fragment fn fsFog(i: VO) -> @location(0) vec4f {
  let e = u32(i.pr.z + .5); let b = e * ${PKH + 1}u; let E = g.pk[b]; let n = u32(E.z);
  let dir = normalize(i.wp - g.cam.xyz); let dl = max(i.pr.y, .02);
  var sum = 0.;
  for (var s = 0u; s < PK_N; s++) {
    let P = pkPt(b, n, f32(s) / f32(PK_N - 1u) * f32(n - 1u));
    let a = max(g.cam.w - P.w, 0.); let sg = pkSig(E, a);
    let f = ss(0., .12, a) * exp(-a / 1.1) * ss(2.5, 1.8, a);
    let cp = P.xyz - g.cam.xyz; let tp = dot(cp, dir);
    let d2 = dot(cp, cp) - tp * tp * step(0., tp);
    sum += f / sg * dl * exp(-d2 / (sg * sg)) * ss(-2. * sg, 0., tp) * exp(-SIG.g * max(tp, 0.) * .5);
  }
  // (thick, as down its length from behind, it saturates, as a fog does: so the animal still shows through)
  let ss2 = sum * .8 * i.pr.x;
  return vec4f(bioG() * ss2 / (1. + 1.4 * ss2), 0.);
}
` : ''}`;

// ---------------------------------------------------------------- volumetric light shafts (half res)
const W_RAYS = S_G + W_FS + /*wgsl*/`
@group(0) @binding(0) var<uniform> g: G;
@group(0) @binding(1) var sR: sampler;
@group(0) @binding(2) var sS: sampler_comparison;
@group(0) @binding(3) var tSh: texture_depth_2d;
@group(0) @binding(4) var tW: texture_2d<f32>;
@group(0) @binding(5) var tDp: texture_depth${AA > 1 ? '_multisampled' : ''}_2d;
@group(0) @binding(6) var tV: texture_3d<f32>;
@group(0) @binding(7) var sC: sampler;
@fragment fn fs(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let dp = textureLoad(tDp, vec2i(fc.xy) * 2, 0);
  let uv = fc.xy * 2. * g.res.zw;
  let nd = vec2f(uv.x * 2. - 1., 1. - uv.y * 2.);
  let rv = g.fwd.xyz + g.right.xyz * (nd.x * g.right.w) + g.up.xyz * (nd.y * g.up.w);
  let rl = length(rv); let rd = rv / rl;
  // capped: the open water behind everything is ~1e5 m away by the depth buffer, past what a half float holds, and
  // an infinite distance here made the blur and the upsample divide infinity by infinity (a black band at the horizon)
  let zl = min(g.fwd.w / max(dp, 1e-6), 3e4);
  if (g.cam.y > 0.) { return vec4f(0., 0., 0., zl); }
  // the shafts fade out between 70 and 150 m along the ray: stopping them dead at a distance drew a line across the
  // open water where the surface comes into that range
  var tm = min(zl * rl, 150.);
  if (rd.y > 1e-4) { tm = min(tm, -g.cam.y / rd.y); }
  let ro = g.cam.xyz; let sx = g.sun.xyz; let k = kd(g.sun.w); let sgz = sg(g.sun.w);
  // (below 150 m the sunlight is all but gone: only the part of the ray above that is marched, and none at all when the
  // ray stays below it)
  var t0 = 0.;
  if (g.cam.y < -150.) { t0 = select(tm, (-150. - g.cam.y) / rd.y, rd.y > 1e-4); }
  let dt = max(tm - t0, 0.) / ${RAYN}.;
  let j = ign(fc.xy);
  var acc = vec3f(0.);
  if (dt > 0.) { for (var n = 0; n < ${RAYN}; n++) {
    let t = t0 + (f32(n) + j) * dt;
    let p = ro + rd * t;
    let s = g.sm * vec4f(p, 1.);
    let vis = textureSampleCompareLevel(tSh, sS, vec2f(s.x * .5 + .5, .5 - s.y * .5), min(s.z, .9999) - .0006);
    let q = p.xz - sx.xz * (p.y / sx.y);
    let pat = ss(.3, .7, textureSampleLevel(tW, sR, q / 27., 2.5).r) * ss(.15, .6, textureSampleLevel(tW, sR, q.yx / 11. + .3, 2.).r);
    let o = textureSampleLevel(tV, sC, (p - vec3f(-192., -56., -192.)) / vec3f(384., 60., 384.), 0.).r;
    let mist = sat(1. - (o - .5) * 3.4);
    acc += exp(-sgz * t + k * (p.y / sx.y)) * deep(p.y) * (vis * (.012 + pat * 6.) * (1. + 1.2 * mist * mist)) * (1. - ss(70., 150., t));
  } }
  let mu = max(dot(rd, sx), 0.);
  let ph = .2 + 2.0 * mu * mu * mu;
  let wc = mix(WCOL + vec3f(.04, .06, .06), PCOL + vec3f(.05, .10, .04), g.sun.w);   // (the light shafts: a touch less green in the lagoon)
  var c = acc * dt * sgz * wc * SUNC * ph * g.mis.y;
  // the torch's beam: its light scattered back by the water along the first 40 m of the ray
  if (g.tp.w > 0.) {
    let tb = min(zl * rl, 40.); let db = tb / ${BEAMN}.;
    var bm = vec3f(0.);
    for (var n = 0; n < ${BEAMN}; n++) {
      let t = (f32(n) + j) * db;
      bm += torch(ro + rd * t) * exp(-SIG * t);
    }
    c += bm * db * .0015;
  }
  return vec4f(min(c, vec3f(20.)), zl);
}
`;
// depth-aware 3x3 blur of the half-res shafts (hides the sampling dither)
const W_RBLUR = W_FS + /*wgsl*/`
@group(0) @binding(0) var tR: texture_2d<f32>;
@fragment fn fs(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let p = vec2i(fc.xy); let mx = vec2i(textureDimensions(tR)) - 1;
  let c = textureLoad(tR, p, 0);
  var acc = vec3f(0.); var ws = 0.;
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
    let r = textureLoad(tR, clamp(p + vec2i(x, y) , vec2i(0), mx), 0);
    let w = 1. / (.03 + abs(r.a - c.a) / c.a);
    acc += r.rgb * w; ws += w;
  } }
  return vec4f(acc / ws, c.a);
}
`;

// ---------------------------------------------------------------- final composite
const W_POST = S_G + W_FS + /*wgsl*/`
@group(0) @binding(0) var<uniform> g: G;
@group(0) @binding(1) var sC: sampler;
@group(0) @binding(2) var tS: texture_2d<f32>;
@group(0) @binding(3) var tR: texture_2d<f32>;
@group(0) @binding(4) var tB: texture_2d<f32>;
@group(0) @binding(5) var tDp: texture_depth${AA > 1 ? '_multisampled' : ''}_2d;
fn tmap(x: vec3f) -> vec3f { return sat3((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14)); }
fn sat3(x: vec3f) -> vec3f { return clamp(x, vec3f(0.), vec3f(1.)); }
@fragment fn fs(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let px = vec2i(fc.xy);
  let uv = fc.xy * g.res.zw;
  let zf = min(g.fwd.w / max(textureLoad(tDp, px, 0), 1e-6), 3e4);
  // depth-aware upsample of the half-res shafts
  let h = fc.xy * .5 - .5; let b = floor(h); let f = h - b; let bi = vec2i(b);
  let mx = vec2i(textureDimensions(tR)) - 1;
  var acc = vec3f(0.); var ws = 0.;
  for (var k = 0; k < 4; k++) {
    let o = vec2i(k & 1, k >> 1);
    let r = textureLoad(tR, clamp(bi + o, vec2i(0), mx), 0);
    let bw = mix(1. - f.x, f.x, f32(o.x)) * mix(1. - f.y, f.y, f32(o.y));
    let w = (bw + .02) / (.02 + abs(r.a - zf) / zf);
    acc += r.rgb * w; ws += w;
  }
  var c = textureLoad(tS, px, 0).rgb + acc / ws;
  let bl = textureSampleLevel(tB, sC, uv, 0.).rgb;
  c = mix(c, bl, .06) + bl * .03;
  c *= g.mis.x;
  // breaking the surface: a wash of bright water over the lens
  c = mix(c, vec3f(.55, .85, .9) * ${NIGHT ? NIGHTX * 1.5 : 1} + c * .5, ss(.16, .0, abs(g.cam.y + .04)) * .8);
  let q = uv - .5;
  c *= 1. - dot(q, q) * .55;
  c = tmap(c);
  let l0 = dot(c, vec3f(.2126, .7152, .0722));
  let l = mix(l0, l0 * l0 * (3. - 2. * l0), .55);
  c *= l / max(l0, 1e-4);
  c = mix(c, vec3f(l), ss(.55, 1., l) * .1);
  c = mix(vec3f(l), c, .93) + vec3f(.008, .002, 0.);
  // (by night: what is dim loses its colour and goes blue-grey, as the eye sees in the dark; what the torch lights
  // keeps its colours)
  if (${NIGHT}) { c = mix(vec3f(l) * vec3f(.80, .93, 1.12), c, mix(${MOON ? 0.78 : 0.62}, 1., ss(.16, .5, l))); } // (the night sky keeps its blue)
  c = pow(max(c, vec3f(0.)), vec3f(1. / 2.2));
  let n = ign(fc.xy) + ign(fc.xy + 37.) - 1.;
  return vec4f(c + n / 255., 1.);
}
`;
