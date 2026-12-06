// ---- species: blackfin barracuda (Sphyraena qenie) ----
// Body outline traced on a reference 3D model (side view), made slimmer; the head (eye, jaws, mouth) traced on an
// underwater head close-up: the lower jaw juts past the upper one; thickness from the model's top and front views;
// colours from underwater school photos. Takes the big school on the outer slope at (20, -130): 420 fish at 22 m (old kind 0). By day blackfin
// barracudas hang in big, slow, tight schools off the reef slope, slowly circling ("barracuda tornado"); they hunt at
// night. Torpedo body, pointed head, jutting lower jaw with fangs, two widely separated dorsal fins, forked tail; silver
// with a blue-grey back and ~20 dark chevron bars; tail, second dorsal and anal fins dark, black-edged. 50-80 cm.
REEF_SPECIES.push({
  id: 'barracuda', name: 'Blackfin barracuda', cruiseBL: 1.8,   // (x2: 0.9 looked too slow)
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
    top: [[-.293, .027], [-.245, .034], [-.169, .044], [-.082, .055], [-.005, .056], [.103, .057], [.179, .056], [.266, .051], [.3, .043], [.33, .035], [.36, .025], [.39, .015], [.42, .004], [.45, -.005], [.47, -.013], [.48, -.018], [.486, -.021], [.492, -.024], [.5, -.027], [.508, -.029], [.514, -.029]],
    bot: [[-.293, -.013], [-.245, -.029], [-.169, -.042], [-.082, -.051], [-.005, -.055], [.103, -.056], [.185, -.055], [.25, -.052], [.3, -.05], [.33, -.049], [.36, -.048], [.39, -.046], [.42, -.045], [.445, -.043], [.465, -.042], [.48, -.039], [.493, -.04], [.503, -.04], [.508, -.035], [.515, -.033]],
    wid: [[-.293, .009], [-.2, .018], [-.08, .027], [.079, .025], [.205, .024], [.306, .017], [.365, .017], [.416, .015], [.46, .014], [.49, .011], [.5, .009], [.509, .008], [.515, .007]],
    lens: 1.1,
    blunt: .002,
    wmax: 3,
    dorsal: { edge: [[.201, .057], [.159, .075], [.184, .076], [.145, .085], [.12, .117], [.124, .074], [.099, .094], [.087, .033], [.129, .059]], spines: [1, 5, .3] },
    dorsal2: { edge: [[-.098, .054], [-.158, .079], [-.204, .117], [-.201, .068], [-.19, .036]] },
    anal: { edge: [[-.098, -.053], [-.169, -.068], [-.22, -.103], [-.217, -.062], [-.206, -.038]], spines: [.1, 1, .2] },
    tail: { root: [-.29, .025, -.013], edge: [[-.3, .024], [-.33, .046], [-.365, .072], [-.4, .096], [-.44, .12], [-.475, .14], [-.5, .153], [-.512, .159], [-.516, .16], [-.513, .153], [-.505, .14], [-.487, .12], [-.465, .09], [-.448, .06], [-.435, .03], [-.43, .012], [-.428, .003], [-.427, -.003], [-.429, -.01], [-.434, -.03], [-.448, -.06], [-.47, -.1], [-.497, -.14], [-.515, -.16], [-.526, -.172], [-.531, -.177], [-.52, -.172], [-.49, -.155], [-.455, -.133], [-.42, -.108], [-.385, -.082], [-.35, -.056], [-.322, -.034], [-.3, -.016]] },
    pec: { A: [.326, -.002], B: [.325, -.016], edge: [[.283, -.025], [.299, -.02], [.315, -.015]], tilt: .1 },
    pel: { A: [.258, -.052], B: [.231, -.054], edge: [[.253, -.073], [.232, -.099], [.236, -.093], [.228, -.083], [.232, -.077], [.225, -.068], [.229, -.063], [.226, -.058]], spread: .008 },
    eye: { x: .398, y: -.01, r: .009, dome: .3 },
  },
  // body-and-tail swimmer, the wave mostly in the rear body (a stiff long front)
  swim: { wave: .9, tail: .1, start: .15, pec: .3, ripple: .004, fold: .03, style: 1 },
  beh: { type: 'roamer', size: [.5, .8], group: [20, 100], radius: 8, cruise: .45, graze: .4, flee: 3, spacing: 1.4, depth: [8, 30], peck: false },
  look: { body: { metal: .69, spec: 0, sheen: .22, through: .52, bright: 2.29, sat: 2.13 }, eye: { metal: 2.41, spec: .35, sheen: 3.78, through: .39, bright: 3, sat: .45 } },   // (fish editor)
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
    let u = (ch + .3) / .58 * 19.; let iu = floor(u);
    let jit = fract(sin(iu * 7.13 + sd * 5.) * 43758.5);
    let span = ss(.29, .25, q.x) * ss(-.29, -.25, q.x);
    let bw = .16 + .14 * jit;
    let up = ss(bw + .06, bw, abs(fract(u) - .5)) * ss(.008, .02, q.y) * ss(.06, .045, q.y) * (.65 + .35 * jit);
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
    let gx = .318 - (q.y + .004) * (q.y + .004) * 6.;
    alb = mix(alb, vec3f(.02, .025, .035), ss(.0026, .0008, abs(q.x - gx)) * ss(.046, .03, abs(q.y)) * .95);
    alb = mix(alb, alb * .7, ss(.0012, .005, gx - q.x) * ss(.013, .0, gx - q.x) * ss(.046, .03, abs(q.y)));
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
    let MT = vec2f(.508, -.031); let MC = vec2f(.404, -.0305);
    let dn = .0085 * pow(sat((MC.x + .034 - q.x) / .034), 2.);
    let qm = vec2f(q.x, q.y + dn);
    alb = rfLips(alb, qm, MT, MC, -.003, .0045, vec3f(.4, .43, .48));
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
    m.alb = rfEye(q, vec3f(.078, .251, .459), vec3f(1)); m.spec = 3.;    // bronze-gold iris, big black pupil (no white ring)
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
