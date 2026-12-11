// ---- species: convict tang / convict surgeonfish (Acanthurus triostegus) ----
// Outlines traced on a reference side view; thickness from a view from above.
REEF_SPECIES.push({
  id: 'convictTang', name: 'Convict tang', cruiseBL: 1.5,   // roams the reef flat grazing: ~1-2 body lengths/s
  // big foraging aggregations raid the reef flat in surges (swamping the damselfish territories): stop-and-go pulses
  // (speed 0.35-1.65 x cruising, ~14 s each) and a looser school (1.3 x the spread)
  pulse: { amp: .65, period: 14 }, spread: 1.3,
  // replaces the old banded fish (kind 4: its small groups and its big lagoon school) and the big lagoon school of
  // kind 5 at (-9.5, 11.5), 460 fish at 6 m: convict tangs graze in groups of dozens and in big schools of hundreds
  old: [{ kind: 4 }, { at: [-9.5, 11.5] }], oldKeep: .5,   // half of the old fish (lighter to draw)
  geo: {
    top: [[.4991, -.0873], [.4886, -.0681], [.4607, -.0279], [.4258, .0218], [.3821, .083], [.3297, .1467], [.2686, .2009], [.1987, .2358], [.1201, .2533], [.0415, .255],
      [-.0459, .2376], [-.1332, .2009], [-.2118, .1415], [-.2729, .083], [-.3122, .0332], [-.3428, .007], [-.3585, .0017]],
    bot: [[.4991, -.1013], [.4782, -.124], [.4345, -.1467], [.3734, -.1677], [.286, -.1921], [.1812, -.2096], [.0764, -.2148], [-.0109, -.2052],
      [-.0983, -.1764], [-.1856, -.1354], [-.2555, -.1048], [-.3079, -.0891], [-.3428, -.0803], [-.3585, -.0769]],
    wid: [[-.3585, .0095], [-.31, .013], [-.26, .02], [-.15, .036], [-.02, .049], [.11, .057], [.2, .059], [.28, .056], [.37, .046], [.43, .034], [.47, .024], [.5, .012]],
    lens: 1.18,
    dorsal: { edge: [[.2441, .2236], [.2057, .3013], [.155, .3406], [.0764, .3581], [-.0284, .3563], [-.1332, .3354], [-.2205, .2865], [-.2773, .2114], [-.3096, .1223], [-.3297, .0393], [-.3428, .0087]], spines: [.3, 9, .3] },
    anal: { edge: [[.0153, -.2079], [-.0284, -.2603], [-.0983, -.2795], [-.1856, -.2638], [-.2555, -.2201], [-.3035, -.159], [-.3341, -.0943], [-.3428, -.0803]], spines: [.16, 3, .25] },
    tail: { root: [-.336, .012, -.085], edge: [[-.4913, .1118], [-.476, .03], [-.4651, -.048], [-.474, -.125], [-.4869, -.2052]] },
    pec: { A: [.2293, -.083], B: [.2092, -.124], edge: [[.0415, .0175], [.055, -.05], [.0939, -.138]], tilt: .22 },
    pel: { A: [.192, -.193], B: [.142, -.208], edge: [[.0834, -.3651], [.105, -.31], [.125, -.25]], spread: .035 },
    eye: { x: .3341, y: .0856, r: .0314 },
  },
  // swimming: wave (cycles per body length), tail amplitude (fraction of length), where the wave starts (x), pectoral
  // beat (radians); fin ripple, how much dorsal / anal fold at speed, style: 0 pectoral rower
  swim: { wave: .9, tail: .12, start: .32, pec: 1.05, ripple: .01, fold: .05, style: 0 },
  // behaviour: type and its numbers
  beh: { type: 'roamer', size: [.15, .23], group: [20, 60], radius: 4, cruise: .38, graze: .35, flee: 2.6, spacing: 1.2, depth: [1.5, 10] },
  wgsl: /*wgsl*/`
// convict tang: pale grey-white, olive-yellow back, whiter belly, six dark bars (eye, four on the body, two marks on the
// tail base), each fish a little different; see-through faintly yellow fins
fn rfBar(q: vec2f, x0: f32, y0: f32, x1: f32, y1: f32, w: f32, sd: f32) -> f32 {
  let u = (q.y - y0) / (y1 - y0);
  let xc = x0 + (x1 - x0) * u + .0035 * sin(q.y * 37. + sd * 41.) + .002 * sin(q.y * 83. + sd * 13.);
  let ww = w * (1. + .25 * sin(q.y * 23. + sd * 29.));
  return ss(ww, ww * .35, abs(q.x - xc)) * ss(-.06, .1, u) * ss(1.1, .92, u);
}
fn rf_convictTang(part: i32, q: vec2f, sd: f32, fw: f32) -> RfMat {
  var m: RfMat; m.al = 1.; m.spec = 1.;
  if (part == 0) {
    var alb = mix(vec3f(.9, .91, .86), vec3f(.74, .75, .54), ss(.05, .25, q.y));
    alb = mix(alb, vec3f(.96, .96, .93), ss(-.07, -.19, q.y));
    alb *= .95 + .1 * sd;
    let j = (fract(sd * vec4f(7.3, 13.1, 19.7, 29.3)) - .5) * .012;
    var bar = rfBar(q, .3166, .1572, .3646, -.1223, .019, sd);
    bar = max(bar, rfBar(q, .238 + j.x, .2166, .2057 + j.x, -.1066, .022, sd + .3));
    bar = max(bar, rfBar(q, .0677 + j.y, .2358, .0328 + j.y, -.1834, .024, sd + .5));
    bar = max(bar, rfBar(q, -.1114 + j.z, .1991, -.0939 + j.z, -.1677, .023, sd + .7));
    bar = max(bar, rfBar(q, -.2336 + j.w, .1083, -.2162 + j.w, -.1415, .02, sd + .9));
    bar = max(bar, ss(.014, .008, length(q - vec2f(-.3306, -.0052))));
    bar = max(bar, ss(.014, .008, length(q - vec2f(-.3358, -.0699))));
    bar *= .92;
    alb = mix(alb, vec3f(.022, .026, .034), bar);
    alb = mix(alb, vec3f(.25, .24, .2), ss(.47, .49, q.x) * ss(.012, .004, abs(q.y + .094)));
    let gl = rfGill(q, vec2f(.2839, .1617), vec2f(.2525, .0542), vec2f(.2776, -.1498));   // the gill cover's edge: a faint darker line (a starting point: set it in the studio)
    alb *= 1. - .22 * ss(.006, .0015, abs(gl.x)) * gl.y;
    alb = rfLips(alb, q, vec2f(0.5, -0.094), vec2f(0.474, -0.101), 0.0, 0.011, vec3f(0.33, 0.33, 0.31));   // mouth and lips
    m.alb = alb;
    m.sv = (.38 + .25 * ss(.1, -.18, q.y)) * (1. - bar * .8) * ss(-.36, -.3, q.x);
    m.spec = 1.6;
  } else if (part == 6) {
    m.alb = rfEye(q, vec3f(.62, .46, .14), vec3f(.85, .7, .3));
  } else {
    var fc = vec3f(.86, .84, .6);
    if (part == 3) { fc = vec3f(.88, .87, .72); } else if (part == 4) { fc = vec3f(.9, .82, .48); } else if (part == 5) { fc = vec3f(.9, .9, .84); }
    let ray = rfRay(part, q);
    m.alb = fc * (.88 + .12 * ray) * (.95 + .1 * sd);
    m.al = mix(.92, .45, fw * fw) * (.8 + .2 * ray);
    m.tr = .6; m.spec = .3;
  }
  return m;
}
`,
});
