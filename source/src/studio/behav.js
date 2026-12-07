// ---------------------------------------------------------------- the studio's Behaviours tab (studio.html only)
// How the reef fish schools swim, at every detail level (the old reef fish on Low and High, and the species that take
// their place on Ultra share their schools: one school, one behaviour). Pick a fish, then which of its schools; under
// the scene its path seen from above, over the sea floor (drag the waypoints, double-click the line to add one,
// right-click one to remove it), and its depth along the path between the surface and the bottom. The 3D view orbits the
// school: drag to turn, wheel to zoom, right-drag to move, double-click to come back to it. A big school swims
// its path; a cloud over the coral (or the clownfish at their anemone) grazes round a point: move the point and size
// its round. Each school's size, speed, spread, depth and bobbing (height and how often) in the panel.
// The edits go into SCHB (world.js), live. They last until the page is closed unless downloaded: Download writes the
// behaviours file (for the game, and the LLM that adds it), and what was downloaded becomes the studio's default (kept
// in this browser): Reset goes back to it.
{
  const P = SX.tab('behav', 'Behaviours');
  const $ = (id) => document.getElementById(id);
  const css = document.createElement('style');
  css.textContent = `
#sx:not([data-tab=behav]) #bh2 { display: none; }
#sx[data-tab=behav] #fe2 { display: none !important; }
#bh2 { display: grid; height: 100%; grid-template-columns: 1fr 6px var(--bhw, 38%); background: #0b1a24; }
#bh2 canvas { width: 100%; height: 100%; display: block; touch-action: none; min-width: 0; min-height: 0; position: relative !important; filter: none !important; transform: none !important; opacity: 1 !important; }
#bh2 .cv { position: relative; min-width: 0; min-height: 0; }
#bh2 .lb { position: absolute; left: 8px; top: 5px; font: 11px system-ui; color: rgba(255,255,255,.55); pointer-events: none; }
#bh-g { cursor: col-resize; }
#sx-behav label.r input[type=range] { width: 100%; }
#sx-behav .kv { color: #9fb6c2; font-size: 12px; margin: 2px 0; }
`;
  document.head.append(css);
  P.innerHTML = `
<div class="bar"><select id="bh-fish" style="flex:1"></select><select id="bh-copy" style="flex:1"></select></div>
<div class="bar"><button class="b" id="bh-go">Go there</button><label style="display:flex;gap:4px;align-items:center"><input type="checkbox" id="bh-follow">Follow it</label>
<button class="b" id="bh-reset">Reset this one</button><button class="b" id="bh-resetall">Reset all</button><button class="b" id="bh-dl">Download behaviours</button></div>
<div class="scroll" id="bh-body"></div>
<div class="bar" style="border-top:1px solid #1d3442;border-bottom:0"><span id="bh-status" style="color:#9fb6c2;font-size:12px"></span></div>`;
  const box = document.createElement('div'); box.id = 'bh2';
  box.innerHTML = `<div class="cv"><canvas id="bh-top"></canvas><div class="lb" id="bh-tl"></div></div><div class="sxg" id="bh-g"></div><div class="cv"><canvas id="bh-dep"></canvas><div class="lb" id="bh-dl2"></div></div>`;
  SX.two.append(box);
  const say = (t) => ($('bh-status').textContent = t);
  const S = Wd.sch, D = self.SCHDEV, clone = (o) => JSON.parse(JSON.stringify(o));
  const KIND = ['silver', 'yellow', 'orange', 'blue', 'banded', 'blue and yellow', 'clownfish'];
  const typeOf = (j) => (j < 15 ? 'school' : S[j][7] === 6 ? 'clownfish' : 'cloud');
  // the species that takes a school over on Ultra (as REEF's rules: by its home point, else by its kind and size)
  const spOf = (j) => {
    const s = S[j], R = REEF_SPECIES.filter((q) => !q.variantOf), at = R.find((q) => (q.old || []).some((o) => o.at && Math.abs(o.at[0] - s[0]) < 0.6 && Math.abs(o.at[1] - s[2]) < 0.6));
    return at || R.find((q) => (q.old || []).some((o) => o.kind === s[7] && !(o.small && s[3] >= 8) && !(o.big && s[3] < 8))) || null;
  };
  const schName = (j) => { const q = spOf(j); return (q ? q.name + ' · ' : '') + KIND[S[j][7]] + (q ? ' on Low / High' : ''); };
  // what is edited: a key, 's:<school>', 'b:<blacktip>' or 'm:<manta>'; their tables (SCHB world.js, BTB and MTB shaders.js)
  const TAB = { s: SCHB, b: D.btb, m: D.mtb }, kOf = (k) => k[0], iOf = (k) => +k.slice(2);
  const BTN = 'Blacktip reef shark', MAN = 'Manta ray';
  const nameOf = (k) => (kOf(k) === 's' ? schName(iOf(k)) : kOf(k) === 'b' ? BTN : MAN);
  const ROLE = ['the circle (or figure-eight) over the reef', 'round the lagoon', 'round the lagoon, the other way, near the surface', 'a circle over the reef', 'a circle over the reef'];
  // fish -> what of it can be edited
  const FISH = new Map();
  S.forEach((s, j) => { const n = schName(j); if (!FISH.has(n)) FISH.set(n, []); FISH.get(n).push('s:' + j); });
  FISH.set(BTN, [0, 1, 2, 3, 4].map((i) => 'b:' + i)); FISH.set(MAN, MANTA_C.map((_, i) => 'm:' + i));
  const fishSel = $('bh-fish'), copySel = $('bh-copy');
  const fishOrder = [BTN, MAN, ...[...FISH.keys()].filter((n) => n !== BTN && n !== MAN).sort()];
  for (const n of fishOrder) { const o = document.createElement('option'); o.value = n; o.textContent = `${n} (${FISH.get(n).length})`; fishSel.append(o); }
  // the default: what was last downloaded (this browser), else as the game has it
  let BASE = { s: {}, b: {}, m: {} };
  try { const o = JSON.parse(localStorage.atollBehav || 'null'); if (o) BASE = { s: o.s || {}, b: o.b || {}, m: o.m || {} }; else BASE.s = JSON.parse(localStorage.atollSchb || '{}'); } catch {}
  const counts = () => S.map((s, j) => (SCHB[j] && SCHB[j].count != null ? SCHB[j].count : s[4]));
  const setAll = (o) => {
    const c0 = counts().join(), b0 = JSON.stringify(D.btb);
    for (const t of 'sbm') { const T = TAB[t]; for (const k in T) delete T[k]; Object.assign(T, clone(o[t] || {})); }
    if (counts().join() !== c0) D.rebuild(); D.set(); D.mantasSet();
    if (JSON.stringify(D.btb) !== b0) for (let i = 0; i < 5; i++) D.btRemake(i);
  };
  setAll(BASE);
  let sel = null, dirty = false;
  const ent = (k = sel) => { const T = TAB[kOf(k)], i = iOf(k); return T[i] || (T[i] = {}); };
  const got = (k = sel) => TAB[kOf(k)][iOf(k)] || {};
  const isGraze = (k = sel) => kOf(k) === 's' && typeOf(iOf(k)) !== 'school';
  const btOf = (i) => D.BT().find((b) => b.role === i);
  const r2 = (v) => +(+v).toFixed(2);
  // a blacktip's path this visit as waypoints (a dozen along it), or, if no room was found for it, a circle to start from
  const btDefault = (i) => {
    const b = btOf(i), P = [];
    if (!b) { for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; P.push([r2(60 + 10 * Math.cos(a)), -8, r2(10 * Math.sin(a))]); } return P; }
    for (let k = 0; k < 12; k++) { const q = Math.round(k * b.nM / 12) % b.nM; P.push([r2(b.M[q * 2]), r2(b.Y ? b.Y[q] : b.y), r2(b.M[q * 2 + 1])]); }
    return P;
  };
  const pathOf = (k = sel) => {
    const b = got(k), i = iOf(k);
    if (b.path && b.path.length >= 3) return b.path;
    return kOf(k) === 's' ? D.loop(S[i], b.graze) : kOf(k) === 'b' ? btDefault(i) : D.mantaLoop(MANTA_C[i]);
  };
  // the bottom: the sand, or the top of the rock and coral over it (searched down from the surface, half a metre at a
  // time, then narrowed)
  const floorAt = (x, z) => {
    const sh = sandH(x, z);
    if (Math.abs(x) >= 148 || Math.abs(z) >= 148) return sh;
    let y = -0.2; while (y > sh && !(sdAt(x, y, z) > 0)) y -= 0.5;
    if (y <= sh) return sh;
    let a = y, b = y + 0.5; for (let k = 0; k < 5; k++) { const m = (a + b) / 2; if (sdAt(x, m, z) > 0) a = m; else b = m; }
    return Math.max(a, sh);
  };
  // (swimming its own path from now on: the points the views show, to start from)
  const ownPath = (k = sel) => { const b = ent(k); if (!b.path) b.path = pathOf(k).map((p) => p.map(r2)); return b.path; };
  const grazeOf = (j) => { const b = ent('s:' + j), s = S[j]; if (!b.graze) b.graze = [r2(s[0]), r2(s[1]), r2(s[2]), r2(s[3])]; return b.graze; };
  function changed(rebuild) {
    for (const t of 'sbm') { const T = TAB[t]; for (const k in T) if (!Object.keys(T[k]).length) delete T[k]; }
    if (sel && kOf(sel) === 's') { if (rebuild) D.rebuild(); D.set(); }
    else if (sel && kOf(sel) === 'b') D.btRemake(iOf(sel));
    else D.mantasSet();
    dirty = JSON.stringify(TAB) !== JSON.stringify(BASE); drawAll(); info();
  }
  function fillCopies(noPick) {
    const L = FISH.get(fishSel.value) || []; copySel.textContent = '';
    L.forEach((k, i) => {
      const o = document.createElement('option'); o.value = k; const j = iOf(k);
      if (kOf(k) === 's') { const s = S[j]; o.textContent = `${typeOf(j)} ${i + 1} of ${L.length} · ${s[4]} fish · at ${Math.round(s[0])}, ${Math.round(s[2])} · ${Math.round(-s[1])} m down`; }
      else if (kOf(k) === 'b') { const b = btOf(j); o.textContent = `blacktip ${j + 1} of 5 · ${ROLE[j]}${b ? '' : ' · no room found this visit'}${j >= 3 ? ' · only on visits with ' + (j + 1) + '+' : ''}`; }
      else { const m = MANTA_C[j]; o.textContent = `manta ${j + 1} of 5 · its circle at ${Math.round(m[0])}, ${Math.round(m[2])}, ${Math.round(m[3])} m round · ${Math.round(-m[1])} m down`; }
      copySel.append(o);
    });
    if (!noPick) pick(L[0]);
  }
  fishSel.onchange = () => fillCopies();
  copySel.onchange = () => pick(copySel.value);
  // ---- the panel: its numbers
  const E = (k = sel) => {
    if (!k) return null; const i = iOf(k);
    if (kOf(k) === 's') { const M = D.E(); return M ? M.get(Math.fround(S[i][0]) * 7919 + Math.fround(S[i][2])) : null; }
    if (kOf(k) === 'm') { const M = D.MTE(); return M ? M.get(Math.fround(MANTA_C[i][0]) * 7919 + Math.fround(MANTA_C[i][2])) : null; }
    return null;
  };
  const dflt = (k = sel) => {
    const i = iOf(k);
    if (kOf(k) === 'b') { const b = btOf(i); return { speed: b ? +b.sp.toFixed(2) : 0.8, bob: [0, 0] }; }
    if (kOf(k) === 'm') { const m = MANTA_C[i]; return { speed: Math.abs(m[5]) * m[3] * 0.884, bob: [2.5, 2] }; }
    const s = S[i], R0 = s[3], sm = Math.min(1, R0 / 9); return { speed: Math.abs(s[6] * 1.9 / s[3] * (s[8] || 1)) * R0 * 0.8246, bob: [2.2 * sm, 3] };
  };
  function row(name, get, set, lo, hi, step, live = true) {
    const r = document.createElement('label'), i = document.createElement('input'), n = document.createElement('input');
    r.className = 'r'; i.type = 'range'; i.min = lo; i.max = hi; i.step = step; n.type = 'number'; n.step = step;
    const show = () => { const v = get(); i.value = v; n.value = +(+v).toFixed(3); };
    i.oninput = () => { n.value = i.value; if (live) set(+i.value); }; i.onchange = () => set(+i.value);
    n.onchange = () => { if (Number.isFinite(+n.value)) { set(+n.value); show(); } }; n.onkeydown = (e) => e.stopPropagation();
    show(); r.append(name, i, n); return r;
  }
  function build() {
    const b = $('bh-body'); b.textContent = '';
    if (!sel) return;
    const k = sel, j = iOf(k), df = dflt(k), h = (t) => { const e = document.createElement('h4'); e.textContent = t; b.append(e); }, p = (t) => { const e = document.createElement('p'); e.className = 'n'; e.textContent = t; b.append(e); };
    const avg = () => { const P = pathOf(k); return -P.reduce((a, q) => a + q[1], 0) / P.length; };
    const depthRow = () => b.append(row('Depth (m, average)', avg, (v) => { const P = ownPath(k), d = -v - (-avg()); for (const q of P) q[1] = r2(Math.min(-0.5, q[1] + d)); changed(); }, 0.5, 60, 0.1));
    const pathNote = () => p('Drag the waypoints in the view from above; double-click the line to add one, right-click one to remove it. Their depths: the view on the right.');
    const bobRows = (name, per) => {
      h(name);
      b.append(row('Height (m)', () => (got(k).bob || df.bob)[0], (v) => { const B = ent(k).bob || (ent(k).bob = df.bob.slice()); B[0] = r2(v); changed(); }, 0, 6, 0.05));
      b.append(row(per, () => (got(k).bob || df.bob)[1], (v) => { const B = ent(k).bob || (ent(k).bob = df.bob.slice()); B[1] = Math.max(0, Math.round(v)); changed(); }, 0, 12, 1));
    };
    if (kOf(k) === 'b') {
      p(`Blacktip ${j + 1}: ${ROLE[j]}.${btOf(j) ? '' : ' No room was found for it this visit: draw it a path and it will swim it.'} ${j >= 3 ? 'The game has 3 to 5 blacktips: this one only on visits with ' + (j + 1) + ' or more. ' : ''}An edited one swims its own loop, each waypoint at its own depth (no figure-eight${j === 2 ? ', no rising to the surface' : ''}); its pace still changes a little, and it still sprints now and then.`);
      h('Path'); depthRow(); pathNote();
      h('Swimming'); b.append(row('Pace (m/s)', () => got(k).speed ?? df.speed, (v) => { ent(k).speed = r2(v); changed(); }, 0.2, 2.5, 0.05));
    } else if (kOf(k) === 'm') {
      p(`Manta ${j + 1} of the 5 circles the game picks from (1 or 2 each visit). An edited one swims its own loop instead of its circle.`);
      h('Path'); depthRow(); pathNote();
      h('Swimming'); b.append(row('Speed (m/s)', () => got(k).speed ?? df.speed, (v) => { ent(k).speed = r2(v); changed(); }, 0, 4, 0.05));
      bobRows('Rising and falling', 'Rises per lap');
    } else {
      const s = S[j], sp = spOf(j);
      p(`${typeOf(j) === 'school' ? 'A big school: it swims round its path.' : 'A ' + (typeOf(j) === 'clownfish' ? 'clownfish pair at its anemone' : 'cloud over the coral') + ': it grazes round a point.'} ${sp ? `On Ultra these are ${sp.name}; on Low and High the old ${KIND[s[7]]} fish.` : `The old ${KIND[s[7]]} fish, at every detail level.`} School ${j}.`);
      h('Size');
      b.append(row('Fish in the school', () => (SCHB[j] && SCHB[j].count != null ? SCHB[j].count : s[4]), (v) => { ent(k).count = Math.max(1, Math.round(v)); changed(true); }, 1, Math.max(60, s[4] * 3), 1, false));
      b.append(row('Spread (x)', () => got(k).spread ?? 1, (v) => { ent(k).spread = v; changed(); }, 0.2, 4, 0.05));
      h(isGraze(k) ? 'Grazing point' : 'Path');
      if (isGraze(k)) {
        const g = () => got(k).graze || [s[0], s[1], s[2], s[3]];
        b.append(row('x (m)', () => g()[0], (v) => { grazeOf(j)[0] = r2(v); changed(); }, s[0] - 40, s[0] + 40, 0.1));
        b.append(row('z (m)', () => g()[2], (v) => { grazeOf(j)[2] = r2(v); changed(); }, s[2] - 40, s[2] + 40, 0.1));
        b.append(row('Depth (m, average)', () => -g()[1], (v) => { grazeOf(j)[1] = -r2(v); changed(); }, 0.5, 60, 0.1));
        b.append(row('Round (radius, m)', () => g()[3], (v) => { grazeOf(j)[3] = Math.max(0.2, r2(v)); changed(); }, 0.2, 20, 0.1));
      } else { depthRow(); pathNote(); }
      h('Swimming');
      b.append(row('Speed (m/s)', () => got(k).speed ?? df.speed, (v) => { ent(k).speed = r2(v); changed(); }, 0, 6, 0.05));
      bobRows('Bobbing up and down', 'Bobs per lap');
    }
    const kv = document.createElement('div'); kv.className = 'kv'; kv.id = 'bh-info'; b.append(kv);
    info();
  }
  const loopLen = (P) => { let L = 0; for (let i = 0; i < P.length; i++) { const a = P[i], c = P[(i + 1) % P.length]; L += Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]); } return L; };
  function info() {
    const kv = $('bh-info'); if (!kv || !sel) return;
    const e = E();
    if (kOf(sel) === 'b') { const L = loopLen(pathOf()), v = got().speed ?? dflt().speed; kv.textContent = `${got().path ? 'Its own loop' : 'Its path this visit'}: about ${L.toFixed(0)} m round, a lap in ${(L / Math.max(v, 0.01)).toFixed(0)} s at its pace.`; }
    else kv.textContent = e ? `Path ${e.L.toFixed(0)} m round: a lap in ${(e.L / Math.max(e.v, 0.01)).toFixed(0)} s, ${kOf(sel) === 'm' ? 'a rise' : 'a bob'} every ${(e.L / Math.max(e.v, 0.01) / Math.max(e.bobN, 1)).toFixed(1)} s.` : 'As in the game (unchanged).';
    say(dirty ? 'Changed: download the behaviours to keep it (else gone when the page is closed).' : 'As the default (the last download, or the game).');
  }
  function pick(k) {
    sel = k; if (fishSel.value !== nameOf(k)) { fishSel.value = nameOf(k); fillCopies(true); } copySel.value = k; build(); fitTop(); fitDep(); drawAll();
    if ($('bh-follow').checked) go();
  }
  // ---- the camera: to it, or following it
  const where = () => {
    const e = E(), t = F[TIME], i = iOf(sel);
    if (kOf(sel) === 'b') { const b = btOf(i); if (b && b.px != null) return [b.px, b.py, b.pz, 10]; const P = pathOf(); return [P[0][0], P[0][1], P[0][2], 10]; }
    if (kOf(sel) === 'm') {
      if (e) { const q = D.mantaAt(e, t, [0, 0, 0, 0, 0, 0]); return [q[0], q[1], q[2], 12]; }
      const m = MANTA_C[i], a = t * m[5] + m[4]; return [m[0] + m[3] * Math.cos(a), m[1] + 2.5 * Math.sin(2 * a + m[7]), m[2] + m[3] * 0.75 * Math.sin(a), 12];
    }
    if (e) { const q = D.fish(e, 0.5, t, [0, 0, 0, 0, 0, 0]); return [q[0], q[1], q[2], Math.max(8, S[i][3] * 0.8)]; }
    const s = S[i], ta = t * s[6] * 1.9 / s[3] * (s[8] || 1); return [s[0] + s[3] * Math.cos(ta), s[1], s[2] + s[3] * 0.6 * Math.sin(ta), Math.max(6, s[3] + 3)];
  };
  // (the camera above and to the side of it, lifted till it is clear of the rock, under the surface)
  const camFor = (x, y, z, d) => { let cy = Math.min(-0.8, y + d * 0.45); const cx = x + d * 0.75, cz = z + d * 0.55; while (cy < -0.8 && REEF.env.solid(cx, cy, cz)) cy += 0.5; return [cx, Math.min(-0.8, cy + 0.6), cz]; };
  // the 3D view in this tab: a camera orbiting a point (the school when you go to it, or following it): drag turns round
  // it, the wheel goes nearer / farther, right (or middle) drag moves the point, double-click: back to the school
  const OB = { on: false, yaw: 0.7, pit: 0.22, d: 25, t: [0, -10, 0] };
  function aimCam() {
    const cp = Math.cos(OB.pit), [tx, ty, tz] = OB.t;
    const cx = tx + OB.d * cp * Math.cos(OB.yaw), cz = tz + OB.d * cp * Math.sin(OB.yaw);
    let cy = ty + OB.d * Math.sin(OB.pit);
    for (let k = 0; k < 40 && cy < -0.6 && REEF.env.solid(cx, cy, cz); k++) cy += 0.5;   // (never inside the rock)
    lookAt(cx, Math.min(cy, -0.6), cz, tx, ty, tz);
  }
  function go() {
    if (!sel) return; if (stu) studioOn(false); if (document.pointerLockElement) document.exitPointerLock();
    const [x, y, z, d] = where(); OB.t = [x, y, z]; OB.d = Math.max(4, d * 0.9); OB.on = true; aimCam();
  }
  $('bh-go').onclick = go;
  {
    let od = null;
    const mine = (e) => SX.cur() === 'behav' && OB.on;
    canvas.addEventListener('pointerdown', (e) => { if (!mine()) return; e.stopImmediatePropagation(); e.preventDefault(); od = { b: e.button, x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); }, true);
    for (const ev of ['mousedown', 'click']) canvas.addEventListener(ev, (e) => { if (mine()) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
    canvas.addEventListener('pointermove', (e) => {
      if (!od) return;
      const dx = e.clientX - od.x, dy = e.clientY - od.y; od.x = e.clientX; od.y = e.clientY;
      if (od.b === 0 && !e.shiftKey) { OB.yaw += dx * 0.008; OB.pit = Math.max(-1.2, Math.min(1.45, OB.pit + dy * 0.006)); }
      else { const k = OB.d * 0.0016, sy = Math.sin(OB.yaw), cy = Math.cos(OB.yaw); OB.t[0] += (sy * dx) * k; OB.t[2] += (-cy * dx) * k; OB.t[1] += dy * k; $('bh-follow').checked = false; }
      aimCam();
    });
    canvas.addEventListener('pointerup', () => { od = null; });
    canvas.addEventListener('wheel', (e) => { if (!mine()) return; e.preventDefault(); e.stopImmediatePropagation(); OB.d = Math.max(0.3, Math.min(300, OB.d * Math.exp(e.deltaY * (e.shiftKey ? 0.0005 : 0.002)))); aimCam(); }, { capture: true, passive: false });
    canvas.addEventListener('dblclick', (e) => { if (!mine()) return; e.stopImmediatePropagation(); const [x, y, z] = where(); OB.t = [x, y, z]; aimCam(); }, true);
    canvas.addEventListener('contextmenu', (e) => { if (mine()) e.preventDefault(); });
  }
  // ---- reset, download
  $('bh-reset').onclick = () => { if (!sel) return; const T = TAB[kOf(sel)], i = iOf(sel), c0 = counts().join(); if (BASE[kOf(sel)][i]) T[i] = clone(BASE[kOf(sel)][i]); else delete T[i]; changed(counts().join() !== c0); build(); fitTop(); fitDep(); };
  $('bh-resetall').onclick = () => { if (!confirm('Undo every behaviour edit since the last download?')) return; setAll(BASE); changed(); build(); fitTop(); fitDep(); };
  $('bh-dl').onclick = () => {
    const out = clone(TAB), schools = {};
    for (const j in out.s) { const s = S[j], q = spOf(+j); schools[j] = { type: typeOf(+j), kind: KIND[s[7]], species: q ? q.id : null, home: [s[0], s[1], s[2]], radius: s[3], fishBefore: s[4] }; }
    const f = {
      format: 'atoll-behaviours', version: 2, made: new Date().toISOString(),
      engine: 'Atoll: Outer reef, creature-editor (behaviours: SCHB in source/src/world.js; MTB and BTB in source/src/shaders.js)',
      howToAdd: [
        'How the reef fish schools, the mantas and the blacktip reef sharks of Atoll: Outer reef swim, edited in the studio\'s Behaviours tab. The same at every detail level.',
        'To add it: replace const SCHB = {...} in source/src/world.js with code.SCHB, and const MTB = {}, BTB = {}; in source/src/shaders.js with code.MTB_BTB. Then run npm run build in source/.',
        'SCHB, by school number (the order of SCH in makeWorld: its 15 big schools, then the clouds over the coral, then the clownfish): count, path ([x, y, z] waypoints of the closed loop it swims), speed (m/s), spread (x), bob ([height m, bobs per lap]), graze ([x, y, z, radius]). schools: what each numbered school is (for checking only).',
        'MTB, by manta (its place in MANTA_C): path, speed, bob ([height, rises per lap]). BTB, by blacktip (1st: over the reef, 2nd and 3rd: round the lagoon, 4th and 5th: over the reef): path (each waypoint at its own depth), speed (its pace).',
      ],
      SCHB: out.s, MTB: out.m, BTB: out.b,
      code: { SCHB: `const SCHB = ${JSON.stringify(out.s)};`, MTB_BTB: `const MTB = ${JSON.stringify(out.m)}, BTB = ${JSON.stringify(out.b)};` }, schools,
    };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(f, null, 1)], { type: 'application/json' }));
    a.download = 'atoll-behaviours.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    BASE = clone(TAB); try { localStorage.atollBehav = JSON.stringify(BASE); } catch {}
    dirty = false; info(); say('Downloaded atoll-behaviours.json: it is the default now (Reset comes back to it).');
  };
  // ---- the two views
  const TV = { c: $('bh-top'), cx: 0, cz: 0, s: 4 }, DV = { c: $('bh-dep'), x0: 0, s: 4, y0: 0, k: 8 };
  const size = (V) => { const c = V.c, w = c.clientWidth, h = c.clientHeight, d = Math.min(1.5, devicePixelRatio || 1); if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); V.bg = null; } V.w = w; V.h = h; V.d = d; const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); return g; };
  // top: x right, z down; s pixels a metre
  const tS = (x, z) => [TV.w / 2 + (x - TV.cx) * TV.s, TV.h / 2 + (z - TV.cz) * TV.s], tM = (sx, sy) => [TV.cx + (sx - TV.w / 2) / TV.s, TV.cz + (sy - TV.h / 2) / TV.s];
  function fitTop() {
    if (!sel) return; size(TV);
    const P = pathOf(sel); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of P) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[2]); z1 = Math.max(z1, q[2]); }
    const m = 8; TV.cx = (x0 + x1) / 2; TV.cz = (z0 + z1) / 2; TV.s = Math.min((TV.w - 20) / (x1 - x0 + 2 * m), (TV.h - 30) / (z1 - z0 + 2 * m)); TV.bg = null;
  }
  // the loop drawn through the points (as main.js swims it: Catmull-Rom, closed)
  const curve = (P, per = 12) => {
    const n = P.length, out = [];
    for (let i = 0; i < n; i++) for (let k = 0; k < per; k++) {
      const u = k / per, a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], e = P[(i + 2) % n], q = [0, 0, 0];
      for (let t = 0; t < 3; t++) q[t] = 0.5 * (2 * b[t] + (-a[t] + c[t]) * u + (2 * a[t] - 5 * b[t] + 4 * c[t] - e[t]) * u * u + (-a[t] + 3 * b[t] - 3 * c[t] + e[t]) * u * u * u);
      q.i = i; out.push(q);
    }
    return out;
  };
  // the floor under the view, shaded by depth (sampled every few pixels, kept till the view moves)
  function floorBg(g) {
    if (!TV.bg) {
      const st = 5, nx = Math.ceil(TV.w / st), ny = Math.ceil(TV.h / st), cv = document.createElement('canvas'); cv.width = nx; cv.height = ny;
      const cg = cv.getContext('2d'), im = cg.createImageData(nx, ny);
      for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
        const [wx, wz] = tM(x * st + st / 2, y * st + st / 2), h = floorAt(wx, wz), d = Math.min(1, Math.max(0, -h / 45)), o = (x + y * nx) * 4;
        const sh = h > -0.3 ? [205, 190, 150] : [Math.round(150 * (1 - d) + 10 * d), Math.round(170 * (1 - d) + 40 * d), Math.round(165 * (1 - d) + 80 * d)];
        im.data[o] = sh[0]; im.data[o + 1] = sh[1]; im.data[o + 2] = sh[2]; im.data[o + 3] = 255;
      }
      cg.putImageData(im, 0, 0); TV.bg = cv;
    }
    g.imageSmoothingEnabled = true; g.drawImage(TV.bg, 0, 0, TV.w, TV.h);
  }
  let hot = null, drag = null;
  function topHandles() {
    if (!sel) return [];
    const j = iOf(sel);
    if (isGraze(sel)) {
      const g = SCHB[j]?.graze || [S[j][0], S[j][1], S[j][2], S[j][3]];
      return [{ id: 'gp', get: () => [g[0], g[2]], set: (x, z) => { const G = grazeOf(j); G[0] = r2(x); G[2] = r2(z); } }, { id: 'gr', rad: 1, get: () => [g[0] + g[3], g[2]], set: (x) => { const G = grazeOf(j); G[3] = Math.max(0.2, r2(x - G[0])); } }];
    }
    return pathOf().map((q, i) => ({ id: i, get: () => [q[0], q[2]], set: (x, z) => { const P = ownPath(); P[i][0] = r2(x); P[i][2] = r2(z); } }));
  }
  function drawTop() {
    const g = size(TV); g.fillStyle = '#0b1a24'; g.fillRect(0, 0, TV.w, TV.h);
    if (!sel) return;
    floorBg(g);
    // the other schools near, faint
    g.lineWidth = 1;
    S.forEach((s, j) => { if ('s:' + j === sel) return; const [a, b] = tS(s[0], s[2]); if (a < -60 || b < -60 || a > TV.w + 60 || b > TV.h + 60) return; g.strokeStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.ellipse(a, b, s[3] * TV.s, s[3] * 0.6 * TV.s, 0, 0, Math.PI * 2); g.stroke(); });
    const C = curve(pathOf(sel));
    g.strokeStyle = '#ffe66b'; g.lineWidth = 2; g.beginPath(); C.forEach((q, k) => { const [a, b] = tS(q[0], q[2]); k ? g.lineTo(a, b) : g.moveTo(a, b); }); g.closePath(); g.stroke();
    // which way round: an arrow a third of the way
    { const k = Math.floor(C.length / 3), a = tS(C[k][0], C[k][2]), b = tS(C[k + 1][0], C[k + 1][2]), an = Math.atan2(b[1] - a[1], b[0] - a[0]); g.fillStyle = '#ffe66b'; g.beginPath(); g.moveTo(b[0] + Math.cos(an) * 8, b[1] + Math.sin(an) * 8); g.lineTo(b[0] + Math.cos(an + 2.5) * 8, b[1] + Math.sin(an + 2.5) * 8); g.lineTo(b[0] + Math.cos(an - 2.5) * 8, b[1] + Math.sin(an - 2.5) * 8); g.fill(); }
    // its fish now (an edited school: as main.js has them)
    const e = E();
    if (kOf(sel) !== 's') { const [x, , z] = where(), [a, b] = tS(x, z); g.fillStyle = '#fff'; g.beginPath(); g.arc(a, b, 5, 0, Math.PI * 2); g.fill(); }
    else if (e) { g.fillStyle = 'rgba(255,255,255,.8)'; for (let k = 0; k < 60; k++) { const q = D.fish(e, (k * 0.618034) % 1, F[TIME], [0, 0, 0, 0, 0, 0]), [a, b] = tS(q[0], q[2]); g.fillRect(a - 1, b - 1, 2, 2); } }
    for (const h of topHandles()) {
      const [a, b] = tS(...h.get()); g.fillStyle = h === hot || (drag && drag.h.id === h.id) ? '#fff' : h.rad ? '#ff9c6b' : '#ffe66b';
      if (h.rad) { g.beginPath(); g.arc(a, b, 5, 0, Math.PI * 2); g.fill(); } else g.fillRect(a - 4, b - 4, 8, 8);
      if (!isGraze(sel)) { g.fillStyle = '#03222d'; g.font = '9px system-ui'; g.fillText(h.id + 1, a - 3, b + 3); }
    }
    // the camera, where you are
    { const [a, b] = tS(F[CX], F[CZ]); g.strokeStyle = '#4fb3e8'; g.beginPath(); g.arc(a, b, 4, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.moveTo(a, b); g.lineTo(a + F[FX] * 14, b + F[FZ] * 14); g.stroke(); }
    $('bh-tl').textContent = `From above · ${isGraze(sel) ? 'drag the grazing point, the orange dot sizes its round' : 'drag the waypoints · double-click the line: add one · right-click one: remove it'} · wheel: zoom, right-drag: pan · ${(10 * TV.s).toFixed(0)} px = 10 m`;
  }
  // depth: along the path (m) right, depth down
  function depthData() {
    const P = pathOf(sel), C = curve(P, 16), L = [0];
    for (let k = 1; k <= C.length; k++) { const a = C[k - 1], b = C[k % C.length]; L.push(L[k - 1] + Math.hypot(b[0] - a[0], b[2] - a[2])); }
    return { P, C, L, at: P.map((_, i) => L[C.findIndex((q) => q.i === i)]) };
  }
  const dS = (d, y) => [10 + d * DV.s, 18 + (DV.y0 - y) * DV.k], dM = (sx, sy) => [(sx - 10) / DV.s, DV.y0 - (sy - 18) / DV.k];
  function fitDep() {
    if (!sel) return; size(DV);
    const { C, L } = depthData(); let lo = 0; for (const q of C) lo = Math.min(lo, q[1] - 3, floorAt(q[0], q[2]) - 1);
    DV.s = (DV.w - 20) / Math.max(L[L.length - 1], 1); DV.y0 = 1.5; DV.k = (DV.h - 30) / (DV.y0 - lo);
  }
  function depHandles() {
    if (!sel) return [];
    const j = iOf(sel), dd = depthData();
    if (isGraze(sel)) { const g = SCHB[j]?.graze || [S[j][0], S[j][1], S[j][2], S[j][3]]; return dd.P.map((q, i) => ({ id: i, get: () => [dd.at[i], g[1]], set: (d, y) => { grazeOf(j)[1] = r2(Math.min(-0.3, y)); } })); }
    return dd.P.map((q, i) => ({ id: i, get: () => [dd.at[i], q[1]], set: (d, y) => { ownPath()[i][1] = r2(Math.min(-0.3, y)); } }));
  }
  function drawDep() {
    const g = size(DV); g.fillStyle = '#0b1a24'; g.fillRect(0, 0, DV.w, DV.h);
    if (!sel) return;
    const { C, L } = depthData(), Lt = L[L.length - 1], e = E(), bob = e ? e.bobA : (got().bob || dflt().bob)[0];
    // the surface
    g.strokeStyle = '#4fb3e8'; g.lineWidth = 1.5; g.beginPath(); { const [a, b] = dS(0, 0), [c] = dS(Lt, 0); g.moveTo(a, b); g.lineTo(c, b); } g.stroke();
    // the bottom under the path
    g.beginPath(); C.forEach((q, k) => { const [a, b] = dS(L[k], floorAt(q[0], q[2])); k ? g.lineTo(a, b) : g.moveTo(a, b); });
    { const [a, b] = dS(Lt, floorAt(C[0][0], C[0][2])); g.lineTo(a, b); g.lineTo(a, DV.h); g.lineTo(10, DV.h); }
    g.closePath(); g.fillStyle = 'rgba(205,190,150,.35)'; g.fill(); g.strokeStyle = '#cdbe96'; g.stroke();
    // the path's depth, and the band its bobbing sweeps
    const ys = C.map((q) => q[1]);
    g.fillStyle = 'rgba(255,230,107,.12)'; g.beginPath(); C.forEach((q, k) => { const [a, b] = dS(L[k], ys[k] + bob); k ? g.lineTo(a, b) : g.moveTo(a, b); }); for (let k = C.length - 1; k >= 0; k--) { const [a, b] = dS(L[k], ys[k] - bob); g.lineTo(a, b); } g.fill();
    g.strokeStyle = '#ffe66b'; g.lineWidth = 2; g.beginPath(); C.forEach((q, k) => { const [a, b] = dS(L[k], q[1]); k ? g.lineTo(a, b) : g.moveTo(a, b); }); { const [a, b] = dS(Lt, C[0][1]); g.lineTo(a, b); } g.stroke();
    for (const h of depHandles()) { const [a, b] = dS(...h.get()); g.fillStyle = h === hotD ? '#fff' : '#ffe66b'; g.fillRect(a - 4, b - 4, 8, 8); if (!isGraze(sel)) { g.fillStyle = '#03222d'; g.font = '9px system-ui'; g.fillText(h.id + 1, a - 3, b + 3); } }
    g.fillStyle = 'rgba(255,255,255,.45)'; g.font = '10px system-ui';
    for (let y = 0; y > DV.y0 - DV.h / DV.k; y -= 5) { const [, b] = dS(0, y); g.fillText(`${-y} m`, DV.w - 34, b + 3); }
    $('bh-dl2').textContent = `Depth along the path (${Lt.toFixed(0)} m round): the surface, the bottom under it, the bobbing band · drag a waypoint up or down`;
  }
  let hotD = null;
  const drawAll = () => { if (SX.cur() !== 'behav') return; drawTop(); drawDep(); };
  // ---- pointer: drag points, add, remove, pan, zoom
  const pos = (e, c) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const nearest = (H, sx, sy, toS) => { let b = null, bd = 10; for (const h of H) { const [a, c] = toS(...h.get()), d = Math.hypot(a - sx, c - sy); if (d < bd) { bd = d; b = h; } } return b; };
  TV.c.addEventListener('contextmenu', (e) => e.preventDefault()); DV.c.addEventListener('contextmenu', (e) => e.preventDefault());
  TV.c.addEventListener('pointerdown', (e) => {
    const [sx, sy] = pos(e, TV.c), h = nearest(topHandles(), sx, sy, tS);
    if (e.button === 2 && h && !isGraze(sel) && !h.rad) { const P = ownPath(sel); if (P.length > 3) { P.splice(h.id, 1); changed(); } return; }
    if (e.button === 0 && h) { drag = { h, V: 'top' }; TV.c.setPointerCapture(e.pointerId); return; }
    drag = { pan: true, sx, sy, cx: TV.cx, cz: TV.cz, V: 'top' }; TV.c.setPointerCapture(e.pointerId);
  });
  TV.c.addEventListener('pointermove', (e) => {
    const [sx, sy] = pos(e, TV.c);
    if (!drag) { const h = nearest(topHandles(), sx, sy, tS); if (h?.id !== hot?.id) { hot = h; drawTop(); } return; }
    if (drag.pan) { TV.cx = drag.cx - (sx - drag.sx) / TV.s; TV.cz = drag.cz - (sy - drag.sy) / TV.s; TV.bg = null; drawTop(); return; }
    drag.h.set(...tM(sx, sy)); D.set(); drawAll(); drag.moved = true;
  });
  TV.c.addEventListener('pointerup', () => { if (drag && drag.moved) changed(); drag = null; });
  TV.c.addEventListener('wheel', (e) => { e.preventDefault(); const [sx, sy] = pos(e, TV.c), [x, z] = tM(sx, sy); TV.s *= Math.exp(-e.deltaY * 0.0015); TV.cx = x - (sx - TV.w / 2) / TV.s; TV.cz = z - (sy - TV.h / 2) / TV.s; TV.bg = null; drawTop(); }, { passive: false });
  TV.c.addEventListener('dblclick', (e) => {
    if (!sel || isGraze(sel)) return;
    const [sx, sy] = pos(e, TV.c), P = pathOf(sel), C = curve(P); let bi = -1, bd = 14;
    C.forEach((q) => { const [a, b] = tS(q[0], q[2]), d = Math.hypot(a - sx, b - sy); if (d < bd) { bd = d; bi = q.i; } });
    if (bi < 0) return;
    const Q = ownPath(sel), a = Q[bi], c = Q[(bi + 1) % Q.length], [x, z] = tM(sx, sy);
    Q.splice(bi + 1, 0, [r2(x), r2((a[1] + c[1]) / 2), r2(z)]); changed(); fitDep(); drawAll();
  });
  DV.c.addEventListener('pointerdown', (e) => { const [sx, sy] = pos(e, DV.c), h = nearest(depHandles(), sx, sy, dS); if (h) { drag = { h, V: 'dep' }; DV.c.setPointerCapture(e.pointerId); } });
  DV.c.addEventListener('pointermove', (e) => {
    const [sx, sy] = pos(e, DV.c);
    if (!drag) { const h = nearest(depHandles(), sx, sy, dS); if (h?.id !== hotD?.id) { hotD = h; drawDep(); } return; }
    drag.h.set(...dM(sx, sy)); D.set(); drawAll(); drag.moved = true;
  });
  DV.c.addEventListener('pointerup', () => { if (drag && drag.moved) { changed(); build(); } drag = null; });
  // the bar between the views
  { const gb = $('bh-g'); let st = null; gb.addEventListener('pointerdown', (e) => { st = { x: e.clientX, w: DV.c.parentElement.clientWidth }; gb.setPointerCapture(e.pointerId); }); gb.addEventListener('pointermove', (e) => { if (!st) return; box.style.setProperty('--bhw', Math.max(120, st.w - (e.clientX - st.x)) + 'px'); drawAll(); }); gb.addEventListener('pointerup', () => { st = null; fitDep(); drawAll(); }); }
  // live: the fish dots and the camera move; following
  let started = false;
  const tick = () => {
    requestAnimationFrame(tick);
    if (SX.cur() !== 'behav' || !sel) return;
    if ($('bh-follow').checked) { if (!OB.on) go(); const [x, y, z] = where(); OB.t = [x, y, z]; }
    if (OB.on) aimCam();
    drawTop();
  };
  requestAnimationFrame(tick);
  addEventListener('resize', () => { fitTop(); fitDep(); drawAll(); });
  const resized0 = SX.resized; SX.resized = () => { resized0(); if (SX.cur() === 'behav') { fitTop(); fitDep(); drawAll(); } };
  SX.onShow('behav', () => { if (!started) { started = true; fishSel.value = fishOrder[2]; fillCopies(); go(); } else { if (OB.on && stu) studioOn(false); fitTop(); fitDep(); drawAll(); } });
  // (another tab: its own camera again)
  for (const t of ['editor', 'viewer', 'sound']) SX.onShow(t, () => { OB.on = false; });
  self.BHDEV = { pick, sel: () => sel, topHandles, depHandles, tS, dS, TV, DV, go, E }; // (for tests)
}
