// ---- species: blue-green chromis (Chromis viridis) + black-axil chromis (Chromis atripectoralis) ----
// Outlines traced on a reference side view; thickness from a front 3/4 view. Replaces the old blue fish (kind 3): its
// small groups hovering over the lagoon rock (and its big school, which the plan gives to the bigeye scad later).
// The two species look almost the same (the black-axil one has a black spot at the base of the pectoral fin) and
// often hover together over the same coral head, so clouds are mixed: about 1 in 4 is a black-axil chromis.
// Clouds hover close above a coral head picking plankton: they drift slowly (half the old loop speed) and never graze.
{
  // set in the fish editor (the black-axil chromis shares it)
  const geo = {
    top: [[-.2595, -.0089], [-.1879, .0232], [-.1026, .0838], [-.01, .1325], [.1029, .1637], [.1966, .182], [.2414, .1757], [.3428, .1369], [.4147, .0878], [.4755, .0371],
      [.5, .0088]],
    bot: [[-.2709, -.0606], [-.2587, -.1042], [-.1687, -.1252], [-.0907, -.1739], [.0056, -.2098], [.1313, -.205], [.2508, -.1978], [.3454, -.1579], [.4169, -.1092], [.4692, -.0551],
      [.498, -.014]],
    wid: [[-.27, .014], [-.2, .022], [-.1, .04], [.05, .058], [.2, .068], [.32, .064], [.42, .05], [.48, .032], [.5, .015]],
    lens: 1.05,
    dorsal: { edge: [[.2159, .1812], [.1461, .2357], [.0948, .2655], [.0507, .2511], [-.0323, .1976], [-.1678, .1209], [-.2359, .1459], [-.3027, .1277], [-.297, .0917], [-.2719, .0279], [-.1943, .0236]], spines: [.45, 12, .22] },
    anal: { edge: [[-.0007, -.2066], [-.043, -.2135], [-.1247, -.2203], [-.2018, -.2135], [-.2403, -.1703], [-.2293, -.124]], spines: [.15, 2, .2] },
    tail: { root: [-.2593, -.0092, -.1094], edge: [[-.5092, .0948], [-.4202, .0284], [-.3679, -.0672], [-.3843, -.102], [-.444, -.2048]] },
    pec: { A: [.2193, -.0736], B: [.2217, -.1177], edge: [[.1359, -.0301], [.0985, -.1157], [.154, -.1692]], tilt: .22 },
    pel: { A: [.2246, -.2], B: [.196, -.1817], edge: [[.0772, -.359], [.083, -.2755], [.1085, -.2276]], spread: .035 },
    eye: { x: .3899, y: .011, r: .0363, pupil: .44, dome: .22 },   // pupil: as in its eye call; dome: how far it bulges
    gill: { top: [.2786, .035], bow: [.2536, -.0491], bot: [.3506, -.1273] },   // as in its rfGill call
    strokes: [{ pts: [[-.259, -.0191], [-.0341, .1157], [.1236, .1569], [.2613, .167], [.4573, .0602]], w: .06, taper: 1, soft: .59, op: .58, col: [.102, .373, .706] }],   // as in its rfStroke calls
  };
  const swim = { wave: 1., tail: .1, start: .25, pec: 1., ripple: .008, fold: .05, style: 0 };
  const beh = { type: 'roamer', size: [.075, .1], group: [15, 60], radius: 1.5, cruise: .12, graze: .2, flee: 1., spacing: 1.6, depth: [1, 15], peck: false };
  // a coral-head cloud (REEF_BEHAVIOURS.coralCloud): the tightest and lowest, 0.15-0.8 m over its branching coral
  const CHR_CLOUD = { behaviour: 'coralCloud', reefBand: [.15, .8], spreadSmall: .35, cruiseBL: .7, picks: { every: 150 }, hide: 1 };
  REEF_SPECIES.push(reefBehave({ ...CHR_CLOUD, id: 'chromis', name: 'Blue-green chromis', old: [{ kind: 3, small: true }], oldScale: .6, oldSpeed: .5, geo, swim, beh, look: { body: { metal: .24, through: 1.66, bright: .75, sat: 2.95 }, eye: { bright: .81, sat: 1.54 }, strokes: { spec: .4, sheen: .24, through: 2.23, bright: .25, sat: 2.87 } },
    wgsl: /*wgsl*/`
// blue-green chromis: iridescent apple-green to turquoise above, pale sky-blue below, a blue glow along the head and
// the edges; clear bluish fins with a greenish dorsal; big dark eye in a pale ring. Strong shimmer (shifts with the angle).
fn rfChromisBody(q: vec2f, sd: f32, n: f32) -> vec3f {
  var alb = mix(vec3f(.5, .8, 1.), vec3f(.18, .761, .494), ss(-.08, .05, q.y));        // sky blue below, green above
  // blue along the back (each fish's own, rfPN: its edge higher or lower, its wave shifted)
  let bb = .01 * rfPN(sd, 1.);
  alb = mix(alb, vec3f(.2, .6, 1.), ss(.12 + bb, .19 + bb, q.y + .03 * sin(q.x * 9. + 1.5 * rfPN(sd, 2.))) * .6);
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
    let gl = rfGill(q, vec2f(.2786, .035), vec2f(.2536, -.0491), vec2f(.3506, -.1273));   // the gill cover's edge (a faint darker line)
    m.alb = rfLips(rfChromisBody(q, sd, 0.) * (1. - .22 * ss(.006, .0015, abs(gl.x)) * gl.y), q, vec2f(.5, -.002), vec2f(.468, -.016), .002, .011, vec3f(.208, .518, .894)); m.sv = .4;
    m.alb = rfStroke(m.alb, q, array(vec2f(-.259, -.0191), vec2f(-.0341, .1157), vec2f(.1236, .1569), vec2f(.2613, .167), vec2f(.4573, .0602), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.)), 5, .06, 1., .59, .58, vec3f(.102, .373, .706));   // stroke 1
  } else if (part == 6) {
    m.alb = rfEye(q, vec3f(.4, .55, .55), vec3f(.75, .85, .85)); m.spec = 2.;
  } else {
    let ray = rfRay(part, q);
    var fc = vec3f(.6, .8, .95);
    if (part == 1) { fc = mix(vec3f(.102, .373, .706), vec3f(.4, .6, 1.), fw); }
    if (part == 3) { fc = vec3f(.11, .443, .847); }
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
    let sp = length((q - vec2f(.2248, -.0813)) * vec2f(1.8, 1.)) / max(.3, 1. + .15 * rfPN(sd, 4.));   // (at the pectoral fin's base, moved with it; its size each fish's own)
    m.alb = mix(m.alb, vec3f(.02, .03, .05), ss(.022, .014, sp));
    m.sv *= 1. - ss(.022, .014, sp);
  }
  return m;
}
` }));
}
