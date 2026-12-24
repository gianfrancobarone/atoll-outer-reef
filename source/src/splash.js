// Splashes (from splash_studio.html): one system for every animal that breaks the surface. SPL (JS: the outlines,
// emit(), the dolphin hook, upload()), splWGSL() (in the shared shader header: foam and the impact wave on the sea
// surface, through wake()) and splPartWGSL() (the particle pipeline: droplets, mist, bubbles, crown, froth). For now
// only the dolphins leap (High detail only), so only they splash.
/* ==== BEGIN SPLASH SYSTEM (JS) ==== */
// One splash system for every animal. Anything that breaks the surface calls SPL.emit() once, at the moment it crosses:
//   SPL.emit({ kind: 'exit' | 'entry', x, y, z, v: [vx, vy, vz], len, width, mass, flat, species, section, heading, side })
//     x, y, z  body centre (y may be a little above / below 0: the crossing point is found along v)
//     v        velocity, m/s            len   body length, m           width  body thickness, m (default len * 0.13)
//     mass     kg (default ~10 * len^3) flat  0 = clean, head-first ... 1 = flat on its side / belly / back
//     species  'dolphin' | 'marlin' | 'shark' | 'whale' | 'smallFish' | 'diver'   (the outline library, default 'dolphin')
//     section  'front' (head / tail first) | 'top' (belly or back flat) | 'side' (on its flank); default from flat
//     heading  [x, z] body direction on the water (default: from v);  side  +1 / -1 which flank is down (mirrors fins)
//   or a preset: SPL.emit({ ...SPL.presets.dolphin, kind, x, y, z, v, flat })
// Everything else follows from those numbers with simple physical scaling:
//   crown height ~ (vertical speed)^2 / 2g, much higher for a flat hit; droplets and mist ~ energy (mass x speed^2);
//   bubble plume depth ~ length and speed, shallower for a flat hit.
// The SHAPE of the splash is the shape of the part of the body that hits the water: every species has three outlines
// (seen from the front, from above, from the side), each turned into 6 ragged (fractal) variants when the page loads.
// A splash takes one of them, scaled to the body, stretched along the motion for a slanted entry, turned to the heading,
// and sends it to the shaders as 28 radii around the hit point. Crown, foam, froth, ripple rings, droplets and bubbles
// all follow that outline.
// Up to SPL.MAX (16) splashes live at once, 16 s each (the oldest is reused). Drawn as 2 things: one instanced particle
// draw (droplets, mist, bubbles + their pops, crown, froth) and the foam + ripple rings inside the existing sea shader.
// SPL.dolphin(...) is the hook the dolphin pod calls; SPL.upload(...) copies the events into the uniform block each frame.
const SPL = (() => {
  const MAX = 16, NP = 12640, LIFE = 16, G = 9.81, EV = 48, NR = 28, NA = 48, NV = 6;
  const ev = new Float32Array(MAX * EV), t0s = new Float64Array(MAX).fill(-1e9);
  for (let i = 0; i < MAX; i++) ev[i * EV + 3] = -1;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const TAU = Math.PI * 2;
  let now = 0, cam = [0, 0, 0], n = 0, last = null;
  const presets = {
    dolphin: { species: 'dolphin', len: 2, width: 0.26, mass: 75 },
    marlin: { species: 'marlin', len: 3.4, width: 0.45, mass: 250 },
    shark: { species: 'shark', len: 2, width: 0.32, mass: 60 },
    whale: { species: 'whale', len: 13, width: 3.2, mass: 30000 },
    smallFish: { species: 'smallFish', len: 0.25, width: 0.05, mass: 0.3 },
    diver: { species: 'diver', len: 1.8, width: 0.45, mass: 85 },
  };

  // ---------------- outline library ----------------
  // Each outline is an inside(a, b) test in body lengths: a = along the body (+ = head, -0.5..0.5) or, for 'front', the
  // body's up axis; b = across (the other axis). They are rasterised once into a radius-per-angle table.
  const cap = (a, b, a0, b0, a1, b1, r0, r1) => {             // tapered capsule (fins, flippers, limbs)
    const ax = a1 - a0, bx = b1 - b0, t = clamp(((a - a0) * ax + (b - b0) * bx) / (ax * ax + bx * bx), 0, 1);
    return Math.hypot(a - a0 - ax * t, b - b0 - bx * t) < r0 + (r1 - r0) * t;
  };
  const tri = (a, b, p) => {                                   // triangle p = [a0,b0,a1,b1,a2,b2]
    const s = (x0, y0, x1, y1) => (a - x1) * (y0 - y1) - (x0 - x1) * (b - y1);
    const d1 = s(p[0], p[1], p[2], p[3]), d2 = s(p[2], p[3], p[4], p[5]), d3 = s(p[4], p[5], p[0], p[1]);
    return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
  };
  // a fish-like half-width profile: s = 0 tail ... 1 snout; max half-width hw at s = sm, nose taper and peduncle
  const prof = (s, hw, sm, nose, ped) => {
    if (s < 0 || s > 1) return -1;
    if (s > sm) { const u = (s - sm) / (1 - sm); return hw * Math.sqrt(Math.max(1 - Math.pow(u, nose), 0)); }
    const u = s / sm; return ped + (hw - ped) * Math.pow(Math.sin(u * Math.PI / 2), 1.6);
  };
  const flukes = (s, w, span, back, chord) => {                // swept tail flukes / caudal fin seen flat
    const k = Math.abs(w) / span; if (k > 1) return false;
    return s > -back * k && s < chord * Math.pow(1 - k, 0.7) - back * k;
  };
  const SHAPES = {
    dolphin: {
      // from above: torpedo body, short beak, flippers swept back, wide flukes
      top: (a, b) => {
        const s = a + 0.5;
        const beak = s > 0.9 && s < 1 && Math.abs(b) < 0.016;
        const hw = prof(s, 0.068, 0.55, 2.2, 0.014);
        return beak || Math.abs(b) < hw || flukes(s, b, 0.13, 0.05, 0.09) ||
          cap(a, b, 0.17, 0.05, 0.08, 0.155, 0.024, 0.012) || cap(a, b, 0.17, -0.05, 0.08, -0.155, 0.024, 0.012);
      },
      // from the side: deeper body, dorsal fin (falcate) on top, flipper hanging down, flukes edge-on
      side: (a, b) => {
        const s = a + 0.5;
        const hw = prof(s, 0.075, 0.5, 2.2, 0.02);
        const yb = b - 0.005 * Math.sin(s * Math.PI);
        return (s > 0.9 && s < 1 && Math.abs(b + 0.01) < 0.016) || Math.abs(yb) < hw || (s > -0.02 && s < 0.1 && Math.abs(b) < 0.016) ||
          tri(a, b, [0.12, 0.06, -0.05, 0.06, -0.1, 0.17]) || cap(a, b, 0.16, -0.05, 0.09, -0.12, 0.022, 0.012);
      },
      // head-on: round girth, dorsal fin up, flippers out and down
      front: (a, b) => Math.hypot(a / 0.075, b / 0.066) < 1 || tri(a, b, [0.05, -0.014, 0.05, 0.014, 0.17, -0.004]) ||
        cap(a, b, -0.03, 0.05, -0.07, 0.15, 0.02, 0.01) || cap(a, b, -0.03, -0.05, -0.07, -0.15, 0.02, 0.01),
    },
    marlin: {
      top: (a, b) => { const s = a + 0.5;
        return (s > 0.78 && s < 1 && Math.abs(b) < 0.008) || Math.abs(b) < prof(s / 0.8, 0.065, 0.5, 2, 0.01) ||
          flukes(s, b, 0.15, 0.06, 0.07) || cap(a, b, 0.12, 0.04, 0.0, 0.14, 0.018, 0.006) || cap(a, b, 0.12, -0.04, 0.0, -0.14, 0.018, 0.006); },
      side: (a, b) => { const s = a + 0.5;
        return (s > 0.78 && s < 1 && Math.abs(b) < 0.008) || Math.abs(b) < prof(s / 0.8, 0.09, 0.45, 2, 0.012) ||
          tri(a, b, [0.2, 0.07, -0.25, 0.06, 0.15, 0.25]) || tri(a, b, [-0.42, 0, -0.52, 0.15, -0.47, 0]) || tri(a, b, [-0.42, 0, -0.52, -0.15, -0.47, 0]); },
      front: (a, b) => Math.hypot(a / 0.09, b / 0.06) < 1 || tri(a, b, [0.07, -0.01, 0.07, 0.01, 0.25, 0]),
    },
    shark: {
      top: (a, b) => { const s = a + 0.5;
        return Math.abs(b) < prof(s, 0.075, 0.6, 1.6, 0.015) || flukes(s, b, 0.12, 0.06, 0.08) ||
          cap(a, b, 0.12, 0.06, -0.02, 0.2, 0.035, 0.01) || cap(a, b, 0.12, -0.06, -0.02, -0.2, 0.035, 0.01); },
      side: (a, b) => { const s = a + 0.5;
        return Math.abs(b) < prof(s, 0.085, 0.6, 1.6, 0.018) || tri(a, b, [0.12, 0.07, -0.05, 0.07, -0.06, 0.2]) ||
          tri(a, b, [-0.42, 0, -0.55, 0.2, -0.5, 0]) || tri(a, b, [-0.42, 0, -0.52, -0.1, -0.48, 0]) || cap(a, b, 0.12, -0.06, 0.0, -0.15, 0.03, 0.01); },
      front: (a, b) => Math.hypot(a / 0.085, b / 0.075) < 1 || tri(a, b, [0.07, -0.015, 0.07, 0.015, 0.2, -0.01]) ||
        cap(a, b, -0.04, 0.06, -0.09, 0.2, 0.03, 0.01) || cap(a, b, -0.04, -0.06, -0.09, -0.2, 0.03, 0.01),
    },
    whale: {   // humpback: very long pectoral fins
      top: (a, b) => { const s = a + 0.5;
        return Math.abs(b) < prof(s, 0.12, 0.62, 1.8, 0.02) || flukes(s, b, 0.17, 0.07, 0.09) ||
          cap(a, b, 0.2, 0.1, -0.1, 0.33, 0.04, 0.02) || cap(a, b, 0.2, -0.1, -0.1, -0.33, 0.04, 0.02); },
      side: (a, b) => { const s = a + 0.5;
        return Math.abs(b + 0.01) < prof(s, 0.13, 0.6, 1.8, 0.022) || (s > -0.02 && s < 0.09 && Math.abs(b) < 0.02) ||
          tri(a, b, [-0.12, 0.09, -0.2, 0.09, -0.21, 0.13]) || cap(a, b, 0.2, -0.1, -0.08, -0.3, 0.04, 0.02); },
      front: (a, b) => Math.hypot(a / 0.13, b / 0.12) < 1 || cap(a, b, -0.06, 0.1, -0.15, 0.33, 0.04, 0.02) || cap(a, b, -0.06, -0.1, -0.15, -0.33, 0.04, 0.02),
    },
    fluke: {   // (1.7) a humpback's flukes alone, breaking the surface as it rolls after a breath: a swept plate, 0.35 of
               // its length across, 0.07 deep (from above); edge on, a thin blade (side and front)
      top: (a, b) => { const k = Math.abs(b) / 0.175; return k < 1 && a < 0.035 - 0.03 * k && a > -0.035 - 0.045 * k; },
      side: (a, b) => Math.abs(b) < 0.012 && Math.abs(a) < 0.045,
      front: (a, b) => Math.abs(a) < 0.012 && Math.abs(b) < 0.175,
    },
    whaleHead: {   // (1.7) a humpback's head alone, its blowholes breaking the surface: the head from the blowholes on (from
                   // above), its cross-section there (front)
      top: (a, b) => Math.hypot((a - 0.38) / 0.12, b / 0.065) < 1,
      side: (a, b) => Math.hypot((a - 0.38) / 0.12, b / 0.05) < 1,
      front: (a, b) => Math.hypot(a / 0.07, b / 0.065) < 1,
    },
    smallFish: {
      top: (a, b) => { const s = a + 0.5; return Math.abs(b) < prof(s, 0.08, 0.6, 1.8, 0.02) || flukes(s, b, 0.14, 0.04, 0.12); },
      side: (a, b) => { const s = a + 0.5;
        return Math.abs(b) < prof(s, 0.2, 0.55, 1.8, 0.04) || tri(a, b, [-0.36, 0, -0.52, 0.16, -0.52, -0.16]); },
      front: (a, b) => Math.hypot(a / 0.2, b / 0.08) < 1,
    },
    diver: {   // a person: body with arms and legs apart (top/side), shoulders and arms (front)
      top: (a, b) => Math.abs(b) < prof(a + 0.5, 0.11, 0.62, 3, 0.07) || cap(a, b, 0.25, 0.1, 0.42, 0.3, 0.04, 0.03) ||
        cap(a, b, 0.25, -0.1, 0.42, -0.3, 0.04, 0.03) || cap(a, b, -0.1, 0.06, -0.5, 0.16, 0.06, 0.035) || cap(a, b, -0.1, -0.06, -0.5, -0.16, 0.06, 0.035),
      side: (a, b) => Math.abs(b) < prof(a + 0.5, 0.07, 0.6, 3, 0.04) || cap(a, b, 0.25, 0.0, 0.2, -0.3, 0.035, 0.03) || cap(a, b, -0.1, 0, -0.5, -0.12, 0.05, 0.035),
      front: (a, b) => Math.hypot(a / 0.07, b / 0.12) < 1 || cap(a, b, 0, 0.1, 0.05, 0.3, 0.04, 0.03) || cap(a, b, 0, -0.1, 0.05, -0.3, 0.04, 0.03),
    },
  };
  // inside() -> radius per angle (NA angles) about the centroid of the area, in body lengths
  function radial(fn) {
    const N = 120, ext = 0.6; let sx = 0, sy = 0, c = 0;
    const m = new Uint8Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = (i + 0.5) / N * 2 * ext - ext, b = (j + 0.5) / N * 2 * ext - ext;
      if (fn(a, b)) { m[j * N + i] = 1; sx += a; sy += b; c++; }
    }
    const ca = sx / Math.max(c, 1), cb = sy / Math.max(c, 1), r = new Float32Array(NA);
    for (let k = 0; k < NA; k++) {
      const ph = k / NA * TAU, da = Math.cos(ph), db = Math.sin(ph);
      let best = 0.01;
      for (let t = 0.01; t < 1.2; t += 0.004) {
        const a = ca + da * t, b = cb + db * t;
        const i = Math.floor((a + ext) / (2 * ext) * N), j = Math.floor((b + ext) / (2 * ext) * N);
        if (i < 0 || j < 0 || i >= N || j >= N) break;
        if (m[j * N + i]) best = t;
      }
      r[k] = best;
    }
    // a little smoothing: the splash is the water pushed away, it never has the fins' knife edges
    const o = new Float32Array(NA);
    for (let k = 0; k < NA; k++) o[k] = Math.max(r[k], (r[(k + NA - 1) % NA] + 2 * r[k] + r[(k + 1) % NA]) / 4);
    return { r: o, ca, cb };
  }
  // ragged variants: r * (1 + sum of a few octaves), never less than half the outline, a bit wider than the body
  let seed = 12345; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  function variants(base) {
    const out = [];
    for (let v = 0; v < NV; v++) {
      const oct = [3, 5, 9, 15, 23].map((f, o) => [f, 0.2 * Math.pow(0.6, o) * (0.6 + 0.8 * rnd()), rnd() * TAU]);
      const r = new Float32Array(NA);
      for (let k = 0; k < NA; k++) {
        const ph = k / NA * TAU; let s = 0;
        for (const [f, am, p] of oct) s += am * Math.sin(f * ph + p);
        r[k] = Math.max(base.r[k] * (1 + s), base.r[k] * 0.5) * 1.08 + 0.012;
      }
      out.push({ r, ca: base.ca, cb: base.cb });
    }
    return out;
  }
  const LIB = {};
  for (const sp in SHAPES) { LIB[sp] = {}; for (const se in SHAPES[sp]) LIB[sp][se] = variants(radial(SHAPES[sp][se])); }

  // one outline -> 32 world-angle radii (m) around the hit point. L = body length, hd = heading (unit, x/z),
  // st = stretch along the heading (slanted entry), mir = mirror across (which flank / which way up)
  const tmp = new Float32Array(NA * 2), rad = new Float32Array(NR);
  function footprint(o, L, hd, st, mir) {
    const sn = [-hd[1], hd[0]];
    for (let k = 0; k < NA; k++) {
      const ph = k / NA * TAU, r = o.r[k] * L;
      const la = Math.cos(ph) * r * st, lb = Math.sin(ph) * r * mir;
      tmp[k * 2] = hd[0] * la + sn[0] * lb; tmp[k * 2 + 1] = hd[1] * la + sn[1] * lb;
    }
    let rmax = 0;
    for (let j = 0; j < NR; j++) {
      const th = j / NR * TAU, dx = Math.cos(th), dz = Math.sin(th);
      let best = 0;
      for (let k = 0; k < NA; k++) {                 // farthest crossing of the ray with the outline polygon
        const k2 = (k + 1) % NA, ax = tmp[k * 2], az = tmp[k * 2 + 1], bx = tmp[k2 * 2], bz = tmp[k2 * 2 + 1];
        const ex = bx - ax, ez = bz - az, den = dx * ez - dz * ex;
        if (Math.abs(den) < 1e-9) continue;
        const t = (ax * ez - az * ex) / den, u = (ax * dz - az * dx) / den;
        if (u >= 0 && u <= 1 && t > best) best = t;
      }
      rad[j] = Math.max(best, 0.02); rmax = Math.max(rmax, rad[j]);
    }
    return rmax;
  }

  function emit(o) {
    const v = o.v || [0, -3, 0], spd = Math.hypot(v[0], v[1], v[2]) || 0.01, vs = Math.abs(v[1]), hs = Math.hypot(v[0], v[2]);
    const dir = hs > 1e-3 ? [v[0] / hs, v[2] / hs] : [1, 0];
    const L = o.len || 1, W = o.width != null ? o.width : L * 0.13, m = o.mass != null ? o.mass : 10 * L * L * L;
    const f = clamp(o.flat || 0, 0, 1), ent = o.kind === 'entry';
    let x = o.x, z = o.z;
    if (o.y != null && vs > 0.2) { const s = o.y / v[1]; x -= v[0] * s; z -= v[2] * s; }   // back to where it crossed y = 0
    // the outline: which part of the body meets the water
    const spc = LIB[o.species] ? o.species : 'dolphin';
    const sec = o.section && LIB[spc][o.section] ? o.section : (ent && f > 0.35 ? 'top' : 'front');
    let hd = o.heading ? [o.heading[0], o.heading[1]] : dir; { const l = Math.hypot(hd[0], hd[1]) || 1; hd = [hd[0] / l, hd[1] / l]; }
    const vi = Math.floor(Math.random() * NV), out = LIB[spc][sec][vi];
    // front: the cross-section, its 'up' axis lies along the heading, stretched by how slanted the entry is
    // (a fully vertical dive punches its own girth, a shallow one drags it out). top / side: the body lies along the heading.
    const sinA = vs / spd, st = sec === 'front' ? clamp(1 / Math.max(sinA, 0.35), 1, 2.5) : 1;
    const mir = (o.side || (Math.random() < 0.5 ? 1 : -1)) < 0 ? -1 : 1;
    const rmax = footprint(out, L, hd, st, mir);
    let ra = 0; for (let j = 0; j < NR; j++) ra += rad[j]; ra /= NR;
    const A = Math.max(W + f * L * 0.55, ra * 2 * 0.8);                           // width of the water that is hit
    const amt = clamp(Math.sqrt(m * spd * spd / 3675) * 0.6 * (1 + 0.6 * f), 0.04, 1); // 1 ~ a 75 kg dolphin at 7 m/s, flat
    const sf = Math.pow(clamp(A / 0.3, 0.4, 3), 0.3);
    // (how high the crown goes: from the fall onto the water, the flatter the higher; and, however cleanly it goes in or
    // out, the spray a fast body throws from what cuts through the surface (fins, flukes, its bow wave), from its whole
    // speed: some 30-50 cm for a dolphin at 6 m/s)
    const Hb = spd * spd / (2 * G) * (ent ? 0.16 : 0.25);
    const Hc = ent ? clamp(Math.max(vs * vs / (2 * G) * (0.18 + 0.65 * f) * sf, Hb), 0.04, 4) : clamp(Math.max(vs * vs / (2 * G) * 0.35, Hb), 0.04, 1.6);
    const Dp = o.depth != null ? o.depth : ent ? clamp((0.6 * L + 0.12 * spd) * (1 - 0.5 * f), 0.3, 6) : clamp(0.3 + 0.1 * L, 0.2, 1.5); // (o.depth: how deep its bubbles go, if given)
    const t0 = o.first ? now : now - 0.45 * L / Math.max(spd, 0.5);              // (first: called as the body first touches; else at its middle)
    let s = 0;
    for (let i = 1; i < MAX; i++) if (t0s[i] < t0s[s]) s = i;
    t0s[s] = t0;
    // ([3].y, .z: for a body falling in, how quickly it brakes under the water (tau, s: its speed ~ exp(-t / tau)) and how
    // far its middle must go along its path, from now, before its front half reaches the surface (m; o.lead, from its
    // pose), so the bubbles appear as the body goes in, round it and behind its head; else its heading)
    const tau = ent ? (o.tau || 99) : hd[0], lag = ent ? (o.lead != null ? o.lead : 0.15 * L) : hd[1];
    ev.set([x, z, t0, ent ? 1 : 0, dir[0], dir[1], spd, vs, A, Hc, Dp, amt, rmax, tau, lag, ra], s * EV);
    ev.set(rad, s * EV + 16);
    // (the line of contact: from o.contact, measured on the leap's own path, else a spot at the hit point, its girth)
    const ct = o.contact, b0 = ct ? (ct.p0[0] - x) * dir[0] + (ct.p0[1] - z) * dir[1] : 0, b1 = ct ? (ct.p1[0] - x) * dir[0] + (ct.p1[1] - z) * dir[1] : 0;
    ev.set([b0, b1, ct ? Math.max(ct.ts, 0.01) : 0.08, ct ? ct.w : Math.max(W * 0.6, 0.05)], s * EV + 44);
    const d = Math.hypot(x - cam[0], cam[1], z - cam[2]);
    if (SPL.snd && d < 70) { const vol = (1 - d / 70) ** 2 * (0.3 + 0.7 * amt); if (vol > 0.02) try { SPL.snd(ent, vol, f); } catch (e) {} }
    last = { kind: ent ? 'entry' : 'exit', x, z, speed: spd, vspeed: vs, width: A, crown: Hc, depth: Dp, amount: amt, flat: f,
      species: spc, section: sec, variant: vi, reach: rmax, outline: Array.from(rad) };
    return last;
  }
  // (1.7) a whale's blow, as its blowholes come out of the water: no splash, a column of mist and spray (kind 2 in the
  // shaders: vsSpl), o = { x, y, z: its blowholes, len: its length (m), wind: [x, z] m/s }. As a humpback's: a bushy
  // cloud, about .28 of its length high (3.5 m for 13 m), most of it breathed out in the first half second
  function blow(o) {
    let s = 0;
    for (let i = 1; i < MAX; i++) if (t0s[i] < t0s[s]) s = i;
    t0s[s] = now; const L = o.len || 13, w = o.wind || [0, 0];
    ev.fill(0, s * EV, s * EV + EV);
    ev.set([o.x, o.z, now, 2, w[0], w[1], L, Math.max(o.y || 0, 0), 0, 0.28 * L, 0, 1], s * EV);
  }
  // (1.7) water let go from a body without parcels stuck to it (a whale's flukes: main.js, whaleBreath): one thread of
  // water (ty 7, pinching into drops) or a drop (ty 0), r its radius (m), from x, y, z at velocity v
  function shed(x, y, z, v, r, ty) {
    const i = slot(); if (i < 0) return;
    const o = i * 3; D.st[i] = 2; D.key[i] = null; D.ty[i] = ty; D.sd[i] = Math.random() * 61.7; D.t0[i] = now; D.bt[i] = 0.08 + 0.2 * Math.random();
    D.sz[i] = r; D.P.set([x, y, z], o); D.Q.set([x, y, z], o); D.V.set(v, o); D.lg[i] = 4; D.bt[i] = 0.15 + 0.3 * Math.random();
  }
  // the dolphin pod: pos / fwd / roll from the jump pose (DLP.place), vel = its velocity, air = true when it just left the water
  function dolphin(pos, vel, fwd, L, air, roll, key, tau, first, lead, contact) {
    const s = Math.hypot(vel[0], vel[1], vel[2]) || 1;
    if (air && key) wet(key, s, L);
    const al = Math.abs((fwd[0] * vel[0] + fwd[1] * vel[1] + fwd[2] * vel[2]) / s);   // 1 = body along its motion
    const flat = air ? 0 : clamp((1 - al) * 1.6, 0, 1);
    // which way is the body's back pointing? up / down -> belly or back flop ('top'); sideways -> on its flank ('side')
    const sl = Math.hypot(fwd[2], fwd[0]) || 1, S = [fwd[2] / sl, 0, -fwd[0] / sl];
    const U0 = [fwd[1] * S[2] - fwd[2] * S[1], fwd[2] * S[0] - fwd[0] * S[2], fwd[0] * S[1] - fwd[1] * S[0]];
    const r = roll || 0, Uy = U0[1] * Math.cos(r) + S[1] * Math.sin(r);
    const section = flat > 0.35 ? (Math.abs(Uy) > 0.6 ? 'top' : 'side') : 'front';
    const fh = Math.hypot(fwd[0], fwd[2]);
    return emit({ kind: air ? 'exit' : 'entry', x: pos[0], y: pos[1], z: pos[2], v: vel, len: L, width: 0.13 * L, mass: 9.4 * L * L * L,
      flat, tau, first, lead, contact, species: 'dolphin', section, heading: section === 'front' || fh < 0.2 ? null : [fwd[0], fwd[2]], side: Math.sin(r) >= 0 ? 1 : -1 });
  }
  // ---------------- the water a body carries out of the sea ----------------
  // When a dolphin leaves the water it takes water with it: a film on its skin, more on its flukes. Here that water is
  // parcels (up to DMAX), each stuck to a point of the body (along it, round its girth, or across the flukes; in the
  // body's own frame, as the dolphin shader builds it: forward, then roll about it). Every frame of the leap DR.body()
  // moves them with the body. A parcel stays on until its point of the body has come out of the water, clings a little
  // longer (less where that point moves fast round the body's axis: the spin flings water off), then lets go with the
  // velocity its point of the body had (forward, up and round: a spin leap throws a spiral of drops), only a little
  // slower (the water's hold on the skin; the flukes' sheet much slower, so it hangs from the tail toward the sea). Then
  // it flies, falls and is gone where it meets the sea. How much water: in proportion to the speed and the body's size.
  // Drawn by vsDrag (instanced: a clear thread from where it was a moment ago, or a drop) with the splash shading.
  const DMAX = 3000, DST = 12, RMAX = 800;
  const D = { st: new Uint8Array(DMAX), key: new Array(DMAX), ax: new Float32Array(DMAX * 3), cl: new Float32Array(DMAX), f: new Float32Array(DMAX),
    tr: new Float32Array(DMAX), em: new Uint8Array(DMAX), P: new Float32Array(DMAX * 3), V: new Float32Array(DMAX * 3), Q: new Float32Array(DMAX * 3),
    t0: new Float32Array(DMAX), sz: new Float32Array(DMAX), ty: new Uint8Array(DMAX), sd: new Float32Array(DMAX) };
  const dbuf = new Float32Array((DMAX + RMAX) * DST); let dn = 0, dfree = 0;
  D.bt = new Float32Array(DMAX);   // (a ligament: when it pinches into drops, s after it let go)
  D.lg = new Float32Array(DMAX).fill(1);   // (1.7: how long its streak may be, x the dolphin's: a whale's pouring water, longer)
  // where drops fell back into the sea: x, z, time, the drop's radius (each leaves a few small rings)
  const RG = new Float32Array(RMAX * 4); let rgi = 0; RG.fill(-1e9);
  const ring = (x, z, t, r) => { RG.set([x, z, t, r], rgi * 4); rgi = (rgi + 1) % RMAX; };
  const slot = () => { for (let j = 0; j < DMAX; j++) { const c = (dfree + j) % DMAX; if (!D.st[c]) { dfree = (c + 1) % DMAX; return c; } } return -1; };
  // the body's half-thickness along it (body lengths; x = -0.5 tail ... 0.5 snout), as the outlines above
  const girth = (x) => { const s = x + 0.5; if (s > 0.55) { const u = (s - 0.55) / 0.45; return 0.07 * Math.sqrt(Math.max(1 - Math.pow(u, 2.2), 0)); } return 0.014 + (0.07 - 0.014) * Math.pow(Math.sin(s / 0.55 * Math.PI / 2), 1.6); };
  // body frame -> world: pos + (T * X + U * Y + S * Z) * L (as vsDolphin)
  function frame(fwd, roll) {
    const T = fwd, rf = Math.abs(T[1]) > 0.999 ? [1, 0, 0] : [0, 1, 0];
    let S0 = [T[1] * rf[2] - T[2] * rf[1], T[2] * rf[0] - T[0] * rf[2], T[0] * rf[1] - T[1] * rf[0]]; const l = Math.hypot(...S0) || 1; S0 = S0.map((v) => v / l);
    const U0 = [S0[1] * T[2] - S0[2] * T[1], S0[2] * T[0] - S0[0] * T[2], S0[0] * T[1] - S0[1] * T[0]];
    const cr = Math.cos(roll), sr = Math.sin(roll);
    return [T, [U0[0] * cr - S0[0] * sr, U0[1] * cr - S0[1] * sr, U0[2] * cr - S0[2] * sr], [S0[0] * cr + U0[0] * sr, S0[1] * cr + U0[1] * sr, S0[2] * cr + U0[2] * sr]];
  }
  // a body leaving the water: water parcels onto it. key: the animal (any object), spd its speed (m/s), L its length
  function wet(key, spd, L) {
    const n = Math.round(clamp(spd * 70 * (L / 2) * (L / 2), 30, 700) * (SPL.keep ?? 1));
    for (let k = 0; k < n; k++) {
      const i = slot(); if (i < 0) break;
      const r = Math.random(), r2 = Math.random(), fl = r < 0.45;
      let X, Y, Z;
      if (fl) { const sp = (Math.random() * 2 - 1); X = -0.47 - 0.03 * Math.random() + 0.04 * Math.abs(sp); Y = -0.03 + 0.01 * (Math.random() - 0.5); Z = sp * 0.13; }
      else { X = -0.45 + 0.75 * Math.pow(Math.random(), 1.4); const g0 = girth(X), ph = Math.random() * TAU; Y = Math.sin(ph) * g0 * 1.1; Z = Math.cos(ph) * g0; }
      D.st[i] = 1; D.key[i] = key; D.ax.set([X, Y, Z], i * 3); D.em[i] = 0; D.lg[i] = 1;
      D.cl[i] = fl ? 0.03 + 0.3 * Math.pow(r2, 1.5) : 0.02 - Math.log(1 - r2 * 0.95) * 0.08;       // (how long it clings once out)
      D.f[i] = fl ? 0.4 + 0.45 * Math.random() : 0.72 + 0.25 * Math.random();                     // (how much of its speed it keeps)
      // a ligament (a short thread of water that pinches into drops) or a drop already, 1-5 mm
      D.ty[i] = Math.random() < (fl ? 0.55 : 0.3) ? 7 : 0; D.sd[i] = Math.random() * 61.7; D.bt[i] = 0.06 + 0.14 * Math.random();
      D.sz[i] = (D.ty[i] ? 0.003 + 0.004 * Math.random() : 0.001 + 0.004 * Math.pow(Math.random(), 2)) * Math.sqrt(L / 2);
    }
  }
  // every frame of a leap, for each animal in the air or coming out: where its body is now
  const prevC = new WeakMap();
  function body(key, pos, fwd, roll, L, t, dt) {
    const [T, U, S] = frame(fwd, roll);
    const pc = prevC.get(key), vc = pc && dt > 0 ? [0, 1, 2].map((c) => (pos[c] - pc[c]) / dt) : [0, 0, 0]; prevC.set(key, pos.slice());
    for (let i = 0; i < DMAX; i++) {
      if (D.st[i] !== 1 || D.key[i] !== key) continue;
      const X = D.ax[i * 3], Y = D.ax[i * 3 + 1], Z = D.ax[i * 3 + 2];
      const w = [pos[0] + (T[0] * X + U[0] * Y + S[0] * Z) * L, pos[1] + (T[1] * X + U[1] * Y + S[1] * Z) * L, pos[2] + (T[2] * X + U[2] * Y + S[2] * Z) * L];
      const o = i * 3, had = D.em[i] > 1;
      if (had && dt > 0) for (let c = 0; c < 3; c++) D.V[o + c] = (w[c] - D.P[o + c]) / dt;
      D.P.set(w, o);
      if (w[1] <= 0.01) { if (D.em[i]) D.st[i] = 0; continue; }       // (still under; or back under: that water is the sea's again)
      if (!D.em[i]) { D.em[i] = 1; D.tr[i] = t; continue; }             // (just out: its clinging begins)
      if (D.em[i] === 1) { D.em[i] = 2; continue; }                      // (one more frame to know its speed)
      // how fast this point moves relative to the body's centre (spinning, bending): faster -> shorter hold
      const rel = Math.hypot(D.V[o] - vc[0], D.V[o + 1] - vc[1], D.V[o + 2] - vc[2]);
      const tc = D.cl[i] / (1 + 0.8 * rel);
      if (t - D.tr[i] >= tc) {
        const f = D.f[i];
        for (let c = 0; c < 3; c++) D.V[o + c] = D.V[o + c] * f + (Math.random() - 0.5) * 0.25;
        D.st[i] = 2; D.t0[i] = t; D.Q.set(w, o);
      }
    }
  }
  // every frame: the free ones fly (a ligament pinches into 2-4 drops after its moment); those still on a body that has
  // gone (the leap over) are dropped; one that reaches the sea leaves its rings there; all packed for drawing
  function step(t, dt) {
    dn = 0; const G2 = 9.81, dr = Math.exp(-0.5 * dt);
    for (let i = 0; i < DMAX; i++) {
      const st = D.st[i]; if (!st) continue;
      const o = i * 3;
      if (st === 1) { if (D.key[i] && D.key[i].J === null) D.st[i] = 0; continue; }
      D.V[o] *= dr; D.V[o + 2] *= dr; D.V[o + 1] -= G2 * dt;
      D.P[o] += D.V[o] * dt; D.P[o + 1] += D.V[o + 1] * dt; D.P[o + 2] += D.V[o + 2] * dt;
      const age = t - D.t0[i];
      if (D.P[o + 1] < 0) { ring(D.P[o], D.P[o + 2], t, D.ty[i] ? D.sz[i] * 0.6 : D.sz[i]); D.st[i] = 0; continue; }
      if (age > 4) { D.st[i] = 0; continue; }
      const sp = Math.hypot(D.V[o], D.V[o + 1], D.V[o + 2]) || 1e-3;
      if (D.ty[i] === 7 && age >= D.bt[i]) {
        // pinched: the ligament becomes drops strung back along it (this one the bead at its front), each its own size
        // and a little its own way
        const n = 1 + (Math.random() * 3.99 | 0), len = Math.min(sp * 0.04, 0.15), r0 = D.sz[i];
        D.ty[i] = 0; D.sz[i] = r0 * (0.55 + 0.3 * Math.random());
        for (let k = 0; k < n; k++) {
          const j = slot(); if (j < 0) break;
          const back = len * (k + 1) / (n + 0.5), oj = j * 3;
          D.st[j] = 2; D.key[j] = null; D.ty[j] = 0; D.sd[j] = Math.random() * 61.7; D.t0[j] = D.t0[i]; D.lg[j] = 1;
          D.sz[j] = r0 * (0.25 + 0.4 * Math.random());
          for (let c = 0; c < 3; c++) { D.P[oj + c] = D.P[o + c] - D.V[o + c] / sp * back; D.V[oj + c] = D.V[o + c] * (0.92 + 0.06 * Math.random()) + (Math.random() - 0.5) * 0.3; }
        }
      }
      // its tail: a ligament's, up to 0.04 s of its path (at most 15 cm); a drop's, one frame's travel (motion blur)
      const lg = D.lg[i], tl = D.ty[i] === 7 ? Math.min(sp * Math.min(age + 0.01, 0.04 * lg), 0.15 * lg) : Math.min(sp / 60, 0.12);
      const b = dn * DST; dn++;
      dbuf[b] = D.P[o]; dbuf[b + 1] = D.P[o + 1]; dbuf[b + 2] = D.P[o + 2]; dbuf[b + 3] = D.sz[i];
      dbuf[b + 4] = D.P[o] - D.V[o] / sp * tl; dbuf[b + 5] = D.P[o + 1] - D.V[o + 1] / sp * tl; dbuf[b + 6] = D.P[o + 2] - D.V[o + 2] / sp * tl; dbuf[b + 7] = 1;
      dbuf[b + 8] = D.ty[i]; dbuf[b + 9] = D.sd[i]; dbuf[b + 10] = 0; dbuf[b + 11] = 0;
    }
    // the rings where drops fell back: 0.9 s each, out to 6-20 cm
    for (let k = 0; k < RMAX; k++) {
      const a = t - RG[k * 4 + 2], lf = 0.5 + 100 * RG[k * 4 + 3]; if (a < 0 || a > lf) continue;   // (smaller drops: shorter-lived rings)
      const r = RG[k * 4 + 3], R = Math.min(Math.max(0.03 + r * 30, 0.05), 0.2), b = dn * DST; dn++;
      dbuf[b] = RG[k * 4]; dbuf[b + 1] = 0; dbuf[b + 2] = RG[k * 4 + 1]; dbuf[b + 3] = R;
      dbuf[b + 4] = dbuf[b]; dbuf[b + 5] = 0; dbuf[b + 6] = dbuf[b + 2]; dbuf[b + 7] = 1;
      dbuf[b + 8] = 8; dbuf[b + 9] = (k * 0.618) % 1 * 61.7; dbuf[b + 10] = a / lf; dbuf[b + 11] = 0;
    }
  }
  // every frame, before the uniform block is uploaded: arr = the uniform floats, off = where g.sp starts
  function upload(arr, off, t, cx, cy, cz) {
    now = t; cam = [cx, cy, cz]; n = 0;
    for (let i = 0; i < MAX; i++) {
      const age = t - t0s[i];
      if (age < -1 || age > LIFE) ev[i * EV + 3] = -1; else n++;
    }
    arr.set(ev, off);
  }
  return { MAX, NP, EV, emit, blow, shed, blowS: null, dolphin, upload, presets, library: LIB, snd: null, wet, body, step, DMAX, DST, dbuf, keep: 1,
    get dn() { return dn; },
    get n() { return n; }, get last() { return last; }, get now() { return now; }, get cam() { return cam; } };
})();
/* ==== END SPLASH SYSTEM (JS) ==== */
/* ==== SPLASH SHADERS: splWGSL() goes into the shared header, splPartWGSL() is the particle pipeline ==== */
function splWGSL(){return `
// ==== SPLASH: surface part (in the shared header; the sea surface shader calls it through wake()) ====
// g.sp: up to 16 splash events, 12 vec4 each, written by SPL.upload() every frame:
//   [0] = (x, z, start time, kind: 0 exit / 1 entry / <0 empty)
//   [1] = (horizontal direction x, z, speed m/s, vertical speed m/s)
//   [2] = (width of the hit A m, crown height m, bubble depth m, amount 0..1)
//   [3] = (outline reach m, heading x, z, mean outline radius m)
//   [4..10] = the outline: 28 radii (m) around the hit point, at world angles j / 28 * TAU (x = cos, z = sin)
//   [11]    = where the body really meets the surface: (b0, b1, ts, w): along its heading from the hit point (m), the
//             contact runs from b0 (where it first touched) to b1 (where it last did), taking ts s; w its half-width (m)
// returns (foam 0..1, slope x, slope z) for the surface at p: a white-water patch the shape of the body that hit,
// spreading and breaking into lace, a foam ring at the foot of the crown, and the impact wave running outward
const SPL_FOAM: f32 = .4;   // how long the white foam lasts (1 = the first version; .4 = two fifths of it)
// the foam on its three clocks (s), as real white water in the sea: carried out by the water the hit pushed away (most of
// it in SPL_FSPREAD, then only a slow drift); the dense white fading into lace (by about e times every SPL_FWHITE); the
// lace lingering, thinning, gone at SPL_FLACE
const SPL_FSPREAD: f32 = 2.;
const SPL_FWHITE: f32 = 1.6;
const SPL_FLACE: f32 = 13.;
var<private> splFB: f32;
var<private> splGlow: f32;   // (1.7) the light of plankton lit up under the surface by a splash, as seen from above (bioG)   // how much of the foam at this point is splash foam (white water is brighter seen from below)
// outline radius of event i at world angle th (radians, any range)
fn splR(i: u32, th: f32) -> f32 {
  let u = fract(th / TAU) * 28.;
  let j0 = u32(floor(u)) % 28u; let j1 = (j0 + 1u) % 28u;
  let r0 = g.sp[i * 12u + 4u + j0 / 4u][j0 % 4u];
  let r1 = g.sp[i * 12u + 4u + j1 / 4u][j1 % 4u];
  let f = fract(u);
  return mix(r0, r1, f * f * (3. - 2. * f));
}
// The impact wave. The hit pushes the water out from the whole outline at once, so the wavefront is the outline pushed
// outward by the distance travelled (radius R(th) + rho): the gaps between fins fill in, the bumps stay the same size
// while the ring grows, so it rounds off. Diffraction smooths it further: fine detail (fins) fades within about one
// outline radius, the overall shape (long body) within a few, and far away the hit is a point source: a circle.
// Water waves are dispersive (longer waves run faster), so one hit becomes a widening group of rings: 3 wave trains of
// different length, each moving at its group speed, weaker as the ring grows (energy spread on a longer front) and with
// time. Returns the surface slope (x, z).
// main wave length of the hit (m): bigger hits make longer waves (a dolphin ~0.8 m, a whale ~4 m)
fn splLam(Rm: f32) -> f32 { return clamp(Rm * 1.2 + .3, .35, 4.); }
// a splash's rings at q: s, their slope (for the sea's normal); n, outward; disp, how far they carry the floating foam
// outward (+) and back (m; the water's to-and-fro under a passing crest); comp, how much they crowd it together (+)
struct SplWv { s: vec2f, n: vec2f, disp: f32, comp: f32 };
fn splWave(i: u32, q: vec2f, d: f32, age: f32, amt: f32, ent: f32, T: f32) -> SplWv {
  var wv: SplWv;
  // (from where the body really met the surface, [11]: rings round the hole of a dive along its own axis, a long front
  // round the line a flat or slanted one swept; each part of it started as the body got there; a little stronger ahead,
  // the way the body went)
  let e = g.sp[i * 12u + 3u];
  let Rm = max(e.w, .05);
  let e11 = g.sp[i * 12u + 11u]; let dv = g.sp[i * 12u + 1u].xy;
  let b0 = e11.x; let b1 = e11.y; let Ts = max(e11.z, .01); let w0 = max(e11.w, .04);
  let lam0 = splLam(Rm);
  // (the front seen here is the one that has come furthest: of 6 moments of the contact, each where the body was then,
  // the one whose rings, started then, have run out furthest towards here)
  let cgm = sqrt(9.81 * lam0 / TAU) * .5;
  var n = q; var dn = 1e9; var la = -1.; var best = 1e9;
  for (var j = 0; j < 6; j++) {
    let fj = (f32(j) + .5) / 6.; let lj = age - fj * Ts;
    if (lj <= 0.) { continue; }
    let bj = mix(b0, b1, fj); let nj = q - dv * bj; let dj = length(nj) - splW(i, bj);
    let x = dj - cgm * lj;
    if (x < best) { best = x; n = nj; dn = dj; la = lj; }
  }
  { // (and the nearest point of the line itself: smooth along the sides of a long one)
    let bc = clamp(dot(q, dv), min(b0, b1), max(b0, b1));
    let fj = select((bc - b0) / (b1 - b0), 0., abs(b1 - b0) < .01); let lj = age - fj * Ts;
    let nj = q - dv * bc; let dj = length(nj) - splW(i, bc);
    if (lj > 0. && dj - cgm * lj <= best) { n = nj; dn = dj; la = lj; }
  }
  if (la <= 0.) { return wv; }
  // (rounding off: a front from a line bends round its ends (diffraction), and far off any hit is a point: the further
  // the front has run against the line's length, the more it is measured from the line's middle, on a circle through
  // the fronts off its ends; so a long front becomes an oval, then circles)
  let Lc = abs(b1 - b0); let nm = q - dv * (b0 + b1) * .5; let dmd = length(nm);
  let kr = 1. - exp(-cgm * la / (.8 * Lc + .2));
  let dnr = mix(dn, max(dmd - .5 * Lc - splW(i, (b0 + b1) * .5), 0.), kr);   // (dn: already out from the body's edge)
  let nd = normalize(mix(normalize(n + vec2f(1e-5)), nm / max(dmd, 1e-4), kr) + vec2f(1e-5));
  n = nd; dn = dnr; la = mix(la, age - .5 * Ts, kr);   // (and timed from its middle too)
  if (la <= 0.) { return wv; }
  let cf = dot(nd, dv);
  var sl = 0.;
  for (var k = 0; k < 3; k++) {
    let lam = lam0 * (.55 + .45 * f32(k));                             // .55, 1, 1.45 x
    let cp = sqrt(9.81 * lam / TAU);                                   // phase speed (deep water)
    let cg = cp * .5;                                                  // the group (the visible ring) moves at half
    let rho = cg * la + lam * .12;                                     // (the first crest leaves from the foam's edge)
    let s = dn;                                                        // distance out from the edge of the contact
    let x = s - rho;
    let w = lam * 1.5 + .15 * rho;
    if (abs(x) > w * 2.5) { continue; }
    let env = exp(-x * x / (w * w));
    let ph = TAU * (s - cp * la) / lam;
    // (fading on the foam's clock T: still there a while after the foam has gone, about two and a half times as long)
    let a = 3.5 / sqrt(1. + rho / (Rm + .3)) * exp(-la / (T * (.9 + .25 * f32(k)))) * ss(0., .15, la) * ss(2.8 * T, 2. * T, la);
    let ak = env * a * (1. - .25 * f32(k));
    sl += -sin(ph) * ak;
    wv.disp += cos(ph) * ak * lam / TAU * .35;
    wv.comp += sin(ph) * ak;
  }
  let S = (.4 + .6 * amt) * mix(.45, 1., ent) * (1. + .25 * cf);       // (one strength for the foam and the rings)
  wv.s = n * sl * S; wv.n = n; wv.disp *= S; wv.comp *= S;
  return wv;
}
// how wide the water the body met is, at b along the contact ([11]): where the contact runs along the body (a flat or
// shallow landing) it is the body's own outline lengthwise, the cut through a body of revolution: pointed at the snout
// (the front end, the way it went), widest a third back, narrow at the tail stock; a dive along its own axis meets it in
// one round spot, its girth
fn splW(i: u32, b: f32) -> f32 {
  let e11 = g.sp[i * 12u + 11u];
  let lo = min(e11.x, e11.y); let hi = max(e11.x, e11.y); let w = max(e11.w, .04);
  let Lc = hi - lo; let fl = ss(.25, .7, Lc / (w / .08));
  let s = clamp((b - lo) / max(Lc, 1e-3), 0., 1.);
  var pr = .2 + .8 * pow(sin(min(s / .55, 1.) * 1.5708), 1.6);
  if (s > .55) { pr = sqrt(max(1. - pow((s - .55) / .45, 2.2), 0.)); }
  return w * mix(1., max(pr, .08), fl);
}
// the outline of where the body met the surface ([11]), as a loop: its two sides, each the width splW out from the
// line of contact, and round ends (a ring round one spot for a dive along its own axis). uu 0..1 round it -> o: the
// point (from the hit point), n: outward, b: how far along the line
struct SplC { o: vec2f, n: vec2f, b: f32 };
fn splStad(i: u32, uu: f32) -> SplC {
  let e11 = g.sp[i * 12u + 11u]; let dv = g.sp[i * 12u + 1u].xy; let pv = vec2f(-dv.y, dv.x);
  let lo = min(e11.x, e11.y); let hi = max(e11.x, e11.y);
  let Ls = hi - lo; let wl = splW(i, lo); let wh = splW(i, hi);
  let pl = 3.14159265 * wl; let ph = 3.14159265 * wh;
  var s = fract(uu) * (2. * Ls + pl + ph);
  var r: SplC;
  if (s < Ls) {
    r.b = lo + s; let w = splW(i, r.b); let dw = (splW(i, r.b + .01) - splW(i, r.b - .01)) / .02;
    r.n = normalize(pv - dv * dw); r.o = dv * r.b + pv * w;
  } else if (s < Ls + ph) {
    let an = (s - Ls) / max(wh, 1e-3); r.b = hi; r.n = pv * cos(an) + dv * sin(an); r.o = dv * hi + r.n * wh;
  } else if (s < 2. * Ls + ph) {
    r.b = hi - (s - Ls - ph); let w = splW(i, r.b); let dw = (splW(i, r.b + .01) - splW(i, r.b - .01)) / .02;
    r.n = normalize(-pv - dv * dw); r.o = dv * r.b - pv * w;
  } else {
    let an = (s - 2. * Ls - ph) / max(wl, 1e-3); r.b = lo; r.n = -pv * cos(an) - dv * sin(an); r.o = dv * lo + r.n * wl;
  }
  return r;
}
// cell walls: how far from the nearest edge between two cells (0 on it), round cells of random points
fn splVor(p: vec2f) -> f32 {
  let ip = floor(p); let fp = fract(p); var d1 = 9.; var d2 = 9.;
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
    let o2 = vec2f(f32(x), f32(y));
    let hh = vec2f(hs(dot(ip + o2, vec2f(1.31, 7.17))), hs(dot(ip + o2, vec2f(5.73, 2.91))));
    let rr = o2 + hh * .8 + .1 - fp; let d = dot(rr, rr);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
  } }
  return sqrt(d2) - sqrt(d1);
}
fn splSurf(p: vec2f) -> vec3f {
  var foam = 0.; var sl = vec2f(0.);
  var lc = vec2f(0.); var lsc = 1.; var lbest = 0.;   // (the splash whose foam is strongest here: its centre, how far it has spread,
  var lth = 0.; var lag = 0.;                          //  how far its eddy has turned it, its age)
  let t = g.cam.w;
  for (var i = 0u; i < 16u; i++) {
    let a = g.sp[i * 12u];
    if (a.w < 0. || a.w > 1.5) { continue; }   // (empty, or a whale's blow: no foam of its own)
    let age = t - a.z;
    if (age < 0. || age > 16.) { continue; }
    let c = g.sp[i * 12u + 2u];
    let rm = g.sp[i * 12u + 3u].x;
    let q = p - a.xy; let d = length(q);
    let A = c.x; let amt = c.w; let k = select(0., 1., a.w > .5);
    // (1.7) seen from above the water, a splash's burst of glowing plankton under it, drawn in the surface itself (so it
    // fades where the surface turns to a mirror, as what is under it does): one spark in each 7 cm cell round where the
    // body went in, at its own depth (0-1 m: deeper, bigger, softer and dimmer), lit a moment after the stirred water
    // reaches it (the burst spreading out from the outline), flashing and going out; and under them a soft glow
    if (g.wh[1].w > 0. && g.cam.y > 0. && a.w > .5 && age < 3.5) {
      let Rb = rm * .6 + (.6 + 1.3 * amt) * (1. - exp(-age * 2.)); let dd = length(p - a.xy);
      if (dd < Rb + .6) {
        let cs = .07; let gp = (p + (textureSampleLevel(tD, sR, p * .9 + age * .05, 0.).a - .5) * .05) / cs; let ip = floor(gp);
        var gl = 0.;
        for (var cy = -1; cy <= 1; cy++) { for (var cx = -1; cx <= 1; cx++) {
          let ci = ip + vec2f(f32(cx), f32(cy));
          let h1 = hs(dot(ci, vec2f(1.31, 7.17)) + a.z); let h2 = hs(dot(ci, vec2f(5.73, 2.91)) + a.z * 1.7);
          let h3 = hs(dot(ci, vec2f(3.17, 9.41)) + a.z * 2.3); let h4 = hs(dot(ci, vec2f(8.13, 1.37)) + a.z * 3.1);
          let sp = (ci + vec2f(h1, h2)) * cs;
          let sr = distance(sp, a.xy);
          if (sr > Rb * (.55 + .45 * h4) || h4 > .55 + .45 * amt) { continue; }
          let la = age - sr / (1.5 + amt) - .25 * h3;
          let f = ss(0., .05, la) * exp(-max(la, 0.) / (.35 + .9 * h1));
          let dep = h3; let rs = .012 + .05 * dep;
          gl += f * (1. - .7 * dep) * exp(-pow(distance(p, sp) / rs, 2.));
        } }
        gl += ss(Rb, 0., dd) * exp(-age / 1.1) * ss(0., .15, age) * .12 * (.5 + .5 * amt);
        splGlow += gl;
      }
    }
    // THE FOAM. White water is born where the body really meets the surface, and when: along the line of contact ([11]:
    // from b0, where it first touched, to b1, where it last did, the body taking ts s to pass; one spot for a dive along
    // its own axis, a swept line for a flat or slanted one), as wide as the body there (w). Each bit of it then lives on
    // its own clock for one lifetime T: carried outward by the water the hit pushed away, fastest at first, slowing, and
    // still exactly as it fades out to nothing; a little further forward (the way the body went), less behind; thinner
    // as it spreads. (Sampled at 6 moments of the contact: the strongest bit here wins, and lends the lace its centre.)
    let ra = g.sp[i * 12u + 3u].w;
    let e11 = g.sp[i * 12u + 11u]; let b0 = e11.x; let b1 = e11.y; let Ts = max(e11.z, .01); let w0 = max(e11.w, .04);
    let dv = g.sp[i * 12u + 1u].xy;
    let T = mix(3.2, 3.6, k) * (.6 + .6 * amt) * SPL_FOAM * 2.5 * 1.45;
    // (how far it spreads: most of it within SPL_FSPREAD, slowing as the outflow dies (time constant ts); but never
    // faster at first than the leading rings, so the first crest pulls away from its edge)
    let cgL = sqrt(9.81 * splLam(ra) * 1.45 / TAU) * .5;
    let tsp = SPL_FSPREAD / 2.3;
    let Sm = min((.3 + .6 * ra) * 3.6 * (.6 + .6 * amt), cgL * tsp + .5 * splLam(ra));
    let Tw = SPL_FWHITE * (.7 + .6 * amt); let Tl = SPL_FLACE * (.75 + .35 * amt);
    let reach = max(rm * 1.6 + sqrt(9.81 * splLam(ra) * 1.45 / TAU) * .5 * age * 1.3 + 2., max(abs(b0), abs(b1)) + w0 + Sm * 1.3 + .02 * age + .5);
    if (d > reach) { continue; }
    // (its rings first: they rock the foam floating on them out and back, and crowd it into bands)
    let wv = splWave(i, q, d, age, amt, k, T);
    sl += wv.s;
    // (and the slow eddies the collapsing hole leaves: the patch turns a little about its middle, either way, slowing as
    // the eddy dies (up to some 30 degrees), and smaller swirls bend it, growing as it lingers)
    let pc = a.xy + dv * (b0 + b1) * .5;
    let th = select(-1., 1., fract(a.z * 7.31) > .5) * .525 * (1. - exp(-age / 5.)) * (.5 + .5 * amt);
    let rq = p - pc; let cs = cos(th); let sn = sin(th);
    let pr = pc + vec2f(cs * rq.x + sn * rq.y, -sn * rq.x + cs * rq.y);
    let ef = 1. - exp(-age / 4.);
    let ed = vec2f(textureSampleLevel(tD, sR, p * .5 + vec2f(age * .018, a.z * .3), 0.).a,
                   textureSampleLevel(tD, sR, p * .5 + vec2f(a.z * .7, age * .018 + .4), 0.).a) - .5;
    let pf = pr + ed * .675 * ef - wv.n * wv.disp;
    let nz = textureSampleLevel(tD, sR, p * .45 + a.z * .37, 0.).a;
    let nz2 = textureSampleLevel(tD, sR, p * 1.35 + a.z * .71, 0.).a;
    let nz3 = textureSampleLevel(tD, sR, p * 3.1 + a.z * .13, 0.).a;
    var fe = 0.; var ce = a.xy; var se = 1.; var dmin = 99.;
    for (var j = 0; j < 8; j++) {
      let fj = (f32(j) + .5) / 8.;
      let la = age - fj * Ts;                                   // (this bit's own age)
      if (la < 0. || la > Tl) { continue; }
      let bj = mix(b0, b1, fj); let P = a.xy + dv * bj; let wj = splW(i, bj);
      let v = pf - P; let dd = length(v); dmin = min(dmin, dd);
      let cf = dot(v / max(dd, 1e-4), dv);
      let r = wj + (Sm * (1. - exp(-la / tsp)) + .02 * la) * (1. + .25 * cf);   // (spread out, then a slow drift)
      // (the dense white fading fast; under it, the lace, faint, lingering and thinning till it is gone)
      let fade = max(exp(-la / Tw), .38 * pow(1. - la / Tl, 1.3)) * ss(0., .08, la) * (.4 + .6 / sqrt(r / w0));
      let fv0 = fade * ss(r, r * .45, dd + (nz - .5) * r * .45 + (nz3 - .5) * .12);
      if (fv0 > fe) { fe = fv0; ce = P; se = r / w0; }
    }
    let wl = 1. - exp(-age / Tw);                               // (how far the white has turned to lace)
    let lace = ss(.4, .62, nz2 + wl * .3);
    let fv = fe * mix(1., lace, ss(.2, .8, wl)) * (.4 + .6 * amt) * (1. + .3 * clamp(wv.comp * .25, -1., 1.));
    if (fv > lbest) { lbest = fv; lc = ce; lsc = min(se, 6.); lth = th; lag = age; }
    foam = max(foam, fv);
    // white water at the foot of the crown, round where the body went in, ragged
    let xc = (dmin - (w0 * 1.3 + .45 * min(age, .8))) / (.1 + .1 * w0);
    foam = max(foam, exp(-xc * xc * 2.) * ss(1.4, .2, age / SPL_FOAM) * .7 * amt * k * ss(.25, .6, nz3 + .2));
  }
  // (the pinnacle: the waves closing on it and their foam, pinWave in pinnacle.js; the water's tilt from the slope of
  // its height, and under it all a faint band of foam that is always there, slowly coming and going)
  if (PIN_ON && distance(p, PIN_C) < 320.) {
    let po = pinOut(p); let t = g.cam.w;
    let w0 = pinWave(p); let e = .4;
    sl += vec2f(pinWave(p + vec2f(e, 0.)).x - pinWave(p - vec2f(e, 0.)).x, pinWave(p + vec2f(0., e)).x - pinWave(p - vec2f(0., e)).x) / (2. * e) * 2.2;
    let br = .55 + .45 * sin(t * .45 + p.x * .11 + p.y * .07);
    let pfm = max(ss(2.5 * br + 1., .0, po) * ss(-1.5, .3, po) * (.25 + .2 * br), w0.y * .9);
    if (pfm > lbest) { lbest = pfm; lc = PIN_C; lsc = 1.; lth = 0.; lag = t * .3; }
    foam = max(foam, pfm);
  }
  // the foam's lace: white water is a network of bubble walls round cells of clear water (irregular, about six-sided:
  // the cell walls of two sizes, 14 and 5 cm), warped so it streaks and curls. Dense and fresh (foam near 1) the walls
  // are thick and the cells full: white. Thinning, the walls narrow and the network tears into patches and streaks with
  // the sea between
  if (foam > .01) {
    // (turned with its eddy, its cells stretched outward a little as the foam spreads, and creeping: the warp drifting slowly)
    let rq = p - lc; let cs = cos(lth); let sn = sin(lth);
    let pr = lc + vec2f(cs * rq.x + sn * rq.y, -sn * rq.x + cs * rq.y);
    let dr = vec2f(.0195, -.0135) * lag;
    let wn = vec2f(textureSampleLevel(tD, sR, pr * .55 + .13 + dr, 0.).a, textureSampleLevel(tD, sR, pr * .55 + .61 - dr.yx, 0.).a) - .5;
    let w = lc + (pr - lc) / sqrt(lsc) + wn * .5;
    let e1 = splVor(w * 7.); let e2 = splVor(w * 19. + 3.7);
    let th = mix(.1, .7, foam);
    let walls = max(ss(th, th * .3, e1), ss(th * .9, th * .25, e2) * .8);
    let brk = ss(.28, .5, textureSampleLevel(tD, sR, w * 1.6 + .37, 0.).a + foam * .55);   // (torn into patches)
    let fill = ss(.3, .75, foam) * (.7 + .3 * ss(.05, .25, e2));                          // (dense: the cells full of bubbles too)
    foam = sat(max(walls * brk, fill) * (.6 + .4 * ss(.0, .5, foam))) * min(foam * 2.5, 1.);
  }
  splFB = sat(foam);
  return vec3f(sat(foam), sl);
}
`;}
function splPartWGSL(){return `
// ==== SPLASH: particles (own pipeline, compiled as Pt + splPartWGSL()) ====
// One instanced draw of SPL_NP quads per event slot (16 slots). Nothing is stored per particle: every particle's position
// is a formula of the time since its splash, so the system costs nothing on the CPU and never drifts.
// Everything is laid out on the splash outline (splR: the shape of the body part that hit the water).
//   0..319     droplets (above water; 1-4 mm clear drops thrown from the outline, ballistic, light air drag, drawn as
//                        little lenses: see-through, bright rim, sun glint; short streaks when fast)
//   320..383   mist     (above water; soft, slow, fades)
//   384..3583  bubbles  (under water; each keeps its size for life (+-20%), never fades: it is dragged down the dive
//                        path, rises at its own speed with a little zig-zag, and pops at the surface: a ring + spray)
//   3584..3807 (not used)
//   7008..11039 crown   (above water; the water thrown up round where the body met the surface: 4032 drops and blobs,
//                        each flying its own parabola, most of them in 26 jets round it)
//   (no froth particles: the froth is the foam's own lace on the sea surface, splSurf)
//   3808..7007 bubbles  (the game: as many again, each beside one of the first ones, 3-15 cm off it and 0.6-1.4 times its
//                        size: small clusters that drift apart as they rise, the bigger faster)
//   (the water a leaping body carries out of the sea: SPL.wet / body / step in the JS, drawn by vsDrag below)
// Particles on the other side of the surface from the camera are not drawn (the surface hides them in the game too).
override SPL_KEEP: f32 = 1.;
const SPL_NP: u32 = 12640u;
struct SplO {
  @builtin(position) cp: vec4f,
  @location(0) wp: vec3f,
  @location(1) uv: vec2f,
  @location(2) @interpolate(flat) pr: vec4f,   // type, alpha, size, seed
  @location(3) @interpolate(flat) nv: vec3f,   // crown: outward normal; pop: (progress 0..1, seed, -)
  @location(4) ex: vec4f,                       // crown: (place round it in segments 0-64, the splash's seed, age, life)
};
fn splHash(p: vec3f) -> vec3f { var q = fract(p * vec3f(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yxx) * q.zyx); }
fn splSky(rd: vec3f) -> vec3f {
  let y = max(rd.y, 0.);
  var c = mix(vec3f(.42, .68, .98), vec3f(.05, .22, .72), 1. - exp(-y * 3.5)) * 1.5;
  let mu = max(dot(rd, g.sun.xyz), 0.);
  c += vec3f(1., .9, .7) * (pow(mu, 6.) * .2 + pow(mu, 150.) * 1.2);
  if (rd.y < 0.) { c = mix(c, vec3f(.02, .2, .3), ss(0., -.25, rd.y)); }
  return c;
}
// a drop's rings on the water where it fell back (P: where), as the ring particles of vsDrag draw them (typ 8): R its
// size, pa how far through its life (0..1), sd a seed; lying flat, just on the camera's side of the surface
fn splRing(P0: vec3f, R: f32, pa: f32, sd: f32, q: vec2f) -> SplO {
  var o: SplO;
  o.cp = vec4f(0., 0., 2., 1.);
  let P = vec3f(P0.x, select(-.004, .004, g.cam.y > 0.), P0.z);
  if (pa <= 0. || pa >= 1. || distance(P, g.cam.xyz) > 60.) { return o; }
  o.cp = g.vp * vec4f(P + vec3f(q.x, 0., q.y) * R, 1.); o.wp = P; o.uv = q;
  o.pr = vec4f(8., 1., R, sd); o.nv = vec3f(pa, sd, 0.);
  return o;
}
@vertex fn vsSpl(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> SplO {
  var o: SplO;
  o.cp = vec4f(0., 0., 2., 1.);
  let ev = ii / SPL_NP; let k = ii % SPL_NP;
  let a = g.sp[ev * 12u];
  if (a.w < 0.) { return o; }
  let age = g.cam.w - a.z;
  if (age < 0. || age > 16.) { return o; }
  let b = g.sp[ev * 12u + 1u]; let c = g.sp[ev * 12u + 2u];
  let C = vec3f(a.x, 0., a.y);
  let dC = distance(C, g.cam.xyz);
  let blw = a.w > 1.5;   // (1.7: a whale's blow, seen from further off)
  if (dC > select(130., 420., blw)) { return o; }
  let ent = a.w > .5;
  let A = c.x; let Hc = c.y; let Dp = c.z; let amt = c.w;
  let dh = vec3f(b.x, 0., b.y);
  let spd = b.z; let vs = b.w;
  let hsp = sqrt(max(spd * spd - vs * vs, 0.));
  // (the second set of bubbles: each takes the random values of the bubble it keeps by, kb, and some of its own, h3)
  let sat = k >= 3808u && k < 7008u; let glw = k >= 11040u;   // (1.7: glw, a plankton lit up beside every 2nd bubble: 11040..12639)
  let kb = select(select(k, 384u + k - 3808u, sat), 384u + (k - 11040u) * 2u, glw);
  let h = splHash(vec3f(f32(kb), a.z * 7.31, f32(ev) + 1.7));
  let h2 = splHash(vec3f(f32(kb) + 17.3, a.z * 3.1, 5.2));
  let h3 = splHash(vec3f(f32(k) + 91.7, a.z * 5.3, 2.9));
  let q = vec2f(f32(vi & 1u), f32(vi >> 1u)) * 2. - 1.;
  let lod = SPL_KEEP * mix(.25, 1., ss(90., 25., dC));
  let G = 9.81;
  var P = vec3f(0.); var V = vec3f(0., 1., 0.); var sz = 0.; var typ = 0.; var al = 0.;
  if (blw) {
    // ---- (1.7) a whale's blow (SPL.blow): b = (the wind x, z (m/s), its length, its blowholes' height), c.y how high
    // the cloud goes. The breath out is a jet: the mist shoots up, slowing, the higher the more it has spread (a bushy
    // cloud wider at the top), drifts off on the wind (the higher, the more) and thins away in 2-5 s; with it a spray of
    // drops thrown up and falling back. Only above the water ----
    let sc = b.z / 13.; let Hb = c.y; let wnd = vec3f(b.x, 0., b.y); let B0 = C + vec3f(0., b.w, 0.);
    let lb = SPL_KEEP * mix(.3, 1., ss(320., 50., dC));
    if (g.cam.y <= 0.) { return o; }
    if (k < 1400u) {
      // the mist, in 40 clumps (so the cloud is lumpy, not smooth), each its own place in it: a narrow stem near the
      // blowholes blooming into a bushy, rounded head (wider the higher, its top rounded, not flat); each clump shoots
      // up and out, slowing, and swells and thins as it goes, the high ones carried furthest on the wind
      if (h.x > lb) { return o; }
      let ci = floor(h.y * 40.); let hc = splHash(vec3f(ci + 3.1, a.z * 1.9, 7.7)); let hd = splHash(vec3f(ci + 9.4, a.z * 3.7, 2.2));
      let stem = ci < 8.;
      let fc = select(.25 + .75 * pow(hc.x, .6), hc.x * .45, stem);                // (how high the clump goes: 0-1)
      let ac = hc.z * TAU; let rx = vec3f(cos(ac), 0., sin(ac));
      let rc = select(Hb * (.06 + .3 * fc * fc) * sqrt(hc.y), Hb * .03 * hc.y, stem); // (how far out: wider up high)
      let cap = rc * rc / max(Hb * .35, .01) * .8;                                      // (the head's top rounded down at its edge)
      let t0 = hd.x * .35 + fc * .1; let tt = age - t0;
      let life = 2.2 + 2.6 * hd.y;
      if (tt < 0. || tt > life) { return o; }
      let go = 1. - exp(-tt * (2.4 + 1.2 * hd.z));
      let Cc = B0 + rx * rc * go + vec3f(0., (Hb * fc - cap) * go - .06 * tt * tt, 0.) + wnd * tt * (.2 + .8 * fc);
      // (each particle round its clump's middle, the clump swelling as it goes)
      let rp = Hb * (.035 + .07 * fc) * (.6 + .9 * min(tt, 2.)) + .1 * sc;
      let pv = (vec3f(h2.x, h2.y, h2.z) - .5) * 2.; let pl = length(pv);
      P = Cc + pv / max(pl, .3) * pow(h3.x, .5) * rp;
      if (P.y < .03) { return o; }
      sz = (.12 + .2 * h3.y) * sc * (.6 + .7 * min(tt, 2.5)) * select(1., .55, stem); typ = 1.;
      al = .12 * ss(0., .08, tt) * ss(life, life * .25, tt) * select(1., .8, stem) * (.7 + .6 * hd.z);
    } else if (k < 1900u) {
      if (h.x > lb) { return o; }
      let t0 = h.z * .5; let tt = age - t0;
      if (tt < 0.) { return o; }
      let th = h.y * TAU; let rd = vec3f(cos(th), 0., sin(th));
      let vu = sqrt(2. * G * Hb) * (.35 + .65 * h2.y);
      let V0 = rd * (.3 + 1.6 * h2.x) * sqrt(sc) + wnd * .5 + vec3f(0., vu, 0.);
      let dr = .9; let hx = (1. - exp(-dr * tt)) / dr;
      P = B0 + rd * .12 * sc + vec3f(V0.x * hx, V0.y * tt - .5 * G * tt * tt, V0.z * hx);
      V = vec3f(V0.x * exp(-dr * tt), V0.y - G * tt, V0.z * exp(-dr * tt));
      if (P.y < 0.) { return o; }
      sz = mix(.0012, .004, h3.z * h3.z) * sqrt(sc); typ = 0.; al = 1.;
    } else { return o; }
  } else if (k < 320u) {
    // ---- droplets ---- (thrown up by a body falling in; one coming out sheds its water from the body itself: vsDrag)
    if (!ent || h.x > lod * mix(.2, 1., amt)) { return o; }
    let th = h.y * TAU; var rd = vec3f(cos(th), 0., sin(th));
    let Ro = splR(ev, th);
    var t0 = 0.; var P0 = C; var V0 = vec3f(0.);
    if (ent) {
      // thrown up and out from the rim of the crown (round where the body met the surface), in the first fraction of a
      // second after the body gets to that part of it
      let sc = splStad(ev, h.y); let e11 = g.sp[ev * 12u + 11u];
      rd = vec3f(sc.n.x, 0., sc.n.y);
      t0 = h.z * .22 * (.5 + .5 * amt) + select((sc.b - e11.x) / (e11.y - e11.x), 0., abs(e11.y - e11.x) < .01) * max(e11.z, .01);
      let vu = sqrt(2. * G * Hc) * (.35 + .9 * h2.y);
      P0 = C + vec3f(sc.o.x, 0., sc.o.y) + rd * e11.w * (.1 + .3 * h2.x);
      V0 = rd * vu * (.25 + .55 * h2.z) + dh * hsp * .12 + vec3f(0., vu, 0.);
    } else {
      // shed from the body as it comes out: carried up with it a little, then falling back
      t0 = h.z * .45;
      P0 = C + rd * Ro * (.6 + .4 * h2.x) + dh * hsp * t0 + vec3f(0., min(vs * t0 * .6, Hc * 1.2), 0.);
      V0 = dh * hsp * .45 + rd * (.3 + 1.2 * h2.x) + vec3f(0., vs * (.15 + .5 * h2.y), 0.);
    }
    let tt = age - t0;
    if (tt < 0.) { return o; }
    let dr = 1.2; let hx = (1. - exp(-dr * tt)) / dr;
    P = P0 + vec3f(V0.x * hx, V0.y * tt - .5 * G * tt * tt, V0.z * hx);
    V = vec3f(V0.x * exp(-dr * tt), V0.y - G * tt, V0.z * exp(-dr * tt));
    sz = mix(.0006, .0016, h2.z * h2.z) * (.75 + .5 * sqrt(amt)); typ = 0.; al = 1.;   // radius 0.6-1.6 mm
    if (P.y < 0.) {
      // (back in: its rings where it fell, for half a second)
      let tl = 2. * V0.y / G; let hl = (1. - exp(-dr * tl)) / dr;
      return splRing(P0 + vec3f(V0.x * hl, 0., V0.z * hl), clamp(.03 + sz * 30., .04, .12), (tt - tl) / .55, h.y * 61.7, q);
    }
  } else if (k >= 7008u && k < 11040u) {
    // ---- crown: water thrown up from round where the body met the surface (splStad), as the body gets there: drops
    // and blobs, each flying its own parabola, up and out, then down. The first thrown go highest and furthest out, the
    // last least, so together they make a bowl that leans out, curls over at its top and comes down outward; most of
    // the water goes up in 26 jets round it, each its own height, so it breaks into fingers ----
    if (h.x > lod * mix(.35, 1., amt)) { return o; }
    let fc = floor(h.y * 26.); let fh = splHash(vec3f(fc, a.z, 2.3));
    let jet = h3.x < .7;
    let au = select(h.y, (fc + .5 + (h2.x - .5) * (.25 + .3 * fh.y)) / 26., jet);
    let sc = splStad(ev, au);
    let e11 = g.sp[ev * 12u + 11u];
    let la = age - select((sc.b - e11.x) / (e11.y - e11.x), 0., abs(e11.y - e11.x) < .01) * max(e11.z, .01);
    if (la <= 0.) { return o; }
    let Hs = select(Hc * .6, Hc, ent);
    let V0 = sqrt(2. * G * max(Hs, .01));
    let lobe = (textureSampleLevel(tD, sR, vec2f(au * 3.1, a.z * .37), 0.).a - .5) * .6 + select(0., (fh.x - .5) * .5, jet);
    let Tej = .1 + .08 * amt;
    let vv = h.z;                                     // (its place in the throwing: 1 the first, 0 the last)
    let te = (1. - vv) * Tej;
    let tau = la - te;
    if (tau < 0.) { return o; }
    // (a clean entry or exit, through one spot, throws its spray mostly to the sides, as a bow wave; a flat one all round)
    let fs = 1. - ss(.3, .8, abs(e11.y - e11.x) / (max(e11.w, .04) / .08));
    let side = mix(1., .5 + .8 * abs(dot(sc.n, vec2f(-b.y, b.x))), fs * .8);
    let vu = V0 * (.2 + .8 * pow(vv, .7)) * (1. + lobe) * (.9 + .2 * h2.y) * side;
    let el = 1. + .15 * dot(sc.n, b.xy) * min(hsp / max(spd, .1), 1.);
    let vo = (.62 * V0 + .4) * (.25 + .75 * vv) * el * (.85 + .3 * h3.y) * mix(1., side, .6);
    let rb = .4 * min(la, Tej) * (.32 * V0 + .35);
    // (it flies first as part of a mass of water, then breaks up, tb s after it was thrown (the top first): a drop, which
    // scatters a little from the others)
    let tb = .06 + .24 * h2.x * (1. - .5 * vv);
    let h4 = splHash(vec3f(f32(k) + 43.1, a.z * 7.7, 8.3));
    let ang = h4.x * TAU; let sv = vec2f(cos(ang), sin(ang)) * (.2 + .7 * h4.y) * max(tau - tb, 0.);
    let tg = vec2f(-sc.n.y, sc.n.x) * (h2.z - .5) * .05;
    let ou = rb + vo * tau * (1. - .15 * min(tau, 1.));
    let y = vu * tau - .5 * G * tau * tau;
    let dsz = mix(.0006, .002, h3.z * h3.z) * (.7 + .5 * amt);      // (the drop: 0.6-2 mm)
    if (y < 0.) {
      // (back in the sea: a third of them leave rings where they fell, for half a second)
      if (h3.y > .35) { return o; }
      let tl = 2. * vu / G; let oul = rb + vo * tl * (1. - .15 * min(tl, 1.));
      let sl2 = vec2f(cos(ang), sin(ang)) * (.2 + .7 * h4.y) * max(tl - tb, 0.);
      return splRing(C + vec3f(sc.o.x + sc.n.x * oul + tg.x + sl2.x, 0., sc.o.y + sc.n.y * oul + tg.y + sl2.y),
                     clamp(.03 + dsz * 30., .04, .12), (tau - tl) / .55, h.y * 61.7, q);
    }
    if (g.cam.y <= 0.) { return o; }                  // (the crown is all above the water)
    P = C + vec3f(sc.o.x + sc.n.x * ou + tg.x + sv.x, y, sc.o.y + sc.n.y * ou + tg.y + sv.y);
    V = vec3f(sc.n.x * vo, vu - G * tau, sc.n.y * vo);
    if (tau < tb) {
      // (still the mass: a lump of white, bubbly water, 4-10 cm, overlapping the others into one; smaller as it breaks)
      sz = mix(.04, .1, h3.z) * (.6 + .5 * amt) * mix(1., .5, tau / tb); typ = 4.; al = .3 * (.6 + .4 * amt) * mix(1., .6, tau / tb);
    } else { sz = dsz; typ = 0.; al = 1.; }
  } else if (kb < 384u) {
    // ---- mist ----
    if (h.x > lod * amt * select(.4, 1., ent)) { return o; }
    let t0 = h.z * .25; let tt = age - t0; let life = 1.2 + 1.3 * h2.x;
    if (tt < 0. || tt > life) { return o; }
    let th = h.y * TAU; let rd = vec3f(cos(th), 0., sin(th));
    let hg = Hc * (.3 + .9 * h2.y);
    // (fine spray over the hit, kept within the foam spreading under it and settling onto it)
    P = C + rd * (splR(ev, th) * .8 + .45 * sqrt(tt) * (.5 + h2.z)) + vec3f(0., hg * .7 * (1. - exp(-tt * 3.)) - .3 * tt * tt, 0.) + dh * hsp * .08 * tt;
    if (P.y < .02) { return o; }
    sz = (.04 + .09 * h2.z) * (.5 + .5 * tt) * (.5 + .7 * sqrt(A)); typ = 1.;
    al = .13 * ss(0., .12, tt) * ss(life, life * .3, tt) * ss(.02, .25, P.y) * (.4 + .6 * amt);
  } else if (kb < 3584u) {
    // ---- bubbles: real ones. Each has one size for its whole life and stays fully drawn until it pops at the surface ----
    if (!ent || h.x > lod * mix(.4, 1., amt)) { return o; }   // (coming out drags no air under: no bubbles)
    if (glw && g.wh[1].w <= 0.) { return o; }
    let dv = normalize(vec3f(b.x * hsp, -max(vs, .3), b.y * hsp));
    let rbase = clamp(.0035 + .0045 * sqrt(A), .0035, .011);
    let rb = rbase * (.8 + .4 * h2.x) * select(1., .6 + .8 * h3.x, sat); // +-20%, fixed (a cluster bubble: 0.6-1.4 times its neighbour)
    let vr = clamp(.16 + 14. * rb, .18, .32);                // rise speed: bigger bubbles rise faster
    let drg = 3.5;
    let th = h.z * TAU; let rd = vec3f(cos(th), 0., sin(th));
    let Ro = splR(ev, th);
    var t0 = 0.; var P0 = C; var cinf = vec3f(0.);
    if (ent) {
      // the air dragged down behind the body: as wide as the outline at the top, narrowing down the dive path. Each splash
      // its own: wider or narrower (0.6-1.4 times), leaning a little to one side, and the air left in 3-6 clumps along
      // the path with gaps between them
      let he = splHash(vec3f(a.z * 1.37, f32(ev) + 4.1, 9.1)); let he2 = splHash(vec3f(a.z * 2.71, f32(ev) + 8.3, 1.9));
      let nC = 3. + floor(he2.x * 3.99); let ci = floor(h.y * nC); let hc = splHash(vec3f(ci, a.z * 4.1, 3.3));
      let uc = clamp((ci + .5 + (hc.x - .5) * .5) / nC + (fract(h.y * nC) - .5) * (.25 + .35 * hc.y) / nC, 0., 1.);
      let l = select(Dp * pow(uc, 1.6) * 1.1, min(.8, Dp) * uc, fract(h.x * 7.31) < .4);
      // (when the body's front half gets that deep: from the moment it first touched the water its middle goes lg to bring
      // it to the surface, then l down, slowing as it goes: tau)
      let e3 = g.sp[ev * 12u + 3u]; let tau = max(e3.y, .05); let lg = e3.z;
      let xs = min(max(l + lg, 0.) / (max(spd, .5) * tau), .97);
      t0 = -tau * log(1. - xs);
      let fr = l / max(Dp * 1.1, .01);
      let lean = vec3f(he.y - .5, 0., he.z - .5) * .9 * fr * l;
      P0 = C + dv * l + rd * Ro * sqrt(h2.y) * mix(1.25, .5, fr) * (.6 + .8 * he.x) + lean + vec3f(0., -.12 * h2.z * (1. - fr), 0.);
      cinf = dv * spd * .25 / drg;
    } else {
      // (not used: a body coming out leaves no bubbles)
      t0 = h.y * .3;
      P0 = C + rd * Ro * .6 * h2.y - vec3f(0., .1 + .5 * h2.z, 0.) - dh * hsp * .1;
    }
    if (sat) { P0 += normalize(h3.yzx - .5 + vec3f(1e-3)) * (.03 + .12 * h3.z); t0 += .05 * h3.y; } // (beside its neighbour)
    P0.y = max(P0.y, -vr * (15.6 - t0) - cinf.y);           // must reach the surface before the splash slot ends
    let tt = age - t0;
    if (tt < 0.) { return o; }
    let ts = max(-(P0.y + cinf.y) / vr, 0.);                 // when it reaches the surface
    let wf = 7. + 5. * select(h2.z, h3.z, sat);
    let wob = (.003 + .8 * rb) * vec3f(sin(tt * wf + (h.x + select(0., h3.x, sat)) * 40.), 0., cos(tt * wf * .9 + h.z * 30.));
    if (glw) {
      // (1.7) its twin: a plankton the air stirs as it goes by (bioG), a few cm off its way; not a bubble: it stays where
      // it was (where the air was then, a moment after it set out), flashes there and goes out
      let stir = .25 * h3.z; let fl = tt - stir;
      al = ss(0., .05, fl) * exp(-max(fl, 0.) / (.35 + .9 * h3.x));
      if (fl < -.06 || al < .01) { return o; }
      P = P0 + cinf * (1. - exp(-drg * stir)) + normalize(h3 - .5 + vec3f(1e-3)) * (.02 + .06 * h3.y);
      P.y = min(P.y, -.02);
      sz = .006 + .007 * h3.y; typ = 10.;
    } else if (tt < ts) {
      P = P0 + cinf * (1. - exp(-drg * tt)) + vec3f(0., vr * tt, 0.) + wob;
      P.y = min(max(P.y, sandH(P.xz) + rb), -rb);
      sz = rb; typ = 2.; al = 1.;
    } else {
      // pop: a thin ring of water and a few tiny drops on the surface, a fifth of a second, hardly wider than the bubble
      let pa = (tt - ts) / .2;
      if (pa > 1.) { return o; }
      let wb = (.003 + .8 * rb) * vec3f(sin(ts * wf + (h.x + select(0., h3.x, sat)) * 40.), 0., cos(ts * wf * .9 + h.z * 30.));
      P = P0 + cinf * (1. - exp(-drg * ts)) + wb;
      P.y = select(-.004, .004, g.cam.y > 0.);
      sz = rb * 2.5; typ = 6.; al = 1. - pa;
      o.nv = vec3f(pa, h2.y * 37.1, 0.);
    }
  } else if (k >= 3584u && k < 3808u && g.wh[1].w > 0. && !blw) {
    // ---- (1.7) bioluminescence (bioG): the water a splash stirs lit up under it, a burst of glowing fog from the
    // outline of where the body met the surface (splR), swelling out and down, fading over about 2 s: big, soft, faint
    // blobs, overlapping ----
    let th = h.y * TAU; let rd = vec3f(cos(th), 0., sin(th));
    let Ro = splR(ev, th) * (.3 + .7 * sqrt(h2.x));
    let life = 1.6 + 1.2 * h2.y;
    if (age > life) { return o; }
    let sw = 1. - exp(-age * 2.2);
    P = C + rd * (Ro + (.5 + 1.2 * h2.z) * sw * (.6 + .6 * amt)) + vec3f(0., -.15 - (.3 + 1.6 * h3.x) * sw * (.5 + .5 * amt), 0.);
    sz = (.35 + .6 * h3.y) * (.6 + 1.4 * sw) * (.6 + .6 * amt); typ = 9.;
    al = ss(0., .12, age) * ss(life, life * .3, age) * (.5 + .5 * amt);
  } else {
    return o;   // (3648..3807: no froth particles: the foam's own lace on the sea surface, splSurf, is the froth)
  }
  if ((P.y > 0.) != (g.cam.y > 0.)) { return o; }
  let vd = P - g.cam.xyz;
  let d = length(vd);
  let px = d * 1.5 / max(g.res.y, 1.);          // about 1.2 pixels
  let s = max(sz, px);
  if (typ < .5 || typ > 5.5) { al *= sqrt(min(1., sz / px)); }
  var X = g.right.xyz; var Y = g.up.xyz; var st = 1.;
  if (typ > 4.5 && typ < 8.5) { X = vec3f(1., 0., 0.); Y = vec3f(0., 0., 1.); }    // froth and pops lie flat on the water (1.7: not the glow, 9)
  let Pc = P;
  if (typ < .5) {
    let vn = vd / d;
    let vp = V - vn * dot(V, vn);
    let lv = length(vp);
    if (lv > 1e-3) { Y = vp / lv; X = normalize(cross(Y, vn)); st = 1. + min(lv * .01 / s, .7); }   // (round drops, only a little drawn out)
  }
  let sq = select(s, s * 2.2, typ > 1.5 && typ < 2.5);   // (a bubble's quad holds its little cluster of three)
  let w = Pc + (X * q.x + Y * q.y * st) * sq;
  o.cp = g.vp * vec4f(w, 1.);
  o.wp = P; o.uv = q;
  o.pr = vec4f(typ, al, s, select(sz / px, h.y * 61.7, typ > 4.5 && typ < 5.5));   // w: size on screen in pixels (about); froth: a seed
  return o;
}
// the water a leaping body sheds (SPL.step packs it): a = (position, size), b = (where it was a moment ago, alpha),
// c = (type: 7 thread / 0 drop, seed, -, -)
@vertex fn vsDrag(@builtin(vertex_index) vi: u32, @location(0) a: vec4f, @location(1) b: vec4f, @location(2) c: vec4f) -> SplO {
  var o: SplO;
  o.cp = vec4f(0., 0., 2., 1.);
  var P = a.xyz; let Pt = b.xyz;
  if (c.x > 7.5) {
    // a drop's rings on the water, lying flat, just on the camera's side of the surface
    P.y = select(-.004, .004, g.cam.y > 0.);
    if (distance(P, g.cam.xyz) > 60.) { return o; }
    let q0 = vec2f(f32(vi & 1u), f32(vi >> 1u)) * 2. - 1.;
    o.cp = g.vp * vec4f(P + vec3f(q0.x, 0., q0.y) * a.w, 1.); o.wp = P; o.uv = q0;
    o.pr = vec4f(8., 1., a.w, c.y); o.nv = vec3f(c.z, c.y, 0.);
    return o;
  }
  if ((P.y > 0.) != (g.cam.y > 0.) || distance(P, g.cam.xyz) > 130.) { return o; }
  let q = vec2f(f32(vi & 1u), f32(vi >> 1u)) * 2. - 1.;
  let typ = c.x; let sz = a.w;
  let d = distance(P, g.cam.xyz);
  let px = d * 1.5 / max(g.res.y, 1.);
  let s = max(sz, px);
  var al = b.w * sqrt(min(1., sz / px));
  let Pc = select(P, (P + Pt) * .5, typ > 6.5);
  let vn = normalize(Pc - g.cam.xyz);
  let sv = P - Pt; let vp = sv - vn * dot(sv, vn); let lv = length(vp);
  var X = g.right.xyz; var Y = g.up.xyz; var st = 1.;
  if (lv > 1e-4) { Y = vp / lv; X = normalize(cross(Y, vn)); }
  st = 1. + min(lv * .5 / s, select(1.5, 14., typ > 6.5));   // (a drop: only a little drawn out; a ligament: its short tail)
  let w = Pc + (X * q.x + Y * q.y * st) * s;
  o.cp = g.vp * vec4f(w, 1.);
  o.wp = P; o.uv = q;
  o.pr = vec4f(typ, al, s, select(sz / px, c.y, typ > 6.5));
  return o;
}
@fragment fn fsSpl(i: SplO) -> @location(0) vec4f {
  let typ = i32(i.pr.x + .5);
  let r = length(i.uv);
  let aa = fwidth(r) * 1.5;
  let z = zone(i.wp);
  let V = normalize(g.cam.xyz - i.wp);
  let L = g.sun.xyz;
  let air = i.wp.y > 0.;
  var c = vec3f(0.); var al = 0.;
  if (typ == 10) {
    // (1.7) a plankton flashing in a splash's burst (bioG): a bright point, a soft halo
    let m = exp(-r * r * 5.) + .2 * exp(-r * r);
    let d = distance(i.wp, g.cam.xyz);
    return vec4f(bioG() * 5. * m * i.pr.y * exp(-SIG.g * d * .5), 0.);
  }
  if (typ == 9) {
    // (1.7) a splash's glowing burst: soft, added light, no cover (bioG)
    let m = exp(-r * r * 2.6) * (1. - ss(.85, 1., r));
    let d = distance(i.wp, g.cam.xyz);
    return vec4f(bioG() * .032 * m * i.pr.y * exp(-SIG.g * d * .5), 0.);
  }
  if (typ == 7) {
    // a ligament: a short thread of water about to pinch into drops (uv.y +1 its front). A round bead at its front, a thin
    // tail behind it fading out; clear (the world behind shows through, upside down at its middle), the sky in its edges,
    // the sun glinting on the bead
    let y = i.uv.y; let ax = abs(i.uv.x);
    let wdt = mix(.28, 1., ss(-1., .75, y));                                  // (thin behind, full width at the bead)
    let prof = ss(wdt, wdt * .55, ax) * ss(-1., -.6, y) * ss(1., .9, y);
    let rim = ss(.45, .95, ax / max(wdt, .01));
    let sea = vec3f(.03, .2, .26) * (.6 + .6 * L.y);
    let sk = splSky(normalize(vec3f(-V.x, abs(V.y) * .5 + .5, -V.z)));
    let thru = mix(sk, sea, ss(-.5, .5, i.uv.x * .5 + .2)) * .95;
    let refl = splSky(normalize(vec3f(V.x * -.3, 1., V.z * -.3)));
    let bead = ss(.5, .95, y);
    let sun = pow(sat(dot(normalize(V + L), vec3f(0., 1., 0.)) * .5 + .5), 6.);
    let gl = bead * ss(.5, .1, length(vec2f(i.uv.x + .3, (y - .8) * 3.))) * (.6 + 1.4 * sun);
    c = mix(thru, refl * 1.2, rim * .7) + SUNC * gl * 1.8;
    al = i.pr.y * prof * sat(.14 + .35 * rim + .25 * bead + gl * .5) * (.4 + .6 * ss(-1., .3, y));
  } else if (typ == 8) {
    // where a drop fell back in: two or three small rings running out, fading (capillary ripples). Above the water they
    // catch the sky; from below each ring is a little lens in the bright surface: a bright ring where it gathers the light
    // from above, a dark one just inside where it bends it away
    let pa = i.nv.x; let sd = i.nv.y;
    var rg = 0.; var dk = 0.;
    for (var k = 0; k < 3; k++) {
      let rk = pa * (1. - f32(k) * .22) * (.9 + .2 * fract(sd * (1.7 + f32(k))));
      let w = .02 + .03 * pa; let wt = select(1., .6, k > 0) * step(.0, rk);
      rg += exp(-pow((r - rk) / w, 2.)) * wt;
      dk += exp(-pow((r - rk + w * 1.8) / w, 2.)) * wt;
    }
    let up = g.cam.y > 0.;
    let fd = (1. - pa) * (1. - pa) * (1. - ss(.9, 1., r));
    if (up) {
      c = SUNC * (.7 + .2 * L.y) + splSky(vec3f(0., 1., 0.)) * .45;
      al = sat(rg) * fd * .16;
    } else {
      let E = sunE(-.01, z);
      let bright = E * 6. + splSky(vec3f(0., 1., 0.)) * .35; let dark = vec3f(.01, .05, .07);
      let b0 = sat(rg); let d0 = sat(dk) * (1. - b0);
      c = mix(dark, bright, b0 / max(b0 + d0, 1e-3));
      al = max(b0 * .3, d0 * .26) * fd;
    }
  } else if (typ == 3) {
    // the crown: a thin sheet of water, as a real splash crown. Fractal noise (the detail texture, three octaves, warped)
    // makes it: its rim breaks up into fingers, each its own width and height, with a drop beading off its tip; holes
    // open in it as it thins and falls back; white aerated water runs down it in streaks, among clear greenish water
    // with the sky reflected in it at a slant
    let u = i.uv.x; let v = i.uv.y;
    let ang = i.ex.x; let sd = i.ex.y; let age = i.ex.z; let lf = sat(age / max(i.ex.w, .05));
    let n = select(-i.nv, i.nv, dot(i.nv, V) > 0.);
    let fr = .04 + .96 * pow(1. - abs(dot(n, V)), 5.);
    let refl = splSky(reflect(-V, n));
    let body = vec3f(.05, .36, .40) * (.6 + .6 * L.y) + SUNC * .35 * pow(sat(dot(-V, L)), 3.);
    let white = SUNC * (.75 + .25 * L.y) + splSky(vec3f(0., 1., 0.)) * .35;
    let fb = (vec2f(ang * .21 + sd, v * 1.3 - age * .15));
    let w0 = textureSampleLevel(tD, sR, fb * .11, 0.).a;
    let wp2 = fb + vec2f(w0 * 2.2, -w0 * 1.4);                                     // (warped)
    let nf = textureSampleLevel(tD, sR, wp2 * .13 + .3, 0.).a * .5 + textureSampleLevel(tD, sR, wp2 * .29 + .6, 0.).a * .3
      + textureSampleLevel(tD, sR, wp2 * .67 + .1, 0.).a * .2;
    // fingers along the rim: 26 round it, jittered
    let fp = ang * 26. / 64. + (w0 - .5) * .8; let fc = floor(fp); let fl = fract(fp);
    let fh = splHash(vec3f(fc, sd, 2.3));
    let fw = .35 + .4 * fh.y;
    let fing = pow(sat(1. - abs(fl - .5) / fw), 1.3) * (.5 + .5 * fh.x);
    let edge = .66 + .3 * fing + .1 * (nf - .5) - .12 * lf;
    var al0 = ss(edge + .02, edge - .03, v);
    // a drop at a finger's tip, pulling away from it as the wall falls
    let tipY = edge + .03 + .12 * lf * fh.z;
    let dq = vec2f((fl - .5) * 1.6, (v - tipY) * 3.);
    let drop = ss(.09, .05, length(dq)) * step(.35, fh.z) * ss(.05, .25, fing);
    // holes, more and bigger as it thins and falls back, and near its top
    let hn = textureSampleLevel(tD, sR, wp2 * .37 + vec2f(.5, sd * .1), 0.).a;
    let holes = ss(mix(.78, .42, lf) - .25 * v, mix(.86, .5, lf) - .25 * v, hn);
    al0 *= 1. - holes;
    // white water: streaks running down (the noise stretched upward), the broken top, a band at the foot
    let sn = textureSampleLevel(tD, sR, vec2f(ang * .35 + sd, v * .22 - age * .25) * .5, 0.).a;
    let foam = sat(ss(.5, .78, sn * .6 + nf * .5) * (.35 + .45 * i.pr.z) + ss(edge - .14, edge - .02, v) * .6 + ss(.14, 0., v) * .45);
    // the sheet's surface, rippled by the same noise: the sky and the sun reflected in it, glints where it faces the sun
    let tg = normalize(cross(vec3f(0., 1., 0.), n));
    let np = normalize(n + tg * (nf - .5) * .9 + vec3f(0., 1., 0.) * (sn - .5) * .7);
    let frp = .04 + .96 * pow(1. - abs(dot(np, V)), 5.);
    let rf = splSky(reflect(-V, np));
    let gl = pow(sat(dot(reflect(-V, np), L)), 180.) * 9. + pow(sat(dot(reflect(-V, np), L)), 24.) * .5;
    // the clear water: mostly see-through (the world behind it shows), tinted, with the light shining through it
    c = mix(body, rf, max(frp, .25)) + SUNC * gl;
    c = mix(c, white * (.85 + .3 * nf), foam * .9);
    c = mix(c, white * 1.1, drop);
    al = i.pr.y * max(al0 * sat(mix(.14, .9, max(frp * .85, foam)) + gl * .4), drop * .9) * ss(0., .05, u) * ss(1.04, .97, u) * ss(0., .04, i.wp.y);
  } else if (typ == 6) {
    // a bubble popping at the surface: a thin bright ring running out and a few tiny drops thrown off it
    let pa = i.nv.x;
    // (on a patch 2.5 times the bubble's radius: the ring grows from the bubble's own size to 1.5 times it, thin, fading;
    // the drops land within about 2.4 times it)
    let rr = .4 + .2 * sqrt(pa);
    let ring = exp(-pow((r - rr) / (.03 + .03 * pa), 2.)) * (1. - .6 * pa);
    let an = atan2(i.uv.y, i.uv.x);
    let seg = floor((an / TAU + .5) * 7.);
    let dh = splHash(vec3f(seg, i.nv.y, 4.));
    let dr = rr + (.1 + .25 * dh.x) * pa;
    let ac = ((seg + .5) / 7. - .5) * TAU + (dh.y - .5) * .6;
    let dp = vec2f(cos(ac), sin(ac)) * dr;
    let drop = ss(.07, .02, length(i.uv - dp)) * step(.3, dh.z);
    let up = g.cam.y > 0.;
    let E = sunE(-.01, z);
    let wcol = select(E * 4. + fogIn(i.wp, vec3f(0., -1., 0.), 80., z, L) * 1.5,
                      SUNC * (.8 + .2 * L.y) + splSky(vec3f(0., 1., 0.)) * .4, up);
    c = wcol; al = i.pr.y * sat(ring * .9 + drop) * (1. - ss(.9, 1., r));
  } else if (typ == 5) {
    // froth: a clump of small bubbles - bright rims, slightly see-through middles
    let cp = i.uv * 2.6 + i.pr.w;
    let ip = floor(cp);
    var d1 = 9.;
    for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
      let o2 = vec2f(f32(x), f32(y));
      let hh = splHash(vec3f(ip + o2, 9.1)).xy;
      let rr = o2 + hh * .8 + .1 - fract(cp);
      d1 = min(d1, dot(rr, rr));
    } }
    let dd = sqrt(d1);
    let rim = ss(.16, .3, dd) * ss(.62, .4, dd);
    let m = exp(-r * r * 2.2) * (1. - ss(.85, 1., r));
    let up = g.cam.y > 0.;
    let E = sunE(min(i.wp.y, 0.), z);
    let lo = fogIn(i.wp, vec3f(0., -1., 0.), 80., z, L);
    let wcol = select(E * 4.5 + lo * 1.8, SUNC * (.8 + .2 * L.y) + splSky(vec3f(0., 1., 0.)) * .35, up);
    c = wcol * (.75 + .35 * rim);
    al = i.pr.y * m * (.55 + .45 * rim);
  } else if (typ == 2) {
    // bubbles: clear air in water, three to a particle (itself, and two neighbours each its own size, 0.6-1.4 times, at
    // their own places in its little patch). Each: almost see-through middle, a bright white rim (total reflection at
    // the edge), the bright surface reflected as a highlight on top, a small one opposite, a faint glow at the bottom
    let E = sunE(i.wp.y, z);
    let hi = fogIn(i.wp, vec3f(0., 1., 0.), 80., z, L);
    let lo = fogIn(i.wp, vec3f(0., -1., 0.), 80., z, L);
    let white = E * 3.5 + hi * 1.6 + vec3f(.12, .16, .18) + torch(i.wp) * 1.5;
    let bs = splHash(floor(i.wp * 977.) + vec3f(.5, 1.7, 2.9));
    var ca = vec3f(0.); var at = 0.;
    for (var j = 0; j < 3; j++) {
      let hj = splHash(vec3f(bs.x * 91.7 + f32(j) * 13.1, bs.y * 47.3, bs.z * 29.1));
      var rj = 1. / 2.2; var oj = vec2f(0.);
      if (j > 0) {
        if (hj.z > .85) { continue; }                                       // (now and then only two)
        rj = rj * (.6 + .8 * hj.x) * .8;
        let an = hj.y * TAU; oj = vec2f(cos(an), sin(an)) * min(.4 + .5 * hj.z, 1. - rj);
      }
      let u2 = (i.uv - oj) / rj; let r2 = length(u2); if (r2 > 1.) { continue; }
      let a2 = aa / rj;
      let disc = 1. - ss(1. - a2, 1., r2);
      let rim = ss(.62, .97, r2) * ss(1., .9, r2);
      let hl = ss(.3, .05, length(u2 - vec2f(-.3, .4))) + .45 * ss(.16, 0., length(u2 - vec2f(.38, -.4)));
      let glow = ss(.3, 1., -u2.y) * ss(.5, .9, r2) * .5;
      let cj = white * (rim * 1.1 + hl * 1.4 + glow) + lo * .25;
      let aj = disc * sat(.06 + rim * .95 + hl + glow * .6);
      ca = ca * (1. - aj) + cj * aj; at = at + aj * (1. - at);
    }
    c = ca / max(at, 1e-4); al = at;
    // far or tiny bubbles: bright silvery points (many of them read as white bubbling water)
    let pt = ss(4., 1.2, i.pr.w);
    let dotc = white * 1.2;
    let dota = (exp(-r * r * 14.5) * .9 + exp(-r * r * 1.5) * .25) * sat(.4 + i.pr.w);
    c = mix(c, dotc, pt); al = mix(al, dota, pt) * i.pr.y;
  } else if (typ == 0) {
    // droplet: a tiny clear lens. The middle shows the world behind upside down (sky at its bottom, sea at its top) and
    // lets most of the light through; the rim reflects the sky (Fresnel); one hard sun glint; a faint bright caustic below
    let disc = 1. - ss(max(.6, 1. - aa * 2.), 1., r);
    let rim = ss(.55, .95, r);
    let sea = vec3f(.03, .2, .26) * (.6 + .6 * L.y);
    let sk = splSky(normalize(vec3f(-V.x, abs(V.y) * .5 + .5, -V.z)));
    let inv = mix(sea, sk, ss(.4, -.5, i.uv.y));
    let sp = normalize(vec2f(dot(L, g.right.xyz), dot(L, g.up.xyz)) + vec2f(1e-4));
    let gl = ss(.28, .05, length(i.uv - sp * .45)) * (2. + 3. * pow(sat(dot(-V, L) * .5 + .5), 4.));
    let cau = ss(.35, .0, length(i.uv + sp * .5)) * .5;
    c = inv * (1. - rim) * .8 + sk * rim * 1.1 + SUNC * (gl + cau);
    al = disc * sat(.12 + rim * .7 + gl * .6 + cau * .3);
    // too small to see as a lens: just its glint, a faint sparkle
    let pt = ss(3., 1., i.pr.w);
    c = mix(c, SUNC * 1.2 + sk * .4, pt); al = mix(al, exp(-r * r * 4.) * .5, pt) * i.pr.y;
  } else if (typ == 4) {
    // a lump of the thrown water, not yet broken up: white with the air beaten into it, bubbly, its edge ragged, the light
    // through its thin edge
    let sd = i.pr.w;
    let nb = textureSampleLevel(tD, sR, i.uv * .35 + vec2f(sd * .013, sd * .007), 0.).a;
    let edge = .85 + .3 * (nb - .5);
    let m = ss(edge, edge - .55, r);
    let cp = i.uv * 2.2 + sd;
    let bub = textureSampleLevel(tD, sR, cp * .21, 0.).a;
    c = (splSky(vec3f(0., 1., 0.)) * .45 + SUNC * (.75 + .35 * pow(sat(dot(-V, L)), 2.))) * (.82 + .3 * bub);
    al = i.pr.y * m * (.65 + .35 * bub);
  } else {
    // mist: soft white spray
    let m = exp(-r * r * 3.) * (1. - ss(.8, 1., r));
    c = splSky(vec3f(0., 1., 0.)) * .5 + SUNC * (.7 + .4 * pow(sat(dot(-V, L)), 2.));
    al = i.pr.y * m;
  }
  // in the water: the game's water haze; in the air, seen from the air: clear
  if (!(air && g.cam.y > 0.)) {
    let v = i.wp - g.cam.xyz; let d = length(v);
    let T = exp(-SIG.g * d);
    c = c * T + fogIn(g.cam.xyz, v / max(d, 1e-4), d, z, L) * (1. - T);
    al *= mix(.35, 1., T);
  }
  return vec4f(min(max(c * al, vec3f(0.)), vec3f(20.)), al);
}
`;}
