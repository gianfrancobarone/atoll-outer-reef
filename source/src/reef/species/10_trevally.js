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
  old: [{ at: [150, -70] }, { at: [-20, -150] }], oldScale: .9, oldSpeed: .8,
  // now and then a slow roll that flashes the mirror flank
  flash: { every: 26, ang: .5 },
  geo: {
    top: [[.5, -.006], [.485, .012], [.4593, .02], [.439, .0437], [.4187, .0638], [.3984, .0795], [.378, .0935], [.3374, .1125], [.2967, .1243],
      [.2358, .1323], [.1748, .1358], [.0935, .1371], [.0122, .1392], [-.0803, .1252], [-.1819, .0913], [-.253, .0513], [-.2927, .0183], [-.3161, .0122]],
    bot: [[.5, -.03], [.488, -.05], [.4593, -.0861], [.4187, -.0967], [.378, -.1029], [.3171, -.1135], [.2358, -.1232], [.1748, -.1285], [.0935, -.1317],
      [.0122, -.1296], [-.0295, -.1298], [-.0803, -.1179], [-.1311, -.0991], [-.1819, -.0767], [-.2327, -.0515], [-.2835, -.0221], [-.3161, -.0126]],
    // (head-on, the model is ~43% as wide as it is deep)
    wid: [[-.316, .01], [-.25, .018], [-.15, .036], [-.03, .053], [.1, .059], [.22, .058], [.32, .05], [.4, .037], [.46, .024], [.5, .01]],
    lens: 1.05,
    dorsal: { edge: [[.1616, .1358], [.1341, .18], [.1138, .1977], [.0935, .1822], [.0732, .1719], [.0528, .1554], [.0213, .1396]], spines: [1., 8, .1] },
    dorsal2: { edge: [[-.0081, .1413], [-.0488, .1728], [-.1098, .203], [-.1514, .2124], [-.1667, .1435], [-.2022, .0996], [-.253, .0584], [-.2886, .025]] },
    anal: { edge: [[-.0142, -.1315], [-.0488, -.1605], [-.0894, -.182], [-.1504, -.1907], [-.1667, -.1129], [-.2022, -.071], [-.253, -.0371], [-.2886, -.0174]], spines: [.1, 2, .2] },
    tail: { root: [-.309, .0121, -.0127], edge: [[-.5, .1218], [-.4461, .0546], [-.4035, -.0037], [-.4461, -.0603], [-.4848, -.1142]] },
    pec: { A: [.2093, -.0357], B: [.2043, -.0622], edge: [[-.0518, -.0126], [.062, -.0397], [.1535, -.0666]], tilt: .1 },
    pel: { A: [.2195, -.1214], B: [.1839, -.125], edge: [[.1535, -.1913], [.1789, -.1816], [.1992, -.1462]], spread: .03 },
    eye: { x: .41, y: .024, r: .03 },
  },
  swim: { wave: .7, tail: .12, start: .25, pec: .3, ripple: .004, fold: .04, style: 1 },
  beh: { type: 'roamer', size: [.6, .85], group: [40, 80], radius: 12, cruise: .45, graze: .5, flee: 2.6, spacing: 1.4, depth: [8, 30], peck: false },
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
    var alb = mix(vec3f(.84, .86, .88), vec3f(.3, .37, .42), back);                     // silver / steel blue-grey back
    // scutes: strong bony plates along the straight rear of the lateral line, dark
    let sx = fract(q.x * 60.);
    let scu = ss(.012, .006, abs(q.y - .0)) * ss(-.07, -.12, q.x) * ss(-.315, -.29, q.x);
    let plate = ss(.42, .28, abs(sx - .5));
    alb = mix(alb, vec3f(.12, .13, .14), scu * (.45 + .4 * plate));
    // the curved lateral line over the front half
    let ll = .045 * ss(-.1, .25, q.x) * ss(.36, .2, q.x);
    alb *= 1. - .18 * ss(.004, .0015, abs(q.y - ll)) * ss(-.12, -.07, q.x) * ss(.3, .25, q.x);
    // small scales: faint darker rims on the back and upper flank, almost none on the silver
    let arcs = rfScaleArcs(q, vec2f(120., 95.)) * ss(.27, .22, q.x) * ss(-.3, -.26, q.x) * (1. - scu);
    let upf = ss(bk - .05, bk, q.y);
    alb *= 1. - arcs * mix(.06, .3, upf);
    // the gill cover's edge (a faint darker curve) and its black spot on the upper edge
    let gc = length((q - vec2f(.36, -.01)) * vec2f(1., .55)) - .075;
    alb *= 1. - .22 * ss(.006, .0015, abs(gc)) * ss(-.12, -.06, q.y);
    alb = mix(alb, vec3f(.03), ss(.009, .006, length((q - vec2f(.29, .052)) * vec2f(1.2, 1.))));
    alb = rfLips(alb, q, vec2f(0.5, -0.018), vec2f(0.44, -0.044), 0.004, 0.011, vec3f(0.5, 0.52, 0.55));   // mouth and lips
    let bel = ss(-.04, -.1, q.y);                                                       // white belly
    alb = mix(alb, vec3f(.92, .93, .94), bel);
    alb *= .95 + .1 * sd;
    m.alb = alb;
    let mo = rfMouth(q, vec2f(.5, -.018), vec2f(.44, -.044), .004, .011);
    m.mir = (1. - max(mo.x, max(mo.y, mo.z))) * mix(.95, .2, back) * (1. - .7 * scu) * (1. - .3 * bel) * (1. - .3 * arcs);
    m.spec = mix(.45, .7, back);
    m.lift = .2 + .5 * bel;
    m.sv = .12 * back;                                                                  // a little blue iridescence on the back
  } else if (part == 6) {
    m.alb = rfEye(q, vec3f(.5, .52, .54), vec3f(.82, .84, .85));                       // silver iris
    m.spec = 2.;
  } else {
    let ray = rfRay(part, q);
    var fc = vec3f(.5, .54, .57); var al = .6;
    if (part == 3) { fc = mix(vec3f(.5, .54, .58), vec3f(.2, .22, .25), ss(.43, .5, abs(q.x) + abs(q.y) * .25)); al = .9; }   // tail: dusky, darker at its trailing edge
    if (part == 1 && q.x < .0) { fc = mix(vec3f(.35, .39, .43), vec3f(.92, .93, .94), ss(.18, .205, q.y)); al = .8; }           // second dorsal, its lobe tipped white
    if (part == 1 && q.x >= .0) { fc = vec3f(.45, .48, .52); al = .55; }                                                       // first dorsal (spiny)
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
