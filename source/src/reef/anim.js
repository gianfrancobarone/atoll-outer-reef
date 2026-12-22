/* ==== BEGIN REEF FISH: BEHAVIOUR (JS) ==== */
// REEF: every reef fish species of REEF_SPECIES, in groups. Cheap boids on the CPU (a few hundred fish at most), drawn
// with one pipeline: one instanced draw per species (REEF.segs), instances sorted by species in REEF.inst.
//   REEF.addGroup({ species: 'convictTang', x, y, z, count, radius, size: [min, max] })  -> group (home: centre + radius)
//     count and size default to the species' (beh.group, beh.size)
//   REEF.removeGroup(g) · REEF.clear() · REEF.setMode(g, 'auto' | 'graze' | 'travel')
//   REEF.scare(x, y, z, r = 6)   every fish within r bolts away, then its group gathers again
//   REEF.env = { solid(x, y, z) -> true inside rock / sand, visible(x, y, z, r, far) -> bool, top: -0.35 }
//   REEF.addObstacles(data, first, count, vb)   instances (12 floats: x, y, z, scale, quaternion, ...) of a mesh whose
//     vertex buffer is vb (16 bytes per vertex, position first): each becomes a sphere fish avoid
//   REEF.update(dt, time, [camX, camY, camZ])   once per frame: fills REEF.inst (16 floats per fish), REEF.n, REEF.segs
//   REEF.inspect = null | [{ species, x, y, z, yaw, pitch, roll, L, seed, anim: 'cruise'|'hover'|'burst'|'turn'|'graze', speed }]
//     extra fish held in place doing one animation (checking a model, a line-up of species; studio only)
//   REEF.species(id) -> species index · REEF_SPECIES[k].beh holds each species' behaviour numbers
// Behaviour types (beh.type):
//   roamer  the game's old reef-fish swimming, kept: every fish swims its OWN loose loop around the group's home point
//           (its own radius, speed, height, sideways offset, bobbing), so a group is a loose stream, never a drilled
//           squad. Now and then a fish leaves its loop on its own to graze: hover head-down over a patch of rock, peck
//           every second or so, then swim back. Scared fish flash away and drift back to their loops.
//   (more types plug in here: picker pairs, hovering clouds over coral heads, territorial, ambusher, open-water school)
// Obstacles: rock and sand through env.solid, plus every coral / rock instance of the scene as a sphere
// (REEF.addObstacles, from the instance lists): fish look ahead and swim up / around them, and keep clear of them.
// Animation from speed, bursts and turning: see anim().
const REEF = (() => {
  const MAX = 400, inst = new Float32Array(MAX * 16), fish = [], groups = [], segs = [];
  const SPI = id => { const k = REEF_SPECIES.findIndex(s => s.id === id); return k < 0 ? 0 : k; };
  const { sin, cos, atan2, hypot, sqrt, min, max, abs, PI, random } = Math;
  const TAU = PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), R = (a, b) => a + random() * (b - a);
  const wrap = a => { while (a > PI) a -= TAU; while (a < -PI) a += TAU; return a; };
  const env = { solid: (x, y, z) => y < -12, rock: () => true, visible: () => true, top: -0.35 };
  let n = 0, time = 0, CAM = [0, 0, 0];
  const lodOf = d => (d < 8 ? 0 : d < 30 ? 1 : 2);
  // ---- obstacles: spheres in a 2 m grid ----
  const CELL = 2, grid = new Map(), OB = [];
  const key = (i, j) => i * 73856093 ^ j * 19349663;
  function addObstacles(data, first, count, vb) {
    const P = new Float32Array(vb), nv = P.length / 4;
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    for (let i = 0; i < nv; i++) { const x = P[i * 4], y = P[i * 4 + 1], z = P[i * 4 + 2]; x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y); z0 = min(z0, z); z1 = max(z1, z); }
    const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], hr = hypot(x1 - x0, y1 - y0, z1 - z0) / 2;
    for (let k = first; k < first + count; k++) {
      const o = k * 12, s = data[o + 3]; if (!(s > 0)) continue;
      let qx = data[o + 4], qy = data[o + 5], qz = data[o + 6], qw = data[o + 7];
      if (abs(hypot(qx, qy, qz, qw) - 1) > .05) { qx = qy = qz = 0; qw = 1; }
      const v = [c[0] * s, c[1] * s, c[2] * s], t = [2 * (qy * v[2] - qz * v[1]), 2 * (qz * v[0] - qx * v[2]), 2 * (qx * v[1] - qy * v[0])];
      const cx = data[o] + v[0] + qw * t[0] + (qy * t[2] - qz * t[1]), cy = data[o + 1] + v[1] + qw * t[1] + (qz * t[0] - qx * t[2]), cz = data[o + 2] + v[2] + qw * t[2] + (qx * t[1] - qy * t[0]);
      const r = hr * s * .8; if (r < .15 || cy - r > -.2) continue;
      const id = OB.length / 4; OB.push(cx, cy, cz, r);
      for (let i = Math.floor((cx - r) / CELL); i <= Math.floor((cx + r) / CELL); i++) for (let j = Math.floor((cz - r) / CELL); j <= Math.floor((cz + r) / CELL); j++) {
        const kk = key(i, j); let L = grid.get(kk); if (!L) grid.set(kk, (L = [])); L.push(id);
      }
    }
  }
  const inObs = (x, y, z, pad = 0) => {
    const L = grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!L) return false;
    for (const id of L) { const o = id * 4, r = OB[o + 3] + pad, dx = x - OB[o], dy = y - OB[o + 1], dz = z - OB[o + 2]; if (dx * dx + dy * dy + dz * dz < r * r) return true; }
    return false;
  };
  const solid = (x, y, z, pad = 0) => env.solid(x, y, z) || inObs(x, y, z, pad);
  // surface below a point (rock, sand or the top of a coral), or null
  const floorAt = (x, y, z, depth = 5) => {
    if (solid(x, y, z)) { for (let k = 1; k < 30; k++) if (!solid(x, y + k * .1, z)) return y + k * .1; return y + 3; }
    for (let s = .3; s <= depth; s += .3) if (solid(x, y - s, z)) {
      let lo = y - s, hi = y - s + .3;
      for (let k = 0; k < 5; k++) { const m = (lo + hi) / 2; if (solid(x, m, z)) lo = m; else hi = m; }
      return hi;
    }
    return null;
  };
  function addGroup(o = {}) {
    const si = typeof o.species === 'number' ? o.species : SPI(o.species || REEF_SPECIES[0].id), B = REEF_SPECIES[si].beh;
    const g = { si, B, x: o.x || 0, y: o.y || -3, z: o.z || 0, r: o.radius || B.radius || 4, mode: 'auto', dir: random() < .5 ? 1 : -1, members: [], cx: 0, cy: 0, cz: 0 };
    // (?fish=0.5 in the address: half as many in each group, to test what they cost: world.js, FISH_F)
    const fq = (self.location?.search || '').match(/[?&]fish=([0-9.]+)/), ff = fq ? Math.min(1, Math.max(0, +fq[1])) : 1;
    const cnt = clamp(Math.round((o.count || Math.round(R(B.group[0], B.group[1]))) * ff), 1, MAX - fish.length - 1), sz0 = o.size || B.size, avg = (sz0[0] + sz0[1]) / 2, sz = [avg * .8, avg * 1.2];   // +-20% around the average
    const gw = R(.8, 1.2), gs = R(.88, 1.12);                 // the group's own pace and size
    // (each fish's size: normal round the group's, spread 11% x the species' vary x ?vary=, times the species' size)
    const IV = REEF_SPECIES[si].indiv, sdv = .11 * IV.vary * REEF_VARQ;
    const VAR = REEF_SPECIES.map((S, k) => [S, k]).filter(([S]) => S.variantOf === REEF_SPECIES[si].id);   // e.g. anthias males
    for (let i = 0; i < cnt; i++) {
      // its own loop: centre offset, radius, pace, height, sideways offset, bobbing (as the old reef fish)
      const lr = g.r * R(.55, 1.15), sp = B.cruise * gw * R(.75, 1.2);
      let fsi = si; { let used = 0; for (const [S, k] of VAR) { used += Math.max(1, Math.round(cnt * S.share)); if (i < used) { fsi = k; break; } } }   // the first fish are the variants (e.g. 1 anthias male per ~7 females)
      const f = { g, si: fsi, L: avg * IV.size * Math.max(.1, 1 + sdv * rfGaussJS(random(), random())) * gs, mark: random() < REEF.markRate, seed: random(), lc: [R(-.8, .8), R(-.8, .8)], lr, lw: g.dir * sp / lr, th: random() * TAU,
        ly: R(-.5, .7), bob: R(.15, .4), bph: random() * TAU, side: R(-.9, .9), sideW: R(.2, .5),
        p: [0, 0, 0], v: [0, 0, 0], yaw: 0, pitch: 0, roll: 0, ph: random() * TAU, pph: random() * TAU, amp: .1, bend: 0, pamp: .5, pfold: 0, erect: 1, peck: 0,
        mode: 'loop', spot: null, until: 0, nextPeck: R(2, 20), peckT: 0, flee: 0, fv: [0, 0, 0], fl: null, flT: 0, tfl: null, block: 0, yr: 0, sp: 0, at: false };
      const tp = loopPoint(f, 0); f.p = [tp[0], tp[1], tp[2]]; f.yaw = atan2(cos(f.th) * f.lw, -sin(f.th) * f.lw);
      fish.push(f); g.members.push(f);
    }
    buildHeightMap(g);
    groups.push(g); return g;
  }
  // A group's height map (once, when it is placed): the top of the rock, sand and corals over its home area, widened by
  // ~1 m and smoothed so it never rises faster than ~8 degrees. Fish keep their loops above it: they follow the shape of
  // the reef slowly instead of jumping over every coral head.
  function buildHeightMap(g) {
    const cell = .5, rr = g.r * 1.15 + 2.4, n = Math.ceil(rr * 2 / cell) + 1, x0 = g.x - rr, z0 = g.z - rr;
    let H = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const fy = floorAt(x0 + i * cell, g.y + 3, z0 + j * cell, 10); H[j * n + i] = fy == null ? -1e4 : fy; }
    const M = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      let m = -1e4; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const u = i + a, v = j + b; if (u >= 0 && v >= 0 && u < n && v < n) m = max(m, H[v * n + u]); }
      M[j * n + i] = m;
    }
    const st = .075;                                                    // 7.5 cm per 50 cm: ~8.5 degrees
    for (let pass = 0; pass < 2; pass++) {
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; if (i) M[k] = max(M[k], M[k - 1] - st); if (j) M[k] = max(M[k], M[k - n] - st); }
      for (let j = n - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--) { const k = j * n + i; if (i < n - 1) M[k] = max(M[k], M[k + 1] - st); if (j < n - 1) M[k] = max(M[k], M[k + n] - st); }
    }
    g.hm = { M, n, x0, z0, cell };
  }
  const hmAt = (g, x, z) => {
    const H = g.hm; if (!H) return -1e4;
    const u = clamp((x - H.x0) / H.cell, 0, H.n - 1.001), v = clamp((z - H.z0) / H.cell, 0, H.n - 1.001), i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, M = H.M, n = H.n;
    return (M[j * n + i] * (1 - fu) + M[j * n + i + 1] * fu) * (1 - fv) + (M[(j + 1) * n + i] * (1 - fu) + M[(j + 1) * n + i + 1] * fu) * fv;
  };
  function loopPoint(f, t) {
    const g = f.g, th = f.th, c = cos(th), s = sin(th);
    // sideways offset across the loop, slowly changing
    const off = f.side + ((REEF.motionOff & 16) ? 0 : .35 * clamp(f.g.B.cruise / .5, .15, 1) * sin(t * f.sideW + f.seed * 40));
    const r = f.lr + off;
    // one slow irregular rise and fall per lap, never steeper than ~8 degrees for the distance swum
    const A = (REEF.motionOff & 1) ? 0 : Math.min(f.bob, .136 * f.lr);
    return [g.x + f.lc[0] + r * c, g.y + f.ly + A * (.7 * sin(th + f.bph) + .3 * sin(.61 * th + 2.3 * f.bph)), g.z + f.lc[1] + r * .6 * s];
  }
  function removeGroup(g) {
    const i = groups.indexOf(g); if (i < 0) return;
    groups.splice(i, 1); for (let k = fish.length - 1; k >= 0; k--) if (fish[k].g === g) fish.splice(k, 1);
  }
  function scare(x, y, z, r = 6) {
    for (const f of fish) {
      const dx = f.p[0] - x, dy = f.p[1] - y, dz = f.p[2] - z, d = hypot(dx, dy, dz);
      if (d > r) continue;
      const k = 1 / max(d, .1), sp = f.g.B.flee * R(.65, 1) * (1.2 - .5 * d / r);
      f.fv = [dx * k * sp, clamp(dy * k, -.3, .4) * sp * .5, dz * k * sp]; f.flee = R(.7, 1.3); f.mode = 'loop'; f.spot = null; f.nextPeck = time + R(4, 12);
    }
  }
  function setMode(g, m) { g.mode = m; for (const f of g.members) f.nextPeck = time + (m === 'graze' ? R(0, 3) : R(3, 20)); }

  function step(f, dt) {
    const g = f.g, B = g.B, P = f.p, V = f.v;
    let ax = 0, ay = 0, az = 0;
    // weak personal space with the nearest few of its own group (no alignment, no pull to the middle)
    let cntN = 0;
    for (const o of g.members) {
      if (o === f) continue;
      const dx = P[0] - o.p[0], dy = P[1] - o.p[1], dz = P[2] - o.p[2], d2 = dx * dx + dy * dy + dz * dz;
      const sep = (f.L + o.L) * B.spacing;
      if (d2 < sep * sep && d2 > 1e-6) { const d = sqrt(d2), k = (sep - d) / sep / d * 1.6; ax += dx * k; ay += dy * k * .5; az += dz * k; if (++cntN > 6) break; }
    }
    // where it wants to be
    let tx, ty, tz, want;
    const grazeOn = g.mode !== 'travel';
    if (f.mode === 'loop' && grazeOn && B.peck !== false && time > f.nextPeck && f.flee <= 0) {
      // leave the loop to graze: a patch of rock below and a little ahead
      const a = f.yaw + R(-.8, .8), d = R(.2, 1.2), x = P[0] + cos(a) * d, z = P[2] + sin(a) * d;
      const fy = floorAt(x, P[1], z, 3.5);
      if (fy != null && !inObs(x, fy + .25, z)) { f.mode = 'peck'; f.spot = [x, fy, z]; f.until = time + R(3, 9) * (g.mode === 'graze' ? 2 : 1); f.peckT = time + R(.3, 1); }
      else f.nextPeck = time + R(1, 3);
    }
    if (f.mode === 'peck' && (time > f.until || f.flee > 0)) { f.mode = 'loop'; f.spot = null; f.nextPeck = time + (g.mode === 'graze' ? R(1, 5) : R(8, 30)); }
    let td = 9;
    if (f.mode === 'peck') {
      // the body sits behind and above the spot so the mouth (half a length ahead, head down) reaches it
      tx = f.spot[0] - cos(f.yaw) * f.L * .4; ty = f.spot[1] + f.L * .3; tz = f.spot[2] - sin(f.yaw) * f.L * .4;
      td = hypot(tx - P[0], ty - P[1], tz - P[2]); want = clamp(td * .8, 0, B.graze * .85);
    } else {
      f.th += f.lw * dt;
      const L0 = loopPoint(f, time); f.th += f.lw * .6; const L1 = loopPoint(f, time); f.th -= f.lw * .6;   // a point a little ahead on the loop
      tx = L1[0]; ty = L1[1]; tz = L1[2];
      // keep clear above the rock / corals, following the group's smoothed height map (slow, no jumps)
      ty = max(ty, hmAt(g, tx, tz) + .45 + f.L);
      ty = min(ty, env.top - .15);
      td = hypot(L0[0] - P[0], L0[1] - P[1], L0[2] - P[2]);
      want = abs(f.lw) * f.lr * (td > 1.5 ? 1.5 : 1);
    }
    const dd = hypot(tx - P[0], ty - P[1], tz - P[2]) || 1;
    ax += ((tx - P[0]) / dd * want - V[0]) * 1.4; ay += ((ty - P[1]) / dd * want - V[1]) * 1.4; az += ((tz - P[2]) / dd * want - V[2]) * 1.4;
    // obstacles: probe ahead (straight and a little down); blocked -> up and to the freer side
    if (time > f.flT) {
      f.flT = time + .2 + .1 * f.seed;
      if (time > (f.fl2 || 0)) { f.fl2 = time + .4 + .2 * f.seed; f.fl = floorAt(P[0], P[1] + .3, P[2], 3); }
      const sp = hypot(V[0], V[2]) || 1, hx = V[0] / sp, hz = V[2] / sp, la = .35 + min(sp, 1.5) * .7;
      f.block = 0;
      if (solid(P[0] + hx * la, P[1], P[2] + hz * la, .12) || solid(P[0] + hx * la * .5, P[1] - .15, P[2] + hz * la * .5, .08)) {
        const l = solid(P[0] - hz * .6 + hx * .4, P[1], P[2] + hx * .6 + hz * .4, .1), r = solid(P[0] + hz * .6 + hx * .4, P[1], P[2] - hx * .6 + hz * .4, .1);
        f.block = l && !r ? -1 : r && !l ? 1 : (f.seed < .5 ? 1 : -1); f.blockUp = l && r;
      }
    }
    if (f.block) {
      const sp = hypot(V[0], V[2]) || 1, hx = V[0] / sp, hz = V[2] / sp;
      ax += (-hz * f.block) * 2.2 - hx * 1.2; az += (hx * f.block) * 2.2 - hz * 1.2; ay += f.blockUp ? 2.5 : 1.2;
    }
    if (inObs(P[0], P[1], P[2], f.L * .3)) {        // inside the clearance of a coral: straight out
      const L = grid.get(key(Math.floor(P[0] / CELL), Math.floor(P[2] / CELL))) || [];
      for (const id of L) { const o = id * 4, dx = P[0] - OB[o], dy = P[1] - OB[o + 1], dz = P[2] - OB[o + 2], d = hypot(dx, dy, dz) || 1; if (d < OB[o + 3] + f.L * .3) { ax += dx / d * 4; ay += dy / d * 4; az += dz / d * 4; } }
    }
    // keeping off the rock and below the surface: damped springs (they settle, they do not bounce)
    const clear = f.fl == null ? 9 : P[1] - f.fl, cmin = f.mode === 'peck' ? f.L * .22 : f.L * .5;
    if (clear < cmin) ay += (cmin - clear) * 18 - V[1] * 8.5;
    if (P[1] > env.top) ay -= (P[1] - env.top) * 8 + V[1] * 5.7;
    if (f.flee > 0) {
      f.flee -= dt;
      const k = clamp(f.flee, 0, 1);
      ax += (f.fv[0] - V[0]) * 6 * k; ay += (f.fv[1] - V[1]) * 6 * k; az += (f.fv[2] - V[2]) * 6 * k;
    }
    V[0] += ax * dt; V[1] += ay * dt; V[2] += az * dt;
    const vmax = f.flee > 0 ? B.flee * 1.08 : f.mode === 'peck' ? B.graze : B.cruise * 2.2, vh = hypot(V[0], V[1], V[2]);
    if (vh > vmax) { V[0] *= vmax / vh; V[1] *= vmax / vh; V[2] *= vmax / vh; }
    V[1] = clamp(V[1], -.6, .6);
    // fish swim nearly level: unless escaping, dodging an obstacle or lifting off the rock, the climb is kept within
    // ~9 degrees of the distance swum (a little more when hovering slowly); at a grazing spot the body holds its height
    if (f.flee <= 0 && !f.block && clear >= cmin * .8) {
      const vhz = hypot(V[0], V[2]), lim = .16 * vhz + (f.mode === 'peck' ? .12 : .04);
      V[1] = clamp(V[1], -lim, lim);
    }
    if (f.mode === 'peck' && td < .35) V[1] *= Math.exp(-4 * dt);
    // the body turns no faster than it can; it swims where it points
    const sp = hypot(V[0], V[2]);
    let yawT = f.yaw;
    const atSpot = f.mode === 'peck' && td < .35;
    if (atSpot) yawT = f.yaw + wrap(atan2(f.spot[2] - P[2], f.spot[0] - P[0]) - f.yaw) * .3;
    else if (sp > .03) yawT = atan2(V[2], V[0]);
    const turnMax = (f.flee > 0 ? 14 : 3.2) * dt;
    const dy = clamp(wrap(yawT - f.yaw), -turnMax, turnMax);
    f.yaw = wrap(f.yaw + dy); f.yr += (dy / max(dt, 1e-4) - f.yr) * min(1, dt * 8);
    if (sp > .05 && !atSpot) { const c = cos(f.yaw), s2 = sin(f.yaw), al = V[0] * c + V[2] * s2; V[0] += (c * al - V[0]) * min(1, dt * 3); V[2] += (s2 * al - V[2]) * min(1, dt * 3); }
    P[0] += V[0] * dt; P[1] += V[1] * dt; P[2] += V[2] * dt;
    // hard rule: never inside a coral / rock sphere (slide along its surface) or inside the rock and sand (lift out)
    {
      const L = grid.get(key(Math.floor(P[0] / CELL), Math.floor(P[2] / CELL)));
      if (L) for (const id of L) {
        const o = id * 4, rr = OB[o + 3] + f.L * .35, dx = P[0] - OB[o], dy = P[1] - OB[o + 1], dz = P[2] - OB[o + 2], d = hypot(dx, dy, dz);
        if (d < rr) {
          const k = d > 1e-4 ? 1 / d : 0, nx = d > 1e-4 ? dx * k : 0, ny = d > 1e-4 ? dy * k : 1, nz = d > 1e-4 ? dz * k : 0;
          P[0] = OB[o] + nx * rr; P[1] = OB[o + 1] + ny * rr; P[2] = OB[o + 2] + nz * rr;
          const vn = V[0] * nx + V[1] * ny + V[2] * nz; if (vn < 0) { V[0] -= vn * nx; V[1] -= vn * ny; V[2] -= vn * nz; }
        }
      }
      if (env.solid(P[0], P[1] - f.L * .25, P[2])) { for (let k = 1; k < 12 && env.solid(P[0], P[1] - f.L * .25, P[2]); k++) P[1] += .05; V[1] = max(V[1], 0); }
    }
    let pitchT = (REEF.motionOff & 8) ? 0 : clamp(atan2(V[1], max(sp, .15)) * .5, -.35, .35);   // the body follows half the climb: nearly level
    f.peck = max(0, f.peck - dt * 5);
    f.at = atSpot;
    if (atSpot) {
      pitchT = -.55 - .25 * f.seed;
      // a peck is a quick nod of the head (the body holds its place)
      if (time > f.peckT) { f.peckT = time + R(.5, 1.4); f.peck = 1; }
      pitchT -= .15 * sin(PI * (1 - f.peck));
    }
    f.pitch += (pitchT - f.pitch) * min(1, dt * (f.at ? 10 : 3));
    // a little rolling, as the old fish (each its own rhythm), plus banking in turns
    const ks = clamp(f.sp / .5, .15, 1);                         // slow hoverers roll only a few degrees, and slowly
    const rl = (REEF.motionOff & 4) ? 0 : .18 * (.25 + .75 * ks) * sin(time * (.9 + f.seed) * (.5 + .5 * ks) + f.seed * 40) * sin(time * .37 + f.seed * 17);
    f.roll += (clamp(-f.yr * .08, -.45, .45) + rl - f.roll) * min(1, dt * 3);
    f.sp = hypot(V[0], V[1], V[2]);
    anim(f, dt, f.sp, f.flee > 0, f.yr);
  }
  // speed, burst and turning -> fin and body motion
  function anim(f, dt, sp, burst, yr) {
    const bt = REEF_SPECIES[f.si] && REEF_SPECIES[f.si].swim.style === 1;   // body-and-tail swimmers: the body always works
    const bodyOn = burst ? 1 : bt ? .4 + clamp((sp - .5) / .8, 0, .6) : clamp((sp - .45) / .5, 0, 1) + clamp(abs(yr) / 6, 0, .6);
    const ampT = clamp(.06 + .94 * bodyOn, 0, 1);
    f.amp += (ampT - f.amp) * min(1, dt * (burst ? 10 : 3));
    const fb = clamp(2 + sp / max(f.L, .1) * .9, 2, 9);                 // tail beats per second
    f.ph += TAU * fb * dt * (.35 + .65 * f.amp);
    const pT = burst ? 0 : bt ? .25 : clamp(.35 + sp * 1.4, .3, 1);      // pectoral rowing (little for body-and-tail swimmers)
    f.pamp += (pT - f.pamp) * min(1, dt * 4);
    f.pfold += ((burst ? 1 : 0) - f.pfold) * min(1, dt * (burst ? 12 : 2));
    f.pph += TAU * (1.4 + sp * 4.5) * dt;
    f.erect += ((burst ? .25 : 1) - f.erect) * min(1, dt * 4);
    f.bend += (clamp(-yr * .22, -1.6, 1.6) - f.bend) * min(1, dt * 10);
  }
  function pack(k, f) {
    inst.set([f.p[0], f.p[1], f.p[2], f.mark ? -f.L : f.L, f.yaw, f.pitch, f.roll, f.si + f.seed * .999, f.ph, f.amp, f.bend, f.pph, f.pamp, f.pfold, f.erect, f.peck], k * 16);
  }
  const IF0 = { s: null, si: 0, v: [0, 0, 0], yaw: 0, pitch: 0, roll: 0, L: .2, seed: .37, ph: 0, pph: 0, amp: 0, bend: 0, pamp: .5, pfold: 0, erect: 1, peck: 0 }, IFS = new WeakMap();
  // Predators passing: the game hands its big animals every frame (setPreds([x, y, z, w, ...]); w = fear radius, w < 0 =
  // a mild one: mantas, whales). The 8 nearest to the camera go to the GPU (REEF.preds, vertex buffer 2, stride 0) for
  // the game's schools; REEF groups bolt (scare) when a strong one comes within its radius, at most once a second each.
  // REEF.testPred (studio): a fake blacktip crossing a school: { x, y, z, dx, dz, t0, len, r }.
  const preds = new Float32Array(32), predLast = new Map(), hideLvl = new Map(); let predStrong = [], sortDt = 0, sortT = 0, predT = 0;
  // Fleeing (the game's schools on Ultra, REEF.oldSort). The danger is a box round each shark or marlin, turned with it
  // (its heading and climb): its body (length, fin span, height) 30% bigger on each axis, longer ahead of its head by
  // the way it covers in 1 s and a little wider with speed (dBox). A fish it takes in is alerted for ALERT s (again from
  // each time it is taken in): its box is then 50% bigger for it. The fish swims, it never turns on the spot: its
  // flight is a velocity along the way it heads, and that heading turns at most TURN rad/s (U-turns, arcs), starting
  // from the way it was swimming. Fleeing: after a moment (0.1-0.4 s) a burst (its speed building up over ~0.3 s and
  // dying away: 18 body lengths in all, 1.2-6 m), heading away from the predator, mostly sideways to its course and a
  // little down (the school parts round it); while the (alerted) box still holds it, it keeps swimming away (SUST body
  // lengths a second at least, up to MAXOFF m from its place). Then it stays off until its alert is over and no box 1.5
  // times its own holds it (unless that one is past it and going away); waits 1-3 s; and swims back to its place
  // (RET body lengths a second at most, slowing as it gets there; turning at most TURN_R rad/s), pausing whenever one
  // comes that near again, and fleeing again (from where it is) when one takes it in. The startle wave: a fish next to
  // one that has just bolted (within 1.2 m + 6 body lengths) bolts too, 0.1-0.25 s later, mostly its way, while it is
  // inside a predator's box twice as big. Its offset, the way it faces (its swimming and its flight together) and how
  // hard it beats its tail go to vsReefOld in fl4 (REEF.oldPitch [4-7]). Hiders (coral-head clouds) mostly dive
  // instead: their flight x (1 - hide). Studio switch 128 = off. You (scuba): a diver's box; kicking hard you scare
  // them as a shark does, swimming calmly they only move out of your way (MILD: a small slow move, a short alert).
  const FL = new Map(), FT = .5, TURN = 3, TURN_R = 1.5, ALERT = 10, SUST = 5, RET = 2.5, MAXOFF = 14, MILD = .3; let flPrev = [], flNow = [], flGrid = new Map();
  const flCell = (x, z) => Math.round(x / 2) * 4099 + Math.round(z / 2);
  const flVel = (t) => t <= 0 ? 0 : t / (FT * FT) * Math.exp(-t / FT);     // (the burst's speed, x its distance: 0 to a peak at FT s)
  // a predator's danger box, k times as big: how far outside it the point is (0: inside), and the point in its frame
  function dBox(p, x, y, z, k) {
    const v = hypot(p[4], p[5], p[6]), B = p[7];
    let fx, fy, fz; if (v > .1) { fx = p[4] / v; fy = p[5] / v; fz = p[6] / v; } else if (B[4]) { [fx, fy, fz] = B[4]; } else { fx = 1; fy = 0; fz = 0; }   // (still: the way it faces, when given)
    const hl = hypot(fx, fz) || 1, sx = -fz / hl, sz = fx / hl;   // (its side: level; its up: the height off its line)
    const dx = x - p[0], dy = y - p[1], dz = z - p[2], a = dx * fx + dy * fy + dz * fz, sd = dx * sx + dz * sz, up = dy - a * fy;
    const hL = B[0] * .5 * 1.3 * k, hS = (B[1] * .5 * 1.3 + .15 * v) * k, hH = B[2] * .5 * 1.3 * k, ahead = hL + v * 1. * k;
    const oa = a > ahead ? a - ahead : a < -hL ? -hL - a : 0, os = Math.max(0, Math.abs(sd) - hS), ou = Math.max(0, Math.abs(up) - hH);
    return [hypot(oa, os, ou), a];
  }
  // (bold: the species' boldness, 0 (the default) to 1: how much less it reacts. To you x (1 - bold); to a predator
  // fully up to 0.5, then less, down to 0.2 at 1. A reaction under 5% is none; under 90% has no sharp turn and starts no
  // startle wave)
  const boldK = (p, bold) => p[7][6] ? (1 - bold) * (p[7][3] ? MILD : 1) : 1 - clamp((bold - .5) * 1.6, 0, .8);
  function flight(i, key, x, y, z, hx, hz, hsp, L, hide, bold = 0) {
    const q = i * 4; fleTmp[q] = fleTmp[q + 1] = fleTmp[q + 2] = fleTmp[q + 3] = 0;
    if ((REEF.motionOff & 128) || hide >= .97) { FL.delete(key); return; }
    let st = FL.get(key);
    // (the danger where it is now: where it has fled to; its box 50% bigger while it is alerted)
    const ex = x + (st ? st.ox : 0), ey = y + (st ? st.oy : 0), ez = z + (st ? st.oz : 0), kA = st && time < st.alert ? 1.5 : 1;
    let best = null, warn = false, wave = null;
    for (const p of predStrong) {
      if (hypot(ex - p[0], ez - p[2]) > p[7][0] * 3.5 + hypot(p[4], p[6]) * 3 + 8) continue;   // (far off: none of its boxes)
      // (a mild one (you, swimming calmly): only its own box, and no startle wave; a strong one first)
      const mild = !!p[7][3], bk = boldK(p, bold); if (bk < .05) continue;
      const d1 = dBox(p, ex, ey, ez, mild ? 1 : kA); if (d1[0] <= 0) { if (!best || boldK(best, bold) < bk) best = p; if (!mild) warn = true; continue; }
      if (mild) continue;
      const dW = dBox(p, ex, ey, ez, 1.5 * kA); if (dW[0] <= 0 && !(dW[1] < 0 && hypot(p[4], p[6]) > .2)) warn = true;   // (behind it and it is going away: safe)
      if (!wave && dBox(p, ex, ey, ez, 2)[0] <= 0) wave = p;
    }
    const away = (p) => {
      // away from it, mostly sideways to its course: the fountain
      let dx = ex - p[0], dz = ez - p[2]; const dl = hypot(dx, dz) || 1; dx /= dl; dz /= dl;
      const vl = hypot(p[4], p[6]);
      if (vl < .1) return [dx, dz];
      const vx = p[4] / vl, vz = p[6] / vl, dv = dx * vx + dz * vz; let nx = dx - dv * vx, nz = dz - dv * vz; const nl = hypot(nx, nz);
      if (nl < .05) { const sg = fh(key + .3) < .5 ? 1 : -1; nx = -vz * sg; nz = vx * sg; } else { nx /= nl; nz /= nl; }
      const ux = nx * .75 + dx * .45, uz = nz * .75 + dz * .45, ul = hypot(ux, uz) || 1; return [ux / ul, uz / ul];
    };
    const D = clamp(18 * L, 1.2, 6) * (1 - hide) * (.8 + .4 * fh(key + .9)); if (D < .2) { FL.delete(key); return; }
    // (taken in, or again: alerted ALERT s, a new burst after its moment. mk: how scared, 1 a shark, MILD you swimming
    // calmly: a small, slow move out of your way, a short alert, no startle wave; the most scared it has been holds while
    // its alert lasts)
    const flee = (u, delay, mk) => {
      if (!st) { st = { ox: 0, oy: 0, oz: 0, fd: Math.atan2(hz, hx), tl: time, tw: 0, wait: 1 + 2 * fh(key + .6), mk: 0 }; FL.set(key, st); }
      st.mk = time < (st.alert || 0) ? Math.max(st.mk, mk) : mk;
      if (st.ph !== 0) { st.ph = 0; st.t0 = time + delay; }   // (from the way it heads now)
      else if (time > st.t0 + 1.5) st.t0 = time;   // (a new burst, at once)
      st.alert = Math.max(st.alert || 0, time + ALERT * (mk < .9 ? .3 : 1)); st.ux = u[0]; st.uz = u[1];
    };
    if (best) { const mk = boldK(best, bold); flee(away(best), st ? .05 : (mk < 1 ? .2 + .4 * fh(key + .1) : .1 + .3 * fh(key + .1)), mk); }
    else if (!st && wave && flGrid.size && boldK(wave, bold) >= .9) {
      // the startle wave: a neighbour that has bolted (at least 0.1 s ago)
      const rr = 1.2 + 6 * L, c0 = Math.round(x / 2), c1 = Math.round(z / 2); let nb = null, nd = rr;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const Lc = flGrid.get((c0 + a) * 4099 + c1 + b); if (!Lc) continue;
        for (const f of Lc) { const d = hypot(f[0] - x, f[1] - y, f[2] - z); if (d < nd && time > f[3] + .1) { nd = d; nb = f; } }
      }
      if (nb) { const w = away(wave), ux = nb[4] * .6 + w[0] * .4, uz = nb[5] * .6 + w[1] * .4, ul = hypot(ux, uz) || 1; flee([ux / ul, uz / ul], .05 + .1 * fh(key + .2), boldK(wave, bold)); st.alert = time + ALERT * .5; }
    }
    if (!st) return;
    // Its swimming, while it flees and comes back: its own heading (st.fd) and speed (st.v), as a swimmer: the heading
    // turns at most TURN rad/s fleeing (TURN_R otherwise), the speed gains at most 10 m/s a second and loses at most 3;
    // what it adds to its school's motion (its loop or path, hx hz x hsp) moves its offset. It starts as its school
    // swims (nothing added), and it is let go when it is back in its place swimming as its school does: so it never
    // jumps or turns on the spot. Phases: 0 fleeing or staying off, 1 waiting, 2 swimming back; stepped on from when
    // it was last seen (0.05 s steps), so a fish off screen goes on too.
    let dtAll = Math.min(time - st.tl, 20); st.tl = time;
    const hL = Math.atan2(hz, hx), bodyL = Math.max(L, .05);
    if (st.v === undefined) st.v = hsp;
    while (dtAll > 1e-4) {
      const dt = Math.min(dtAll, .05); dtAll -= dt;
      let wx = hx * hsp, wz = hz * hsp, vy = 0;                     // (the velocity it wants: by default its school's)
      if (st.ph === 0) {
        const tb = time - dtAll - st.t0;
        if (tb >= 0) {
          let sp = D * st.mk * flVel(tb);
          if (best && hypot(st.ox, st.oz) < MAXOFF) sp = Math.max(sp, SUST * st.mk * bodyL * Math.min(1, tb / .3));   // (still in its box: keeps going)
          if (sp > .02) { const S = hsp + sp; wx = st.ux * S; wz = st.uz * S; vy = -.18 * sp; }
          if (!warn && time > st.alert && tb > 1.5) { st.ph = 1; st.tw = 0; }
        }
      } else if (st.ph === 1) {
        if (!warn) st.tw += dt;
        if (st.tw >= st.wait) { st.ph = 2; st.tr = 0; }
      } else if (!warn) {
        // swimming back: its school's motion and its way back to its place together (speeding up over its first
        // second, slowing as it gets there); in the last metre or so (5 body lengths) its place also draws it in
        // straight (a little sliding, not seen), so it slots back in lined up with its school
        const ol = hypot(st.ox, st.oz);
        st.tr += dt;
        const vr = Math.min(RET * bodyL, .45 * ol + .04) * Math.min(1, .2 + st.tr);
        if (ol > 1e-3) { wx += -st.ox / ol * vr; wz += -st.oz / ol * vr; }
        vy = -st.oy * .5;
        const R1 = Math.max(1, 5 * bodyL); if (ol < R1) { const k = Math.exp(-dt / 1.5 * (1 - ol / R1)); st.ox *= k; st.oz *= k; }
      }
      // turn toward that, and speed up or slow down to it, as a swimmer
      const want = Math.atan2(wz, wx), Sw = hypot(wx, wz);
      let da = want - st.fd; da -= Math.round(da / (2 * Math.PI)) * 2 * Math.PI;
      const tr = (st.ph === 0 && st.mk >= .9 ? TURN : TURN_R) * dt; st.fd += clamp(da, -tr, tr); st.fd -= Math.round(st.fd / (2 * Math.PI)) * 2 * Math.PI;
      st.v += clamp(Sw - st.v, -3 * dt, 10 * dt);
      st.ox += (Math.cos(st.fd) * st.v - hx * hsp) * dt; st.oz += (Math.sin(st.fd) * st.v - hz * hsp) * dt; st.oy = clamp(st.oy + vy * dt, -2, 2);
    }
    if (st.ph === 2) {
      let da = hL - st.fd; da -= Math.round(da / (2 * Math.PI)) * 2 * Math.PI;
      if (hypot(st.ox, st.oz) < .05 && Math.abs(st.oy) < .05 && Math.abs(da) < .04 && Math.abs(st.v - hsp) < .04) { FL.delete(key); return; }
    }
    fleTmp[q] = st.ox; fleTmp[q + 1] = st.oy; fleTmp[q + 2] = st.oz;
    // the way it faces: its own heading, sent as its turn from the way its school swims, kept continuous (never
    // flipping from +180 to -180 degrees: within +-3.9 rad); and how hard it beats its tail: its speed over its
    // school's. turn + 8 x (100 + 101 x round(100 x tail)): (100: its heading decides it all)
    let rel = st.fd - hL, r0 = st.rl || 0; rel = r0 + (rel - r0 - Math.round((rel - r0) / (2 * Math.PI)) * 2 * Math.PI);
    if (Math.abs(rel) > 3.9) rel -= Math.sign(rel) * 2 * Math.PI;
    st.rl = rel;
    const tail = clamp((st.v - hsp) / (1.2 * hsp + .1), 0, 1) + clamp(Math.abs(rel) * .3, 0, .4);
    fleTmp[q + 3] = rel + 8 * (100 + 101 * Math.round(clamp(tail, 0, 1) * 100));
    if (st.ph === 0 && st.mk >= .9 && time - st.t0 < 1.2 && time >= st.t0) flNow.push([x + st.ox, y + st.oy, z + st.oz, st.t0, st.ux, st.uz]);
  }
  function setPreds(L, X) {
    // (X: each strong one's body, in order: [length, fin span, height]; the test blacktip 3.8 m)
    const C = CAM || [0, 0, 0], P = []; let xi = 0;
    for (let i = 0; i + 3 < L.length; i += 4) { const sx = L[i + 3] > 0 ? (X && X[xi++]) || [3.8, 1.9, 1.15] : null; if (L[i + 3] !== 0 && isFinite(L[i])) P.push([L[i], L[i + 1], L[i + 2], L[i + 3], 0, 0, 0, sx]); }
    const T = REEF.testPred;
    if (T && T.t0 === undefined) T.t0 = time;
    if (T) { const u = (time - T.t0) / T.len; if (u >= 0 && u <= 1) P.push([T.x + T.dx * (u - .5), T.y, T.z + T.dz * (u - .5), T.r, 0, 0, 0, [3.8, 1.9, 1.15]]); else if (u > 1) REEF.testPred = null; }
    P.sort((p, q) => hypot(p[0] - C[0], p[2] - C[2]) - hypot(q[0] - C[0], q[2] - C[2]));
    // (each strong one's velocity, p[4] p[5]: from the nearest of them last frame, for the fleeing fish (flight))
    const st0 = predStrong, dtP = Math.max(1e-3, time - predT); predT = time;
    // (p[4-6]: its velocity, from the nearest of them last frame, smoothed; p[7]: its body)
    predStrong = (REEF.motionOff & 128) ? [] : P.filter(p => p[3] > 0);
    for (const p of predStrong) {
      let b = null, bd = 3; for (const q of st0) { const d = hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (d < bd) { bd = d; b = q; } }
      for (let k = 0; k < 3; k++) { const v = b ? (p[k] - b[k]) / dtP : 0; p[4 + k] = b ? b[4 + k] + (v - b[4 + k]) * .2 : 0; }
      if (p[7] && p[7][5]) for (let k = 0; k < 3; k++) p[4 + k] = p[7][5][k];   // (its own velocity, when given: you)
    }
    preds.fill(0);
    for (let k = 0; k < Math.min(8, P.length); k++) preds.set(P[k].slice(0, 4), k * 4); // (the GPU: place and fear radius only)
    REEF.predN = Math.min(8, P.length);
    if (REEF.motionOff & 128) { preds.fill(0); return; }
    for (const p of P) {
      if (p[3] <= 0) continue;
      const key = Math.round(p[0] / 3) + ',' + Math.round(p[2] / 3);
      for (const g of groups) {
        if (g.cx === undefined || hypot(g.cx - p[0], g.cy - p[1], g.cz - p[2]) > g.B.radius + p[3]) continue;
        const k2 = groups.indexOf(g) + ':' + key; if (time - (predLast.get(k2) ?? -9) < 1) continue;
        predLast.set(k2, time); scare(p[0], p[1], p[2], p[3]);
      }
    }
    if (predLast.size > 500) predLast.clear();
  }
  function update(dt, t, cam) {
    time = t; CAM = cam; dt = clamp(dt, 0, .05); n = 0;
    for (const g of groups) { let cx = 0, cy = 0, cz = 0; for (const f of g.members) { cx += f.p[0]; cy += f.p[1]; cz += f.p[2]; } const m = g.members.length || 1; g.cx = cx / m; g.cy = cy / m; g.cz = cz / m; }
    // far groups: simulate at a lower rate (cheap); visible fish drawn, sorted by species (one draw each)
    const byS = REEF_SPECIES.map(() => [[], [], []]);
    for (const f of fish) {
      const d = hypot(f.p[0] - cam[0], f.p[1] - cam[1], f.p[2] - cam[2]);
      f.acc = (f.acc || 0) + dt;
      const every = d < 40 ? 0 : d < 90 ? .1 : .25;
      if (f.acc >= every) { step(f, f.acc); f.acc = 0; }
      if (d < 110 && env.visible(f.p[0], f.p[1], f.p[2], f.L, 110)) byS[f.si][lodOf(d)].push(f);
    }
    for (const I of REEF.inspect || []) {
      const si = typeof I.species === 'number' ? I.species : SPI(I.species);
      let F = IFS.get(I); if (!F) IFS.set(I, (F = { ...IF0, p: [0, 0, 0] }));
      const a = I.anim || 'cruise', k = I.speed == null ? 1 : I.speed;
      Object.assign(F, { si, mark: !!I.mark, p: [I.x, I.y, I.z], yaw: I.yaw || 0, pitch: I.pitch || 0, roll: I.roll || 0, L: I.L || .2, seed: I.seed == null ? .37 : I.seed });
      const sp = { cruise: .35, hover: .05, burst: 2.2, turn: .5, graze: .05 }[a] * k;
      const yr = a === 'turn' ? 4 * sin(t * 1.3) : 0;
      if (a === 'graze') { F.pitch = -.6; if ((t % 1.1) < dt * 1.5) F.peck = 1; F.peck = max(0, F.peck - dt * 5); } else F.peck = 0;
      anim(F, dt, sp, a === 'burst', yr);
      byS[si][0].push(F);
    }
    segs.length = 0;
    byS.forEach((LL, si) => LL.forEach((L, lod) => {
      const o = n;
      for (const f of L) { if (n >= MAX) break; pack(n++, f); }
      if (n > o) segs.push({ s: si, lod, o, n: n - o });
    }));
    REEF.n = n;
  }
  // the old fish's loop speed factor for a species: oldSpeed, then the cruising limit in body lengths per second
  // (cruiseBL), per school from its size; the same formula as vsReefOld (studio switch 64 turns the limit off)
  const oldOsp = (S, wy, R, size) => {
    const o = S.oldSpeed ?? 1, c = S.cruiseBL;
    if (!c || (REEF.motionOff & 64)) return o;
    const v = Math.abs(wy) * R * o * .82, vmax = c * Math.abs(size) * (S.oldScale ?? 1);
    return v > vmax ? o * vmax / v : o;
  };
  // The game's old reef fish (8 floats each: home x, y, z, radius, seed, loop speed, size, kind / 6): sort the visible
  // ones in place by species (old kinds a species replaces, REEF_SPECIES[k].old) and detail level, so each species and
  // level is one draw. Returns the segments [{ sp (-1: still the old fish), lod, o, n }] (also REEF.oldSegs).
  // Which species replaces which old fish (REEF_SPECIES[k].old): rules { kind, small / big } (small groups have a radius
  // under 8 m, big schools 8 m or more) or { at: [x, z] } for one particular school. A species with `share` (e.g. the
  // anthias males, 0.12) takes that share of the fish its rules match; the rest go to the other species matching them.
  const oldRules = [];
  REEF_SPECIES.forEach((S, k) => (S.old || []).forEach(o => oldRules.push({ sp: k, share: S.share ?? 1, keep: S.oldKeep ?? 1, ...(typeof o === 'number' ? { kind: o } : o) })));
  const oldMap = Array(9).fill(-1); oldRules.forEach(r => r.kind != null && r.share >= 1 && !r.small && !r.big && (oldMap[r.kind] = r.sp));
  const rulesFor = (x, z, R, kind) => {
    const al = REEF.alias && REEF.alias.get(x * 7919 + z); if (al) { x = al[0]; z = al[1]; if (al[2] != null) R = al[2]; }   // (a copy: the species of the school it copies; a moved school: its own)
    const fs = REEF.spForce && REEF.spForce.get(x * 7919 + z); if (fs != null) return [{ sp: fs, share: 1, keep: 1 }];   // (1.6: a fish added anew: its own species)
    const at = oldRules.filter(r => r.at && Math.abs(r.at[0] - x) < .6 && Math.abs(r.at[1] - z) < .6);
    if (at.length) return at;
    return oldRules.filter(r => r.kind === kind && !(r.small && R >= 8) && !(r.big && R < 8));
  };
  let oldTmp = new Float32Array(0), pitchTmp = new Float32Array(0), vkTmp = new Float32Array(0), gzTmp = new Float32Array(0), fleTmp = new Float32Array(0); const oldSegs = [], pitchY = new Map();
  // Every session is a little different (decided once, before the fish are first drawn): each old school / group keeps a
  // random share of its fish (big schools 70-100%, small groups 55-100%) and gets its own size (+-12% on top of the
  // +-20% per fish), and about 2 fish in 100 carry a rare mark (scar, stain, torn fin).
  const SALT = random() * 1000, oldGroup = new Map();
  const hsh = v => { const h = Math.sin(v * 12.9898 + SALT) * 43758.5453; return h - Math.floor(h); };
  const groupOf = (x, z, R) => {
    const k = x * 7919 + z; let G = oldGroup.get(k);
    if (!G) oldGroup.set(k, (G = { key: k, keep: R >= 8 ? R_(.7, 1) : R_(.55, 1), size: R_(.88, 1.12), rules: null }));
    return G;
  };
  const R_ = (a, b) => a + random() * (b - a);
  // A school's safe-height profile (built once, a couple of schools per frame): the highest rock / sand / coral under
  // its loop and across its width (+-2.5 m) at 48 places round the loop, widened and eased so it never rises faster
  // than ~8 degrees. Each fish is lifted just enough to pass over it (its anchor height, a.y, is raised per frame).
  const NP = 48; let profBudget = 0;
  function buildProfile(G, ax, ay, az, R, Sp, size, gS = 1) {
    const sm = Math.min(1, R / 9), band = 2.5 * sprOf(Sp, R) * gS * (.45 + .55 * sm) + .3, F = new Float32Array(NP), K = new Float32Array(NP);
    // the loop goes round the shallows instead of over them: at each angle, the radius nearest to the school's own where
    // the water (all across the school's width) is deep enough: minimum depth + 2.2 m for the school to spread in. Where
    // there is none (between 0.5 and 1.4 x the radius) the loop stays and the lift / ceiling squeeze the fish instead.
    const Lf = Math.abs(size) * 1.2 * (Sp.oldScale ?? 1), need = (Sp.minDepth ?? .4) + Lf * .2 + 2.2;
    const deep = (r, th) => { for (let k = -2; k <= 2; k++) { const rr = Math.max(.2, r + k / 2 * band); if (floorAt(ax + rr * cos(th), -.3, az + rr * .6 * sin(th), need) != null) return false; } return true; };
    // reef-huggers (reefBand: anthias, chromis): the loop bends toward coral instead: the point must be over rock (not
    // sand), with the reef top at least minimum depth + 1 m under the surface (room to hover over it)
    const hug = Sp.reefBand && !(REEF.motionOff & 256);
    const reefy = (r, th) => { const x = ax + r * cos(th), z = az + r * .6 * sin(th), fy = floorAt(x, -.3, z, 40); return fy != null && fy < -((Sp.minDepth ?? .4) + 1) && env.rock(x, fy - .25, z); };
    const good = (r, th) => hug ? reefy(r, th) : deep(r, th);
    // coral-head clouds (loopFit): the small groups' loops start shrunk to fit over their coral head
    const fb = hug && R < 8 ? (Sp.loopFit ?? 1) : 1;
    for (let i = 0; i < NP; i++) {
      const th = i / NP * TAU; K[i] = fb;
      if (good(R * fb, th)) continue;
      for (let j = 1; j <= 40; j++) {
        const f1 = fb - j * .015, f2 = fb + j * .015;
        if (f1 >= .25 && good(R * f1, th)) { K[i] = f1; break; }
        if (f2 <= 1.6 && good(R * f2, th)) { K[i] = f2; break; }
      }
    }
    // smooth round the loop so the school bends gently (no kinks): a moving average, then the bend kept at least as big
    // as needed where deep water was found (a blend pulled back toward the radius would put the fish over the shallows)
    const K0 = Float32Array.from(K);
    for (let p = 0; p < 6; p++) {
      const T = Float32Array.from(K);
      for (let i = 0; i < NP; i++) {
        let v = (T[(i + NP - 1) % NP] + 2 * T[i] + T[(i + 1) % NP]) / 4;
        if (K0[i] < fb) v = Math.min(v, K0[i]); else if (K0[i] > fb) v = Math.max(v, K0[i]);
        K[i] = v;
      }
    }
    for (let p = 0; p < 3; p++) { const T = Float32Array.from(K); for (let i = 0; i < NP; i++) K[i] = (T[(i + NP - 1) % NP] + 2 * T[i] + T[(i + 1) % NP]) / 4; }
    const FC = new Float32Array(NP);                      // the floor straight under the loop (reef-huggers follow it)
    for (let i = 0; i < NP; i++) {
      const th = i / NP * TAU, r0 = R * K[i]; let m = -1e4;
      for (let k = -2; k <= 2; k++) { const r = Math.max(.2, r0 + k / 2 * band), fy = floorAt(ax + r * cos(th), ay + 4.5, az + r * .6 * sin(th), 14); if (fy != null) m = max(m, fy); if (k === 0) FC[i] = fy ?? ay - 9.5; }
      F[i] = m;
    }
    const st = .14 * R * .8 * TAU / NP * (hug ? 3 : 1);    // easing: ~8 degrees, reef-huggers ~25 (they follow the coral)
    for (let i = 0; i < NP * 2; i++) { const a = i % NP, b = (i + 1) % NP; F[b] = max(F[b], F[a] - st); }            // ease forward round the loop
    for (let i = NP * 2; i > 0; i--) { const a = i % NP, b = (i - 1 + NP) % NP; F[b] = max(F[b], F[a] - st); }      // and backward
    // the centre floor eased too, but allowing steeper slopes (~25 degrees): a cloud draped over the coral follows it
    for (let i = 0; i < NP * 2; i++) { const a = i % NP, b = (i + 1) % NP; FC[b] = max(FC[b], FC[a] - st); }
    for (let i = NP * 2; i > 0; i--) { const a = i % NP, b = (i - 1 + NP) % NP; FC[b] = max(FC[b], FC[a] - st); }
    G.prof = F; G.profC = FC; G.rk = K;
  }
  // reef-huggers: a floor map under the whole school (0.5 m cells over the loop, its bends and the school's width): the
  // highest rock within 0.5 m of each cell (clearance), eased to ~63 degrees so a fish rises smoothly over a coral head
  // instead of jumping. Each fish then reads the floor under itself (and 0.8 m ahead) every frame.
  function buildHugMap(G, cx, cy, cz, R) {
    const cell = .3, rx = R * 1.6 + 3.5, rz = R * .96 + 3.5, nx = Math.ceil(rx * 2 / cell) + 1, nz = Math.ceil(rz * 2 / cell) + 1, x0 = cx - rx, z0 = cz - rz;
    const H = new Float32Array(nx * nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const fy = floorAt(x0 + i * cell, cy + 6, z0 + j * cell, 30); H[j * nx + i] = fy == null ? cy - 24 : fy; }
    const M = new Float32Array(nx * nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      let m = -1e4; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const u = i + a, v = j + b; if (u >= 0 && v >= 0 && u < nx && v < nz) m = max(m, H[v * nx + u]); }
      M[j * nx + i] = m;
    }
    const st = cell * 3.7;                                // ~75 degrees: next to a wall a fish stays near its base
    for (let pass = 0; pass < 2; pass++) {
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; if (i) M[k] = max(M[k], M[k - 1] - st); if (j) M[k] = max(M[k], M[k - nx] - st); }
      for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) { const k = j * nx + i; if (i < nx - 1) M[k] = max(M[k], M[k + 1] - st); if (j < nz - 1) M[k] = max(M[k], M[k + nx] - st); }
    }
    G.hug = { M, nx, nz, x0, z0, cell };
  }
  const hugAt = (h, x, z) => {
    const u = clamp((x - h.x0) / h.cell, 0, h.nx - 1.001), v = clamp((z - h.z0) / h.cell, 0, h.nz - 1.001), i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, M = h.M, n = h.nx;
    return (M[j * n + i] * (1 - fu) + M[j * n + i + 1] * fu) * (1 - fv) + (M[(j + 1) * n + i] * (1 - fu) + M[(j + 1) * n + i + 1] * fu) * fv;
  };
  // The game culls its fish by a sphere round each school's old loop (centre, radius + 3). A school on a path swims
  // well outside that loop, so for those schools REEF.cullFish (used instead of the game's Pl for the fish) tests a
  // sphere round the whole path (the patrol, the way out and the tornado) instead; before the path is built, a
  // generous sphere round the old school. REEF.schoolNow gives where such a school is now (studio: visit).
  const pathCull = [];
  REEF_SPECIES.forEach(S => { if (S.path) for (const o of S.old || []) if (o.at) pathCull.push({ x: o.at[0], z: o.at[1], c: null }); });
  function cullFish(e, cnt, out, vis) {
    let k = 0;
    for (let s = 0; s < cnt; s++) {
      // (round the school's home: its loop's radius, and as far again as its fish stray from the loop: spread across it
      // (up to 2.5 m and more for loose ones), bobbing, darts and fleeing a predator (4 m and more). It had been 3 m, and
      // a school whose middle was just out of view was dropped whole, fish in plain view vanishing as the view turned)
      const l = s * 8; let cx = e[l], cy = e[l + 1], cz = e[l + 2], r = 9 + e[l + 3] * 1.1;
      // (1.6: a grazing school set in the studio (Behaviours, gz) reaches further: its spread (x the usual), its band moved
      // up over the coral, its bobbing. Left out, a school of a few big fish spread wide (lyretail groupers, spread x2.4
      // and x3.6, 4 m over the coral) had fish in plain view while its home was just out of it, and all of them vanished)
      const SV = REEF.schOf ? REEF.schOf(e[l], e[l + 2]) : null;
      if (SV) r += Math.max(0, (SV.spr ?? 1) - 1) * (4 + e[l + 3] * .6) + (SV.bob ? SV.bob[0] * 1.5 : 0) + (SV.band ? Math.abs(SV.band) + 2 : 0);
      const ES = REEF.edSchool && REEF.edSchool(e[l], e[l + 2]);   // (a school edited in the studio: round its whole path)
      if (ES) { cx = ES.b[0]; cy = ES.b[1]; cz = ES.b[2]; r = ES.b[3]; }
      for (const pc of pathCull) if (Math.abs(e[l] - pc.x) < .6 && Math.abs(e[l + 2] - pc.z) < .6) {
        if (pc.c) { cx = pc.c[0]; cy = pc.c[1]; cz = pc.c[2]; r = pc.c[3]; } else r = 3 + e[l + 3] + 60;
        break;
      }
      if (!vis(cx, cy, cz, r, 150 + r)) continue;
      const o = k++ * 8; for (let u = 0; u < 8; u++) out[o + u] = e[l + u];
    }
    return k;
  }
  function schoolNow(sp, x, y, z, R, size) {
    const Sp = REEF_SPECIES[sp]; if (!Sp || !Sp.path) return null;
    const G = groupOf(x, z, R); if (!G.pat) buildPatrol(G, x, y, z, Sp);
    const v = (Sp.cruiseBL ?? 1) * size * G.size * (Sp.oldScale ?? 1), c = routeAt(G.pat, v * time);
    return [c[0], c[1], c[2]];
  }
  // ---- school paths (path: { type: 'reefPatrol', ... }; blackfin barracuda) ----
  // Instead of circling the old loop, the school patrols the outer reef edge as one tight column: out along a lane just
  // seaward of the drop-off and back along a lane further out (a long loop that follows the reef's contour, turning
  // slowly at its ends), and now and then it leaves the reef, swims out into the blue, rises and turns into a slowly
  // spinning "tornado" near the surface, then comes back to its patrol. Every fish follows the same path a little
  // ahead or behind its neighbours (so the column bends along the curve) at its place across the column. All of it is
  // a function of time (the same whether seen or not). REEF.oldSort sets each fish's full position and heading; the
  // shader (mode 1 in REEF.oldPitch) then uses them instead of its loop.
  // ---- school paths (path: { type: 'reefPatrol', ... }; blackfin barracuda) ----
  // Built the way the game's sardines move: every fish is a pure function of time on one smooth closed route, at a
  // constant speed: no stops, no corners, no memory, nothing to resonate. The route (built once per school): three
  // laps of a long loop that follows the outer reef edge (out along a lane just seaward of the drop-off, back along
  // one further out, semicircular ends of >= 10 m radius); on the third lap the outer lane bulges smoothly out into the
  // blue and rises, and at its peak the route spirals round a circle near the surface for ~80 s (the tornado) before
  // gliding back. Each fish rides the route a little ahead or behind (the column bends along the curves), at its own
  // place across and up/down; on the spiral the column stretches round the whole circle and spreads up and down into
  // a spinning ring, cross-faded over ~40 m of route (no sliding, nobody swims backwards). Heading = the fish's own motion over 0.15 s.
  function buildPatrol(G, cx, cy, cz, Sp) {
    const P = Sp.path, r0 = hypot(cx, cz), f0 = Math.atan2(cz, cx), NK = 24, span = (P.span ?? 45) / r0;
    const edge = [];
    for (let k = -NK; k <= NK; k++) {
      const f = f0 + k / NK * span; let re = r0;
      for (let r = r0 - 40; r <= r0 + 40; r += .5) { const fy = floorAt(r * cos(f), -.3, r * sin(f), 60); if (fy == null || fy < -(P.edge ?? 12)) { re = r; break; } }
      edge.push(re);
    }
    for (let p = 0; p < 8; p++) for (let k = 1; k < edge.length - 1; k++) edge[k] = (edge[k - 1] + 2 * edge[k] + edge[k + 1]) / 4;
    const rin = P.inner ?? 4, rout = P.outer ?? 24, at = (k, off, y) => { const f = f0 + (k - NK) / NK * span, r = edge[k] + off; return [r * cos(f), y, r * sin(f)]; };
    // one loop: inner lane out, a semicircle to the outer lane, outer lane back, a semicircle home
    const loop = [];
    const cap = (k, dirSign) => {      // semicircle at lane end k, from the inner lane to the outer one (or back)
      const a = at(k, rin, P.y), b = at(k, rout, P.y - 1), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
      const ux = (b[0] - a[0]) / 2, uz = (b[2] - a[2]) / 2, f = f0 + (k - NK) / NK * span, tx = -sin(f) * dirSign, tz = cos(f) * dirSign, rr = hypot(ux, uz);
      for (let i = 1; i < 12; i++) { const ph = i / 12 * Math.PI; loop.push([c[0] - ux * cos(ph) + tx * rr * sin(ph), a[1] + (b[1] - a[1]) * i / 12, c[2] - uz * cos(ph) + tz * rr * sin(ph)]); }
    };
    for (let k = 0; k <= 2 * NK; k++) loop.push(at(k, rin, P.y));
    cap(2 * NK, 1);
    for (let k = 2 * NK; k >= 0; k--) loop.push(at(k, rout, P.y - 1));
    for (let i = 1; i < 12; i++) { const ph = i / 12 * Math.PI, a = at(0, rout, P.y - 1), b = at(0, rin, P.y), c = [(a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2];
      const ux = (b[0] - a[0]) / 2, uz = (b[2] - a[2]) / 2, f = f0 - span, rr = hypot(ux, uz);
      loop.push([c[0] - ux * cos(ph) + sin(f) * rr * sin(ph), a[1] + (b[1] - a[1]) * i / 12, c[2] - uz * cos(ph) - cos(f) * rr * sin(ph)]); }
    const resample = (Q, step, closed) => {
      const out = [Q[0]]; let carry = 0;
      for (let i = 0; i < Q.length - (closed ? 0 : 1); i++) {
        const a = Q[i], b = Q[(i + 1) % Q.length], L = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); let d = step - carry;
        while (d <= L) { const f = d / L; out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]); d += step; }
        carry = L - (d - step);
      }
      return out;
    };
    const chaikin = (Q, it) => { for (let k = 0; k < it; k++) { const R2 = []; for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length]; R2.push(a.map((v, j) => v * .75 + b[j] * .25), a.map((v, j) => v * .25 + b[j] * .75)); } Q = R2; } return Q; };
    const L1 = resample(chaikin(loop, 3), .5, true);
    while (L1.length > 2 && hypot(L1[L1.length - 1][0] - L1[0][0], L1[L1.length - 1][2] - L1[0][2]) < .3) L1.pop();
    // the middle of the outer lane (where the excursion starts): the outer-lane point nearest the school's angle
    let jm = 0, best = 1e9;
    for (let j = 0; j < L1.length; j++) { const p = L1[j], r = hypot(p[0], p[2]); if (r < edge[NK] + (rin + rout) / 2) continue; const df = Math.abs(Math.atan2(p[2], p[0]) - f0); if (df < best) { best = df; jm = j; } }
    // the third lap: the bulge out into the blue, and the spiral (tornado) at its peak
    const out = P.out ?? 25, D = 30, rc = P.tr ?? 6, ty = P.ty ?? -4.5, v0 = (Sp.cruiseBL ?? 1) * .6;
    const L3 = L1.map((p, j) => {
      const dj = Math.min(Math.abs(j - jm), L1.length - Math.abs(j - jm)) * .5;
      const b = dj < D ? Math.pow(cos(dj / D * Math.PI / 2), 2) : 0, f = Math.atan2(p[2], p[0]);
      return [p[0] + cos(f) * out * b, p[1] + (ty - p[1]) * b, p[2] + sin(f) * out * b, b];
    });
    const pk = L3[jm], pn = L3[(jm + 1) % L3.length], tl = hypot(pn[0] - pk[0], pn[2] - pk[2]) || 1, tdx = (pn[0] - pk[0]) / tl, tdz = (pn[2] - pk[2]) / tl;
    const rad = [cos(Math.atan2(pk[2], pk[0])), sin(Math.atan2(pk[2], pk[0]))];
    const sg = Math.sign(rad[0] * -tdz + rad[1] * tdx) || 1;          // which way round keeps the circle seaward
    const Cc = [pk[0] + rad[0] * rc, pk[2] + rad[1] * rc], turns = Math.max(1, Math.round((P.tornado ?? 80) * v0 * 1.8 / (TAU * rc)));
    const spiral = [];
    for (let i = 1; i < turns * 48; i++) {
      const ph = i / 48 * TAU, ox = -rad[0] * cos(ph) + tdx * sin(ph) * sg, oz = -rad[1] * cos(ph) + tdz * sin(ph) * sg;
      spiral.push([Cc[0] + rc * ox, ty, Cc[1] + rc * oz, 2]);
    }
    const lap3 = L3.slice(0, jm + 1).concat(spiral, L3.slice(jm + 1));
    const route = L1.map(p => [p[0], p[1], p[2], 0]).concat(L1.map(p => [p[0], p[1], p[2], 0]), lap3);
    const R = resample(chaikin(route, 2), .5, true);
    while (R.length > 2 && hypot(R[R.length - 1][0] - R[0][0], R[R.length - 1][2] - R[0][2]) < .3) R.pop();   // no short step where it closes
    // tornado weight along the route (1 on the spiral, faded over ~20 m), floor, and the height kept clear of it
    const N = R.length, W = new Float32Array(N), Y = new Float32Array(N), F = new Float32Array(N);
    const onSp = R.map(p => p[3] > 1.5 ? 1 : 0);
    // (faded over 40 m: as the column stretches round the circle each fish keeps moving forward, never backwards)
    for (let i = 0; i < N; i++) { let m = 0; for (let k = -80; k <= 80; k++) if (onSp[(i + k + N) % N]) { m = Math.max(m, 1 - Math.abs(k) / 80); } W[i] = m * m * (3 - 2 * m); }
    for (let i = 0; i < N; i++) { F[i] = floorAt(R[i][0], -.3, R[i][2], 60) ?? -60; Y[i] = Math.min(Math.max(R[i][1], F[i] + 2.5 + (P.hei ?? .8)), -((Sp.minDepth ?? .4) + .8)); }
    for (let p = 0; p < 4; p++) { const T = Float32Array.from(Y); for (let i = 0; i < N; i++) { let s = 0; for (let k = -10; k <= 10; k++) s += T[(i + k + N) % N]; Y[i] = Math.max(s / 21, F[i] + 2); } }
    G.pat = { X: Float32Array.from(R, p => p[0]), Y, Z: Float32Array.from(R, p => p[2]), W, F, N, Ltot: N * .5 };
    let c = [0, 0, 0]; for (let i = 0; i < N; i++) { c[0] += R[i][0] / N; c[1] += Y[i] / N; c[2] += R[i][2] / N; }
    let rr = 0; for (let i = 0; i < N; i++) rr = Math.max(rr, hypot(R[i][0] - c[0], Y[i] - c[1], R[i][2] - c[2]));
    for (const pc of pathCull) if (Math.abs(cx - pc.x) < .6 && Math.abs(cz - pc.z) < .6) pc.c = [c[0], c[1], c[2], rr + (P.len ?? 10) + 8];
  }
  // a point on the route at arc length s (uniform 0.5 m samples, Catmull-Rom: smooth position and direction)
  function routeAt(T, s) {
    const u = (((s / .5) % T.N) + T.N) % T.N, i = Math.floor(u), f = u - i, N = T.N;
    const i0 = (i - 1 + N) % N, i1 = i, i2 = (i + 1) % N, i3 = (i + 2) % N;
    const cr = (A) => { const p0 = A[i0], p1 = A[i1], p2 = A[i2], p3 = A[i3]; return .5 * (2 * p1 + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (-p0 + 3 * p1 - 3 * p2 + p3) * f * f * f); };
    return [cr(T.X), cr(T.Y), cr(T.Z), cr(T.W)];
  }
  // one fish at time tm: on the route `along` ahead / behind the school's centre, `lat` across, `ver` up / down; on the
  // spiral the column stretches round the circle and spreads into a ring (weight W, smooth along the route)
  function patrolFishAt(T, Sp, s, v, tm) {
    const P = Sp.path, s0 = v * tm;
    const c0 = routeAt(T, s0), w = Math.min(1, Math.max(0, c0[3]));
    const along = (fh(s + .11) - .5) * (P.len ?? 10) * (1 + w * (TAU * (P.tr ?? 6) / (P.len ?? 10) - 1));
    const si = s0 + along, c = routeAt(T, si), a = routeAt(T, si - .5), b = routeAt(T, si + .5);
    let tx = b[0] - a[0], tz = b[2] - a[2]; const tl = hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    const lat = ((fh(s + .37) - .5) * 2 * (P.wid ?? 1.2) + .25 * sin(tm * .25 + s * 20)) * (1 + w * 1.2);
    const ver = (fh(s + .71) - .5) * 2 * ((P.hei ?? .8) * (1 - w) + (P.tH ?? 5) * .5 * w);
    const y = Math.min(c[1] + ver, -((Sp.minDepth ?? .4) + .3));
    return [c[0] - tz * lat, y, c[2] + tx * lat];
  }
  // a school's spread (x the old fish's): coral-head clouds' small groups use spreadSmall (a tight cloud)
  const sprOf = (S, R) => R < 8 && S.spreadSmall ? S.spreadSmall : (S.spread ?? 1);
  const fh = v => { const x = Math.sin(v * 127.1) * 43758.5453; return x - Math.floor(x); };
  // the full list of old fish (once): how many fish each school / group has, so variants come in the right numbers
  const oldCount = new Map(), oldHv = new Map();
  function setOld(H, fresh) {
    if (fresh) { oldCount.clear(); oldHv.clear(); for (const G of oldGroup.values()) G.rules = null; }   // (the studio: a school's size changed)
    for (let i = 0; i < H.length; i += 8) {
      const k = H[i] * 7919 + H[i + 2];
      oldCount.set(k, (oldCount.get(k) || 0) + 1);
      let L = oldHv.get(k); if (!L) oldHv.set(k, (L = [])); L.push(hsh(H[i + 4] + 9.1));
    }
    for (const L of oldHv.values()) L.sort((a, b) => a - b);
  }
  function oldSort(arr, count) {
    if (oldTmp.length < count * 8) oldTmp = new Float32Array(count * 8 + 800);
    if (pitchTmp.length < count * 4) { pitchTmp = new Float32Array(count * 4 + 400); fleTmp = new Float32Array(count * 4 + 400); REEF.oldPitch = new Float32Array(count * 8 + 800); }
    pitchTmp.fill(0, 0, count * 4); fleTmp.fill(0, 0, count * 4); if (pitchY.size > 20000) pitchY.clear();
    if (vkTmp.length < count) { vkTmp = new Float32Array(count + 400); gzTmp = new Float32Array((count + 400) * 2); }
    const B = new Map(); profBudget = 2;
    sortDt = clamp(time - sortT, 0, .25); sortT = time;     // for the hiding levels (rise back over time)
    // (the startle wave: where the fish that bolted last time are, in 2 m cells; and those that flee no more forgotten)
    flPrev = flNow; flNow = []; flGrid = new Map();
    for (const f of flPrev) { const c = flCell(f[0], f[2]); let Lc = flGrid.get(c); if (!Lc) flGrid.set(c, (Lc = [])); Lc.push(f); }
    if (FL.size > 6000) FL.clear();
    for (let i = 0; i < count; i++) {
      const o = i * 8, kind = Math.min(8, Math.floor(arr[o + 7] * 6));
      // (how much its fish differ from their kind: its school's (Behaviours: Fish differ), by its home point)
      const SV = REEF.schOf ? REEF.schOf(arr[o], arr[o + 2]) : null; vkTmp[i] = SV && SV.vary != null ? SV.vary : 1;
      // (a grazing school's own spread and raiding pulses, and its rising and falling, for vsReefOld: in pt4.y and pt4.w
      // of a fish not on a path (0: as the species): spread x100 + 1000 x pulse x100; 1 + height (cm) + 1e5 x rises x10)
      const gS = SV && SV.spr != null ? SV.spr : 1, gP = SV && SV.pulse != null ? SV.pulse : 1, gB = SV && SV.bob;
      gzTmp[i * 2] = gS !== 1 || gP !== 1 ? Math.round(clamp(gS, 0, 9.99) * 100) + 1000 * Math.round(clamp(gP, 0, 9.99) * 100) : 0;
      gzTmp[i * 2 + 1] = gB ? 1 + Math.round(clamp(gB[0], 0, 99) * 100) + 1e5 * Math.round(clamp(gB[1] ?? 1, 0, 9.9) * 10) : 0;
      let sp = -1;
      if (kind < 6) {
        const G = groupOf(arr[o], arr[o + 2], arr[o + 3]);
        if (!G.rules) {
          G.rules = rulesFor(arr[o], arr[o + 2], arr[o + 3], kind).sort((a, b) => a.share - b.share);
          // variants by count, not by chance: e.g. one anthias male per harem of about 7 females, at least one per group
          const gk = arr[o] * 7919 + arr[o + 2], n = oldCount.get(gk) || 0, L = oldHv.get(gk) || [];
          let used = 0;
          for (const q of G.rules) if (q.share < 1 && n) { used += Math.max(1, Math.round(n * q.share)); q.th = L[Math.min(L.length, used) - 1]; }
          G.rules = G.rules.map(q => ({ ...q }));
        }
        if (G.rules.length) {
          // which species (variants with a share first), this session's share of the group, its size, a rare mark
          const hv = hsh(arr[o + 4] + 9.1); let r = G.rules[G.rules.length - 1];
          for (const q of G.rules) if (q.share < 1 && q.th != null && hv <= q.th) { r = q; break; }
          if (!REEF_SPECIES[r.sp].keepAll && hsh(arr[o + 4]) > G.keep * r.keep) continue;   // (keepAll: a species' own few, every one kept)
          sp = r.sp;
          // its size: the school's (and its average, Behaviours), the species' own (fish editor), and its own, a normal
          // draw round that, spread the school's st. dev. (0.11) x the species' vary x ?vary=, from its seed
          const IV = REEF_SPECIES[sp].indiv, sdv = (SV && SV.sdev != null ? SV.sdev : .11) * IV.vary * REEF_VARQ;
          const gz = rfGaussJS(hsh(arr[o + 4] + 5.3), hsh(arr[o + 4] + 6.9));
          arr[o + 6] = Math.abs(arr[o + 6]) * G.size * IV.size * (SV && SV.size != null ? SV.size : 1) * Math.max(.1, 1 + sdv * gz) * (hsh(arr[o + 4] + 3.7) < REEF.markRate ? -1 : 1);
          arr[o + 7] += 10 * (sp + 1);                                   // the species travels to the shader in b.w
          if (REEF_SPECIES[sp].oldY != null && !REEF_SPECIES[sp].origMotion && !(SV && SV.ownY)) arr[o + 1] = REEF_SPECIES[sp].oldY; // (a grazing school with its own depth keeps it)   // a species' own depth for its schools
        }
      }
      // a school edited in the studio (SCHB, main.js): its fish where its path has them now, as a species on a path
      // (onPath in vsReefOld), or for a kind no species takes over, as vsFish takes them (a.w < -1)
      const ES = REEF.edSchool && REEF.edSchool(arr[o], arr[o + 2]);
      if (ES) {
        const q = REEF.edFish(ES, arr[o + 4], time);
        arr[o] = q[0]; arr[o + 1] = q[1]; arr[o + 2] = q[2];
        if (sp >= 0) {
          // how fast it turns (its heading 0.2 s on, rad/s): the body bends into the path's turns (4 + it, in the flag)
          const h1 = REEF.edFish(ES, arr[o + 4], time + .2)[4]; let dh = h1 - q[4]; dh -= Math.round(dh / (2 * Math.PI)) * 2 * Math.PI;
          pitchTmp[i * 4] = q[3]; pitchTmp[i * 4 + 1] = q[4]; pitchTmp[i * 4 + 2] = 4 + clamp(dh / .2, -1.4, 1.4); pitchTmp[i * 4 + 3] = q[5]; arr[o + 7] += 1000 * (REEF.motionOff | 0);
          flight(i, arr[o + 4], q[0], q[1], q[2], Math.cos(q[4]), Math.sin(q[4]), q[5], Math.abs(arr[o + 6]), 0, REEF_SPECIES[sp].bold || 0);   // (on a path no coral to dive into: even hiders flee)
        }
        else { arr[o + 3] = -2 + q[3]; arr[o + 5] = q[4]; }
        const dd = hypot(q[0] - CAM[0], q[1] - CAM[1], q[2] - CAM[2]) - 1, k = sp < 0 ? -1 : sp * 3 + (dd < 8 ? 0 : dd < 30 ? 1 : 2);
        let L = B.get(k); if (!L) B.set(k, (L = [])); L.push(i);
        continue;
      }
      // where this fish is on its loop now (the same loop as the shader): detail level, and the lift over the rock
      if (sp >= 0 && REEF_SPECIES[sp].origMotion) {   // the game's own motion (vsReefOld does it all): only the detail level here
        const R = arr[o + 3], ta = time * arr[o + 5] * (REEF_SPECIES[sp].origMotion.speed ?? 1) + (arr[o + 7] - 10 * (sp + 1)) * 6.3 + (fh(arr[o + 4]) - .5) * (26 / R);
        const dd = hypot(arr[o] + R * cos(ta) - CAM[0], arr[o + 1] - CAM[1], arr[o + 2] + R * .6 * sin(ta) - CAM[2]) - 2.5;
        arr[o + 7] += 1000 * (REEF.motionOff | 0);
        // (fleeing too: where it is on its loop, near enough, and the way it swims)
        { const sg = Math.sign(arr[o + 5]) || 1; let tx = -sin(ta) * sg, tz = .6 * cos(ta) * sg; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
          flight(i, arr[o + 4], arr[o] + R * cos(ta), arr[o + 1], arr[o + 2] + R * .6 * sin(ta), tx, tz, Math.abs(arr[o + 5]) * R * (REEF_SPECIES[sp].origMotion.speed ?? 1) * .82, Math.abs(arr[o + 6]), 0, REEF_SPECIES[sp].bold || 0); }
        const k = sp * 3 + (dd < 8 ? 0 : dd < 30 ? 1 : 2); let L = B.get(k); if (!L) B.set(k, (L = [])); L.push(i);
        continue;
      }
      if (sp >= 0 && REEF_SPECIES[sp].path && !(REEF.motionOff & 512)) {
        const Sp = REEF_SPECIES[sp], Gp = groupOf(arr[o], arr[o + 2], arr[o + 3]);
        if (!Gp.pat) buildPatrol(Gp, arr[o], arr[o + 1], arr[o + 2], Sp);   // at once (one school): never seen on its old loop first
        if (Gp.pat) {
          const s = arr[o + 4], v = (Sp.cruiseBL ?? 1) * Math.abs(arr[o + 6]) * (Sp.oldScale ?? 1);
          const p0 = patrolFishAt(Gp.pat, Sp, s, v, time), p1 = patrolFishAt(Gp.pat, Sp, s, v, time + .15);
          const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2], hl = hypot(dx, dz);
          arr[o] = p0[0]; arr[o + 1] = p0[1]; arr[o + 2] = p0[2];
          pitchTmp[i * 4] = clamp(Math.atan2(dy, Math.max(hl, .01)), -.5, .5); pitchTmp[i * 4 + 1] = Math.atan2(dz, dx); pitchTmp[i * 4 + 2] = 1; pitchTmp[i * 4 + 3] = hypot(dx, dy, dz) / .15;
          flight(i, s, p0[0], p0[1], p0[2], dx / Math.max(hl, 1e-3), dz / Math.max(hl, 1e-3), hypot(dx, dy, dz) / .15, Math.abs(arr[o + 6]), 0, REEF_SPECIES[sp].bold || 0);
          arr[o + 7] += 1000 * (REEF.motionOff | 0);
          const dd = hypot(p0[0] - CAM[0], p0[1] - CAM[1], p0[2] - CAM[2]) - 1, k = sp * 3 + (dd < 8 ? 0 : dd < 30 ? 1 : 2);
          let L = B.get(k); if (!L) B.set(k, (L = [])); L.push(i);
          continue;
        }
      }
      let d;
      { const R = arr[o + 3], s = arr[o + 4], bw = arr[o + 7] - 10 * (sp + 1), wv = sp >= 0 ? bw : arr[o + 7];
        const osp = sp >= 0 ? oldOsp(REEF_SPECIES[sp], arr[o + 5], R, arr[o + 6]) : 1, PU0 = sp >= 0 ? REEF_SPECIES[sp].pulse : null, PU = PU0 && gP !== 1 ? { ...PU0, amp: PU0.amp * gP } : PU0; // (x the school's own, gz.pulse)
        const ta = time * arr[o + 5] * osp + wv * 6.3 + (fh(s) - .5) * (26 / R)
          + (PU ? arr[o + 5] * osp * PU.amp * PU.period / TAU * sin(TAU * time / PU.period + R * 1.7 + (fh(s) - .5) * 1.2) : 0);   // raiding pulses (as vsReefOld)
        let G = null;
        if (sp >= 0) {
          G = groupOf(arr[o], arr[o + 2], R);
          if (!G.prof && profBudget > 0) { profBudget--; buildProfile(G, arr[o], arr[o + 1], arr[o + 2], R, REEF_SPECIES[sp], arr[o + 6], gS); }
          if (G.prof && !G.hug && REEF_SPECIES[sp].reefBand && profBudget > 0) { profBudget--; buildHugMap(G, arr[o], arr[o + 1], arr[o + 2], R); }
          if (G.prof) {
            // round the shallows: move this fish's loop centre so it swims on the bent loop (radius x G.rk at its angle)
            const u0 = (((ta / TAU) % 1) + 1) % 1 * NP, j0 = Math.floor(u0) % NP, f0 = u0 - Math.floor(u0);
            const kr = G.rk[j0] * (1 - f0) + G.rk[(j0 + 1) % NP] * f0 - 1;
            arr[o] += kr * R * cos(ta); arr[o + 2] += kr * R * .6 * sin(ta);
          }
        }
        d = hypot(arr[o] + R * cos(ta) - CAM[0], arr[o + 1] - CAM[1], arr[o + 2] + R * .6 * sin(ta) - CAM[2]) - 2.5;
        if (sp >= 0) {
          if (G.prof) {
            const sm = Math.min(1, R / 9), ph0 = wv * 17, Av = (REEF.motionOff & 1) ? 0 : gB ? gB[0] : Math.min(2.2 * sm, .136 * R) * (sp >= 0 ? REEF_SPECIES[sp].riseScale ?? 1 : 1);   // as vsReefOld (gB: the school's own height and rises per lap)
            const bn = gB ? gB[1] ?? 1 : 1, yv = Av * (.7 * sin(bn * ta + ph0) + .3 * sin(.61 * bn * ta + ph0 * 2.3)), up = (fh(s + .71) - .5) * 3.2 * sprOf(REEF_SPECIES[sp], R) * gS * (.45 + .55 * sm);
            const u = (((ta / TAU) % 1) + 1) % 1 * NP, i0 = Math.floor(u) % NP, f = u - Math.floor(u);
            const floor = G.prof[i0] * (1 - f) + G.prof[(i0 + 1) % NP] * f;
            const L = Math.abs(arr[o + 6]) * 1.2 * (REEF_SPECIES[sp].oldScale ?? 1);
            // the school's height band here: from just over the rock (lo) to the minimum depth under the surface (hi).
            // Where the band is wide enough, the whole school shifts up or down to fit; where the water is shallower
            // than the school is tall, the school flattens (its fish keep their order top to bottom) instead of all of
            // them being pushed up against the surface. The shader also caps each fish at the minimum depth.
            const base = arr[o + 1], spr = Av + 1.6 * sprOf(REEF_SPECIES[sp], R) * gS * (.45 + .55 * sm) + .15, yN = base + yv + up;
            const SPc = REEF_SPECIES[sp], BAND0 = SPc.reefBand && !(REEF.motionOff & 256) ? (R >= 8 && SPc.reefBandBig ? SPc.reefBandBig : SPc.reefBand) : null;
            // (a grazing school's own height over the coral: its band moved up or down, gz.band, never under 5 cm)
            const gBd = SV && SV.band ? SV.band : 0, BAND = BAND0 && gBd ? [Math.max(.05, BAND0[0] + gBd), Math.max(.15, BAND0[1] + gBd)] : BAND0;
            // reef-huggers keep between reefBand[0] and reefBand[1] m over the rock below (a cloud draped over the coral)
            const floorC = G.profC[i0] * (1 - f) + G.profC[(i0 + 1) % NP] * f;
            // (lo: clear of the highest rock across the school's width; hi for reef-huggers: reefBand[1] over the floor
            // straight below, but never under lo + 0.3 m)
            const lo = floor + Math.max(.35 + L * .6, BAND ? BAND[0] : 0);
            const hi = Math.min(-(SPc.minDepth ?? .4) - L * .2 - .15, BAND ? Math.max(floorC + BAND[1], lo + .3) : 1e9);
            let y;
            if (BAND && G.hug) {
              // each fish over the floor right under it (and 0.8 m ahead): its place in the school's height (low fish
              // low, high fish high) spread between reefBand[0] and reefBand[1] over that floor, under the ceiling
              const sgn = Math.sign(arr[o + 5]) || 1; let tx = -sin(ta) * sgn, tz = .6 * cos(ta) * sgn; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
              const side = (fh(s + .37) - .5) * 5 * sprOf(SPc, R) * gS * (.45 + .55 * sm);
              const fx = arr[o] + R * cos(ta) + tz * side, fz = arr[o + 2] + R * .6 * sin(ta) - tx * side;
              // Vertical motion is swum, not carried: a fish climbs or sinks only by swimming along a slope, its body
              // pitched to that slope (pitch = the real path angle: atan(vertical speed / swimming speed)), at most
              // ~25 degrees up and ~20 down (CLIMB / SINK); a hoverer that needs to change depth faster tilts to that
              // limit and rows with its fins, at most VMIN m/s. Vertical speed changes smoothly (ACC m/s^2). Diving to
              // hide is the exception: fast and steep, head down.
              const hsp = Math.abs(arr[o + 5]) * R * osp * .82;                  // its swimming speed along the loop
              const CB = SPc.climb || {}, CLIMB = CB.up ?? .44, SINK = CB.down ?? .36, VMIN = CB.vmin ?? .02, vUp = Math.max(hsp * Math.tan(CLIMB), VMIN), vDn0 = Math.max(hsp * Math.tan(SINK), VMIN);
              // the floor it must clear: under it now, and ahead of it, less what it can climb before getting there
              let ff = hugAt(G.hug, fx, fz);
              for (const dd of [.4, .8, 1.4, 2.2, 3.2]) ff = Math.max(ff, hugAt(G.hug, fx + tx * dd, fz + tz * dd) - vUp * dd / Math.max(hsp, .03));
              const lo2 = ff + Math.max(BAND[0], .2 + L * .5), hi2 = Math.min(-(SPc.minDepth ?? .4) - L * .2 - .15, ff + BAND[1]);
              const tt = Math.pow(clamp((yN - (base - spr)) / (2 * spr), 0, 1), SPc.bandBias ?? 1);   // denser near the coral
              y = hi2 < lo2 ? hi2 : lo2 + tt * (hi2 - lo2);
              // hiding (coral-head clouds): a shark or marlin near makes the fish dive into the coral at once; it rises
              // back slowly once the danger has passed (level kept per fish)
              let lv = 0;
              const hideK = (SPc.hide || 0) * (SV && SV.hide != null ? SV.hide : 1); // (x the school's own, gz.hide)
              if (hideK && !(REEF.motionOff & 128)) {
                let th = 0;
                // (when a predator's danger box (dBox, as for fleeing) takes it in: all the way down; its box 1.5 times
                // as big: most of the way; you swimming calmly (mild): half way, and up again sooner)
                for (const p of predStrong) {
                  if (hypot(fx - p[0], fz - p[2]) > p[7][0] * 3.5 + hypot(p[4], p[6]) * 3 + 8) continue;
                  const mild = !!p[7][3];
                  if (dBox(p, fx, y, fz, 1)[0] <= 0) th = Math.max(th, mild ? .5 : 1);
                  else if (!mild && dBox(p, fx, y, fz, 1.5)[0] <= 0) th = Math.max(th, .7);
                }
                // (kept with the time it was last seen: off screen the fish goes on calming down, ~5 s)
                const key = G.key + ':' + s, hv = hideLvl.get(key), prev = hv ? Math.max(0, hv[0] - (time - hv[1] - sortDt) / 5) : 0;
                lv = Math.max(th, prev - sortDt / 5);
                if (lv > .001) hideLvl.set(key, [lv, time]); else hideLvl.delete(key);
                const hl = lv * lv * (3 - 2 * lv) * Math.min(1, hideK);
                y += (ff + .1 + L * .2 - y) * hl;
              }
              // follow that target height as a swimmer: speed toward it (time constant ~1 s) within the limits, eased
              // (a fish back in view after being off screen, > 0.5 s unseen, starts level and at rest where it would have
              // swum to by then (1.6: was its target, at once), so it is never seen catching up nor jumping)
              const pk = G.key + ':' + s, pv0 = pitchY.get(pk), pv = pv0 && time - pv0[3] <= .5 ? pv0 : null;
              const hid = lv > .05, vDn = hid ? .6 : vDn0, ACC = hid ? 2. : (CB.acc ?? .15);
              let vy = 0, pt = 0;
              if (pv0 && !pv && REEF.vstat) { REEF.vstat.reseed++; REEF.vstat.gaps.push(Math.abs(pv0[0] - y)); }
              // (1.6: back after a while unseen (its school out of view): no longer put straight at its target, which a
              // slow fish far behind it (a grouper 4 m over a floor that had dropped) showed as a jump of metres; instead
              // as far towards it as it could have swum in the time away, at its climbing and sinking speeds)
              if (pv0 && !pv) {
                const gap = time - pv0[3], ty = y;
                y = pv0[0] + clamp(ty - pv0[0], -Math.max(vDn0, .15) * gap, vUp * gap);
                y = Math.max(y, ff + .08 + L * .3);                              // (at rest there: it goes on swimming from it)
              }
              if (pv && sortDt > 0) {
                // safety: more than 1 m above its target (e.g. after a long hide) it sinks faster, still pitched to its path
                const want = clamp((y - pv[0]) * 1., pv[0] - y > 1 ? -Math.max(vDn, .15) : -vDn, vUp);
                vy = pv[1] + clamp(want - pv[1], -ACC * sortDt, ACC * sortDt);
                const yn = pv[0] + vy * sortDt, floorMin = ff + .08 + L * .3;
                y = yn < floorMin ? floorMin : yn;                               // never into the coral (rare: a steep wall)
                if (yn < floorMin) vy = Math.max(vy, 0);
                pt = clamp(Math.atan2(vy, Math.max(hsp, .01)), hid ? -.9 : -SINK, CLIMB);   // the body follows its path
                const VS = REEF.vstat; if (VS) { VS.n++; if (yn < floorMin) VS.bump++; VS.mis += Math.abs(Math.atan2((y - pv[0]) / sortDt, Math.max(hsp, .01)) - pt); VS.vy += Math.abs(vy); }
              } else if (pv) { y = pv[0]; vy = pv[1]; pt = pv[2]; }
              pitchY.set(pk, [y, vy, pt, time]); pitchTmp[i * 4] = pt;
            } else if (hi - lo >= 2 * spr) y = yN + Math.max(lo - (base - spr), Math.min(0, hi - (base + spr)));
            else y = hi < lo ? hi : lo + (yN - (base - spr)) / (2 * spr) * (hi - lo);
            arr[o + 1] = y - yv - up;
          }
          // fleeing: where it is now (as the shader puts it, near enough) and the way it swims
          { const SPc = REEF_SPECIES[sp], sm = Math.min(1, R / 9), sgn = Math.sign(arr[o + 5]) || 1; let tx = -sin(ta) * sgn, tz = .6 * cos(ta) * sgn; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
            const side = (fh(s + .37) - .5) * 5 * sprOf(SPc, R) * gS * (.45 + .55 * sm), hk = SPc.reefBand ? Math.min(1, (SPc.hide || 0) * (SV && SV.hide != null ? SV.hide : 1)) : 0;
            flight(i, s, arr[o] + R * cos(ta) + tz * side, arr[o + 1], arr[o + 2] + R * .6 * sin(ta) - tx * side, tx, tz, Math.abs(arr[o + 5]) * R * osp * .82, Math.abs(arr[o + 6]), hk, SPc.bold || 0); }
        }
        if (sp >= 0) arr[o + 7] += 1000 * (REEF.motionOff | 0);
      }
      const k = sp < 0 ? -1 : sp * 3 + (d < 8 ? 0 : d < 30 ? 1 : 2);
      let L = B.get(k); if (!L) B.set(k, (L = [])); L.push(i);
    }
    oldTmp.set(arr.subarray(0, count * 8));
    oldSegs.length = 0; let w = 0;
    for (const k of [...B.keys()].sort((a, b) => a - b)) {
      const L = B.get(k), o = w;
      for (const i of L) { arr.set(oldTmp.subarray(i * 8, i * 8 + 8), w * 8); REEF.oldPitch.set(pitchTmp.subarray(i * 4, i * 4 + 4), w * 8); REEF.oldPitch.set(fleTmp.subarray(i * 4, i * 4 + 4), w * 8 + 4); REEF.oldPitch[w * 8 + 2] += 10 * Math.round(clamp(vkTmp[i], 0, 9.9) * 10); if (pitchTmp[i * 4 + 2] < .5) { REEF.oldPitch[w * 8 + 1] = gzTmp[i * 2]; REEF.oldPitch[w * 8 + 3] = gzTmp[i * 2 + 1]; } w++; }
      oldSegs.push({ sp: k < 0 ? -1 : Math.floor(k / 3), lod: k < 0 ? 0 : k % 3, o, n: L.length });
    }
    REEF.oldN = w; return oldSegs;
  }
  return { MAX, markRate: .02, motionOff: 0, oldPitch: new Float32Array(8), cullFish, schoolNow, inst, preds, setPreds, testPred: null, predN: 0, oldSort, oldGroups: oldGroup, setOld, oldSegs, oldMap, fish, groups, segs, env, addGroup, removeGroup, addObstacles, obstacles: () => OB.length / 4, solid, clear() { fish.length = 0; groups.length = 0; }, scare, setMode, update, floorAt, species: SPI, inspect: null, n: 0 };
})();
/* ==== END REEF FISH: BEHAVIOUR (JS) ==== */
