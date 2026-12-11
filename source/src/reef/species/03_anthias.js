// ---- species: lyretail anthias / sea goldie (Pseudanthias squamipinnis): females + males ----
// Outlines traced on a reference side view of a female; the male shares the body, with his long third dorsal spine,
// longer lyre tail tips and longer pelvic fins. Replaces the old orange-pink fish (kind 2): its 32 small groups hovering
// by the lagoon rock and its big school.
// Males and females: a territorial male keeps a harem of about 5-10 females (a big aggregation is many harems side by
// side), so every group gets one male per 8 fish, counted, never by chance, and at least one male even in a small group.
// Females reach about 7 cm, males about 15 cm.
{
  const F = {
    top: [[.4989, -.0132], [.4897, .0086], [.4697, .04], [.4382, .0772], [.3953, .1144], [.3467, .143], [.3009, .1562], [.1865, .1642], [.0721, .1562], [-.0423, .1344],
      [-.1224, .1087], [-.1682, .0772], [-.1968, .0612], [-.214, .0572]],
    bot: [[.4989, -.0212], [.4811, -.0486], [.4439, -.0772], [.3867, -.0944], [.3009, -.103], [.1865, -.1058], [.0721, -.1001], [.0149, -.0898], [-.0538, -.0772],
      [-.1224, -.0629], [-.1796, -.0543], [-.214, -.0526]],
    wid: [[-.214, .016], [-.15, .024], [-.05, .038], [.1, .05], [.22, .055], [.32, .052], [.4, .042], [.46, .03], [.5, .012]],
    lens: 1.05,
    dorsal: { edge: [[.3152, .1516], [.3009, .1791], [.2826, .2145], [.2551, .2632], [.2197, .3415], [.2082, .242], [.1579, .2248], [.0721, .2145], [-.0137, .2002],
      [-.0995, .1773], [-.1539, .1516], [-.1751, .1144], [-.1596, .0744], [-.1367, .0601]], spines: [.32, 9, .35] },
    anal: { edge: [[.0177, -.083], [-.0137, -.1087], [-.0652, -.1287], [-.1339, -.1413], [-.1951, -.139], [-.1825, -.1058], [-.1539, -.0744]], spines: [.15, 3, .3] },
    tail: { root: [-.205, .055, -.05], edge: [[-.4485, .2134], [-.3856, .1344], [-.3284, .083], [-.3055, .0372], [-.3284, -.0086], [-.397, -.0543], [-.5, -.0887]] },
    pec: { A: [.2723, .0029], B: [.2695, -.0543], edge: [[.15, .012], [.112, -.012], [.102, -.045], [.118, -.075], [.16, -.088]], tilt: .25 },
    pel: { A: [.2637, -.099], B: [.2351, -.1035], edge: [[.0664, -.1974], [.08, -.17], [.1, -.14]], spread: .04 },
    eye: { x: .4222, y: .0154, r: .0286 },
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
  REEF_SPECIES.push(reefBehave({ ...ANTH_CLOUD, id: 'anthias', name: 'Lyretail anthias', old: [{ kind: 2 }], oldScale: .5, dart: ANTH_DART, geo: F, swim, beh, wgsl: /*wgsl*/`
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
    // violet line: eye to pectoral base
    let a = vec2f(.4096, -.0132); let b = vec2f(.2666, -.0578); let t = sat(dot(q - a, b - a) / dot(b - a, b - a));
    let dl = length(q - a - (b - a) * t);
    alb = mix(alb, vec3f(.7, .3, 1.), ss(.007, .003, dl) * ss(1.05, .9, t));
    // violet arc over the TOP of the eye only (front to back across the upper rim), thinning and fading at both ends;
    // the lower rim stays orange-gold
    let ev = (q - vec2f(.4222, .0154)) / .0286;
    let arc = ss(-.15, .45, ev.y / max(length(ev), 1e-3));
    alb = mix(alb, vec3f(.65, .25, .95), ss(.014, .006, abs(rfEr - 1.25) * .0286 / mix(.4, 1., arc)) * arc);
    alb *= .93 + .14 * sd;
    let gl = rfGill(q, vec2f(.3764, .1135), vec2f(.3478, -.0132), vec2f(.3707, -.0705));   // the gill cover's edge: a faint darker line (a starting point: set it in the studio)
    alb *= 1. - .22 * ss(.006, .0015, abs(gl.x)) * gl.y;
    alb = rfLips(alb, q, vec2f(0.5, -0.017), vec2f(0.468, -0.028), 0.003, 0.011, vec3f(1.0, 0.45, 0.25));   // mouth and lips
    m.alb = alb; m.sv = .14;
  } else if (part == 6) {
    m.alb = rfEye(q, vec3f(.05, .25, .22), vec3f(.2, .45, .35));
  } else {
    let ray = rfRay(part, q);
    var fc = vec3f(1., .82, .1);
    if (part == 1) { fc = mix(vec3f(.85, .8, .15), vec3f(1., .78, .1), ss(.25, .15, q.y)); }
    m.alb = fc * (.86 + .14 * ray);
    m.al = mix(.92, .55, fw * fw) * (.85 + .15 * ray);
    m.tr = .7; m.spec = .5; m.lift = 1.1;
  }
  return m;
}
` }));
  const M = { ...F,
    dorsal: { ...F.dorsal, edge: [[.3152, .1516], [.3009, .1791], [.2826, .2145], [.2551, .2632], [.1, .43], [.2, .25], [.1579, .2348], [.0721, .2245], [-.0137, .2102],
      [-.0995, .1873], [-.1539, .1616], [-.1751, .1144], [-.1596, .0744], [-.1367, .0601]] },
    tail: { ...F.tail, edge: [[-.5, .24], [-.4, .14], [-.33, .085], [-.305, .037], [-.33, -.01], [-.41, -.065], [-.5, -.125]] },
    pel: { ...F.pel, edge: [[.03, -.22], [.06, -.18], [.1, -.14]] },
  };
  REEF_SPECIES.push(reefBehave({ ...ANTH_CLOUD, id: 'anthiasM', name: 'Lyretail anthias (male)', variantOf: 'anthias', share: .125, old: [{ kind: 2 }], oldScale: .85, dart: ANTH_DART,
    geo: M, swim, beh: { ...beh, size: [.1, .14] }, wgsl: /*wgsl*/`
// lyretail anthias, male: lilac-pink body with orange-red spots on the scales, an orange-red stripe from the eye, a red
// patch on the pectoral fin, red fins edged with electric violet, magenta tail, yellow anal fin; turquoise eye
fn rf_anthiasM(part: i32, q: vec2f, sd: f32, fw: f32) -> RfMat {
  var m: RfMat; m.al = 1.; m.spec = 1.1; m.lift = 1.2;
  if (part == 0) {
    let su = q * vec2f(95., 70.); let row = floor(su.y); let sx = su.x + row * .5;
    let f2 = vec2f(fract(sx), fract(su.y)) - .5;
    let dot1 = ss(.2, .08, length(f2)) * ss(.3, .15, q.x);
    var alb = mix(vec3f(.85, .5, .78), vec3f(.95, .55, .6), ss(.0, .15, q.y));
    alb = mix(alb, vec3f(1., .42, .18), dot1 * .7);
    alb = mix(alb, vec3f(1., .55, .45), ss(.3, .42, q.x));               // orange-pink head
    let a = vec2f(.4096, -.0132); let b = vec2f(.2666, -.0578); let t = sat(dot(q - a, b - a) / dot(b - a, b - a));
    alb = mix(alb, vec3f(1., .3, .08), ss(.009, .004, length(q - a - (b - a) * t)) * ss(1.05, .9, t));
    alb *= .93 + .14 * sd;
    let gl = rfGill(q, vec2f(.3764, .1135), vec2f(.3478, -.0132), vec2f(.3707, -.0705));   // the gill cover's edge: a faint darker line (a starting point: set it in the studio)
    alb *= 1. - .22 * ss(.006, .0015, abs(gl.x)) * gl.y;
    alb = rfLips(alb, q, vec2f(0.5, -0.017), vec2f(0.468, -0.028), 0.003, 0.011, vec3f(0.72, 0.32, 0.88));   // mouth and lips
    m.alb = alb; m.sv = .22;
  } else if (part == 6) {
    m.alb = rfEye(q, vec3f(.05, .35, .45), vec3f(.2, .75, .85));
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
