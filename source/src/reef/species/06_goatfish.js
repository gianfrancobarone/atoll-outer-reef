// ---- species: yellowfin goatfish (Mulloidichthys vanicolensis) ----
// Outlines traced on a reference line drawing (side view), colours from underwater photos. Replaces the old yellow
// fish's big lagoon school (kind 1, 420 fish at 9 m) and the big kind-5 school at the back of the rim (84, 9), 260 fish.
// By day goatfish rest in big, slow, nearly still schools close to the reef (barbels tucked under the chin); they
// forage over sand at night. Two separate dorsal fins. Up to ~38 cm.
REEF_SPECIES.push({
  id: 'goatfish', name: 'Yellowfin goatfish', cruiseBL: 1.5, oldKeep: .7,   // 70% of the old fish (lighter to draw)
    // cruising schools (raised from 0.8, which read as too slow in the game)
  // flashing: now and then a quick roll that shows the silvery white belly to the light
  flash: { every: 30, ang: .6 },
  old: [{ kind: 1, big: true }, { at: [84, 9] }], oldScale: 1.15, oldSpeed: .6,
  geo: {
    top: [[.5, -.0098], [.4853, .0204], [.4445, .0571], [.3793, .0856], [.2814, .1126], [.1998, .1281], [.1183, .1207], [.0367, .1142], [-.0449, .1044],
      [-.1264, .0881], [-.208, .0734], [-.2732, .0636], [-.314, .0612]],
    bot: [[.5, -.0245], [.4853, -.0408], [.4445, -.0506], [.363, -.0612], [.2814, -.0734], [.1998, -.075], [.1183, -.0734], [.0367, -.0669], [-.0449, -.0571],
      [-.1264, -.0367], [-.208, -.0204], [-.2732, -.0122], [-.314, -.0179]],
    wid: [[-.314, .014], [-.2, .028], [-.05, .048], [.1, .062], [.25, .066], [.35, .06], [.43, .047], [.48, .03], [.5, .012]],
    lens: .95,
    dorsal: { edge: [[.2039, .1281], [.1672, .2039], [.1223, .2626], [.0775, .2202], [.0489, .1631], [.0367, .1158]], spines: [.9, 7, .12] },
    dorsal2: { edge: [[-.0204, .106], [-.0612, .155], [-.0979, .1998], [-.1142, .1794], [-.1223, .1387], [-.1574, .102], [-.1305, .0881]] },
    anal: { edge: [[-.0122, -.0653], [-.0612, -.1142], [-.0897, -.1468], [-.1085, -.0897], [-.1493, -.0408], [-.1264, -.0367]] },
    tail: { root: [-.308, .062, -.018], edge: [[-.4976, .1648], [-.4364, .0897], [-.3711, .0245], [-.4364, -.0408], [-.5, -.1207]] },
    pec: { A: [.2406, .0147], B: [.2284, -.0245], edge: [[.0897, .0261], [.1346, -.0122], [.2039, -.0367]], tilt: .18 },
    pel: { A: [.2284, -.075], B: [.1835, -.0775], edge: [[.16, -.16], [.145, -.13], [.135, -.095]], spread: .03 },
    eye: { x: .384, y: .033, r: .034 },
    barbels: [{ a: [.455, -.052], b: [.36, -.078], r: .006 }],          // tucked under the chin by day
  },
  swim: { wave: .9, tail: .1, start: .2, pec: .6, ripple: .006, fold: .05, style: 1 },
  beh: { type: 'roamer', size: [.24, .32], group: [30, 120], radius: 5, cruise: .3, graze: .25, flee: 2.6, spacing: 1.3, depth: [2, 30], peck: false },
  wgsl: /*wgsl*/`
// yellowfin goatfish: silvery white with a pale pink flush, a yellow-olive back, a brilliant yellow stripe from the eye
// along the middle of the body to the tail; all fins yellow; red-orange eye; white barbels; silvery sheen
fn rf_goatfish(part: i32, q: vec2f, sd: f32, fw: f32) -> RfMat {
  var m: RfMat; m.al = 1.; m.spec = 1.4; m.lift = .9;
  if (part == 0) {
    var alb = mix(vec3f(.95, .88, .88), vec3f(1., .84, .18), ss(.028, .085, q.y));       // pink-white, yellow-olive back
    alb = mix(alb, vec3f(.97, .95, .93), ss(-.02, -.06, q.y));                          // white belly
    let ys = mix(.02, .018, sat((.38 - q.x) / .7));                                     // the stripe: eye to tail, mid-body
    let st = ss(.016, .009, abs(q.y - ys - .006 * sin(q.x * 6.)));
    alb = mix(alb, vec3f(1., .85, .05), st * ss(.4, .36, q.x));
    alb = mix(alb, vec3f(1., .85, .1), ss(-.28, -.31, q.x));                            // tail base yellow
    // big scales in rows (offset every other row): darker outlines on the yellow back, light silvery outlines from the
    // stripe down to the belly; not on the stripe, the head or the tail base
    // overlapping scales: a pixel belongs to the front-most scale covering it (scales in front overlap those behind),
    // and the outline is the visible rear rim of that scale, so the rims form the familiar net of arcs
    let su = q * vec2f(52., 40.);
    var own = -1e3; var dO = 1.;
    for (var dyi = -1; dyi <= 1; dyi++) {
      let rr = floor(su.y) + f32(dyi); let sh = (rr - 2. * floor(rr * .5)) * .5;
      for (var dxi = -1; dxi <= 1; dxi++) {
        let c = vec2f(floor(su.x - sh) + f32(dxi) + .5 + sh, rr + .5);
        let dd = length((su - c) * vec2f(1., 1.15));
        if (dd < .78 && c.x > own) { own = c.x; dO = dd; }
      }
    }
    let arc = ss(.62, .76, dO);
    let edge = arc * (1. - st) * ss(.34, .28, q.x) * ss(-.3, -.24, q.x);
    let upper = ss(ys - .005, ys + .03, q.y);
    alb = mix(alb, alb * vec3f(.62, .58, .4), edge * upper * .7);
    let lowr = (1. - upper) * (1. - st) * ss(.34, .28, q.x) * ss(-.3, -.24, q.x);
    alb = alb * mix(1., .8, lowr * (1. - arc)) ;                                         // scale centres a little darker below
    alb = mix(alb, vec3f(1.), edge * (1. - upper) * .8);                                 // bright rims
    let shine = edge * (1. - upper);                                                     // light rims also catch the light
    let gl = rfGill(q, vec2f(.3296, .0875), vec2f(.2956, -.001), vec2f(.3228, -.0506));   // the gill cover's edge: a faint darker line (a starting point: set it in the studio)
    alb *= 1. - .22 * ss(.006, .0015, abs(gl.x)) * gl.y;
    alb = rfLips(alb, q, vec2f(0.5, -0.018), vec2f(0.452, -0.036), -0.004, 0.009, vec3f(1.0, 0.86, 0.82));   // mouth and lips
    alb *= .95 + .1 * sd;
    // a silvery belly and lower flank (a partial mirror: they flash when the fish rolls into the light)
    m.mir = .45 * (1. - upper) * (1. - st) * ss(.4, .3, q.x) * ss(-.3, -.25, q.x);
    m.alb = alb; m.sv = (.42 + .3 * shine) * (1. - st * .6); m.lift = .9 * st + .3 + .8 * ss(.028, .085, q.y) + .6 * (1. - upper) * (1. - st);
  } else if (part == 6) {
    m.alb = rfEye(q, vec3f(.55, .08, .03), vec3f(.95, .35, .15));
  } else if (part == 5 && q.x > .3) {
    m.alb = vec3f(.95, .93, .85); m.sv = .1;                                             // barbels
  } else {
    let ray = rfRay(part, q);
    m.alb = vec3f(1., .84, .1) * (.85 + .15 * ray);
    m.al = mix(.9, .6, fw * fw) * (.85 + .15 * ray);
    m.tr = .6; m.spec = .5; m.lift = 1.2;
  }
  return m;
}
`,
});
