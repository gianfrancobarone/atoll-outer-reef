// ---------------------------------------------------------------- the pinnacle: a rock out at sea, found by exploring
// A blade of bare rock rising sheer out of the open sea a few kilometres off the atoll, in the spirit of Ball's Pyramid
// (off Lord Howe Island): no coral on it, the same rock the reef is built on, above the water as below. Its shape is
// cut as the sea and the weather cut such stacks: a main spire off its middle and lesser teeth along a jagged crest;
// beds of harder rock standing out as ledges over softer ones worn back into benches and overhangs; vertical cracks
// worn into gullies and chimneys, notching the crest; blocks fallen from it heaped round its foot; caves the waves
// have cut at the waterline. From the atoll the haze hides it; swimming out it comes out of the haze as a pale
// silhouette at about PIN.vis and darkens and sharpens as you close in. Under the water it goes on down, widening,
// to a shelf of sand and rock about PIN.shelf m deep (a seamount), whose edges fall away into the deep. The same rock
// on every visit. Key 7 takes you to it.
// All of it is here and behind PIN.on: set it false to take the whole thing out (the rock, its seamount, its foam).
const PIN = {
  on: true,
  dist: 3600,     // how far from the atoll's middle (m)
  az: -1.2013,    // which way from the atoll (radians round from +x towards +z): straight out through the great arch
                  // on the lip of the wall (ARCHES[0] in world.js, whose opening faces exactly this way): the arch is the gateway
  rot: 0.6,       // which way its ridge runs (radians)
  H: 80,          // how high it rises out of the water (m)
  vis: 2500,      // the haze over the sea: how far you see through it (m; things fade to about 2% by then)
  shelf: 1000,    // how deep the seabed round its foot is (m): its walls go down that far
  shelfR: 700,    // how far that seabed reaches from it before its edges fall away into the deep (m)
};
PIN.x = Math.cos(PIN.az) * PIN.dist; PIN.z = Math.sin(PIN.az) * PIN.dist;
PIN.c = Math.cos(PIN.rot); PIN.s = Math.sin(PIN.rot);
const SURFG = 220; // (near it, the sea is a grid of SURFG x SURFG cells the waves lift: shaders.js, vsG)
const PIN_SA = 4.4, PIN_SB = 3.3; // (the steepness of its two walls: 4.4 and 3.3 up for 1 across, 77 and 73 degrees)

// into its own frame: u along the ridge, v across it
const pinUV = (x, z) => { const dx = x - PIN.x, dz = z - PIN.z; return [dx * PIN.c + dz * PIN.s, -dx * PIN.s + dz * PIN.c]; };
// the grids the rock is sampled on (m, in its own frame: u along the ridge, y up, v across): above 44 m down, 0.9 m
// apart; then to 300 m, 2.4 m apart (dark down there: only the torch shows it); then to its foot, 6 m apart. Each
// overlaps the next by a few metres
const pinGrid = (vs, u0, u1, v0, v1, y0, y1) => ({ VS: vs, U0: u0, V0: v0, Y0: y0, NU: Math.ceil((u1 - u0) / vs) + 1, NV: Math.ceil((v1 - v0) / vs) + 1, NY: Math.ceil((y1 - y0) / vs) + 1 });
const PIN_G = [pinGrid(0.9, -100, 100, -62, 62, -44, PIN.H + 16), pinGrid(2.4, -250, 250, -150, 150, -306, -38),
  pinGrid(6, -620, 620, -370, 370, -PIN.shelf - 14, -290)];
