// ---- species: bigeye scad (Selar crumenophthalmus) ----
// Outlines traced on a reference 3D model (side view); thickness from its top and front views; colours from studio and
// underwater photos. Replaces the two big open schools of the lagoon: the old blue fish's big school at (33, 19) (300 fish
// at 8 m, kind 3) and the wide ring over the lagoon centre (0, 0) (300 fish at 7 m, R 40, kind 0).
// Scads are jacks: dense, fast schools roaming over sand and in mid-water by day (they feed at night), body-and-tail
// swimmers that never graze. Two separate dorsal fins, a deeply forked tail, a line of bony scutes on the rear of the
// side, a very big eye. Mirror-silver flanks: whole schools flash as they turn. Up to ~30 cm, commonly 20-25 cm.
REEF_SPECIES.push({
  id: 'scad', name: 'Bigeye scad', cruiseBL: 3.5, oldKeep: .65,   // fast roaming schools; 65% of the old fish (lighter to draw)
  // flashing: now and then a quick roll onto the side (up to ~40 degrees) that flashes the mirror flank in the light
  flash: { every: 22, ang: .7 },
  old: [{ at: [33, 19] }, { at: [0, 0] }], oldScale: 1., oldSpeed: 1.,
  geo: {
    top: [[.5, .0105], [.483, .026], [.4474, .0474], [.4035, .0684], [.3596, .0877], [.2719, .1088], [.1842, .1211], [.0965, .1246], [.0088, .1211],
      [-.0789, .1088], [-.1667, .0807], [-.2368, .0526], [-.2807, .0368], [-.3018, .0316]],
    bot: [[.5, -.007], [.488, -.0195], [.4561, -.0404], [.4123, -.0596], [.3596, -.0807], [.2719, -.1053], [.1842, -.1211], [.0965, -.1263], [.0088, -.1193],
      [-.0789, -.0982], [-.1667, -.0667], [-.2368, -.0351], [-.2807, -.0175], [-.3018, -.0105]],
    wid: [[-.302, .012], [-.22, .024], [-.1, .045], [.05, .057], [.2, .06], [.32, .054], [.42, .042], [.48, .025], [.5, .01]],
    lens: 1.05,
    dorsal: { edge: [[.2018, .1193], [.1754, .1614], [.1456, .2105], [.1228, .1702], [.0965, .1246]], spines: [1., 8, .1] },
    dorsal2: { edge: [[.0526, .1228], [.0439, .2281], [.0175, .193], [-.0263, .1509], [-.0789, .1263], [-.1667, .0982], [-.2456, .0596], [-.286, .0386]] },
    anal: { edge: [[.0175, -.1193], [-.0123, -.1807], [-.0579, -.1754], [-.0825, -.1035], [-.1667, -.0702], [-.2456, -.0333], [-.2842, -.0158]], spines: [.1, 2, .2] },
    tail: { root: [-.296, .034, -.011], edge: [[-.4947, .1018], [-.4298, .0526], [-.386, .0035], [-.4298, -.0456], [-.5053, -.086]] },
    pec: { A: [.2158, -.0211], B: [.2088, -.0456], edge: [[.0754, -.0509], [.1281, -.0596], [.1754, -.0579]], tilt: .1 },
    pel: { A: [.1702, -.1193], B: [.1316, -.1246], edge: [[.1386, -.2246], [.1211, -.186], [.1105, -.1404]], spread: .03 },
    eye: { x: .3684, y: .0211, r: .039 },
  },
  swim: { wave: .8, tail: .12, start: .25, pec: .4, ripple: .004, fold: .04, style: 1 },
  beh: { type: 'roamer', size: [.2, .28], group: [60, 200], radius: 7, cruise: .7, graze: .5, flee: 3.4, spacing: 1.1, depth: [3, 25], peck: false },
  wgsl: /*wgsl*/`
// bigeye scad: mirror-silver flanks and belly, a dark blue-green back with an olive-gold sheen, a yellow stripe from the
// top of the gill cover to the tail base (faint in some fish, bright in others), a small black spot on the upper edge of
// the gill cover, a line of scutes on the rear of the side, a huge silver-gold eye; tail and second dorsal yellowish-dusky,
// the other fins clear. The silver is a real mirror (rfMirror): it shows the water and the sky, and flashes as it turns.
fn rf_scad(part: i32, q: vec2f, sd: f32, fw: f32) -> RfMat {
  var m: RfMat; m.al = 1.; m.spec = 1.2; m.lift = .3;
  if (part == 0) {
    // the line between the dark back and the silver side runs from above the eye along the upper third to the tail base
    let bk = mix(.012, .075, sat((q.x + .3) / .5)) - .03 * ss(.25, .45, q.x) + .004 * sin(q.x * 30. + sd * 6.);
    let back = ss(bk - .02, bk + .025, q.y);
    var alb = mix(vec3f(.78, .8, .82), vec3f(.07, .18, .17), back);                     // silver / dark blue-green back
    alb = mix(alb, vec3f(.32, .34, .16), back * ss(bk + .08, bk + .02, q.y) * .7);     // olive-gold sheen at the edge of the back
    // the yellow stripe just under the back line, from the gill cover to the tail base
    let ys = bk - .022;
    let ystr = (.25 + .6 * fract(sd * 5.37)) * ss(.012, .005, abs(q.y - ys)) * ss(.25, .2, q.x) * ss(-.31, -.27, q.x);
    alb = mix(alb, vec3f(1., .78, .1), ystr);
    // scutes: a row of small bony plates along the straight rear part of the lateral line
    let sx = fract(q.x * 70.);
    let scu = ss(.011, .005, abs(q.y - .004)) * ss(-.02, -.07, q.x) * ss(-.31, -.28, q.x);
    let plate = ss(.42, .3, abs(sx - .5));                                             // each scute a separate plate
    alb *= 1. - .4 * scu * (1. - plate * .6);
    // small overlapping scales (the same grid as the mirror facets): darker rims on the back and upper flank, faint on the
    // silver (where they break up the mirror); none on the head, the stripe, the scutes or the tail base
    let arcs = rfScaleArcs(q, vec2f(150., 115.)) * ss(.25, .2, q.x) * ss(-.3, -.26, q.x) * (1. - ystr) * (1. - scu);
    let upf = ss(ys - .03, ys + .01, q.y);
    alb *= 1. - arcs * mix(.12, .4, upf);
    // black spot on the upper edge of the gill cover, darker lips, golden cheek
    alb = mix(alb, vec3f(.02), ss(.011, .007, length((q - vec2f(.245, .036)) * vec2f(1.3, 1.))));
    alb = mix(alb, vec3f(.9, .82, .55), ss(.5, .2, abs(q.x - .31) * 4. + abs(q.y + .035) * 5.) * .45 * (1. - back));   // golden cheek
    let gl = rfGill(q, vec2f(.255, .075), vec2f(.238, -.005), vec2f(.265, -.08));   // the gill cover's edge, through the black spot: a faint darker line (set it in the studio)
    alb *= 1. - .22 * ss(.006, .0015, abs(gl.x)) * gl.y;
    alb = rfLips(alb, q, vec2f(0.5, 0.0), vec2f(0.42, -0.035), 0.004, 0.01, vec3f(0.55, 0.56, 0.6));   // mouth and lips
    let bel = ss(-.03, -.09, q.y);                                                     // white belly
    alb = mix(alb, vec3f(.93, .94, .95), bel);
    alb *= .95 + .1 * sd;
    m.alb = alb;
    let mo = rfMouth(q, vec2f(.5, 0.), vec2f(.42, -.035), .004, .01);
    m.mir = (1. - max(mo.x, max(mo.y, mo.z))) * mix(.85, .12, back) * (1. - ystr * .65) * (1. - .3 * scu * plate) * (1. - .35 * bel) * (1. - .3 * arcs);
    m.spec = mix(.4, .7, back);
    m.lift = .9 * ystr + .2 + .6 * bel;
    m.sv = .15 * back;                                                                 // a little blue iridescence on the back
  } else if (part == 6) {
    m.alb = rfEye(q, vec3f(.7, .66, .5), vec3f(.97, .95, .88));
    m.spec = 2.;
  } else {
    let ray = rfRay(part, q);
    var fc = vec3f(.88, .9, .9); var al = .4;
    if (part == 3) { fc = mix(vec3f(.85, .75, .3), vec3f(.35, .33, .2), ss(.42, .5, abs(q.x) + abs(q.y) * .3)); al = .85; }   // tail: yellowish, dusky tips
    if (part == 1 && q.x < .07) { fc = vec3f(.8, .75, .45); al = .6; }                                                       // second dorsal
    if (part == 1 && q.x >= .07) { fc = vec3f(.6, .62, .62); al = .55; }                                                     // first dorsal (spiny)
    m.alb = fc * (.85 + .15 * ray);
    m.al = mix(al + .1, al * .7, fw * fw) * (.85 + .15 * ray);
    m.tr = .6; m.spec = .6; m.lift = .6 * f32(part == 3);
  }
  return m;
}
`,
});
