// ---- species: yellow-and-blueback fusilier / blue and gold fusilier (Caesio teres) ----
// Outlines traced on a reference drawing (side view), colours from underwater and studio photos. Replaces three big
// old schools on the outer reef: (129.5, -27) 700 fish at 6 m, (-96, 96) 500 at 12 m, (-128, -30) 380 at 20 m.
// Fusiliers feed on plankton in big fast schools in mid-water along the reef; they never graze on the rock and swim
// with the body and tail (not by rowing with the pectoral fins). Up to 40 cm, commonly about 27 cm.
REEF_SPECIES.push({
  id: 'fusilier', name: 'Blue-and-gold fusilier', cruiseBL: 3.5,   // fast plankton-picking schools
  old: [{ at: [129.5, -27] }, { at: [-96, 96] }, { at: [-128, -30] }], oldScale: 1.1,
  geo: {
    top: [[.4974, -.0245], [.4782, .0175], [.4345, .0655], [.3734, .1048], [.3035, .131], [.2249, .1467], [.1376, .1502], [.0415, .1441], [-.0459, .1266],
      [-.1332, .0961], [-.2031, .0655], [-.238, .0541], [-.2598, .048]],
    bot: [[.4974, -.0419], [.4694, -.0699], [.417, -.0961], [.3384, -.1179], [.2424, -.1293], [.1376, -.131], [.0415, -.1223], [-.0371, -.1004], [-.0983, -.0699],
      [-.1594, -.0349], [-.2118, -.0087], [-.2598, .0044]],
    wid: [[-.26, .012], [-.2, .02], [-.1, .04], [.05, .06], [.2, .068], [.32, .062], [.42, .045], [.48, .028], [.5, .012]],
    lens: 1.,
    dorsal: { edge: [[.2686, .138], [.2424, .1834], [.1987, .214], [.1638, .2402], [.1201, .2227], [.0764, .2114], [.0066, .1991], [-.0633, .1834], [-.1157, .1485],
      [-.1681, .1135], [-.2031, .0716]], spines: [.45, 10, .25] },
    anal: { edge: [[-.0328, -.1118], [-.0721, -.1354], [-.1245, -.1397], [-.1769, -.083], [-.2249, -.0245]], spines: [.2, 3, .2] },
    tail: { root: [-.252, .05, .002], edge: [[-.5, .1153], [-.4127, .0524], [-.3515, -.0087], [-.4127, -.0873], [-.4913, -.1528]] },
    pec: { A: [.2686, -.0419], B: [.2598, -.0629], edge: [[.024, .0245], [.1201, -.0262], [.1987, -.0568]], tilt: .15 },
    pel: { A: [.2424, -.1153], B: [.2057, -.1205], edge: [[.1288, -.131], [.15, -.128], [.17, -.124]], spread: .03 },
    eye: { x: .4275, y: -.0044, r: .0288 },
  },
  swim: { wave: .85, tail: .1, start: .2, pec: .45, ripple: .005, fold: .04, style: 1 },
  beh: { type: 'roamer', size: [.22, .3], group: [40, 120], radius: 6, cruise: .6, graze: .4, flee: 3, spacing: 1.2, depth: [5, 40], peck: false },
  wgsl: /*wgsl*/`
// blue-and-gold fusilier: electric blue-violet head and front back, a brilliant yellow saddle over the rear back running
// into the yellow tail, pearly white-lilac below, a black spot at the top of the pectoral base, a dotted lateral line, a
// big silver-ringed eye; fins: dorsal yellow behind / bluish in front, pectoral clear, pelvic and anal white.
// Iridescent: the blue and the silver shimmer as the fish turns.
fn rf_fusilier(part: i32, q: vec2f, sd: f32, fw: f32) -> RfMat {
  var m: RfMat; m.al = 1.; m.spec = 1.4; m.lift = 1.1;
  // the yellow saddle: above a line from the dorsal front (x .2, y .14) down to the tail base (x -.26, y .015)
  // (each fish's own, rfPN: the line a little higher or lower, steeper or flatter, its wave stronger or weaker)
  let yl = mix(.015 + .005 * rfPN(sd, 1.), .14 + .008 * rfPN(sd, 2.), sat((q.x + .26) / .46)) + .012 * max(.2, 1. + .3 * rfPN(sd, 3.)) * sin(q.x * 40. + sd * 7.);
  let yel = ss(yl - .012, yl + .008, q.y) * ss(.24, .16, q.x);
  if (part == 0) {
    var alb = mix(vec3f(.88, .87, .96), vec3f(.12, .45, 1.), ss(-.05, .02, q.y));   // white-lilac below, blue above
    alb = mix(alb, vec3f(.25, .38, 1.), ss(.3, .45, q.x) * ss(-.03, .05, q.y));       // a touch of violet on the head
    alb = mix(alb, vec3f(.3, .75, .65), ss(.03, .0, abs(q.y - yl + .01)) * .5);        // green edge of the saddle
    alb = mix(alb, vec3f(1., .82, .05), yel);
    alb = mix(alb, vec3f(1., .82, .05), ss(-.2, -.26, q.x) * ss(-.03, .02, q.y));      // tail base yellow
    // dotted lateral line, black spot at the pectoral base, darker lips
    let ll = mix(.11, .035, sat((.3 - q.x) / .55));
    alb *= 1. - .3 * ss(.004, .0015, abs(q.y - ll)) * ss(.3, .5, fract(q.x * 60.)) * ss(.32, .2, q.x) * ss(-.25, -.15, q.x);
    alb = mix(alb, vec3f(.03), ss(.012, .007, length((q - vec2f(.262, -.045)) * vec2f(1.6, 1.))));
    let gl = rfGill(q, vec2f(.3814, .0866), vec2f(.3526, -.0332), vec2f(.3757, -.0877));   // the gill cover's edge: a faint darker line (a starting point: set it in the studio)
    alb *= 1. - .22 * ss(.006, .0015, abs(gl.x)) * gl.y;
    alb = rfLips(alb, q, vec2f(0.5, -0.033), vec2f(0.465, -0.043), 0.0, 0.011, vec3f(0.62, 0.42, 0.58));   // mouth and lips
    alb *= .94 + .12 * sd;
    m.alb = alb;
    m.sv = mix(.5, .25, yel);
  } else if (part == 6) {
    m.alb = rfEye(q, vec3f(.55, .55, .6), vec3f(.9, .9, .95));
    m.spec = 2.;
  } else {
    let ray = rfRay(part, q);
    var fc = vec3f(.92, .93, .98); var al = .55;
    if (part == 1) { fc = mix(vec3f(.5, .65, .95), vec3f(1., .85, .1), ss(.15, .0, q.x)); al = .75; }
    if (part == 3) { fc = vec3f(1., .83, .06); al = .95; }
    if (part == 4) { al = .35; }
    m.alb = fc * (.88 + .12 * ray);
    m.al = mix(al + .1, al * .7, fw * fw) * (.85 + .15 * ray);
    m.tr = .6; m.spec = .6; m.lift = 1.1;
  }
  return m;
}
`,
});