// how far inside the rock (m; > 0 inside), computed on the GPU at load (main.js; W_NOISE is in shaders.js, so built
// when asked for)
const pinDensWGSL = () => W_NOISE + /*wgsl*/`
struct U { n: vec4u, o: vec4f }; // (the grid's size; where it starts (u, y, v) and its spacing)
@group(0) @binding(0) var<uniform> un: U;
@group(0) @binding(1) var<storage, read_write> D: array<f32>;
const H = ${PIN.H.toFixed(1)};
fn pk(u: f32, c: f32, w: f32, h: f32, e: f32) -> f32 { return h * pow(max(1. - abs(u - c) / w, 0.), e); }
// the crest along the ridge, without its jags (pinCrest in the shared header, for the foam, is the same, roughly): a
// long ridge, the main spire on it off the middle, a lesser tooth on its shoulder, two lower ones at the far end and one
// on the other side
fn crest0(u: f32) -> f32 {
  let ridge = 24. * (1. - pow(u / 56., 2.)) - 10.;
  let pkM = max(pk(u, 6., 36., 1., 1.25), pk(u, -24., 14., .55, 1.1));
  return max(ridge, max(pkM, max(pk(u, -43., 10., .34, 1.1), pk(u, 28., 12., .46, 1.1))) * H - 6.) - 2.2 * max(abs(u - 4.) - 50., 0.); // (its ends falling away under the water)
}
// ridged noise: 1 along thin lines, low between
fn rdg(p: vec3f, n: i32) -> f32 { return 1. - abs(2. * fbm(p, n) - 1.); }
fn pinF(u: f32, y: f32, v: f32) -> f32 {
  // (the two walls' steepness blended across the ridge's line: nothing may change abruptly there, or the rock splits
  // into thin slivers along it)
  let S = mix(${PIN_SB.toFixed(2)}, ${PIN_SA.toFixed(2)}, ss(-4., 4., v));
  // the crest, jagged: notches and teeth along it, big and small
  let jag = H * .075 * (rdg(vec3f(u * .055, 3.1, 7.7), 3) - .55) + 1.6 * (fbm(vec3f(u * .3, 1.7, 2.9), 2) - .5);
  let top = crest0(u) + jag - S * max(abs(v) - 1.5, 0.);
  // (under the water it widens downwards: a seamount)
  let f0 = (top - y) / sqrt(1. + S * S) + .08 * max(-y, 0.);
  if (f0 < -12. || f0 > 10.) { return f0; }
  let near = clamp(1. + f0 / 4., 0., 1.); // (the carving only near the surface: no hollows deep inside)
  var f = f0;
  // beds of uneven thickness, dipping a little along the ridge and warped; about half of them soft, worn back a little
  // under the harder ones (faint benches and overhangs)
  let L = (y + u * .08) / 4.3 + 1.4 * fbm(vec3f(u * .02, 3., v * .02), 3); let bed = floor(L); let fr = fract(L);
  let soft = ss(.45, .7, h31(vec3f(bed, 3.7, 1.)));
  f -= soft * ss(.15, .45, fr) * ss(1., .8, fr) * .9 * (.4 + 1.2 * fbm(vec3f(u * .05, y * .04, v * .05), 2)) * near;
  // gullies and chimneys down the walls where the rock has cracked: irregular, mostly up and down
  let gl = rdg(vec3f(u * .085, y * .011, v * .03), 3);
  f -= 3.2 * ss(.8, .97, gl) * (.4 + .9 * fbm(vec3f(u * .1, y * .05, v * .1), 2)) * near;
  // buttresses and hollows, and the rock's roughness
  let n = (fbm(vec3f(u * .07, y * .025, v * .07), 3) - .5) * 7. + (fbm(vec3f(u * .22, y * .22, v * .22), 2) - .5) * 2.2 + (fbm(vec3f(u * .6, y * .6, v * .6), 2) - .5) * .9;
  f += select(n, n * near, n > 0.);
  // the sea's notch at the waterline, and caves cut into it
  f -= 1.4 * exp(-pow((y - .3) / 1.2, 2.));
  var CV = array<vec3f, 3>(vec3f(-8., 1., 4.5), vec3f(19., -1., 3.8), vec3f(-33., -1., 3.2));
  for (var k = 0; k < 3; k++) {
    let c = CV[k]; let vw = c.y * ((crest0(c.x) - 1.) / select(${PIN_SB.toFixed(2)}, ${PIN_SA.toFixed(2)}, c.y > 0.) + 1.5);
    let e = length(vec3f((u - c.x) / c.z, (y - 1.) / (c.z * .75), (v - vw) / (c.z * 1.6)));
    f = min(f, (e - 1.) * c.z * .6);
  }
  // blocks fallen from it, in heaps here and there along its foot, about the waterline: only where it stands out of the
  // water there (where its ridge has sunk under the water, nothing has fallen; heaps there would float over it)
  let o = max(-f0, 0.);
  let tal = (2.6 * (.1 + 1.3 * fbm(vec3f(u * .09, y * .2, v * .09), 3)) * exp(-o / 2.5) - abs(y + 1.) * .9 - o * .5) * ss(2., 9., crest0(u) + jag) - 6. * (1. - ss(2., 9., crest0(u) + jag));
  return max(f, tal);
}
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) id: vec3u) {
  if (any(id >= un.n.xyz)) { return; }
  var d = pinF(un.o.x + f32(id.x) * un.o.w, un.o.y + f32(id.y) * un.o.w, un.o.z + f32(id.z) * un.o.w);
  if (id.y == 0u && un.n.w == 2u) { d = -1.; } // (the deep grid closed at its bottom, so the mesh ends there, under the seabed)
  D[id.x + un.n.x * (id.y + un.n.y * id.z)] = d;
}
`;
// (the grids, once computed, each with a sampler over it: the swimmer's collisions)
const pinAt = (x, y, z) => {
  const [u, v] = pinUV(x, z);
  for (const G of PIN_G) {
    const gu = (u - G.U0) / G.VS, gy = (y - G.Y0) / G.VS, gv = (v - G.V0) / G.VS;
    if (G.S && gu >= 0 && gv >= 0 && gy >= 0 && gu <= G.NU - 1 && gv <= G.NV - 1 && gy <= G.NY - 1) return G.S(gu, gy, gv);
  }
  return -5;
};
// the shelf: the seabed rises to it round the rock (sandH, here and in shaders.js, takes the higher)
const pinShelf = (x, z) => {
  const d = hypot(x - PIN.x, z - PIN.z), R = PIN.shelfR;
  return -PIN.shelf + 3 * sin(x * 0.05 + 2 * sin(z * 0.03)) * sin(z * 0.045) - 6 * sstep(R * 0.6, R, d) - 2600 * Math.pow(sstep(R, R * 2.2, d), 1.3);
};

