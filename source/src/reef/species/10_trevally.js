// ---- species: bigeye trevally (Caranx sexfasciatus) ----
// Fins, tail, scutes and the gill cover traced on a reference 3D model (side view, a giant trevally: its body made
// slimmer, 27% of the length deep, its axis levelled, its forehead softer and its mouth raised to the bigeye's); the
// head, eye and colours from underwater photos of bigeye schools; thickness from the model's head-on view. Takes the two
// big offshore schools: (150, -70) 70 fish at 12 m and (-20, -150) 60 fish at 14 m (old kind 0, 85-90 cm).
// Bigeye trevallies are jacks: by day they mill in big slow schools off outer reef walls, turning together (the
// "trevally tornado"); they hunt at night. Deep, compressed body, a big eye with a clear fatty eyelid, a short spiny first
// dorsal and a long second one with a high sickle front lobe (its tip white), the same for the anal fin, long sickle
// pectorals, a deeply forked tail, and a line of strong dark scutes along the straight rear of the lateral line. Silver,
// with a steel blue-grey back and a small black spot on the upper edge of the gill cover. 60-80 cm, up to 120.
REEF_SPECIES.push({
  id: 'trevally', name: 'Bigeye trevally', cruiseBL: 1.2,   // slow milling
  bold: .5,    // (boldness, 0-1: they bolt from sharks, but are curious of divers: only a little out of your way; REEF flight)
  old: [{ at: [150, -70] }, { at: [-20, -150] }], oldScale: .9, oldSpeed: .8,
  // now and then a slow roll that flashes the mirror flank
  flash: { every: 26, ang: .5 },
  // geometry, look and colours from the user's fish-editor session (2026-12-08)
  geo: {
    top: [[-.277, .0176], [-.2373, .0273], [-.134, .065], [-.0081, .106], [.07, .122], [.183, .111], [.2784, .1025], [.3502, .0743], [.4032, .0344], [.4292, .0106],
      [.4355, -.0049]],
    bot: [[-.2779, .0038], [-.2546, -.0037], [-.1981, -.0297], [-.145, -.059], [-.095, -.0784], [-.0567, -.0925], [-.0273, -.1017], [.0125, -.1137], [.071, -.1065], [.2041, -.1029],
      [.2948, -.0932], [.3396, -.0792], [.4123, -.0412], [.4261, -.0309], [.4358, -.024]],
    wid: [[-.316, .01], [-.252, .012], [-.151, .027], [-.028, .036], [.108, .043], [.222, .038], [.323, .033], [.402, .026], [.455, .016], [.495, .001]],
    lens: 1.05,
    dorsal: { edge: [[.1853, .1134], [.1628, .1456], [.1258, .1581], [.1211, .1359], [.0869, .1208], [.0686, .1213]], spines: [1, 8, .1] },
    dorsal2: { edge: [[.0316, .1152], [-.0295, .1465], [-.0784, .1713], [-.0635, .1332], [-.0622, .1103], [-.1593, .0684], [-.2124, .0423], [-.2162, .0297]] },
    anal: { edge: [[.0204, -.1131], [-.0479, -.1746], [-.0712, -.1843], [-.0561, -.122], [-.0974, -.0896], [-.1675, -.0558], [-.1961, -.0375], [-.2271, -.013]], spines: [.1, 2, .2] },
    tail: { root: [-.2548, .0235, -.0039], edge: [[-.3551, .1251], [-.4161, .1742], [-.3815, .0804], [-.341, .0099], [-.3868, -.0747], [-.3948, -.15]] },
    pec: { A: [.2128, -.0015], B: [.2277, -.0146], edge: [[.1525, .0165], [.0827, .0108], [.0081, -.0123], [.1268, -.0046], [.1757, -.0277], [.2105, -.0292]], tilt: .1 },
    pel: { A: [.2209, -.0944], B: [.169, -.092], edge: [[.1647, -.1574], [.1455, -.171], [.1433, -.1496], [.1493, -.1407], [.1578, -.117]], spread: .057 },
    eye: { x: .3568, y: .0307, r: .0188, pupil: .534, dome: .214 },   // pupil: as in its eye call; dome: how far it bulges
    mouth: { tip: [.4291, -.0024], corner: [.3865, -.0289], bend: .0262, th: .008, lip: 0 },   // as in its rfLips call
    gill: { top: [.248, .0633], bow: [.2469, -.0241], bot: [.2901, -.0689] },   // as in its rfGill call
    strokes: [   // as in its rfStroke calls
      { pts: [[.3907, -.0275], [.409, -.0069], [.4306, .001]], w: .016, taper: .6, soft: .67, op: .86, col: [.08, .08, .1] },
      { pts: [[.2511, .0598], [.2415, -.0039], [.2896, -.0632]], w: .012, taper: 1, soft: .95, op: .77, col: [.08, .08, .1] },
    ],
  },
  swim: { wave: .7, tail: .12, start: .25, pec: .3, ripple: .004, fold: .04, style: 1 },
  beh: { type: 'roamer', size: [.6, .85], group: [40, 80], radius: 12, cruise: .45, graze: .5, flee: 2.6, spacing: 1.4, depth: [8, 30], peck: false },
  // the look sliders (RF_LOOK; what is left out is at its default; the strokes' are the body's unless given)
  look: { body: { metal: 1.78, spec: 1.4, sheen: 2.54, bright: .59, sat: 3 }, fins: { metal: .19, through: .14, bright: .47 }, eye: { metal: .3, spec: .33, sheen: 2.74, bright: 1.34, sat: .67 }, strokes: { metal: .97, spec: 1.4, sheen: .9, bright: .48 } },
  wgsl: /*wgsl*/`
// bigeye trevally: mirror-silver flanks and belly under a steel blue-grey back, the line between them soft and high;
// a small black spot on the upper edge of the gill cover, the gill cover's edge a faint darker curve; dark scutes on
// the rear of the side; a big eye, black pupil, silver-white iris; dusky grey fins, the tail darker toward its trailing
// edge, the second dorsal's lobe tipped white. The silver is a real mirror (rfMirror): it flashes as the school turns.
fn rf_trevally(part: i32, q: vec2f, sd: f32, fw: f32) -> RfMat {
  var m: RfMat; m.al = 1.; m.spec = 1.2; m.lift = .3;
  if (part == 0) {
    // the back: from over the eye along the upper third, down to the middle of the tail base
    let bk = mix(.0, .085, sat((q.x + .31) / .45)) - .025 * ss(.32, .46, q.x) + .003 * sin(q.x * 26. + sd * 6.);
    let back = ss(bk - .02, bk + .03, q.y);
    var alb = mix(vec3f(.965, .961, .957), vec3f(.3, .37, .42), back);                     // silver / steel blue-grey back
    // scutes: strong bony plates along the straight rear of the lateral line, dark
    let sx = fract(q.x * 60.);
    // (each fish's own, rfPN: its scutes starting a little forward or back, its lateral line's arch higher or lower)
    let scu = ss(.012, .006, abs(q.y - .0)) * ss(-.07 + .012 * rfPN(sd, 2.), -.12 + .012 * rfPN(sd, 2.), q.x) * ss(-.315, -.29, q.x);
    let plate = ss(.42, .28, abs(sx - .5));
    alb = mix(alb, vec3f(.12, .13, .14), scu * (.45 + .4 * plate));
    // the curved lateral line over the front half
    let ll = .045 * max(.3, 1. + .12 * rfPN(sd, 1.)) * ss(-.1, .25, q.x) * ss(.36, .2, q.x);
    alb *= 1. - .18 * ss(.004, .0015, abs(q.y - ll)) * ss(-.12, -.07, q.x) * ss(.3, .25, q.x);
    // small scales: faint darker rims on the back and upper flank, almost none on the silver
    let arcs = rfScaleArcs(q, vec2f(120., 95.)) * ss(.27, .22, q.x) * ss(-.3, -.26, q.x) * (1. - scu);
    let upf = ss(bk - .05, bk, q.y);
    alb *= 1. - arcs * mix(.06, .3, upf);
    // the gill cover's edge (a faint darker curve) and its black spot on the upper edge
    let gl = rfGill(q, vec2f(.248, .0633), vec2f(.2469, -.0241), vec2f(.2901, -.0689));
    alb *= 1. - .22 * ss(.006, .0015, abs(gl.x)) * gl.y;
    alb = mix(alb, vec3f(.03), ss(.009, .006, length((q - vec2f(.29, .052)) * vec2f(1.2, 1.))));
    alb = rfStroke(alb, q, array(vec2f(.3907, -.0275), vec2f(.409, -.0069), vec2f(.4306, .001), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.)), 3, .016, .6, .67, .86, vec3f(.08, .08, .1));   // stroke 1
    alb = rfStroke(alb, q, array(vec2f(.2511, .0598), vec2f(.2415, -.0039), vec2f(.2896, -.0632), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.)), 3, .012, 1., .95, .77, vec3f(.08, .08, .1));   // stroke 2
    alb = rfLips(alb, q, vec2f(.4291, -.0024), vec2f(.3865, -.0289), .0262, .008, vec3f(0));   // mouth and lips
    let bel = ss(-.04, -.1, q.y);                                                       // white belly
    alb = mix(alb, vec3f(.839, .859, .878), bel);
    alb *= .95 + .1 * sd;
    m.alb = alb;
    let mo = rfMouth(q, vec2f(.4815, -.0285), vec2f(.4173, -.0518), -.0002, .0082);   // (the lips' own line)
    m.mir = (1. - max(mo.x, max(mo.y, mo.z))) * mix(.95, .2, back) * (1. - .7 * scu) * (1. - .3 * bel) * (1. - .3 * arcs);
    m.spec = mix(.45, .7, back);
    m.lift = .2 + .5 * bel;
    m.sv = .12 * back;                                                                  // a little blue iridescence on the back
  } else if (part == 6) {
    m.alb = rfEyeP(q, vec3f(.965, .961, .957), vec3f(.922, .929, .941), .534);                       // silver iris
    m.spec = 2.;
  } else {
    let ray = rfRay(part, q);
    var fc = vec3f(.467, .463, .482); var al = .6;
    if (part == 3) { fc = mix(vec3f(.5, .54, .58), vec3f(.2, .22, .25), ss(.43, .5, abs(q.x) + abs(q.y) * .25)); al = .9; }   // tail: dusky, darker at its trailing edge
    if (part == 1 && q.x < .073) { fc = mix(vec3f(.35, .39, .43), vec3f(.92, .93, .94), ss(.18, .205, q.y)); al = .8; }           // second dorsal, its lobe tipped white
    if (part == 1 && q.x >= .073) { fc = vec3f(.45, .48, .52); al = .55; }                                                       // first dorsal (spiny)
    if (part == 2) { fc = vec3f(.72, .75, .78); al = .55; }                                                                   // anal fin: paler
    if (part == 4 || part == 5) { fc = vec3f(.85, .87, .88); al = .4; }                                                       // pectorals, pelvics: pale, clear
    m.alb = fc * (.85 + .15 * ray);
    m.al = mix(al + .1, al * .7, fw * fw) * (.85 + .15 * ray);
    m.tr = .5; m.spec = .6; m.lift = .1;
  }
  return m;
}
`,
});
