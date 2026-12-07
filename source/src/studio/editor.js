// ---------------------------------------------------------------- the creature editor (studio.html only)
// One creature held in the studio's spot (drawn by the game itself, in its water and light), its shape edited in the
// side, front and top views under the scene, its colours, look and shader in the panel; Export gives the changes, or the
// whole creature as a file to give the simulation (and an LLM) to add it. Today: the reef fish species; the big
// creatures come next (listed, not yet editable).
{
  const $ = (id) => document.getElementById(id);
  const P = SX.tab('editor', 'Fish editor');
  P.innerHTML = `
<div class="bar"><select id="fe-species" style="flex:1"></select></div>
<div class="bar">
  <button class="b" data-v="side">Side</button><button class="b" data-v="other">Other side</button><button class="b" data-v="above">Above</button><button class="b" data-v="below">Below</button><button class="b" data-v="head">Head-on</button><button class="b" data-v="tail">Behind</button><button class="b" data-v="q34">3/4</button>
  <label style="display:flex;gap:3px;align-items:center"><input type="checkbox" id="fe-swim" checked>Swim</label>
  <label style="display:flex;gap:3px;align-items:center"><input type="checkbox" id="fe-turn">Turntable</label>
  <label style="display:flex;gap:3px;align-items:center" title="Left-drag moves the views instead of rotating / editing (or hold Space over the outline views; right-drag always moves)"><input type="checkbox" id="fe-pan">&#9995; Pan</label>
  <button class="b" id="fe-fit" title="Back to the fish and fit the side, front and top views">Fit all</button>
</div>
<div id="fe-tabs" style="display:flex;border-bottom:1px solid #1d3442">
  <button data-tab="shape" class="on">Shape</button><button data-tab="colours">Colours</button><button data-tab="look">Look</button><button data-tab="shader">Shader</button><button data-tab="export">Export</button>
</div>
<div class="scroll fe-tab" id="tab-shape">
  <p class="n">The side, front and top views are under the scene. <b>Select:</b> click a point; Shift+click adds / removes; drag on empty space: a box (Shift adds, Alt removes); Ctrl+A all in the view under the mouse; Esc clears. <b>Move:</b> drag a selected point, or the arrow keys (Shift: bigger steps). <b>S</b> scale / <b>R</b> rotate round the selection's centre (click or Enter keeps, Esc cancels). Double-click a line adds a point, right-click removes one, Ctrl+Z undoes. The yellow diamonds are the section stations: drag them along the fish, click one to edit it in the front view.</p>
  <div style="display:flex;gap:8px;align-items:center;margin:6px 0 10px"><label style="display:flex;gap:4px"><input type="checkbox" id="fe-soft">Soft selection (O)</label><span>radius</span><input type="range" id="fe-softr" min=".005" max=".3" step=".005" style="width:110px"><output></output></div>
  <div id="fe-nums"></div>
</div>
<div class="scroll fe-tab" id="tab-colours" hidden><p class="n">Every colour written in this species' shader, by where it is used. Changes show at once.</p><div id="fe-cols"></div></div>
<div class="scroll fe-tab" id="tab-look" hidden><div id="fe-look"></div></div>
<div class="scroll fe-tab" id="tab-shader" hidden><textarea id="fe-code" spellcheck="false" style="height:58vh;white-space:pre;tab-size:2"></textarea><button class="b" id="fe-compile">Compile (Ctrl+Enter)</button><button class="b" id="fe-code-reset">Reload from the current colours</button><div id="fe-err" style="color:#ff9d9d;white-space:pre-wrap;font:12px ui-monospace,monospace;margin-top:6px"></div></div>
<div class="scroll fe-tab" id="tab-export" hidden>
  <p class="n"><b>Creature file:</b> the whole species (shape, swimming, behaviour, where it lives, look, colours and shader) as one file, to give the simulation and the LLM that adds it. <b>Changes:</b> only what you changed, as text to paste.</p>
  <button class="b" id="fe-file">Download creature file</button><button class="b" id="fe-copy">Copy changes</button><button class="b" id="fe-export">Refresh</button><button class="b" id="fe-reset">Undo all edits of this species</button>
  <textarea id="fe-out" spellcheck="false" style="height:52vh;white-space:pre;margin-top:6px"></textarea>
</div>
<div style="padding:6px 12px;border-top:1px solid #1d3442;font-size:12px;color:#9fb6c2;display:flex;justify-content:space-between;gap:8px"><span id="fe-status"></span><span id="fe-xy"></span></div>`;
  SX.two.innerHTML = `
<div id="fe2" style="display:grid;height:100%;grid-template-rows:1fr 6px var(--feh,13vh);grid-template-columns:1fr 6px var(--few,31vh);background:#0b1a24">
  <canvas id="fe-side" style="grid-row:1;grid-column:1"></canvas>
  <div class="sxg" id="feg0" style="grid-row:1;grid-column:2;cursor:col-resize"></div>
  <div id="fwrap" style="grid-row:1;grid-column:3;position:relative;min-width:0;min-height:0"><canvas id="fe-front" style="position:absolute;inset:0;width:100%;height:100%"></canvas>
    <div id="stbar" style="position:absolute;left:4px;right:4px;bottom:4px;display:flex;flex-wrap:wrap;gap:3px"><button class="b" id="fe-st-start">Start sections</button><button class="b" id="fe-st-prev">&#9664;</button><button class="b" id="fe-st-next">&#9654;</button><button class="b" id="fe-st-add">Add station</button><button class="b" id="fe-st-del">Remove</button><button class="b" id="fe-st-copy">Copy to next</button><button class="b" id="fe-st-all">Copy to all</button><button class="b" id="fe-st-off">Back to lens</button></div></div>
  <div class="sxg" id="feg1" style="grid-row:2;grid-column:1/4;cursor:row-resize"></div>
  <canvas id="fe-top" style="grid-row:3;grid-column:1/4"></canvas>
</div>`;
  {
    const css = document.createElement('style');
    css.textContent = `#fe-tabs button{flex:1;background:none;border:0;color:#9fb6c2;padding:7px 0;cursor:pointer;border-bottom:2px solid transparent;font:12px system-ui}#fe-tabs button.on{color:#fff;border-bottom-color:#4fb3e8}
#fe2 canvas{position:relative;width:100%;height:100%;display:block;touch-action:none;min-width:0;min-height:0;cursor:default;transition:none;filter:none!important;transform:none!important;opacity:1!important}
#fe2 #fe-front{position:absolute}
#tab-look label,#fe-nums label{display:grid;grid-template-columns:130px 1fr 44px;gap:6px;align-items:center;margin:3px 0;font-size:12px}#fe-nums label{grid-template-columns:1fr 110px}
.col{display:grid;grid-template-columns:34px 120px 1fr;gap:6px;align-items:center;margin:3px 0;font-size:11px}.col span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#9fb6c2}.col input[type=color]{width:34px;height:22px;padding:0;border:0;background:none}
body.panning #fe-side,body.panning #fe-front,body.panning #fe-top,body.panning #sxv canvas{cursor:grab}`;
    document.head.append(css);
    // the bars inside the outline views (front view width, top view height), kept like the studio's own
    const root = $('fe2'), DEF = { few: '31vh', feh: '13vh' };
    try { const s = JSON.parse(localStorage.atollEdLayout || '{}'); for (const k in DEF) if (s[k]) root.style.setProperty('--' + k, s[k]); } catch {}
    const px = (k) => { const v = getComputedStyle(root).getPropertyValue('--' + k).trim() || DEF[k]; return parseFloat(v) * (v.endsWith('vh') ? innerHeight / 100 : 1); };
    for (const [id, k, ax] of [['feg0', 'few', 'x'], ['feg1', 'feh', 'y']]) {
      const g = $(id); let st = null;
      g.addEventListener('pointerdown', (e) => { st = { p: ax === 'x' ? e.clientX : e.clientY, v: px(k) }; g.setPointerCapture(e.pointerId); e.preventDefault(); });
      g.addEventListener('pointermove', (e) => { if (!st) return; const d = (ax === 'x' ? e.clientX : e.clientY) - st.p; root.style.setProperty('--' + k, Math.round(Math.max(60, st.v - d)) + 'px'); SX.resized(); });
      g.addEventListener('pointerup', () => { st = null; try { const o = {}; for (const q in DEF) { const v = root.style.getPropertyValue('--' + q); if (v) o[q] = v; } localStorage.atollEdLayout = JSON.stringify(o); } catch {} SX.resized(); });
      g.addEventListener('dblclick', () => { root.style.removeProperty('--' + k); SX.resized(); });
    }
  }
  const say = (t) => ($('fe-status').textContent = t);
  const TAUf = PI * 2;
  // ---------------- the species and their edits ----------------
  const SP = REEF_SPECIES;
  const clone = (o) => JSON.parse(JSON.stringify(o, (k, v) => (k === '_f' ? undefined : v)));
  const ORIG = SP.map((s) => ({ geo: clone(s.geo), swim: clone(s.swim), look: clone(s.look || {}), wgsl: s.wgsl }));
  let sel = 0, cols = [], compiling = false, again = false;
  // what is being edited: a reef species (sel), or a big creature (mode 'shark': SHK and its branch of fsBig)
  let mode = 'reef';
  const SHB0 = W_ANIM.indexOf('  } else if (kind == 2) {\n'), SHB1 = W_ANIM.indexOf('  } else {\n    // dragonfish', SHB0);
  const SHKW0 = SHB0 > 0 && SHB1 > SHB0 ? W_ANIM.slice(SHB0, SHB1) : ''; let SHKW = SHKW0;
  const ORIGSHK = JSON.parse(JSON.stringify(SHK));
  const SHLK = { gloss: 1, sheen: 1, metal: 1, bright: 1, sat: 1 };
  const LOOKS = [['gloss', 'Gloss x', 0, 3, 1], ['sheen', 'Sheen x', 0, 4, 1], ['metal', 'Metal x', 0, 4, 1], ['bright', 'Brightness x', 0, 3, 1], ['sat', 'Saturation x', 0, 3, 1]];
  const srcW = () => (mode === 'shark' ? SHKW : SP[sel].wgsl);
  const setW = (t) => { if (mode === 'shark') SHKW = t; else SP[sel].wgsl = t; };
  const geoObj = () => (mode === 'shark' ? SHK : SP[sel].geo);
  const setGeoObj = (o) => { if (mode === 'shark') { for (const k in o) SHK[k] = o[k]; } else SP[sel].geo = o; };
  const LOOKG = ['body', 'fins', 'eye'];
  const LOOKK = [['mir', 'Mirror x', 0, 3, 1], ['mirAdd', 'Mirror +', -1, 1, 0], ['metal', 'Metal gain +', 0, 3, 0], ['spec', 'Highlight x', 0, 4, 1],
    ['sheen', 'Sheen x', 0, 4, 1], ['through', 'Light through x', 0, 3, 1], ['bright', 'Brightness x', 0, 3, 1], ['sat', 'Saturation x', 0, 3, 1]];
  const lookOf = (s) => { const L = s.look || (s.look = {}); LOOKG.forEach((g) => { L[g] = L[g] || {}; LOOKK.forEach(([k, , , , d]) => (L[g][k] ??= d)); }); return L; };
  // the colours of a species shader: every vec3f(...) made of plain numbers (not in module-level consts)
  const NUM = '(-?\\d*\\.?\\d+(?:e-?\\d+)?)';
  const PART = ['body', 'dorsal fin', 'anal fin', 'tail', 'pectoral', 'pelvic', 'eye'];
  function scan(src) {
    const out = [], re = new RegExp(`vec3f\\(\\s*${NUM}\\s*(?:,\\s*${NUM}\\s*,\\s*${NUM}\\s*)?\\)`, 'g');
    let m;
    while ((m = re.exec(src))) {
      const ls = src.lastIndexOf('\n', m.index) + 1, le0 = src.indexOf('\n', m.index), le = le0 < 0 ? src.length : le0, line = src.slice(ls, le);
      if (/^\s*const\b/.test(line)) continue;
      const before = src.slice(0, m.index), pm = [...before.matchAll(/part\s*==\s*(\d)/g)].pop(), cm = line.indexOf('//');
      const finsElse = pm && pm[1] === '6' && /\}\s*else\s*\{/.test(before.slice(pm.index)); // (after the eye's branch, a plain "} else {" is the fins')
      const where = mode === 'shark' ? (/\bb4\b|part == 4/.test(line) ? 'body' : /eye|ey\b|pupil|iris/.test(line) ? 'eye' : 'body, fins and markings') : finsElse ? 'fins' : pm ? PART[+pm[1]] || 'part ' + pm[1] : 'body';
      const code = line.slice(0, cm < 0 ? undefined : cm).trim().replace(/\s+/g, ' ');
      out.push({ s: m.index, e: m.index + m[0].length, v: m[2] == null ? [+m[1], +m[1], +m[1]] : [+m[1], +m[2], +m[3]], where, code, note: cm < 0 ? '' : line.slice(cm + 2).trim() });
    }
    return out;
  }
  const fnum = (v) => { let t = (+v).toFixed(3).replace(/0+$/, '').replace(/\.$/, ''); t = t.replace(/^(-?)0\./, '$1.'); return t === '' || t === '-' ? '0' : t; };
  const lit = (v) => (v[0] === v[1] && v[1] === v[2] ? `vec3f(${fnum(v[0])})` : `vec3f(${v.map(fnum).join(', ')})`);
  // the species shader with the current colours written in (what the export gives) / read live from the editor's values
  const baked = () => { const s = srcW(); let o = '', p = 0; cols.forEach((c) => { o += s.slice(p, c.s) + lit(c.v); p = c.e; }); return o + s.slice(p); };
  const live = () => { const s = srcW(); let o = '', p = 0; cols.forEach((c, k) => { o += s.slice(p, c.s) + (k < 144 ? `rfEd[${16 + k}].xyz` : lit(c.v)); p = c.e; }); return o + s.slice(p); };
  // the live values (binding 13): look [0..5], the eye [6], tail and pectoral roots [7], the colours [16..]
  const ED = new Float32Array(160 * 4);
  function pushED() {
    if (mode === 'shark') { ED.set([SHLK.gloss, SHLK.sheen, SHLK.metal, 0, SHLK.bright, SHLK.sat, 0, 0], 0); cols.forEach((c, k) => k < 144 && ED.set([...c.v, 0], (16 + k) * 4)); ED.set([SHK.eye.x, SHK.eye.y, SHK.eye.r / 0.0115, 0], 6 * 4); Q.writeBuffer(EDB, 0, ED); return; }
    const L = lookOf(SP[sel]);
    LOOKG.forEach((g, gi) => { const o = L[g]; ED.set([o.mir, o.mirAdd, o.metal, o.spec, o.sheen, o.through, o.bright, o.sat], gi * 8); });
    cols.forEach((c, k) => k < 144 && ED.set([...c.v, 0], (16 + k) * 4));
    const g = SP[sel].geo; delete g._f;
    if (g.eye) ED.set([g.eye.x, g.eye.y, g.eye.r, 0], 6 * 4);
    const pa = g.pec ? REEF_GEO.pecRoot(g).A : [0, 0];
    ED.set([g.tail.root[0], (g.tail.root[1] + g.tail.root[2]) / 2, pa[0], pa[1]], 7 * 4);
    Q.writeBuffer(EDB, 0, ED);
  }
  // the reef fish's shader again (every species; the edited one wired to the live values): new pipelines, swapped in
  // when ready (the old ones go on drawing meanwhile, and after an error)
  const pDesc = (m, vs, b) => ({ layout: pl0, vertex: { module: m, entryPoint: vs, buffers: b }, fragment: { module: m, entryPoint: 'fsReef', targets: [{ format: HDR }] },
    primitive: { topology: 'triangle-list', cullMode: 'none' }, depthStencil: { format: DEPTH, depthWriteEnabled: true, depthCompare: 'greater' }, multisample: { count: AA, alphaToCoverageEnabled: AA > 1 } });
  async function compile() {
    if (compiling) { again = true; return; }
    compiling = true;
    touched = true;
    if (mode === 'shark') { await compileShark(); compiling = false; if (again) { again = false; compile(); } return; }
    const s = SP[sel], keep = s.wgsl, lv = live();
    let code;
    s.wgsl = lv; try { code = reefCode(reefWGSL(sel)); } finally { s.wgsl = keep; }
    const m = device.createShaderModule({ code }), info = await m.getCompilationInfo(), errs = info.messages.filter((x) => x.type === 'error');
    const at = code.indexOf(lv), l0 = at < 0 ? 0 : code.slice(0, at).split('\n').length - 1;
    if (errs.length) {
      $('fe-err').textContent = errs.map((e) => (e.lineNum > l0 && at >= 0 ? `species shader line ${e.lineNum - l0}` : `line ${e.lineNum}`) + `: ${e.message}`).join('\n');
      say('Shader error: the last good version is still shown.');
    } else {
      try {
        const [a, b] = await Promise.all([device.createRenderPipelineAsync(pDesc(m, 'vsReef', [vbSolid, ibRF])), device.createRenderPipelineAsync(pDesc(m, 'vsReefOld', [vbSolid, ibAnim, ibRFP, ibRFT]))]);
        pReef = a; pReefOld = b; $('fe-err').textContent = ''; say(`${s.name}: compiled.`);
      } catch (e) { $('fe-err').textContent = e.message; }
    }
    compiling = false;
    if (again) { again = false; compile(); }
  }
  // the big creatures' module again: the blacktip's branch of fsBig with its colours read live, its look sliders after
  // it; new pBig and pShark (the grey reef shark and the blacktips) swapped in when ready
  async function compileShark(bake = false) {
    const lv = bake ? baked() : live();
    const look = '  if (kind == 2) { let lka = ' + (bake ? `vec4f(${SHLK.gloss}, ${SHLK.sheen}, ${SHLK.metal}, 0.)` : 'rfEd[0]') + '; let lkb = ' + (bake ? `vec4f(${SHLK.bright}, ${SHLK.sat}, 0., 0.)` : 'rfEd[1]') + '; gloss = sat(gloss * lka.x); sv = sv * lka.y; met = met * lka.z; let lu = dot(alb, vec3f(.3, .59, .11)); alb = max(mix(vec3f(lu), alb, lkb.y) * lkb.x, vec3f(0.)); }\n';
    let code = W_ANIM.slice(0, SHB0) + lv + W_ANIM.slice(SHB1);
    const eA = '  let E = sunE(i.wp.y, z) * min(lt + .3, 1.);';
    // the eye (SHE): read live from the editor's values, or written in with the current ones
    const E = SHK.eye, sheD = /const SHE = vec3f\([^)]*\);/;
    code = bake ? code.replace(sheD, `const SHE = vec3f(${E.x}, ${E.y}, ${E.r / 0.0115});`) : code.replace(sheD, '').replace(/\bSHE\b/g, 'rfEd[6].xyz');
    code = '@group(0) @binding(13) var<uniform> rfEd: array<vec4f, 160>;\n' + code.replace(eA, look + eA);
    const m = device.createShaderModule({ code }), info = await m.getCompilationInfo(), errs = info.messages.filter((x) => x.type === 'error');
    const at = code.indexOf(lv), l0 = at < 0 ? 0 : code.slice(0, at).split('\n').length - 1;
    if (errs.length) { $('fe-err').textContent = errs.map((x) => (x.lineNum > l0 && at >= 0 ? `shader line ${x.lineNum - l0}` : `line ${x.lineNum}`) + `: ${x.message}`).join('\n'); say('Shader error: the last good version is still shown.'); return; }
    const d = (vs, b) => ({ layout: pl0, vertex: { module: m, entryPoint: vs, buffers: b }, fragment: { module: m, entryPoint: 'fsBig', targets: [{ format: HDR }] },
      primitive: { topology: 'triangle-list', cullMode: 'none' }, depthStencil: { format: DEPTH, depthWriteEnabled: true, depthCompare: 'greater' }, multisample: { count: AA, alphaToCoverageEnabled: AA > 1 } });
    try { const [a, b] = await Promise.all([device.createRenderPipelineAsync(d('vsBig', [vbSolid])), device.createRenderPipelineAsync(d('vsShark', [vbSolid, ibAnim]))]); pBig = a; pShark = b; $('fe-err').textContent = ''; if (!bake) say('Blacktip: compiled.'); }
    catch (x) { $('fe-err').textContent = x.message; }
  }
  // leaving a creature for another: its colours written into its shader text, and its pipelines compiled with them
  // fixed (they no longer read the live values, which the next one takes over)
  async function compileReefPlain() {
    const m = device.createShaderModule({ code: reefCode(reefWGSL(-1)) });
    try { const [a, b] = await Promise.all([device.createRenderPipelineAsync(pDesc(m, 'vsReef', [vbSolid, ibRF])), device.createRenderPipelineAsync(pDesc(m, 'vsReefOld', [vbSolid, ibAnim, ibRFP, ibRFT]))]); pReef = a; pReefOld = b; } catch (x) { console.warn(x); }
  }
  let touched = false; // (has the current one been compiled live yet)
  function leave() {
    if (!touched) return;
    if (mode === 'shark') { SHKW = baked(); cols = scan(SHKW); compileShark(true); } else { SP[sel].wgsl = baked(); compileReefPlain(); }
    touched = false;
  }
  // its mesh, built again: drawn from its own buffers (every detail level, the fish in the reef too) from now on
  function remesh() {
    if (mode === 'shark') {
      const M = meshShark(SHK).build();
      const vb = device.createBuffer({ size: M.vb.byteLength, usage: BU.VERTEX | BU.COPY_DST }); Q.writeBuffer(vb, 0, M.vb);
      const ib = device.createBuffer({ size: M.ib.byteLength, usage: BU.INDEX | BU.COPY_DST }); Q.writeBuffer(ib, 0, M.ib);
      const old = BIGOV.get(SHARK); BIGOV.set(SHARK, { vb, ib, n: M.ib.length });
      if (old) setTimeout(() => { old.vb.destroy(); old.ib.destroy(); }, 500);
      return;
    }
    const g = SP[sel].geo; delete g._f;
    const M = REEF_GEO.build(Mesh, g, 0).build();
    const vb = device.createBuffer({ size: M.vb.byteLength, usage: BU.VERTEX | BU.COPY_DST }); Q.writeBuffer(vb, 0, M.vb);
    const ib = device.createBuffer({ size: M.ib.byteLength, usage: BU.INDEX | BU.COPY_DST }); Q.writeBuffer(ib, 0, M.ib);
    const old = RFOV[sel]; RFOV[sel] = { vb, ib, n: M.ib.length };
    if (old) setTimeout(() => { old.vb.destroy(); old.ib.destroy(); }, 500); // (after the frames already sent with it)
  }
  // ---------------- the 3D view: the studio's own (drag turns round it, wheel nearer / farther); views, swim, turntable, pan
  let spaceDown = false, in2D = false, turn = false;
  function panOn() { return spaceDown || $('fe-pan').checked; }
  $('fe-pan').onchange = () => document.body.classList.toggle('panning', $('fe-pan').checked);
  SX.two.addEventListener('pointerenter', () => (in2D = true)); SX.two.addEventListener('pointerleave', () => (in2D = false));
  const VW = { side: [PI / 2, 0], other: [-PI / 2, 0], above: [PI / 2, 1.45], below: [PI / 2, -1.45], head: [0, 0], tail: [PI, 0], q34: [PI / 4, 0.35] };
  P.querySelectorAll('[data-v]').forEach((b) => (b.onclick = () => { [stYaw, stPit] = VW[b.dataset.v]; }));
  $('fe-swim').onchange = () => { stSwim = $('fe-swim').checked; };
  $('fe-turn').onchange = () => { turn = $('fe-turn').checked; };
  // (the 3D view: right / middle drag, or left with Pan, moves the fish along itself and up / down in the view)
  let pd = null;
  canvas.addEventListener('pointerdown', (e) => { if (SX.cur() !== 'editor' || !(e.button !== 0 || panOn())) return; pd = { x: e.clientX, y: e.clientY }; stDrag = false; e.preventDefault(); e.stopPropagation(); });
  addEventListener('pointermove', (e) => { if (!pd) return; const k = stD * 1.1 / max(200, canvas.clientHeight); stOff -= (e.clientX - pd.x) * k * Math.sign(sin(stYaw) || 1); stY += (e.clientY - pd.y) * k; pd = { x: e.clientX, y: e.clientY }; stDrag = false; });
  addEventListener('pointerup', () => { pd = null; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('dblclick', () => { if (SX.cur() === 'editor') { stOff = 0; stY = -12; } });
  let tl = performance.now();
  const tick = (now) => { requestAnimationFrame(tick); const dt = min(0.1, (now - tl) / 1000); tl = now; if (turn && SX.cur() === 'editor') stYaw += dt * 0.35; };
  requestAnimationFrame(tick);
  // ---------------- shape editor: side, top and front (section) views; select and move points ----------------
  const SV = { c: $('fe-side'), cx: 0, cy: 0, s: 0, name: 'side' }, TV = { c: $('fe-top'), cx: 0, cy: 0, s: 0, name: 'top' }, FV = { c: $('fe-front'), cx: 0, cy: 0, s: 0, name: 'front' };
  const VIEWS = [SV, TV, FV];
  const isPt = v => Array.isArray(v) && v.length === 2 && v.every(n => typeof n === 'number');
  const isPts = v => Array.isArray(v) && v.length && v.every(isPt);
  const COL = { top: '#7fd3ff', bot: '#7fd3ff', dorsal: '#ffb86b', dorsal2: '#ffb86b', anal: '#ffd86b', tail: '#ff7b9c', pec: '#9cff7b', pel: '#c69cff', eye: '#ffffff', mouth: '#ff6b6b', barbels: '#ffe0a0', wid: '#7fd3ff', sect: '#ffe66b', st: '#ffe66b' };
  const FS = () => { const g = SP[sel].geo; delete g._f; return REEF_GEO.shape(g); }; // (the outline functions of the edited fish)
  let curSt = null;                      // the station shown in the front view
  const stations = () => SP[sel].geo.sect || [];
  // handles: { id (stable: the point array itself, or a name), grp, get, set, list?, rad? (one-axis / size handles: no soft move) }
  function handles() {
    if (mode === 'shark') return shHandles();
    const g = SP[sel].geo, H = [];
    const walk = (o, path) => {
      for (const k of Object.keys(o)) {
        if (k === '_f' || k === 'wid' || k === 'sect') continue;
        const v = o[k], p = path.concat(k), grp = p[0];
        if (isPts(v)) v.forEach(pt => H.push({ id: pt, grp, list: v, get: () => pt, set: (x, y) => { pt[0] = x; pt[1] = y; } }));
        else if (isPt(v) && (k === 'A' || k === 'B' || k === 'a' || k === 'b' || k === 'at')) H.push({ id: v, grp, get: () => v, set: (x, y) => { v[0] = x; v[1] = y; } });
        else if (k === 'root' && Array.isArray(v) && v.length === 3) {
          H.push({ id: p.join('.') + 'T', grp, get: () => [v[0], v[1]], set: (x, y) => { v[0] = x; v[1] = y; } });
          H.push({ id: p.join('.') + 'B', grp, get: () => [v[0], v[2]], set: (x, y) => { v[0] = x; v[2] = y; } });
        } else if (v && typeof v === 'object' && !Array.isArray(v)) {
          if (typeof v.x === 'number' && typeof v.y === 'number') {
            H.push({ id: p.join('.'), grp, get: () => [v.x, v.y], set: (x, y) => { v.x = x; v.y = y; } });
            if (typeof v.r === 'number') H.push({ id: p.join('.') + '.r', grp, rad: 1, get: () => [v.x + v.r, v.y], set: x => { v.r = Math.max(.002, x - v.x); } });
          }
          walk(v, p);
        } else if (Array.isArray(v) && v.length && v.every(e => e && typeof e === 'object' && !Array.isArray(e))) v.forEach((e, i) => walk(e, p.concat(i)));
      }
    };
    walk(g, []);
    // the section stations: a marker under the body at each, drag it along the fish (click: show it in the front view)
    const f = FS();
    for (const st of stations()) H.push({ id: st, grp: 'st', rad: 1, st, get: () => [st.x, f.bot(st.x) - .025], set: x => { st.x = Math.max(f.X0 + .002, Math.min(f.X1 - .002, x)); } });
    return H;
  }
  const topHandles = () => { if (mode === 'shark') return shTop(); const W2 = SP[sel].geo.wid || []; return W2.map(pt => ({ id: pt, grp: 'wid', list: W2, get: () => pt, set: (x, y) => { pt[0] = x; pt[1] = Math.max(.0005, Math.abs(y)); } })); };
  // front view: the current station's half section (real size: z x width, y over the height), plus the fins' spread
  const secBox = x => { const f = FS(), yt = f.top(x), yb = f.bot(x); return { w: Math.max(f.wid(x), 1e-4), yc: (yt + yb) / 2, hy: Math.max((yt - yb) / 2, 1e-4) }; };
  function frontHandles() {
    if (mode === 'shark') return shFront();
    const H = [], g = SP[sel].geo, st = curSt;
    if (st && stations().includes(st)) {
      const B = secBox(st.x);
      st.p.forEach(pt => H.push({ id: pt, grp: 'sect', list: st.p, get: () => [pt[0] * B.w, B.yc + pt[1] * B.hy], set: (z, y) => { pt[0] = Math.max(0, z / B.w); pt[1] = Math.max(-1, Math.min(1, (y - B.yc) / B.hy)); } }));
    }
    const f = FS();
    if (g.pec) {
      const p = g.pec, zr = f.skinZ(p.A[0], p.A[1]) + .004; let d = 0, ty = p.A[1];
      for (const e of p.edge) { const dd = Math.hypot(e[0] - p.A[0], e[1] - p.A[1]); if (dd > d) { d = dd; ty = e[1]; } }
      H.push({ id: 'pec.tilt', grp: 'pec', rad: 1, line: [zr, p.A[1]], get: () => [zr + d * (p.tilt ?? .22), ty], set: z => { p.tilt = +((z - zr) / Math.max(d, 1e-4)).toFixed(4); } });
    }
    if (g.pel) {
      const p = g.pel, ty = p.edge[0][1];
      H.push({ id: 'pel.spread', grp: 'pel', rad: 1, line: [.012, p.A[1]], get: () => [.012 + (p.spread ?? .035), ty], set: z => { p.spread = +Math.max(0, z - .012).toFixed(4); } });
    }
    return H;
  }
  SV.hl = handles; TV.hl = topHandles; FV.hl = frontHandles;
  // fit a view to what it shows (first draw, species change, window resize)
  const fit = P => {
    const w = P.c.clientWidth, h = P.c.clientHeight, d = Math.min(1.5, devicePixelRatio || 1); P.c.width = w * d; P.c.height = h * d; P.d = d;
    // a resized pane keeps what was in its middle in its middle
    if (P.s && P.w0 && (w !== P.w0 || h !== P.h0)) { P.cx += (w - P.w0) / 2; P.cy += (h - P.h0) / 2; }
    P.w0 = w; P.h0 = h;
    if (P.s) return;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    const add = (x, y) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
    if (P === FV && mode === 'shark') { const q = shAt(0.3); add(-q.w * 1.6 - SHK.pec.out, q.yc - q.h * 1.4 - SHK.pec.drop); add(q.w * 1.6 + SHK.pec.out, q.yc + q.h * 1.4); }
    else if (P === FV) { const f = FS(); for (let k = 0; k <= 40; k++) { const x = f.X0 + (f.X1 - f.X0) * k / 40; add(-f.wid(x) * 1.3, f.bot(x)); add(f.wid(x) * 1.3, f.top(x)); } }
    else for (const q of P.hl()) { const [x, y] = q.get(); add(x, y); if (P === TV) add(x, -y); }
    if (x0 > x1) { x0 = -.5; x1 = .5; y0 = -.2; y1 = .2; }
    const hb = P === FV && mode === 'reef' ? 62 : 0; P.s = Math.min((w - 30) / (x1 - x0 || .1), (h - 40 - hb) / (y1 - y0 || .1)); P.cx = w / 2 - (x0 + x1) / 2 * P.s; P.cy = (h + 16 - hb) / 2 + (y0 + y1) / 2 * P.s;
  };
  const toS = (P, x, y) => [P.cx + x * P.s, P.cy - y * P.s], toM = (P, sx, sy) => [(sx - P.cx) / P.s, (P.cy - sy) / P.s];
  const begin = P => { fit(P); const c = P.c.getContext('2d'); c.setTransform(P.d, 0, 0, P.d, 0, 0); c.fillStyle = '#0b1a24'; c.fillRect(0, 0, P.c.width, P.c.height); grid(c, P); return c; };
  const grid = (c, P) => { c.strokeStyle = 'rgba(255,255,255,.06)'; c.lineWidth = 1; const st = P === FV ? .02 : .1; for (let k = -30; k <= 30; k++) { const [sx] = toS(P, k * st, 0); c.beginPath(); c.moveTo(sx, 0); c.lineTo(sx, 4000); c.stroke(); } const [, sy] = toS(P, 0, 0); c.strokeStyle = 'rgba(255,255,255,.15)'; c.beginPath(); c.moveTo(0, sy); c.lineTo(4000, sy); c.stroke(); if (P === FV) { const [sx] = toS(P, 0, 0); c.beginPath(); c.moveTo(sx, 0); c.lineTo(sx, 4000); c.stroke(); } };
  const poly = (c, P, pts, col, close, dash) => { if (!pts || pts.length < 2) return; c.beginPath(); pts.forEach((p, k) => (k ? c.lineTo(...toS(P, ...p)) : c.moveTo(...toS(P, ...p)))); if (close) c.closePath(); c.setLineDash(dash || []); c.strokeStyle = col; c.lineWidth = 1.2; c.stroke(); c.setLineDash([]); };
  const label = (c, t) => { c.fillStyle = 'rgba(255,255,255,.5)'; c.font = '11px system-ui'; c.fillText(t, 8, 14); };
  function dots(c, P) {
    for (const h of P.hl()) {
      const [sx, sy] = toS(P, ...h.get()), on = selV === P && selS.has(h.id), col = COL[h.grp] || '#ddd';
      if (h.line) { const [lx, ly] = toS(P, ...h.line); c.strokeStyle = col; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(lx, ly); c.lineTo(sx, sy); c.stroke(); c.setLineDash([]); }
      if (h.grp === 'st') { c.save(); c.translate(sx, sy); c.rotate(Math.PI / 4); c.fillStyle = h.st === curSt ? '#fff' : col; c.fillRect(-4, -4, 8, 8); c.restore(); continue; }
      c.fillStyle = on ? '#fff' : h === hot ? '#cfe' : col; c.fillRect(sx - 3, sy - 3, 6, 6);
      if (on) { c.strokeStyle = '#fff'; c.strokeRect(sx - 5, sy - 5, 10, 10); }
      if (h.rad) { c.strokeStyle = col; c.strokeRect(sx - 4, sy - 4, 8, 8); }
    }
    if (op && op.P === P && soft.on && op.type !== 'box') { const [cx, cy] = toS(P, ...op.c); c.strokeStyle = 'rgba(255,230,107,.5)'; c.beginPath(); c.arc(cx, cy, soft.r * P.s, 0, TAUf); c.stroke(); }
    if (op && op.P === P && op.type === 'box') { c.strokeStyle = '#fff'; c.setLineDash([4, 3]); c.strokeRect(op.x0, op.y0, op.x1 - op.x0, op.y1 - op.y0); c.setLineDash([]); }
  }
  function drawSide() {
    if (mode === 'shark') { shDrawSide(SV, begin(SV)); return; }
    const P = SV, c = begin(P), g = SP[sel].geo, f = FS();
    c.beginPath(); for (let k = 0; k <= 200; k++) { const x = f.X0 + (f.X1 - f.X0) * k / 200, s = toS(P, x, f.top(x)); k ? c.lineTo(...s) : c.moveTo(...s); }
    for (let k = 200; k >= 0; k--) { const x = f.X0 + (f.X1 - f.X0) * k / 200, s = toS(P, x, f.bot(x)); c.lineTo(...s); }
    c.closePath(); c.fillStyle = 'rgba(127,211,255,.12)'; c.fill(); c.strokeStyle = '#7fd3ff'; c.lineWidth = 1.2; c.stroke();
    for (const k of ['dorsal', 'dorsal2', 'anal']) if (g[k]) poly(c, P, g[k].edge, COL[k]);
    if (g.tail) { const t = g.tail; poly(c, P, [[t.root[0], t.root[1]], ...t.edge, [t.root[0], t.root[2]]], COL.tail, true); }
    if (g.pec) poly(c, P, [g.pec.A, ...g.pec.edge, g.pec.B], COL.pec, true);
    if (g.pel) poly(c, P, [g.pel.A, ...g.pel.edge, g.pel.B], COL.pel, true);
    if (g.eye) { const [sx, sy] = toS(P, g.eye.x, g.eye.y); c.beginPath(); c.arc(sx, sy, g.eye.r * P.s, 0, TAUf); c.strokeStyle = '#fff'; c.stroke(); }
    for (const st of stations()) poly(c, P, [[st.x, f.top(st.x) + .01], [st.x, f.bot(st.x) - .02]], st === curSt ? 'rgba(255,230,107,.9)' : 'rgba(255,230,107,.35)', false, [4, 3]);
    dots(c, P);
    label(c, 'Side · click/drag points · Shift+click add to selection · drag empty space: box select (Alt: remove) · S scale · R rotate · O soft · double-click line: add point · right-click: remove · wheel zoom · right-drag pan');
  }
  function drawTop() {
    if (mode === 'shark') { shDrawTop(TV, begin(TV)); return; }
    const P = TV, c = begin(P), f = FS();
    c.beginPath(); for (let k = 0; k <= 200; k++) { const x = f.X0 + (f.X1 - f.X0) * k / 200, s = toS(P, x, f.wid(x)); k ? c.lineTo(...s) : c.moveTo(...s); }
    for (let k = 200; k >= 0; k--) { const x = f.X0 + (f.X1 - f.X0) * k / 200, s = toS(P, x, -f.wid(x)); c.lineTo(...s); }
    c.closePath(); c.fillStyle = 'rgba(127,211,255,.12)'; c.fill(); c.strokeStyle = '#7fd3ff'; c.stroke();
    for (const st of stations()) poly(c, P, [[st.x, f.wid(st.x) + .01], [st.x, -f.wid(st.x) - .01]], st === curSt ? 'rgba(255,230,107,.9)' : 'rgba(255,230,107,.35)', false, [4, 3]);
    dots(c, P);
    label(c, 'Top · half thickness (wid); the width is also limited by the height (wmax)');
  }
  function drawFront() {
    if (mode === 'shark') { shDrawFront(FV, begin(FV)); return; }
    const P = FV, c = begin(P), f = FS(), g = SP[sel].geo;
    if (!stations().length) { label(c, 'Front · the section is one shape for the whole fish (lens).'); c.fillStyle = 'rgba(255,255,255,.6)'; c.fillText('Press "Start sections" to shape it along the body.', 8, 32); drawLensSection(c, P, f); return; }
    if (!curSt || !stations().includes(curSt)) curSt = stations()[0];
    // the other stations, faint (each at its own size)
    for (const st of stations()) if (st !== curSt) { const B = secBox(st.x), pr = f.profAt(st.x); const pts = pr.map(q => [q[0] * B.w, B.yc + q[1] * B.hy]); poly(c, P, pts, 'rgba(255,230,107,.18)'); poly(c, P, pts.map(q => [-q[0], q[1]]), 'rgba(255,230,107,.18)'); }
    const B = secBox(curSt.x), pr = f.profAt(curSt.x), pts = pr.map(q => [q[0] * B.w, B.yc + q[1] * B.hy]);
    c.beginPath(); pts.forEach((q, k) => (k ? c.lineTo(...toS(P, ...q)) : c.moveTo(...toS(P, ...q)))); for (let k = pts.length - 1; k >= 0; k--) c.lineTo(...toS(P, -pts[k][0], pts[k][1]));
    c.closePath(); c.fillStyle = 'rgba(255,230,107,.12)'; c.fill(); c.strokeStyle = '#ffe66b'; c.lineWidth = 1.4; c.stroke();
    // the control polygon (right half) and the width / height box at this station
    poly(c, P, [[0, B.yc + B.hy], ...curSt.p.map(q => [q[0] * B.w, B.yc + q[1] * B.hy]), [0, B.yc - B.hy]], 'rgba(255,255,255,.25)', false, [2, 3]);
    c.strokeStyle = 'rgba(127,211,255,.35)'; c.setLineDash([3, 4]); const [a0, b0] = toS(P, -B.w, B.yc + B.hy), [a1, b1] = toS(P, B.w, B.yc - B.hy); c.strokeRect(a0, b0, a1 - a0, b1 - b0); c.setLineDash([]);
    dots(c, P);
    const k = stations().indexOf(curSt) + 1;
    label(c, `Front · station ${k} of ${stations().length} at x ${curSt.x.toFixed(3)} · the box = height and width there`);
  }
  function drawLensSection(c, P, f) {
    const x = (f.X0 + f.X1) / 2, B = secBox(x), pts = [];
    for (let k = 0; k <= 40; k++) { const q = f.bodyAt(x, Math.PI / 2 - Math.PI * k / 40); pts.push([q[2], q[1]]); }
    poly(c, P, pts, '#7fd3ff'); poly(c, P, pts.map(q => [-q[0], q[1]]), '#7fd3ff');
    dots(c, P);
  }
  // ---------------- the big creatures: the blacktip (and the grey reef shark, the same mesh) ----------------
  // Its shape is SHK (world.js): body rows [p, half depth, half width, centre], fins by their roots and tips; x = 0.5 - p
  // in these views. Its colours: the blacktip's branch of fsBig (shaders.js), edited as text and compiled with the
  // big creatures' module; its look sliders added after it (the studio only).
  const SHX = (p) => 0.5 - p, SHP = (x) => 0.5 - x;
  const shRows = () => SHK.body.slice().sort((a, b) => b[0] - a[0]).map(([p, h, w, yc]) => [0.5 - p, h, w, yc || 0]);
  const shAt = (p) => { const q = profAt(shRows(), 0.5 - p); return { yc: q[3] || 0, h: q[1], w: q[2] }; };
  const shTopY = (p) => { const q = shAt(p); return q.yc + q.h; }, shBotY = (p) => { const q = shAt(p); return q.yc - q.h; };
  const botIds = new WeakMap(), bid = (r) => { let o = botIds.get(r); if (!o) botIds.set(r, (o = {})); return o; };
  const fixRow = (r, i, L) => { if (r[2] == null) { const n = L[i - 1] || L[i + 1]; r[2] = n ? n[2] : 0.03; } };
  function shHandles() {
    const H = [], B = SHK.body;
    B.forEach((r, i) => {
      H.push({ id: r, grp: 'top', list: B, get: () => [SHX(r[0]), (r[3] || 0) + (r[1] || 0)], set: (x, y) => { fixRow(r, i, B); const bt = (r[3] || 0) - (r[1] || 0); r[0] = SHP(x); r[1] = max(0.0005, (y - bt) / 2); r[3] = (y + bt) / 2; } });
      H.push({ id: bid(r), grp: 'bot', list: B, get: () => [SHX(r[0]), (r[3] || 0) - (r[1] || 0)], set: (x, y) => { fixRow(r, i, B); const tp = (r[3] || 0) + (r[1] || 0); r[0] = SHP(x); r[1] = max(0.0005, (tp - y) / 2); r[3] = (tp + y) / 2; } });
    });
    // the eye: its centre, and a handle on its rim for its size (the blacktip's eye; the grey reef shark's in proportion)
    const E = SHK.eye;
    H.push({ id: 'eye', grp: 'eye', get: () => [E.x, E.y], set: (x, y) => { E.x = x; E.y = y; } });
    H.push({ id: 'eye.r', grp: 'eye', rad: 1, get: () => [E.x - E.r, E.y], set: (x) => { E.r = max(0.003, E.x - x); } });
    const D = SHK.dorsal, apY = (p) => shTopY(p) - 0.012 + D.height;
    H.push({ id: 'd.l0', grp: 'dorsal', get: () => [SHX(D.lead0), shTopY(D.lead0)], set: (x) => { D.lead0 = SHP(x); } });
    H.push({ id: 'd.t0', grp: 'dorsal', get: () => [SHX(D.trail0), shTopY(D.trail0)], set: (x) => { D.trail0 = SHP(x); } });
    H.push({ id: 'd.l', grp: 'dorsal', get: () => [SHX(D.lead0 + D.lead), apY(D.lead0 + D.lead)], set: (x, y) => { D.lead = SHP(x) - D.lead0; D.height = max(0.005, y - shTopY(D.lead0 + D.lead) + 0.012); } });
    H.push({ id: 'd.t', grp: 'dorsal', get: () => [SHX(D.trail0 - D.trail), apY(D.lead0 + D.lead)], set: (x) => { D.trail = D.trail0 - SHP(x); } });
    for (const [F, nm, sy] of [[SHK.dorsal2, 'dorsal2', 1], [SHK.anal, 'anal', -1]]) {
      const base = (p) => (sy > 0 ? shTopY(p) : shBotY(p)), tip = (p) => base(p) + sy * (F.height - 0.006);
      H.push({ id: nm + '.l0', grp: nm, get: () => [SHX(F.lead0), base(F.lead0)], set: (x) => { F.lead0 = SHP(x); } });
      H.push({ id: nm + '.t0', grp: nm, get: () => [SHX(F.trail0), base(F.trail0)], set: (x) => { F.trail0 = SHP(x); } });
      H.push({ id: nm + '.l', grp: nm, get: () => [SHX(F.lead0 + F.lead), tip(F.lead0 + F.lead)], set: (x, y) => { F.lead = SHP(x) - F.lead0; F.height = max(0.003, sy * (y - base(F.lead0 + F.lead)) + 0.006); } });
      H.push({ id: nm + '.t', grp: nm, get: () => [SHX(F.trail0 - F.trail), tip(F.lead0 + F.lead)], set: (x) => { F.trail = F.trail0 - SHP(x); } });
    }
    const C = SHK.pec;
    H.push({ id: 'pec.l0', grp: 'pec', get: () => [SHX(C.lead0), C.y0], set: (x, y) => { C.lead0 = SHP(x); C.y0 = y; } });
    H.push({ id: 'pec.t0', grp: 'pec', get: () => [SHX(C.trail0), C.y0], set: (x) => { C.trail0 = SHP(x); } });
    H.push({ id: 'pec.l', grp: 'pec', get: () => [SHX(C.lead0 + C.lead), C.y0 - C.drop], set: (x, y) => { C.lead = SHP(x) - C.lead0; C.drop = C.y0 - y; } });
    H.push({ id: 'pec.t', grp: 'pec', get: () => [SHX(C.trail0 + C.trail), C.y0 - C.drop], set: (x) => { C.trail = SHP(x) - C.trail0; } });
    const V = SHK.pel;
    H.push({ id: 'pel.l0', grp: 'pel', get: () => [SHX(V.lead0), V.y0], set: (x, y) => { V.lead0 = SHP(x); V.y0 = y; } });
    H.push({ id: 'pel.t0', grp: 'pel', get: () => [SHX(V.trail0), V.y0], set: (x) => { V.trail0 = SHP(x); } });
    H.push({ id: 'pel.l', grp: 'pel', get: () => [SHX(V.lead0 + V.lead), V.y0 - V.drop], set: (x, y) => { V.lead = SHP(x) - V.lead0; V.drop = V.y0 - y; } });
    for (const L of [SHK.tailUp, SHK.tailLo]) L.forEach((pt) => H.push({ id: pt, grp: 'tail', list: L, get: () => [SHX(pt[0]), pt[1]], set: (x, y) => { pt[0] = SHP(x); pt[1] = y; } }));
    const W = SHK.lowLobe;
    H.push({ id: 'll.f0', grp: 'tail', get: () => [SHX(W.front0), W.y0], set: (x, y) => { W.front0 = SHP(x); W.y0 = y; } });
    H.push({ id: 'll.b0', grp: 'tail', get: () => [SHX(W.back0), W.y0], set: (x) => { W.back0 = SHP(x); } });
    H.push({ id: 'll.f', grp: 'tail', get: () => [SHX(W.front0 + W.front), W.y0 - W.drop], set: (x, y) => { W.front = SHP(x) - W.front0; W.drop = W.y0 - y; } });
    H.push({ id: 'll.b', grp: 'tail', get: () => [SHX(W.back0 - W.back), W.y0 - W.drop], set: (x) => { W.back = W.back0 - SHP(x); } });
    H.push({ id: 'throat', grp: 'mouth', rad: 1, get: () => [SHX(SHK.throat), shBotY(SHK.throat) + 0.01], set: (x) => { SHK.throat = SHP(x); } });
    return H;
  }
  const shTop = () => SHK.body.map((r, i) => ({ id: r, grp: 'wid', list: SHK.body, get: () => [SHX(r[0]), r[2] ?? 0.03], set: (x, y) => { fixRow(r, i, SHK.body); r[0] = SHP(x); r[2] = max(0.0005, abs(y)); } }));
  function shFront() {
    const C = SHK.pec, V = SHK.pel;
    return [
      { id: 'pec.z0', grp: 'pec', get: () => [C.z0, C.y0], set: (z, y) => { C.z0 = max(0, z); C.y0 = y; } },
      { id: 'pec.out', grp: 'pec', get: () => [C.z0 + C.out, C.y0 - C.drop], set: (z, y) => { C.out = z - C.z0; C.drop = C.y0 - y; } },
      { id: 'pel.z0', grp: 'pel', get: () => [V.z0, V.y0], set: (z, y) => { V.z0 = max(0, z); V.y0 = y; } },
      { id: 'pel.out', grp: 'pel', get: () => [V.z0 + V.out, V.y0 - V.drop], set: (z, y) => { V.out = z - V.z0; V.drop = V.y0 - y; } },
    ];
  }
  function shDrawSide(P, c) {
    const ps = [], N = 160, B = shRows(), x0 = B[0][0], x1 = B[B.length - 1][0];
    c.beginPath(); for (let k = 0; k <= N; k++) { const x = x0 + (x1 - x0) * k / N, q = profAt(B, x); const s = toS(P, x, (q[3] || 0) + q[1]); k ? c.lineTo(...s) : c.moveTo(...s); }
    for (let k = N; k >= 0; k--) { const x = x0 + (x1 - x0) * k / N, q = profAt(B, x); c.lineTo(...toS(P, x, (q[3] || 0) - q[1])); }
    c.closePath(); c.fillStyle = 'rgba(127,211,255,.12)'; c.fill(); c.strokeStyle = '#7fd3ff'; c.lineWidth = 1.2; c.stroke();
    const H = shHandles(), g = (id) => H.find((h) => h.id === id).get();
    poly(c, P, [g('d.l0'), g('d.l'), g('d.t'), g('d.t0')], COL.dorsal);
    for (const nm of ['dorsal2', 'anal']) poly(c, P, [g(nm + '.l0'), g(nm + '.l'), g(nm + '.t'), g(nm + '.t0')], COL[nm]);
    poly(c, P, [g('pec.l0'), g('pec.l'), g('pec.t'), g('pec.t0')], COL.pec, true);
    poly(c, P, [g('pel.l0'), g('pel.l'), g('pel.t0')], COL.pel, true);
    poly(c, P, SHK.tailUp.map((q) => [SHX(q[0]), q[1]]), COL.tail); poly(c, P, SHK.tailLo.map((q) => [SHX(q[0]), q[1]]), COL.tail);
    poly(c, P, [g('ll.f0'), g('ll.f'), g('ll.b'), g('ll.b0')], COL.tail);
    { const E = SHK.eye, [sx, sy] = toS(P, E.x, E.y); c.beginPath(); c.arc(sx, sy, E.r * P.s, 0, TAUf); c.strokeStyle = '#fff'; c.lineWidth = 1; c.stroke(); }
    dots(c, P);
    label(c, 'Side · the blacktip (and the grey reef shark): body outline, fins by their roots and tips, the tail edges · the same keys as for the reef fish');
  }
  function shDrawTop(P, c) {
    const N = 160, B = shRows(), x0 = B[0][0], x1 = B[B.length - 1][0];
    c.beginPath(); for (let k = 0; k <= N; k++) { const x = x0 + (x1 - x0) * k / N, q = profAt(B, x); const s = toS(P, x, q[2]); k ? c.lineTo(...s) : c.moveTo(...s); }
    for (let k = N; k >= 0; k--) { const x = x0 + (x1 - x0) * k / N, q = profAt(B, x); c.lineTo(...toS(P, x, -q[2])); }
    c.closePath(); c.fillStyle = 'rgba(127,211,255,.12)'; c.fill(); c.strokeStyle = '#7fd3ff'; c.stroke();
    dots(c, P); label(c, 'Top · half width of the body');
  }
  function shDrawFront(P, c) {
    // the body's slice at the pectorals' roots, and the pectoral and pelvic fins seen head-on (their spread and droop)
    const C = SHK.pec, q = shAt((C.lead0 + C.trail0) / 2), pts = [];
    for (let k = 0; k <= 48; k++) { const a = k / 48 * TAUf; pts.push([q.w * cos(a), q.yc + q.h * sin(a)]); }
    poly(c, P, pts, '#7fd3ff', true);
    const H = shFront(), g = (id) => H.find((h) => h.id === id).get();
    for (const s of [1, -1]) { poly(c, P, [g('pec.z0'), g('pec.out')].map(([z, y]) => [s * z, y]), COL.pec); poly(c, P, [g('pel.z0'), g('pel.out')].map(([z, y]) => [s * z, y]), COL.pel); }
    dots(c, P); label(c, 'Front · the body at the pectorals, the pectoral and pelvic fins: drag their roots and tips');
  }
  let hot = null, undo = [], selS = new Set(), selV = null, op = null, lastV = SV;
  const soft = { on: false, r: .05 };
  const snap = () => { undo.push(JSON.stringify(clone(geoObj()))); if (undo.length > 80) undo.shift(); };
  const near = (P, sx, sy) => { let b = null, bd = 9; for (const h of P.hl()) { const [hx, hy] = toS(P, ...h.get()), d = Math.hypot(hx - sx, hy - sy); if (d < bd) { bd = d; b = h; } } return b; };
  let redrawT = 0;
  const redraw = () => { if (!redrawT) redrawT = requestAnimationFrame(() => { redrawT = 0; drawSide(); drawTop(); drawFront(); stBar(); }); };
  const selected = P => P.hl().filter(h => selS.has(h.id));
  // start a move / scale / rotate of the selection (+ soft neighbours): remember where everything was
  function startOp(P, type, m) {
    const S0 = selected(P); if (!S0.length) return null;
    const pts = S0.map(h => ({ h, o: h.get().slice(), w: 1 }));
    const c = [pts.reduce((a, q) => a + q.o[0], 0) / pts.length, pts.reduce((a, q) => a + q.o[1], 0) / pts.length];
    if (soft.on) for (const h of P.hl()) {
      if (selS.has(h.id) || h.rad) continue;
      const o = h.get(); let dm = 1e9; for (const q of pts) dm = Math.min(dm, Math.hypot(o[0] - q.o[0], o[1] - q.o[1]));
      if (dm < soft.r) { const u = 1 - dm / soft.r; pts.push({ h, o: o.slice(), w: u * u * (3 - 2 * u) }); }
    }
    snap();
    return { P, type, m0: m, c, pts };
  }
  function applyOp(m) {
    const { type, m0, c, pts } = op;
    for (const q of pts) {
      let t;
      if (type === 'move') t = [q.o[0] + (m[0] - m0[0]), q.o[1] + (m[1] - m0[1])];
      else if (type === 'scale') { const k = Math.hypot(m[0] - c[0], m[1] - c[1]) / Math.max(1e-5, Math.hypot(m0[0] - c[0], m0[1] - c[1])); t = [c[0] + (q.o[0] - c[0]) * k, c[1] + (q.o[1] - c[1]) * k]; }
      else { const a = Math.atan2(m[1] - c[1], m[0] - c[0]) - Math.atan2(m0[1] - c[1], m0[0] - c[0]), cs = Math.cos(a), sn = Math.sin(a), dx = q.o[0] - c[0], dy = q.o[1] - c[1]; t = [c[0] + dx * cs - dy * sn, c[1] + dx * sn + dy * cs]; }
      q.h.set(q.o[0] + (t[0] - q.o[0]) * q.w, q.o[1] + (t[1] - q.o[1]) * q.w);
    }
    afterShape(false);
  }
  const cancelOp = () => { if (!op || op.type === 'box') return; for (const q of op.pts) q.h.set(...q.o); undo.pop(); op = null; afterShape(true); };
  let mouseM = [0, 0], mouseV = null;
  function shapeEdit(P) {
    const pos = e => { const r = P.c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    P.c.addEventListener('contextmenu', e => e.preventDefault());
    P.c.addEventListener('pointerdown', e => {
      const [sx, sy] = pos(e), m = toM(P, sx, sy); lastV = P;
      if (op && (op.type === 'scale' || op.type === 'rotate')) { if (e.button === 0) { op = null; afterShape(true); } else cancelOp(); return; }
      const h = panOn() ? null : near(P, sx, sy);
      if (e.button === 2 && h && h.list && h.list.length > (h.grp === 'sect' ? 1 : 2)) { snap(); h.list.splice(h.list.indexOf(h.id), 1); selS.delete(h.id); afterShape(true); return; }
      if (e.button === 1 || e.button === 2 || (e.button === 0 && panOn())) { op = { type: 'pan', P, sx, sy, cx: P.cx, cy: P.cy }; P.c.setPointerCapture(e.pointerId); return; }
      if (selV !== P) { selS.clear(); selV = P; }
      if (h) {
        if (h.st) curSt = h.st;
        if (e.shiftKey) { selS.has(h.id) ? selS.delete(h.id) : selS.add(h.id); redraw(); if (!selS.has(h.id)) return; }
        else if (!selS.has(h.id)) { selS.clear(); selS.add(h.id); }
        op = startOp(P, 'move', m); P.c.setPointerCapture(e.pointerId); redraw(); return;
      }
      op = { type: 'box', P, x0: sx, y0: sy, x1: sx, y1: sy, add: e.shiftKey, rem: e.altKey }; P.c.setPointerCapture(e.pointerId);
    });
    P.c.addEventListener('pointermove', e => {
      const [sx, sy] = pos(e), m = toM(P, sx, sy); mouseM = m; mouseV = P;
      $('fe-xy').textContent = (P === FV ? `z ${m[0].toFixed(4)}  y ${m[1].toFixed(4)}` : `x ${m[0].toFixed(4)}  ${P === TV ? 'w' : 'y'} ${m[1].toFixed(4)}`) + (selS.size && selV === P ? `  · ${selS.size} selected` : '');
      if (!op) { const h = near(P, sx, sy); if (h !== hot) { hot = h; redraw(); } return; }
      if (op.P !== P) return;
      if (op.type === 'pan') { P.cx = op.cx + sx - op.sx; P.cy = op.cy + sy - op.sy; redraw(); }
      else if (op.type === 'box') { op.x1 = sx; op.y1 = sy; redraw(); }
      else applyOp(m);
    });
    P.c.addEventListener('pointerup', () => {
      if (!op || op.P !== P) return;
      if (op.type === 'box') {
        const x0 = Math.min(op.x0, op.x1), x1 = Math.max(op.x0, op.x1), y0 = Math.min(op.y0, op.y1), y1 = Math.max(op.y0, op.y1);
        if (x1 - x0 < 3 && y1 - y0 < 3) { if (!op.add) selS.clear(); }
        else { if (!op.add && !op.rem) selS.clear(); for (const h of P.hl()) { const [hx, hy] = toS(P, ...h.get()); if (hx >= x0 && hx <= x1 && hy >= y0 && hy <= y1) op.rem ? selS.delete(h.id) : selS.add(h.id); } }
        selV = P; op = null; redraw(); return;
      }
      if (op.type === 'move') { op = null; afterShape(true); return; }
      if (op.type === 'pan') op = null;
    });
    P.c.addEventListener('wheel', e => {
      e.preventDefault();
      if (e.altKey) { soft.r = Math.max(.005, Math.min(.5, soft.r * Math.exp(-e.deltaY * .002))); softUI(); redraw(); return; }
      const [sx, sy] = pos(e), [x, y] = toM(P, sx, sy), k = Math.exp(-e.deltaY * .0015); P.s *= k; P.cx = sx - x * P.s; P.cy = sy + y * P.s; redraw();
    }, { passive: false });
    P.c.addEventListener('dblclick', e => {
      // add a point on the nearest segment of a point list (a section: between its points, or after the top / before the bottom)
      const [sx, sy] = pos(e); let best = null, bd = 10;
      const lists = new Set(P.hl().filter(h => h.list).map(h => h.list));
      for (const L of lists) {
        const H = P.hl().filter(h => h.list === L), Q = H.map(h => h.get());
        for (let i = 0; i < Q.length - 1; i++) {
          const A = toS(P, ...Q[i]), B = toS(P, ...Q[i + 1]), dx = B[0] - A[0], dy = B[1] - A[1], t = Math.max(0, Math.min(1, ((sx - A[0]) * dx + (sy - A[1]) * dy) / (dx * dx + dy * dy || 1)));
          const d = Math.hypot(A[0] + dx * t - sx, A[1] + dy * t - sy); if (d < bd) { bd = d; best = { L, i, H }; }
        }
      }
      if (best) {
        snap(); const nw = [0, 0]; best.L.splice(best.i + 1, 0, nw);
        const h = P.hl().find(q => q.id === nw); h.set(...toM(P, sx, sy)); afterShape(true);
      }
    });
  }
  function afterShape(final) {
    const g = geoObj();
    if (final && mode === 'shark') { SHK.body.sort((a, b) => a[0] - b[0]); SHK.tailUp.sort((a, b) => a[0] - b[0]); SHK.tailLo.sort((a, b) => a[0] - b[0]); }
    else if (final) { for (const k of ['top', 'bot', 'wid']) if (g[k]) g[k].sort((a, b) => a[0] - b[0]); if (g.sect) g.sect.sort((a, b) => a.x - b.x); }
    remesh(); pushED(); redraw();
    if (final) { buildNums(); compile(); }
  }
  VIEWS.forEach(shapeEdit);
  const typing = () => ['TEXTAREA', 'INPUT', 'SELECT'].includes(document.activeElement.tagName) && document.activeElement.type !== 'range' && document.activeElement.type !== 'checkbox';
  const edKey = e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); const u = undo.pop(); if (u) { setGeoObj(JSON.parse(u)); selS.clear(); curSt = null; afterShape(true); } return; }
    if (e.key === 'Escape') { if (op) cancelOp(); else { selS.clear(); redraw(); } return; }
    if (e.key === 'Enter' && op && (op.type === 'scale' || op.type === 'rotate')) { op = null; afterShape(true); return; }
    const k = e.key.toLowerCase();
    if ((k === 's' || k === 'r') && !op && mouseV && selV === mouseV && selS.size) { op = startOp(mouseV, k === 's' ? 'scale' : 'rotate', mouseM); if (op && k === 's' && Math.hypot(mouseM[0] - op.c[0], mouseM[1] - op.c[1]) < 1e-4) op.m0 = [op.c[0] + .01, op.c[1]]; say(k === 's' ? 'Scale: move the mouse, click or Enter to keep, Esc or right-click to cancel.' : 'Rotate: move the mouse around the selection, click or Enter to keep, Esc to cancel.'); return; }
    if (k === 'o') { soft.on = !soft.on; softUI(); redraw(); return; }
    if (k === '[' || k === ']') { soft.r = Math.max(.005, Math.min(.5, soft.r * (k === ']' ? 1.2 : 1 / 1.2))); softUI(); redraw(); return; }
    if (k === 'a' && (e.ctrlKey || e.metaKey) && mouseV) { e.preventDefault(); selV = mouseV; selS = new Set(mouseV.hl().filter(h => !h.rad).map(h => h.id)); redraw(); return; }
    const AR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (AR && selS.size && selV) { e.preventDefault(); const st = e.shiftKey ? .005 : .001; const o = startOp(selV, 'move', [0, 0]); if (o) { op = o; applyOp([AR[0] * st, AR[1] * st]); op = null; afterShape(true); } }
  };
  addEventListener('resize', () => { VIEWS.forEach(P => (P.s = 0)); redraw(); });
  SX.resized = () => redraw();   // (a bar between the parts moved: the views keep their zoom, their middle stays)
  // soft selection controls and the station bar (over the front view)
  function softUI() { $('fe-soft').checked = soft.on; $('fe-softr').value = soft.r; $('fe-softr').nextElementSibling.textContent = soft.r.toFixed(3); }
  $('fe-soft').onchange = () => { soft.on = $('fe-soft').checked; redraw(); };
  $('fe-softr').oninput = () => { soft.r = +$('fe-softr').value; softUI(); redraw(); };
  function stBar() {
    $('stbar').hidden = mode === 'shark';
    const has = stations().length > 0;
    $('fe-st-start').hidden = has; ['fe-st-prev', 'fe-st-next', 'fe-st-add', 'fe-st-del', 'fe-st-copy', 'fe-st-all', 'fe-st-off'].forEach(id => ($(id).hidden = !has));
  }
  const stIdx = () => stations().indexOf(curSt);
  $('fe-st-start').onclick = () => {
    const g = SP[sel].geo, f = FS(); snap();
    g.sect = [.92, .75, .5, .25, .08].map(u => ({ x: +(f.X0 + (f.X1 - f.X0) * u).toFixed(4), p: REEF_GEO.lensSection(g.lens || 1.15, 7) }));
    curSt = g.sect[2]; selS.clear(); afterShape(true);
  };
  $('fe-st-prev').onclick = () => { const S2 = stations(); curSt = S2[Math.max(0, stIdx() - 1)]; selS.clear(); redraw(); };
  $('fe-st-next').onclick = () => { const S2 = stations(); curSt = S2[Math.min(S2.length - 1, stIdx() + 1)]; selS.clear(); redraw(); };
  $('fe-st-add').onclick = () => {
    const S2 = stations(), i = stIdx(), f = FS(), a = S2[i], b = S2[i + 1] || S2[i - 1];
    const x = b ? (a.x + b.x) / 2 : Math.min(f.X1 - .01, a.x + .1); snap();
    const nw = { x: +x.toFixed(4), p: f.profAt(x) ? resample(f.profAt(x), a.p.length) : clone(a.p) };
    S2.push(nw); curSt = nw; afterShape(true);
  };
  // a blended section (33 points) -> the same number of control points as the station it came from
  const resample = (P33, n) => { const o = []; for (let k = 1; k <= n; k++) { const q = P33[Math.round(k / (n + 1) * (P33.length - 1))]; o.push([+q[0].toFixed(4), +q[1].toFixed(4)]); } return o; };
  $('fe-st-del').onclick = () => { const S2 = stations(); if (S2.length <= 1) return; snap(); S2.splice(stIdx(), 1); curSt = S2[0]; afterShape(true); };
  $('fe-st-copy').onclick = () => { const S2 = stations(), i = stIdx(); if (i < S2.length - 1) { snap(); S2[i + 1].p = clone(curSt.p); curSt = S2[i + 1]; afterShape(true); } };
  $('fe-st-all').onclick = () => { snap(); for (const st of stations()) if (st !== curSt) st.p = clone(curSt.p); afterShape(true); };
  $('fe-st-off').onclick = () => { if (!confirm('Remove all stations and go back to one section shape (lens)?')) return; snap(); delete SP[sel].geo.sect; curSt = null; afterShape(true); };
  // ---------------- panels: numbers, colours, look, shader, export ----------------
  function numInputs(box, obj, path, onChange) {
    for (const k of Object.keys(obj)) {
      if (k === '_f') continue;
      const v = obj[k], p = path ? path + '.' + k : k;
      if (typeof v === 'number') box.append(numRow(p, () => obj[k], x => { obj[k] = x; onChange(); }));
      else if (Array.isArray(v) && v.length && v.length <= 4 && v.every(n => typeof n === 'number')) v.forEach((_, i) => box.append(numRow(`${p}[${i}]`, () => v[i], x => { v[i] = x; onChange(); })));
      else if (v && typeof v === 'object' && !isPts(v) && !isPt(v)) numInputs(box, v, p, onChange);
    }
  }
  function numRow(name, get, set) {
    const r = document.createElement('label'), i = document.createElement('input');
    i.type = 'number'; i.step = 'any'; i.value = +get().toFixed(5);
    i.onchange = () => { if (Number.isFinite(+i.value)) set(+i.value); };
    i.onkeydown = e => e.stopPropagation();
    r.append(name, i); return r;
  }
  function buildNums() {
    const b = $('fe-nums'); b.textContent = '';
    const h1 = document.createElement('h4'); h1.textContent = 'Shape values'; b.append(h1);
    if (mode === 'shark') { for (const k of ['throat', 'tailThick']) b.append(numRow(k, () => SHK[k], (x) => { SHK[k] = x; afterShape(true); })); numInputs(b, { eye: SHK.eye, dorsal: SHK.dorsal, dorsal2: SHK.dorsal2, anal: SHK.anal, pec: SHK.pec, pel: SHK.pel, lowLobe: SHK.lowLobe }, '', () => afterShape(true)); return; }
    numInputs(b, SP[sel].geo, '', () => afterShape(true));
    const h2 = document.createElement('h4'); h2.textContent = 'Swimming'; b.append(h2);
    numInputs(b, SP[sel].swim, 'swim', () => compile());
  }
  const hex = v => '#' + v.map(n => Math.round(Math.max(0, Math.min(1, n)) * 255).toString(16).padStart(2, '0')).join('');
  const unhex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  function buildCols() {
    const b = $('fe-cols'); b.textContent = '';
    let grp = null;
    cols.forEach((c, k) => {
      if (c.where !== grp) { grp = c.where; const h = document.createElement('h4'); h.textContent = grp; b.append(h); }
      const r = document.createElement('div'); r.className = 'col';
      const i = document.createElement('input'); i.type = 'color'; i.value = hex(c.v);
      const n = document.createElement('input'); n.type = 'text'; n.value = c.v.map(fnum).join(', '); n.title = 'values (can go above 1)';
      const t = document.createElement('span'); t.textContent = (c.note ? c.note + ' — ' : '') + c.code; t.title = c.code;
      i.oninput = () => { c.v = unhex(i.value); n.value = c.v.map(fnum).join(', '); pushED(); codeStale = true; };
      n.onchange = () => { const v = n.value.split(/[\s,]+/).filter(Boolean).map(Number); if (v.length === 1) v.push(v[0], v[0]); if (v.length === 3 && v.every(Number.isFinite)) { c.v = v; i.value = hex(v); pushED(); codeStale = true; } };
      n.onkeydown = e => e.stopPropagation();
      if (k >= 144) { i.disabled = n.disabled = true; t.textContent += ' (edit in the shader: only 144 colours are live)'; }
      r.append(i, n, t); b.append(r);
    });
    if (!cols.length) b.textContent = 'No plain vec3f colours found in this species shader.';
  }
  function buildLook() {
    const b = $('fe-look'); b.textContent = '';
    if (mode === 'shark') {
      const h = document.createElement('h4'); h.textContent = 'Body and fins'; b.append(h);
      LOOKS.forEach(([k, name, a, z, d]) => {
        const r = document.createElement('label'), i = document.createElement('input'), o = document.createElement('output');
        i.type = 'range'; i.min = a; i.max = z; i.step = .01; i.value = SHLK[k]; o.textContent = (+SHLK[k]).toFixed(2);
        i.oninput = () => { SHLK[k] = +i.value; o.textContent = (+i.value).toFixed(2); pushED(); };
        i.ondblclick = () => { i.value = d; i.oninput(); };
        r.append(name, i, o); b.append(r);
      });
      const p = document.createElement('p'); p.className = 'n'; p.textContent = 'Double-click a slider to reset it. These are added after the shark\'s colours (in the studio only): Export gives them as a line to add to fsBig.'; b.append(p);
      return;
    }
    const L = lookOf(SP[sel]);
    LOOKG.forEach(g => {
      const h = document.createElement('h4'); h.textContent = { body: 'Body', fins: 'Fins', eye: 'Eye' }[g]; b.append(h);
      LOOKK.forEach(([k, name, a, z]) => {
        const r = document.createElement('label'), i = document.createElement('input'), o = document.createElement('output');
        i.type = 'range'; i.min = a; i.max = z; i.step = .01; i.value = L[g][k]; o.textContent = (+L[g][k]).toFixed(2);
        i.oninput = () => { L[g][k] = +i.value; o.textContent = (+i.value).toFixed(2); pushED(); };
        i.ondblclick = () => { const d = LOOKK.find(q => q[0] === k)[4]; i.value = d; i.oninput(); };
        r.append(name, i, o); b.append(r);
      });
    });
    const p = document.createElement('p'); p.textContent = 'Double-click a slider to reset it. Mirror = the silver reflection, metal gain = brighter than a plain mirror, highlight = sun glints, sheen = the soft shine of the scales, light through = fins glowing against the light.'; b.append(p);
  }
  let codeStale = true;
  const refreshCode = () => { $('fe-code').value = baked(); codeStale = false; };
  $('fe-compile').onclick = () => { setW($('fe-code').value); cols = scan(srcW()); buildCols(); pushED(); compile(); codeStale = false; };
  $('fe-code').addEventListener('keydown', e => { e.stopPropagation(); if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); $('fe-compile').onclick(); } if (e.key === 'Tab') { e.preventDefault(); const t = e.target, s = t.selectionStart; t.value = t.value.slice(0, s) + '  ' + t.value.slice(t.selectionEnd); t.selectionStart = t.selectionEnd = s + 2; } });
  $('fe-code-reset').onclick = () => { refreshCode(); };
  // export: the species entry's changed parts, ready to paste into sp_<id>.js / sp_<id>.wgsl
  const js = (v, ind = '') => {
    if (typeof v === 'number') return fnum(Math.round(v * 1e4) / 1e4);
    if (isPt(v) || (Array.isArray(v) && v.every(n => typeof n !== 'object'))) return '[' + v.map(n => js(n)).join(', ') + ']';
    if (Array.isArray(v)) return '[' + v.map(n => js(n, ind)).join(', ') + ']';
    if (v && typeof v === 'object') return '{ ' + Object.keys(v).filter(k => k !== '_f').map(k => `${k}: ${js(v[k], ind)}`).join(', ') + ' }';
    return JSON.stringify(v);
  };
  function exportText() {
    if (mode === 'shark') {
      const out = ['// Blacktip reef shark (and the grey reef shark, the same mesh): changes from the fish editor.'];
      const ch = Object.keys(SHK).filter((k) => k !== 'eye' && JSON.stringify(SHK[k]) !== JSON.stringify(ORIGSHK[k]));
      out.push(ch.length ? `// shape changed: ${ch.join(', ')}. In source/src/world.js: SHK (and S, UP, LO in meshShark for body, tailUp, tailLo)\nconst SHK = {\n  eye: SHK_EYE, // (in shaders.js: the shader reads it as SHE)\n${Object.keys(SHK).filter((k) => k !== 'eye').map((k) => `  ${k}: ${js(SHK[k])},`).join('\n')}\n};` : '// shape: unchanged');
      out.push(JSON.stringify(SHK.eye) !== JSON.stringify(ORIGSHK.eye) ? `// eye moved or resized. In source/src/shaders.js:\nconst SHK_EYE = ${js(SHK.eye)};` : '// eye: unchanged');
      const lk = LOOKS.filter(([k, , , , d]) => Math.abs(SHLK[k] - d) > 1e-4);
      out.push(lk.length ? `// look: add to fsBig in source/src/shaders.js, just before "let E = sunE(i.wp.y, z) * min(lt + .3, 1.);":\n  if (kind == 2) { gloss = sat(gloss * ${fnum(SHLK.gloss)}); sv = sv * ${fnum(SHLK.sheen)}; met = met * ${fnum(SHLK.metal)}; let lu = dot(alb, vec3f(.3, .59, .11)); alb = max(mix(vec3f(lu), alb, ${fnum(SHLK.sat)}) * ${fnum(SHLK.bright)}, vec3f(0.)); }` : '// look: unchanged');
      const w = baked();
      out.push(w !== SHKW0 ? `// ---- shader: in source/src/shaders.js, fsBig, replace the branch from "} else if (kind == 2) {" up to "} else {  // dragonfish" with ----\n${w}` : '// shader: unchanged');
      return out.join('\n');
    }
    const s = SP[sel], o = ORIG[sel], out = [`// ${s.name} (${s.id}): changes from the fish editor. Replace these fields in source/src/reef/species/NN_<name>.js (its wgsl: the whole shader).`];
    const g = clone(s.geo), go = o.geo, nrm = (k, v) => JSON.stringify(['top', 'bot', 'wid'].includes(k) && Array.isArray(v) ? v.slice().sort((a, b) => a[0] - b[0]) : v), ch = Object.keys({ ...g, ...go }).filter(k => nrm(k, g[k]) !== nrm(k, go[k]));
    out.push(ch.length ? `// geometry changed: ${ch.join(', ')}\ngeo: {\n${Object.keys(g).map(k => `  ${k}: ${js(g[k])},`).join('\n')}\n},` : '// geometry: unchanged');
    if (JSON.stringify(s.swim) !== JSON.stringify(o.swim)) out.push(`swim: ${js(s.swim)},`);
    const L = lookOf(s), lk = {};
    LOOKG.forEach(gn => LOOKK.forEach(([k, , , , d]) => { if (Math.abs(L[gn][k] - d) > 1e-4) (lk[gn] = lk[gn] || {})[k] = L[gn][k]; }));
    out.push(Object.keys(lk).length ? `// look (needs RF_LOOK, in the integration since the editor)\nlook: ${js(lk)},` : '// look: unchanged');
    const w = baked();
    out.push(w !== o.wgsl ? `// ---- shader (the entry's wgsl, whole) ----\n${w}` : '// shader: unchanged');
    return out.join('\n');
  }
  $('fe-export').onclick = () => ($('fe-out').value = exportText());
  $('fe-copy').onclick = async () => { $('fe-out').value = exportText(); try { await navigator.clipboard.writeText($('fe-out').value); say('Changes copied.'); } catch { $('fe-out').select(); say('Copy blocked by the browser: the text is selected, press Ctrl+C.'); } };  // ---------------- the creature file: the whole species, for the simulation and the LLM that adds it ----------------
  function creatureFile() {
    if (mode === 'shark') return {
      format: 'atoll-creature', version: 1, kind: 'big-creature', id: 'blacktip', name: 'Blacktip reef shark (and grey reef shark)', made: new Date().toISOString(),
      engine: 'Atoll: Outer reef, creature-editor (big creatures: source/src/world.js, shaders.js)',
      howToAdd: [
        'The blacktip reef shark of Atoll: Outer reef; the grey reef shark uses the same mesh (meshShark) and the same colour branch, with its own tints where gry says so.',
        'spec: replaces SHK in source/src/world.js (body, tailUp and tailLo are the S, UP and LO tables meshShark fills in when SHK has none: put them in SHK directly).',
        'shader.text: replaces the blacktip\'s branch of fsBig in source/src/shaders.js (shader.where says which). look: if not all 1, the line in lookLine goes just before "let E = sunE(i.wp.y, z) * min(lt + .3, 1.);" in fsBig.',
        'Then run npm run build in source/.',
      ],
      spec: clone(SHK), shader: { file: 'source/src/shaders.js', where: 'fsBig: from "} else if (kind == 2) {" up to "} else {" before "// dragonfish"', text: baked() },
      look: { ...SHLK }, lookLine: `if (kind == 2) { gloss = sat(gloss * ${fnum(SHLK.gloss)}); sv = sv * ${fnum(SHLK.sheen)}; met = met * ${fnum(SHLK.metal)}; let lu = dot(alb, vec3f(.3, .59, .11)); alb = max(mix(vec3f(lu), alb, ${fnum(SHLK.sat)}) * ${fnum(SHLK.bright)}, vec3f(0.)); }`,
    };
    const s = SP[sel], e = clone({ ...s, wgsl: baked() });
    return {
      format: 'atoll-creature', version: 1, kind: 'reef-fish', id: s.id, name: s.name, made: new Date().toISOString(),
      engine: 'Atoll: Outer reef, creature-editor (reef fish: source/src/reef/)',
      howToAdd: [
        `This is one reef fish species for Atoll: Outer reef (REEF_SPECIES entry "${s.id}").`,
        'To add or update it: write species as a file in source/src/reef/species/ (NN_<name>.js, NN its place in the list; an existing species keeps its file and number),',
        'as REEF_SPECIES.push({ ...species }) with its wgsl as a /*wgsl*/ template literal, then run npm run build in source/.',
        'geo: the model (REEF_GEO, reef/geo.js); swim, cruiseBL, oldSpeed, origMotion...: the swimming (reef/wgsl.js tables, reef/anim.js);',
        'beh: size range, schooling, behaviour presets (reef/behav.js); old: which of the old reef fish it replaces (Ultra detail only);',
        'look: the look sliders (RF_LOOK); wgsl: its colour function rf_<id>(part, q, sd, fw) -> RfMat, with the helpers of reef/wgsl.js.',
      ],
      species: e,
    };
  }
  $('fe-reset').onclick = () => {
    if (mode === 'shark') {
      if (!confirm('Undo every edit of the blacktip?')) return;
      for (const k in ORIGSHK) SHK[k] = JSON.parse(JSON.stringify(ORIGSHK[k])); SHKW = SHKW0; Object.assign(SHLK, { gloss: 1, sheen: 1, metal: 1, bright: 1, sat: 1 }); touched = false; selectShark(); return;
    }
    if (!confirm(`Undo every edit of ${SP[sel].name}?`)) return;
    const o = ORIG[sel], s = SP[sel]; s.geo = clone(o.geo); s.swim = clone(o.swim); s.look = clone(o.look); s.wgsl = o.wgsl; touched = false; select(sel);
  };
  $('fe-file').onclick = () => {
    const f = creatureFile(), a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(f, null, 1)], { type: 'application/json' }));
    a.download = `${f.id}.atoll-creature.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    say(`Saved ${a.download}.`);
  };
  // ---------------- tabs, species, keys ----------------
  P.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => {
    P.querySelectorAll('[data-tab]').forEach((x) => x.classList.toggle('on', x === b));
    P.querySelectorAll('.fe-tab').forEach((x) => (x.hidden = x.id !== 'tab-' + b.dataset.tab));
    if (b.dataset.tab === 'shader' && codeStale) refreshCode();
    if (b.dataset.tab === 'export') $('fe-out').value = exportText();
  }));
  const spSel = $('fe-species');
  {
    const g1 = document.createElement('optgroup'); g1.label = 'Reef fish'; spSel.append(g1);
    SP.forEach((s, k) => { const o = document.createElement('option'); o.value = k; o.textContent = `${s.name} (${s.id})`; g1.append(o); });
    const g2 = document.createElement('optgroup'); g2.label = 'Big creatures'; spSel.append(g2);
    const sh = document.createElement('option'); sh.value = 'shark'; sh.textContent = 'Blacktip reef shark (and grey reef shark)'; g2.append(sh);
    for (const n of ['humpback (next)', 'blue marlin (next)', 'dragonfish (next)', 'spinner dolphin (next)']) { const o = document.createElement('option'); o.disabled = true; o.textContent = n; g2.append(o); }
  }
  spSel.onchange = () => (spSel.value === 'shark' ? selectShark() : select(+spSel.value));
  function selectShark() {
    leave(); mode = 'shark'; spSel.value = 'shark';
    cols = scan(SHKW); undo = []; SV.s = TV.s = FV.s = 0; selS.clear(); selV = null; curSt = null; op = null;
    if (!stu) studioOn(true); studioPick(2);
    remesh(); buildNums(); buildCols(); buildLook(); pushED(); refreshCode(); redraw(); compile();
    say('Blacktip reef shark, 3.8 m (the grey reef shark shares its shape and colours). Compiling...');
  }
  function select(k) {
    leave(); mode = 'reef';
    sel = k; spSel.value = k; cols = scan(SP[k].wgsl); undo = []; SV.s = TV.s = FV.s = 0; selS.clear(); selV = null; curSt = null; op = null;
    studioReef(k);
    remesh(); buildNums(); buildCols(); buildLook(); pushED(); refreshCode(); redraw(); compile();
    const b = SP[k].beh; say(`${SP[k].name}: ${Math.round(b.size[0] * 100)}-${Math.round(b.size[1] * 100)} cm. Compiling...`);
  }
  $('fe-fit').onclick = () => { stOff = 0; stY = -12; stD = mode === 'shark' ? 3.8 * 1.5 + 0.8 : reefL(sel) * 2.4 + 0.25; VIEWS.forEach((P) => (P.s = 0)); redraw(); };
  // keys: over the outline views they are the editor's (not the game's); Ctrl+Z anywhere in the editor; Space pans
  document.addEventListener('keydown', (e) => {
    if (SX.cur() !== 'editor' || typing()) return;
    if (e.code === 'Space' && in2D) { e.preventDefault(); e.stopPropagation(); spaceDown = true; document.body.classList.add('panning'); return; }
    if (in2D || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z')) { e.stopPropagation(); edKey(e); }
  }, true);
  addEventListener('keyup', (e) => { if (e.code === 'Space' && spaceDown) { spaceDown = false; document.body.classList.toggle('panning', $('fe-pan').checked); } });
  SX.recompileReef = () => compile(); // (the viewer's school settings: the shader again)
  softUI();
  let started = false;
  SX.onShow('editor', () => { if (!started) { started = true; select(0); } else { if (!stu) studioOn(true); if (mode === 'shark') studioPick(2); else studioReef(sel); redraw(); } });
  self.FEDEV = { handles, frontHandles, SV, FV, TV, toS, geo: () => geoObj(), sel: () => selS, select, selectShark, mode: () => mode, creatureFile, compile: () => compile() }; // (for tests)
}
