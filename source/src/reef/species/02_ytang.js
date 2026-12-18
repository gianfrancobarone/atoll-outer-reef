// ---- species: yellow tang (Zebrasoma flavescens) ----
// Outlines traced on a reference side view (3D model), thickness from views from above and the front. Replaces the old
// yellow reef fish (kind 1).
REEF_SPECIES.push({
  id: 'yellowTang', name: 'Yellow tang', cruiseBL: 1.2,
  // replaces the small groups of the old yellow fish (kind 1) on lagoon rock; its big school goes to another species.
  // Real yellow tangs grow to 15-20 cm: 0.75 of the old size.
  old: [{ kind: 1, small: true }], oldScale: .75,
  geo: {
    top: [[-.3319, .0539], [-.3019, .0668], [-.2454, .0542], [-.2183, .0709], [-.1108, .1649], [.018, .2165], [.1469, .2423], [.2749, .2175], [.3144, .1933], [.3723, .1418],
      [.419, .0743], [.4468, .0236], [.4675, .0015], [.504, -.0244], [.5119, -.0268], [.517, -.0296], [.5233, -.0398]],
    bot: [[-.3531, 0], [-.3338, -.0018], [-.3041, -.018], [-.2217, -.0161], [-.1184, -.1138], [.018, -.2036], [.1082, -.2165], [.2058, -.1944], [.3068, -.1566], [.3808, -.1112],
      [.4621, -.0795], [.5062, -.0797], [.5195, -.0656]],
    wid: [[-.3531, .008], [-.3, .012], [-.2, .02], [-.05, .03], [.1, .037], [.2, .04], [.3, .038], [.38, .03], [.44, .02], [.5, .008]],
    lens: 1.25,
    dorsal: { edge: [[.2867, .2169], [.2023, .3073], [.1623, .324], [.0488, .3554], [-.0551, .3361], [-.1268, .3027], [-.2145, .2395], [-.2976, .1213], [-.2792, .0717], [-.226, .0636]], spines: [.08, 3, .1] },
    anal: { edge: [[.1211, -.2191], [.0567, -.2577], [-.0464, -.2732], [-.1495, -.2474], [-.2268, -.1701], [-.2896, -.1012], [-.293, -.0561], [-.2593, -.0127]], spines: [.1, 3, .15] },
    tail: { root: [-.2875, .0646, -.0233], edge: [[-.4361, .1725], [-.4587, .1825], [-.4702, .1818], [-.4934, .1489], [-.5013, .1174], [-.5125, .0607], [-.5115, -.0192], [-.4848, -.1138], [-.461, -.1401], [-.4314, -.1381]] },
    pec: { A: [.2615, -.0582], B: [.2456, -.1042], edge: [[.0907, .0503], [.111, -.0859], [.1604, -.1314]], tilt: .2 },
    pel: { A: [.1959, -.1933], B: [.1534, -.2036], edge: [[.0825, -.2642], [.115, -.24], [.14, -.215]], spread: .03 },
    eye: { x: .3659, y: .0603, r: .0299, pupil: .52, dome: .465 },   // pupil: as in its eye call; dome: how far it bulges
    mouth: { tip: [.5214, -.0453], corner: [.4911, -.0547], bend: .0072, th: .0113, lip: 0 },   // as in its rfLips call
    gill: { top: [.2501, -.0037], bow: [.2786, -.0513], bot: [.3503, -.1019] },   // as in its rfGill call
    sect: [   // the cross-section stations (front view)
      { x: -.2638, p: [[.4204, .866], [.8354, .5], [1, 0], [.8354, -.5], [.4204, -.866]] },
      { x: -.119, p: [[.4204, .866], [.8354, .5], [1, 0], [.8354, -.5], [.4204, -.866]] },
      { x: .0938, p: [[.4204, .866], [.8354, .5], [1.1739, -.0047], [.9224, -.5], [.4204, -.866]] },
      { x: .3066, p: [[.4204, .866], [.8354, .5], [1, 0], [.8354, -.5], [.4204, -.866]] },
      { x: .4514, p: [[.4204, .866], [.8354, .5], [1, 0], [.8354, -.5], [.4204, -.866]] },
    ],
  },
  swim: { wave: .9, tail: .12, start: .3, pec: 1.05, ripple: .012, fold: .06, style: 0 },
  beh: { type: 'roamer', size: [.13, .2], group: [10, 40], radius: 4, cruise: .38, graze: .35, flee: 2.6, spacing: 1.2, depth: [1, 12] },
  // the look sliders (RF_LOOK; what is left out is at its default)
  look: { body: { spec: .67, sheen: 1.22, through: 1.74, bright: .82, sat: 2.89 } },
  wgsl: /*wgsl*/`
// yellow tang: bright lemon yellow all over (a touch warmer on the back, paler on the belly), a white scalpel spine on
// the tail base, an orange-brown eye in a yellow ring; fins yellow with fine rays, a little see-through at the edges
fn rf_yellowTang(part: i32, q: vec2f, sd: f32, fw: f32) -> RfMat {
  var m: RfMat; m.al = 1.; m.spec = 1.2; m.lift = 2.2;
  if (part == 0) {
    var alb = mix(vec3f(1., .8, .03), vec3f(.97, .68, .02), ss(.0, .22, q.y));
    alb = mix(alb, vec3f(1., .88, .25), ss(-.08, -.2, q.y));
    alb *= .94 + .12 * sd;
    // faint mottling and the lateral line
    alb *= 1. - .05 * ss(.004, .0, abs(q.y - (.16 - (.3 - q.x) * .18))) * ss(.3, .2, q.x) * ss(-.3, -.2, q.x);
    // white scalpel spine (in its groove) on the tail base
    let sp = length((q - vec2f(-.2887, .009)) * vec2f(1., 2.6));
    alb = mix(alb, vec3f(.96, .96, .92), ss(.016, .011, sp));
    alb = mix(alb, vec3f(.55, .45, .1), ss(.0035, .0, abs(sp - .017)) * .5);
    let gl = rfGill(q, vec2f(.2501, -.0037), vec2f(.2786, -.0513), vec2f(.3503, -.1019));   // the gill cover's edge (a faint darker line)
    alb *= 1. - .22 * ss(.006, .0015, abs(gl.x)) * gl.y;
    alb = rfLips(alb, q, vec2f(.5214, -.0453), vec2f(.4911, -.0547), .0072, .0113, vec3f(.78, .62, .071));   // mouth and lips
    m.alb = alb;
    m.sv = .42 * ss(-.36, -.3, q.x);
    m.spec = 1.7;
  } else if (part == 6) {
    m.alb = rfEyeP(q, vec3f(.506, .239, .612), vec3f(.973, .894, .361), .52);
  } else {
    let ray = rfRay(part, q);
    var fc = vec3f(1., .78, .05);
    if (part == 3) { fc = vec3f(1., .76, .06); } else if (part == 4) { fc = vec3f(1., .72, .1); }
    m.alb = fc * (.86 + .14 * ray) * (.95 + .1 * sd);
    m.al = mix(.95, .6, fw * fw) * (.85 + .15 * ray);
    m.tr = .7; m.spec = .5; m.lift = 1.8;
  }
  return m;
}
`,
});
