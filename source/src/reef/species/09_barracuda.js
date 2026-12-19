// ---- species: blackfin barracuda (Sphyraena qenie) ----
// Body outline traced on a reference 3D model (side view), made slimmer; the head (eye, jaws, mouth) traced on an
// underwater head close-up: the lower jaw juts past the upper one; thickness from the model's top and front views;
// colours from underwater school photos. Takes the big school on the outer slope at (20, -130): 420 fish at 22 m (old kind 0). By day blackfin
// barracudas hang in big, slow, tight schools off the reef slope, slowly circling ("barracuda tornado"); they hunt at
// night. Torpedo body, pointed head, jutting lower jaw with fangs, two widely separated dorsal fins, forked tail; silver
// with a blue-grey back and ~20 dark chevron bars; tail, second dorsal and anal fins dark, black-edged. 50-80 cm.
REEF_SPECIES.push({
  id: 'barracuda', name: 'Blackfin barracuda', cruiseBL: 1.8,   // (x2: 0.9 looked too slow)
  bold: .85,   // (boldness, 0-1: they let divers near and only drift off, slowly, from big sharks; REEF flight)
  old: [{ at: [20, -130] }], oldScale: 2., oldKeep: .435,   // ~180 big fish (lighter to draw)
  oldY: -9, minDepth: 2.,   // (not used with origMotion: the old school's own depth, 22 m)   // nearer the surface than the old school (22 m): centred at 9 m, never shallower than 2 m
  flash: { every: 60, ang: .25 },
  // the school's path (REEF.oldSort, buildPatrol): one smooth route at constant speed, the way the game's sardines
  // move: two laps patrolling the outer reef edge as a tight column (out along a lane 4 m seaward of the drop-off,
  // back along one 24 m out, 10 m end turns, over ~90 m of reef); on the third lap the outer lane bulges 25 m out into
  // the blue and rises, and the school spirals round a 6 m circle near the surface (~80 s), stretched into a spinning
  // ring 2-7 m deep (the tornado), then glides back. The column: 10 m long, 2.4 m wide, 1.6 m tall.
  // TEST (asked): the game's own outer-fish motion, exactly as the old fish (origMotion); the patrol path kept below,
  // switched off (pathOff), to compare
  // (speed, up-and-down range and rate x 0.7 of the game's; each fish's own bob from its rolling halved)
  origMotion: { speed: .7, bob: .7, bobSpeed: .7, fishBob: .5 },
  pathOff: { type: 'reefPatrol', y: -9, span: 45, edge: 12, inner: 4, outer: 24, out: 25, ty: -4.5, tr: 6, tH: 5, tornado: 80, len: 10, wid: 1.2, hei: .8 },
  // geometry and look from the user's fish-editor session (2026-12-06)
  geo: {
    top: [[-.3925, .0156], [-.245, .034], [-.2255, .0377], [-.1517, .0545], [-.082, .055], [-.005, .056], [.103, .057], [.179, .056], [.2647, .0497], [.3, .043],
      [.4359, .0136], [.4753, .0043], [.5079, -.0025], [.5314, -.0124], [.5402, -.02]],
    bot: [[-.3929, -.052], [-.2922, -.0634], [-.1719, -.0917], [-.0557, -.0978], [.0418, -.1018], [.1891, -.0925], [.3316, -.0791], [.4512, -.0612], [.4817, -.0551], [.4995, -.0484],
      [.5312, -.0361], [.5418, -.0271]],
    wid: [[-.355, .0103], [-.08, .027], [.0758, .031], [.205, .0297], [.3059, .0251], [.4162, .0188], [.4608, .0144], [.49, .011], [.5407, .0053]],
    lens: 1.1,
    blunt: .002,
    wmax: 3,
    dorsal: { edge: [[.1411, .0563], [.1205, .0965], [.0949, .1311], [.0887, .1252], [.0804, .1311], [.0718, .1203], [.0639, .1103], [.0521, .1087], [.0575, .0851], [.0343, .0864], [.0446, .0677], [.0406, .0562], [.0483, .0573]], spines: [1, 5, .3] },
    dorsal2: { edge: [[-.1562, .0571], [-.2282, .1267], [-.2323, .1013], [-.2702, .0586], [-.2387, .0297]] },
    anal: { edge: [[-.1646, -.0923], [-.2345, -.1314], [-.2666, -.1271], [-.2651, -.084], [-.3073, -.0779], [-.253, -.0683]], spines: [.1, 1, .2] },
    tail: { root: [-.3908, .0178, -.0527], edge: [[-.4026, .0217], [-.4312, .0356], [-.5143, .079], [-.5587, .0862], [-.5319, .0555], [-.5065, .0355], [-.5219, .0154], [-.4936, -.016], [-.518, -.0327], [-.5081, -.0609], [-.5265, -.0914], [-.5318, -.1078], [-.552, -.1249], [-.4862, -.1073], [-.4383, -.0755], [-.4272, -.0668], [-.4115, -.0595]] },
    pec: { A: [.2537, -.0282], B: [.2307, -.0501], edge: [[.2138, -.0224], [.1677, -.0198], [.1921, -.0452], [.2144, -.0423]], tilt: .1 },
    pel: { A: [.1941, -.0874], B: [.1628, -.0894], edge: [[.1776, -.1096], [.1685, -.1314], [.1486, -.1556], [.1249, -.155], [.1263, -.1345], [.1206, -.12], [.1054, -.1039], [.1361, -.0998]], spread: .008 },
    eye: { x: .3952, y: -.0013, r: .01, dome: .118, pupil: .564 },   // pupil: as in its eye call; dome: how far it bulges
    mouth: { tip: [.5294, -.018], corner: [.4344, -.0454], bend: .0049, th: .0042, lip: 0 },   // as in its rfLips call
    gill: { top: [.282, .0266], bow: [.2677, -.0295], bot: [.3147, -.0712] },   // as in its rfGill call
    strokes: [   // as in its rfStroke calls
      { pts: [[.3891, -.0499], [.4079, -.0304], [.4746, -.0128], [.4802, -.014]], w: .004, taper: 1, soft: 0, op: .67, col: [.08, .08, .1] },
      { pts: [[.3763, -.0099], [.3943, -.0214], [.4669, -.0223], [.5267, -.0262]], w: .08, taper: .46, soft: 1, op: 1, col: [.604, .6, .588] },
      { pts: [[.3946, .0136], [.3831, .005], [.387, -.0113], [.403, -.0104], [.4068, -.0059]], w: .018, taper: .6, soft: .8, op: .61, col: [.08, .08, .1] },
      { pts: [[-.3848, .01], [-.1728, .0312], [-.0146, .0348], [.1005, .0365], [.2716, .0409], [.5348, .0021]], w: .071, taper: 1, soft: .46, op: 1, col: [0, 0, 0] },
    ],
    sect: [   // the cross-section stations (front view)
      { x: -.3179, p: [[.4665, .866], [.8537, .5], [1, 0], [.8537, -.5], [.4665, -.866]] },
      { x: -.1593, p: [[.4665, .866], [.9489, .5095], [1, 0], [.9489, -.5], [.4665, -.866]] },
      { x: .0738, p: [[.4665, .866], [1.0202, .5264], [1.1942, -.0088], [1.0479, -.5], [.4665, -.866]] },
      { x: .307, p: [[.4665, .866], [.8537, .5], [1, 0], [.8537, -.5], [.4665, -.866]] },
      { x: .4656, p: [[.4665, .866], [1.0566, .5213], [1.1191, .015], [1.0566, -.5], [.4665, -.866]] },
    ],
  },
  // body-and-tail swimmer, the wave mostly in the rear body (a stiff long front)
  swim: { wave: .9, tail: .1, start: .15, pec: .3, ripple: .004, fold: .03, style: 1 },
  beh: { type: 'roamer', size: [.5, .8], group: [20, 100], radius: 8, cruise: .45, graze: .4, flee: 3, spacing: 1.4, depth: [8, 30], peck: false },
  // the look sliders (RF_LOOK; what is left out is at its default; the strokes' are the body's unless given)
  look: { body: { metal: .69, spec: 0, sheen: .08, through: .52, bright: .74, sat: 3 }, eye: { metal: 2.41, spec: .35, sheen: 3.78, through: .39, bright: 1.68, sat: .59 }, strokes: { metal: .25, spec: 0, sheen: .22, through: .14, bright: 2.8, sat: 2.13, mirAdd: -.12 } },
  wgsl: /*wgsl*/`
// blackfin barracuda: metallised mirror-silver sides and white belly; a blue back fading to silver within ~2 cm; irregular
// dark chevron blotches along the upper flank, a thin lateral line, black spots scattered on the rear lower flank;
// fine scales; a black curved gill-cover edge; a long head with a dark crown, a dark brow over the big eye (the
// barracuda's frown), the gape running to the tip of the jutting lower jaw, its rear end bent down (angry), pale maxilla edge, pores along the jaw, fangs. Fins: first dorsal and pelvics dusky; second dorsal, anal and tail dark with black edges (the "blackfin").
// the top line of the outline (sp_barracuda.js top), for the blue back band
fn rfBarTop(x: f32) -> f32 {
  var P = array<vec2f, 12>(vec2f(-.2935, .0267), vec2f(-.2446, .0335), vec2f(-.1685, .0445), vec2f(-.0815, .0548), vec2f(-.0054, .0557), vec2f(.1033, .0566), vec2f(.1793, .0557), vec2f(.2663, .0505), vec2f(.3, .0435), vec2f(.36, .0245), vec2f(.42, .0045), vec2f(.486, -.0212));
  var y = P[0].y;
  for (var k = 0; k < 11; k++) { if (x >= P[k].x) { y = mix(P[k].y, P[k + 1].y, sat((x - P[k].x) / (P[k + 1].x - P[k].x))); } }
  return y;
}
fn rf_barracuda(part: i32, q: vec2f, sd: f32, fw: f32) -> RfMat {
  var m: RfMat; m.al = 1.; m.spec = 1.; m.lift = .3;
  if (part == 0) {
    // the head (x > .30): the belly line runs on straight into the jutting lower jaw; the upper profile slopes down to meet it
    // the back is blue: a band along the top line, fading out over its first ~2 cm (.028 of the length), then silver
    let back = ss(.032, .01, rfBarTop(q.x) - q.y);
    var alb = mix(vec3f(.9, .92, .95), vec3f(0), back);                          // silver / blue back
    alb = mix(alb, vec3f(.95, .96, .97), ss(-.015, -.045, q.y));                               // white belly
    // markings (the photos): dark chevron blotches along the upper flank only, from behind the head to the tail base,
    // irregular in size and spacing; a thin lateral line; a scatter of black spots on the rear lower flank
    let ch = q.x + max(q.y - .008, 0.) * .45;
    // (each fish's own, rfPN: a few more or fewer blotches, shifted along, reaching a little higher or lower)
    let u = (ch + .3) / .58 * 19. * max(.5, 1. + .06 * rfPN(sd, 1.)) + .5 * rfPN(sd, 2.); let iu = floor(u);
    let jit = fract(sin(iu * 7.13 + sd * 5.) * 43758.5);
    let span = ss(.29, .25, q.x) * ss(-.29, -.25, q.x);
    let bw = .16 + .14 * jit;
    let up = ss(bw + .06, bw, abs(fract(u) - .5)) * ss(.008, .02, q.y) * ss(.06 + .006 * rfPN(sd, 3.), .045 + .006 * rfPN(sd, 3.), q.y) * (.65 + .35 * jit);
    var spots = 0.;
    for (var k = 0; k < 9; k++) {
      let kk = f32(k); let px = -.26 + fract(sin(kk * 3.7 + sd * 2.1) * 9137.3) * .3; let py = -.004 - fract(sin(kk * 5.3 + sd * 7.7) * 3917.1) * .03;
      let rr = .0035 + .004 * fract(sin(kk * 1.9 + sd) * 1217.7);
      spots = max(spots, ss(rr, rr * .5, length((q - vec2f(px, py)) * vec2f(.7, 1.))) * step(.35, fract(sin(kk * 9.1 + sd * 3.3) * 717.3)));
    }
    let bar = max(up * span, spots * .9);
    alb = mix(alb, vec3f(.02, .03, .05), bar * .9);                                             // black markings
    let ll = ss(.0016, .0004, abs(q.y - (.008 + .004 * ss(.3, .1, q.x)))) * ss(.31, .29, q.x) * ss(-.29, -.26, q.x);
    alb = mix(alb, alb * .6, ll * .6);                                                           // lateral line
    // gill cover: black curved edge and the shadow it casts behind it
    let gl = rfGill(q, vec2f(.282, .0266), vec2f(.2677, -.0295), vec2f(.3147, -.0712));
    alb = mix(alb, vec3f(.02, .025, .035), ss(.0026, .0008, abs(gl.x)) * gl.y * .95);
    alb = mix(alb, alb * .7, ss(.0012, .005, -gl.x) * ss(.013, .0, -gl.x) * gl.y);
    // the head: dark crown and snout ridge, a dark brow over the eye (the "frown"), the preopercle curve, sensory pores
    // along the lower jaw, the pale underside of the jaw
    let topH = ss(.3, .33, q.x);
    let th = sat((q.x - .3) / .2); let headTop = mix(.0435, -.0315, th) + .017 * th * (1. - th);                                        // the head's top line here
    let crown = topH * ss(headTop - .018, headTop - .009, q.y);
    alb = mix(alb, vec3f(0), crown * .85);          // dark crown and snout ridge
    let ev = (q - vec2f(.40, -.009)) / .0125;
    let brow = ss(1.05, 1.25, length(ev)) * ss(2.1, 1.5, length(ev)) * ss(.2, .7, ev.y / max(length(ev), 1e-3));
    alb = mix(alb, vec3f(.03, .04, .06), brow * .85);
    alb = mix(alb, alb * .5, ss(.0016, .0005, abs(length((q - vec2f(.39, -.012)) / vec2f(.05, .03)) - 1.) * .04) * ss(.39, .36, q.x) * ss(-.046, -.03, q.y) * .8);
    let jawY = mix(-.0478, -.0325, sat((q.x - .36) / .155)) + .004;
    let pr = ss(.0015, .0007, length(vec2f((fract(q.x * 85.) - .5) / 85., q.y - jawY))) * ss(.37, .39, q.x) * ss(.505, .49, q.x);
    alb = mix(alb, vec3f(.02), pr * .85);
    alb = mix(alb, vec3f(.95, .96, .96), ss(jawY - .001, jawY - .006, q.y) * ss(.36, .4, q.x) * .7);   // pale chin
    let arcs = rfScaleArcs(q, vec2f(180., 140.)) * ss(.3, .27, q.x) * ss(-.29, -.26, q.x);
    alb *= 1. - arcs * mix(.02, .06, back);
    // the mouth: the gape runs from the jaw tip (it follows the jutting lower jaw to the front) back to under the eye,
    // its rear end bending DOWN like an angry mouth (dn: the extra drop near the corner, drawn by shifting q.y);
    // lips, the black gape, the maxilla edge and the teeth all follow the same curve
    // only on the sides: from above (the thin snout's top, |z| small) no lips or teeth show
    let side = ss(.0028, .005, abs(rfOz));
    let alb0 = alb;
    let MT = vec2f(.5294, -.018); let MC = vec2f(.4344, -.0454);
    let dn = .0085 * pow(sat((MC.x + .034 - q.x) / .034), 2.);
    let qm = vec2f(q.x, q.y + dn);
    alb = rfStroke(alb, q, array(vec2f(.3891, -.0499), vec2f(.4079, -.0304), vec2f(.4746, -.0128), vec2f(.4802, -.014), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.)), 4, .004, 1., 0., .67, vec3f(.08, .08, .1));   // stroke 1
    alb = rfStroke(alb, q, array(vec2f(.3763, -.0099), vec2f(.3943, -.0214), vec2f(.4669, -.0223), vec2f(.5267, -.0262), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.)), 4, .08, .46, 1., 1., vec3f(.604, .6, .588));   // stroke 2
    alb = rfStroke(alb, q, array(vec2f(.3946, .0136), vec2f(.3831, .005), vec2f(.387, -.0113), vec2f(.403, -.0104), vec2f(.4068, -.0059), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.)), 5, .018, .6, .8, .61, vec3f(.08, .08, .1));   // stroke 3
    alb = rfStroke(alb, q, array(vec2f(-.3848, .01), vec2f(-.1728, .0312), vec2f(-.0146, .0348), vec2f(.1005, .0365), vec2f(.2716, .0409), vec2f(.5348, .0021), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.), vec2f(0., 0.)), 6, .071, 1., .46, 1., vec3f(0));   // stroke 4
    alb = rfLips(alb, qm, MT, MC, .0049, .0042, vec3f(.4, .43, .48));
    let tl = sat((q.x - MC.x) / (MT.x - MC.x)); let gy = mix(MC.y, MT.y, tl) - .003 * tl * (1. - tl) - dn;
    alb = mix(alb, vec3f(.015), ss(.0022, .0006, abs(q.y - gy)) * ss(.398, .41, q.x) * ss(.512, .506, q.x) * .9);   // black gape
    let mx = ss(.0035, .0012, abs(q.y - gy - .0075 + .003 * tl)) * ss(.4, .415, q.x) * ss(.488, .476, q.x);
    alb = mix(alb, min(alb * 1.35 + .1, vec3f(1.)), mx * .55);                                     // maxilla edge
    let mxc = (q - vec2f(.413, -.0315)) / vec2f(1., 1.35);
    let hook = ss(.0013, .0004, abs(length(mxc) - .0085)) * ss(.415, .41, q.x) * ss(-.039, -.036, q.y);
    alb = mix(alb, vec3f(.102, .373, .706), hook * .9);                                           // rear end of the maxilla
    // teeth along the whole gape: small ones behind, big fangs at the front; upper ones hanging, a few lower ones rising
    var fang = 0.;
    for (var k = 0; k < 9; k++) {
      let kk = f32(k); let jt = fract(sin(kk * 12.9) * 4375.5); let fx = .422 + kk * .0105 + (jt - .5) * .004; let fl = (.0022 + .0032 * kk / 8.) * (.75 + .5 * jt);
      let t2 = sat((fx - MC.x) / (MT.x - MC.x)); let d2 = .0085 * pow(sat((MC.x + .034 - fx) / .034), 2.);
      let ty = mix(MC.y, MT.y, t2) - .003 * t2 * (1. - t2) - d2;
      let dv = (ty - q.y) / fl;
      fang = max(fang, ss(.0011, .0004, abs(q.x - fx) - .0011 * (1. - dv)) * step(0., dv) * step(dv, 1.));
      let ux = fx + .005; let ul = fl * .6; let uv = (q.y - ty) / ul;
      fang = max(fang, ss(.0009, .0003, abs(q.x - ux) - .0009 * (1. - uv)) * step(0., uv) * step(uv, 1.) * step(3.5, kk));
    }
    alb = mix(alb, vec3f(.97, .97, .93), fang * .9);
    alb = mix(alb0, alb, side); fang *= side;
    alb *= .95 + .1 * sd;
    m.alb = alb;
    let mo = rfMouth(qm, MT, MC, -.003, .0045) * side;
    // metallised silver: a near-perfect mirror on the sides and head, less on the dark back, hard sharp highlights
    m.mir = (1. - max(mo.x, max(mo.y, mo.z))) * mix(.96, .55, max(back, crown)) * (1. - .85 * bar) * (1. - fang) * (1. - pr) * (1. - .9 * brow) * (1. - .5 * crown) * (1. - .75 * back);   // the blue pigment hides the mirror
    m.spec = 2.4; m.sv = .45; m.lift = .3; m.mg = .7;                                    // brighter than a plain mirror: polished metal
  } else if (part == 6) {
    m.alb = rfEyeP(q, vec3f(.102, .373, .706), vec3f(.871, .867, .855), .564); m.spec = 3.;    // bronze-gold iris, big black pupil (no white ring)
  } else {
    let ray = rfRay(part, q);
    var fc = vec3f(.45, .5, .55); var al = .6;
    let dk = vec3f(.02, .025, .035);
    if (part == 1 && q.x < 0.) { fc = mix(vec3f(.4, .46, .52), dk, .45); al = .85; }              // second dorsal: dark
    if (part == 1 && q.x >= 0.) { fc = vec3f(.32, .37, .42); al = .7; }                          // first dorsal: dusky
    if (part == 2) { fc = mix(vec3f(.42, .48, .54), dk, .4); al = .85; }                          // anal: dark
    if (part == 3) { fc = mix(vec3f(.2, .24, .24), dk, ss(.42, .5, abs(q.x) + abs(q.y) * .35) * .7); al = .94; }   // tail: dark grey-olive (photos), darker edges and tips
    if (part == 4) { fc = vec3f(.5, .55, .55); al = .45; }
    if (part == 5) { fc = vec3f(.6, .63, .65); al = .55; }
    m.alb = fc * (.85 + .15 * ray);
    m.al = mix(al + .05, al * .75, fw * fw) * (.85 + .15 * ray);
    m.tr = select(.4, .25, part == 3); m.spec = .6;   // the tail lets less light through (it read too pale)
  }
  return m;
}
`,
});
