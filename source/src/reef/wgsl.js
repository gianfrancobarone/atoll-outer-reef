/* ==== BEGIN REEF FISH: SHADER TEXT (JS) ==== */
// reefWGSL() -> the reef fish shader (vsReef / fsReef), built from REEF_SPECIES: the per-species tables (pectoral hinge,
// eye, tail root, swimming numbers), the shared core, every species' colour function and the dispatcher.
// Compiled with the game's swimmers' module: mod(W_ANIM + reefWGSL()) (main.js). Species index = position in REEF_SPECIES.
const REEF_CORE_WGSL = /*wgsl*/`
// ==== REEF FISH: vsReef + fsReef (compiled together with the game's swimmers' module: mod(W_ANIM + reefWGSL()), main.js) ====
// Generated before this by reefWGSL(): RF_N (species count) and per-species tables RF_PA, RF_PB (pectoral hinge),
// RF_EYE (x, y, r), RF_TAIL (tail root x, y), RF_SW1 (wave, tail amp, wave start, pectoral beat),
// RF_SW2 (fin ripple, fin fold, style, -). After this: one fn rf_<id>() per species and the rfMat() dispatcher.
// per fish (instance, 4 vec4):
//   a = (x, y, z, length m)          b = (yaw, pitch, roll, species + seed 0..1)
//   c = (body wave phase, body wave amount 0..1, turn bend, pectoral beat phase)
//   d = (pectoral beat amount 0..1, pectorals folded 0..1, fins raised 0..1, peck 0..1)
// Model: length 1 along x (snout +0.5), y up, z side; part from the vertex aux (see REEF_GEO).
// Swimming styles (RF_SW2.z): 0 pectoral rower (tangs, butterflyfish, wrasses...): cruising with the pectoral fins,
// the body wave only for speed-ups, turns and escapes; 1 body-and-tail swimmer (snappers, jacks...): the body wave
// always; 2 fin-wave swimmer (triggerfish): dorsal and anal fins ripple, the body stays stiff.
struct RfMat { alb: vec3f, al: f32, sv: f32, tr: f32, spec: f32, lift: f32, mir: f32, mg: f32 };   // mg: extra mirror gain (metallised)   // lift: extra brightness of vivid colours; mir: silver mirror (0-1)
struct RfO {
  @builtin(position) cp: vec4f,
  @location(0) wp: vec3f,
  @location(1) n: vec3f,
  @location(2) op: vec3f,
  @location(3) @interpolate(flat) sd: f32,
  @location(4) lt: f32,
  @location(5) @interpolate(flat) pt: f32,
  @location(6) fw: f32,
  @location(7) @interpolate(flat) sc: f32,
  @location(8) @interpolate(flat) vk: f32,      // how much this fish differs from its kind (its school's, Behaviours; 1 the default)     // rare mark: 0 none, 1 healed bite, 2 scratches, 3 dark stain, 4 pale patch, 5 torn fin
};
var<private> rfEr: f32;        // distance from the eye centre / eye radius (for rfEye)
var<private> rfTailC: vec2f;
var<private> rfPecC: vec2f;
fn rfRot(v: vec3f, k: vec3f, a: f32) -> vec3f { let c = cos(a); let s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1. - c); }
// a round fish eye: black pupil, iris from dark to light, dark rim. rfEyeP: the same with the pupil's radius as a share
// of the eye's (pu; rfEye: .44), the iris running from light at the pupil's edge to dark at the rim
fn rfEyeP(q: vec2f, dk: vec3f, lt: vec3f, pu: f32) -> vec3f {
  let r = rfEr;
  var c = mix(dk, lt, ss(.85, min(pu + .06, .8), r));
  c = mix(c, vec3f(.12, .1, .06), ss(.82, 1., r));
  return mix(c, vec3f(.008), ss(pu + .04, pu - .04, r));
}
fn rfEye(q: vec2f, dk: vec3f, lt: vec3f) -> vec3f { return rfEyeP(q, dk, lt, .44); }
// size of a pixel in model units (set in fsReef before the species colours), to fade details smaller than a pixel
const RF_PI = 3.14159265;
var<private> rfDq: f32;
var<private> rfOz: f32;        // the fragment's model-space z (0 on the top / belly line, +-width on the sides)
// Overlapping scales seen from the side: each point belongs to the front-most scale covering it (scales in front overlap
// those behind them), and the visible rear rim of that scale makes the familiar net of arcs. k = scales per model unit
// (x along, y up). Returns 1 on a rim, 0 inside a scale, faded out when a scale is under ~2 pixels.
fn rfScaleArcs(q: vec2f, k: vec2f) -> f32 {
  let su = q * k;
  var own = -1e3; var dO = 1.;
  for (var dyi = -1; dyi <= 1; dyi++) {
    let rr = floor(su.y) + f32(dyi); let sh = (rr - 2. * floor(rr * .5)) * .5;
    for (var dxi = -1; dxi <= 1; dxi++) {
      let c = vec2f(floor(su.x - sh) + f32(dxi) + .5 + sh, rr + .5);
      let dd = length((su - c) * vec2f(1., 1.15));
      if (dd < .78 && c.x > own) { own = c.x; dO = dd; }
    }
  }
  return ss(.62, .76, dO) * ss(.5, .25, rfDq * k.x);
}
// The mouth and lips, drawn on the side of the head. tip: the front of the mouth (at the snout, x ~ .5); corner: the
// back corner of the gape; bend: the mouth line's curve (+ up, - down); th: lip thickness (model units).
// Returns (gap: the dark line between the lips and the corner, upper lip, lower lip, light catch on the lip edges).
fn rfMouth(q: vec2f, tip: vec2f, corner: vec2f, bend: f32, th: f32) -> vec4f {
  let t = sat((q.x - corner.x) / (tip.x - corner.x));
  let inx = ss(corner.x - .003, corner.x + .006, q.x);
  let d = q.y - (mix(corner.y, tip.y, t) + bend * t * (1. - t));
  let w = th * (.6 + .4 * t);                                   // lips thicker toward the front
  let aa = max(rfDq * 1.2, .0006);
  let gap = max(ss(.0012 + aa, .0012, abs(d)) * inx, ss(.0045, .0018, length((q - corner) * vec2f(1., 1.6))));
  let up = ss(w + aa, w, d) * ss(-aa, aa, d) * inx;
  let lo = ss(-w - aa, -w, d) * ss(aa, -aa, d) * inx;
  let hi = (ss(.0018 + aa, .0005, abs(d - w * .6)) + ss(.0018 + aa, .0005, abs(d + w * .55)) * .6) * inx * ss(.3, .6, t);
  return vec4f(gap, up, lo, hi);
}
// A painted stroke on the body (the fish editor's strokes): a line bending smoothly through its points (the first n of
// pts, 2 to 10: a Catmull-Rom curve), w wide (a share of the length), its ends narrowed by taper (0 not at all, 1 to a
// point). Across its width, like a spray can: soft 0 (held close to the wall), all the colour out to a crisp edge; the
// higher soft (held farther), the wider the outer part of the width where it thins away, densest towards the centre and
// fading on a bell curve to nothing at the edge; at 1 from the centre line itself. Never wider than w. op: how strong
// the colour is at most (0-1). col is laid on by how
// much it covers, which also takes the strokes' own look in (rfSk: the most any stroke covers this pixel)
var<private> rfSk: f32;
fn rfStroke(alb: vec3f, q: vec2f, pts: array<vec2f, 10>, n: i32, w: f32, taper: f32, soft: f32, op: f32, col: vec3f) -> vec3f {
  var P = pts; let N = clamp(n, 2, 10);
  var lo = P[0]; var hi = P[0];
  for (var i = 1; i < N; i++) { lo = min(lo, P[i]); hi = max(hi, P[i]); }
  let pad = w + .2 * max(hi.x - lo.x, hi.y - lo.y);                     // (the curve can swing a little outside its points)
  if (any(q < lo - pad) || any(q > hi + pad)) { return alb; }
  var best = 1e9; var bu = 0.; var prev = P[0];
  for (var i = 0; i < N - 1; i++) {
    let p0 = P[max(i - 1, 0)]; let p1 = P[i]; let p2 = P[i + 1]; let p3 = P[min(i + 2, N - 1)];
    for (var k = 1; k <= 8; k++) {
      let t = f32(k) / 8.; let t2 = t * t;
      let c = .5 * (2. * p1 + (p2 - p0) * t + (2. * p0 - 5. * p1 + 4. * p2 - p3) * t2 + (3. * (p1 - p2) + p3 - p0) * t2 * t);
      let ab = c - prev; let h = clamp(dot(q - prev, ab) / max(dot(ab, ab), 1e-10), 0., 1.);
      let d = length(q - prev - ab * h);
      if (d < best) { best = d; bu = (f32(i) + (f32(k - 1) + h) / 8.) / f32(N - 1); }
      prev = c;
    }
  }
  let hw = .5 * w * mix(1., sqrt(4. * bu * (1. - bu)), sat(taper));
  // the fade: over the outer fw of the half-width (at least a pixel, for a clean edge), a bell curve from 1 to 0
  // (exp(-3.5 t^2), shifted and scaled to end at 0); a line thinner than a pixel is drawn fainter in step, so it never
  // comes out as a hard pixel-wide line
  let fw = max(hw * sat(soft), rfDq); let t = sat((best - (hw - fw)) / fw);
  let cov = (exp(-3.5 * t * t) - .0302) / .9698 * step(best, hw + .5 * rfDq) * min(1., 2. * hw / max(rfDq, 1e-6)) * sat(op);
  rfSk = max(rfSk, cov);
  return mix(alb, col, cov);
}
// The gill cover's edge, the same for every species that has one (the studio's editor moves it by its three handles):
// the curve x(y) through its top end, its bow (any point between) and its bottom end. Returns x: the distance across
// the edge, + towards the head (on the cover), - behind it; y: 1 between the ends, fading over the last 17% at each
fn rfGill(q: vec2f, top: vec2f, bow: vec2f, bot: vec2f) -> vec2f {
  let a = (q.y - bow.y) * (q.y - bot.y) / ((top.y - bow.y) * (top.y - bot.y));
  let b = (q.y - top.y) * (q.y - bot.y) / ((bow.y - top.y) * (bow.y - bot.y));
  let c = (q.y - top.y) * (q.y - bow.y) / ((bot.y - top.y) * (bot.y - bow.y));
  let x = top.x * a + bow.x * b + bot.x * c;
  let dx = top.x * (2. * q.y - bow.y - bot.y) / ((top.y - bow.y) * (top.y - bot.y)) + bow.x * (2. * q.y - top.y - bot.y) / ((bow.y - top.y) * (bow.y - bot.y)) + bot.x * (2. * q.y - top.y - bow.y) / ((bot.y - top.y) * (bot.y - bow.y));
  let t = (q.y - bot.y) / (top.y - bot.y);
  return vec2f((q.x - x) / sqrt(1. + dx * dx), ss(0., .17, t) * ss(1., .83, t));
}
// draws the mouth on an albedo: lips in their colour, a soft shadow under the lower lip, a light catch, the dark gap
fn rfLips(alb: vec3f, q: vec2f, tip: vec2f, corner: vec2f, bend: f32, th: f32, lip: vec3f) -> vec3f {
  let m = rfMouth(q, tip, corner, bend, th);
  var c = mix(alb, lip, max(m.y, m.z));
  let t = sat((q.x - corner.x) / (tip.x - corner.x));
  let d = q.y - (mix(corner.y, tip.y, t) + bend * t * (1. - t));
  c *= 1. - .3 * ss(-th * 2.2, -th * 1.1, d) * ss(-th * .9, -th * 1.2, d) * ss(corner.x - .003, corner.x + .01, q.x);   // under the lower lip
  c = mix(c, min(c * 1.4 + .06, vec3f(1.)), m.w * .6);
  return mix(c, vec3f(.3), m.x * .3);                                // the gap: grey at 30%, not black (real lips aren't outlined)
}
// fin rays: 1 on a ray, 0 between (dorsal / anal: parallel, slanted back; tail and pectoral: fanning from the root)
fn rfRay(part: i32, q: vec2f) -> f32 {
  var rq = q.x * 140.;
  if (part == 1) { rq = q.x * 72. + q.y * 22.; }
  else if (part == 2) { rq = q.x * 72. - q.y * 22.; }
  else if (part == 3) { rq = atan2(q.y - rfTailC.y, q.x - rfTailC.x) * 30.; }
  else if (part == 4) { rq = atan2(q.y - rfPecC.y, q.x - rfPecC.x) * 22.; }
  return ss(.22, .06, abs(fract(rq) - .5));
}
// the shared fish animation: part decode, pectoral hinge, fin motion, body wave and turn bend (model space)
struct RfV { l: vec3f, n: vec3f, part: i32, fw: f32 };
// ---- Each fish a little different from the others of its kind, as real ones are (RF_VAR: on in the game; in the
// studio only with Variation ticked, so what is edited is the species' own shape). From the fish's own seed, a few
// factors drawn from a narrow normal distribution round 1 (most fish near the middle, few clearly off it, none past
// 2.2 spreads): its body deeper or slimmer, wider or narrower, its head and its tail end a little longer or shorter,
// its fins a little bigger or smaller; and its colours a little brighter or duller, stronger or paler, the hue turned
// a touch (rfIndAlb). Its pattern stays where it is on its body (drawn from the rest shape, op)
fn rfGauss(s: f32) -> f32 { let u1 = max(hs(s), 1e-4); return clamp(sqrt(-2. * log(u1)) * cos(TAU * hs(s + .517)), -2.2, 2.2); }
struct RfInd { dep: f32, wid: f32, head: f32, tail: f32, fin: f32 };
// (and its pattern: the same kind of marks as its species, the same number, but each fish's a little moved, wider or
// narrower, slanted, now and then broken. rfPV: how much, this fish's (RF_VAR x its school's x its species' vary; set
// by fsReef before its colours); rfPN(sd, k): a normal draw for this fish, key k, times rfPV (0 when it is off))
var<private> rfPV: f32 = 0.;
fn rfPN(sd: f32, k: f32) -> f32 { return rfGauss(fract(sd) * 113.7 + k * 3.17) * rfPV; }
// (vk: how much, its school's (Behaviours: Fish differ; 1 the default, 0 all alike, more than 1 beyond nature, to see
// it); RF_VAR: the whole game's, from the address (?vary=). Large amounts are kept from turning a fish inside out)
fn rfInd(sd: f32, vk: f32, sp: i32) -> RfInd {
  var t8 = RF_SW8; let s = fract(sd) * 113.7; var r: RfInd; let k = RF_VAR * vk * t8[sp].y;
  r.dep = max(.3, 1. + k * .045 * rfGauss(s + 1.3));   // body depth: about 4.5% either way for one fish in three
  r.wid = max(.3, 1. + k * .04 * rfGauss(s + 2.9));    // body width
  r.head = max(.4, 1. + k * .03 * rfGauss(s + 4.1));   // the head's length
  r.tail = max(.4, 1. + k * .03 * rfGauss(s + 5.7));   // the tail end's
  r.fin = max(.2, 1. + k * .07 * rfGauss(s + 7.3));    // the fins' size
  return r;
}
fn rfIndAlb(a: vec3f, sd: f32, part: i32, vk: f32, sp: i32) -> vec3f {
  var t8 = RF_SW8; let k = RF_VAR * vk * t8[sp].y;
  if (k <= 0. || part == 6) { return a; }   // (the eye as it is)
  let s = sd * 113.7;
  let br = max(.2, 1. + k * .06 * rfGauss(s + 11.3));  // brighter or duller
  let sa = max(0., 1. + k * .1 * rfGauss(s + 12.7));   // stronger or paler
  let an = k * .025 * TAU * rfGauss(s + 14.1); // the hue turned round the grey axis
  let lu = dot(a, vec3f(.3, .59, .11)); var c = mix(vec3f(lu), a, sa);
  let ax = vec3f(.57735); c = c * cos(an) + cross(ax, c) * sin(an) + ax * dot(ax, c) * (1. - cos(an));
  return max(c * br, vec3f(0.));
}
fn rfAnim(p: vec3f, nn: vec4f, sp: i32, ph: f32, amp: f32, bend: f32, pph: f32, pamp: f32, pfold: f32, erect: f32, sd: f32, vk: f32) -> RfV {
  var tPA = RF_PA; var tPB = RF_PB; var tS1 = RF_SW1; var tS2 = RF_SW2;
  let s1 = tS1[sp]; let s2 = tS2[sp];
  let au = nn.w;
  var part = 0; var fw = 0.;          // 0 body, 1 dorsal, 2 anal, 3 tail, 4 pectoral, 5 pelvic, 6 eye
  if (au > .9) { part = 0; } else if (au > .7) { part = 6; } else if (au > .51) { part = 5; fw = (au - .52) / .1; }
  else if (au > .39) { part = 4; fw = (au - .40) / .1; } else if (au > .27) { part = 3; fw = (au - .28) / .1; }
  else if (au > .15) { part = 2; fw = (au - .16) / .1; } else { part = 1; fw = (au - .04) / .1; }
  fw = sat(fw);
  let t = g.cam.w;
  var l = p; var n = nn.xyz;
  // (each fish its own build, rfInd: the fins grown or shrunk from where they join the body (fw: 0 there, 1 at the
  // edge), then the whole fish stretched: depth, width, head and tail end; the normal follows the stretch)
  if (RF_VAR * vk > 0.) {
    let I = rfInd(sd, vk, sp); let fs = 1. + (I.fin - 1.) * fw;
    if (part == 1 || part == 2) { l.y *= 1. + (I.fin - 1.) * fw * .5; }
    if (part == 3) { var tT = RF_TAIL; let tc = tT[sp]; l.x = tc.x + (l.x - tc.x) * fs; l.y = tc.y + (l.y - tc.y) * fs; }
    if (part == 4) { let A = tPA[sp] * vec3f(1., 1., select(-1., 1., l.z > 0.)); l = A + (l - A) * fs; }
    if (part == 5) { l.y *= 1. + (I.fin - 1.) * fw * .5; l.z *= 1. + (I.fin - 1.) * fw * .5; }
    let hx = select(I.tail, I.head, l.x > 0.);
    l = vec3f(l.x * hx, l.y * I.dep, l.z * I.wid);
    n = normalize(vec3f(n.x / hx, n.y / I.dep, n.z / I.wid));
  }
  // pectoral fins: rowing on their root hinge (out and back, the outer part lagging); folded flat for bursts
  if (part == 4) {
    let sdz = select(-1., 1., l.z > 0.);
    let A = tPA[sp] * vec3f(1., 1., sdz); let B = tPB[sp] * vec3f(1., 1., sdz);
    let k = normalize(B - A);
    let beat = pamp * (.5 + .5 * sin(pph - fw * 1.1));
    let ang = (-.2 * pfold + beat * s1.w * (1. - pfold)) * (.55 + .45 * fw);
    l = A + rfRot(l - A, k, -ang * sdz); n = rfRot(n, k, -ang * sdz);
  }
  if (part == 5) { l.z += sign(l.z) * fw * (.012 * sin(pph + 1.) * pamp - .02 * pfold); }
  // dorsal and anal fins: lowered at speed, a ripple running along them (the whole propulsion for fin-wave swimmers)
  if (part == 1) { l.y -= fw * (1. - erect) * s2.y; }
  if (part == 2) { l.y += fw * (1. - erect) * s2.y * .8; }
  if (part == 1 || part == 2) {
    let fwv = select(0., 1., s2.z > 1.5);
    l.z += fw * (s2.x * sin(t * 5. + l.x * 28. + sd * 20.) * (.4 + .6 * amp) + fwv * .05 * pamp * sin(pph * 1.5 - l.x * 25.));
  }
  // body wave + turn bend (lateral, in z), everything rides on it
  let K = TAU * s1.x;
  let s = sat((s1.z - l.x) / (s1.z + .5));
  let env = .02 + .85 * s * s;
  let w = ph - K * (.5 - l.x);
  let bx = l.x - .1;
  let ta = s1.y;
  var dz = amp * ta * env * sin(w) + bend * .5 * bx * bx;
  let sl = amp * ta * (env * cos(w) * K - .85 * 2. * s / (s1.z + .5) * sin(w)) + bend * bx;
  if (part == 3) { dz += amp * .035 * fw * sin(w - 1.2); }
  l.z += dz;
  let th = atan(sl);
  n = vec3f(n.x * cos(th) - n.z * sin(th), n.y, n.z * cos(th) + n.x * sin(th));
  return RfV(l, n, part, fw);
}
// Rare marks (about 2 fish in 100, chosen before the simulation starts): like real reef fish, a few carry a healed
// predator bite, scratches from coral, a dark pigment stain, a pale patch of lost scales, or a torn fin.
fn rfScar(k: i32, part: i32, q: vec2f, sd: f32, m0: RfMat) -> RfMat {
  var m = m0;
  let h = vec3f(hs(sd * 17.3 + 1.), hs(sd * 29.1 + 2.), hs(sd * 41.7 + 3.));
  let c = vec2f(mix(-.2, .22, h.x), mix(-.07, .1, h.y));            // where on the flank
  let nz = textureSampleLevel(tD, sR, q * 1.7 + sd * 7., 0.).a;       // smooth ragged noise
  let nf = textureSampleLevel(tD, sR, q * 6.1 + sd * 3., 0.).a;
  if (part == 0) {
    if (k == 1) {
      // healed bite: a crescent of pale, slightly pink scar tissue (the row of tooth marks) with a darker dent inside
      let cc = vec2f(c.x, .2 + .04 * h.z); let r = length((q - cc) * vec2f(1., 1.25)) + (nf - .5) * .015;
      let band = ss(.11, .095, r) * ss(.07, .085, r);
      m.alb = mix(m.alb, vec3f(.93, .82, .78), band * .85);
      m.alb *= 1. - .3 * ss(.07, .05, r) * ss(.02, .06, r);
      m.sv *= 1. - band;
    } else if (k == 2) {
      // coral scratches: three thin pale parallel lines, slanted
      let a = mix(-.9, .9, h.z); let d = vec2f(cos(a), sin(a)); let nrm = vec2f(-d.y, d.x);
      let u = dot(q - c, d); let v = dot(q - c, nrm) + (nz - .5) * .01;
      let lv = abs(fract(v / .013 + .5) - .5) * .013;
      let lines = ss(.0035, .0015, lv) * ss(.022, .016, abs(v)) * ss(.06, .035, abs(u + (nf - .5) * .03));
      m.alb = mix(m.alb, vec3f(.95, .93, .9), lines * .85);
      m.sv *= 1. - lines * .6;
    } else if (k == 3) {
      // dark stain: an irregular blotch of extra pigment, soft edged
      let r = length((q - c) * vec2f(1., 1.3)) + (nz - .5) * .05 + (nf - .5) * .015;
      let st = ss(.05, .03, r);
      m.alb = mix(m.alb, m.alb * vec3f(.2, .17, .16), st * .8);
      m.sv *= 1. - st * .7;
    } else if (k == 4) {
      // pale patch: scales lost and healing, whitish, a little rough
      let r = length((q - c) * vec2f(1., 1.2)) + (nz - .5) * .04;
      let st = ss(.045, .028, r);
      m.alb = mix(m.alb, vec3f(.88, .86, .82), st * (.55 + .35 * nf));
      m.sv *= 1. - st;
    }
  }
  if (k == 5 && (part == 1 || part == 3)) {
    // torn fin: a ragged bite out of the dorsal or tail edge (a hole through the fin)
    let onTail = h.z > .5;
    if ((part == 3) == onTail) {
      let cut = select(vec2f(mix(-.2, .05, h.x), .36), vec2f(-.49, mix(-.06, .08, h.y)), onTail);
      let r = length(q - cut) + (nf - .5) * .03;
      if (r < .085) { m.al = 0.; }
      m.alb *= 1. - .35 * ss(.105, .085, r);
    }
  }
  return m;
}
@vertex fn vsReef(@location(0) p: vec3f, @location(1) nn: vec4f, @location(2) a: vec4f, @location(3) b: vec4f,
                  @location(4) c: vec4f, @location(5) d: vec4f) -> RfO {
  var o: RfO;
  let L = abs(a.w);                                   // negative length = this fish carries a rare mark
  if (L <= 0. || distance(a.xyz, g.cam.xyz) > 110.) { o.cp = vec4f(0., 0., 2., 1.); return o; }
  let sp = min(i32(floor(b.w)), RF_N - 1);
  let v = rfAnim(p, nn, sp, c.x, c.y, c.z, c.w, d.x, d.y, d.z, b.w, 1.);
  let T = vec3f(cos(b.y) * cos(b.x), sin(b.y), cos(b.y) * sin(b.x));
  var S = normalize(cross(vec3f(0., 1., 0.), T));
  var Up = cross(T, S);
  let S2 = S * cos(b.z) + Up * sin(b.z); Up = Up * cos(b.z) - S * sin(b.z); S = S2;
  let wpos = a.xyz + (T * v.l.x + Up * v.l.y + S * v.l.z) * L;
  o.cp = g.vp * vec4f(wpos, 1.);
  o.wp = wpos;
  o.n = T * v.n.x + Up * v.n.y + S * v.n.z;
  o.op = p; o.sd = b.w; o.lt = shadow1(wpos); o.pt = f32(v.part) + d.w * .5; o.fw = v.fw;
  o.sc = select(0., 1. + floor(fract(fract(b.w) * 7.31) * 4.999), a.w < 0.); o.vk = 1.;
  return o;
}
// The game's old reef fish (Wd.fish: home point + radius, seed, loop speed, size, kind) drawn as a species: the same
// loop swimming as vsFish (own path, height, sideways offset, bobbing, rolling), with the species' model, fins and
// colours. The species comes in b.w (REEF.oldSort adds 10 x (species + 1)).
@vertex fn vsReefOld(@location(0) p: vec3f, @location(1) nn: vec4f, @location(2) a: vec4f, @location(3) b0: vec4f,
  @location(4) q0: vec4f, @location(5) q1: vec4f, @location(6) q2: vec4f, @location(7) q3: vec4f,
  @location(8) q4: vec4f, @location(9) q5: vec4f, @location(10) q6: vec4f, @location(11) q7: vec4f,
  @location(12) pt4: vec4f, @location(13) fl4: vec4f) -> RfO {
  var o: RfO;
  // per-fish data from REEF.oldSort (vertex buffer 3): x = body pitch, y = heading (yaw), z = 1: the fish follows a
  // school path (its full position is a.xyz, its heading y / pitch x, its speed w m/s: no loop, no school offsets)
  // on a path (a school edited in the studio, or a species' patrol): pt4 = pitch, heading, flag (> .5), speed; for an
  // edited school the flag is 4 + how fast it turns (rad/s, + as the loop angle grows), else 1 (no turn given)
  // (pt4.z also carries how much the fish differs from its kind, its school's: 10 x tenths of it on top of the flag,
  // which is under 10; REEF.oldSort)
  let vq = floor(pt4.z / 10.); let vk = vq / 10.; let pz = pt4.z - vq * 10.;
  let pt = pt4.x; let onPath = pz > .5; let pTurn = select(0., pz - 4., pz > 2.5);
  // a grazing school's own (Behaviours, REEF.oldSort), not on a path: pt4.y its spread x100 + 1000 x its raiding pulses
  // x100, pt4.w 1 + its rise and fall (cm) + 1e5 x rises per lap x10 (0: as the species)
  let gq = floor(pt4.y / 1000.); let gOn = !onPath && pt4.y > .5;
  let gSpr = select(1., (pt4.y - gq * 1000.) / 100., gOn); let gPul = select(1., gq / 100., gOn);
  let bq = floor((pt4.w - 1.) / 1e5); let bOn = !onPath && pt4.w > .5;
  let gBobH = (pt4.w - 1. - bq * 1e5) / 100.; let gBobN = select(1., bq / 10., bOn);
  // REEF.oldSort adds 10 x (species + 1) + 1000 x (studio motion switches) to b.w, and lifts a.y over the rock: undo
  let dis = i32(floor(b0.w / 1000.));                          // bits: 1 rise and fall, 2 height drift, 4 rolling, 8 body tilt, 16 sway, 32 darts, 64 speed limit, 128 predators
  let w0 = b0.w - f32(dis) * 1000.;
  let enc = floor(w0 / 10.); let sp = clamp(i32(enc) - 1, 0, RF_N - 1);
  let b = vec4f(b0.xyz, w0 - enc * 10.);
  let kW = select(1., 0., (dis & 1) != 0); let kD = select(1., 0., (dis & 2) != 0);
  let kR = select(1., 0., (dis & 4) != 0); let kT = select(1., 0., (dis & 8) != 0); let kS = select(1., 0., (dis & 16) != 0);
  let s = b.x; let h = vec3f(hs(s), hs(s + .37), hs(s + .71));
  let R = a.w; let t = g.cam.w;
  var tS3 = RF_SW3; var tS2 = RF_SW2; var tS4 = RF_SW4; var tS5 = RF_SW5;
  // the loop speed: the species' factor (oldSpeed), then the species' cruising limit in body lengths per second
  // (cruiseBL, RF_SW3.y): the game's big schools loop at 1.1-1.9 m/s whatever the fish, up to ~24 body lengths a second
  // for small fish. Per school (from the school's size), so a school keeps its shape. Studio switch 64 turns it off.
  var osp = tS3[sp].x;
  let lnom = abs(b0.z) * tS2[sp].w;
  let vnom = abs(b0.y) * a.w * osp * .82;                      // mean speed round the (elliptic) loop
  if (tS3[sp].y > 0. && (dis & 64) == 0 && vnom > tS3[sp].y * lnom) { osp *= tS3[sp].y * lnom / vnom; }
  // raiding pulses (RF_SW4.y = depth of the pulse, .z = seconds per pulse; convict tangs): the school surges and slows
  // together, stop-and-go (each fish a little early or late, so the surge runs through the school)
  let pA = tS4[sp].y * gPul; let pT = max(tS4[sp].z, 1.);
  let ta = t * b.y * osp + b.w * 6.3 + (h.x - .5) * (26. / R) + b.y * osp * pA * pT / TAU * sin(TAU * t / pT + R * 1.7 + (h.x - .5) * 1.2);
  // height along the loop: one slow, irregular rise and fall (not three locked waves per lap like vsFish), never
  // steeper than about 8 degrees for the distance swum; the body follows only half of that slope (stays nearly level)
  let ph0 = b.w * 17.; let sm = min(1., R / 9.);
  let Av = select(min(2.2 * sm, .136 * R) * select(RF_SW6[sp].x, 1., RF_SW6[sp].x <= 0.), gBobH, bOn) * kW;   // x riseScale (clouds .25); or the school's own
  let yv = Av * (.7 * sin(gBobN * ta + ph0) + .3 * sin(.61 * gBobN * ta + ph0 * 2.3));
  let dy = Av * gBobN * (.7 * cos(gBobN * ta + ph0) + .3 * .61 * cos(.61 * gBobN * ta + ph0 * 2.3));
  var P = a.xyz + vec3f(R * cos(ta), yv + .03 * sin(t * 1.3 + s * 9.) * kD, R * .6 * sin(ta));
  if (onPath) { P = a.xyz; }
  // sideways sway, scaled by how fast the species swims (slow hoverers barely drift) and slower for them; the fish turns
  // its head toward the drift (it swims there) instead of sliding sideways as if carried by a current
  let vsw = select(abs(b.y) * R * osp, pt4.w, onPath);   // (on a path: its real speed)
  let ks = clamp(vsw / .5, .1, 1.);
  let fs = .6 * mix(.4, 1., ks);
  // the way it heads, level: along the loop, or on a path its own heading (darts and plankton lunges go from this)
  let T0 = select(normalize(vec3f(-R * sin(ta), 0., R * .6 * cos(ta))) * sign(b.y), vec3f(cos(pt4.y), 0., sin(pt4.y)), onPath);
  let S0 = normalize(cross(vec3f(0., 1., 0.), T0));
  let swA = .5 * ks * kS * mix(.45, 1., sm);
  let sway = sin(t * fs + s * 40.) * swA;
  let vloop = vec3f(-R * sin(ta), .5 * dy * kT, R * .6 * cos(ta)) * b.y * osp;          // m/s along the loop
  var T = normalize(vloop + S0 * cos(t * fs + s * 40.) * swA * fs);
  // coral-head clouds (RF_SW6.w): the pitch comes from the fish's real climb / descent over the coral (REEF.oldPitch,
  // vertex buffer 3), not from the loop wave, which REEF.oldSort mostly cancels for them
  if (RF_SW6[sp].w > 0.) { let hz = normalize(vec3f(T.x, 0., T.z)); T = normalize(hz * cos(pt * kT) + vec3f(0., sin(pt * kT), 0.)); }
  if (onPath) { T = normalize(vec3f(cos(pt4.y) * cos(pt * kT), sin(pt * kT), sin(pt4.y) * cos(pt * kT))); }
  // the game's own motion, exactly as vsFish (RF_SW7.x = 1: origMotion): its loop speed, its three up-and-down waves
  // per lap, its school offsets on the rolled frame; the species only changes the fish's shape, colours and swimming
  let orig = RF_SW7[sp].x > .5 && !onPath;   // (not on a path: an edited school swims its path, not the game's loop)
  var offO = vec3f(0.);
  if (orig) {
    // (RF_SW7.y = speed x, .z = up-and-down range x, .w = up-and-down rate x: 1 = exactly the game's)
    let kSp = RF_SW7[sp].y; let kBo = RF_SW7[sp].z; let kBs = RF_SW7[sp].w;
    let taO = t * b.y * kSp + b.w * 6.3 + (h.x - .5) * (26. / R); let phO = b.w * 17.; let vyO = 2.2 * sm * kBo; let nw = 3. * kBs;
    P = a.xyz + vec3f(R * cos(taO), vyO * sin(nw * taO + phO), R * .6 * sin(taO));
    T = normalize(vec3f(-R * sin(taO), nw * vyO * cos(nw * taO + phO), R * .6 * cos(taO))) * sign(b.y);
    var SO = normalize(cross(vec3f(0., 1., 0.), T)); var UO = cross(T, SO);
    // (the fish's place in the school turns with this rolling: a fish 2.5 m to the side bobs up and down with it;
    // RF_SW8.x scales that bob: 1 = the game's, barracuda 0.5)
    let rlO = .32 * sin(t * (.9 + h.x) + s * 40.) * sin(t * .37 + s * 17.) * RF_SW8[sp].x;
    let S2O = SO * cos(rlO) + UO * sin(rlO); UO = UO * cos(rlO) - SO * sin(rlO); SO = S2O;
    offO = (SO * ((h.y - .5) * 5. + sin(t * .6 + s * 40.) * .5) + UO * ((h.z - .5) * 3.2 + cos(t * .5 * kBs + s * 31.) * .4 * kBo)) * mix(.45, 1., sm) * select(1., .1, b.w * 6. >= 6.);
  }
  var S = normalize(cross(vec3f(0., 1., 0.), T));
  var Up = cross(T, S);
  // each fish's place in the school (sideways and in height) is set on the LEVEL frame: in vsFish it turned with the
  // fish's rolling, so a fish 2.5 m to the side went up and down by +-0.8 m every few seconds (the bounce)
  // the school's spread: looser (RF_SW4.w, convict tangs 1.3); coral-head clouds' small groups tighter (RF_SW5.x)
  let spr = select(select(tS4[sp].w, 1., tS4[sp].w <= 0.), tS5[sp].x, a.w < 8. && tS5[sp].x > 0.) * gSpr; // (x the school's own)
  let off = offO + select(1., 0., onPath || orig) * (S0 * ((h.y - .5) * 5. * mix(.45, 1., sm) * spr + sway) + vec3f(0., 1., 0.) * ((h.z - .5) * 3.2 * spr + cos(t * .25 + s * 31.) * .1 * kD) * mix(.45, 1., sm)) * select(1., .1, b.w * 6. >= 6.);
  let L = abs(b.z) * tS2[sp].w;   // negative size (set by REEF.oldSort) = a rare mark; each fish's own size drawn there (normal, round its school's)
  // predators passing (REEF.setPreds: up to 8, the nearest to the camera, in vertex buffer 2 with stride 0, so every fish
  // reads the same 8): xyz, w = fear radius (sharks and marlin; w < 0: a mild one, mantas and whales, that fish only
  // make way for). Inside the radius each fish is pushed away (more the closer, mostly sideways: schools part and close
  // behind the predator, the "fountain"), turns its head away and beats its tail hard. Studio switch 128 = off.
  var flee = vec3f(0.); var fi = 0.;
  if ((dis & 128) == 0) {
    var Q = array<vec4f, 8>(q0, q1, q2, q3, q4, q5, q6, q7);
    let hp = P + off;
    for (var k = 0; k < 8; k++) {
      let qk = Q[k]; if (qk.w == 0.) { continue; }
      // (sharks, marlin and you: the fish flee them as swimmers (fl4, REEF.oldSort); here only the gentle ones)
      if (qk.w > 0.) { continue; }
      let rq = abs(qk.w); var dv = hp - qk.xyz; dv.y *= 1.4;      // the same distance counts more above / below
      let dl = length(dv); if (dl >= rq) { continue; }
      let f = 1. - dl / rq; let mild = select(1., .35, qk.w < 0.);
      let dir = normalize(dv + vec3f(1e-3, 0., 0.));
      // hiders (RF_SW5.w, coral-head clouds) dive into the coral instead (REEF.oldSort): sideways flight cut
      flee += vec3f(dir.x, dir.y * .3, dir.z) * rq * .5 * f * f * mild * mix(.8, 1.2, h.y) * (1. - .75 * tS5[sp].w);
      fi = max(fi, f * mild);
    }
  }
  // darts (anthias: RF_SW3.z = dart length in body lengths, .w = mean seconds between darts; studio switch 32 = off):
  // a hovering fish swims out ~4 body lengths forward and a little up (0.8 s), makes a U-turn (banking, 0.6 s), swims
  // back head first (1.6 s) and makes a second U-turn to face the current again where it started (0.6 s).
  // Positions in the dart's own frame: Fd forward (the loop heading turned by psd), Sd its side, sg = turn direction.
  var dart = vec3f(0.); var act = 0.; var dph = 0.; var psi = 0.; var bank = 0.; var dbend = 0.; var busy = false;
  if (tS3[sp].z > 0. && (dis & 32) == 0) {
    let Pd = tS3[sp].w * mix(.6, 1.4, hs(s + .23));
    let cy = t / Pd + s * 3.1; let k = floor(cy); let u = fract(cy) * Pd;
    let D = tS3[sp].z * L * mix(.8, 1.2, hs(k * .37 + s));         // +-20%
    let psd = (hs(k * .71 + s * 1.3) - .5) * 1.1;                    // each dart in its own direction (+-30 degrees)
    let sg = select(-1., 1., hs(k * .53 + s * 2.9) > .5);
    let rU = 1. * L; let Hup = D * (.05 + .1 * hs(k * .19 + s));     // a slight rise only (3-8 degrees)
      // the dart (1.1 s: push, then glide); then calm, as a hovering fish swims: a slow, wide U-turn (1.8 s), back head
    // first at the species' cruising speed (cruiseBL, ~3.3 s for anthias), a slow U-turn to face the current (1.8 s)
    let vb = max(tS3[sp].y, .8) * L;
    let T1 = 1.1; let T2 = T1 + 1.8; let T3 = T2 + D / vb; let T4 = T3 + 1.8;
    let c0 = T0; let s0 = normalize(cross(vec3f(0., 1., 0.), c0));
    let Fd = c0 * cos(psd) + s0 * sin(psd); let Sd = -c0 * sin(psd) + s0 * cos(psd);
    var pl = vec3f(0.); var hy = 0.; var dist = 0.;
    if (u < T1) {                                               // out: the dart
      // a hard push (top speed in ~0.15 s), then a glide slowed by the water's drag: most of the way early, a slow coast
      // at the end (distance = 1 - exp(-6x), ramped in over the push, normalised to reach exactly D)
      let x = u / T1;
      let e = (1. - exp(-6. * x)) / (1. - exp(-6.)) * ss(0., .14, x) + (1. - ss(0., .14, x)) * x * x * 8.;
      pl = Fd * D * e; hy = Hup * e; psi = psd * ss(0., .2, u); dist = D * e;
      act = 1. - ss(.12, .35, x);                                  // strong beats only while pushing, then it glides
    } else if (u < T2) {                                        // first U-turn, slowing down
      let ph1 = RF_PI * ss(0., 1., (u - T1) / (T2 - T1));              // slow in, slow out
      pl = Fd * D + sg * Sd * rU * (1. - cos(ph1)) + Fd * rU * sin(ph1); hy = Hup;
      psi = psd + sg * ph1; bank = sg * .25 * sin(ph1); dbend = sg * .35 * sin(ph1); dist = D + rU * ph1;
    } else if (u < T3) {                                        // back head first, calmly (eased only at the ends)
      let x = (u - T2) / (T3 - T2); let e = mix(x, ss(0., 1., x), .35);
      pl = Fd * D * (1. - e) + 2. * sg * Sd * rU; hy = Hup * (1. - ss(0., 1., x));
      psi = psd + sg * RF_PI; dist = D + RF_PI * rU + D * e;
    } else if (u < T4) {                                        // second U-turn: facing the current again, back home
      let ph2 = RF_PI + RF_PI * ss(0., 1., (u - T3) / (T4 - T3));
      pl = sg * Sd * rU * (1. - cos(ph2)) + Fd * rU * sin(ph2);
      psi = psd + sg * ph2 - sg * TAU; bank = sg * .25 * sin(ph2 - RF_PI); dbend = sg * .35 * sin(ph2 - RF_PI);
      dist = 2. * D + RF_PI * rU + rU * (ph2 - RF_PI);
    } else {                                                    // settle back to the loop heading
      psi = psd * ss(T4 + .5, T4, u); dist = 2. * D + 2. * RF_PI * rU;
    }
    busy = u < T4 + .5;
    dart = pl + vec3f(0., hy, 0.);
    // tail beats from the distance swum: a whole number of extra beats per dart (no jump when the cycle restarts)
    let nb = max(1., round((2. * D + 2. * RF_PI * rU) / (L * .9)));
    dph = TAU * nb * dist / (2. * D + 2. * RF_PI * rU);
  }
  // fleeing: the head turns away from the predator (at most most of the way), the tail beats hard
  if (fi > 0. && length(flee.xz) > 1e-4) {
    // (turning by +psi turns the head toward -atan2 here: S = cross(up, T))
    let aT = atan2(T.z, T.x) - psi; let aF = atan2(flee.z, flee.x);
    var da = aF - aT; da -= TAU * floor((da + RF_PI) / TAU);
    psi -= da * sat(fi * 1.6) * .85;
    act = max(act, sat(fi * 1.5));
  }
  // fleeing a shark or marlin (REEF.oldSort, flight): fl4.xyz how far it has fled, fl4.w the way it faces (its turn +
  // 8 x (round(100 x how much that decides it) + 101 x round(100 x its tail beat))): it turns that way and beats its tail as hard
  // (fl4.w: its turn from the way it swims (+ to the left of it, as atan2), not wrapped: no flip when it heads straight
  // back)
  if (fl4.w != 0.) {
    let wq = floor((fl4.w + 4.) / 8.); let tq = floor(wq / 101.); let fw = (wq - tq * 101.) / 100.; let fr = fl4.w - wq * 8.;
    let da = fr + psi;
    psi -= da * sat(fw);
    act = max(act, tq / 100.);   // (how hard it beats its tail)
  }
  // plankton picks (coral-head clouds: RF_SW5.y = lunge in body lengths, .z = mean seconds between picks; studio switch
  // 32 with the darts): a gentle lunge forward (+-25 degrees aside, up to ~10 up) in 0.4 s, then it settles back facing
  // forward over 0.8 s, as hovering fish do; never during a dart
  if (tS5[sp].y > 0. && !busy && (dis & 32) == 0) {
    let Pp = tS5[sp].z * mix(.6, 1.4, hs(s + .61));
    let cyp = t / Pp + s * 5.3; let kp = floor(cyp); let up_ = fract(cyp) * Pp;
    if (up_ < 1.2) {
      let Dp = tS5[sp].y * L * mix(.7, 1.3, hs(kp * .43 + s));
      let yaw = (hs(kp * .29 + s * 1.7) - .5) * .9;
      let c0 = T0; let s0 = normalize(cross(vec3f(0., 1., 0.), c0));
      let dirp = normalize(c0 * cos(yaw) + s0 * sin(yaw) + vec3f(0., hs(kp * .83 + s) * .18, 0.));   // up to ~10 degrees up
      let ep = select(1. - ss(.4, 1.2, up_), (1. - exp(-6. * up_ / .4)) / (1. - exp(-6.)), up_ < .4);   // 0.4 s lunge, 0.8 s back
      dart += dirp * Dp * ep;
      act = max(act, .6 * (1. - ss(.1, .4, up_)));
      dph += TAU * ss(0., .4, up_);                               // one extra tail beat (a whole one: no jump)
      psi += yaw * .6 * ep;                                       // the head turns a little toward the snap
    }
  }
  // the heading during a dart: the loop heading turned by psi
  if (psi != 0.) { T = normalize(T * cos(psi) + S * sin(psi)); S = normalize(cross(vec3f(0., 1., 0.), T)); Up = cross(T, S); }
  // rolling: small and slow for slow hoverers (a few degrees), fuller banking for fast swimmers; banking in dart turns
  let rf = mix(.5, 1., ks);
  // flashing (RF_SW6.y = mean seconds between flashes, .z = roll angle; goatfish, scad): now and then a fish rolls
  // quickly onto its side (0.35 s) and back (0.65 s), showing its silver flank and belly to the light above: with the
  // mirror skin it catches Snell's window or the sun and flashes, as real jacks and goatfish do. Studio switch 4.
  var flr = 0.;
  if (RF_SW6[sp].y > 0.) {
    let Pf = RF_SW6[sp].y * mix(.6, 1.4, hs(s + .91));
    let cyf = t / Pf + s * 7.7; let kf = floor(cyf); let uf = fract(cyf) * Pf;
    if (uf < 1.) {
      let ef = select(1. - ss(.35, 1., uf), ss(0., .35, uf), uf < .35);
      flr = select(-1., 1., hs(kf * .61 + s) > .5) * RF_SW6[sp].z * mix(.7, 1.2, hs(kf * .37 + s)) * ef;
      act = max(act, .5 * (1. - ss(.1, .5, uf)));
    }
  }
  let rl = .32 * mix(.25, 1., ks) * sin(t * (.9 + h.x) * rf + s * 40.) * sin(t * .37 * rf + s * 17.) * kR + bank + flr * kR;
  let S2 = S * cos(rl) + Up * sin(rl); Up = Up * cos(rl) - S * sin(rl); S = S2;
  // swimming from the loop speed: pectoral rowing when slow, more body when fast, a gentle bend into the loop
  let v = select(select(abs(b.y) * R * osp, pt4.w / .82, onPath), abs(b.y) * R * RF_SW7[sp].y, orig);   // (on a path: its real speed; origMotion: the game's)
  let bt = tS2[sp].z > .5 && tS2[sp].z < 1.5;                // style 1: body-and-tail swimmer
  let pamp = select(clamp(.35 + v * 1.4, .3, 1.), .25, bt);
  let amp = select(.06 + .5 * sat((v - .45) / .6), .4 + .4 * sat((v - .5) / .8), bt);
  let amp2 = mix(amp, max(amp, .6), act);
  // tail beats: body-and-tail swimmers beat in step with their real speed: each beat carries them ~0.7 body lengths
  // (the stride of carangiform swimmers at cruising speed; the body wave then runs ~1.4 x faster than the fish, as in
  // real fish); v x 0.82 = the mean speed round the elliptic loop. Pectoral rowers keep the old rate.
  let fqB = max(.8, v * .82 / (max(L, .05) * .7));
  let fq = select(clamp(2. + v / max(L, .1) * .9, 2., 9.) * (.35 + .65 * amp), fqB, bt);
  let ph = t * TAU * fq + s * 50. + dph;
  let pph = t * TAU * (1.4 + v * 4.5) + s * 30.;
  let bend = clamp(-select(b.y * osp, pTurn, onPath) * .22 + dbend, -.7, .7);   // (into its turn: the loop's, or the path's)
  let sd = f32(sp) + fract(s * 7.13) * .999;
  let w = rfAnim(p, nn, sp, ph, amp2, bend, pph, pamp, 0., 1., sd, vk);
  // never closer to the surface than the species' minimum depth (RF_SW4.x, default 0.4 m), whatever the loop, the
  // school's spread or a dart: a soft ceiling on the fish's centre, so it levels off instead of hitting a flat line
  var c = P + off + dart + flee + fl4.xyz;
  let lim = -tS4[sp].x - L * .2;
  let xk = c.y - (lim - .25);
  if (xk > 0.) { c.y = lim - .25 * exp(-xk / .25); }            // eases in over the last 25 cm, never above lim
  let wpos = c + (T * w.l.x + Up * w.l.y + S * w.l.z) * L;
  o.cp = g.vp * vec4f(wpos, 1.);
  o.wp = wpos;
  o.n = T * w.n.x + Up * w.n.y + S * w.n.z;
  o.op = p; o.sd = sd; o.lt = shadow1(wpos); o.pt = f32(w.part); o.fw = w.fw; o.vk = vk;
  o.sc = select(0., 1. + floor(fract(s * 7.31) * 4.999), b.z < 0.);
  return o;
}
// The silver mirror of jacks, scads, sardines and fusiliers. Fish mirrors are stacks of guanine platelets that reflect
// most of the light at every angle (no dark centre, unlike glass), and the platelets stand nearly vertical whatever the
// curve of the body (Denton): the flank works like a vertical mirror. So the reflection follows the heading of the fish
// much more than the curve of its skin: seen side-on it shows the blue water behind (camouflage), and when the fish turns
// or rolls a little it catches Snell's window above or the sun and the whole side flashes. Each scale is a small facet
// tilted a little on its own, which breaks the flash into a glitter at close range.
fn rfMirror(p: vec3f, n: vec3f, V: vec3f, q: vec2f, z: f32, sky: f32, E: vec3f, sd: f32, fq: f32) -> vec3f {
  var nm = normalize(vec3f(n.x, n.y * .4, n.z));
  // scales in offset rows; each is a slightly domed facet with its own small tilt (fades out when the scales get smaller
  // than a pixel, fq = scales per pixel, so far fish don't sparkle with noise)
  let su = q * vec2f(150., 115.); let row = floor(su.y); let sx = su.x + row * .5;
  let cell = vec2f(floor(sx), row); let f2 = vec2f(fract(sx), fract(su.y)) - .5;
  let h = vec3f(hs(cell.x * .131 + cell.y * .717 + sd * 9.1), hs(cell.x * .373 + cell.y * .219 + sd * 3.7), hs(cell.x * .911 + cell.y * .557 + sd * 5.3));
  let near = ss(.7, .2, fq);
  nm = normalize(nm + ((h - .5) * .03 + vec3f(f2.x, f2.y, 0.) * .035) * near);   // (subtle: no tiled look on big fish)
  let rim = ss(.4, .56, length(f2 * vec2f(1., 1.15))) * near;
  let R = reflect(-V, nm);
  let L = g.sun.xyz;
  // the platelets are not perfectly aligned (about +-15 degrees): the reflection is a little blurred, and the blur reaches
  // the bright water above much more than the dark below, so the silver reads bright even seen side-on
  let Rb = normalize(R + vec3f(0., .5, 0.));
  var env = amb(p, Rb, sky, z) * 1.8 + side(p, R, 1., z) * .9;              // the water around: bright blue above, dim at the sides
  env += sunE(p.y, z) * ss(.35, .85, Rb.y) * 1.4;                           // Snell's window (the bright surface seen from below)
  env *= mix(.45, 1., ss(-.7, .1, R.y));                                    // the deep below is dark
  env += E * (pow(sat(dot(R, L)), 24.) * 2.5 + pow(sat(dot(R, L)), 260.) * 22.);   // the sun: a broad glow and a hard flash
  env += torch(p) * (pow(sat(dot(R, tdir(p))), 16.) * 2. + pow(sat(dot(R, tdir(p))), 120.) * 10.);
  let ndv = sat(dot(nm, V));
  let ir = .9 + .1 * cos(TAU * (vec3f(0., .33, .67) + ndv * 1.3 + sd * 2.));    // a faint thin-film tint (pink-green-blue)
  let gy = dot(env, vec3f(.3, .5, .2));
  return mix(env, vec3f(gy), .25) * ir * .9 * (1. - .05 * rim);      // a little less blue than the water it shows
}
// Look adjustments per species (REEF_SPECIES[k].look, made in the fish editor; neutral when absent): for the body, the
// fins, the eye and the painted strokes, mirror x / + , extra metal gain +, highlight x, sheen x, light through x,
// brightness x, saturation x. The strokes' are mixed into the body's by how much a stroke covers (rfSk). (The editor's
// live values: the strokes' after the eye and fin roots, rfEd[8], [9])
fn rfLookK(sp: i32, k: i32) -> vec4f { if (sp == RF_EDSP) { return rfEdV(select(k, k + 2, k >= 6)); } var t = RF_LOOK; return t[sp * 8 + k]; }
fn rfLook(sp: i32, part: i32, m0: RfMat) -> RfMat {
  var m = m0;
  let gi = select(select(1, 2, part == 6), 0, part == 0);
  var a = rfLookK(sp, gi * 2); var b = rfLookK(sp, gi * 2 + 1);
  if (part == 0 && rfSk > 0.) { a = mix(a, rfLookK(sp, 6), rfSk); b = mix(b, rfLookK(sp, 7), rfSk); }
  m.mir = sat(m.mir * a.x + a.y); m.mg = m.mg + a.z; m.spec = m.spec * a.w;
  m.sv = m.sv * b.x; m.tr = m.tr * b.y;
  let lu = dot(m.alb, vec3f(.3, .59, .11));
  m.alb = max(mix(vec3f(lu), m.alb, b.w) * b.z, vec3f(0.));
  return m;
}
// Filth (per species, the fish editor's Filth sliders: RF_FILTH; the editor's live values rfEd[10], [11]): the wear and
// dirt of a wild fish over its colours, as on the sharks and the marlin, so no two look fresh from the same mould. Four
// maps: 0 blotches (big uneven patches, darker and paler), 1 speckles (fine dark grains), 2 chaotic spots (dark and
// pale spots of every size, scattered unevenly), 3 scratches (faint pale streaks running roughly along the body); the
// type slider blends from one to the next, 4 all of them at once. Each fish its own: the maps shifted by its seed, and
// each side its own; with Variation its amount too. Sliders: (amount, type, scale, edges), (relief, tone, fins, -):
// edges, how wavy and ragged the patches' outlines are (the maps warped); relief, how bumpy the skin (the normal);
// tone -1 darker grime .. +1 paler wear; fins, how much of it on the fins. Dirt dulls the shine where it lies.
var<private> rfFN: vec3f;       // the filth's bump of the normal (fsReef adds it)
fn rfFilthK(sp: i32, k: i32) -> vec4f { if (sp == RF_EDSP) { return rfEdV(10 + k); } var t = RF_FILTH; return t[sp * 2 + k]; }
fn rfFilth(sp: i32, part: i32, q: vec2f, oz: f32, sd: f32, vk: f32, m0: RfMat) -> RfMat {
  var m = m0;
  let A = rfFilthK(sp, 0); let B = rfFilthK(sp, 1);
  // (the texture is read whatever the part, so it stays in uniform control flow)
  let off = vec2f(fract(sd * 7.31), fract(sd * 3.77)) * 9. + select(0., 4.3, oz < 0.);
  let p = q * vec2f(3., 3.6) * max(A.z, .05) + off;
  let w0 = textureSample(tD, sR, p * .45 + .31); let w1 = textureSample(tD, sR, p * 2.3 + .77);
  let pw = p + ((w0.rg - .5) * 1.4 + (w1.ba - .5) * .5) * A.w;                 // the warp: wavy, ragged outlines
  let n1 = textureSample(tD, sR, pw * .3); let n2 = textureSample(tD, sR, pw * 1.1 + 1.3);
  let n3 = textureSample(tD, sR, p * 4.2 + 2.9);
  let n4 = textureSample(tD, sR, vec2f(pw.x * .5, pw.y * 6.) + 5.1);
  if (part == 6) { rfFN = vec3f(0.); return m; }
  let k = RF_VAR * vk;                                                          // (each fish its own amount, with Variation)
  var am = A.x * max(0., 1. + k * .45 * rfGauss(fract(sd) * 113.7 + 21.3)) * select(1., B.z, part != 0);
  // the finest grains fade out where they would shimmer (a fish far off)
  let fine = ss(.6, .25, rfDq * 4.2 * 3.6 * max(A.z, .05) * 8.);
  let t = A.y; let all = ss(3.5, 4., t);
  let wk = vec4f(sat(1. - abs(t)), sat(1. - abs(t - 1.)), sat(1. - abs(t - 2.)), sat(1. - abs(t - 3.))) * (1. - all) + all * .65;
  // blotches: soft broad shading and patches with an outline
  let bl = n1.a + (n2.b - .5) * .5;
  var dk = (ss(.5, .62, bl) * .7 + sat(.5 - n2.a) * .5) * wk.x;
  var lt = ss(.42, .3, bl) * .6 * wk.x;
  // speckles: fine dark grains
  dk += ss(.66, .74, n3.a) * fine * wk.y;
  // chaotic spots: dark and pale, of every size, thicker in some places than others
  let cs = max(ss(.68, .72, n2.a + (n3.b - .5) * .25), ss(.74, .77, n3.b) * fine) * ss(.3, .55, n1.b + (w1.r - .5) * .4);
  dk += cs * select(.4, 1., n1.g > .5) * wk.z; lt += cs * select(.9, .2, n1.g > .5) * wk.z;
  // scratches: faint pale streaks along the body, here and there
  let sc = ss(.08, .0, abs(fract(n4.a * 3. + pw.y * .4) - .5)) * ss(.55, .75, n1.r) * fine;
  lt += sc * wk.w;
  let tn = B.y;
  dk = sat(dk * am * (1. - .7 * max(tn, 0.)) * (1. + .5 * max(-tn, 0.)));
  lt = sat(lt * am * (1. - .7 * max(-tn, 0.)) * (1. + .5 * max(tn, 0.)));
  m.alb = mix(m.alb, m.alb * vec3f(.5, .53, .45), dk);                        // grime: a little brown-green
  m.alb = mix(m.alb, m.alb * .55 + vec3f(.26, .26, .23), lt);                 // wear: pale and dull
  let du = sat(dk + lt);
  m.mir *= 1. - .6 * du; m.sv *= 1. - .5 * du; m.spec *= 1. - .45 * du;     // dirt dulls the shine
  rfFN = ((n2.rgb - .5) * .7 + (n3.gbr - .5) * .5 * fine) * B.x * .35 * (.4 + .6 * am) * select(1., B.z, part != 0);
  return m;
}
@fragment fn fsReef(i: RfO) -> @location(0) vec4f {
  if (denCut(i.wp)) { discard; }
  let L = g.sun.xyz;
  let V = normalize(g.cam.xyz - i.wp);
  let part = i32(floor(i.pt + .01));
  let sp = min(i32(floor(i.sd)), RF_N - 1);
  let sd = fract(i.sd);
  var n = normalize(i.n);
  if (dot(n, V) < 0. && part != 0) { n = -n; }
  let z = zone(i.wp);
  let vv = vol(i.wp);
  let q = i.op.xy;
  let fq = fwidth(q.x * 150.) + fwidth(q.y * 115.);
  rfDq = max(fwidth(q.x), fwidth(q.y)); rfOz = i.op.z;
  var tE = RF_EYE; var tT = RF_TAIL; var tPA = RF_PA;
  var e = tE[sp]; var tc = tT[sp]; var pc = tPA[sp].xy;
  if (sp == RF_EDSP) { e = rfEdV(6).xyz; tc = rfEdV(7).xy; pc = rfEdV(7).zw; } // (the studio's editor: the edited fish's eye and fin roots, live)
  rfEr = length(q - e.xy) / e.z; rfTailC = tc; rfPecC = pc;
  rfSk = 0.;
  { var t8 = RF_SW8; rfPV = RF_VAR * i.vk * t8[sp].y; }   // (how much its pattern is its own: rfPN)
  var m = rfMat(sp, part, q, sd, i.fw);
  if (i.sc > .5) { m = rfScar(i32(i.sc + .5), part, q, sd, m); }
  m = rfLook(sp, part, m);
  m.alb = rfIndAlb(m.alb, sd, part, i.vk, sp); // (each fish its own colours a little: rfIndAlb)
  m = rfFilth(sp, part, q, i.op.z, sd, i.vk, m);   // its wear and dirt (rfFilth)
  n = normalize(n + rfFN);
  let alb = m.alb;
  let E = sunE(i.wp.y, z) * i.lt;
  let ndl = dot(n, L);
  var c = alb * (E * (.25 + .75 * sat(ndl)) + amb(i.wp, n, vv.g, z) * 1.3);
  c += alb * E * sat(-ndl) * m.tr * .5;                                   // light through thin fins
  let lum = dot(E * .3 + amb(i.wp, n, vv.g, z), vec3f(.33, .5, .17));
  c += alb * lum * m.lift;                                                // vivid pigment (yellow, orange) stays bright and saturated under the blue light
  let H = normalize(V + L);
  c += E * (pow(sat(dot(n, H)), 30.) * 1.6 + pow(sat(dot(n, H)), 6.) * .2) * m.spec;
  c += vec3f(.3, .6, .7) * pow(1. - sat(dot(n, V)), 3.) * .25 * vv.g * deep(i.wp.y);
  let TE = torch(i.wp); let TL = tdir(i.wp);
  c += TE * (alb * sat(dot(n, TL)) + pow(sat(dot(n, normalize(V + TL))), 24.) * 1.2 * m.spec);
  if (m.sv > 0.) {
    // fine scales and the silvery sheen of the skin
    let su = q * vec2f(150., 110.); let row = floor(su.y); let sx = su.x + row * .5;
    let f2 = vec2f(fract(sx), fract(su.y)) - .5;
    let ns = normalize(n + vec3f(f2.x, f2.y, 0.) * .12);
    c = c * (1. - .4 * m.sv) + skin(i.wp, ns, V, z, vv.g, E, sd) * mix(vec3f(1.), alb, .45) * m.sv * 1.25 * (1. - .1 * ss(.3, .5, length(f2)));
  }
  if (m.mir > 0.) { c = c * (1. - m.mir) + rfMirror(i.wp, n, V, q, z, vv.g, E, sd, fq) * mix(vec3f(1.), alb, .3) * m.mir * (1. + m.mg); }
  if (part == 6) { c += (E + TE) * pow(sat(dot(n, normalize(V + L))), 80.) * 3.; }
  return vec4f(fin(fog(c, i.wp, z)).rgb, m.al);
}
`;
// ed (the studio's creature editor): the species being edited, its look, eye, fin roots and colours read live from the
// editor's values (rfEd, binding 13: declared by the studio page); otherwise -1 and nothing read
// REEF_VAR: how much each fish differs from its kind (rfInd), for the whole game: 1, or ?vary= in the address (0: all
// alike; 2, 3...: more, beyond nature, to see it), times each school's own (Behaviours: Fish differ). In the studio 0
// until Variation is ticked (the fish editor), so what is edited there is the species' own shape and colours
// Each species' individuals (the fish editor): its size, times what it was (1: as it is; the old size is the fixed
// reference), and how much its fish differ from one another, in shape, colours and size (1 the default, 0 all alike).
// RF_SW8.y carries the vary to the shader; the size is applied where each fish's size is drawn (reef/anim.js)
// the Filth sliders' defaults (every species not set otherwise: a moderate mix of all four maps)
const RF_FILTH_D = { amount: .34, type: 4, scale: 1, edges: .5, relief: .5, tone: 0, fins: .5 };
for (const S of REEF_SPECIES) S.indiv = { size: 1, vary: 1, ...(S.indiv || {}) };
// (a normal draw, mean 0, spread 1, cut off at 2.2 spreads, from two numbers 0-1)
const rfGaussJS = (u1, u2) => Math.max(-2.2, Math.min(2.2, Math.sqrt(-2 * Math.log(Math.max(u1, 1e-4))) * Math.cos(2 * Math.PI * u2)));
const REEF_VARQ = (() => { const m = (self.location?.search || '').match(/[?&]vary=([0-9.]+)/); return m ? Math.min(10, Math.max(0, +m[1])) : 1; })();
let REEF_VAR = self.STUDIO ? 0 : REEF_VARQ;
function reefWGSL(ed = -1) {
  const S = REEF_SPECIES, N = S.length, f = v => (+v).toFixed(5);
  const arr = (ty, list) => `array<${ty}, ${N}>(${list.join(', ')})`;
  const v2 = a => `vec2f(${f(a[0])}, ${f(a[1])})`, v3 = a => `vec3f(${f(a[0])}, ${f(a[1])}, ${f(a[2])})`, v4 = a => `vec4f(${a.map(f).join(', ')})`;
  const PR = S.map(s => REEF_GEO.pecRoot(s.geo));
  let w = `const RF_N: i32 = ${N};\n`;
  w += `const RF_PA = ${arr('vec3f', PR.map(p => v3(p.A)))};\n`;
  w += `const RF_PB = ${arr('vec3f', PR.map(p => v3(p.B)))};\n`;
  w += `const RF_EYE = ${arr('vec3f', S.map(s => v3([s.geo.eye.x, s.geo.eye.y, s.geo.eye.r])))};\n`;
  w += `const RF_TAIL = ${arr('vec2f', S.map(s => v2([s.geo.tail.root[0], (s.geo.tail.root[1] + s.geo.tail.root[2]) / 2])))};\n`;
  w += `const RF_SW1 = ${arr('vec4f', S.map(s => v4([s.swim.wave, s.swim.tail, s.swim.start, s.swim.pec])))};\n`;
  w += `const RF_SW3 = ${arr('vec4f', S.map(s => v4([s.oldSpeed ?? 1, s.cruiseBL ?? 0, s.dart ? s.dart.bl : 0, s.dart ? s.dart.every : 0])))};\n`;
  w += `const RF_SW4 = ${arr('vec4f', S.map(s => v4([s.minDepth ?? .4, s.pulse ? s.pulse.amp : 0, s.pulse ? s.pulse.period : 1, s.spread ?? 1])))};\n`;
  w += `const RF_SW5 = ${arr('vec4f', S.map(s => v4([s.spreadSmall ?? 0, s.picks ? s.picks.bl : 0, s.picks ? s.picks.every : 1, s.hide ?? 0])))};\n`;
  w += `const RF_SW6 = ${arr('vec4f', S.map(s => v4([s.riseScale ?? 1, s.flash ? s.flash.every : 0, s.flash ? s.flash.ang : 0, s.reefBand ? 1 : 0])))};\n`;
  w += `const RF_SW7 = ${arr('vec4f', S.map(s => v4([s.origMotion ? 1 : 0, s.origMotion ? s.origMotion.speed ?? 1 : 1, s.origMotion ? s.origMotion.bob ?? 1 : 1, s.origMotion ? s.origMotion.bobSpeed ?? 1 : 1])))};\n`;
  w += `const RF_SW8 = ${arr('vec4f', S.map(s => v4([s.origMotion ? s.origMotion.fishBob ?? 1 : 1, s.indiv ? s.indiv.vary : 1, 0, 0])))};\n`;
  w += `const RF_SW2 = ${arr('vec4f', S.map(s => v4([s.swim.ripple, s.swim.fold, s.swim.style, s.oldScale ?? 1])))};\n`;
  // look adjustments (fish editor): body / fins / eye / strokes, 2 vec4 each: (mirror x, mirror +, metal +, highlight x),
  // (sheen x, light through x, brightness x, saturation x); the strokes' are the body's until set
  const LK = g => { const o = { mir: 1, mirAdd: 0, metal: 0, spec: 1, sheen: 1, through: 1, bright: 1, sat: 1, ...(g || {}) }; return [v4([o.mir, o.mirAdd, o.metal, o.spec]), v4([o.sheen, o.through, o.bright, o.sat])]; };
  w += `const RF_LOOK = array<vec4f, ${N * 8}>(${S.map(s => { const L = s.look || {}; return [L.body, L.fins, L.eye, L.strokes || L.body].map(LK).flat(); }).flat().join(', ')});\n`;
  // filth (fish editor: look.filth): (amount, type, scale, edges), (relief, tone, fins, 0); RF_FILTH_D its defaults
  const FL = (o) => { o = { ...RF_FILTH_D, ...(o || {}) }; return [v4([o.amount, o.type, o.scale, o.edges]), v4([o.relief, o.tone, o.fins, 0])]; };
  w += `const RF_FILTH = array<vec4f, ${N * 2}>(${S.map(s => FL((s.look || {}).filth)).flat().join(', ')});\n`;
  w += `const RF_VAR: f32 = ${(+REEF_VAR || 0).toFixed(3)};\n`; // (each fish a little different: rfInd, rfIndAlb)
  w += `const RF_EDSP: i32 = ${ed};\nfn rfEdV(k: i32) -> vec4f { ${ed >= 0 ? 'return rfEd[k];' : 'return vec4f(0.);'} }\n`;
  w += REEF_CORE_WGSL + '\n';
  for (const s of S) w += s.wgsl + '\n';
  w += 'fn rfMat(sp: i32, part: i32, q: vec2f, sd: f32, fw: f32) -> RfMat {\n';
  S.forEach((s, k) => { if (k) w += `  if (sp == ${k}) { return rf_${s.id}(part, q, sd, fw); }\n`; });
  w += `  return rf_${S[0].id}(part, q, sd, fw);\n}\n`;
  return w;
}
/* ==== END REEF FISH: SHADER TEXT (JS) ==== */