// the mesh, built once at load from the grid (D, from the GPU): its surface found (surfaceNets); each vertex with its
// normal and how open it is to the light round it, packed as the reef's terrain is (drawn by the same shader, as bare
// rock)
function buildPinnacle(D, G) {
  G.S = sampler3(D, G.NU, G.NY, G.NV);
  const NU = G.NU, NY = G.NY, NV = G.NV, VS = G.VS, sm = G.S;
  const sn = surfaceNets(D, NU, NY, NV);
  // (only the rock itself: any small piece the gullies have cut loose from it, left floating, is dropped)
  const par = new Int32Array(sn.nv).map((_, i) => i), fd = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
  for (let t = 0; t < sn.ni; t += 3) { const a = fd(sn.idx[t]), b = fd(sn.idx[t + 1]), c = fd(sn.idx[t + 2]); par[b] = a; par[fd(c)] = a; }
  const cnt = new Map(); for (let q = 0; q < sn.nv; q++) { const r = fd(q); cnt.set(r, (cnt.get(r) || 0) + 1); }
  let big = -1, bn = 0; for (const [r, n] of cnt) if (n > bn) { bn = n; big = r; }
  const keep = []; for (let t = 0; t < sn.ni; t += 3) if (fd(sn.idx[t]) === big) keep.push(sn.idx[t], sn.idx[t + 1], sn.idx[t + 2]);
  const vb = new ArrayBuffer(sn.nv * 16), vf = new Float32Array(vb), v8 = new Int8Array(vb), e = 0.7;
  for (let q = 0; q < sn.nv; q++) {
    const x = sn.pos[q * 3], y = sn.pos[q * 3 + 1], z = sn.pos[q * 3 + 2];
    let nu = sm(x - e, y, z) - sm(x + e, y, z), ny = sm(x, y - e, z) - sm(x, y + e, z), nv = sm(x, y, z - e) - sm(x, y, z + e);
    const l = hypot(nu, ny, nv) || 1; nu /= l; ny /= l; nv /= l;
    const a3 = 3 / VS, a8 = 8 / VS;
    const ao = clamp(-sm(x + nu * a3, y + ny * a3, z + nv * a3) / 2.2, 0.15, 1) * (0.55 + 0.45 * clamp(-sm(x + nu * a8, y + ny * a8, z + nv * a8) / 6, 0, 1));
    const u = G.U0 + x * VS, v = G.V0 + z * VS;
    vf[q * 4] = PIN.x + u * PIN.c - v * PIN.s; vf[q * 4 + 1] = G.Y0 + y * VS; vf[q * 4 + 2] = PIN.z + u * PIN.s + v * PIN.c;
    v8[q * 16 + 12] = round((nu * PIN.c - nv * PIN.s) * 127); v8[q * 16 + 13] = round(ny * 127); v8[q * 16 + 14] = round((nu * PIN.s + nv * PIN.c) * 127); v8[q * 16 + 15] = round(ao * 127);
  }
  return { vb, ib: new Uint32Array(keep), ni: keep.length };
}
// keep the swimmer out of the rock: pushed back out along its surface's normal
function pinPush(x, y, z) {
  if (!PIN.on || abs(x - PIN.x) > 110 || abs(z - PIN.z) > 110) return [x, y, z];
  const f = pinAt(x, y, z), m = 0.7;
  if (f < -m) return [x, y, z];
  const e = 0.4, gx = pinAt(x + e, y, z) - pinAt(x - e, y, z), gy = pinAt(x, y + e, z) - pinAt(x, y - e, z), gz = pinAt(x, y, z + e) - pinAt(x, y, z - e), l = hypot(gx, gy, gz) || 1;
  const k = (f + m) / (l / (2 * e));
  return [x - gx / l * k, y - gy / l * k, z - gz / l * k];
}

