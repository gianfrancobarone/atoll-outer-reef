// ---- species: yellow-edged lyretail grouper (Variola louti) ----
// Outlines traced on the user's side-view drawing; colours and spots from it (head-on photo: its width). Its own two groups at the foot of the
// outer wall (world.js, SCH: placed for it): one alone by the cavern in the wall (-39, -115) and three near the
// bottom of the chimney (83.5, 105), both over the sand 29-31 m down.
// Lyretail groupers live on outer reef slopes and walls, alone or a few together; they hover still near the bottom or
// a ledge, then glide or dart off. Elongate, with a pointed head, a big mouth (the lower jaw jutting), a long dorsal
// fin (low spines, the soft rear pointed), a pointed anal fin and a crescent tail with long lobes. Red to orange-red,
// all over (head, body and fins) small blue-lilac spots; the tail, the soft dorsal and the anal fin edged broad yellow,
// the pectorals yellow at their tips. 60-80 cm.
REEF_SPECIES.push({
  id: 'lyretail', name: 'Lyretail grouper', cruiseBL: .35,   // (a slow hover; its raiding pulses: the glide and stop)
  bold: .6,     // (boldness, 0-1: lets a calm diver near, moves off from a fast one or a shark without bolting; REEF flight)
  old: [{ at: [-39, -115] }, { at: [83.5, 105] }], oldScale: 1, oldSpeed: .6, keepAll: true,
  // hovering low over the rock and sand, each its own height; long still spells and slow glides
  reefBand: [.4, 1.6], bandBias: 1.4, riseScale: .3, spreadSmall: .6, loopFit: .7,
  climb: { up: .4, down: .34, vmin: .25, acc: .25 },   // (1.6: vmin was .02; a big grazer rises and sinks almost on the spot, fins rowing)
  pulse: { amp: .8, period: 11 },
  // geometry traced on the user's reference drawing, then edited in the fish editor (2026-12-19)
  geo: {
    top: [[-.305, .085], [-.29, .086], [-.2436, .0783], [-.2029, .0814], [-.1466, .0957], [-.0957, .1263], [.0028, .1552], [.0875, .1665], [.168, .165], [.2766, .1641], [.345, .1521], [.3804, .137], [.4294, .0973], [.4585, .0695], [.4946, .0356], [.5164, .0085], [.5271, .0012]],
    bot: [[-.305, -.03], [-.2978, -.0315], [-.2683, -.0404], [-.2408, -.0471], [-.1734, -.0381], [-.086, -.0609], [-.05, -.071], [.056, -.091], [.1246, -.0955], [.168, -.099], [.253, -.098], [.3356, -.0896], [.3491, -.0975], [.3872, -.0948], [.4766, -.0709], [.5023, -.0581], [.5165, -.0509], [.5234, -.0404], [.5267, -.0296], [.5279, -.0134]],
    wid: [[-.305, .012], [-.2, .028], [-.05, .052], [.1, .066], [.25, .07], [.35, .064], [.43, .05], [.48, .03], [.5266, .0063]],
    lens: 1.1,
    dorsal: { edge: [[.2949, .1638], [.2116, .2154], [.2004, .2034], [.1192, .2263], [.1228, .2141], [.1034, .2085], [.0838, .2206], [.0399, .2216], [-.0097, .2095], [-.0339, .1968], [-.067, .185], [-.168, .173], [-.286, .157], [-.2472, .1447], [-.2396, .1218], [-.2097, .1222], [-.2048, .1039], [-.1494, .0943]], spines: [.5, 9, .2] },
    anal: { edge: [[-.0147, -.0847], [-.106, -.1245], [-.1905, -.1507], [-.2602, -.161], [-.3305, -.1506], [-.2567, -.1104], [-.231, -.071], [-.2139, -.0466], [-.1324, -.0467]], spines: [.2, 3, .2] },
    tail: { root: [-.2452, .0773, -.0327], edge: [[-.5089, .1544], [-.4468, .1184], [-.409, .0754], [-.3701, .027], [-.3724, -.029], [-.396, -.0653], [-.4197, -.0977], [-.4456, -.1178], [-.4604, -.1306], [-.4978, -.1454], [-.4717, -.1426], [-.3948, -.1235], [-.3322, -.0927], [-.2877, -.0663], [-.2395, -.0452], [-.2372, -.0344]] },
    pec: { A: [.236, .019], B: [.236, -.049], edge: [[.1515, .0551], [.0878, .0472], [.056, .002], [.084, -.0568], [.1234, -.0836], [.168, -.101]], tilt: .25 },
    pel: { A: [.1922, -.0958], B: [.2513, -.0988], edge: [[.1309, -.0932], [.0997, -.1376], [.0582, -.1718], [-.0142, -.1988], [.0652, -.1957], [.1545, -.1755], [.2121, -.1367]], spread: .04 },
    eye: { x: .4466, y: .0473, r: .016, pupil: .45, dome: .154 },   // pupil: as in its eye call; dome: how far it bulges
    mouth: { tip: [.5193, -.0183], corner: [.4471, -.0659], bend: -.0093, th: .0327, lip: 0 },   // as in its rfLips call
    gill: { top: [.2628, .0413], bow: [.2906, -.0145], bot: [.3325, -.0718] },   // as in its rfGill call
    strokes: [   // as in its rfStroke calls
      { pts: [[.2977, .0601], [.3607, -.0065], [.3492, -.0527]], w: .027, taper: 1, soft: .87, op: .22, col: [.08, .08, .1] },
      { pts: [[.328, -.0746], [.2851, -.0152], [.2594, .0419]], w: .007, taper: 1, soft: .61, op: .54, col: [.08, .08, .1] },
    ],
  },
  swim: { wave: .8, tail: .1, start: .3, pec: .8, ripple: .006, fold: .05, style: 0 },
  beh: { type: 'roamer', size: [.6, .8], group: [1, 4], radius: 3, cruise: .3, graze: .6, flee: 2, spacing: 2.5, depth: [20, 40], peck: false },
  indiv: { size: 1, vary: 1 },
  // the look sliders (RF_LOOK), from the fish editor
  look: { body: { mir: 1, mirAdd: 0, metal: .31, spec: .13, sheen: 1, through: 1, bright: 1.09, sat: 2.61 }, fins: { mir: 1, mirAdd: 0, metal: 0, spec: .31, sheen: .08, through: 1, bright: 1.29, sat: 2.38 }, eye: { mir: 1, mirAdd: 0, metal: .48, spec: 1, sheen: 1, through: 1, bright: 2, sat: .43 }, strokes: { mir: 2.74, mirAdd: .75, metal: 0, spec: 1, sheen: 1, through: 1, bright: 1.15, sat: 1.27 } },
  wgsl: /*wgsl*/`
// lyretail grouper (from the user's reference drawing): a magenta-red body, darker and duskier on the back, a purplish
// tail base; the head orange-tan to behind the gill cover; three pale yellow saddles under the dorsal fin (each fish
// its own, some faint); a fine net of scales; blue spots (about 7 mm across on a 65 cm fish), scattered evenly, each
// clear of the others by 1-1.5 cm, about 2 cm apart (a third less on the head and gill cover; each fish its own: rf_lyretailSpots) over
// the head, body and the dorsal, anal and tail fins (a little denser there); thick pinkish lips; a red-brown eye ringed orange. The
// fins magenta with pinker rays; the soft dorsal's and anal fin's long tips and the tail's crescent trailing edge
// yellow (the tail's tips red); the pectorals an orange fan, redder at the root, yellow at the edge; the pelvics
// magenta, dusky at their tips.
// Its spots: scattered at random, but none closer to another than that one's own clearance (each spot's taken at
// random in a range), as the spots on the real fish: even, without clumps or gaps, but no grid. One candidate in each
// cell (cells half the largest clearance, so they pack closely; then the 24 cells round can clash), at a random place,
// with a random clearance and rank; a candidate is a spot unless one of higher rank holds it within that one's clearance (a hard-core
// scatter). On the head and gill cover (the paler part) a second scatter, its clearances a third smaller: denser. All
// from the fish's own seed: each fish its own; and its clearances a little wider or tighter (rfPN: x its Vary).
// LY_CLR: the body's clearance range, LY_SPOT: a spot's radius, both x the fish's length (on a 65 cm fish: 1-1.5 cm,
// 3.5 mm, i.e. 7 mm across). The scatter leaves gaps (a spot held off by one itself held off), so the clearances are
// a little under the spacing wanted: 1-1.5 cm gives spots about 2 cm apart, as on the reference
const LY_CLR = vec2f(.016, .023);
const LY_SPOT = .0055;
fn rf_lyH(c: vec2f, sd: f32) -> vec4f {
  return fract(sin(vec4f(dot(c, vec2f(127.1, 311.7)), dot(c, vec2f(269.5, 183.3)), dot(c, vec2f(419.2, 371.9)), dot(c, vec2f(91.7, 213.3))) + sd * vec4f(17.3, 29.1, 13.7, 41.9)) * 43758.5453);
}
// one scatter: cells half the largest clearance; head: which side of the paler head's edge its spots belong to (1 the head's, 0 the
// body's); returns how much of a spot is at q
fn rf_lyScatter(q: vec2f, sd: f32, cl: vec2f, head: f32) -> f32 {
  let cs = cl.y * .5; let base = floor(q / cs); var cov = 0.;
  for (var j = -1; j <= 1; j++) {
    for (var i = -1; i <= 1; i++) {
      let c = base + vec2f(f32(i), f32(j)); let h = rf_lyH(c, sd); let p = (c + h.xy) * cs;
      let sr = LY_SPOT * (.85 + .3 * h.w); let d = length(q - p);
      if (d > sr * 1.25) { continue; }
      if (abs(ss(.26, .32, p.x + .04 * p.y) - head) > .5) { continue; }       // (the other scatter's ground)
      // held off by a candidate of higher rank within its clearance?
      var keep = true;
      for (var jj = -2; jj <= 2; jj++) {
        for (var ii = -2; ii <= 2; ii++) {
          if (ii == 0 && jj == 0) { continue; }
          let c2 = c + vec2f(f32(ii), f32(jj)); let h2 = rf_lyH(c2, sd); let p2 = (c2 + h2.xy) * cs;
          if (abs(ss(.26, .32, p2.x + .04 * p2.y) - head) > .5) { continue; }
          if (h2.z > h.z && length(p2 - p) < mix(cl.x, cl.y, h2.w)) { keep = false; }
        }
      }
      if (keep) { cov = max(cov, ss(sr + .0007, sr - .0005, d)); }
    }
  }
  return cov;
}
// the spots at q: the body's scatter and, on the head and gill cover, the denser one (k: the clearances x this)
fn rf_lyretailSpots(q: vec2f, sd: f32, k: f32) -> f32 {
  let cl = LY_CLR * k * (1. + .1 * rfPN(sd, 5.));
  return max(rf_lyScatter(q, sd, cl, 0.), rf_lyScatter(q, sd + .29, cl * (2. / 3.), 1.));
}
fn rf_lyretail(part: i32, q: vec2f, sd: f32, fw: f32) -> RfMat {
  var m: RfMat; m.al = 1.; m.spec = .9; m.lift = 1.1;
  let spotC = vec3f(.37, .58, .93);
  if (part == 0) {
    var alb = mix(vec3f(.66, .24, .3), vec3f(.48, .2, .27), ss(.04, .14, q.y));                 // magenta-red, duskier back
    alb = mix(alb, vec3f(.45, .2, .4), ss(-.12, -.27, q.x));                                    // purplish tail base
    alb = mix(alb, vec3f(.72, .32, .3), ss(-.05, -.09, q.y) * ss(-.2, 0., q.x) * .5);           // a warmer belly
    // the head orange-tan, to behind the gill cover
    let gl = rfGill(q, vec2f(.2628, .0413), vec2f(.2906, -.0145), vec2f(.3325, -.0718));
    alb = mix(alb, vec3f(.74, .5, .32), ss(.26, .32, q.x + .04 * q.y));
    alb *= 1. - .2 * ss(.006, .0015, abs(gl.x)) * gl.y;                                        // the gill cover's edge
    // three pale yellow saddles under the dorsal fin, each fish's own (rfPN: a little shifted; some faint)
    let sa = max(max(ss(1., .6, length((q - vec2f(.236 + .006 * rfPN(sd, 1.), .132)) / vec2f(.024, .032))),
                     ss(1., .6, length((q - vec2f(.1 + .006 * rfPN(sd, 2.), .14)) / vec2f(.022, .032)))),
                 ss(1., .6, length((q - vec2f(-.017 + .006 * rfPN(sd, 3.), .125)) / vec2f(.024, .028))));
    alb = mix(alb, vec3f(.965, .827, .176), sa * (.45 + .45 * fract(sd * 3.7)));
    // the fine net of scales, the lateral line a faint red line
    alb *= 1. - .1 * rfScaleArcs(q, vec2f(150., 115.)) * ss(.3, .26, q.x);
    let ll = .12 - (.3 - q.x) * .14;
    alb = mix(alb, vec3f(.7, .15, .2), .35 * ss(.003, .0, abs(q.y - ll)) * ss(.28, .2, q.x) * ss(-.3, -.25, q.x));
    // the blue spots, all over (a little denser on the head)
    alb = mix(alb, spotC, rf_lyretailSpots(q, sd, 1.));
    alb = rfStroke(alb, q, array(vec2f(.2977, .0601), vec2f(.3607, -.0065), vec2f(.3492, -.0527), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.)), 3, .027, 1., .87, .22, vec3f(.08, .08, .1));   // stroke 1
    alb = rfStroke(alb, q, array(vec2f(.328, -.0746), vec2f(.2851, -.0152), vec2f(.2594, .0419), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.)), 3, .007, 1., .61, .54, vec3f(.08, .08, .1));   // stroke 2
    alb = rfLips(alb, q, vec2f(.5193, -.0183), vec2f(.4471, -.0659), -.0093, .0327, vec3f(1, .639, .282));  // thick lips
    m.alb = alb * (.95 + .1 * sd);
    m.spec = .7; m.sv = .04;
  } else if (part == 6) {
    m.alb = rfEyeP(q, vec3f(.5, .14, .1), vec3f(.88, .52, .3), .45);                            // red-brown, ringed orange
    m.spec = 2.;
  } else {
    let ray = rfRay(part, q);
    var fc = vec3f(.6, .22, .38);                                                               // magenta, pinker rays
    var yel = 0.; var spots = 1.;
    if (part == 3) {
      // the tail: its crescent trailing edge yellow (broad in the middle, the tips red); darker magenta
      fc = vec3f(.46, .16, .3);
      let d = q.x - (-.37 - 5.9 * q.y * q.y);
      yel = ss(.042, .028, d) * ss(.125, .085, abs(q.y)) * ss(-.004, .004, d);
    }
    // the soft dorsal's long tip: yellow along its lower edge (the upper magenta); the anal fin's tip: along its lower front edge
    if (part == 1) { let yl = .135 + (-.17 - q.x) * .17; yel = ss(-.16, -.2, q.x) * ss(yl + .01, yl - .006, q.y); }
    if (part == 2) { let yl = -.09 - (-.18 - q.x) * .4; yel = ss(-.16, -.2, q.x) * ss(yl + .008, yl - .006, q.y); }
    if (part == 4) { fc = mix(vec3f(.92, .4, .34), vec3f(.96, .62, .3), ss(.1, .5, fw)); yel = ss(.7, .95, fw) * .7; spots = 0.; }   // pectoral fan
    if (part == 5) { fc = mix(vec3f(.62, .27, .3), vec3f(.3, .14, .22), ss(.5, .9, fw)); spots = 0.; }                               // pelvics, dusky tips
    fc = mix(fc, spotC, spots * (1. - yel) * .9 * rf_lyretailSpots(q, sd + .37, .9));
    fc = mix(fc, vec3f(.86, .68, .06), yel);
    m.alb = fc * (.84 + .16 * ray);
    m.al = mix(.95, .75, fw * fw) * (.88 + .12 * ray);
    m.tr = .4; m.spec = .5; m.lift = 1.;
  }
  return m;
}
`,
});
