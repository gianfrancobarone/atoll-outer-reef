// ---- species: blue-green chromis (Chromis viridis) + black-axil chromis (Chromis atripectoralis) ----
// Outlines traced on a reference side view; thickness from a front 3/4 view. Replaces the old blue fish (kind 3): its
// small groups hovering over the lagoon rock (and its big school, which the plan gives to the bigeye scad later).
// The two species look almost the same (the black-axil one has a black spot at the base of the pectoral fin) and
// often hover together over the same coral head, so clouds are mixed: about 1 in 4 is a black-axil chromis.
// Clouds hover close above a coral head picking plankton: they drift slowly (half the old loop speed) and never graze.
{
  const geo = {
    top: [[.5, .0088], [.4802, .0441], [.4361, .0991], [.37, .1487], [.293, .1817], [.2159, .1949], [.1167, .1839], [.0066, .1564], [-.1035, .1233],
      [-.1916, .0903], [-.2687, .0463]],
    bot: [[.5, -.0132], [.4692, -.0551], [.4031, -.0991], [.315, -.1432], [.2269, -.1674], [.1167, -.174], [.0066, -.1564], [-.0815, -.1344], [-.1696, -.1013],
      [-.2357, -.0771], [-.2709, -.0606]],
    wid: [[-.27, .014], [-.2, .022], [-.1, .04], [.05, .058], [.2, .068], [.32, .064], [.42, .05], [.48, .032], [.5, .015]],
    lens: 1.05,
    dorsal: { edge: [[.2159, .1949], [.1718, .2511], [.1222, .2775], [.0507, .2511], [-.0374, .2181], [-.1256, .196], [-.2137, .1784], [-.2687, .163], [-.2841, .1233],
      [-.2709, .0716]], spines: [.45, 12, .22] },
    anal: { edge: [[.0011, -.1597], [-.0264, -.185], [-.1035, -.1872], [-.1806, -.174], [-.2247, -.1344], [-.2302, -.0936]], spines: [.15, 2, .2] },
    tail: { root: [-.262, .046, -.06], edge: [[-.5, .1564], [-.4119, .0771], [-.3403, .0055], [-.4119, -.0661], [-.4449, -.1377]] },
    pec: { A: [.2159, -.0419], B: [.2115, -.0826], edge: [[.1167, -.0606], [.12, -.11], [.1608, -.1432]], tilt: .22 },
    pel: { A: [.2269, -.174], B: [.196, -.1817], edge: [[.0727, -.3194], [.1, -.28], [.13, -.24]], spread: .035 },
    eye: { x: .3899, y: .011, r: .0363 },
  };
  const swim = { wave: 1., tail: .1, start: .25, pec: 1., ripple: .008, fold: .05, style: 0 };
  const beh = { type: 'roamer', size: [.075, .1], group: [15, 60], radius: 1.5, cruise: .12, graze: .2, flee: 1., spacing: 1.6, depth: [1, 15], peck: false };
  // a coral-head cloud (REEF_BEHAVIOURS.coralCloud): the tightest and lowest, 0.15-0.8 m over its branching coral
  const CHR_CLOUD = { behaviour: 'coralCloud', reefBand: [.15, .8], spreadSmall: .35, cruiseBL: .7, picks: { every: 150 }, hide: 1 };
  REEF_SPECIES.push(reefBehave({ ...CHR_CLOUD, id: 'chromis', name: 'Blue-green chromis', old: [{ kind: 3, small: true }], oldScale: .6, oldSpeed: .5, geo, swim, beh, wgsl: /*wgsl*/`
// blue-green chromis: iridescent apple-green to turquoise above, pale sky-blue below, a blue glow along the head and
// the edges; clear bluish fins with a greenish dorsal; big dark eye in a pale ring. Strong shimmer (shifts with the angle).
fn rfChromisBody(q: vec2f, sd: f32, n: f32) -> vec3f {
  var alb = mix(vec3f(.5, .8, 1.), vec3f(.18, .95, .72), ss(-.08, .05, q.y));        // sky blue below, green above
  alb = mix(alb, vec3f(.2, .6, 1.), ss(.12, .19, q.y + .03 * sin(q.x * 9.)) * .6);     // blue along the back
  alb = mix(alb, vec3f(.25, .55, 1.), ss(.3, .45, q.x) * .55);                          // bluish head
  // scale rows catch the light: brighter edges
  let su = q * vec2f(70., 52.); let row = floor(su.y); let sx = su.x + row * .5;
  let f2 = vec2f(fract(sx), fract(su.y)) - .5;
  alb *= .9 + .18 * ss(.25, .45, max(abs(f2.x), abs(f2.y))) * ss(.33, .2, q.x);
  return alb * (.94 + .12 * sd) * (.97 + .06 * n);
}
fn rf_chromis(part: i32, q: vec2f, sd: f32, fw: f32) -> RfMat {
  var m: RfMat; m.al = 1.; m.spec = 1.5; m.lift = 2.;
  if (part == 0) {
    let gl = rfGill(q, vec2f(.3318, .1413), vec2f(.2955, -.0253), vec2f(.3246, -.1103));   // the gill cover's edge: a faint darker line (a starting point: set it in the studio)
    m.alb = rfLips(rfChromisBody(q, sd, 0.) * (1. - .22 * ss(.006, .0015, abs(gl.x)) * gl.y), q, vec2f(.5, -.002), vec2f(.468, -.016), .002, .011, vec3f(.4, .58, .62)); m.sv = .4;
  } else if (part == 6) {
    m.alb = rfEye(q, vec3f(.4, .55, .55), vec3f(.75, .85, .85)); m.spec = 2.;
  } else {
    let ray = rfRay(part, q);
    var fc = vec3f(.6, .8, .95);
    if (part == 1) { fc = mix(vec3f(.3, .8, .75), vec3f(.4, .6, 1.), fw); }
    if (part == 3) { fc = vec3f(.45, .75, .95); }
    m.alb = fc * (.85 + .15 * ray);
    m.al = mix(.8, .4, fw * fw) * (.85 + .15 * ray);
    m.tr = .7; m.spec = .5; m.lift = 1.2;
  }
  return m;
}
` }));
  REEF_SPECIES.push(reefBehave({ ...CHR_CLOUD, id: 'chromisBA', name: 'Black-axil chromis', variantOf: 'chromis', share: .25, old: [{ kind: 3, small: true }], oldScale: .6, oldSpeed: .5,
    geo, swim, beh, wgsl: /*wgsl*/`
// black-axil chromis: the same as the blue-green chromis, a little bluer, with a black spot at the pectoral fin base
fn rf_chromisBA(part: i32, q: vec2f, sd: f32, fw: f32) -> RfMat {
  var m = rf_chromis(part, q, sd, fw);
  if (part == 0) {
    m.alb = mix(m.alb, m.alb * vec3f(.8, .95, 1.1), .5);
    let sp = length((q - vec2f(.2214, -.0496)) * vec2f(1.8, 1.));
    m.alb = mix(m.alb, vec3f(.02, .03, .05), ss(.022, .014, sp));
    m.sv *= 1. - ss(.022, .014, sp);
  }
  return m;
}
` }));
}
