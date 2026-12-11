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
  // geometry, look and colours from the user's fish-editor session (2026-12-08)
  geo: {
    top: [[-.316, .012], [-.293, .018], [-.24, .045], [-.157, .087], [-.06, .121], [.026, .134], [.093, .137], [.175, .136], [.236, .132], [.294, .122], [.348, .104], [.385, .089], [.414, .074], [.441, .056], [.458, .037], [.469, .015], [.477, -.005], [.494, -.029]],
    bot: [[-.316, -.013], [-.283, -.022], [-.202, -.041], [-.145, -.059], [-.099, -.085], [-.068, -.106], [-.01, -.115], [.022, -.119], [.087, -.118], [.208, -.119], [.301, -.114], [.314, -.111], [.378, -.103], [.419, -.097], [.446, -.083], [.469, -.069], [.481, -.054]],
    wid: [[-.316, .01], [-.252, .012], [-.151, .027], [-.028, .036], [.108, .043], [.222, .038], [.323, .033], [.402, .026], [.455, .016], [.495, .001]],
    lens: 1.05,
    dorsal: { edge: [[.195, .141], [.179, .157], [.111, .186], [.143, .157], [.124, .154], [.108, .146], [.069, .134]], spines: [1, 8, .1] },
    dorsal2: { edge: [[.077, .137], [.016, .192], [-.024, .22], [-.057, .233], [-.026, .157], [-.169, .113], [-.227, .078], [-.29, .019]] },
    anal: { edge: [[.112, -.114], [.035, -.117], [-.002, -.134], [-.083, -.202], [-.069, -.13], [-.175, -.059], [-.253, -.037], [-.289, -.017]], spines: [.1, 2, .2] },
    tail: { root: [-.309, .012, -.013], edge: [[-.427, .193], [-.395, .073], [-.378, .002], [-.4, -.078], [-.445, -.176]] },
    pec: { A: [.312, -.029], B: [.307, -.056], edge: [[.051, -.006], [.165, -.033], [.256, -.06]], tilt: .1 },
    pel: { A: [.292, -.104], B: [.248, -.106], edge: [[.231, -.129], [.216, -.152], [.225, -.117]], spread: .057 },
    eye: { x: .417, y: .002, r: .018 },
    mouth: { tip: [.481, -.029], corner: [.417, -.052], bend: -0, th: .008, lip: 0 },
  },
  swim: { wave: .7, tail: .12, start: .25, pec: .3, ripple: .004, fold: .04, style: 1 },
  beh: { type: 'roamer', size: [.6, .85], group: [40, 80], radius: 12, cruise: .45, graze: .5, flee: 2.6, spacing: 1.4, depth: [8, 30], peck: false },
  look: { body: { metal: .97, spec: 1.4, sheen: .9, bright: .48 }, fins: { metal: .19, through: .14, bright: .47 }, eye: { metal: .3, spec: .33, sheen: 2.74, bright: 1.34, sat: .67 } },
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
    let gl = rfGill(q, vec2f(.3316, .125), vec2f(.2851, -.0322), vec2f(.3161, -.12));
    alb *= 1. - .22 * ss(.006, .0015, abs(gl.x)) * gl.y;
    alb = mix(alb, vec3f(.03), ss(.009, .006, length((q - vec2f(.29, .052)) * vec2f(1.2, 1.))));
    alb = rfLips(alb, q, vec2f(.4815, -.0285), vec2f(.4173, -.0518), -.0002, .0082, vec3f(.239, .22, .275));   // mouth and lips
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
    m.alb = rfEye(q, vec3f(.965, .961, .957), vec3f(.922, .929, .941));                       // silver iris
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
