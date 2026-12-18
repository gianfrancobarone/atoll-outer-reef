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
    top: [[-.2983, .0259], [-.2576, .0341], [-.2286, .0489], [-.1667, .0807], [-.0688, .1053], [.0516, .1246], [.0957, .1243], [.0971, .1244], [.1862, .124], [.2756, .1107],
      [.3646, .0917], [.4111, .0734], [.46, .0539], [.4946, .0341], [.5098, .0089]],
    bot: [[-.2979, -.0095], [-.2918, -.0134], [-.264, -.0117], [-.176, -.0444], [-.1105, -.0666], [-.0125, -.0911], [.0637, -.1042], [.1598, -.1066], [.2521, -.0984], [.3596, -.0807],
      [.4123, -.0596], [.4561, -.0404], [.488, -.0195], [.5111, -.0045]],
    wid: [[-.302, .012], [-.22, .024], [-.1, .045], [.05, .057], [.2, .06], [.32, .054], [.42, .042], [.48, .025], [.5, .01]],
    lens: 1.05,
    dorsal: { edge: [[.2018, .1193], [.1754, .1614], [.0949, .2159], [.1024, .1714], [.0691, .1298]], spines: [1, 8, .1] },
    dorsal2: { edge: [[.0526, .1228], [-.011, .216], [-.0218, .2061], [-.0374, .1479], [-.0789, .1263], [-.1667, .0982], [-.2456, .0596], [-.2833, .0401], [-.266, .0289]] },
    anal: { edge: [[.0107, -.0958], [-.06, -.1404], [-.0892, -.1566], [-.0699, -.1247], [-.0728, -.1097], [-.085, -.106], [-.1022, -.0977], [-.1727, -.0752], [-.2426, -.0419], [-.2801, -.03], [-.2464, -.0118]], spines: [.1, 2, .2] },
    tail: { root: [-.2974, .0278, -.0096], edge: [[-.4705, .1024], [-.5015, .1035], [-.441, .0433], [-.386, .0035], [-.4298, -.0456], [-.4724, -.0911], [-.4799, -.1263]] },
    pec: { A: [.2158, -.0211], B: [.2088, -.0456], edge: [[.0754, -.0509], [.1281, -.0596], [.1754, -.0579]], tilt: .1 },
    pel: { A: [.2266, -.1032], B: [.1477, -.1023], edge: [[.1561, -.1834], [.1379, -.1669], [.139, -.1237]], spread: .03 },
    eye: { x: .3931, y: .0337, r: .0325, pupil: .544, dome: .247 },   // pupil: as in its eye call; dome: how far it bulges
    mouth: { tip: [.4953, .0203], corner: [.4347, -.0277], bend: .008, th: .0113, lip: 0 },   // as in its rfLips call
    gill: { top: [.2827, .0402], bow: [.2707, -.0176], bot: [.337, -.0724] },   // as in its rfGill call
  },
  swim: { wave: .8, tail: .12, start: .25, pec: .4, ripple: .004, fold: .04, style: 1 },
  beh: { type: 'roamer', size: [.2, .28], group: [60, 200], radius: 7, cruise: .7, graze: .5, flee: 3.4, spacing: 1.1, depth: [3, 25], peck: false },
  // the look sliders (RF_LOOK; what is left out is at its default; the strokes' are the body's unless given)
  look: { body: { sheen: 3.35, sat: 2.98 }, fins: { sheen: 2.15 }, eye: { bright: 1.59 }, strokes: {  } },
  wgsl: /*wgsl*/`
// bigeye scad: mirror-silver flanks and belly, a dark blue-green back with an olive-gold sheen, a yellow stripe from the
// top of the gill cover to the tail base (faint in some fish, bright in others), a small black spot on the upper edge of
// the gill cover, a line of scutes on the rear of the side, a huge silver-gold eye; tail and second dorsal yellowish-dusky,
// the other fins clear. The silver is a real mirror (rfMirror): it shows the water and the sky, and flashes as it turns.
fn rf_scad(part: i32, q: vec2f, sd: f32, fw: f32) -> RfMat {
  var m: RfMat; m.al = 1.; m.spec = 1.2; m.lift = .3;
  if (part == 0) {
    // the line between the dark back and the silver side runs from above the eye along the upper third to the tail base
    let bk = mix(.012, .075, sat((q.x + .3) / .5)) - .03 * ss(.25, .45, q.x) + .004 * sin(q.x * 30. + sd * 6.) + .004 * rfPN(sd, 1.); // (each fish's own: rfPN)
    let back = ss(bk - .02, bk + .025, q.y);
    var alb = mix(vec3f(.78, .8, .82), vec3f(1), back);                     // silver / dark blue-green back
    alb = mix(alb, vec3f(.32, .34, .16), back * ss(bk + .08, bk + .02, q.y) * .7);     // olive-gold sheen at the edge of the back
    // the yellow stripe just under the back line, from the gill cover to the tail base
    let ys = bk - .022 + .003 * rfPN(sd, 2.); let yw = max(.3, 1. + .15 * rfPN(sd, 3.));
    let ystr = (.25 + .6 * fract(sd * 5.37)) * ss(.012 * yw, .005 * yw, abs(q.y - ys)) * ss(.25, .2, q.x) * ss(-.31, -.27, q.x);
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
    let gl = rfGill(q, vec2f(.2827, .0402), vec2f(.2707, -.0176), vec2f(.337, -.0724));   // the gill cover's edge, through the black spot: a faint darker line (set it in the studio)
    alb *= 1. - .22 * ss(.006, .0015, abs(gl.x)) * gl.y;
    alb = rfLips(alb, q, vec2f(.4953, .0203), vec2f(.4347, -.0277), .008, .0113, vec3f(.55, .56, .6));   // mouth and lips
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
    m.alb = rfEyeP(q, vec3f(.7, .66, .5), vec3f(.97, .95, .88), .544);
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