// the shaders (in the shared header, S_B): the seabed's shelf, the rock's outline at the waterline (for its foam) and
// the haze over the sea; the rock itself is drawn by the reef's own shader (W_SOLID, bare rock), which lights the part
// above the water with the open sky and fades it into this haze
const PIN_HDR = /*wgsl*/`
const PIN_ON = ${PIN.on};
const PIN_C = vec2f(${PIN.x.toFixed(3)}, ${PIN.z.toFixed(3)});
const PIN_CS = vec2f(${PIN.c.toFixed(5)}, ${PIN.s.toFixed(5)});
const PIN_VIS: f32 = ${PIN.vis.toFixed(1)};
fn pinShelf(p: vec2f) -> f32 {
  let d = length(p - PIN_C); let R = ${PIN.shelfR.toFixed(1)};
  let s = (d - R) / (R * 1.2); let k = clamp(s, 0., 1.);
  let k2 = (d - R * .6) / (R * .4); let k3 = clamp(k2, 0., 1.);
  return -${PIN.shelf.toFixed(1)} + 3. * sin(p.x * .05 + 2. * sin(p.y * .03)) * sin(p.y * .045) - 6. * k3 * k3 * (3. - 2. * k3) - 2600. * pow(k * k * (3. - 2. * k), 1.3);
}
fn pinPk(u: f32, c: f32, w: f32, h: f32, e: f32) -> f32 { return h * pow(max(1. - abs(u - c) / w, 0.), e); }
fn pinCrest(u: f32) -> f32 {
  let ridge = 24. * (1. - pow(u / 56., 2.)) - 10.;
  return max(ridge, max(max(pinPk(u, 6., 36., 1., 1.25), pinPk(u, -24., 14., .55, 1.1)), max(pinPk(u, -43., 10., .34, 1.1), pinPk(u, 28., 12., .46, 1.1))) * ${PIN.H.toFixed(1)} - 6.) - 3. - 2.2 * max(abs(u - 4.) - 50., 0.);
}
// how far out from the rock's foot at the waterline (m)
fn pinOut(p: vec2f) -> f32 {
  let q = p - PIN_C; let u = q.x * PIN_CS.x + q.y * PIN_CS.y; let v = -q.x * PIN_CS.y + q.y * PIN_CS.x;
  let S = select(${PIN_SB.toFixed(2)}, ${PIN_SA.toFixed(2)}, v > 0.);
  return (S * max(abs(v) - 1.5, 0.) - pinCrest(u)) / S;
}
// the sea at the rock on a calm day (the splashes' rings run backwards: from far out in to the rock): x, how high the
// water stands here (m: the sea's surface is lifted by it, so the waterline climbs and drops on the rock); y, the foam
// thrown up by the last waves to hit its foot. Small waves (a few cm, up to about 15 cm close in) closing on it from
// two sides, their fronts bending to follow its outline, in sets of a few with calms between; each that reaches its
// foot runs up it (the water there rising some 25 cm and falling back) and throws up a surge of foam that spreads a
// few metres out and fades in a few seconds; and under all of it a slow swell, the level rising and falling 10 cm
// over 11 s
fn pinWave(p: vec2f) -> vec2f {
  if (!PIN_ON || distance(p, PIN_C) > 320.) { return vec2f(0.); }
  let po = pinOut(p); let rd = normalize(p - PIN_C); let t = g.cam.w;
  var h = .1 * sin(t * TAU / 11.) * ss(180., 30., po);
  var wf = 0.;
  for (var k = 0; k < 2; k++) {
    let fk = f32(k);
    let dir = select(vec2f(.62, -.78), vec2f(-.95, -.31), k == 1);   // (where each comes from)
    let T = select(3.4, 4.3, k == 1); let lam = 9.81 * T * T / TAU; let c = lam / T;   // (period, wavelength, speed)
    let side = ss(-.45, .55, dot(rd, dir));   // (the side facing it, and a little way round)
    let ps = (po + c * t) / lam;
    let st = fract(ps / 7. + fk * .37); let env = ss(0., .12, st) * ss(.55, .35, st);
    h += cos(ps * TAU) * (.05 + .1 * ss(120., 10., po)) * env * side * ss(300., 200., po);
    // (the last one to reach the rock: when, and how big it was)
    let ph = c * t / lam; let tau = fract(ph) * T; let s0 = fract(floor(ph) / 7. + fk * .37);
    let env0 = ss(0., .12, s0) * ss(.55, .35, s0) * side;
    h += env0 * .25 * (1. - exp(-tau / .3)) * exp(-tau / 1.1) * ss(7., 0., po);
    let spr = 1. + 3.5 * (1. - exp(-tau / 1.1));
    wf = max(wf, env0 * ss(spr, spr * .35, po) * ss(-1.5, .3, po) * exp(-tau / 1.9));
  }
  return vec2f(h, wf);
}
fn pinHaze(rd: vec3f) -> vec3f {
  if (${NIGHT}) { return nightBase(vec3f(rd.x, max(rd.y, 0.), rd.z)); } // (by night, the night sky's own light: shaders.js)
  let y = max(rd.y, 0.);
  var c = mix(vec3f(.60, .76, .94), vec3f(.03, .22, .78), 1. - exp(-y * 4.)) * 1.5;
  return mix(c, vec3f(1.05, 1.1, 1.15) * 1.35, exp(-y * 45.) * .55);
}
`;
