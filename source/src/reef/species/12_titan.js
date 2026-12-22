// ---- species: titan triggerfish (Balistoides viridescens) ----
// Outlines traced on the user's side-view photo (2026-12-19: x = (px - 740) / 1150, y = (690 - py) / 1150); its width and
// face from the head-on photo. Two of its own, each alone, over the sand at the foot of the outer wall (world.js, SCH:
// placed for it): west (-96.7, 58.2) and east (98.5, -41.6), about 30 m down.
// Titan triggerfish live alone over sand and rubble near the reef, digging for urchins and crabs; famously bold (they
// do not give way to divers, and guard their nests). Deep, compressed, with a big head, the eye set high and far back,
// a small mouth with thick lips; the first dorsal's spines (the "trigger") folded in a groove; the soft dorsal and
// anal fins tall, matching, set far back (it swims by waving them, the body stiff; the tail for bursts). Its scales a
// net of yellow-green round dark centres; a dark band along the back; a dark mask from above the eye to the throat,
// a yellow cheek before it, the muzzle and lips blue-grey; the tail's root pale, the tail yellow edged dark; the soft
// fins pale or yellow with dark rays and dark bases. 60-75 cm.
REEF_SPECIES.push({
  id: 'titan', name: 'Titan triggerfish', cruiseBL: .4,   // (slow; its raiding pulses: a few strokes, a glide)
  bold: .8,     // (boldness, 0-1: does not give way to a diver, only moves a little off from a shark; REEF flight)
  old: [{ at: [-96.7, 58.2] }, { at: [98.5, -41.6] }], oldScale: 1, oldSpeed: .6, keepAll: true,
  // low over the sand (0.3-1.2 m), each its own height; strokes and glides
  reefBand: [.3, 1.2], bandBias: 1.2, riseScale: .2, spreadSmall: .6, loopFit: .7,
  climb: { up: .4, down: .34, vmin: .25, acc: .25 },   // (1.6: vmin was .02; a big grazer rises and sinks almost on the spot, fins rowing)
  pulse: { amp: .6, period: 8 },
  // geometry traced on the user's photo, then edited in the fish editor (2026-12-19)
  geo: {
    top: [[-.294, .067], [-.217, .085], [-.2, .098], [-.164, .134], [-.097, .187], [-.022, .221], [.07, .23], [.157, .226], [.241, .219], [.311, .192], [.364, .155], [.407, .112], [.452, .061], [.494, .016], [.51, -.019]],
    bot: [[-.296, -.019], [-.243, -.019], [-.198, -.067], [-.116, -.115], [-.033, -.151], [.039, -.199], [.12, -.213], [.208, -.207], [.315, -.18], [.406, -.147], [.468, -.114], [.492, -.091], [.497, -.073], [.5, -.058], [.506, -.038]],
    wid: [[-.296, .015], [-.2, .035], [-.102, .052], [-.001, .072], [.149, .081], [.293, .076], [.4, .07], [.46, .05], [.507, .005]],
    lens: 1.2,
    dorsal: { edge: [[.041, .231], [.043, .254], [.009, .3], [-.022, .347], [-.081, .344], [-.121, .31], [-.142, .287], [-.192, .251], [-.192, .183], [-.2, .132], [-.202, .092]] },
    dorsal2: { edge: [[.2, .214], [.166, .234], [.126, .238], [.095, .232]], spines: [1, 3, .3] },
    anal: { edge: [[-.041, -.148], [-.058, -.159], [-.084, -.208], [-.177, -.295], [-.206, -.221], [-.264, -.177], [-.304, -.065], [-.264, -.027], [-.243, -.017]] },
    tail: { root: [-.294, .067, -.008], edge: [[-.332, .068], [-.431, .13], [-.5, .137], [-.505, .037], [-.5, -.001], [-.504, -.044], [-.493, -.07], [-.492, -.112], [-.466, -.131]] },
    pec: { A: [.256, -.041], B: [.244, -.09], edge: [[.236, .028], [.207, .036], [.179, .001], [.182, -.041], [.176, -.118], [.211, -.113]], tilt: .3 },
    eye: { x: .361, y: .102, r: .022, pupil: .45, dome: .506 },
    mouth: { tip: [.506, -.051], corner: [.446, -.083], bend: -.005, th: .044, lip: 0 },
    gill: { top: [.279, .038], bow: [.273, -.012], bot: [.281, -.096] },
    strokes: [{ pts: [[.435, -.065], [.469, -.043], [.498, .01]], w: .064, taper: .91, soft: .59, op: .89, col: [.08, .08, .1] }],
  },
  // it swims by waving its soft dorsal and anal fins: the body near stiff, the tail little used
  swim: { wave: .3, tail: .05, start: .6, pec: .6, ripple: .02, fold: .05, style: 0 },
  beh: { type: 'roamer', size: [.55, .7], group: [1, 2], radius: 3, cruise: .3, graze: .7, flee: 1, spacing: 3, depth: [15, 40], peck: true },
  // the look sliders (RF_LOOK), from the fish editor
  look: { body: { mir: 1.41, spec: 0, sheen: .58, through: .61, bright: .5, sat: 2.34 }, fins: { bright: .72, sat: 2.23 }, eye: { bright: .39 }, strokes: { mir: 1, mirAdd: 0, metal: 0, spec: 1, sheen: 1, through: 1, bright: .71, sat: 1.2 } },
  wgsl: /*wgsl*/`
// titan triggerfish (from the user's photos): its scales a net of yellow-green round dark diamond centres (rows slanting
// down and back; each fish's own: rf_titanScales); a dark purple-brown band along the back under the fins; the
// tail's root (the peduncle) pale cream, pinkish at its end; a dark mask from above the eye down to the throat (each
// fish's a little shifted), a yellow cheek before it, the forehead dusky purple, the muzzle, chin and thick lips
// blue-grey; the eye olive-yellow, ringed pale. The soft dorsal pale cream with dark rays, the anal fin yellow with dark
// rays, both dark at their base; the tail yellow, dark at its root and its edge; the pectorals yellow.
fn rf_titanScales(q: vec2f, sd: f32) -> f32 {
  // the net: 1 on the thin yellow-green net, 0 in the big dark centres (diamonds, taller than long, about 3% of its
  // length apart)
  let a = q * 30. * (1. + .03 * rfPN(sd, 6.)) + vec2f(sd * 5.1, sd * 2.7);
  let u = a.x + a.y * .55; let v = a.x - a.y * .55;
  let d = max(abs(fract(u) - .5), abs(fract(v) - .5));   // (square in u, v: a diamond on the fish)
  return ss(.27, .42, d);
}
fn rf_titan(part: i32, q: vec2f, sd: f32, fw: f32) -> RfMat {
  var m: RfMat; m.al = 1.; m.spec = .8; m.lift = 1.1;
  if (part == 0) {
    let net = rf_titanScales(q, sd);
    var alb = mix(vec3f(.27, .29, .12), vec3f(.72, .76, .24), net);                              // the scale net
    // the tail's root pale cream (its net fainter), pinkish at its end
    let pd = ss(-.14, -.2, q.x);
    alb = mix(alb, mix(vec3f(.78, .8, .55), vec3f(.95, .94, .72), net), pd);
    alb = mix(alb, vec3f(.92, .8, .8), ss(-.25, -.29, q.x));
    // the dark band along the back
    let yt = .23 - 1.5 * (q.x - .08) * (q.x - .08);
    alb = mix(alb, vec3f(.22, .16, .22), ss(yt - .05, yt - .02, q.y) * ss(-.2, -.12, q.x));
    // the head: the dark mask (from above the eye down to the throat), the yellow cheek before it, the dusky forehead,
    // the blue-grey muzzle and chin
    // (the mask runs down from the eye to the pectoral fin's base and on to the throat, as on the reference)
    let mc = .262 + .19 * q.y + .006 * rfPN(sd, 1.);
    let mask = ss(.048, .032, abs(q.x - mc)) * ss(-.16, -.1, q.y);
    let fore = ss(mc + .03, mc + .05, q.x);
    alb = mix(alb, mix(vec3f(.66, .64, .2), vec3f(.92, .86, .3), net), fore * ss(.08, .04, q.y) * ss(-.07, -.03, q.y));   // cheek
    alb = mix(alb, vec3f(.27, .17, .27), fore * ss(.04, .08, q.y));                                // forehead
    let mz = -.035 - .35 * (.48 - q.x);
    alb = mix(alb, vec3f(.45, .55, .68), fore * ss(mz + .01, mz - .015, q.y));                    // muzzle and chin
    alb = mix(alb, vec3f(.18, .1, .16), mask);                                                     // the mask
    let gl = rfGill(q, vec2f(.2791, .0385), vec2f(.2729, -.0124), vec2f(.2806, -.0964));
    alb *= 1. - .25 * ss(.006, .0015, abs(gl.x)) * gl.y;
    alb = rfStroke(alb, q, array(vec2f(.4353, -.0646), vec2f(.4685, -.0429), vec2f(.498, .0104), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.)), 3, .064, .91, .59, .89, vec3f(.08, .08, .1));   // stroke 1
    alb = rfLips(alb, q, vec2f(.5056, -.0505), vec2f(.446, -.083), -.0046, .0439, vec3f(.55, .62, .72));    // thick blue-grey lips
    m.alb = alb * (.95 + .1 * sd);
    m.spec = .6; m.sv = .04;
  } else if (part == 6) {
    m.alb = rfEyeP(q, vec3f(.871, .867, .855), vec3f(1), .45);                               // pale, ringed white (fish editor)
    m.spec = 2.;
  } else {
    let ray = rfRay(part, q);
    var fc = vec3f(.95, .8, .18);
    if (part == 1) {                                                                                // the dorsals: pale cream, dark rays
      fc = mix(vec3f(.9, .9, .8), vec3f(.22, .18, .3), .7 * ss(.4, .9, ray) * ss(.15, .45, fw));
      fc = mix(fc, vec3f(.2, .15, .25), ss(.18, .08, fw));
    }
    if (part == 2) {                                                                                // the anal fin: yellow, dark rays
      fc = mix(vec3f(.96, .82, .2), vec3f(.2, .15, .25), .7 * ss(.4, .9, ray) * ss(.15, .5, fw));
      fc = mix(fc, vec3f(.2, .15, .25), ss(.2, .08, fw));
    }
    if (part == 3) {                                                                                // the tail: dark root and edge
      fc = mix(vec3f(.18, .12, .2), vec3f(.97, .8, .2), ss(.18, .32, fw));
      fc = mix(fc, vec3f(.12, .1, .14), ss(.84, .93, fw));
    }
    if (part == 4) { fc = vec3f(.95, .85, .3); }                                                    // pectorals yellow
    m.alb = fc * (.85 + .15 * ray);
    m.al = mix(.95, .75, fw * fw) * (.88 + .12 * ray);
    m.tr = .4; m.spec = .5; m.lift = 1.;
  }
  return m;
}
`,
});
