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
    top: [[-.314, .0612], [-.2748, .0652], [-.2141, .0644], [-.137, .0702], [-.0449, .0884], [.0027, .0971], [.1171, .1146], [.1991, .1238], [.2819, .1176], [.3753, .1001],
      [.4457, .0652], [.4882, .0281], [.5, -.0098]],
    bot: [[-.314, -.0179], [-.2752, -.0142], [-.2207, -.0218], [-.1668, -.0426], [-.0869, -.072], [.0028, -.0934], [.0628, -.0925], [.1949, -.0842], [.2777, -.082], [.363, -.0612],
      [.439, -.0389], [.4898, -.0274], [.4988, -.0188]],
    wid: [[-.314, .014], [-.2, .028], [-.05, .048], [.1, .062], [.25, .066], [.35, .06], [.43, .047], [.48, .03], [.5, .012]],
    lens: .95,
    dorsal: { edge: [[.2006, .1225], [.1467, .1944], [.0642, .2387], [.074, .2247], [.0763, .2037], [.0583, .1987], [.0701, .1714], [.0492, .157], [.0432, .1033]], spines: [.9, 7, .12] },
    dorsal2: { edge: [[-.026, .0957], [-.0923, .1401], [-.1235, .1496], [-.1363, .1312], [-.1294, .1113], [-.1464, .0732]] },
    anal: { edge: [[-.0122, -.0653], [-.0612, -.1142], [-.0897, -.1468], [-.1085, -.0897], [-.1493, -.0408], [-.1264, -.0367]] },
    tail: { root: [-.2969, .0686, -.0147], edge: [[-.4514, .136], [-.5341, .1509], [-.4743, .0791], [-.3999, .0253], [-.4591, -.0264], [-.5268, -.0985], [-.4804, -.0938]] },
    pec: { A: [.2558, .0177], B: [.2405, -.0169], edge: [[.0867, .0375], [.1346, -.0122], [.1978, -.0329]], tilt: .18 },
    pel: { A: [.2635, -.0768], B: [.1835, -.0775], edge: [[.2475, -.1723], [.2313, -.2017], [.1986, -.235], [.1906, -.2005], [.1616, -.1629], [.1432, -.1306], [.135, -.0938]], spread: .03 },
    eye: { x: .382, y: .0424, r: .0241, pupil: .393, dome: .176 },   // pupil: as in its eye call; dome: how far it bulges
    barbels: [{ a: [.4347, -.0378], b: [.3699, -.0737], r: .006 }],
    mouth: { tip: [.4988, -.0009], corner: [.4487, -.027], bend: -.0024, th: .0126, lip: 0 },   // as in its rfLips call
    gill: { top: [.3015, .0624], bow: [.2901, -.0115], bot: [.3098, -.0576] },   // as in its rfGill call
    strokes: [   // as in its rfStroke calls
      { pts: [[.3696, .0005], [.3892, -.0016], [.426, .012]], w: .008, taper: .6, soft: 0, op: 1, col: [.976, .941, .42] },
    ],
  },
  swim: { wave: .9, tail: .1, start: .2, pec: .6, ripple: .006, fold: .05, style: 1 },
  beh: { type: 'roamer', size: [.24, .32], group: [30, 120], radius: 5, cruise: .3, graze: .25, flee: 2.6, spacing: 1.3, depth: [2, 30], peck: false },
  // the look sliders (RF_LOOK; what is left out is at its default; the strokes' are the body's unless given)
  look: { body: { sheen: .37, bright: 1.03, sat: 3 }, eye: { through: 1.69, bright: 1.11 }, strokes: { sheen: .97, through: .46, bright: 1.29, sat: 2.23 } },
  wgsl: /*wgsl*/`
// yellowfin goatfish: silvery white with a pale pink flush, a yellow-olive back, a brilliant yellow stripe from the eye
// along the middle of the body to the tail; all fins yellow; red-orange eye; white barbels; silvery sheen
fn rf_goatfish(part: i32, q: vec2f, sd: f32, fw: f32) -> RfMat {
  var m: RfMat; m.al = 1.; m.spec = 1.4; m.lift = .9;
  if (part == 0) {
    var alb = mix(vec3f(.95, .88, .88), vec3f(1., .84, .18), ss(.028, .085, q.y));       // pink-white, yellow-olive back
    alb = mix(alb, vec3f(.97, .95, .93), ss(-.02, -.06, q.y));                          // white belly
    // (each fish's stripe its own, rfPN: higher or lower (about 0.5% of its length), wider or narrower (about 15%),
    // more or less wavy, and now and then (one fish in 12) fading over a stretch; more with vary)
    let ys = mix(.02, .018, sat((.38 - q.x) / .7)) + .005 * rfPN(sd, 1.);                // the stripe: eye to tail, mid-body
    let sw = max(.3, 1. + .15 * rfPN(sd, 2.)); let wa = .006 * max(0., 1. + .6 * rfPN(sd, 3.));
    var st = ss(.016 * sw, .009 * sw, abs(q.y - ys - wa * sin(q.x * 6. + rfPN(sd, 4.))));
    if (hs(sd * 9.1) < .08 * rfPV) { st *= 1. - .7 * ss(.07, .02, abs(q.x - (-.2 + .4 * hs(sd * 5.3)))); }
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
    let gl = rfGill(q, vec2f(.3015, .0624), vec2f(.2901, -.0115), vec2f(.3098, -.0576));   // the gill cover's edge (a faint darker line)
    alb *= 1. - .22 * ss(.006, .0015, abs(gl.x)) * gl.y;
    alb = rfStroke(alb, q, array(vec2f(.3696, .0005), vec2f(.3892, -.0016), vec2f(.426, .012), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.)), 3, .008, .6, 0., 1., vec3f(.976, .941, .42));   // stroke 1
    alb = rfLips(alb, q, vec2f(.4988, -.0009), vec2f(.4487, -.027), -.0024, .0126, vec3f(1, .86, .82));   // mouth and lips
    alb *= .95 + .1 * sd;
    // a silvery belly and lower flank (a partial mirror: they flash when the fish rolls into the light)
    m.mir = .45 * (1. - upper) * (1. - st) * ss(.4, .3, q.x) * ss(-.3, -.25, q.x);
    m.alb = alb; m.sv = (.42 + .3 * shine) * (1. - st * .6); m.lift = .9 * st + .3 + .8 * ss(.028, .085, q.y) + .6 * (1. - upper) * (1. - st);
  } else if (part == 6) {
    m.alb = rfEyeP(q, vec3f(1), vec3f(.878, .106, .141), .393);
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
