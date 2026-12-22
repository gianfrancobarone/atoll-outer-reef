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
<div class="bar"><button class="b" id="bh-go">Go there</button><label style="display:flex;gap:4px;align-items:center"><input type="checkbox" id="bh-follow">Follow it</label><label style="display:flex;gap:4px;align-items:center" title="Swim yourself, as in the game: click the view, then the mouse to look, W A S D to swim, Shift faster; Esc lets go of the mouse. Go there puts you beside the school, facing it"><input type="checkbox" id="bh-swim">Swim</label>
<button class="b" id="bh-add" title="Add a fish where you are looking: you choose which, then move and edit it">Add fish</button><button class="b" id="bh-clone" title="A copy of this school beside it, to move and edit">Clone</button><button class="b" id="bh-del" title="Remove this one (one added here: a copy or a fish added)">Delete</button><button class="b" id="bh-hide" title="Take this school out (0 fish), or bring it back">Hide</button>
<label style="display:flex;gap:4px;align-items:center" title="Which creatures are there at this hour (their hours): the others are taken out of the scene, still listed (the light stays as it is)">Show at <select id="bh-hour"><option value="12">Day (12:00)</option><option value="0">Night (00:00)</option><option value="6">Dawn (06:00)</option><option value="18">Dusk (18:00)</option></select></label>
<button class="b" id="bh-reset">Reset this one</button><button class="b" id="bh-resetall">Reset all</button><button class="b" id="bh-game">Start from the game</button><button class="b" id="bh-mine">Load my last download</button><button class="b" id="bh-dl">Download behaviours</button></div>
<div class="scroll" id="bh-body"></div>
<div class="bar" style="border-top:1px solid #1d3442;border-bottom:0"><span id="bh-status" style="color:#9fb6c2;font-size:12px"></span></div>`;
  const box = document.createElement('div'); box.id = 'bh2';
  box.innerHTML = `<div class="cv"><canvas id="bh-top"></canvas><div class="lb" id="bh-tl"></div></div><div class="sxg" id="bh-g"></div><div class="cv"><canvas id="bh-dep"></canvas><div class="lb" id="bh-dl2"></div></div>`;
  SX.two.append(box);
  const say = (t) => ($('bh-status').textContent = t);
  const S = Wd.sch, D = self.SCHDEV, clone = (o) => JSON.parse(JSON.stringify(o));
  const KIND = ['silver', 'yellow', 'orange', 'blue', 'banded', 'blue and yellow', 'clownfish'];
  // (a copy (Clone; SCHX in world.js) is one of the schools after the game's own, Wd.nSch0 on; of: the school it copies)
  const N0 = Wd.nSch0 ?? S.length, isCopy = (j) => j >= N0, srcOf = (j) => S[j].of ?? j;
  // (1.6: the schools added here (SCHX: Clone and Add fish) carry their behaviour with them in the file (b), each with
  // its fixed id; here it is in SCHB at its number, as the game has it once built)
  for (const c of self.SCHDEV.schx) delete c.b;
  const xOf = (j) => (j >= N0 ? D.schx[j - N0] : null), spById = (id) => REEF_SPECIES.find((q) => q.id === id) || null;
  // each added one's key (id): a counter, as a database's: always one more than the highest ever given (the game's
  // SCHX_NEXT, the files loaded, and this browser's own: never lower), so a deleted one's number is never given again
  let NEXT = Math.max(typeof SCHX_NEXT === 'number' ? SCHX_NEXT : 1000, 1000);
  try { NEXT = Math.max(NEXT, +localStorage.atollBehavNext || 0); } catch {}
  const seen = (X) => { for (const c of X || []) if (Number.isInteger(c.id)) NEXT = Math.max(NEXT, c.id + 1); };
  const newId = () => { const id = NEXT++; try { localStorage.atollBehavNext = NEXT; } catch {} return id; };
  const keyOf = (j) => (xOf(j) ? xOf(j).id : j);   // (a game's own school: its number)
  const typeOf = (j) => { const o = srcOf(j); return o < 15 ? 'school' : S[o][7] === 6 ? 'clownfish' : 'cloud'; };
  // the species that takes a school over on Ultra (as REEF's rules: by its home point, else by its kind and size)
  const spOf = (j) => {
    if (S[j].sp != null) return spById(S[j].sp); if (S[srcOf(j)].sp != null) return spById(S[srcOf(j)].sp);   // (a fish added anew: its own species)
    const s = S[srcOf(j)], R = REEF_SPECIES.filter((q) => !q.variantOf), at = R.find((q) => (q.old || []).some((o) => o.at && Math.abs(o.at[0] - s[0]) < 0.6 && Math.abs(o.at[1] - s[2]) < 0.6));
    return at || R.find((q) => (q.old || []).some((o) => o.kind === s[7] && !(o.small && s[3] >= 8) && !(o.big && s[3] < 8))) || null;
  };
  const schName = (j) => { const q = spOf(j); if (S[j].ultra) return (q ? q.name : 'Fish') + ' · on Ultra only'; return (q ? q.name + ' · ' : '') + KIND[S[j][7]] + (q ? ' on Low / High' : ''); };
  // what is edited: a key, 's:<school>', 'b:<blacktip>' or 'm:<manta>'; their tables (SCHB world.js, BTB and MTB shaders.js)
  // (and 'g:0' the grey reef shark's own route, GRB; 'r:<name>' the rules of a swimmer that comes by wherever you are:
  // the sardines and the dolphins (RULES), the whales and the marlin (their rows of BIGS))
  for (const n of ['whale', 'marlin']) D.rules[n] = D.rules[n] || {};   // (their hours and names: RULES, shaders.js)
  const TAB = { d: D.dens, x: D.schx, s: SCHB, b: D.btb, m: D.mtb, g: { 0: D.grb }, r: { sardines: D.rules.sardines, dolphins: D.rules.dolphins, dragonfish: D.rules.dragonfish, lanternfish: D.rules.lanternfish, jellies: D.rules.jellies, whale: D.rules.whale, marlin: D.rules.marlin, bigs: BIGS } }, kOf = (k) => k[0], iOf = (k) => +k.slice(2), rOf = (k) => k.slice(2);
  const BTN = 'Blacktip reef shark', MAN = 'Manta ray', GRY = 'Grey reef shark', WHN = 'Humpback whale (cow and calf)', MAR = 'Blue marlin', DLN = 'Spinner dolphins', SAR = 'Sardines', DRG = 'Dragonfish (the deep)', LAN = 'Lanternfish (the deep)', JLY = 'Crystal jellies';
  const RNAME = { whale: WHN, marlin: MAR, sardines: SAR, dolphins: DLN, dragonfish: DRG, lanternfish: LAN, jellies: JLY }, RN = ['sardines', 'dolphins', 'dragonfish', 'lanternfish', 'jellies', 'whale', 'marlin'];
  const denName = (d) => `${(DEN_KINDS[d.kind] || { name: 'Creature' }).name} · in its den`;
  const nameOf = (k) => (kOf(k) === 'd' ? denName(D.dens[iOf(k)] || {}) : kOf(k) === 's' ? schName(iOf(k)) : kOf(k) === 'b' ? BTN : kOf(k) === 'm' ? MAN : kOf(k) === 'g' ? GRY : RNAME[rOf(k)]);
  const BI = { whale: WHALE_I, marlin: MARLIN_I, grey: GREY_I }, CALF = BIGS.findIndex((b) => b[11] === WHALE_I);
  const ROLE = ['a circle and its figure-eight over the reef', 'round the lagoon', 'round the lagoon, the other way, rising to the surface now and then', 'a circle and its figure-eight over the reef', 'a circle and its figure-eight over the reef'];
  // fish -> what of it can be edited
  const FISH = new Map();
  const schoolsMenu = () => { for (const [n, L] of FISH) if (L[0] && L[0][0] === 's') FISH.delete(n); S.forEach((s, j) => { const n = schName(j); if (!FISH.has(n)) FISH.set(n, []); FISH.get(n).push('s:' + j); }); };
  schoolsMenu();
  FISH.set(BTN, [0, 1, 2, 3, 4].map((i) => 'b:' + i)); FISH.set(MAN, MANTA_C.map((_, i) => 'm:' + i));
  FISH.set(GRY, ['g:0']); FISH.set(WHN, ['r:whale']); FISH.set(MAR, ['r:marlin']); FISH.set(DLN, ['r:dolphins']); FISH.set(SAR, ['r:sardines']); FISH.set(DRG, ['r:dragonfish']); FISH.set(LAN, ['r:lanternfish']); FISH.set(JLY, ['r:jellies']);
  // (1.6) the dens (DENS, world.js): 'd:<its place in DENS>', grouped by kind
  function denMenu() { for (const [n, L] of [...FISH]) if (L[0] && L[0][0] === 'd') FISH.delete(n); D.dens.forEach((d, i) => { const n = denName(d); if (!FISH.has(n)) FISH.set(n, []); FISH.get(n).push('d:' + i); }); }
  denMenu();
  const fishSel = $('bh-fish'), copySel = $('bh-copy');
  const TOPN = [BTN, MAN, GRY, WHN, MAR, DLN, SAR, JLY, LAN, DRG]; let fishOrder = [];
  const fishMenu = () => { const v = fishSel.value; fishOrder = [...TOPN, ...[...FISH.keys()].filter((n) => !TOPN.includes(n)).sort()]; fishSel.textContent = ''; for (const n of fishOrder) { const o = document.createElement('option'); o.value = n; o.textContent = `${n} (${FISH.get(n).length})`; fishSel.append(o); } if (v) fishSel.value = v; };
  fishMenu();
  // the default: what was last downloaded (this browser), else as the game has it
  const R0 = () => ({ sardines: {}, dolphins: {}, dragonfish: {}, lanternfish: {}, jellies: {}, whale: {}, marlin: {}, bigs: clone(BIGS) });
  // (as the game has it: its own tables, the blacktips' fixed paths among them)
  const GAME = { d: clone(D.dens), x: clone(D.schx), s: clone(SCHB), b: clone(D.btb), m: clone(D.mtb), g: { 0: clone(D.grb) }, r: { ...R0(), sardines: clone(D.rules.sardines), dolphins: clone(D.rules.dolphins), dragonfish: clone(D.rules.dragonfish), lanternfish: clone(D.rules.lanternfish), jellies: clone(D.rules.jellies), whale: clone(D.rules.whale), marlin: clone(D.rules.marlin) } };
  // Your last download is kept in the browser and the studio opens with it, but only while the game is still the one
  // it was made from (gameKey: a fingerprint of the game's own tables, kept with it). Once the game has changed (your
  // download added to it, or other changes since), it opens with the game as it is now, so an older download can never
  // bring back values the game has since changed; the saved one can still be loaded (Load my last download).
  const hashS = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
  const gameKey = hashS(JSON.stringify(GAME));
  const fromSaved = (o) => ({ d: o.d || clone(GAME.d), x: o.x || [], s: o.s || {}, b: Object.keys(o.b || {}).length ? o.b : clone(GAME.b), m: o.m || {}, g: o.g || { 0: {} }, r: { ...R0(), ...(o.r || {}) } });
  let BASE = clone(GAME), SAVED = null, savedOld = false;
  try {
    SAVED = JSON.parse(localStorage.atollBehav || 'null');
    if (SAVED && localStorage.atollBehavGame === gameKey) BASE = fromSaved(SAVED); else if (SAVED) savedOld = true;
  } catch {}
  // (the copies as listed: rows for them after the game's own schools, their fish made on the next rebuild)
  const setCopies = (X) => {
    S.length = N0; Wd.schR.length = N0; D.schx.length = 0;
    const X2 = clone(X || []).filter((c) => c.sp != null ? !!spById(c.sp) : !!S[c.of] && c.of < N0); for (const c of X2) delete c.b;
    seen(X2); for (const c of X2) if (!Number.isInteger(c.id)) c.id = newId();   // (an older file's ids: numbers from the counter)
    schAdd(S, N0, X2, {}); for (const c of X2) { D.schx.push(c); Wd.schR.push([0, 0]); }   // (schAdd, world.js)
  };
  const counts = () => S.map((s, j) => (SCHB[j] && SCHB[j].count != null ? SCHB[j].count : s[4]));
  const setAll = (o) => {
    // (a file's added schools carry their behaviour (b): here it goes in SCHB at their number)
    const s2 = clone(o.s || {}); (o.x || []).forEach((c, i) => { if (c.b) s2[N0 + i] = clone(c.b); });
    const strip = (X) => JSON.stringify((X || []).map((c) => { const d = { ...c }; delete d.b; return d; }));
    const x0 = JSON.stringify(D.schx), xs = strip(o.x) !== x0; if (xs) setCopies(o.x);
    const c0 = xs ? '' : counts().join(), b0 = JSON.stringify(D.btb);
    for (const t of 'sbm') { const T = TAB[t]; for (const k in T) delete T[k]; Object.assign(T, clone(t === 's' ? s2 : o[t] || {})); }
    for (const k in D.grb) delete D.grb[k]; Object.assign(D.grb, clone((o.g || {})[0] || {}));
    for (const n of RN) { const T = D.rules[n]; for (const k in T) delete T[k]; Object.assign(T, clone((o.r || {})[n] || {})); }
    ((o.r || {}).bigs || []).forEach((row, i) => { if (BIGS[i]) row.forEach((v, c) => (BIGS[i][c] = v)); });
    schMigrate(S); D.rebuild(); D.set(); D.mantasSet(); // (old saves: their mode, world.js; the fish where their schools are now)
    if (xs) { schoolsMenu(); fishMenu(); }
    if (JSON.stringify(D.btb) !== b0) for (let i = 0; i < 5; i++) D.btRemake(i);
    // (the dens: as listed, each with its key)
    const dd = clone(o.d || []).filter((d) => DEN_KINDS[d.kind]); seen(dd); for (const d of dd) if (!Number.isInteger(d.id)) d.id = newId();
    if (JSON.stringify(dd) !== JSON.stringify(D.dens)) { D.dens.length = 0; D.dens.push(...dd); if (typeof denMenu === 'function') { denMenu(); fishMenu(); } }
  };
  setAll(BASE);
  let sel = null, dirty = false;
  const ent = (k = sel) => { if (kOf(k) === 'r') return TAB.r[rOf(k)]; const T = TAB[kOf(k)], i = iOf(k); return T[i] || (T[i] = {}); };
  const got = (k = sel) => (kOf(k) === 'r' ? TAB.r[rOf(k)] || {} : TAB[kOf(k)][iOf(k)] || {});
  // the grey reef shark's loop to start from: round the atoll by the reef's edge (170 m from its centre), 3 m over the bottom
  const greyDefault = () => { const P = []; for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, x = 170 * Math.cos(a), z = 170 * Math.sin(a); P.push([r2(x), r2(Math.min(-4, floorAt(x, z) + 3)), r2(z)]); } return P; };
  // (a school swimming its own way, round its spot (graze mode), not its path: schMode, world.js)
  const isGraze = (k = sel) => kOf(k) === 's' && schMode(got(k)) === 'graze';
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
    return kOf(k) === 's' ? D.loop(S[i], b.graze) : kOf(k) === 'b' ? btDefault(i) : kOf(k) === 'g' ? greyDefault() : D.mantaLoop(MANTA_C[i]);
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
  // (swimming its own path from now on: the points the views show, to start from; the 1st blacktip keeps its
  // figure-eight as its second path)
  const ownPath = (k = sel) => { const b = ent(k); if (!b.path) { b.path = pathOf(k).map((p) => p.map(r2)); const e8 = eightOf(k); if (e8 && !b.path2) { b.path2 = e8; b.swap ??= 0.3; } } return b.path; };
  // ---- a second path (green): the 1st blacktip's figure-eight as it is this visit, or one it is given; where the two
  // meet it may switch, by the chance swap. two: the second is the one being edited
  let two = false, selW = -1; // (selW: the waypoint clicked, on the path being edited)
  const has2 = (k = sel) => !!k && ('bmg'.includes(kOf(k)) || (kOf(k) === 's' && !isGraze(k)));
  const eightOf = (k) => { if (kOf(k) !== 'b') return null; const b = btOf(iOf(k)); if (!b || b.ed || !b.X) return null; const P = []; for (let q = 0; q < 12; q++) { const i = Math.round(q * (b.nX - 1) / 12); P.push([r2(b.X[i * 2]), r2(b.y), r2(b.X[i * 2 + 1])]); } return P; };
  const p2Of = (k = sel) => { const b = got(k); return b.path2 && b.path2.length >= 3 ? b.path2 : eightOf(k); };
  const swapOf = (k = sel) => got(k).swap ?? 0.3;
  // (a new second path: a loop half the size of the first, touching it at its first waypoint, out to the side)
  const ownPath2 = (k = sel) => {
    const b = ent(k);
    if (!b.path2) {
      const e8 = eightOf(k);
      if (e8) b.path2 = e8;
      else {
        const P = pathOf(k), c = P.reduce((a, q) => [a[0] + q[0] / P.length, a[1] + q[2] / P.length], [0, 0]), p0 = P[0];
        let dx = p0[0] - c[0], dz = p0[2] - c[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        const R = Math.max(4, Math.min(25, loopLen(P) / 12)), cx = p0[0] + dx * R, cz = p0[2] + dz * R, a0 = Math.atan2(-dz, -dx);
        b.path2 = []; for (let q = 0; q < 10; q++) { const a = a0 + q / 10 * Math.PI * 2; b.path2.push([r2(cx + R * Math.cos(a)), r2(p0[1]), r2(cz + R * Math.sin(a))]); }
      }
      b.swap ??= 0.3; if (!b.path) ownPath(k);
    }
    return b.path2;
  };
  const act = (k = sel) => (two && p2Of(k) ? p2Of(k) : pathOf(k));
  const ownAct = (k = sel) => (two ? ownPath2(k) : ownPath(k));
  const colA = () => (two ? '#6bff8f' : '#ffe66b');
  // where the two meet (the closest points of the two lines) and how far apart they are there
  const meet = () => {
    const A = curve(pathOf(), 10), B = curve(p2Of(), 10); let bd = 1e18, a = null, c = null;
    for (const p of A) for (const q of B) { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; if (d < bd) { bd = d; a = p; c = q; } }
    return a ? { a, c, gap: Math.sqrt(bd) } : { a: [0, 0, 0], c: [0, 0, 0], gap: 1e9 };
  };
  const grazeOf = (j) => { const b = ent('s:' + j), s = S[j], q = spOf(j); if (!b.graze) b.graze = [r2(s[0]), r2(q && q.oldY != null && !q.origMotion ? q.oldY : s[1]), r2(s[2]), r2(s[3])]; return b.graze; };
  const changedLive = () => { if (!sel) return; if (kOf(sel) === 's') D.set(); else if (kOf(sel) === 'm') D.mantasSet(); };
  // (rebuild: the school's fish made again, at its spot: a moment after the last change, not at every step of a slider)
  let rbT = 0;
  function changed(rebuild) {
    for (const t of 'sbm') { const T = TAB[t]; for (const k in T) if (!Object.keys(T[k]).length) delete T[k]; }
    if (sel && kOf(sel) === 's') { if (rebuild) { clearTimeout(rbT); rbT = setTimeout(() => { D.rebuild(); D.set(); drawAll(); }, 180); } D.set(); }
    else if (sel && kOf(sel) === 'b') D.btRemake(iOf(sel));
    else if (sel && kOf(sel) === 'm') D.mantasSet();
    dirty = JSON.stringify(TAB) !== JSON.stringify(BASE); drawAll(); info();
  }
  // ---- (1.6) names, fixed ids, hours
  // a name of your own for any of them: an added school's in its SCHX entry, any other's in its entry (SCHB, BTB, MTB,
  // GRB, RULES); the game goes by neither
  const nmOf = (k) => (kOf(k) === 's' && xOf(iOf(k)) ? xOf(iOf(k)).name || '' : got(k).name || '');
  const nmSet = (k, v) => { v = v.trim(); if (kOf(k) === 's' && xOf(iOf(k))) { if (v) xOf(iOf(k)).name = v; else delete xOf(iOf(k)).name; } else { const e = ent(k); if (v) e.name = v; else delete e.name; } changed(); fillCopies(true); copySel.value = k; };
  // hours: 24 characters '1' / '0' from midnight (none: always); the quick ones
  const HQ = { Day: [8, 17], 'Dawn & dusk': [[5, 7], [18, 20]], Night: [[21, 23], [0, 4]] };
  const hrsOf = (k) => { const h = got(k).hours; return typeof h === 'string' && h.length === 24 ? h : '1'.repeat(24); };
  const hrsSet = (k, h) => {
    const e = ent(k); if (h === '1'.repeat(24)) delete e.hours; else e.hours = h;
    if (kOf(k) === 's') changed(true); else changed();
    fillCopies(true); copySel.value = k;
  };
  const hrsRange = (R) => { const a = Array(24).fill('0'); for (const [x, y] of Array.isArray(R[0]) ? R : [R]) for (let h = x; h <= y; h++) a[h] = '1'; return a.join(''); };
  function hoursUI(b, k) {
    const h4 = document.createElement('h4'); h4.textContent = 'When it is there (hours)'; b.append(h4);
    const bar = document.createElement('div'); bar.className = 'bar'; bar.style.padding = '4px 0'; bar.style.border = '0'; bar.style.flexWrap = 'wrap';
    const btn = (t, f) => { const e = document.createElement('button'); e.className = 'b'; e.textContent = t; e.onclick = f; bar.append(e); };
    btn('Always', () => { hrsSet(k, '1'.repeat(24)); build(); });
    for (const n in HQ) btn('Only ' + n.toLowerCase(), () => { hrsSet(k, hrsRange(HQ[n])); build(); });
    b.append(bar);
    const row = document.createElement('div'); row.style.cssText = 'display:grid;grid-template-columns:repeat(24,1fr);gap:1px;user-select:none;touch-action:none;margin:2px 0';
    let paint = null; const cells = [];
    const show = () => { const h = hrsOf(k); cells.forEach((c, i) => { c.style.background = h[i] === '1' ? '#2f8f6f' : '#1a2a33'; c.style.outline = i === SIMHOUR ? '2px solid #ffe66b' : ''; }); };
    for (let i = 0; i < 24; i++) {
      const c = document.createElement('div'); c.style.cssText = 'height:22px;font:9px system-ui;color:#cfe;display:flex;align-items:center;justify-content:center;cursor:pointer;border-radius:2px';
      c.textContent = i; c.title = `${i}:00-${i + 1}:00`;
      const put = () => { const a = hrsOf(k).split(''); a[i] = paint; hrsSet(k, a.join('')); show(); };
      c.onpointerdown = (e) => { e.preventDefault(); paint = hrsOf(k)[i] === '1' ? '0' : '1'; put(); window.addEventListener('pointerup', () => (paint = null), { once: true }); };
      c.onpointerenter = () => { if (paint) put(); };
      cells.push(c); row.append(c);
    }
    b.append(row); show();
    const p = document.createElement('p'); p.className = 'n';
    p.textContent = 'Click or drag across the hours it is there (green). The game\'s day is noon and its night midnight (dawn about 6 and dusk about 18, when they come); at other hours it is not in the sea at all. Show at (above) previews an hour here.' + (kOf(k) === 'b' ? ' (A blacktip\'s hours: from the next visit, the page loaded again.)' : '');
    b.append(p);
  }
  // ---- (1.6) a den: its panel, its views. Its mouth (where on the rock), the way it faces (round and up), the
  // creature's length; how much of it is out at rest, how near a diver may come before it draws back, how long it waits
  // before coming out again (its kind's, unless set here)
  // (the rock's outward normal at a point: from which of the points round it are rock)
  const rockN = (p) => { let n = [0, 0, 0]; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { if (!a && !b && !c) continue; const l = Math.hypot(a, b, c); if (REEF.env.solid(p[0] + a * 0.4 / l, p[1] + b * 0.4 / l, p[2] + c * 0.4 / l)) { n[0] -= a / l; n[1] -= b / l; n[2] -= c / l; } } const l = Math.hypot(...n); return l > 1e-6 ? n.map((v) => v / l) : [0, 1, 0]; };
  // its rocks' unit (m), as the game has it (denCave, main.js)
  const denU = (d) => { const K = DEN_KINDS[d.kind] || { len: 2, spec: {} }; return (d.len || K.len) * (K.spec.cave ? K.spec.cave.size : 0.85) * (d.cave ?? 1); };
  // (put it on the rock: its rock set down on the rock under it, level, sunk in a little; the way it faces kept)
  const denSnap = (d) => {
    const U = denU(d), yw = d.dir[0] * Math.PI / 180, cx = d.at[0] - Math.cos(yw) * 0.5 * U, cz = d.at[2] - Math.sin(yw) * 0.5 * U;
    for (let y = d.at[1] + U * 1.5; y > d.at[1] - U * 4; y -= 0.05) if (REEF.env.solid(cx, y, cz)) { d.at[1] = r2(y + 0.36 * U); d.dir[1] = 0; return true; }
    return false;
  };
  // (a den where you are looking: its rock on the rock straight ahead of the view, level, its mouth towards you)
  const denAt = (d, P) => { const U = denU(d), yw = Math.atan2(F[CZ] - P[2], F[CX] - P[0]); d.at = [r2(P[0] + Math.cos(yw) * 0.15 * U), r2(P[1] + 0.36 * U), r2(P[2] + Math.sin(yw) * 0.15 * U)]; d.dir = [Math.round(yw * 180 / Math.PI), 0]; };
  function denPanel(b, k, h, p) {
    const d = got(k), K = DEN_KINDS[d.kind] || { len: 2, outK: 0.3, shy: 1, wait: 9 };
    p(`${K.name}: it lives in its den, a hole in a rock (dark inside of itself), out to its shoulders; when a diver comes too near it draws back in, and comes out again a while after. It and its rocks are one: move or turn the den and both go. Its look, and its rocks' look and usual size, are its kind's (Fish editor). Here: where the den is, the way it faces, its size; the rocks may sink into the reef as you like.`);
    h('Where (the mouth of its hollow)');
    b.append(row('x (m)', () => d.at[0], (v) => { d.at[0] = r2(v); changed(); drawAll(); }, d.at[0] - 20, d.at[0] + 20, 0.05));
    b.append(row('z (m)', () => d.at[2], (v) => { d.at[2] = r2(v); changed(); drawAll(); }, d.at[2] - 20, d.at[2] + 20, 0.05));
    b.append(row('Depth (m)', () => -d.at[1], (v) => { d.at[1] = r2(-v); changed(); drawAll(); }, 0.5, 60, 0.05));
    h('The way it faces (out of the rock)');
    b.append(row('Round (degrees; 0 along +x, 90 along +z)', () => d.dir[0], (v) => { d.dir[0] = Math.round(v); changed(); drawAll(); }, -180, 180, 1));
    b.append(row('Up (degrees; - down)', () => d.dir[1], (v) => { d.dir[1] = Math.round(v); changed(); drawAll(); }, -80, 85, 1));
    const bar = document.createElement('div'); bar.className = 'bar'; bar.style.padding = '4px 0'; bar.style.border = '0';
    const bt = (t, f) => { const e = document.createElement('button'); e.className = 'b'; e.textContent = t; e.onclick = f; bar.append(e); };
    bt('Put it on the rock', () => { const ok = denSnap(d); changed(); build(); fitTop(); fitDep(); drawAll(); say(ok ? 'Its rocks set down on the rock below, level, sunk in a little.' : 'No rock found below it.'); });
    bt('Here, where I am looking', () => { const P = lookHit(); if (!P) { say('No rock straight ahead of the view.'); return; } denAt(d, P); changed(); build(); fitTop(); fitDep(); drawAll(); say('Its den moved to the rock you are looking at, its mouth towards you.'); });
    b.append(bar);
    p('Put it on the rock: its rock set down on the rock below it, level and sunk in a little, still facing the same way. Then sink it more, turn it or tilt it as you like (the depth, the angles): the rocks may go into the reef.');
    h('Its rock');
    const fb = document.createElement('div'); fb.className = 'bar'; fb.style.padding = '4px 0'; fb.style.border = '0';
    const kf = (K.spec && K.spec.cave && K.spec.cave.form) | 0, nowF = d.form ?? -1;
    const fbt = (t, v) => { const e = document.createElement('button'); e.className = 'b'; e.textContent = t; if (nowF === v) e.style.outline = '2px solid #6bff8f'; e.onclick = () => { if (v < 0) delete d.form; else d.form = v; changed(); build(); drawAll(); say(v < 0 ? 'Its rock as its kind\'s (the moray\'s editor).' : 'Its rock: ' + CAVE_FORMS[v].toLowerCase() + '.'); }; fb.append(e); };
    fbt('As its kind\'s (' + (kf === 2 ? 'either' : CAVE_FORMS[kf].toLowerCase()) + ')', -1); fbt(CAVE_FORMS[0], 0); fbt(CAVE_FORMS[1], 1);
    { const e = document.createElement('button'); e.className = 'b'; e.textContent = 'Another shape'; e.onclick = () => { d.shape = 1 + Math.floor(Math.random() * 99998); changed(); drawAll(); say('Another shape for its rock (number ' + d.shape + ').'); }; fb.append(e); }
    b.append(fb);
    p('Its rock: a coral head (a massive coral, the hole in its side) or fallen rocks (stones leaning on each other, the gap among them), each made of its own shape number: Another shape makes a new one, until you like it.');
    b.append(row('Its rock\'s size (x its kind\'s)', () => d.cave ?? 1, (v) => { d.cave = r2(v); changed(); drawAll(); }, 0.6, 1.8, 0.01));
    h('The creature');
    b.append(row('Length (m)', () => d.len || K.len, (v) => { d.len = r2(v); changed(); drawAll(); }, K.len * 0.4, K.len * 1.5, 0.05));
    b.append(row('Out at rest (of its length)', () => d.out ?? K.outK, (v) => { d.out = r2(v); changed(); }, 0.05, 0.8, 0.01));
    b.append(row('Shy: how near a diver may come (its lengths)', () => d.shy ?? K.shy, (v) => { d.shy = r2(v); changed(); }, 0, 4, 0.05));
    b.append(row('Waits before coming out again (s)', () => d.wait ?? K.wait, (v) => { d.wait = r2(v); changed(); }, 0, 60, 0.5));
    b.append(row('Restless: how often and how much it comes further out or draws back (x)', () => d.restless ?? ((K.spec && K.spec.anim && K.spec.anim.restless) ?? 1), (v) => { d.restless = r2(v); changed(); }, 0, 2, 0.05));
    const kv = document.createElement('div'); kv.className = 'kv'; kv.id = 'bh-info'; b.append(kv);
  }
  function drawDenTop(g) {
    const d = got(), yw = d.dir[0] * Math.PI / 180, cp = Math.cos(d.dir[1] * Math.PI / 180), L = d.len || (DEN_KINDS[d.kind] || { len: 2 }).len;
    const [a, b] = tS(d.at[0], d.at[2]), [c, e] = tS(d.at[0] + Math.cos(yw) * L * 0.4 * cp, d.at[2] + Math.sin(yw) * L * 0.4 * cp);
    g.strokeStyle = colA(); g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(a, b); g.lineTo(c, e); g.stroke(); g.lineCap = 'butt';
    g.fillStyle = '#000'; g.beginPath(); g.arc(a, b, 6, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1; g.stroke();
    D.dens.forEach((q) => { if (q === d) return; const [x, y] = tS(q.at[0], q.at[2]); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill(); });
    for (const h of topHandles()) { const [x, y] = tS(...h.get()); g.fillStyle = h === hot ? '#fff' : h.rad ? '#ff9c6b' : colA(); g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,.7)'; g.font = '11px system-ui'; g.fillText('Top: its den (black), the way it faces (drag the orange point round)', 8, TV.h - 8);
  }
  function drawDenDep(g) {
    const d = got(), yw = d.dir[0] * Math.PI / 180, pt = d.dir[1] * Math.PI / 180, L = d.len || (DEN_KINDS[d.kind] || { len: 2 }).len;
    // (the rock along the line it faces: 8 m behind its mouth to 8 m before it)
    g.beginPath(); for (let k = 0; k <= 64; k++) { const t = k / 4 - 8, x = d.at[0] + Math.cos(yw) * t, z = d.at[2] + Math.sin(yw) * t, [a, b] = dS(t + 8, floorAt(x, z)); k ? g.lineTo(a, b) : g.moveTo(a, b); }
    g.lineTo(...dS(16, -400)); g.lineTo(...dS(0, -400)); g.closePath(); g.fillStyle = 'rgba(205,190,150,.35)'; g.fill(); g.strokeStyle = '#cdbe96'; g.stroke();
    g.strokeStyle = '#4fb3e8'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(...dS(0, 0)); g.lineTo(...dS(16, 0)); g.stroke();
    const [a, b] = dS(8, d.at[1]), [c, e] = dS(8 + Math.cos(pt) * L * 0.4, d.at[1] + Math.sin(pt) * L * 0.4);
    g.strokeStyle = colA(); g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(a, b); g.lineTo(c, e); g.stroke(); g.lineCap = 'butt';
    g.fillStyle = '#000'; g.beginPath(); g.arc(a, b, 6, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1; g.stroke();
    for (const h of depHandles()) { const [x, y] = dS(...h.get()); g.fillStyle = h.rad ? '#ff9c6b' : colA(); g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,.7)'; g.font = '11px system-ui'; g.fillText('Side, along the way it faces: the rock (the floor under that line), its den\'s depth, how steeply it faces (the orange point)', 8, DV.h - 8);
  }
  function fillCopies(noPick) {
    const L = FISH.get(fishSel.value) || []; copySel.textContent = '';
    L.forEach((k, i) => {
      const o = document.createElement('option'); o.value = k; const j = iOf(k);
      if (kOf(k) === 's') { const s = S[j], hid = SCHB[j] && SCHB[j].count === 0; o.textContent = `#${keyOf(j)} · ${nmOf(k) ? nmOf(k) + ' · ' : ''}${!hoursOn(SCHB[j]) ? '(not at this hour) ' : ''}${s.sp != null ? 'added' : isCopy(j) ? 'copy of ' + typeOf(j) + ' ' + (L.indexOf('s:' + srcOf(j)) + 1) : typeOf(j) + ' ' + (i + 1)} of ${L.length} · ${hid ? 'hidden' : (SCHB[j]?.count ?? s[4]) + ' fish'} · at ${Math.round(s[0])}, ${Math.round(s[2])} · ${Math.round(-s[1])} m down`; }
      else if (kOf(k) === 'd') { const d = D.dens[j]; o.textContent = `#${d.id} · ${nmOf(k) ? nmOf(k) + ' · ' : ''}${!hoursOn(d) ? '(not at this hour) ' : ''}${nmOf(k) === (DEN_KINDS[d.kind] || {}).name ? '' : ((DEN_KINDS[d.kind] || {}).name || '') + ' · '}at ${Math.round(d.at[0])}, ${Math.round(d.at[2])} · ${Math.round(-d.at[1])} m down`; }
      else if (kOf(k) === 'b') { const b = btOf(j); o.textContent = `${nmOf(k) ? nmOf(k) + ' · ' : ''}${!hoursOn(got(k)) ? '(not at this hour) ' : ''}blacktip ${j + 1} of 5 · ${ROLE[j]}${b ? '' : ' · no room found this visit'}${j >= 3 ? ' · only on visits with ' + (j + 1) + '+' : ''}`; }
      else if (kOf(k) === 'm') { const m = MANTA_C[j]; o.textContent = `${nmOf(k) ? nmOf(k) + ' · ' : ''}${!hoursOn(got(k)) ? '(not at this hour) ' : ''}manta ${j + 1} of 5 · its circle at ${Math.round(m[0])}, ${Math.round(m[2])}, ${Math.round(m[3])} m round · ${Math.round(-m[1])} m down`; }
      else o.textContent = { 'g:0': 'its patrol round the reef', 'r:whale': 'the cow and her calf, out over deep water', 'r:marlin': 'out over deep water', 'r:sardines': 'a school out in open water', 'r:dolphins': 'the pod, round the atoll', 'r:dragonfish': 'one now and then on the deep floor, round you', 'r:lanternfish': 'shoals in the dark water, round you', 'r:jellies': 'groups in the upper water, round you' }[k];
      if (!'sbmd'.includes(kOf(k)) && (nmOf(k) || !hoursOn(got(k)))) o.textContent = `${nmOf(k) ? nmOf(k) + ' · ' : ''}${!hoursOn(got(k)) ? '(not at this hour) ' : ''}` + o.textContent;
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
    if (kOf(k) === 'g' || kOf(k) === 'r' || kOf(k) === 'd') return { speed: 0, bob: [0, 0] };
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
    { // (1.6) its name, and when it is there
      const r = document.createElement('label'); r.className = 'r'; const n = document.createElement('input'); n.type = 'text'; n.value = nmOf(k); n.placeholder = 'a name of your own'; n.style.flex = '1';
      n.onkeydown = (e) => e.stopPropagation(); n.onchange = () => nmSet(k, n.value); r.append('Name', n); b.append(r);
      if (kOf(k) === 's' && xOf(j)) p(`Added here (${xOf(j).sp != null ? 'a new ' + (spOf(j) ? spOf(j).name : 'fish') + (S[j].ultra ? ', on Ultra only: no old fish stands in for it on Low and High' : '') : 'a copy'}); its key: #${xOf(j).id}, its own for good.`); else if (kOf(k) === 's') p(`One of the game\'s own schools: #${j}.`);
      hoursUI(b, k);
    }
    if (kOf(k) === 'd') { denPanel(b, k, h, p); return; }
    const avg = () => { const P = act(k); return -P.reduce((a, q) => a + q[1], 0) / P.length; };
    const depthRow = () => b.append(row(two ? 'Depth of the second path (m, average)' : 'Depth (m, average)', avg, (v) => { const P = ownAct(k), d = -v - (-avg()); for (const q of P) q[1] = r2(Math.min(-0.5, q[1] + d)); changed(); }, 0.5, 60, 0.1));
    const pathNote = () => {
      p('Drag the waypoints in the view from above; double-click the line to add one, right-click one to remove it. Their depths: the view on the right.');
      wayRows();
      if (!has2(k)) return;
      h('A second path (green)');
      const P2 = p2Of(k), bar = document.createElement('div'); bar.className = 'bar'; bar.style.padding = '4px 0'; bar.style.border = '0'; bar.style.flexWrap = 'wrap';
      const btn = (t, f, on) => { const e = document.createElement('button'); e.className = 'b'; e.textContent = t; if (on) e.style.outline = '2px solid ' + (t.includes('green') ? '#6bff8f' : '#ffe66b'); e.onclick = f; bar.append(e); };
      if (P2) {
        btn('Edit the first (yellow)', () => { two = false; selW = -1; build(); fitTop(); fitDep(); drawAll(); }, !two);
        btn('Edit the second (green)', () => { ownPath2(k); two = true; selW = -1; changed(); build(); fitTop(); fitDep(); drawAll(); }, two);
        btn('Remove the second', () => { const b = ent(k); if (!b.path) ownPath(k); delete b.path2; delete b.swap; two = false; changed(); build(); fitTop(); fitDep(); }, false);
        b.append(bar);
        b.append(row('Chance it switches where they meet', () => swapOf(k), (v) => { ownPath(k); ent(k).swap = r2(v); changed(); }, 0, 1, 0.01));
        p(`Each time it comes to where the two paths meet (the ring in the view from above), it takes the other one by this chance, else goes round the same again.${eightOf(k) && !got(k).path2 ? ' (Its figure-eight this visit: it takes it 3 times in 10 and comes back to its circle after one round; edited, it may go round it again by the same chance.)' : ''}`);
        const kv = document.createElement('div'); kv.className = 'kv'; kv.id = 'bh-gap'; b.append(kv); gapInfo();
      } else { btn('Add a second path', () => { ownPath2(k); two = true; changed(); build(); fitTop(); fitDep(); drawAll(); }, false); b.append(bar); p('It may switch to it, now and then, where the two meet.'); }
    };
    // (the waypoint clicked: a speed of its own, the swimmer going over to it from the one before and on to the next
    // (none: the path's pace, as every new one); a blacktip also a chance it sprints as it passes, else it sprints now
    // and then anywhere, as before)
    const wayRows = () => {
      if (!'bms'.includes(kOf(k))) return;
      const P = act(k); if (selW >= P.length) selW = -1;
      const pace = () => got(k).speed ?? df.speed, shark = kOf(k) === 'b';
      if (selW < 0) { p(`Click a waypoint to give it a speed of its own${shark ? ' or a chance of a sprint there' : ''}.`); return; }
      const q = () => ownAct(k)[selW], tidy = (w) => { while (w.length > 3 && (w[w.length - 1] == null || (w.length === 5 && !w[4]))) w.pop(); };
      h(`Waypoint ${selW + 1}`);
      b.append(row('Speed here (m/s)', () => act(k)[selW][3] ?? pace(), (v) => { q()[3] = r2(v); changed(); drawTop(); }, 0.1, 4, 0.05));
      if (shark) b.append(row('Chance of a sprint as it passes', () => act(k)[selW][4] ?? 0, (v) => { const w = q(); if (w[3] === undefined) w[3] = null; w[4] = r2(v); tidy(w); changed(); drawTop(); }, 0, 1, 0.01));
      const bar = document.createElement('div'); bar.className = 'bar'; bar.style.padding = '4px 0'; bar.style.border = '0';
      const bt = document.createElement('button'); bt.className = 'b'; bt.textContent = 'Back to the path\'s pace';
      bt.onclick = () => { const w = q(); w[3] = null; tidy(w); changed(); build(); drawTop(); }; bar.append(bt); b.append(bar);
      p(`${act(k)[selW][3] != null ? 'Its own speed' : 'The path\'s pace'}: from the waypoint before it changes evenly to this one and on to the next.${shark ? ' With any sprint chance set, this blacktip sprints only at such waypoints.' : ''}`);
    };
    const bobRows = (name, per) => {
      h(name);
      b.append(row('Height (m)', () => (got(k).bob || df.bob)[0], (v) => { const B = ent(k).bob || (ent(k).bob = df.bob.slice()); B[0] = r2(v); changed(); }, 0, 6, 0.05));
      b.append(row(per, () => (got(k).bob || df.bob)[1], (v) => { const B = ent(k).bob || (ent(k).bob = df.bob.slice()); B[1] = Math.max(0, Math.round(v)); changed(); }, 0, 12, 1));
    };
    const callRow = (t) => { const e = document.createElement('div'); e.className = 'bar'; e.style.padding = '4px 0'; e.style.border = '0'; const bt = document.createElement('button'); bt.className = 'b'; bt.textContent = t; bt.onclick = () => { D.call[rOf(k) === '0' ? 'grey' : rOf(k)](); setTimeout(() => { go(); say('Called: it comes by now (Follow it to stay with it).'); }, 300); }; e.append(bt); b.append(e); };
    const bigRow = (bi, c, name, lo, hi, step, sg = 1) => b.append(row(name, () => sg * BIGS[bi][c], (v) => { BIGS[bi][c] = r2(sg * v); changed(); }, lo, hi, step));
    if (kOf(k) === 'g') {
      const gi = GREY_I;
      p('The grey reef shark patrols round the atoll near the bottom, a long pass now and then while you are within 330 m of the centre. Untouched, each pass is a new route round the reef\'s edge (half the time with a U-turn out to sea near you). Edited, it has a loop of its own: each pass it swims the stretch of it by you, at the depths of its waypoints (never closer than 1.5 m to the bottom).');
      callRow('Call it now');
      h('Its loop'); depthRow(); pathNote();
      h('Swimming'); bigRow(gi, 3, 'Speed (m/s)', 0.3, 4, 0.05);
      h('Size (each one round it: 11% either way)'); bigRow(gi, 0, 'Average length (m; on its next pass)', 2, 9, 0.05);
      h('Between passes'); bigRow(gi, 9, 'Pause, least (s)', 0, 300, 1); bigRow(gi, 10, 'Pause, most (s)', 0, 600, 1);
    } else if (kOf(k) === 'r') {
      const n = rOf(k);
      if (n === 'whale' || n === 'marlin') {
        const bi = BI[n];
        p(n === 'whale' ? 'The humpback cow and her calf live out over deep water (the floor 100 m down or more). Now and then, while you are out there, she comes by: a long straight pass that starts some 150 m away, goes by you and on as far again; her calf keeps at her side. They pass near wherever you are, so these are her rules, not a path.' : 'The blue marlin lives out over deep water. Now and then, while you are out there, it comes by: a long straight pass that starts some 150 m away and goes by you (it also hunts the sardines). These are its rules, not a path.');
        callRow('Call it now');
        h('Size (each one round it: 11% either way)'); bigRow(bi, 0, `Average length (m; on its next pass${n === 'whale' ? ', a lone adult 8% longer' : ''})`, n === 'whale' ? 5 : 1, n === 'whale' ? 25 : 6, 0.05);
        if (n === 'whale' && CALF >= 0) bigRow(CALF, 0, 'Her calf\'s length (m)', 1, 10, 0.05);
        h('The pass'); bigRow(bi, 3, 'Speed (m/s)', 0.3, 8, 0.05); bigRow(bi, 4, 'Half its length (m)', 40, 400, 5);
        bigRow(bi, 5, 'Depth (m)', 2, 60, 0.5, -1); bigRow(bi, 6, 'Depth swing (m)', 0, 15, 0.1);
        h('How near it comes'); bigRow(bi, 7, 'Nearest, least (m)', 0, 120, 1); bigRow(bi, 8, 'Nearest, most (m)', 0, 160, 1);
        h('Between passes'); bigRow(bi, 9, 'Pause, least (s)', 0, 300, 1); bigRow(bi, 10, 'Pause, most (s)', 0, 600, 1);
        if (n === 'whale' && CALF >= 0) { h('Her calf'); bigRow(CALF, 12, 'Beside her (m)', 0, 15, 0.1); bigRow(CALF, 13, 'Above her (m)', -5, 8, 0.1); bigRow(CALF, 14, 'Behind her (s)', -5, 10, 0.1); }
      } else if (n === 'sardines') {
        const R = D.rules.sardines, set = (key, v) => { R[key] = v; changed(); };
        p('A sardine school turns up now and then while you are out over deep water, drifting in towards you from farther out to sea. These are its rules (where one is now: the views below). On High and Low it has as many fish as that detail level allows unless set here.');
        callRow('A school now');
        h('The school'); b.append(row('Fish', () => R.count ?? D.nsard, (v) => set('count', Math.max(100, Math.round(v))), 500, 40000, 100, false));
        b.append(row('Average size (x; each fish round it, 11% either way)', () => R.size ?? 1, (v) => set('size', r2(v)), 0.2, 4, 0.01));
        b.append(row('Radius (m)', () => R.radius ?? 7, (v) => set('radius', r2(v)), 2, 25, 0.1)); b.append(row('Depth (m)', () => R.depth ?? 18, (v) => set('depth', r2(v)), 3, 60, 0.5));
        h('Rising and falling'); b.append(row('Height (m)', () => (R.bob || [0, 20])[0], (v) => { R.bob = [r2(v), (R.bob || [0, 20])[1]]; changed(); }, 0, 10, 0.1));
        b.append(row('Seconds per rise and fall', () => (R.bob || [0, 20])[1], (v) => { R.bob = [(R.bob || [0, 20])[0], Math.max(1, r2(v))]; changed(); }, 2, 120, 1));
        h('Coming'); b.append(row('Drifting in (s)', () => R.arrive ?? 50, (v) => set('arrive', r2(v)), 5, 200, 1)); b.append(row('Chance it comes', () => R.chance ?? 0.75, (v) => set('chance', r2(v)), 0, 1, 0.01));
        p('(It comes only where the floor is 100 m down or more. Changes to depth show on the next school: A school now.)');
      } else if (n === 'dragonfish' || n === 'lanternfish' || n === 'jellies') {
        const R = D.rules[n], set = (key, v) => { R[key] = v; changed(); }, pair = (key, i, d) => (R[key] || d)[i], setPair = (key, i, v, d) => { const P = (R[key] || d).slice(); P[i] = v; R[key] = P; changed(); };
        if (n === 'dragonfish') {
          p('Dragonfish hunt near the deep floor: the floor round you is cut into 40 m squares, and a square may have one, swimming slowly round a wide loop just over the bottom. They come and go with where you are (the same ones when you come back): these are their rules. They show at once.');
          callRow('One in front of you');
          h('Where'); b.append(row('Chance a square has one', () => R.chance ?? 0.4, (v) => set('chance', r2(v)), 0, 1, 0.01)); b.append(row('Only where the floor is deeper than (m)', () => R.floor ?? 154, (v) => set('floor', r2(v)), 100, 400, 1));
          b.append(row('Height over the floor (m)', () => R.height ?? 2.5, (v) => set('height', r2(v)), 0.5, 20, 0.1));
          h('Size'); b.append(row('Average size (x; each one round it, 11% either way)', () => R.size ?? 1, (v) => set('size', r2(v)), 0.2, 4, 0.01));
          h('Swimming'); b.append(row('Loop radius (m)', () => R.radius ?? 9, (v) => set('radius', r2(v)), 1, 30, 0.1)); b.append(row('Speed (m/s)', () => R.speed ?? 0.12, (v) => set('speed', r2(v)), 0.02, 1, 0.01));
        } else if (n === 'lanternfish') {
          p('Lanternfish hang in shoals in the dark water below the reef: the water round you is cut into 40 m cells, and a cell may hold a shoal, each fish on a small loop of its own. They come and go with where you are: these are their rules. They show at once.');
          callRow('A shoal in front of you');
          h('Where'); b.append(row('Chance a cell has a shoal', () => R.chance ?? 0.45, (v) => set('chance', r2(v)), 0, 1, 0.01)); b.append(row('Only deeper than (m)', () => R.depth ?? 150, (v) => set('depth', r2(v)), 60, 400, 1));
          b.append(row('Clear of the floor by (m)', () => R.clear ?? 10, (v) => set('clear', r2(v)), 1, 60, 0.5));
          h('A shoal'); b.append(row('Fish in it (up to 24)', () => R.count ?? 24, (v) => set('count', Math.max(1, Math.min(24, Math.round(v)))), 1, 24, 1));
          b.append(row('Loops, least radius (m)', () => pair('radius', 0, [2.5, 7.5]), (v) => setPair('radius', 0, r2(v), [2.5, 7.5]), 0.3, 20, 0.1)); b.append(row('Loops, most radius (m)', () => pair('radius', 1, [2.5, 7.5]), (v) => setPair('radius', 1, r2(v), [2.5, 7.5]), 0.3, 30, 0.1));
          b.append(row('Speed (rad/s round the loop)', () => R.speed ?? 0.15, (v) => set('speed', r2(v)), 0.02, 1, 0.01));
          b.append(row('Average size (x; each fish round it, 11% either way)', () => R.size ?? 1, (v) => set('size', r2(v)), 0.2, 4, 0.01));
        } else {
          p('Crystal jellies (High detail only) drift in the upper water, never near rock or sand: the water round you is cut into 30 m columns, and a column may hold a group: one, two or three, or now and then a swarm. They come and go with where you are: these are their rules. They show at once.');
          callRow('Some in front of you');
          h('Where'); b.append(row('Chance a column has a group', () => R.chance ?? 0.225, (v) => set('chance', r2(v)), 0, 1, 0.005));
          b.append(row('Shallowest (m)', () => R.top ?? 6, (v) => set('top', r2(v)), 2.5, 40, 0.5)); b.append(row('Deepest (m)', () => R.bottom ?? 26, (v) => set('bottom', r2(v)), 3, 60, 0.5));
          h('Groups'); b.append(row('Chance a group is a swarm', () => R.swarm ?? 0.1, (v) => set('swarm', r2(v)), 0, 1, 0.01));
          b.append(row('Smallest (m across)', () => pair('size', 0, [0.16, 0.3]), (v) => setPair('size', 0, r2(v), [0.16, 0.3]), 0.05, 1, 0.01)); b.append(row('Biggest (m across)', () => pair('size', 1, [0.16, 0.3]), (v) => setPair('size', 1, r2(v), [0.16, 0.3]), 0.05, 1.5, 0.01));
        }
      } else {
        const R = D.rules.dolphins, set = (key, v) => { R[key] = v; changed(); }, pair = (key, i, d) => (R[key] || d)[i], setPair = (key, i, v, d) => { const P = (R[key] || d).slice(); P[i] = v; R[key] = P; changed(); };
        p('The spinner dolphins (High detail only) patrol round the atoll, farther out than the grey reef shark, now and then passing by you, leaping; they also come for the sardines. These are their rules (where the pod is now: the views below). Changes show on their next pass: Call them now.');
        callRow('Call them now');
        const pod = D.pod(), rp = (key, i, v, d) => { const P = (R[key] || d).slice(); P[i] = Math.max(0, Math.round(v)); if (P[1] < P[0]) P[1 - i] = P[i]; R[key] = P; changed(); D.repod(); build(); };
        h('The pod (picked in these ranges each time the game starts)');
        b.append(row('Dolphins, least', () => pair('pod', 0, [10, 16]), (v) => rp('pod', 0, Math.max(1, v), [10, 16]), 1, 40, 1, false)); b.append(row('Dolphins, most', () => pair('pod', 1, [10, 16]), (v) => rp('pod', 1, Math.max(1, v), [10, 16]), 1, 40, 1, false));
        b.append(row('Calves, least', () => pair('calves', 0, [2, 2]), (v) => rp('calves', 0, v, [2, 2]), 0, 10, 1, false)); b.append(row('Calves, most', () => pair('calves', 1, [2, 2]), (v) => rp('calves', 1, v, [2, 2]), 0, 10, 1, false));
        p(pod[0] ? `Now: ${pod[0]} dolphins, ${pod[1]} of them calves (picked again from the ranges when they change).` : 'The pod is there on High detail only.');
        b.append(row('Average size (x; each one round it, 11% either way; when the pod is picked again)', () => R.size ?? 1, (v) => set('size', r2(v)), 0.2, 4, 0.01));
        h('The patrol'); b.append(row('Ring: beyond the reef edge (m)', () => R.ring ?? 50, (v) => set('ring', r2(v)), 0, 200, 1));
        b.append(row('Depth (m)', () => R.depth ?? 2.8, (v) => set('depth', r2(v)), 1, 20, 0.1)); b.append(row('Speed (m/s)', () => R.speed ?? 1.5, (v) => set('speed', r2(v)), 0.5, 6, 0.05));
        h('Between passes'); b.append(row('Least (s)', () => pair('gap', 0, [60, 150]), (v) => setPair('gap', 0, r2(v), [60, 150]), 0, 600, 1)); b.append(row('Most (s)', () => pair('gap', 1, [60, 150]), (v) => setPair('gap', 1, r2(v), [60, 150]), 0, 900, 1));
        h('Leaps on patrol'); b.append(row('Least between (s)', () => pair('leap', 0, [40, 90]), (v) => setPair('leap', 0, r2(v), [40, 90]), 2, 300, 1)); b.append(row('Most between (s)', () => pair('leap', 1, [40, 90]), (v) => setPair('leap', 1, r2(v), [40, 90]), 2, 600, 1));
      }
    } else if (kOf(k) === 'b') {
      p(`Blacktip ${j + 1}: ${ROLE[j]}. ${j >= 3 ? 'The game has 3 to 5 blacktips: this one only on visits with ' + (j + 1) + ' or more. ' : ''}Its path is the game's own, fixed (the same every visit): it swims round it, each waypoint at its own depth${got(k).path2 ? ', and where it meets its figure-eight (green) it takes it by the chance below' : ''}${got(k).rise ? '; now and then it rises until its fin cuts the surface' : ''}. Its pace still changes a little, and it sprints now and then.`);
      h('Path'); depthRow(); pathNote();
      h('Swimming'); b.append(row('Pace (m/s)', () => got(k).speed ?? df.speed, (v) => { ent(k).speed = r2(v); changed(); }, 0.2, 2.5, 0.05));
      h('Size'); b.append(row('Average size (x 3.8 m; 11% either way; next visit)', () => got(k).size ?? 1, (v) => { ent(k).size = r2(v); changed(); }, 0.2, 3, 0.01));
    } else if (kOf(k) === 'm') {
      p(`Manta ${j + 1} of the 5 circles the game picks from (1 or 2 each visit). An edited one swims its own loop instead of its circle.`);
      h('Path'); depthRow(); pathNote();
      h('Swimming'); b.append(row('Speed (m/s)', () => got(k).speed ?? df.speed, (v) => { ent(k).speed = r2(v); changed(); }, 0, 4, 0.05));
      bobRows('Rising and falling', 'Rises per lap');
      h('Size'); b.append(row(`Average size (x ${MANTA_C[j][6]} m across; 11% either way; next visit)`, () => got(k).size ?? 1, (v) => { ent(k).size = r2(v); changed(); }, 0.2, 3, 0.01));
    } else {
      const s = S[j], sp = spOf(j);
      p(`${typeOf(j) === 'school' ? 'A big school: it swims round its path.' : 'A ' + (typeOf(j) === 'clownfish' ? 'clownfish pair at its anemone' : 'cloud over the coral') + ': it grazes round a point.'} ${sp ? `On Ultra these are ${sp.name}; on Low and High the old ${KIND[s[7]]} fish.` : `The old ${KIND[s[7]]} fish, at every detail level.`} School ${j}.`);
      h('Size');
      if (SCHB[j] && SCHB[j].count === 0) p('Hidden: it has no fish (Hide again to bring it back).');
      else b.append(row('Fish in the school', () => (SCHB[j] && SCHB[j].count != null ? SCHB[j].count : s[4]), (v) => { ent(k).count = Math.max(1, Math.round(v)); changed(true); }, 1, Math.max(60, s[4] * 3), 1, false));
      if (isCopy(j)) p(`A copy of ${typeOf(j)} ${(FISH.get(nameOf(k)) || []).indexOf('s:' + srcOf(j)) + 1} (school ${srcOf(j)}): the same fish${spOf(j) ? ' (on Ultra ' + spOf(j).name + ')' : ''}, wherever you put it. Move it: ${isGraze(k) ? 'drag its grazing point' : 'Shift+drag a waypoint to move the whole path'}.`);
      // (how much its fish differ from one another, shape and colours (on Ultra): 1 as in nature, 0 all alike, more
      // than 1 beyond nature, to see it; times the whole game's, ?vary= in the address)
      b.append(row('Fish differ (x)', () => got(k).vary ?? 1, (v) => { ent(k).vary = r2(v); changed(); }, 0, 6, 0.05));
      // (on Ultra: the school's average fish size, times the species' (the fish editor's), and how widely the sizes
      // spread round it: a normal distribution, its st. dev. as a share of the size, times the species' vary)
      b.append(row('Average size (x)', () => got(k).size ?? 1, (v) => { ent(k).size = r2(v); changed(); }, 0.1, 4, 0.01));
      b.append(row('Size spread (st. dev., 0.11 = 11%)', () => got(k).sdev ?? 0.11, (v) => { ent(k).sdev = +v.toFixed(3); changed(); }, 0, 0.5, 0.005));
      // how it swims: its own way round its spot (Grazing: hugging the coral, hiding, its pulses; on Ultra) or along its
      // path (Path); both kept, the switch picks one (mode, SCHB in world.js)
      h('How it swims');
      { const e = document.createElement('div'); e.className = 'bar'; e.style.padding = '4px 0'; e.style.border = '0';
        for (const [m, t] of [['graze', 'Grazing'], ['path', 'Path']]) { const bt = document.createElement('button'); bt.className = 'b'; bt.textContent = t; bt.classList.toggle('on', schMode(got(k)) === m); bt.onclick = () => { if (schMode(got(k)) === m) return; ent(k).mode = m; two = false; selW = -1; changed(true); build(); fitTop(); fitDep(); drawAll(); }; e.append(bt); }
        b.append(e); }
      if (isGraze(k)) {
        const q = spOf(j), hug = !!(q && q.reefBand), Z = () => got(k).gz || {}, gz = () => ent(k).gz || (ent(k).gz = {});
        const g = () => got(k).graze || [s[0], q && q.oldY != null && !q.origMotion ? q.oldY : s[1], s[2], s[3]];
        p(`Its own way: round and round its spot${hug ? ', over the coral (in its band over it), hiding in it when a shark or marlin comes near' : ''}${q && q.pulse ? ', with its raiding pulses' : ''}. Its path is kept: switch to Path to swim it again. On Low and High (the old fish) only the spot, depth, radius, speed and way round apply.`);
        h('Its spot');
        b.append(row('x (m)', () => g()[0], (v) => { grazeOf(j)[0] = r2(v); changed(true); }, s[0] - 40, s[0] + 40, 0.1));
        b.append(row('z (m)', () => g()[2], (v) => { grazeOf(j)[2] = r2(v); changed(true); }, s[2] - 40, s[2] + 40, 0.1));
        if (hug) {
          const B = s[3] >= 8 && q.reefBandBig ? q.reefBandBig : q.reefBand;
          b.append(row(`Height over the coral (m: + higher, - lower; its band ${B[0]}-${B[1]} m over it)`, () => Z().band ?? 0, (v) => { gz().band = r2(v); changed(); }, -1, 4, 0.05));
          p('(Over the coral it keeps to its band, whatever the depth; on Low and High: the depth below.)');
        }
        b.append(row(hug ? 'Depth on Low and High (m, average)' : 'Depth (m, average)', () => -g()[1], (v) => { grazeOf(j)[1] = -r2(v); changed(true); }, 0.5, 60, 0.1));
        b.append(row('Round (radius, m)', () => g()[3], (v) => { grazeOf(j)[3] = Math.max(0.2, r2(v)); changed(true); }, 0.2, 20, 0.1));
        h('Swimming');
        b.append(row('Speed (x its own)', () => Z().speed ?? 1, (v) => { gz().speed = r2(v); changed(true); }, 0, 4, 0.05));
        { const e = document.createElement('div'); e.className = 'bar'; e.style.padding = '4px 0'; e.style.border = '0'; const bt = document.createElement('button'); bt.className = 'b';
          bt.textContent = (Z().dir ?? 1) < 0 ? 'Way round: the other way (back to its own)' : 'Way round: its own (the other way)';
          bt.onclick = () => { gz().dir = (Z().dir ?? 1) < 0 ? 1 : -1; if (gz().dir === 1) delete gz().dir; changed(true); build(); }; e.append(bt); b.append(e); }
        b.append(row('Spread (x)', () => Z().spread ?? 1, (v) => { gz().spread = r2(v); changed(); }, 0.2, 4, 0.05));
        h('Rising and falling');
        const R0 = g()[3], dH = r2(Math.min(2.2 * Math.min(1, R0 / 9), 0.136 * R0) * (q && q.riseScale != null ? q.riseScale : 1)), bb = () => Z().bob || [dH, 1];
        b.append(row('Height (m)', () => bb()[0], (v) => { gz().bob = [r2(v), bb()[1]]; changed(); }, 0, 6, 0.05));
        b.append(row('Rises per lap', () => bb()[1], (v) => { gz().bob = [bb()[0], Math.max(0, +v.toFixed(1))]; changed(); }, 0, 6, 0.1));
        if (q && q.hide) { h('Hiding'); b.append(row('How readily it hides from sharks (x)', () => Z().hide ?? 1, (v) => { gz().hide = r2(v); changed(); }, 0, 2, 0.05)); }
        if (q && q.pulse) { h('Raiding pulses'); b.append(row('How strong (x)', () => Z().pulse ?? 1, (v) => { gz().pulse = r2(v); changed(); }, 0, 3, 0.05)); }
        if (q && q.origMotion) p(`(On Ultra ${q.name} keep the old school's own motion: the spot, depth, radius, speed and way round apply; spread and rising and falling do not.)`);
        { const e = document.createElement('div'); e.className = 'bar'; e.style.padding = '4px 0'; e.style.border = '0'; const bt = document.createElement('button'); bt.className = 'b'; bt.textContent = 'Grazing as it was';
          bt.onclick = () => { delete ent(k).graze; delete ent(k).gz; changed(true); build(); drawAll(); }; e.append(bt); b.append(e); }
      } else {
        p('It swims its path. Its grazing settings are kept: switch to Grazing to go back to them.');
        b.append(row('Spread (x)', () => got(k).spread ?? 1, (v) => { ent(k).spread = v; changed(); }, 0.2, 4, 0.05));
        h('Path'); depthRow(); pathNote();
        h('Swimming');
        b.append(row('Speed (m/s)', () => got(k).speed ?? df.speed, (v) => { ent(k).speed = r2(v); changed(); }, 0, 6, 0.05));
        bobRows('Bobbing up and down', 'Bobs per lap');
      }
    }
    const kv = document.createElement('div'); kv.className = 'kv'; kv.id = 'bh-info'; b.append(kv);
    info();
  }
  const loopLen = (P) => { let L = 0; for (let i = 0; i < P.length; i++) { const a = P[i], c = P[(i + 1) % P.length]; L += Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]); } return L; };
  function gapInfo() { const kv = $('bh-gap'); if (!kv || !sel || !has2() || !p2Of()) return; const m = meet(); kv.textContent = m.gap < 2 ? `They meet (${m.gap.toFixed(1)} m apart there).` : `They do not meet: ${m.gap.toFixed(1)} m apart at their closest, so it jumps across when it switches. Drag them together.`; kv.style.color = m.gap < 2 ? '' : '#ffb86b'; }
  function info() {
    gapInfo();
    const kv = $('bh-info'); if (!kv || !sel) return;
    if (kOf(sel) === 'd') { const d = got(), K = DEN_KINDS[d.kind] || {}; kv.textContent = `Its den's mouth at ${d.at.map((v) => v.toFixed(1)).join(', ')}, ${(-d.at[1]).toFixed(1)} m down, facing ${Math.round(d.dir[0])}° round and ${Math.round(d.dir[1])}° up; ${(d.len || K.len).toFixed(2)} m long.`; say(dirty ? 'Changed: download the behaviours to keep it (else gone when the page is closed).' : 'As the default (the last download, or the game).'); return; }
    const e = E();
    if (kOf(sel) === 'g' || kOf(sel) === 'r') { kv.textContent = kOf(sel) === 'g' ? (D.grb.path ? `Its own loop, about ${loopLen(pathOf()).toFixed(0)} m round: from its next pass on.` : 'A new route every pass (as in the game).') : ['dragonfish', 'lanternfish', 'jellies'].includes(rOf(sel)) ? 'Its rules: they show at once, wherever it is round you.' : 'Its rules: they apply from what it does next (Call it to see at once).'; say(dirty ? 'Changed: download the behaviours to keep it (else gone when the page is closed).' : 'As the default (the last download, or the game).'); return; }
    if (kOf(sel) === 'b') { const L = loopLen(pathOf()), v = got().speed ?? dflt().speed; kv.textContent = `${got().path ? 'Its own loop' : 'Its path this visit'}: about ${L.toFixed(0)} m round, a lap in ${(L / Math.max(v, 0.01)).toFixed(0)} s at its pace.`; }
    else kv.textContent = e ? `Path ${e.L.toFixed(0)} m round: a lap in ${(e.L / Math.max(e.v, 0.01)).toFixed(0)} s, ${kOf(sel) === 'm' ? 'a rise' : 'a bob'} every ${(e.L / Math.max(e.v, 0.01) / Math.max(e.bobN, 1)).toFixed(1)} s.` : 'As in the game (unchanged).';
    say(dirty ? 'Changed: download the behaviours to keep it (else gone when the page is closed).' : 'As the default (the last download, or the game).');
  }
  function pick(k) {
    sel = k; two = false; selW = -1; setTimeout(butts); if (fishSel.value !== nameOf(k)) { fishSel.value = nameOf(k); fillCopies(true); } copySel.value = k; build(); fitTop(); fitDep(); drawAll();
    if ($('bh-follow').checked) go();
  }
  // ---- the camera: to it, or following it
  const where = () => {
    const e = E(), t = F[TIME], i = iOf(sel);
    if (kOf(sel) === 'd') { const d = got(), yw = d.dir[0] * Math.PI / 180; return [d.at[0] + Math.cos(yw) * 0.6, d.at[1] + 0.2, d.at[2] + Math.sin(yw) * 0.6, 3]; }
    if (kOf(sel) === 'g' || kOf(sel) === 'r') {
      const n = kOf(sel) === 'g' ? 'grey' : rOf(sel), bi = BI[n];
      if (bi != null) { const o = 68 + bi * 12; if (UB[o + 3] > 0) return [UB[o], UB[o + 1], UB[o + 2], Math.max(8, BIGS[bi][0] * 2.5)]; }
      if (n === 'sardines') { const q = D.sc(); if (q) return [q[0], q[1], q[2], q[3] * 3]; }
      if (n === 'dolphins') { const P = D.dp(); if (P.st) return [P.x, P.y, P.z, 12]; }
      if (n === 'dragonfish' || n === 'lanternfish') { const V = D.dv(), o = n === 'dragonfish' ? 4 : 0; if (V[o + 3]) return [V[o], V[o + 1], V[o + 2], n === 'dragonfish' ? 3 : 8]; }
      if (n === 'jellies') { const J = D.jcall(); if (J.length) return [J[0], J[1], J[2], 4]; }
      return [F[CX] + F[FX] * 20, F[CY], F[CZ] + F[FZ] * 20, 15];
    }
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
    if (!sel) return; if (stu) studioOn(false);
    const [x, y, z, d] = where();
    // swimming: you, beside it (above and to the side, clear of the rock) and facing it, still yours to swim
    if ($('bh-swim').checked) { const c = camFor(x, y, z, Math.max(4, d * 0.9)); lookAt(c[0], c[1], c[2], x, y, z); stop(); return; }
    if (document.pointerLockElement) document.exitPointerLock();
    OB.t = [x, y, z]; OB.d = Math.max(4, d * 0.9); OB.on = true; aimCam();
  }
  $('bh-go').onclick = go;
  // Swim: the orbiting camera off, the game's own swimming on, from where the camera is (the mouse to look once the view
  // is clicked, W A S D, Shift); off: the camera orbits the school again. Follow it and Swim exclude each other
  const stop = () => { F[VX] = F[VY] = F[VZ] = 0; swx = swy = swz = 0; };
  $('bh-swim').onchange = () => {
    if ($('bh-swim').checked) { $('bh-follow').checked = false; OB.on = false; if (stu) studioOn(false); stop(); }
    else { if (document.pointerLockElement) document.exitPointerLock(); go(); }
  };
  $('bh-follow').addEventListener('change', () => { if ($('bh-follow').checked && $('bh-swim').checked) { $('bh-swim').checked = false; if (document.pointerLockElement) document.exitPointerLock(); go(); } });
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
  // ---- copies: Clone (beside it, 10 m and more off, with all it does), Delete (a copy only), Hide (0 fish, or back)
  const shiftE = (e, dx, dz) => { for (const key of ['path', 'path2']) if (e[key]) e[key] = e[key].map((q) => [r2(q[0] + dx), q[1], r2(q[2] + dz)]); if (e.graze) e.graze = [r2(e.graze[0] + dx), e.graze[1], r2(e.graze[2] + dz), e.graze[3]]; return e; };
  const butts = () => { const sch = !!sel && kOf(sel) === 's', den = !!sel && kOf(sel) === 'd'; $('bh-clone').disabled = !(sch || den); $('bh-del').disabled = !(den || (sch && isCopy(iOf(sel)))); $('bh-hide').disabled = !sch; $('bh-hide').textContent = sch && SCHB[iOf(sel)] && SCHB[iOf(sel)].count === 0 ? 'Show' : 'Hide'; };
  // ---- (1.6) Add fish: one where you are looking (the first rock or sand straight ahead, else the point the view turns
  // round): which fish, then it is yours to move and edit. Fish of a place (the reef's: they live round a spot) now;
  // open-water ones (by depth and the time they come) next
  const lookHit = () => {
    const cx = F[CX], cy = F[CY], cz = F[CZ], fx = F[FX], fy = F[FY], fz = F[FZ];
    for (let d = 1; d < 150; d += 0.1) { const x = cx + fx * d, y = cy + fy * d, z = cz + fz * d; if (y < -400) break; if (REEF.env.solid(x, y, z)) return [x, y, z]; }
    return null;
  };
  const lookPoint = () => {
    const cx = F[CX], cy = F[CY], cz = F[CZ], fx = F[FX], fy = F[FY], fz = F[FZ];
    for (let d = 1; d < 150; d += 0.5) { const x = cx + fx * d, y = cy + fy * d, z = cz + fz * d; if (y < -400) break; if (REEF.env.solid(x, y, z)) return [x - fx * 0.8, y - fy * 0.8, z - fz * 0.8]; }
    return OB.on ? OB.t.slice() : [cx + fx * 15, cy + fy * 15, cz + fz * 15];
  };
  $('bh-add').onclick = () => {
    const b = $('bh-body'); b.textContent = '';
    const h4 = document.createElement('h4'); h4.textContent = 'Add a fish'; b.append(h4);
    const sel2 = document.createElement('select'); sel2.style.width = '100%';
    const g1 = document.createElement('optgroup'); g1.label = 'Of a place (round a spot on the reef)';
    REEF_SPECIES.filter((q) => !q.variantOf).sort((a, c) => a.name.localeCompare(c.name)).forEach((q) => { const o = document.createElement('option'); o.value = q.id; o.textContent = q.name; g1.append(o); });
    const g3 = document.createElement('optgroup'); g3.label = 'Of a den (a hole in the rock)';
    for (const k of DEN_IDS) { const o = document.createElement('option'); o.value = 'den:' + k; o.textContent = DEN_KINDS[k].name; g3.append(o); }
    const g2 = document.createElement('optgroup'); g2.label = 'Of the open sea (by depth and time: next)';
    for (const n of [WHN, MAR, GRY]) { const o = document.createElement('option'); o.textContent = n; o.disabled = true; g2.append(o); }
    sel2.append(g1, g3, g2); b.append(sel2);
    const p = document.createElement('p'); p.className = 'n'; p.textContent = 'It goes where you are looking: the first rock or sand straight ahead of the view (else the point the view turns round), a little above it, grazing round that spot, one fish. Then move it, give it more fish, its depth, its hours, as any other.'; b.append(p);
    const bar = document.createElement('div'); bar.className = 'bar'; bar.style.border = '0'; bar.style.padding = '4px 0';
    const ok = document.createElement('button'); ok.className = 'b'; ok.textContent = 'Add it here'; const no = document.createElement('button'); no.className = 'b'; no.textContent = 'Cancel';
    bar.append(ok, no); b.append(bar);
    no.onclick = () => build();
    ok.onclick = () => {
      if (sel2.value.startsWith('den:')) { // (a den: on the rock straight ahead of the view, facing out of it)
        const kd = sel2.value.slice(4), K = DEN_KINDS[kd], P = lookHit();
        if (!P) { say('No rock straight ahead of the view: look at the rock where its den should be.'); return; }
        const d = { id: newId(), name: K.name, kind: kd, at: [0, 0, 0], dir: [0, 0], len: K.len }; denAt(d, P);
        D.dens.push(d); denMenu(); fishMenu(); changed(); fishSel.value = denName(d); fillCopies(true); pick('d:' + (D.dens.length - 1));
        say(`${K.name} added in its rocks on the rock you were looking at, its mouth towards you: move, turn or sink it as you like.`); return;
      }
      const q = spById(sel2.value); if (!q) return;
      const P = lookPoint(), y = Math.min(-0.8, P[1] + 1);
      // (its row from a school of the same species, if there is one: its radius, size, pace and the old fish standing in
      // for it on Low and High; else a small round, on Ultra only)
      const js = S.findIndex((_, j) => !S[j].ultra && spOf(j) === q), r0 = js >= 0 ? S[js] : null;
      const id = newId(), R = r0 ? Math.min(r0[3], 6) : 2.5;
      const c = { id, name: q.name, sp: q.id, at: [r2(P[0]), r2(y), r2(P[2])], R, count: 1, size: r0 ? r0[5] : 0.6, dir: 1, speed: r0 ? r0[8] ?? 0.1 : 0.1 };
      if (r0) c.kind = r0[7];
      schAdd(S, N0, [c], {}); Wd.schR.push([0, 0]); D.schx.push(c); const nj = S.length - 1;
      SCHB[nj] = { mode: 'graze', graze: [c.at[0], c.at[1], c.at[2], R], count: 1 };
      schoolsMenu(); fishMenu(); D.rebuild(); D.set(); changed(); fishSel.value = schName(nj); fillCopies(true); pick('s:' + nj);
      say(`${c.name} added where you were looking${r0 ? '' : ' (on Ultra only: no old fish stands in for it on Low and High)'}: move it and edit it as you like.`);
    };
  };
  // (Show at: the hour the creatures are shown for here, SIMHOUR; the light stays as it is)
  $('bh-hour').value = String(SIMHOUR);
  $('bh-hour').onchange = () => { SIMHOUR = +$('bh-hour').value; D.rebuild(); D.set(); D.mantasSet(); if (sel) { fillCopies(true); copySel.value = sel; build(); } drawAll(); say(`Showing the creatures there at ${SIMHOUR}:00.`); };
  $('bh-clone').onclick = () => {
    if (sel && kOf(sel) === 'd') { // (a den: one more of the same, 3 m along, to move onto the rock)
      const d0 = got(), d = { ...clone(d0), id: newId(), at: [r2(d0.at[0] + 3), d0.at[1], d0.at[2]] }; D.dens.push(d); denMenu(); fishMenu(); changed();
      fishSel.value = denName(d); fillCopies(true); pick('d:' + (D.dens.length - 1)); say('One more, 3 m along: move it onto the rock.'); return;
    }
    if (!sel || kOf(sel) !== 's') return;
    const j = iOf(sel), s = S[j], of = srcOf(j), d = Math.max(10, s[3] * 1.2 + 6), dx = d, dz = 0;
    const at = [r2(s[0] + dx), s[1], r2(s[2] + dz)], q = spOf(j), x0 = xOf(of);
    // (a copy of a fish added anew is one more of the same (its species, its own row); of one of the game's, a copy of it)
    const id = newId(), c = x0 && x0.sp != null ? { ...clone(x0), id, at } : { id, of, at };
    c.name = (xOf(j) && xOf(j).name) || (q ? q.name : typeOf(j)); schAdd(S, N0, [c], {}); Wd.schR.push([0, 0]); D.schx.push(c); const nj = S.length - 1;
    if (SCHB[j]) { const e = shiftE(clone(SCHB[j]), dx, dz); if (e.count === 0) delete e.count; SCHB[nj] = e; }
    schoolsMenu(); fishMenu(); D.rebuild(); D.set(); changed(); fillCopies(true); pick('s:' + nj);
    say(`A copy, ${d.toFixed(0)} m beside it: move it and edit it as you like.`);
  };
  $('bh-del').onclick = () => {
    if (sel && kOf(sel) === 'd') { const grp = fishSel.value; D.dens.splice(iOf(sel), 1); sel = null; denMenu(); fishMenu(); changed(); fishSel.value = FISH.has(grp) ? grp : fishOrder[0]; fillCopies(); say('Removed.'); return; }
    if (!sel || kOf(sel) !== 's' || !isCopy(iOf(sel))) return;
    const j = iOf(sel), of = srcOf(j), grp = fishSel.value, added = S[j].sp != null;
    S.splice(j, 1); Wd.schR.splice(j, 1); D.schx.splice(j - N0, 1);
    const T = {}; for (const k of Object.keys(SCHB).map(Number)) { if (k !== j) T[k > j ? k - 1 : k] = SCHB[k]; delete SCHB[k]; } Object.assign(SCHB, T);
    sel = added ? null : 's:' + of;   // (never left on the one removed while the views redraw)
    schoolsMenu(); fishMenu(); D.rebuild(); D.set(); changed();
    // (back to the school it copied; one added anew: the first left of its fish, else the first fish)
    if (!added) { sel = 's:' + of; fillCopies(true); pick(sel); } else { fishSel.value = FISH.has(grp) ? grp : fishOrder[0]; fillCopies(); }
    say('Removed.');
  };
  $('bh-hide').onclick = () => {
    if (!sel || kOf(sel) !== 's') return;
    const j = iOf(sel), e = ent(sel);
    if (e.count === 0) { const b0 = BASE.s[j]; if (b0 && b0.count) e.count = b0.count; else delete e.count; } else e.count = 0;
    changed(true); fillCopies(true); copySel.value = sel; build(); butts();
  };
  $('bh-reset').onclick = () => {
    if (!sel) return;
    if (kOf(sel) === 'd') { const i = iOf(sel), b0 = (BASE.d || []).find((q) => q.id === D.dens[i].id); if (b0) D.dens[i] = clone(b0); changed(); build(); fitTop(); fitDep(); return; }
    if (kOf(sel) === 'g') { for (const k in D.grb) delete D.grb[k]; Object.assign(D.grb, clone(BASE.g[0] || {})); }
    else if (kOf(sel) === 'r') {
      const n = rOf(sel);
      if (BI[n] != null) { for (const bi of [BI[n], ...(n === 'whale' && CALF >= 0 ? [CALF] : [])]) BASE.r.bigs[bi].forEach((v, c) => (BIGS[bi][c] = v)); if (D.rules[n]) { const T = D.rules[n]; for (const q in T) delete T[q]; Object.assign(T, clone(BASE.r[n] || {})); } }
      else { const T = D.rules[n]; for (const k in T) delete T[k]; Object.assign(T, clone(BASE.r[n] || {})); }
    } else { const T = TAB[kOf(sel)], i = iOf(sel), c0 = counts().join(); if (BASE[kOf(sel)][i]) T[i] = clone(BASE[kOf(sel)][i]); else delete T[i]; changed(counts().join() !== c0); build(); fitTop(); fitDep(); return; }
    changed(); build(); fitTop(); fitDep();
  };
  $('bh-resetall').onclick = () => { if (!confirm('Undo every behaviour edit since the last download?')) return; setAll(BASE); changed(); build(); fitTop(); fitDep(); };
  // (start from the game as it is now, every edit set aside; or go back to your last download, even if the game has
  // changed since: what it has for anything the game has changed since wins again, so check before downloading)
  $('bh-game').onclick = () => { if (!confirm('Start from the game\'s own behaviours, setting aside every edit (your downloads are not touched)?')) return; BASE = clone(GAME); setAll(BASE); changed(); build(); fitTop(); fitDep(); say('Started from the game as it is now.'); };
  $('bh-mine').onclick = () => {
    if (!SAVED) { say('No download saved in this browser yet.'); return; }
    if (savedOld && !confirm('The game has changed since your last download: loading it brings back its older values for anything changed since (the blacktips\' paths, for one). Load it anyway?')) return;
    BASE = fromSaved(SAVED); setAll(BASE); changed(); build(); fitTop(); fitDep(); say('Your last download loaded.');
  };
  if (savedOld) setTimeout(() => say('The game has changed since your last download, so this starts from the game as it is now (your edits that were added to it are in it). Your last download is still saved: Load my last download brings it back.'), 0);
  $('bh-dl').onclick = () => {
    const out = clone(TAB), schools = {};
    // (1.6: each added school (Clone, Add fish) carries its behaviour (b) and its fixed id: SCHB numbers only the game's own)
    out.x.forEach((c, i) => { const e = out.s[N0 + i]; if (e && Object.keys(e).length) c.b = e; });
    for (const j of Object.keys(out.s)) if (+j >= N0) delete out.s[j];
    for (const j in out.s) { const s = S[j], q = spOf(+j); schools[j] = { type: typeOf(+j), kind: KIND[s[7]], species: q ? q.id : null, home: [s[0], s[1], s[2]], radius: s[3], fishBefore: s[4] }; }
    const f = {
      format: 'atoll-behaviours', version: 2, made: new Date().toISOString(),
      engine: 'Atoll: Outer reef, creature-editor (behaviours: SCHB in source/src/world.js; MTB and BTB in source/src/shaders.js)',
      howToAdd: [
        'How the reef fish schools, the mantas and the blacktip reef sharks of Atoll: Outer reef swim, edited in the studio\'s Behaviours tab. The same at every detail level.',
        'To add it: replace const SCHX = [...] in source/src/world.js with code.SCHX (the schools and fish added in the studio, Clone and Add fish, with const SCHX_NEXT after it: the counter their keys come from; each with its own key, id: a number never given twice, its name, its home (at), its behaviour (b, as an SCHB entry), and either of (a copy of one of the game\'s schools, its number) or sp (a fish added anew: its species, and its row: R, count, size, dir, speed, kind (none: on Ultra only))), const SCHB = {...} with code.SCHB (the game\'s own schools only), and const MTB = {}, BTB = {}; in source/src/shaders.js with code.MTB_BTB. Then run npm run build in source/.',
        'SCHB, by school number (the order of SCH in makeWorld: its 15 big schools, then the clouds over the coral, then the clownfish): count, path ([x, y, z] waypoints of the closed loop it swims), speed (m/s), spread (x), bob ([height m, bobs per lap]), graze ([x, y, z, radius]), mode (\'graze\': its own way round its spot, or \'path\': along its path; both kept), gz (grazing: speed x, dir 1 or -1, spread x, bob [height m, rises per lap], band m over the coral, hide x, pulse x), vary, size, sdev. schools: what each numbered school is (for checking only).',
        'DENS (world.js, just before SCHX): the dens placed here (Add fish, one of a den): each with its key (id, from the same counter as SCHX), its name, its kind (DEN_KINDS in den.js), at (its mouth, [x, y, z]), dir ([round, up] in degrees: the way out of its hollow, its rocks turned with it), len (m), and if set: out, shy, wait, restless (how often and how much it comes further out or draws back, x), cave (its rock\'s size, x its kind\'s), form (its rock: 0 a coral head, 1 fallen rocks; else its kind\'s), shape (its rock\'s shape number; else from its key), hours. code.SCHX has it: replace const DENS = [...] too.',
        'Any entry (SCHB, an added school\'s b, MTB, BTB, GRB, RULES, RULES.whale and RULES.marlin) may have hours (24 characters, \'1\' there or \'0\' not, from midnight: when its creatures are in the sea; the game\'s day is noon, its night midnight) and name (a label of your own; the game goes by neither).',
        'Any path may have a second one, path2 (a closed loop too), and swap: the chance that, each time it comes to where the two meet, it takes the other one (the 1st blacktip\'s figure-eight is kept this way when its path is edited).',
        'MTB, by manta (its place in MANTA_C): path, speed, bob ([height, rises per lap]). BTB, by blacktip (1st: over the reef, 2nd and 3rd: round the lagoon, 4th and 5th: over the reef): path (each waypoint at its own depth), speed (its pace).',
        'In source/src/shaders.js also: const RULES = {...}, GRB = {}; becomes code.RULES_GRB (the rules of the sardines, the dolphins, the dragonfish, the lanternfish and the jellies; the grey reef shark\'s own loop), and the rows of const BIGS (humpback cow, her calf, blue marlin, grey reef shark, in that order) take the numbers of code.BIGS_rows (keep their comments).',
      ],
      SCHB: out.s, MTB: out.m, BTB: out.b, GRB: out.g[0], RULES: Object.fromEntries(RN.map((n) => [n, out.r[n]])), BIGS: out.r.bigs,
      SCHX: out.x,
      SCHX_NEXT: NEXT,
      DENS: out.d,
      code: { SCHX: `const DENS = ${JSON.stringify(out.d)};\nconst SCHX = ${JSON.stringify(out.x)};\nconst SCHX_NEXT = ${NEXT};`, SCHB: `const SCHB = ${JSON.stringify(out.s)};`, MTB_BTB: `const MTB = ${JSON.stringify(out.m)}, BTB = ${JSON.stringify(out.b)};`,
        RULES_GRB: `const RULES = ${JSON.stringify(Object.fromEntries(RN.map((n) => [n, out.r[n]])))}, GRB = ${JSON.stringify(out.g[0])};`,
        BIGS_rows: out.r.bigs.map((r) => '[' + r.join(', ') + '],').join('\n') }, schools,
    };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(f, null, 1)], { type: 'application/json' }));
    a.download = 'atoll-behaviours.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    BASE = clone(TAB); SAVED = clone(TAB); savedOld = false; try { localStorage.atollBehav = JSON.stringify(BASE); localStorage.atollBehavGame = gameKey; } catch {}
    dirty = false; info(); say('Downloaded atoll-behaviours.json: it is the default now (Reset comes back to it).');
  };
  // ---- the two views
  const TV = { c: $('bh-top'), cx: 0, cz: 0, s: 4 }, DV = { c: $('bh-dep'), x0: 0, s: 4, y0: 0, k: 8 };
  const size = (V) => { const c = V.c, w = c.clientWidth, h = c.clientHeight, d = Math.min(1.5, devicePixelRatio || 1); if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); V.bg = null; } V.w = w; V.h = h; V.d = d; const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); return g; };
  // top: x right, z down; s pixels a metre
  const tS = (x, z) => [TV.w / 2 + (x - TV.cx) * TV.s, TV.h / 2 + (z - TV.cz) * TV.s], tM = (sx, sy) => [TV.cx + (sx - TV.w / 2) / TV.s, TV.cz + (sy - TV.h / 2) / TV.s];
  function fitTop() {
    if (!sel) return; size(TV);
    if (kOf(sel) === 'd') { const d = got(); TV.cx = d.at[0]; TV.cz = d.at[2]; TV.s = Math.min(TV.w - 20, TV.h - 30) / 16; TV.bg = null; return; }
    if (kOf(sel) === 'r') { const n = rOf(sel); TV.cx = n === 'dolphins' ? 0 : F[CX]; TV.cz = n === 'dolphins' ? 0 : F[CZ]; const ext = n === 'dolphins' ? 260 + (D.rules.dolphins.ring ?? 50) : n === 'sardines' ? 170 : n === 'jellies' ? 60 : n === 'dragonfish' || n === 'lanternfish' ? 110 : Math.max(BIGS[BI[n]][8], BIGS[BI[n]][4]) * 1.2 + 20; TV.s = Math.min(TV.w, TV.h) / 2 / ext; TV.bg = null; return; }
    const P = [...pathOf(sel), ...(has2() && p2Of() ? p2Of() : [])]; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of P) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[2]); z1 = Math.max(z1, q[2]); }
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
  // ---- how tight the path turns, as the game will swim it (main.js: TURN, turnSafe): the least radius this swimmer can
  // turn at its speed, the line eased where it is tighter (the game's: kept while the path is unchanged), and how far
  // apart the two paths' ways are where they meet (degrees; the game eases the change over if they do not run together)
  const TKIND = { s: 'school', b: 'shark', m: 'manta', g: 'grey' };
  const turnOf = (k = sel) => (TKIND[kOf(k)] && !isGraze(k) ? turnR(TKIND[kOf(k)], got(k).speed ?? dflt(k).speed) : 0);
  let easeKey = '', easeP = null;
  const eased = (P, r) => { const key = r + JSON.stringify(P); if (key !== easeKey) { easeKey = key; easeP = turnSafe(P, r); } return easeP; };
  const meetAng = () => {
    const A = curve(pathOf(), 10), B = curve(p2Of(), 10); let bd = 1e18, i = 0, j = 0;
    A.forEach((p, a) => B.forEach((q, b) => { const d = (p[0] - q[0]) ** 2 + (p[2] - q[2]) ** 2; if (d < bd) { bd = d; i = a; j = b; } }));
    const tA = (C, k) => { const a = C[(k + C.length - 1) % C.length], c = C[(k + 1) % C.length]; return Math.atan2(c[2] - a[2], c[0] - a[0]); };
    let d = tA(B, j) - tA(A, i); d -= Math.PI * 2 * Math.round(d / (Math.PI * 2)); return Math.abs(d) * 180 / Math.PI;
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
    if (!sel || kOf(sel) === 'r') return [];
    if (kOf(sel) === 'd') { // (its den's mouth, and which way it faces: round)
      const d = got(), aim = () => { const yw = d.dir[0] * Math.PI / 180; return [d.at[0] + Math.cos(yw) * 2.5, d.at[2] + Math.sin(yw) * 2.5]; };
      return [{ id: 'dp', get: () => [d.at[0], d.at[2]], set: (x, z) => { d.at[0] = r2(x); d.at[2] = r2(z); } }, { id: 'da', rad: 1, get: aim, set: (x, z) => { d.dir[0] = Math.round(Math.atan2(z - d.at[2], x - d.at[0]) * 180 / Math.PI); } }];
    }
    const j = iOf(sel);
    if (isGraze(sel)) {
      const g = SCHB[j]?.graze || [S[j][0], S[j][1], S[j][2], S[j][3]];
      return [{ id: 'gp', get: () => [g[0], g[2]], set: (x, z) => { const G = grazeOf(j); G[0] = r2(x); G[2] = r2(z); } }, { id: 'gr', rad: 1, get: () => [g[0] + g[3], g[2]], set: (x) => { const G = grazeOf(j); G[3] = Math.max(0.2, r2(x - G[0])); } }];
    }
    return act().map((q, i) => ({ id: i, get: () => [q[0], q[2]], set: (x, z) => { const P = ownAct(); P[i][0] = r2(x); P[i][2] = r2(z); } }));
  }
  function drawTop() {
    const g = size(TV); g.fillStyle = '#0b1a24'; g.fillRect(0, 0, TV.w, TV.h);
    if (!sel) return;
    floorBg(g);
    if (kOf(sel) === 'r') { drawRulesTop(g); return; }
    if (kOf(sel) === 'd') { drawDenTop(g); return; }
    // the other schools near, faint
    g.lineWidth = 1;
    S.forEach((s, j) => { if ('s:' + j === sel) return; const [a, b] = tS(s[0], s[2]); if (a < -60 || b < -60 || a > TV.w + 60 || b > TV.h + 60) return; g.strokeStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.ellipse(a, b, s[3] * TV.s, s[3] * 0.6 * TV.s, 0, 0, Math.PI * 2); g.stroke(); });
    // the other path (faint), this one, where they meet
    const P2 = has2() ? p2Of() : null;
    if (P2) {
      const O = curve(two ? pathOf() : P2); g.strokeStyle = two ? 'rgba(255,230,107,.45)' : 'rgba(107,255,143,.45)'; g.lineWidth = 2; g.setLineDash([5, 4]); g.beginPath(); O.forEach((q, k) => { const [a, b] = tS(q[0], q[2]); k ? g.lineTo(a, b) : g.moveTo(a, b); }); g.closePath(); g.stroke(); g.setLineDash([]);
    }
    const C = curve(act()), rT = turnOf();
    g.strokeStyle = colA(); g.lineWidth = 2; g.beginPath(); C.forEach((q, k) => { const [a, b] = tS(q[0], q[2]); k ? g.lineTo(a, b) : g.moveTo(a, b); }); g.closePath(); g.stroke();
    // (its bends: orange where it turns nearly as tight as this swimmer can at its speed, red where tighter: there the
    // game eases it, the white line)
    if (rT) {
      g.lineWidth = 3.5; g.lineCap = 'round';
      for (let k = 0; k < C.length; k++) {
        const a = C[(k + C.length - 1) % C.length], b = C[k], c = C[(k + 1) % C.length], r = rad3(a, b, c);
        if (r >= rT * 1.5) continue;
        const [x0, y0] = tS((a[0] + b[0]) / 2, (a[2] + b[2]) / 2), [x1, y1] = tS((b[0] + c[0]) / 2, (b[2] + c[2]) / 2);
        g.strokeStyle = r < rT ? '#ff4d4d' : '#ff9c3b'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      }
      g.lineCap = 'butt';
      const Pe = eased(act(), rT);
      if (Pe !== act()) { g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.2; g.beginPath(); curve(Pe, 1).forEach((q, k) => { const [a, b] = tS(q[0], q[2]); k ? g.lineTo(a, b) : g.moveTo(a, b); }); g.closePath(); g.stroke(); }
    }
    if (P2 && meet().gap < 1e8) {
      // (white: they meet running together; orange: at an angle, or apart (the game eases the change over); red: at a
      // sharp angle, the change a wide swerve)
      const m = meet(), [a, b] = tS((m.a[0] + m.c[0]) / 2, (m.a[2] + m.c[2]) / 2), an = meetAng();
      g.strokeStyle = an > 60 ? '#ff4d4d' : an > 15 || m.gap > 2 ? '#ffb86b' : '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(a, b, 9, 0, Math.PI * 2); g.stroke();
      if (an > 15) { g.fillStyle = g.strokeStyle; g.font = '11px system-ui'; g.fillText(an.toFixed(0) + '°', a + 12, b - 8); }
    }
    // which way round: an arrow a third of the way
    { const k = Math.floor(C.length / 3), a = tS(C[k][0], C[k][2]), b = tS(C[k + 1][0], C[k + 1][2]), an = Math.atan2(b[1] - a[1], b[0] - a[0]); g.fillStyle = colA(); g.beginPath(); g.moveTo(b[0] + Math.cos(an) * 8, b[1] + Math.sin(an) * 8); g.lineTo(b[0] + Math.cos(an + 2.5) * 8, b[1] + Math.sin(an + 2.5) * 8); g.lineTo(b[0] + Math.cos(an - 2.5) * 8, b[1] + Math.sin(an - 2.5) * 8); g.fill(); }
    // its fish now (an edited school: as main.js has them)
    const e = E();
    if (kOf(sel) !== 's') { const [x, , z] = where(), [a, b] = tS(x, z); g.fillStyle = '#fff'; g.beginPath(); g.arc(a, b, 5, 0, Math.PI * 2); g.fill(); }
    else if (e) { g.fillStyle = 'rgba(255,255,255,.8)'; for (let k = 0; k < 60; k++) { const q = D.fish(e, (k * 0.618034) % 1, F[TIME], [0, 0, 0, 0, 0, 0]), [a, b] = tS(q[0], q[2]); g.fillRect(a - 1, b - 1, 2, 2); } }
    for (const h of topHandles()) {
      const [a, b] = tS(...h.get()); g.fillStyle = h === hot || (drag && drag.h && drag.h.id === h.id) ? '#fff' : h.rad ? '#ff9c6b' : colA();
      if (h.rad) { g.beginPath(); g.arc(a, b, 5, 0, Math.PI * 2); g.fill(); } else g.fillRect(a - 4, b - 4, 8, 8);
      if (!isGraze(sel)) {
        g.fillStyle = '#03222d'; g.font = '9px system-ui'; g.fillText(h.id + 1, a - 3, b + 3);
        const w = act()[h.id], tx = []; if (w && w[3] != null) tx.push(`${w[3]} m/s`); if (w && w[4] > 0) tx.push(`sprint ${Math.round(w[4] * 100)}%`);
        if (tx.length) { g.fillStyle = '#e8f4ff'; g.font = '10px system-ui'; g.fillText(tx.join(' · '), a + 7, b - 6); }
        if (h.id === selW) { g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.arc(a, b, 9, 0, Math.PI * 2); g.stroke(); }
      }
    }
    // the camera, where you are
    { const [a, b] = tS(F[CX], F[CZ]); g.strokeStyle = '#4fb3e8'; g.beginPath(); g.arc(a, b, 4, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.moveTo(a, b); g.lineTo(a + F[FX] * 14, b + F[FZ] * 14); g.stroke(); }
    $('bh-tl').textContent = `From above · ${isGraze(sel) ? 'drag the grazing point, the orange dot sizes its round' : 'drag the waypoints · double-click the line: add one · right-click one: remove it' + (turnOf() ? ` · bends: orange tight, red tighter than it can turn (${turnOf().toFixed(1)} m at its speed), eased as the white line` : '')} · wheel: zoom, right-drag: pan · ${(10 * TV.s).toFixed(0)} px = 10 m`;
  }
  // depth: along the path (m) right, depth down
  function depthData() {
    const P = act(), C = curve(P, 16), L = [0];
    for (let k = 1; k <= C.length; k++) { const a = C[k - 1], b = C[k % C.length]; L.push(L[k - 1] + Math.hypot(b[0] - a[0], b[2] - a[2])); }
    return { P, C, L, at: P.map((_, i) => L[C.findIndex((q) => q.i === i)]) };
  }
  const dS = (d, y) => [10 + d * DV.s, 18 + (DV.y0 - y) * DV.k], dM = (sx, sy) => [(sx - 10) / DV.s, DV.y0 - (sy - 18) / DV.k];
  function fitDep() {
    if (!sel) return; size(DV);
    if (kOf(sel) === 'r') return;
    if (kOf(sel) === 'd') { const y = got().at[1]; DV.s = (DV.w - 20) / 16; DV.y0 = Math.min(1.5, y + 7); DV.k = (DV.h - 30) / 14; return; }
    const { C, L } = depthData(); let lo = 0; for (const q of C) lo = Math.min(lo, q[1] - 3, floorAt(q[0], q[2]) - 1);
    DV.s = (DV.w - 20) / Math.max(L[L.length - 1], 1); DV.y0 = 1.5; DV.k = (DV.h - 30) / (DV.y0 - lo);
  }
  function depHandles() {
    if (!sel || kOf(sel) === 'r') return [];
    if (kOf(sel) === 'd') { // (its den's mouth's depth, and how steeply it faces up or down)
      const d = got(), aim = () => { const pt = d.dir[1] * Math.PI / 180; return [8 + Math.cos(pt) * 2.5, d.at[1] + Math.sin(pt) * 2.5]; };
      return [{ id: 'dy', get: () => [8, d.at[1]], set: (x, y) => { d.at[1] = r2(Math.min(-0.5, y)); } }, { id: 'dpt', rad: 1, get: aim, set: (x, y) => { d.dir[1] = Math.round(Math.max(-80, Math.min(85, Math.atan2(y - d.at[1], Math.max(0.2, x - 8)) * 180 / Math.PI))); } }];
    }
    const j = iOf(sel), dd = depthData();
    if (isGraze(sel)) { const g = SCHB[j]?.graze || [S[j][0], S[j][1], S[j][2], S[j][3]]; return dd.P.map((q, i) => ({ id: i, get: () => [dd.at[i], g[1]], set: (d, y) => { grazeOf(j)[1] = r2(Math.min(-0.3, y)); } })); }
    return dd.P.map((q, i) => ({ id: i, get: () => [dd.at[i], q[1]], set: (d, y) => { ownAct()[i][1] = r2(Math.min(-0.3, y)); } }));
  }
  function drawDep() {
    const g = size(DV); g.fillStyle = '#0b1a24'; g.fillRect(0, 0, DV.w, DV.h);
    if (!sel) return;
    if (kOf(sel) === 'r') { drawRulesDep(g); return; }
    if (kOf(sel) === 'd') { drawDenDep(g); return; }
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
    g.strokeStyle = colA(); g.lineWidth = 2; g.beginPath(); C.forEach((q, k) => { const [a, b] = dS(L[k], q[1]); k ? g.lineTo(a, b) : g.moveTo(a, b); }); { const [a, b] = dS(Lt, C[0][1]); g.lineTo(a, b); } g.stroke();
    for (const h of depHandles()) { const [a, b] = dS(...h.get()); g.fillStyle = h === hotD ? '#fff' : colA(); g.fillRect(a - 4, b - 4, 8, 8); if (!isGraze(sel)) { g.fillStyle = '#03222d'; g.font = '9px system-ui'; g.fillText(h.id + 1, a - 3, b + 3); } }
    g.fillStyle = 'rgba(255,255,255,.45)'; g.font = '10px system-ui';
    for (let y = 0; y > DV.y0 - DV.h / DV.k; y -= 5) { const [, b] = dS(0, y); g.fillText(`${-y} m`, DV.w - 34, b + 3); }
    $('bh-dl2').textContent = `Depth along the path (${Lt.toFixed(0)} m round): the surface, the bottom under it, the bobbing band · drag a waypoint up or down`;
  }
  let hotD = null;
  // a swimmer that comes by wherever you are: what its rules mean, round you (or round the atoll, the dolphins)
  function drawRulesTop(g) {
    const n = rOf(sel), [ya, yb] = tS(F[CX], F[CZ]), ring = (x, z, r, col, dash) => { const [a, b] = tS(x, z); g.strokeStyle = col; g.setLineDash(dash || []); g.beginPath(); g.arc(a, b, Math.max(1, r * TV.s), 0, Math.PI * 2); g.stroke(); g.setLineDash([]); };
    g.lineWidth = 1.5;
    if (n === 'whale' || n === 'marlin') {
      const B = BIGS[BI[n]]; ring(F[CX], F[CZ], B[7], '#ffe66b', [4, 3]); ring(F[CX], F[CZ], B[8], '#ffe66b'); ring(F[CX], F[CZ], B[4], 'rgba(255,255,255,.35)', [2, 4]);
      $('bh-tl').textContent = 'From above · round you: how near its pass comes (dashed: least, solid: most), and half its length (faint) · the white dot: where it is now';
    } else if (n === 'sardines') {
      ring(F[CX], F[CZ], 40, 'rgba(255,230,107,.6)', [4, 3]); ring(F[CX], F[CZ], 150, 'rgba(255,255,255,.3)', [2, 4]);
      const q = D.sc(); if (q) ring(q[0], q[2], q[3], '#ffe66b');
      $('bh-tl').textContent = 'From above · a school turns up 150 m out to sea from you and drifts in to 40 m (dashed) · the yellow ring: the school now, its radius';
    } else if (n === 'dragonfish' || n === 'lanternfish' || n === 'jellies') {
      const C = n === 'jellies' ? 30 : 40, R = n === 'jellies' ? 1 : 2, X0 = Math.floor(F[CX] / C), Z0 = Math.floor(F[CZ] / C);
      g.strokeStyle = 'rgba(255,230,107,.55)'; g.setLineDash([3, 3]);
      for (let a = -R; a <= R + 1; a++) { const [p0, q0] = tS((X0 + a) * C, (Z0 - R) * C), [p1, q1] = tS((X0 + a) * C, (Z0 + R + 1) * C); g.beginPath(); g.moveTo(p0, q0); g.lineTo(p1, q1); g.stroke(); const [r0, s0] = tS((X0 - R) * C, (Z0 + a) * C), [r1, s1] = tS((X0 + R + 1) * C, (Z0 + a) * C); g.beginPath(); g.moveTo(r0, s0); g.lineTo(r1, s1); g.stroke(); }
      g.setLineDash([]);
      $('bh-tl').textContent = `From above · the ${C} m ${n === 'jellies' ? 'columns' : n === 'dragonfish' ? 'squares' : 'cells'} round you (each may have ${n === 'jellies' ? 'a group' : n === 'dragonfish' ? 'one' : 'a shoal'}, by its chance) · they move with you`;
    } else {
      const R = D.rules.dolphins.ring ?? 50; ring(0, 0, 120 + R, '#ffe66b', [4, 3]); ring(0, 0, 220 + R, '#ffe66b');
      const P = D.dp(); if (P.st) { const [a, b] = tS(P.x, P.z); g.fillStyle = '#fff'; g.beginPath(); g.arc(a, b, 5, 0, Math.PI * 2); g.fill(); }
      $('bh-tl').textContent = 'From above · the atoll: the pod patrols a ring between the two circles (the reef\'s edge plus the ring setting) · the white dot: the pod now';
    }
    if (n === 'whale' || n === 'marlin') { const o = 68 + BI[n] * 12; if (UB[o + 3] > 0) { const [a, b] = tS(UB[o], UB[o + 2]); g.fillStyle = '#fff'; g.beginPath(); g.arc(a, b, 5, 0, Math.PI * 2); g.fill(); } }
    g.strokeStyle = '#4fb3e8'; g.beginPath(); g.arc(ya, yb, 4, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.moveTo(ya, yb); g.lineTo(ya + F[FX] * 14, yb + F[FZ] * 14); g.stroke();
  }
  function drawRulesDep(g) {
    const n = rOf(sel), bottom = floorAt(F[CX], F[CZ]);
    let mid = 0, half = 0, label = '';
    if (n === 'whale' || n === 'marlin') { const B = BIGS[BI[n]]; mid = B[5]; half = B[6]; label = 'its depth and the swing round it'; }
    else if (n === 'sardines') { const R = D.rules.sardines; mid = -(R.depth ?? 18); half = (R.radius ?? 7) * 0.8 + (R.bob ? R.bob[0] : 0); label = 'the school: its depth, its height and its rise and fall'; }
    else if (n === 'dragonfish') { const R = D.rules.dragonfish; mid = Math.min(bottom, -(R.floor ?? 154)) + (R.height ?? 2.5); half = 0.6; label = `${bottom > -(R.floor ?? 154) ? 'none here: the floor is not deep enough; this is ' : ''}its height over the floor (the floor at least ${R.floor ?? 154} m down)`; }
    else if (n === 'lanternfish') { const R = D.rules.lanternfish; mid = -(R.depth ?? 150) - 10; half = 10; label = `the shoals: below ${R.depth ?? 150} m, at least ${R.clear ?? 10} m off the floor`; }
    else if (n === 'jellies') { const R = D.rules.jellies; mid = -((R.top ?? 6) + (R.bottom ?? 26)) / 2; half = ((R.bottom ?? 26) - (R.top ?? 6)) / 2; label = 'the depths the groups hang between (at least 3 m off the floor)'; }
    else { mid = -(D.rules.dolphins.depth ?? 2.8); half = 0.6; label = 'the pod\'s depth (leaping: up out of the water)'; }
    const lo = Math.min(mid - half - 5, Math.max(bottom, n === 'dragonfish' || n === 'lanternfish' ? -420 : -80)), k = (DV.h - 30) / (1.5 - lo), y = (v) => 18 + (1.5 - v) * k;
    g.strokeStyle = '#4fb3e8'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(10, y(0)); g.lineTo(DV.w - 10, y(0)); g.stroke();
    if (bottom > lo) { g.fillStyle = 'rgba(205,190,150,.35)'; g.fillRect(10, y(bottom), DV.w - 20, DV.h - y(bottom)); g.strokeStyle = '#cdbe96'; g.beginPath(); g.moveTo(10, y(bottom)); g.lineTo(DV.w - 10, y(bottom)); g.stroke(); }
    g.fillStyle = 'rgba(255,230,107,.15)'; g.fillRect(10, y(mid + half), DV.w - 20, Math.max(2, y(mid - half) - y(mid + half)));
    g.strokeStyle = '#ffe66b'; g.lineWidth = 2; g.beginPath(); g.moveTo(10, y(mid)); g.lineTo(DV.w - 10, y(mid)); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.45)'; g.font = '10px system-ui'; const st = lo < -150 ? 50 : lo < -60 ? 20 : 10; for (let v = 0; v > lo; v -= st) g.fillText(`${-v} m`, DV.w - 34, y(v) + 3);
    $('bh-dl2').textContent = `Depth · the surface, the bottom under you${bottom < -80 ? ' (far below)' : ''}, ${label}`;
  }
  const drawAll = () => { if (SX.cur() !== 'behav') return; drawTop(); drawDep(); };
  // ---- pointer: drag points, add, remove, pan, zoom
  const pos = (e, c) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const nearest = (H, sx, sy, toS) => { let b = null, bd = 10; for (const h of H) { const [a, c] = toS(...h.get()), d = Math.hypot(a - sx, c - sy); if (d < bd) { bd = d; b = h; } } return b; };
  TV.c.addEventListener('contextmenu', (e) => e.preventDefault()); DV.c.addEventListener('contextmenu', (e) => e.preventDefault());
  TV.c.addEventListener('pointerdown', (e) => {
    const [sx, sy] = pos(e, TV.c), h = nearest(topHandles(), sx, sy, tS);
    if (e.button === 2 && h && !isGraze(sel) && !h.rad && kOf(sel) !== 'd') { const P = ownAct(); if (P.length > 3) { P.splice(h.id, 1); selW = -1; changed(); build(); } return; }
    if (e.button === 0 && h && e.shiftKey && !isGraze(sel) && kOf(sel) !== 'r' && kOf(sel) !== 'd') { ownAct(); if (p2Of()) ownPath2(); drag = { whole: true, at: tM(sx, sy), V: 'top' }; TV.c.setPointerCapture(e.pointerId); return; }
    if (e.button === 0 && h) { drag = { h, V: 'top' }; TV.c.setPointerCapture(e.pointerId); return; }
    drag = { pan: true, sx, sy, cx: TV.cx, cz: TV.cz, V: 'top' }; TV.c.setPointerCapture(e.pointerId);
  });
  TV.c.addEventListener('pointermove', (e) => {
    const [sx, sy] = pos(e, TV.c);
    if (!drag) { const h = nearest(topHandles(), sx, sy, tS); if (h?.id !== hot?.id) { hot = h; drawTop(); } return; }
    if (drag.pan) { TV.cx = drag.cx - (sx - drag.sx) / TV.s; TV.cz = drag.cz - (sy - drag.sy) / TV.s; TV.bg = null; drawTop(); return; }
    if (drag.whole) { const [x, z] = tM(sx, sy), dx = x - drag.at[0], dz = z - drag.at[1]; drag.at = [x, z]; for (const P of [got().path, got().path2]) if (P) for (const q of P) { q[0] = r2(q[0] + dx); q[2] = r2(q[2] + dz); } }
    else drag.h.set(...tM(sx, sy));
    changedLive(); drawAll(); drag.moved = true;
  });
  TV.c.addEventListener('pointerup', () => {
    if (drag && drag.moved) changed(isGraze(sel)); // (a grazing school moved: its fish made again at its new spot, once let go)
    else if (drag && drag.h && typeof drag.h.id === 'number') { selW = selW === drag.h.id ? -1 : drag.h.id; build(); drawTop(); }
    drag = null;
  });
  TV.c.addEventListener('wheel', (e) => { e.preventDefault(); const [sx, sy] = pos(e, TV.c), [x, z] = tM(sx, sy); TV.s *= Math.exp(-e.deltaY * 0.0015); TV.cx = x - (sx - TV.w / 2) / TV.s; TV.cz = z - (sy - TV.h / 2) / TV.s; TV.bg = null; drawTop(); }, { passive: false });
  TV.c.addEventListener('dblclick', (e) => {
    if (!sel || isGraze(sel) || kOf(sel) === 'd' || kOf(sel) === 'r') return;
    const [sx, sy] = pos(e, TV.c), P = act(), C = curve(P); let bi = -1, bd = 14;
    C.forEach((q) => { const [a, b] = tS(q[0], q[2]), d = Math.hypot(a - sx, b - sy); if (d < bd) { bd = d; bi = q.i; } });
    if (bi < 0) return;
    const Q = ownAct(), a = Q[bi], c = Q[(bi + 1) % Q.length], [x, z] = tM(sx, sy);
    Q.splice(bi + 1, 0, [r2(x), r2((a[1] + c[1]) / 2), r2(z)]); selW = -1; changed(); build(); fitDep(); drawAll();
  });
  DV.c.addEventListener('pointerdown', (e) => { const [sx, sy] = pos(e, DV.c), h = nearest(depHandles(), sx, sy, dS); if (h) { drag = { h, V: 'dep' }; DV.c.setPointerCapture(e.pointerId); } });
  DV.c.addEventListener('pointermove', (e) => {
    const [sx, sy] = pos(e, DV.c);
    if (!drag) { const h = nearest(depHandles(), sx, sy, dS); if (h?.id !== hotD?.id) { hotD = h; drawDep(); } return; }
    drag.h.set(...dM(sx, sy)); D.set(); drawAll(); drag.moved = true;
  });
  DV.c.addEventListener('pointerup', () => { if (drag && drag.moved) { changed(isGraze(sel)); build(); } drag = null; });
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
  SX.onShow('behav', () => { if (!started) { started = true; fishSel.value = fishOrder[2]; fillCopies(); go(); } else { if ((OB.on || $('bh-swim').checked) && stu) studioOn(false); fitTop(); fitDep(); drawAll(); } });
  // (another tab: its own camera again)
  for (const t of ['editor', 'viewer', 'sound']) SX.onShow(t, () => { OB.on = false; });
  self.BHDEV = { pick, sel: () => sel, topHandles, depHandles, tS, dS, TV, DV, go, E }; // (for tests)
}
