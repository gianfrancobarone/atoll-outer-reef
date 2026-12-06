// ---- species: sleek unicornfish (Naso hexacanthus) ----
// Outline traced on an underwater side photo (levelled), details from a studio side view; thickness from surgeonfish
// proportions (no view from above). Takes the two big mid-water schools on the outer slope: (126, 40) 380 fish at 16 m
// and (-60, 124) 340 fish at 18 m (old kind 0). Sleek unicornfish (no horn, despite the name) swim in loose groups in
// open water along outer reef drop-offs, picking plankton, rowing with their pectoral fins; 50-75 cm. Plain countershaded
// grey (blue-grey to olive-brown, per fish), and they can change colour in seconds: pale blue (at cleaning stations) or
// a display pattern (dark head and back, white bars behind the head, a pale flank patch).
REEF_SPECIES.push({
  id: 'sleekUnicorn', name: 'Sleek unicornfish', cruiseBL: 1.6,
  old: [{ at: [126, 40] }, { at: [-60, 124] }], oldScale: 1.6,
  oldKeep: .335,  // a third of the old schools' fish (big fish, lighter to draw): ~125 and ~115
  // now and then a roll that shows the pale flank to the light (as sardines do, a little gentler)
  flash: { every: 18, ang: .45 },
  geo: {
    top: [[.5, .0049], [.484, .0272], [.4506, .058], [.4074, .0864], [.358, .1111], [.3025, .1292], [.2346, .1321], [.1481, .1395], [.0494, .137],
      [-.0494, .1259], [-.1481, .1049], [-.2222, .0778], [-.284, .0479], [-.3148, .0395], [-.3358, .0272]],
    bot: [[.5, -.0173], [.4815, -.0444], [.4444, -.0765], [.3827, -.1074], [.3086, -.1309], [.2099, -.1481], [.1111, -.1451], [.0123, -.137],
      [-.0864, -.121], [-.1852, -.0864], [-.2593, -.0444], [-.3086, -.016], [-.3358, .0049]],
    wid: [[-.3358, .01], [-.29, .014], [-.2, .026], [-.08, .04], [.05, .048], [.18, .05], [.28, .047], [.37, .04], [.44, .028], [.48, .018], [.5, .008]],
    lens: 1.1,
    dorsal: { edge: [[.3025, 0.1361], [.2346, 0.1587], [.1481, 0.1661], [.0494, 0.1636], [-.0494, 0.1525], [-.1481, 0.1315], [-.2222, 0.1044], [-.284, 0.0723], [-.3148, 0.0447]], spines: [.3, 6, .2] },
    anal: { edge: [[.1111, -0.1595], [.0123, -0.1624], [-.0864, -0.1463], [-.1852, -0.1118], [-.2593, -0.0698], [-.3086, -0.0212]], spines: [.12, 2, .2] },
    tail: { root: [-.33, .03, .0], edge: [[-.4975, .1778], [-.479, .0988], [-.4667, .0148], [-.4765, -.0679], [-.4877, -.158]] },
    pec: { A: [.2988, -.0148], B: [.2914, -.0395], edge: [[.1852, -.0247], [.2222, -.0321], [.2593, -.037]], tilt: .18 },
    pel: { A: [.2815, -.1074], B: [.2593, -.1136], edge: [[.2321, -.1259], [.2469, -.121], [.2568, -.116]], spread: .03 },
    eye: { x: .3556, y: .0593, r: .026 },
  },
  // body-and-tail swimming like the sardines (a travelling wave growing toward the tail), the pectorals helping
  swim: { wave: 1., tail: .13, start: .2, pec: .6, ripple: .008, fold: .04, style: 1 },
  beh: { type: 'roamer', size: [.4, .6], group: [20, 80], radius: 7, cruise: .6, graze: .5, flee: 2.5, spacing: 1.6, depth: [6, 30], peck: false },
  wgsl: /*wgsl*/`
// sleek unicornfish: countershaded plain grey (each fish between blue-grey and olive-brown), darker back, pale belly; a
// dark curved edge to the gill cover, a darker line where the cheek meets the gill cover; dorsal and anal fins grey-blue
// with a pale blue edge; tail blue-grey with lighter rays; pectorals translucent yellowish; two dark bony plates
// (scalpels) on the tail base; silvery eye; grey lips.
// Colour change (per fish, now and then, faded over 1.5 s, held ~4 s; time from g.cam.w): pale blue (cleaning-station
// colour) or the display pattern (dark head and back, white bars behind the head, a pale flank patch, yellow-green anal
// fin). x: how far into it (0-1); y: 0 pale blue, 1 display.
fn rfNasoMood(sd: f32) -> vec2f {
  let Pm = 70. * mix(.6, 1.4, fract(sd * 13.7));
  let cy = g.cam.w / Pm + sd * 9.3; let k = floor(cy); let u = fract(cy) * Pm;
  let on = ss(0., 1.5, u) * (1. - ss(5.5, 7., u));
  let kind = select(0., 1., fract(sin((k + sd * 31.) * 12.9898) * 43758.5453) > .6);
  return vec2f(on, kind);
}
fn rf_sleekUnicorn(part: i32, q: vec2f, sd: f32, fw: f32) -> RfMat {
  var m: RfMat; m.al = 1.; m.spec = .9; m.lift = .5;
  let md = rfNasoMood(sd);
  let blue = md.x * (1. - md.y); let disp = md.x * md.y;
  // the fish's own shade: most blue-grey, about 3 in 10 olive-brown (both seen in the same schools)
  let olive = ss(.32, .26, fract(sd * 3.71));
  let base = mix(vec3f(.72, .8, .87), vec3f(.72, .74, .5), olive) * (.92 + .16 * fract(sd * 7.9));   // light grey
  if (part == 0) {
    let back = ss(-.02, .11, q.y);
    var alb = mix(base, base * vec3f(.62, .66, .7), back);                                // darker back
    alb = mix(alb, vec3f(.84, .88, .88), ss(-.04, -.12, q.y) * .8);                         // pale belly
    // scalpels: two dark oval plates on each side of the tail base
    let sc = max(ss(1., .7, length((q - vec2f(-.297, .014)) / vec2f(.016, .006))), ss(1., .7, length((q - vec2f(-.325, .016)) / vec2f(.012, .005))));
    alb = mix(alb, vec3f(.15, .17, .2), sc * .85);
    alb = rfLips(alb, q, vec2f(.5, -.006), vec2f(.478, -.016), 0., .01, base * .75);   // mouth and lips
    // colour change: pale blue all over / the display pattern
    alb = mix(alb, mix(vec3f(.62, .8, .98), vec3f(.85, .93, 1.), ss(0., -.1, q.y)), blue * .85);
    var dp = mix(vec3f(.86, .87, .72), vec3f(.12, .14, .17), max(ss(.0, .06, q.y), ss(.25, .32, q.x)));   // dark head and back
    let bars = max(ss(.008, .002, abs(q.x - .215)), max(ss(.007, .002, abs(q.x - .18)), ss(.006, .002, abs(q.x - .148)))) * ss(-.07, -.03, q.y) * ss(.11, .07, q.y);
    dp = mix(dp, vec3f(.92, .94, .95), bars);                                               // white bars behind the head
    dp = mix(dp, vec3f(.92, .9, .78), ss(1., .6, length((q - vec2f(.03, -.03)) / vec2f(.08, .055))));   // pale flank patch
    dp = mix(dp, vec3f(.95), ss(.01, .003, abs(length((q - vec2f(.36, .055)) / vec2f(.03, .025)) - 1.)));   // pale ring round the eye
    alb = mix(alb, dp, disp);
    // the gill cover (in every colour): a raised flap: a light rim on its edge, a thin dark gap, and a soft grey shadow
    // it casts on the body behind it; the cheek line under the eye, fainter
    let oe = length((q - vec2f(.37, -.015)) / vec2f(.12, .115));
    let gz = ss(.37, .3, q.x) * ss(-.125, -.085, q.y);
    alb = mix(alb, min(alb * 1.25 + .05, vec3f(1.)), ss(.93, .99, oe) * ss(1.0, .985, oe) * gz * .7);   // rim catching the light
    alb = mix(alb, alb * .35, ss(.012, .0, abs(oe - 1.005)) * gz);                                       // the gap
    alb = mix(alb, alb * vec3f(.62, .64, .68), ss(1.01, 1.02, oe) * ss(1.2, 1.03, oe) * gz * .8);        // grey shadow behind
    let ce = length((q - vec2f(.39, -.03)) / vec2f(.075, .06));
    alb = mix(alb, alb * .72, ss(.06, .0, abs(ce - 1.)) * ss(.39, .34, q.x) * .45);
    m.alb = alb;
    // shine: a sheen on the flank like the sardines' (skin reflection), much stronger in the pale blue colour
    // (the sheen brightens toward the light and at glancing angles; a strong mirror would show the dark water instead)
    m.sv = .35 + .4 * blue; m.lift = .75 + .6 * blue + .3 * disp * (1. - ss(.0, .06, q.y));
    m.mir = .1 * (1. - back * .6); m.spec = 1.2 + .9 * blue;
  } else if (part == 6) {
    m.alb = rfEye(q, vec3f(.55, .56, .52), vec3f(.88, .88, .8)); m.spec = 1.8;
  } else {
    let ray = rfRay(part, q);
    var fc = base * 1.05; var al = .85;
    if (part == 1 || part == 2) {                                                           // long low dorsal / anal: pale blue edge
      fc = mix(base * 1.05, vec3f(.62, .84, 1.), .5);                                  // paler than the body: a pale band
      if (part == 2) { fc = mix(fc, vec3f(.7, .85, .3), disp); }                            // display: yellow-green anal fin
      if (part == 1) { fc = mix(fc, vec3f(.4, .75, .7), disp * .7); }
      al = .9;
    }
    if (part == 3) { fc = mix(base, vec3f(.5, .7, .92), .45 + .3 * blue); al = .9; }         // tail: blue-grey, lighter rays
    if (part == 4) { fc = vec3f(.78, .74, .45); al = .45; }                                  // pectorals: translucent yellowish
    if (part == 5) { fc = base * .9; al = .6; }
    m.alb = fc * (.85 + .2 * ray);
    m.al = mix(al, al * .75, fw * fw) * (.85 + .15 * ray);
    m.tr = .5; m.spec = .6; m.lift = .3 + .4 * blue;
  }
  return m;
}
`,
});
