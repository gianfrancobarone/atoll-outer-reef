// ---- species: yellow tang (Zebrasoma flavescens) ----
// Outlines traced on a reference side view (3D model), thickness from views from above and the front. Replaces the old
// yellow reef fish (kind 1).
REEF_SPECIES.push({
  id: 'yellowTang', name: 'Yellow tang', cruiseBL: 1.2,
  // replaces the small groups of the old yellow fish (kind 1) on lagoon rock; its big school goes to another species.
  // Real yellow tangs grow to 15-20 cm: 0.75 of the old size.
  old: [{ kind: 1, small: true }], oldScale: .75,
  geo: {
    top: [[.5, -.0825], [.4897, -.0644], [.4562, -.0129], [.4111, .067], [.366, .1366], [.3144, .1933], [.2603, .2242], [.1469, .2423], [.018, .2165], [-.1108, .1649],
      [-.2268, .1031], [-.2912, .0644], [-.3273, .0464], [-.3531, .0412]],
    bot: [[.5, -.0954], [.4626, -.1082], [.3918, -.134], [.3144, -.1649], [.2113, -.1985], [.1082, -.2165], [.018, -.2036], [-.1108, -.1443], [-.2268, -.067],
      [-.3041, -.018], [-.3363, -.0026], [-.3531, 0]],
    wid: [[-.3531, .008], [-.3, .012], [-.2, .02], [-.05, .03], [.1, .037], [.2, .04], [.3, .038], [.38, .03], [.44, .02], [.5, .008]],
    lens: 1.25,
    dorsal: { edge: [[.2603, .2242], [.1727, .2938], [.0567, .3428], [-.0851, .3582], [-.1753, .3376], [-.2397, .2706], [-.2732, .1675], [-.2887, .0902], [-.2938, .0619]], spines: [.08, 3, .1] },
    anal: { edge: [[.1211, -.2191], [.0567, -.2577], [-.0464, -.2732], [-.1495, -.2474], [-.2268, -.1701], [-.2758, -.0902], [-.3041, -.0258]], spines: [.1, 3, .15] },
    tail: { root: [-.345, .045, -.006], edge: [[-.4588, .1353], [-.49, .09], [-.5, .045], [-.4948, -.0129], [-.433, -.0876]] },
    pec: { A: [.1856, -.0258], B: [.1959, -.0773], edge: [[.0541, .0696], [.062, -.01], [.0825, -.0928]], tilt: .2 },
    pel: { A: [.1959, -.1933], B: [.1534, -.2036], edge: [[.0825, -.2642], [.115, -.24], [.14, -.215]], spread: .03 },
    eye: { x: .3531, y: .0451, r: .0387 },
  },
  swim: { wave: .9, tail: .12, start: .3, pec: 1.05, ripple: .012, fold: .06, style: 0 },
  beh: { type: 'roamer', size: [.13, .2], group: [10, 40], radius: 4, cruise: .38, graze: .35, flee: 2.6, spacing: 1.2, depth: [1, 12] },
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
    let gl = rfGill(q, vec2f(.2912, .1767), vec2f(.2525, .0064), vec2f(.2834, -.1373));   // the gill cover's edge: a faint darker line (a starting point: set it in the studio)
    alb *= 1. - .22 * ss(.006, .0015, abs(gl.x)) * gl.y;
    alb = rfLips(alb, q, vec2f(0.5, -0.089), vec2f(0.475, -0.094), 0.0, 0.011, vec3f(0.78, 0.62, 0.07));   // mouth and lips
    m.alb = alb;
    m.sv = .42 * ss(-.36, -.3, q.x);
    m.spec = 1.7;
  } else if (part == 6) {
    m.alb = rfEye(q, vec3f(.45, .18, .04), vec3f(.95, .55, .12));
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
