// ---------------------------------------------------------------- the creature viewer (studio.html only)
// Pick a creature, and its own actions come up: how it swims, where it is held, the dolphin's leaps, the blacktip's
// surface swim, a reef species alone or as a school on the reef (frightened by a passing shark or manta, its school
// settings tried live), the splash sounds; and the things that come by out in the world (whales, marlin, sharks,
// dolphins, sardines, the deep ones). The studio's camera: drag to turn round it, wheel nearer / farther.
{
  const $ = (id) => document.getElementById(id);
  const P = SX.tab('viewer', 'Fish viewer');
  P.innerHTML = `
<div class="bar"><select id="vw-pick" style="flex:1"></select></div>
<div class="scroll" id="vw-body"></div>
<div style="padding:6px 12px;border-top:1px solid #1d3442;font-size:12px;color:#9fb6c2" id="vw-status"></div>`;
  const body = $('vw-body'), say = (t) => ($('vw-status').textContent = t);
  const pick = $('vw-pick');
  // the menu: the big creatures (the studio's), the dolphin, every reef species
  const ITEMS = [...STU.map((s, k) => s && ({ kind: 'big', k, name: s[0] })).filter(Boolean), { kind: 'dolphin', name: 'spinner dolphin' }, ...REEF_SPECIES.map((s, k) => ({ kind: 'reef', k, name: s.name }))];
  {
    const g1 = document.createElement('optgroup'); g1.label = 'Big creatures'; pick.append(g1);
    const g2 = document.createElement('optgroup'); g2.label = 'Reef fish (Ultra detail in the game)'; pick.append(g2);
    ITEMS.forEach((it, i) => { const o = document.createElement('option'); o.value = i; o.textContent = it.name; (it.kind === 'reef' ? g2 : g1).append(o); });
  }
  // small builders: a heading, a row of buttons, a slider bound to a getter / setter
  const h4 = (t) => { const h = document.createElement('h4'); h.textContent = t; body.append(h); };
  const note = (t) => { const p = document.createElement('p'); p.className = 'n'; p.textContent = t; body.append(p); };
  const row = (...bs) => { const d = document.createElement('div'); for (const [t, f, on] of bs) { const b = document.createElement('button'); b.className = 'b' + (on && on() ? ' on' : ''); b.textContent = t; b.onclick = () => { b.blur(); f(); refresh(); }; d.append(b); } body.append(d); return d; };
  const slider = (name, lo, hi, step, get, set, fmt = (v) => (+v).toFixed(2)) => {
    const l = document.createElement('label'); l.className = 'r';
    const i = document.createElement('input'); i.type = 'range'; i.min = lo; i.max = hi; i.step = step; i.value = get();
    const o = document.createElement('output'); o.textContent = fmt(get());
    i.oninput = () => { set(+i.value); o.textContent = fmt(+i.value); };
    l.append(name, i, o); body.append(l); sliders.push(() => { i.value = get(); o.textContent = fmt(get()); });
  };
  let sliders = [], refreshT = 0;
  const refresh = () => { clearTimeout(refreshT); refreshT = setTimeout(build, 30); };
  const studio = () => { if (!stu) studioOn(true); };
  const cur = () => ITEMS[+pick.value];
  // where to look from: the studio's camera round the creature
  const VW = [['Side', PI / 2, 0], ['Other side', -PI / 2, 0], ['Above', PI / 2, 1.45], ['Below', PI / 2, -1.45], ['Head-on', 0, 0], ['Behind', PI, 0], ['3/4', PI / 4, 0.35]];
  const common = (L) => {
    h4('View');
    row(...VW.map(([t, y, p]) => [t, () => { stYaw = y; stPit = p; }]), ['Key help on the scene', () => SX.root.classList.toggle('help'), () => SX.root.classList.contains('help')]);
    slider('Camera distance (m)', L * 0.35, L * 10, L / 100, () => stD, (v) => { stD = v; }, (v) => (+v).toFixed(1));
    h4('Held at the studio spot');
    row([stSwim ? 'Hold it still' : 'Let it swim', () => { stSwim = !stSwim; }], ['Back to the middle', () => { stOff = 0; }]);
    slider('Depth (m)', -1, 40, 0.05, () => -stY, (v) => { stY = -v; }, (v) => (+v).toFixed(1));
    slider('Forward / back (m)', -max(8, L * 3), max(8, L * 3), 0.05, () => stOff, (v) => { stOff = v; }, (v) => (+v).toFixed(1));
  };
  const clock = () => {
    h4('Time and light');
    row(...[[1, 'Normal'], [0.5, '1/2'], [0.25, '1/4'], [0.125, '1/8']].map(([k, t]) => [t, () => { TSC = k; F[DEVT] = 1; }, () => TSC === k]));
    slider('Light', 0.05, 4, 0.01, () => F[LITE], (v) => { F[LITE] = v; F[DEVT] = 1; });
    row(['Torch on / off', () => torchT()]);
  };
  const splashes = () => {
    h4('Splash sounds');
    row(['Dive in', () => { sound(); SPL.snd && SPL.snd(true, 1, 0, false); }], ['Big landing', () => { sound(); SPL.snd && SPL.snd(true, 1, 0.9, false); }], ['Breaking out', () => { sound(); SPL.snd && SPL.snd(false, 1, 0, false); }]);
    row(['Dive in (heard under)', () => { sound(); SPL.snd && SPL.snd(true, 1, 0, true); }], ['Big landing (under)', () => { sound(); SPL.snd && SPL.snd(true, 1, 0.9, true); }], ['Breaking out (under)', () => { sound(); SPL.snd && SPL.snd(false, 1, 0, true); }]);
  };
  // ---- a reef species: one fish, a school on the reef, its school settings
  let schoolSp = -1;
  function reef(k) {
    const S = REEF_SPECIES[k], L = reefL(k);
    h4('One fish, at the studio spot');
    row(['Show it', () => { studio(); studioReef(k); stSwim = true; }]);
    row(...[['cruise', 'Cruising'], ['burst', 'Burst'], ['turn', 'Turning'], ['graze', 'Pecking']].map(([a, t]) => [t, () => { stAnim = a; stSwim = true; }, () => stAnim === a]));
    common(L);
    h4('A school on the reef');
    note('Takes you out of the studio spot to a reef school of this species (the reef fish as they live in the game, Ultra detail), and can add a school of its own in front of you.');
    row(['Go to one of its schools', () => goToSchool(k)], ['Add a school in front of you', () => addSchool(k)], ['Remove the added schools', () => { for (const g of [...REEF.groups]) REEF.removeGroup(g); }]);
    row(['A blacktip passes', () => passBy(4, 3.5)], ['A manta passes', () => passBy(-3, 6)], ['Scare them', () => scareNow()]);
    h4('School settings (try them live)');
    note('Changed values apply at once to the fish of this species, in the reef and here (the shader is rebuilt). Export them from the Fish editor.');
    const nums = (o, path) => {
      for (const key of Object.keys(o)) {
        const v = o[key];
        if (typeof v === 'number') {
          const a = Math.abs(v) || 1, lo = v < 0 ? v * 3 : 0, hi = v < 0 ? 0 : Math.max(a * 3, 1);
          slider(path + key, lo, hi, a / 200, () => o[key], (x) => { o[key] = x; reCompile(); });
        } else if (v && typeof v === 'object' && !Array.isArray(v)) nums(v, path + key + '.');
      }
    };
    const top = {}; for (const key of ['cruiseBL', 'oldSpeed', 'spread', 'oldKeep', 'oldScale', 'minDepth']) if (typeof S[key] === 'number') top[key] = 1;
    for (const key in top) slider(key, 0, Math.max(S[key] * 3, 1), Math.max(S[key], 0.01) / 200, () => S[key], (x) => { S[key] = x; reCompile(); });
    for (const key of ['origMotion', 'pulse', 'dart', 'picks', 'flash', 'hide', 'climb', 'reefBand']) if (S[key] && typeof S[key] === 'object' && !Array.isArray(S[key])) nums(S[key], key + '.');
    if (S.swim) nums(S.swim, 'swim.');
  }
  let rcT = 0;
  const reCompile = () => { clearTimeout(rcT); rcT = setTimeout(() => SX.recompileReef && SX.recompileReef(), 300); };
  function goToSchool(k) {
    const H = Wd.fish, n = H.length / 8, A = Float32Array.from(H); REEF.oldSort(A, n);
    const s = REEF.oldSegs.find((q) => q.sp === k);
    if (!s) { say('None of its schools on the reef right now.'); return; }
    const o = (s.o + (Math.random() * s.n | 0)) * 8, x = A[o], y = A[o + 1], z = A[o + 2], R = A[o + 3];
    if (stu) studioOn(false);
    const d = R + 3.5;
    lookAt(x + d * 0.8, y + 1.2, z + d * 0.6, x, y, z); schoolSp = k;
    say(`At a school of ${REEF_SPECIES[k].name}. Swim with the arrows, Q / E down / up; back to the studio: pick a creature again.`);
  }
  function addSchool(k) {
    if (stu) studioOn(false);
    const x = F[CX] + F[FX] * 4, y = F[CY] + F[FY] * 4, z = F[CZ] + F[FZ] * 4;
    REEF.addGroup({ species: REEF_SPECIES[k].id, x, y, z, count: 24, radius: reefL(k) * 6 }); schoolSp = k;
    say(`A school of ${REEF_SPECIES[k].name} added 4 m ahead.`);
  }
  // a fake shark or manta crossing in front of you (REEF.testPred: the schools shy from it as from a real one)
  function passBy(r, len) { REEF.testPred = { x: F[CX] + F[FX] * 6, y: F[CY], z: F[CZ] + F[FZ] * 6, dx: -F[FZ] * 24, dz: F[FX] * 24, len, r, t0: undefined }; say(r > 0 ? 'A blacktip crosses in front of you.' : 'A manta crosses in front of you.'); }
  function scareNow() { for (const g of REEF.groups) REEF.scare(g.cx, g.cy, g.cz, 7); say('Scared.'); }
  // ---- the big ones
  function big(k) {
    const s = STU[k], L = s[2];
    h4(s[0] + `, ${L} m`);
    row(['Show it', () => { studio(); studioPick(k); }]);
    common(L);
    if (k === 2) {
      h4('Surface swim (the blacktip)');
      row(['Fin out all the way round', () => { studio(); studioPick(2); stSurf = stTop = true; stA = 0; wkReset(); }, () => stSurf && stTop],
        ['Rising and diving', () => { studio(); studioPick(2); stSurf = true; stTop = false; stA = 0; wkReset(); }, () => stSurf && !stTop],
        ['Off', () => { stSurf = false; stTop = false; wkReset(); }, () => !stSurf]);
    }
    splashes();
  }
  function dolphin() {
    h4('Spinner dolphin, 2 m');
    if (!NDL) { note('The dolphins are High detail only: reload the studio at High or Ultra (the game menu, Detail).'); return; }
    row(['Show it', () => { studio(); studioPick(5); }]);
    const leap = (t) => { studio(); if (!stDol) studioPick(5); const d = SOLO.d; if (d && !d.J && !d.prep) { SOLO.type = t; d.prep = F[TIME] + 1.2; d.prepT = t; } F[DEVT] = 1; };
    h4('Leaps');
    row(['Leap', () => leap(0)], ['Porpoising', () => leap(1)], ['Spin leap', () => leap(2)], ['Tail-over-head', () => leap(3)]);
    row([SOLO.man ? 'Leap each kind in turn by itself' : 'Leap only when told', () => { SOLO.man = !SOLO.man; if (SOLO.d) SOLO.d.jNext = SOLO.man ? 1e9 : F[TIME] + 1; }],
      [SOLO.hold ? 'Swim on again' : 'Stop here (swimming on the spot)', () => { SOLO.hold = !SOLO.hold; }]);
    h4('View');
    row(...VW.map(([t, y, p]) => [t, () => { stYaw = y; stPit = p; }]));
    slider('Camera distance (m)', 1, 40, 0.1, () => stD, (v) => { stD = v; }, (v) => (+v).toFixed(1));
    splashes();
  }
  // ---- out in the world (around you, out of the studio spot)
  function world() {
    h4('Out in the world');
    note('These come by around you in the game itself: leave the studio spot first (the button), then call them. Free swim: arrows to turn and swim, Q / E down / up, Shift faster.');
    row([stu ? 'Leave the studio spot (swim freely)' : 'Back to the studio spot', () => studioOn(!stu)]);
    row(['Whales', () => callPass(WHALE_I)], ['Marlin', () => callPass(MARLIN_I)], ['Grey reef shark', () => callPass(GREY_I)], ['Blacktip circling you', () => callSurf()]);
    row(['Dolphins passing', () => callDolphins()], ['Dolphins hunting sardines', () => callDolphinHunt()], ['A dolphin leaping', () => dolphinLeap()]);
    row(['Sardine school', () => newSchool(true)], ['Lanternfish (deep)', () => callDeep(false)], ['Dragonfish (deep)', () => callDeep(true)], ['Jellies', () => callJellies()]);
    row(['Send them all away', () => sendAway()]);
    note('The sardine ball\'s own settings (its wave, spread and speed) are fixed in its shader for now: they come with the next step.');
  }
  function build() {
    sliders = []; body.textContent = '';
    const it = cur();
    if (it.kind === 'reef') reef(it.k); else if (it.kind === 'dolphin') dolphin(); else big(it.k);
    clock(); world();
  }
  pick.onchange = () => {
    const it = cur(); studio();
    if (it.kind === 'reef') studioReef(it.k); else if (it.kind === 'dolphin') { if (NDL) studioPick(5); } else studioPick(it.k);
    build();
  };
  // keep the sliders in step with the keys and the mouse (the studio's own: Q / E, W / S, wheel)
  setInterval(() => { if (SX.cur() === 'viewer') for (const f of sliders) f(); }, 400);
  SX.onShow('viewer', () => { if (!body.childElementCount) { pick.value = 2; pick.onchange(); } else build(); });
}
