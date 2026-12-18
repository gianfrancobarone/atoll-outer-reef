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
    top: [[-.3208, .0285], [-.3067, .0363], [-.2846, .0334], [-.2458, .0417], [-.1976, .0908], [-.1391, .1478], [-.0518, .1798], [.0108, .1866], [.1048, .1932], [.1729, .1886],
      [.2541, .1828], [.2997, .1678], [.3151, .1553], [.3607, .1151], [.3881, .0862], [.4287, .0237], [.4521, -.0289], [.4761, -.0671], [.4885, -.0859], [.4902, -.0948]],
    bot: [[-.3174, -.0401], [-.3044, -.0526], [-.2781, -.0461], [-.243, -.058], [-.1739, -.1159], [-.11, -.1421], [-.0382, -.1662], [.0593, -.1899], [.1921, -.2119], [.286, -.1921],
      [.3547, -.1583], [.4267, -.1397], [.4572, -.131], [.4627, -.1229], [.4796, -.116], [.4898, -.1054]],
    wid: [[-.3585, .0095], [-.31, .013], [-.26, .02], [-.15, .036], [-.02, .049], [.11, .057], [.2, .059], [.28, .056], [.37, .046], [.43, .034], [.47, .024], [.5, .012]],
    lens: 1.18,
    dorsal: { edge: [[.2983, .1684], [.2851, .2078], [.2852, .2538], [.241, .2867], [.2272, .3104], [.1781, .326], [.1441, .3351], [.0553, .3408], [-.009, .3331], [-.0514, .3199], [-.1246, .3162], [-.2073, .2624], [-.2531, .1818], [-.3002, .0896], [-.2809, .0583], [-.2484, .0417]], spines: [.3, 9, .3] },
    anal: { edge: [[.0589, -.1898], [-.0339, -.2533], [-.0766, -.2487], [-.1154, -.2591], [-.2459, -.2182], [-.2954, -.1556], [-.3037, -.0999], [-.2911, -.065], [-.2655, -.0487]], spines: [.16, 3, .25] },
    tail: { root: [-.3075, .0365, -.0524], edge: [[-.4426, .1633], [-.4648, .1684], [-.5032, .0986], [-.5158, .0372], [-.5124, -.0175], [-.5188, -.0557], [-.5095, -.1183], [-.5129, -.1578], [-.4611, -.1478]] },
    pec: { A: [.2293, -.083], B: [.2092, -.124], edge: [[.0736, -.0128], [.0518, -.0385], [.0526, -.0721], [.0651, -.106], [.0939, -.138]], tilt: .22 },
    pel: { A: [.192, -.193], B: [.1446, -.2008], edge: [[.1426, -.3222], [.1096, -.3701], [.0959, -.3722], [.0891, -.3562], [.0782, -.3293], [.069, -.3078], [.0691, -.2469], [.1084, -.1944]], spread: .035 },
    eye: { x: .3487, y: .0115, r: .0316, pupil: .454, dome: .438 },   // pupil: as in its rfEyeP call; dome: how far it bulges
    mouth: { tip: [.4802, -.0977], corner: [.443, -.1221], bend: .0041, th: .0233, lip: 0 },   // as in its rfLips call
    gill: { top: [.2662, .0025], bow: [.2525, -.0684], bot: [.3451, -.1369] },   // as in its rfGill call
  },
  // swimming: wave (cycles per body length), tail amplitude (fraction of length), where the wave starts (x), pectoral
  // beat (radians); fin ripple, how much dorsal / anal fold at speed, style: 0 pectoral rower
  swim: { wave: .9, tail: .12, start: .32, pec: 1.05, ripple: .01, fold: .05, style: 0 },
  // behaviour: type and its numbers
  beh: { type: 'roamer', size: [.15, .23], group: [20, 60], radius: 4, cruise: .38, graze: .35, flee: 2.6, spacing: 1.2, depth: [1.5, 10] },
  // the look sliders (RF_LOOK; what is left out is at its default)
  look: { body: { spec: .56 }, eye: { metal: .98, sheen: .75, bright: 1.11, sat: 2.52 } },
  wgsl: /*wgsl*/`
// convict tang: pale grey-white, olive-yellow back, whiter belly, six dark bars (eye, four on the body, two marks on the
// tail base), each fish a little different; see-through faintly yellow fins
fn rfBar(q: vec2f, x0: f32, y0: f32, x1: f32, y1: f32, w: f32, sd: f32) -> f32 {
  let u = (q.y - y0) / (y1 - y0);
  let xc = x0 + (x1 - x0) * u + .0035 * sin(q.y * 37. + sd * 41.) + .002 * sin(q.y * 83. + sd * 13.);
  let ww = w * (1. + .25 * sin(q.y * 23. + sd * 29.));
  return ss(ww, ww * .35, abs(q.x - xc)) * ss(-.06, .1, u) * ss(1.1, .92, u);
}
// (each fish's bars its own, rfPN: the same six, but each moved along the body (about 0.8% of its length for one fish
// in three), its width (about 15%) and slant its own, and now and then (about one bar in 25) broken across; more
// with vary. The eye bar only wider or narrower)
fn rfBarV(q: vec2f, x0: f32, y0: f32, x1: f32, y1: f32, w: f32, sd: f32, k: f32, mv: f32) -> f32 {
  let dx = mv * .008 * rfPN(sd, k); let tl = mv * .006 * rfPN(sd, k + .4);
  let ww = w * max(.3, 1. + .15 * rfPN(sd, k + .8));
  var b = rfBar(q, x0 + dx - tl, y0, x1 + dx + tl, y1, ww, sd);
  let u = (q.y - y0) / (y1 - y0); let gc = .25 + .5 * hs(sd * 7.7 + k); let gh = .04 + .06 * hs(sd * 3.1 + k);
  if (hs(sd * 11.3 + k * 1.7) < .04 * rfPV) { b *= ss(gh * .6, gh, abs(u - gc)); }
  return b;
}
fn rf_convictTang(part: i32, q: vec2f, sd: f32, fw: f32) -> RfMat {
  var m: RfMat; m.al = 1.; m.spec = 1.;
  if (part == 0) {
    var alb = mix(vec3f(.9, .91, .86), vec3f(.74, .75, .54), ss(.05, .25, q.y));
    alb = mix(alb, vec3f(.96, .96, .93), ss(-.07, -.19, q.y));
    alb *= .95 + .1 * sd;
    let j = (fract(sd * vec4f(7.3, 13.1, 19.7, 29.3)) - .5) * .012;
    var bar = rfBarV(q, .3166, .1572, .3646, -.1223, .019, sd, 1., 0.);
    bar = max(bar, rfBarV(q, .238 + j.x, .2166, .2057 + j.x, -.1066, .022, sd + .3, 2., 1.));
    bar = max(bar, rfBarV(q, .0677 + j.y, .2358, .0328 + j.y, -.1834, .024, sd + .5, 3., 1.));
    bar = max(bar, rfBarV(q, -.1114 + j.z, .1991, -.0939 + j.z, -.1677, .023, sd + .7, 4., 1.));
    bar = max(bar, rfBarV(q, -.2336 + j.w, .1083, -.2162 + j.w, -.1415, .02, sd + .9, 5., 1.));
    bar = max(bar, ss(.014, .008, length(q - vec2f(-.3306, -.0052))));
    bar = max(bar, ss(.014, .008, length(q - vec2f(-.3358, -.0699))));
    bar *= .92;
    alb = mix(alb, vec3f(.022, .026, .034), bar);
    alb = mix(alb, vec3f(.25, .24, .2), ss(.47, .49, q.x) * ss(.012, .004, abs(q.y + .094)));
    let gl = rfGill(q, vec2f(.2662, .0025), vec2f(.2525, -.0684), vec2f(.3451, -.1369));   // the gill cover's edge (a faint darker line)
    alb *= 1. - .22 * ss(.006, .0015, abs(gl.x)) * gl.y;
    alb = rfLips(alb, q, vec2f(.4802, -.0977), vec2f(.443, -.1221), .0041, .0233, vec3f(.604, .6, .588));   // mouth and lips
    m.alb = alb;
    m.sv = (.38 + .25 * ss(.1, -.18, q.y)) * (1. - bar * .8) * ss(-.36, -.3, q.x);
    m.spec = 1.6;
  } else if (part == 6) {
    m.alb = rfEyeP(q, vec3f(.467, .463, .482), vec3f(1), .454);
  } else {
    var fc = vec3f(.859, .839, .6);
    if (part == 3) { fc = vec3f(.88, .87, .72); } else if (part == 4) { fc = vec3f(.871, .867, .855); } else if (part == 5) { fc = vec3f(.9, .9, .84); }
    let ray = rfRay(part, q);
    m.alb = fc * (.88 + .12 * ray) * (.95 + .1 * sd);
    m.al = mix(.92, .45, fw * fw) * (.8 + .2 * ray);
    m.tr = .6; m.spec = .3;
  }
  return m;
}
`,
});
