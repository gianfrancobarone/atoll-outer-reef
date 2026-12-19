// ---- species: lyretail anthias / sea goldie (Pseudanthias squamipinnis): females + males ----
// Outlines traced on a reference side view of a female, then both redrawn in the fish editor: the male with his own
// outline, his long third dorsal spine, longer lyre tail tips and longer pelvic fins. Replaces the old orange-pink fish (kind 2): its 32 small groups hovering
// by the lagoon rock and its big school.
// Males and females: a territorial male keeps a harem of about 5-10 females (a big aggregation is many harems side by
// side), so every group gets one male per 8 fish, counted, never by chance, and at least one male even in a small group.
// Females reach about 7 cm, males about 15 cm.
{
  // the female, set in the fish editor
  const F = {
    top: [[-.2083, .0533], [-.193, .0512], [-.1732, .0485], [-.1294, .042], [-.0636, .058], [.0233, .0955], [.1387, .1224], [.2382, .1333], [.3158, .1281], [.3751, .1055],
      [.4293, .0732], [.4697, .04], [.4897, .0086], [.4989, -.0132]],
    bot: [[-.2056, -.0643], [-.1678, -.0563], [-.1231, -.0611], [-.0492, -.0754], [.0149, -.0898], [.0721, -.1001], [.1865, -.1058], [.2948, -.1165], [.3867, -.1001], [.443, -.072],
      [.4928, -.0338], [.4989, -.0212]],
    wid: [[-.214, .016], [-.15, .024], [-.05, .038], [.1, .05], [.22, .055], [.32, .0548], [.4, .042], [.46, .03], [.5, .012]],
    lens: 1.05,
    dorsal: { edge: [[.3152, .1516], [.3009, .1791], [.2863, .1765], [.2551, .2632], [.2332, .3023], [.2393, .2803], [.2514, .2515], [.2543, .2134], [.1734, .2034], [.105, .1816], [.0411, .1912], [-.0288, .1833], [-.125, .1387], [-.1402, .1064], [-.1417, .0744], [-.1387, .0532], [-.099, .0463]], spines: [.32, 9, .35] },
    anal: { edge: [[.0962, -.1073], [.0025, -.1395], [-.0692, -.1546], [-.1323, -.1478], [-.1611, -.1414], [-.1558, -.105], [-.128, -.0614]], spines: [.15, 3, .3] },
    tail: { root: [-.1847, .0503, -.0602], edge: [[-.326, .1877], [-.3548, .1962], [-.3878, .1922], [-.4075, .1883], [-.3685, .1841], [-.3533, .165], [-.337, .1205], [-.3284, .083], [-.3285, .0247], [-.3373, -.011], [-.3703, -.0656], [-.3828, -.0827], [-.4492, -.0916], [-.4023, -.1169], [-.3683, -.1193]] },
    pec: { A: [.2723, -.0311], B: [.2735, -.0883], edge: [[.1605, -.001], [.1185, -.0209], [.102, -.045], [.1261, -.0831], [.1616, -.0985]], tilt: .2622 },
    pel: { A: [.2637, -.099], B: [.2351, -.1035], edge: [[.2856, -.1059], [.2862, -.1225], [.1723, -.1929], [.1098, -.1969], [.08, -.17], [.1303, -.1203]], spread: .04 },
    eye: { x: .4254, y: .0065, r: .0286, pupil: .44 },   // pupil: as in its eye call; dome: how far it bulges
    mouth: { tip: [.4972, -.0172], corner: [.4841, -.0236], bend: .003, th: .011, lip: 0 },   // as in its rfLips call
    gill: { top: [.3068, .0261], bow: [.296, -.0221], bot: [.3505, -.0762] },   // as in its rfGill call
    sect: [   // the cross-section stations (front view)
      { x: -.1492, p: [[.483, .866], [.8598, .5], [1, 0], [.8598, -.5], [.483, -.866]] },
      { x: -.0295, p: [[.483, .866], [.8598, .5], [1, 0], [.8598, -.5], [.483, -.866]] },
      { x: .1467, p: [[.483, .866], [.8598, .5], [1, 0], [.8598, -.5], [.483, -.866]] },
      { x: .3228, p: [[.483, .866], [.732, .4796], [1, 0], [.6838, -.6429], [.483, -.866]] },
      { x: .4425, p: [[.483, .866], [.8598, .5], [1, 0], [.8598, -.5], [.483, -.866]] },
    ],
  };
  const swim = { wave: 1., tail: .11, start: .25, pec: .9, ripple: .008, fold: .05, style: 0 };
  // anthias hover in the water above the rock and dart up for plankton: they never graze on the rock
  const beh = { type: 'roamer', size: [.05, .075], group: [20, 60], radius: 3, cruise: .09, graze: .3, flee: .9, spacing: 1.4, depth: [3, 25], peck: false };
  // anthias hover in place facing the current (cruising ~1-1.5 body lengths/s at most) and now and then dart 3-5 body
  // lengths forward and up to snap at plankton, then U-turn and swim back: one dart every ~30-70 s per fish
  const ANTH_DART = { bl: 4, every: 250 };
  // a coral-head cloud (REEF_BEHAVIOURS.coralCloud), a little higher and looser than chromis: 0.2-1.2 m over the coral
  // (big schools up to 1.8 m), denser near it; diving into the coral on danger a little less completely
  const ANTH_CLOUD = { behaviour: 'coralCloud', reefBand: [.2, 1.2], reefBandBig: [.2, 1.8], spreadSmall: .5, cruiseBL: 1.2, picks: { every: 185 }, hide: .75 };
  REEF_SPECIES.push(reefBehave({ ...ANTH_CLOUD, id: 'anthias', name: 'Lyretail anthias', old: [{ kind: 2 }], oldScale: .5, dart: ANTH_DART, geo: F, swim, beh, look: { body: { metal: 1.32, spec: .29, sheen: .57, bright: .72, sat: 2.64 }, eye: { bright: .67 } }, wgsl: /*wgsl*/`
// lyretail anthias, female: orange-gold body with a net of orange-red scale edges, yellow head, a violet line from the
// eye to the pectoral fin, a violet arc over the top of the eye; yellow, slightly see-through fins; a light pearly sheen
fn rfScaleNet(q: vec2f, sd: f32) -> f32 {
  let su = q * vec2f(95., 70.); let row = floor(su.y); let sx = su.x + row * .5;
  let f2 = vec2f(fract(sx), fract(su.y)) - .5;
  return ss(.28, .42, max(abs(f2.x) * 1.1, abs(f2.y)));                 // 1 on the scale edges
}
fn rf_anthias(part: i32, q: vec2f, sd: f32, fw: f32) -> RfMat {
  var m: RfMat; m.al = 1.; m.spec = 1.; m.lift = 1.3;
  if (part == 0) {
    let net = rfScaleNet(q, sd) * ss(.33, .25, q.x) * ss(-.2, -.12, q.x);
    var alb = mix(vec3f(1., .62, .08), vec3f(1., .48, .05), net * .9);
    alb = mix(alb, vec3f(1., .8, .1), ss(.25, .38, q.x));                 // yellow head
    alb = mix(alb, vec3f(1., .8, .15), ss(-.04, -.09, q.y) * .5);         // paler throat and belly
    // violet line: eye to pectoral base (each fish's own, rfPN: where it ends (about 0.6% of its length), its width
    // (about 15%), how far back it reaches; more with vary)
    let a = vec2f(.4096, -.0132); let b = vec2f(.2666, -.0578) + vec2f(.006 * rfPN(sd, 1.), .006 * rfPN(sd, 2.)); let t = sat(dot(q - a, b - a) / dot(b - a, b - a));
    let dl = length(q - a - (b - a) * t) / max(.3, 1. + .15 * rfPN(sd, 3.));
    alb = mix(alb, vec3f(.7, .3, 1.), ss(.007, .003, dl) * ss(1.05, .9 - .08 * abs(rfPN(sd, 4.)), t));
    // violet arc over the TOP of the eye only (front to back across the upper rim), thinning and fading at both ends;
    // the lower rim stays orange-gold
    let ev = (q - vec2f(.4222, .0154)) / .0286;
    let arc = ss(-.15, .45, ev.y / max(length(ev), 1e-3));
    alb = mix(alb, vec3f(.38, .208, .514), ss(.014, .006, abs(rfEr - 1.25) * .0286 / mix(.4, 1., arc)) * arc);
    alb *= .93 + .14 * sd;
    let gl = rfGill(q, vec2f(.3068, .0261), vec2f(.296, -.0221), vec2f(.3505, -.0762));   // the gill cover's edge (a faint darker line)
    alb *= 1. - .22 * ss(.006, .0015, abs(gl.x)) * gl.y;
    alb = rfLips(alb, q, vec2f(.4972, -.0172), vec2f(.4841, -.0236), .003, .011, vec3f(.898, .647, .039));   // mouth and lips
    m.alb = alb; m.sv = .14;
  } else if (part == 6) {
    m.alb = rfEye(q, vec3f(.898, .647, .039), vec3f(.965, .827, .176));
  } else {
    let ray = rfRay(part, q);
    var fc = vec3f(1., .82, .1);
    if (part == 1) { fc = mix(vec3f(.961, .761, .067), vec3f(1., .78, .1), ss(.25, .15, q.y)); }
    m.alb = fc * (.86 + .14 * ray);
    m.al = mix(.92, .55, fw * fw) * (.85 + .15 * ray);
    m.tr = .7; m.spec = .5; m.lift = 1.1;
  }
  return m;
}
` }));
  // the male, set in the fish editor: his own outline, the long third dorsal spine, lyre tail and long pelvic fins
  const M = {
    top: [[-.214, .0572], [-.1981, .0547], [-.145, .063], [-.0875, .1048], [-.0423, .1344], [.0721, .1562], [.1865, .1642], [.3009, .1562], [.3467, .143], [.3953, .1144],
      [.4382, .0772], [.4697, .04], [.4897, .0086], [.4961, -.0039]],
    bot: [[-.211, -.0423], [-.1723, -.0512], [-.1224, -.0629], [-.0538, -.0772], [.0149, -.0898], [.0721, -.1001], [.1865, -.1058], [.3009, -.103], [.3867, -.0944], [.4439, -.0772],
      [.4811, -.0486], [.4989, -.0212]],
    wid: [[-.214, .016], [-.15, .024], [-.05, .038], [.1, .05], [.22, .055], [.32, .052], [.4, .042], [.46, .03], [.5, .012]],
    lens: 1.05,
    dorsal: { edge: [[.3152, .1516], [.2992, .1763], [.2827, .1918], [.2517, .2], [.2079, .2359], [.1055, .2794], [-.0637, .3268], [.0496, .2934], [.1798, .2296], [.1195, .2156], [.0721, .2245], [-.0137, .2102], [-.0995, .1873], [-.1687, .1601], [-.2357, .1572], [-.1995, .0788], [-.1249, .0778]], spines: [.32, 9, .35] },
    anal: { edge: [[.0741, -.0965], [.0188, -.1508], [-.0866, -.1795], [-.2474, -.1762], [-.2046, -.1755], [-.1571, -.1185], [-.1563, -.0482]], spines: [.15, 3, .3] },
    tail: { root: [-.2035, .055, -.0411], edge: [[-.3508, .107], [-.419, .1306], [-.4601, .1208], [-.4077, .1014], [-.3675, .0322], [-.3492, -.0376], [-.3812, -.1395], [-.4745, -.1838], [-.321, -.1542], [-.2425, -.0706]] },
    pec: { A: [.2616, -.002], B: [.2568, -.0348], edge: [[.1725, .0784], [.1204, .0505], [.0905, -.014], [.103, -.0528], [.118, -.075], [.1458, -.0862], [.203, -.089]], tilt: .25 },
    pel: { A: [.2637, -.099], B: [.2351, -.1035], edge: [[.1015, -.2065], [.0552, -.1586], [.1032, -.1233]], spread: .04 },
    eye: { x: .4222, y: .0154, r: .026, pupil: .489 },   // pupil: as in its eye call
    mouth: { tip: [.498, -.008], corner: [.4694, -.0224], bend: .0052, th: .0089, lip: 0 },   // as in its rfLips call
    gill: { top: [.3106, .0625], bow: [.2773, -.009], bot: [.3408, -.0852] },   // as in its rfGill call
    strokes: [{ pts: [[.3364, -.0848], [.302, -.0537], [.279, -.0031], [.3118, .0653]], w: .004, taper: .98, soft: .3, op: 1, col: [.08, .08, .1] }],   // as in its rfStroke calls
    sect: [   // the cross-section stations (front view)
      { x: -.1545, p: [[.3, .8537], [.4938, .5], [.634, -.0492], [.5243, -.5615], [.3305, -.8783]] },
      { x: -.0343, p: [[.483, .866], [.8598, .5], [1, 0], [.8598, -.5], [.483, -.866]] },
      { x: .1425, p: [[.483, .866], [.8598, .5], [1, 0], [.8598, -.5], [.483, -.866]] },
      { x: .3193, p: [[.483, .866], [.8598, .5], [1, 0], [.8598, -.5], [.483, -.866]] },
      { x: .4395, p: [[.483, .866], [.8598, .5], [1, 0], [.8598, -.5], [.483, -.866]] },
    ],
  };
  REEF_SPECIES.push(reefBehave({ ...ANTH_CLOUD, id: 'anthiasM', name: 'Lyretail anthias (male)', variantOf: 'anthias', share: .125, old: [{ kind: 2 }], oldScale: .85, dart: ANTH_DART,
    geo: M, swim, beh: { ...beh, size: [.1, .14] }, look: { body: { bright: .72, sat: 1.54 }, eye: { metal: .26, spec: .09, sheen: .17, bright: .79, sat: 2.73 }, strokes: {} },   // (strokes: their own look, all at the defaults)
    wgsl: /*wgsl*/`
// lyretail anthias, male: lilac-pink body with orange-red spots on the scales, an orange-red stripe from the eye, a red
// patch on the pectoral fin, red fins edged with electric violet, magenta tail, yellow anal fin; turquoise eye
fn rf_anthiasM(part: i32, q: vec2f, sd: f32, fw: f32) -> RfMat {
  var m: RfMat; m.al = 1.; m.spec = 1.1; m.lift = 1.2;
  if (part == 0) {
    let su = q * vec2f(95., 70.); let row = floor(su.y); let sx = su.x + row * .5;
    let f2 = vec2f(fract(sx), fract(su.y)) - .5;
    let dot1 = ss(.2, .08, length(f2)) * ss(.3, .15, q.x);
    var alb = mix(vec3f(.753, .38, .796), vec3f(.38, .208, .514), ss(.0, .15, q.y));
    alb = mix(alb, vec3f(1., .42, .18), dot1 * .7);
    alb = mix(alb, vec3f(1., .55, .45), ss(.3, .42, q.x));               // orange-pink head
    // (the stripe from the eye each fish's own, as the female's line, rfPN)
    let a = vec2f(.4096, -.0132); let b = vec2f(.2666, -.0578) + vec2f(.006 * rfPN(sd, 1.), .006 * rfPN(sd, 2.)); let t = sat(dot(q - a, b - a) / dot(b - a, b - a));
    alb = mix(alb, vec3f(1., .3, .08), ss(.009, .004, length(q - a - (b - a) * t) / max(.3, 1. + .15 * rfPN(sd, 3.))) * ss(1.05, .9 - .08 * abs(rfPN(sd, 4.)), t));
    alb *= .93 + .14 * sd;
    let gl = rfGill(q, vec2f(.3106, .0625), vec2f(.2773, -.009), vec2f(.3408, -.0852));   // the gill cover's edge (a faint darker line)
    alb *= 1. - .22 * ss(.006, .0015, abs(gl.x)) * gl.y;
    alb = rfStroke(alb, q, array(vec2f(.3364, -.0848), vec2f(.302, -.0537), vec2f(.279, -.0031), vec2f(.3118, .0653), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.)), 4, .004, .98, .3, 1., vec3f(.08, .08, .1));   // stroke 1
    alb = rfLips(alb, q, vec2f(.498, -.008), vec2f(.4694, -.0224), .0052, .0089, vec3f(.753, .38, .796));   // mouth and lips
    m.alb = alb; m.sv = .22;
  } else if (part == 6) {
    m.alb = rfEyeP(q, vec3f(.11, .443, .847), vec3f(.384, .627, .918), .489);
  } else {
    let ray = rfRay(part, q);
    var fc = vec3f(1., .25, .15);
    if (part == 3) { fc = mix(vec3f(1., .2, .55), vec3f(1., .35, .15), ss(-.45, -.3, q.x)); }
    if (part == 2) { fc = vec3f(1., .85, .15); }
    if (part == 4) { fc = mix(vec3f(.95, .8, .88), vec3f(1., .25, .1), ss(.015, .0, length(q - vec2f(.24, -.01)) - .03)); }
    if (part == 5) { fc = vec3f(1., .3, .25); }
    m.alb = mix(fc * (.86 + .14 * ray), vec3f(.55, .2, 1.), ss(.75, .95, fw) * select(1., 0., part == 4));   // violet edges
    m.al = mix(.95, .6, fw * fw) * (.85 + .15 * ray);
    m.tr = .7; m.spec = .5; m.lift = 1.2;
  }
  return m;
}
` }));
}
