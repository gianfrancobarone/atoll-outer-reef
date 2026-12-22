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
  <label style="display:flex;gap:3px;align-items:center" title="Each fish a little different, as in the game (body, fins, colours); off: the species' own shape, as edited"><input type="checkbox" id="fe-var">Variation</label>
  <label style="display:flex;gap:3px;align-items:center" title="Left-drag moves the views instead of rotating / editing (or hold Space over the outline views; right-drag always moves)"><input type="checkbox" id="fe-pan">&#9995; Pan</label>
  <button class="b" id="fe-fit" title="Back to the fish and fit the side, front and top views">Fit all</button>
</div>
<div id="fe-tabs" style="display:flex;border-bottom:1px solid #1d3442">
  <button data-tab="shape" class="on">Shape</button><button data-tab="colours">Colours</button><button data-tab="look">Look</button><button data-tab="shader">Shader</button><button data-tab="export">Export</button>
</div>
<div class="scroll fe-tab" id="tab-shape">
  <p class="n">The side, front and top views are under the scene. <b>Select:</b> click a point; Shift+click adds / removes; drag on empty space: a box (Shift adds, Alt removes); Ctrl+A all in the view under the mouse; Esc clears. <b>Move:</b> drag a selected point, or the arrow keys (Shift: bigger steps). <b>S</b> scale / <b>R</b> rotate round the selection's centre (click or Enter keeps, Esc cancels). Double-click a line adds a point, right-click removes one, Ctrl+Z undoes. The yellow diamonds are the section stations: drag them along the fish, click one to edit it in the front view.</p>
  <div style="display:flex;gap:8px;align-items:center;margin:6px 0 10px"><label style="display:flex;gap:4px"><input type="checkbox" id="fe-soft">Soft selection (O)</label><span>radius</span><input type="range" id="fe-softr" min=".005" max=".3" step=".005" style="width:110px"><output></output></div>
  <div id="fe-stkbox"><h4 style="margin:10px 0 4px">Strokes</h4>
  <p class="n">Painted lines on the body, drawn in the side view. Drag a point to bend the line; double-click on the line adds a point (up to 10), right-click on a point removes it. The colour of each is in <b>Colours</b> ("stroke N"), their finish in <b>Look</b> (Strokes).</p>
  <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:4px 0"><select id="fe-stk"></select><button class="b" id="fe-stkadd">Add stroke</button><button class="b" id="fe-stkdel">Delete</button><span class="n" id="fe-stknote"></span></div>
  <label style="display:flex;gap:6px;align-items:center">Width<input type="range" id="fe-stkw" min=".002" max=".08" step=".001"><output></output></label>
  <label style="display:flex;gap:6px;align-items:center">Taper<input type="range" id="fe-stkt" min="0" max="1" step=".01"><output></output></label>
  <label style="display:flex;gap:6px;align-items:center">Softness<input type="range" id="fe-stks" min="0" max="1" step=".01"><output></output></label>
  <label style="display:flex;gap:6px;align-items:center">Opacity<input type="range" id="fe-stko" min="0" max="1" step=".01"><output></output></label>
  <p class="n">Width is the whole width, always. Softness: 0 solid to a crisp edge, 1 the colour fading from the centre line to nothing at the edge. Opacity: how strong the colour is.</p></div>
  <h4 style="margin:10px 0 4px">Reference picture</h4>
  <p class="n">A photo behind a view, to draw the fish over. Load one, paste one (Ctrl+V) or drop one on a view. With <b>Move picture</b> on, dragging in that view moves the picture, the wheel scales it, Shift+wheel turns it. It stays with the view's zoom and pan, and is kept for next time (per view).</p>
  <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:4px 0">
    <select id="fe-bgv"><option value="side">Side view</option><option value="top">Top view</option><option value="front">Front view</option></select>
    <button class="b" id="fe-bgload">Load…</button><input type="file" id="fe-bgfile" accept="image/*" hidden>
    <button class="b" id="fe-bgfit">Fit to the fish</button><button class="b" id="fe-bgclear">Remove</button>
  </div>
  <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:4px 0 10px">
    <label style="display:flex;gap:4px"><input type="checkbox" id="fe-bgmove">Move picture</label>
    <label style="display:flex;gap:4px"><input type="checkbox" id="fe-bgflip">Flip</label>
    <label style="display:flex;gap:4px"><input type="checkbox" id="fe-bgon" checked>Show</label>
    <span>opacity</span><input type="range" id="fe-bgop" min=".05" max="1" step=".05" style="width:90px">
  </div>
  <div id="fe-bgnums" style="display:flex;gap:6px;flex-wrap:wrap;margin:0 0 10px"></div>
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
  const ORIG = SP.map((s) => ({ geo: clone(s.geo), swim: clone(s.swim), look: clone(s.look || {}), indiv: clone(s.indiv || { size: 1, vary: 1 }), bold: s.bold || 0, wgsl: s.wgsl }));
  let sel = 0, cols = [], compiling = false, again = false;
  // what is being edited: a reef species (sel), or a big creature (mode 'big': BC, one of BIGS below, its spec and its
  // part of the big creatures' shader)
  let mode = 'reef', BC = null;
  const LOOKS = [['gloss', 'Gloss x', 0, 3, 1], ['sheen', 'Sheen x', 0, 4, 1], ['metal', 'Metal x', 0, 4, 1], ['bright', 'Brightness x', 0, 3, 1], ['sat', 'Saturation x', 0, 3, 1]];
  const srcW = () => (BC ? BC.W : SP[sel].wgsl);
  const setW = (t) => { if (BC) BC.W = t; else SP[sel].wgsl = t; };
  const geoObj = () => (BC ? BC.spec : SP[sel].geo);
  const setGeoObj = (o) => { if (BC) { for (const k in o) BC.spec[k] = o[k]; } else SP[sel].geo = o; };
  const LOOKG = ['body', 'fins', 'eye', 'strokes'];
  const LOOKK = [['mir', 'Mirror x', 0, 3, 1], ['mirAdd', 'Mirror +', -1, 1, 0], ['metal', 'Metal gain +', 0, 3, 0], ['spec', 'Highlight x', 0, 4, 1],
    ['sheen', 'Sheen x', 0, 4, 1], ['through', 'Light through x', 0, 3, 1], ['bright', 'Brightness x', 0, 3, 1], ['sat', 'Saturation x', 0, 3, 1]];
  // the Filth sliders (reef/wgsl.js, rfFilth): [key, label, min, max, step]; their defaults RF_FILTH_D
  const FILK = [['amount', 'Amount', 0, 2, .01], ['type', 'Map', 0, 4, .01], ['scale', 'Scale x', .2, 4, .01], ['edges', 'Wavy edges', 0, 2, .01],
    ['relief', 'Relief (bumps)', 0, 2, .01], ['tone', 'Grime .. wear', -1, 1, .01], ['fins', 'On the fins', 0, 1.5, .01]];
  const FILT = ['blotches', 'speckles', 'chaotic spots', 'scratches', 'all four'];
  const filName = (v) => { const a = Math.floor(v + 1e-4), f = v - a; return f < .02 || a >= 4 ? FILT[Math.min(4, a)] : `${FILT[a]} / ${FILT[a + 1]}`; };
  const lookOf = (s) => { const L = s.look || (s.look = {}); LOOKG.forEach((g) => { L[g] = L[g] || (g === 'strokes' ? { ...L.body } : {}); LOOKK.forEach(([k, , , , d]) => (L[g][k] ??= d)); }); L.filth = L.filth || {}; for (const k in RF_FILTH_D) L.filth[k] ??= RF_FILTH_D[k]; return L; }; // (the same filth object kept: the sliders write into it)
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
      const where = BC ? BC.where(line, before) : finsElse ? 'fins' : pm ? PART[+pm[1]] || 'part ' + pm[1] : 'body';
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
  // the live values (binding 13): look [0..5], the eye [6], tail and pectoral roots [7], the strokes' look [8, 9], the
  // filth [10, 11], the colours [16..]
  const ED = new Float32Array(160 * 4);
  function pushED() {
    if (BC) { const L = BC.look; ED.set([L.gloss, L.sheen, L.metal, 0, L.bright, L.sat, 0, 0], 0); cols.forEach((c, k) => k < 144 && ED.set([...c.v, 0], (16 + k) * 4)); if (BC.eye) ED.set([...BC.eye.val(BC.spec), 0], 6 * 4); Q.writeBuffer(EDB, 0, ED); return; }
    const L = lookOf(SP[sel]);
    LOOKG.forEach((g, gi) => { const o = L[g]; ED.set([o.mir, o.mirAdd, o.metal, o.spec, o.sheen, o.through, o.bright, o.sat], (gi < 3 ? gi : gi + 1) * 8); }); // (the strokes': rfEd[8], [9])
    { const F = L.filth; ED.set([F.amount, F.type, F.scale, F.edges, F.relief, F.tone, F.fins, 0], 10 * 4); } // (the filth: rfEd[10], [11])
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
    if (BC) { await compileBig(); compiling = false; if (again) { again = false; compile(); } return; }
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
        pReef = a; pReefOld = b; $('fe-err').textContent = ''; if (!BC && SP[sel] === s) say(`${s.name}: compiled.`);
      } catch (e) { $('fe-err').textContent = e.message; }
    }
    compiling = false;
    if (again) { again = false; compile(); }
  }
  // the big creatures' module again (the whale, the marlin, the sharks, the dragonfish: one shader): the one being edited
  // with its colours, eye and look read live, every other with its last edits written in; new pBig, pShark and pDragon
  // swapped in when ready
  const rep1 = (t, a, b) => { const i = t.indexOf(a); return i < 0 ? t : t.slice(0, i) + b + t.slice(i + a.length); };
  const lookOn = (C) => LOOKS.some(([k, , , , d]) => Math.abs(C.look[k] - d) > 1e-4);
  const lookLine = (C, lv) => `  if (${C.kind}) { let lka = ${lv ? 'rfEd[0]' : `vec4f(${C.look.gloss}, ${C.look.sheen}, ${C.look.metal}, 0.)`}; let lkb = ${lv ? 'rfEd[1]' : `vec4f(${C.look.bright}, ${C.look.sat}, 0., 0.)`}; gloss = sat(gloss * lka.x); sv = sv * lka.y; met = met * lka.z; let lu = dot(alb, vec3f(.3, .59, .11)); alb = max(mix(vec3f(lu), alb, lkb.y) * lkb.x, vec3f(0.)); }\n`;
  const albLine = (b) => `  { let lkb = ${b}; let lu = dot(alb, vec3f(.3, .59, .11)); alb = max(mix(vec3f(lu), alb, lkb.y) * lkb.x, vec3f(0.)); }\n`;
  const lookText = (C) => (C.lookAt ? albLine(`vec4f(${C.look.bright}, ${C.look.sat}, 0., 0.)`) : C.own ? C.own.look(`vec4f(${C.look.gloss}, ${C.look.sheen}, ${C.look.metal}, 0.)`, `vec4f(${C.look.bright}, ${C.look.sat}, 0., 0.)`) : lookLine(C, false)).trim();
  const eyeDecl = (C, S = C.spec) => `const ${C.eye.name} = vec3f(${C.eye.val(S).map((v) => +v.toFixed(6)).join(', ')});`;
  const eyeIn = (C, code, cur) => { if (!C.eye) return code; const re = new RegExp(`const ${C.eye.name} = vec3f\\([^)]*\\);`); return cur ? code.replace(re, '').replace(new RegExp(`\\b${C.eye.name}\\b`, 'g'), 'rfEd[6].xyz') : code.replace(re, () => eyeDecl(C)); };
  const shErr = (errs, l0, at) => { $('fe-err').textContent = errs.map((x) => (x.lineNum > l0 && at >= 0 ? `shader line ${x.lineNum - l0}` : `line ${x.lineNum}`) + `: ${x.message}`).join('\n'); say('Shader error: the last good version is still shown.'); };
  // a creature with a shader of its own (the dolphin): only its module again, its pipeline swapped in
  async function compileOwn(C, bake) {
    const lv = bake ? null : live(), cur = !bake;
    let code = rep1(bivFix(C.own.code()), C.W0, cur ? lv : C.W);
    if (C.consts) code = rep1(code, C.consts(C.orig), C.consts(C.spec));
    code = eyeIn(C, code, cur);
    if (cur || lookOn(C)) code = rep1(code, C.own.lookAt, C.own.look(cur ? 'rfEd[0]' : `vec4f(${C.look.gloss}, ${C.look.sheen}, ${C.look.metal}, 0.)`, cur ? 'rfEd[1]' : `vec4f(${C.look.bright}, ${C.look.sat}, 0., 0.)`));
    code = '@group(0) @binding(13) var<uniform> rfEd: array<vec4f, 160>;\n' + code;
    const m = device.createShaderModule({ code }), info = await m.getCompilationInfo(), errs = info.messages.filter((x) => x.type === 'error');
    const at = lv ? code.indexOf(lv) : -1, l0 = at < 0 ? 0 : code.slice(0, at).split('\n').length - 1;
    if (errs.length) { shErr(errs, l0, at); return; }
    try { C.own.set(await device.createRenderPipelineAsync(C.own.desc(m))); $('fe-err').textContent = ''; if (cur) say(`${C.short}: compiled.`); } catch (x) { $('fe-err').textContent = x.message; }
  }
  async function compileBig(bake = false) {
    if (BC && BC.own) return compileOwn(BC, bake);
    const lv = bake ? null : live(), eA = '  let E = sunE(i.wp.y, z) * min(lt + .3, 1.);';
    let code = bivFix(W_ANIM), looks = ''; // (bivFix: the individuals' line as it is now, shaders.js)
    for (const C of BIGS) {
      if (C.own) continue;
      const cur = C === BC && !bake;
      code = rep1(code, C.W0, cur ? lv : C.W);
      if (C.consts) code = rep1(code, C.consts(C.orig), C.consts(C.spec));
      code = eyeIn(C, code, cur);
      if (C.lookAt) { if (cur || lookOn(C)) code = rep1(code, C.lookAt, C.lookAt + albLine(cur ? 'rfEd[1]' : `vec4f(${C.look.bright}, ${C.look.sat}, 0., 0.)`)); }
      else if (cur || lookOn(C)) looks += lookLine(C, cur);
    }
    code = '@group(0) @binding(13) var<uniform> rfEd: array<vec4f, 160>;\n' + code.replace(eA, looks + eA);
    const m = device.createShaderModule({ code }), info = await m.getCompilationInfo(), errs = info.messages.filter((x) => x.type === 'error');
    const at = lv ? code.indexOf(lv) : -1, l0 = at < 0 ? 0 : code.slice(0, at).split('\n').length - 1;
    if (errs.length) { shErr(errs, l0, at); return; }
    const d = (vs, b) => ({ layout: pl0, vertex: { module: m, entryPoint: vs, buffers: b }, fragment: { module: m, entryPoint: 'fsBig', targets: [{ format: HDR }] },
      primitive: { topology: 'triangle-list', cullMode: 'none' }, depthStencil: { format: DEPTH, depthWriteEnabled: true, depthCompare: 'greater' }, multisample: { count: AA, alphaToCoverageEnabled: AA > 1 } });
    try {
      const dm = { ...d('vsManta', [vbSolid, ibAnim]), fragment: { module: m, entryPoint: 'fsManta', targets: [{ format: HDR }] }, multisample: { count: AA } };
      const [a, b, c, e] = await Promise.all([device.createRenderPipelineAsync(d('vsBig', [vbSolid])), device.createRenderPipelineAsync(d('vsShark', [vbSolid, ibAnim])), device.createRenderPipelineAsync(d('vsDragon', [vbSolid])), device.createRenderPipelineAsync(dm)]);
      // (the sardine ball and the studio's sardine: the same module, fsFish)
      const ds = (vs, b) => ({ ...d(vs, b), fragment: { module: m, entryPoint: 'fsFish', targets: [{ format: HDR }] }, multisample: { count: AA } });
      const [sa, ss1] = await Promise.all([device.createRenderPipelineAsync(ds('vsSard', [vbSolid])), device.createRenderPipelineAsync(ds('vsSardStu', [vbSolid, ibAnim]))]);
      pBig = a; pShark = b; pDragon = c; pManta = e; pSard = sa; pSardStu = ss1; $('fe-err').textContent = ''; if (!bake && BC) say(`${BC.short}: compiled.`);
    } catch (x) { $('fe-err').textContent = x.message; }
  }
  // leaving a creature for another: its colours written into its shader text, and its pipelines compiled with them
  // fixed (they no longer read the live values, which the next one takes over)
  // (Variation: each reef fish a little different, as in the game, or every one the species' own shape: the reef
  // shader again either way)
  setTimeout(() => { const cb = $('fe-var'); if (cb) cb.onchange = () => { REEF_VAR = cb.checked ? REEF_VARQ : 0; BIG_VAR = cb.checked ? VARQ : 0; if (BC) { compileReefPlain(); compileBig(); } else compile(); say(cb.checked ? 'Variation: each fish a little different, as in the game.' : 'Variation off: the species\' own shape and colours.'); }; });
  async function compileReefPlain() {
    const m = device.createShaderModule({ code: reefCode(reefWGSL(-1)) });
    try { const [a, b] = await Promise.all([device.createRenderPipelineAsync(pDesc(m, 'vsReef', [vbSolid, ibRF])), device.createRenderPipelineAsync(pDesc(m, 'vsReefOld', [vbSolid, ibAnim, ibRFP, ibRFT]))]); pReef = a; pReefOld = b; } catch (x) { console.warn(x); }
  }
  let touched = false; // (has the current one been compiled live yet)
  function leave() {
    if (!touched) return;
    if (BC) { BC.W = baked(); cols = scan(BC.W); compileBig(true); } else { SP[sel].wgsl = baked(); compileReefPlain(); }
    touched = false;
  }
  // its mesh, built again: drawn from its own buffers (every detail level, the fish in the reef too) from now on
  function remesh() {
    if (BC) {
      const M = BC.build().build();
      const vb = device.createBuffer({ size: M.vb.byteLength, usage: BU.VERTEX | BU.COPY_DST }); Q.writeBuffer(vb, 0, M.vb);
      const ib = device.createBuffer({ size: M.ib.byteLength, usage: BU.INDEX | BU.COPY_DST }); Q.writeBuffer(ib, 0, M.ib);
      const old = BIGOV.get(BC.mesh); BIGOV.set(BC.mesh, { vb, ib, n: M.ib.length });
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
  // (the 3D view: right / middle drag, or left with Pan, moves where the camera looks, across the view (the fish stays
  // where it is: so you can zoom in and slide over to its eye or its gills); double-click: back to the fish)
  let pd = null;
  canvas.addEventListener('pointerdown', (e) => { if (SX.cur() !== 'editor' || !(e.button !== 0 || panOn())) return; pd = { x: e.clientX, y: e.clientY }; stDrag = false; e.preventDefault(); e.stopPropagation(); });
  addEventListener('pointermove', (e) => { if (!pd) return; const k = stD * 1.1 / max(200, canvas.clientHeight); const dx = (e.clientX - pd.x) * k; stPX += sin(stYaw) * dx; stPZ -= cos(stYaw) * dx; stPY += (e.clientY - pd.y) * k * cos(stPit); pd = { x: e.clientX, y: e.clientY }; stDrag = false; });
  addEventListener('pointerup', () => { pd = null; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('dblclick', () => { if (SX.cur() === 'editor') { stOff = stPX = stPY = stPZ = 0; } });
  let tl = performance.now();
  const tick = (now) => { requestAnimationFrame(tick); const dt = min(0.1, (now - tl) / 1000); tl = now; if (turn && SX.cur() === 'editor') stYaw += dt * 0.35; const sw = $('fe-swim'); if (sw.checked !== stSwim) sw.checked = stSwim; };
  requestAnimationFrame(tick);
  // ---------------- shape editor: side, top and front (section) views; select and move points ----------------
  const SV = { c: $('fe-side'), cx: 0, cy: 0, s: 0, name: 'side' }, TV = { c: $('fe-top'), cx: 0, cy: 0, s: 0, name: 'top' }, FV = { c: $('fe-front'), cx: 0, cy: 0, s: 0, name: 'front' };
  const VIEWS = [SV, TV, FV];
  const isPt = v => Array.isArray(v) && v.length === 2 && v.every(n => typeof n === 'number');
  const isPts = v => Array.isArray(v) && v.length && v.every(isPt);
  const COL = { top: '#7fd3ff', bot: '#7fd3ff', dorsal: '#ffb86b', dorsal2: '#ffb86b', anal: '#ffd86b', anal2: '#ffd86b', tail: '#ff7b9c', pec: '#9cff7b', pel: '#c69cff', eye: '#ffffff', gill: '#9fe0c8', stroke: '#ff9fe2', mouth: '#ff6b6b', teeth: '#f4f0e0', lure: '#ff7fa0', barbels: '#ffe0a0', wid: '#7fd3ff', sect: '#ffe66b', st: '#ffe66b' };
  const FS = () => { const g = SP[sel].geo; delete g._f; return REEF_GEO.shape(g); }; // (the outline functions of the edited fish)
  let curSt = null;                      // the station shown in the front view
  const stations = () => SP[sel].geo.sect || [];
  // handles: { id (stable: the point array itself, or a name), grp, get, set, list?, rad? (one-axis / size handles: no soft move) }
  function handles() {
    if (BC) return BC.side();
    const g = SP[sel].geo, H = [];
    const walk = (o, path) => {
      for (const k of Object.keys(o)) {
        if (k === '_f' || k === 'wid' || k === 'sect' || k === 'mouth' || k === 'gill') continue;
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
    return stkHandles(gillHandles(eyeHandles(lipHandles(H))));
  }
  // ---- the reef fish's mouth: geo.mouth { tip, corner, bend, th, lip } and the shader's rfLips calls kept the same.
  // Read from the first call when a species is picked (the tip and corner may be named vec2f lets, as the barracuda's);
  // written into every call (and those lets) when the handles move. lip: the mesh's lips (geo.js), 0 none
  const LIPRE = /rfLips\(\s*alb\s*,\s*\w+\s*,\s*(vec2f\([^)]*\)|\w+)\s*,\s*(vec2f\([^)]*\)|\w+)\s*,\s*([-\d.e]+)\s*,\s*([-\d.e]+)\s*,/g;
  const v2Of = (t, a) => { const m = /^vec2f\(([^)]*)\)$/.exec(a) || new RegExp(`let\\s+${a}\\s*=\\s*vec2f\\(([^)]*)\\)`).exec(t); return m ? m[1].split(',').map(Number) : null; };
  const fl = (v) => { let t = (+v).toFixed(4).replace(/0+$/, '').replace(/\.$/, '').replace(/^(-?)0\./, '$1.'); if (t === '' || t === '-') t = '0'; return /[.e]/.test(t) ? t : t + '.'; };
  function lipsRead(k) {
    const s = SP[k], g = s.geo; if (g.mouth && g.mouth.tip) return;
    LIPRE.lastIndex = 0; const m = LIPRE.exec(s.wgsl); if (!m) return;
    const tip = v2Of(s.wgsl, m[1]), corner = v2Of(s.wgsl, m[2]); if (!tip || !corner) return;
    g.mouth = { tip, corner, bend: +m[3], th: +m[4], lip: 0 }; ORIG[k].geo.mouth = clone(g.mouth);
  }
  function lipsWrite() {
    const M = SP[sel].geo.mouth; if (!M || !M.tip) return;
    let t = baked(); const v2 = (q) => `vec2f(${fl(q[0])}, ${fl(q[1])})`;
    t = t.replace(LIPRE, (all, a, b) => {
      return all.replace(/,\s*(vec2f\([^)]*\)|\w+)\s*,\s*(vec2f\([^)]*\)|\w+)\s*,\s*[-\d.e]+\s*,\s*[-\d.e]+\s*,$/, `, ${a.startsWith('vec2f') ? v2(M.tip) : a}, ${b.startsWith('vec2f') ? v2(M.corner) : b}, ${fl(M.bend)}, ${fl(M.th)},`);
    });
    // (the named lets: after the calls, since those were matched on the text before)
    LIPRE.lastIndex = 0; const m = LIPRE.exec(t);
    if (m) for (const [nm, q] of [[m[1], M.tip], [m[2], M.corner]]) if (!nm.startsWith('vec2f')) t = t.replace(new RegExp(`(let\\s+${nm}\\s*=\\s*)vec2f\\([^)]*\\)`), `$1${v2(q)}`);
    if (t === SP[sel].wgsl) return;
    SP[sel].wgsl = t; cols = scan(t); buildCols(); codeStale = true;
  }
  // ---- the reef fish's eye: its pupil (a share of the eye's radius) lives in the shader's rfEye / rfEyeP calls, kept in
  // geo.eye.pupil while editing (read when a species is picked, written into every call when a handle is let go); its
  // dome (how far it bulges out of the head, a share of its radius; the mesh's, geo.js) is set in the top view
  const EYERE = /rfEyeP?\(\s*q\s*,\s*(vec3f\([^)]*\))\s*,\s*(vec3f\([^)]*\))\s*(?:,\s*([-\d.e]+)\s*)?\)/g, PUPIL = .44, DOME = .42;
  function eyeRead(k) {
    const s = SP[k], E = s.geo.eye; if (!E || E.pupil != null) return;
    EYERE.lastIndex = 0; const m = EYERE.exec(s.wgsl); if (!m) return;
    E.pupil = m[3] != null ? +m[3] : PUPIL; if (ORIG[k].geo.eye) ORIG[k].geo.eye.pupil = E.pupil;
  }
  function eyeWrite() {
    const E = SP[sel].geo.eye; if (!E || E.pupil == null) return;
    const t = baked().replace(EYERE, (all, a, b) => (abs(E.pupil - PUPIL) < 1e-4 ? `rfEye(q, ${a}, ${b})` : `rfEyeP(q, ${a}, ${b}, ${fl(E.pupil)})`));
    if (t === SP[sel].wgsl) return;
    SP[sel].wgsl = t; cols = scan(t); buildCols(); codeStale = true;
  }
  function eyeHandles(H) {
    const E = SP[sel].geo.eye; if (!E || E.pupil == null) return H;
    H.push({ id: 'eye.pupil', grp: 'eye', rad: 1, get: () => [E.x, E.y + E.r * E.pupil], set: (x, y) => { E.pupil = +min(.78, max(.1, (y - E.y) / E.r)).toFixed(3); } });
    return H;
  }
  const eyeRise = (f, E, a) => { const px = E.x + E.r * sin(a); return f.skinZ(px, E.y) + .0012 + E.r * (E.dome ?? DOME) * cos(a); };
  function eyeTop(H) {
    const E = SP[sel].geo.eye; if (!E) return H;
    H.push({ id: 'eye.dome', grp: 'eye', rad: 1, get: () => [E.x, eyeRise(FS(), E, 0)], set: (x, z) => { E.dome = +max(0, (abs(z) - FS().skinZ(E.x, E.y) - .0012) / E.r).toFixed(3); } });
    return H;
  }
  function eyeDrawTop(c, P) {
    const E = SP[sel].geo.eye; if (!E) return; const f = FS();
    for (const sd of [1, -1]) { const L = []; for (let k = -16; k <= 16; k++) { const a = k / 16 * PI / 2; L.push([E.x + E.r * sin(a), sd * eyeRise(f, E, a)]); } poly(c, P, L, COL.eye); }
  }
  // ---- the reef fish's gill cover: its edge, the curve through three points (rfGill: top end, bow, bottom end), in
  // the shader's rfGill call (the naso's, the barracuda's, the trevally's); kept in geo.gill while editing, read when a
  // species is picked and written into the call when a handle is let go, as the lips
  const GILLRE = /rfGill\(\s*q\s*,\s*vec2f\(([^)]*)\)\s*,\s*vec2f\(([^)]*)\)\s*,\s*vec2f\(([^)]*)\)\s*\)/g;
  function gillRead(k) {
    const s = SP[k], g = s.geo; if (g.gill) return;
    GILLRE.lastIndex = 0; const m = GILLRE.exec(s.wgsl); if (!m) return;
    const [top, bow, bot] = [m[1], m[2], m[3]].map((t) => t.split(',').map(Number));
    if ([top, bow, bot].some((v) => v.length !== 2 || v.some(isNaN))) return;
    g.gill = { top, bow, bot }; ORIG[k].geo.gill = clone(g.gill);
  }
  function gillWrite() {
    const G = SP[sel].geo.gill; if (!G) return;
    const v2 = (q) => `vec2f(${fl(q[0])}, ${fl(q[1])})`;
    const t = baked().replace(GILLRE, () => `rfGill(q, ${v2(G.top)}, ${v2(G.bow)}, ${v2(G.bot)})`);
    if (t === SP[sel].wgsl) return;
    SP[sel].wgsl = t; cols = scan(t); buildCols(); codeStale = true;
  }
  // (the curve, as the shader draws it; the three points kept in order from top to bottom and apart, so it stays one)
  const gillX = (G, y) => { const [T, K, B] = [G.top, G.bow, G.bot]; return T[0] * (y - K[1]) * (y - B[1]) / ((T[1] - K[1]) * (T[1] - B[1])) + K[0] * (y - T[1]) * (y - B[1]) / ((K[1] - T[1]) * (K[1] - B[1])) + B[0] * (y - T[1]) * (y - K[1]) / ((B[1] - T[1]) * (B[1] - K[1])); };
  function gillHandles(H) {
    const G = SP[sel].geo.gill; if (!G) return H; const gap = .006;
    H.push({ id: 'gill.top', grp: 'gill', get: () => G.top, set: (x, y) => { G.top[0] = x; G.top[1] = max(y, G.bow[1] + gap); } },
      { id: 'gill.bow', grp: 'gill', get: () => G.bow, set: (x, y) => { G.bow[0] = x; G.bow[1] = min(max(y, G.bot[1] + gap), G.top[1] - gap); } },
      { id: 'gill.bot', grp: 'gill', get: () => G.bot, set: (x, y) => { G.bot[0] = x; G.bot[1] = min(y, G.bow[1] - gap); } });
    return H;
  }
  function gillDraw(c, P) {
    const G = SP[sel].geo.gill; if (!G) return; const L = [];
    for (let k = 0; k <= 32; k++) { const y = G.bot[1] + (G.top[1] - G.bot[1]) * k / 32; L.push([gillX(G, y), y]); }
    poly(c, P, L, COL.gill);
  }
  // ---- painted strokes on a reef fish's body: lines bending through up to 10 points (rfStroke, reef/wgsl.js), kept in
  // geo.strokes while editing ({ pts, w, taper, soft, col }); their calls are written into the species' body code,
  // together, when a handle or a slider is let go, at its lips (before "alb = rfLips(alb, ...", or after
  // "m.alb = rfLips(..."): each with its colour, which the Colours tab lists as "stroke N", and their look is the Look
  // tab's Strokes. Double-click on a stroke's line adds a point, right-click on one removes it
  const STKMAX = 10, STKCOL = [.08, .08, .1];
  function calls(src, name) { // (every name(...) in src: where it starts and ends, its arguments as text)
    const out = [], re = new RegExp(`\\b${name}\\(`, 'g'); let m;
    while ((m = re.exec(src))) {
      let d = 0, i = m.index + name.length, a0 = i + 1; const args = [];
      for (; i < src.length; i++) { const ch = src[i]; if (ch === '(') d++; else if (ch === ')') { d--; if (!d) break; } else if (ch === ',' && d === 1) { args.push(src.slice(a0, i).trim()); a0 = i + 1; } }
      args.push(src.slice(a0, i).trim()); out.push({ s: m.index, e: i + 1, args }); re.lastIndex = i + 1;
    }
    return out;
  }
  const v3of = (t) => { const v = (t.replace(/^\s*vec3f/, '').match(/-?\d*\.?\d+(?:e-?\d+)?/g) || []).map(Number); return v.length === 1 ? [v[0], v[0], v[0]] : v.length === 3 ? v : null; };
  function stkRead(k) {
    const s = SP[k], g = s.geo; if (g.strokes) return;
    const C = calls(s.wgsl, 'rfStroke'); if (!C.length) return;
    g.strokes = C.map(c => { const n = +c.args[3], P = [...c.args[2].matchAll(/vec2f\(\s*(-?[\d.e-]+)\s*,\s*(-?[\d.e-]+)\s*\)/g)].map(m => [+m[1], +m[2]]);
      const o = c.args.length > 8; // (op since the 9-argument form; the 8-argument one had none: full)
      return { pts: P.slice(0, Math.max(2, Math.min(STKMAX, n))), w: +c.args[4], taper: +c.args[5], soft: +c.args[6], op: o ? +c.args[7] : 1, col: v3of(c.args[o ? 8 : 7]) || STKCOL }; });
    ORIG[k].geo.strokes = clone(g.strokes);
  }
  const stkCall = (S, a0, j) => `rfStroke(${a0}, q, array(${Array.from({ length: STKMAX }, (_, i) => { const p = S.pts[i] || [0, 0]; return `vec2f(${fl(p[0])}, ${fl(p[1])})`; }).join(', ')}), ${S.pts.length}, ${fl(S.w)}, ${fl(S.taper)}, ${fl(S.soft)}, ${fl(S.op ?? 1)}, ${lit(S.col)})`;
  // (the line the strokes go next to, and how: false where this fish's body code has neither)
  function stkAnchor(t) {
    let i = t.search(/\balb = rfLips\(alb,/); if (i >= 0) { const ls = t.lastIndexOf('\n', i) + 1; return { at: ls, ind: t.slice(ls, i), a0: 'alb', lhs: 'alb' }; }
    i = t.search(/\bm\.alb = rfLips\(/); if (i >= 0) { const ls = t.lastIndexOf('\n', i) + 1, le = t.indexOf('\n', i) + 1; return { at: le, ind: t.slice(ls, i), a0: 'm.alb', lhs: 'm.alb' }; }
    return false;
  }
  function stkWrite() {
    const g = SP[sel].geo; if (BC || !g.strokes) return;
    let t = baked(); const C = calls(t, 'rfStroke');
    C.forEach((c, j) => { if (g.strokes[j]) g.strokes[j].col = v3of(c.args[c.args.length - 1]) || g.strokes[j].col; }); // (the colours as set in the Colours tab)
    for (let j = C.length - 1; j >= 0; j--) { const ls = t.lastIndexOf('\n', C[j].s) + 1, le0 = t.indexOf('\n', C[j].e), le = le0 < 0 ? t.length : le0 + 1; t = t.slice(0, ls) + t.slice(le); }
    const A = stkAnchor(t);
    if (A && g.strokes.length) t = t.slice(0, A.at) + g.strokes.map((S, j) => `${A.ind}${A.lhs} = ${stkCall(S, A.a0, j)};   // stroke ${j + 1}\n`).join('') + t.slice(A.at);
    if (t === SP[sel].wgsl) return;
    SP[sel].wgsl = t; cols = scan(t); buildCols(); codeStale = true;
  }
  let curStk = -1;
  function stkHandles(H) {
    const L = SP[sel].geo.strokes; if (BC || !L) return H;
    L.forEach((S) => { S.pts.max = STKMAX; S.pts.forEach(pt => H.push({ id: pt, grp: 'stroke', list: S.pts, get: () => pt, set: (x, y) => { pt[0] = x; pt[1] = y; } })); });
    return H;
  }
  const crPts = (P, steps = 10) => { // (the curve through the points, as the shader draws it)
    const N = P.length, out = [P[0]];
    for (let i = 0; i < N - 1; i++) { const p0 = P[Math.max(i - 1, 0)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(i + 2, N - 1)];
      for (let k = 1; k <= steps; k++) { const t = k / steps, t2 = t * t, t3 = t2 * t; out.push([0, 1].map(d => .5 * (2 * p1[d] + (p2[d] - p0[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (3 * (p1[d] - p2[d]) + p3[d] - p0[d]) * t3))); } }
    return out;
  };
  function stkDraw(c, P) {
    const L = SP[sel].geo.strokes; if (BC || !L) return;
    const j0 = L.findIndex(S => S.pts.some(p => selS.has(p))); if (j0 >= 0 && j0 !== curStk) { curStk = j0; stkUI(); }
    L.forEach((S, j) => {
      const C = crPts(S.pts), on = j === curStk;
      c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
      // (its softness shown as the shader does it: layers from the full width in, each adding colour as the bell curve
      // grows towards the centre)
      const rgb = S.col.map(v => Math.round(Math.min(1, v) * 255)).join(','), A = (on ? .8 : .45) * (S.op ?? 1), sf = Math.min(1, Math.max(0, S.soft)), prof = (t) => (Math.exp(-3.5 * t * t) - .0302) / .9698;
      c.beginPath(); C.forEach((q, k) => (k ? c.lineTo(...toS(P, ...q)) : c.moveTo(...toS(P, ...q))));
      let prev = 0; for (let k = 0; k <= 6; k++) { const t = 1 - k / 6, a = prof(t) * A, step = (a - prev) / Math.max(1e-3, 1 - prev); prev = a; if (step <= 0) continue;
        c.strokeStyle = `rgba(${rgb},${step})`; c.lineWidth = Math.max(1, S.w * P.s * (1 - sf * (1 - t))); c.stroke(); }
      c.restore();
      poly(c, P, C, on ? COL.stroke : 'rgba(255,159,226,.5)');
    });
  }
  function stkUI() {
    const box = $('fe-stkbox'); if (!box) return; box.hidden = !!BC; if (BC) return;
    const L = SP[sel].geo.strokes || [], A = stkAnchor(SP[sel].wgsl), sl = $('fe-stk');
    if (curStk >= L.length) curStk = L.length - 1;
    sl.textContent = ''; L.forEach((S, j) => { const o = document.createElement('option'); o.value = j; o.textContent = `Stroke ${j + 1} (${S.pts.length} points)`; sl.append(o); });
    sl.value = curStk; sl.disabled = !L.length; $('fe-stkdel').disabled = curStk < 0;
    $('fe-stkadd').disabled = !A; $('fe-stknote').textContent = A ? '' : SP[sel].wgsl.includes('rf_chromis(') ? 'This fish takes its body from the blue-green chromis: add strokes there.' : 'No place for strokes in this fish\'s body code (it has no rfLips line).';
    const S = L[curStk];
    for (const [k, id] of [['w', 'fe-stkw'], ['taper', 'fe-stkt'], ['soft', 'fe-stks'], ['op', 'fe-stko']]) { const i = $(id); i.disabled = !S; if (S) { const v = S[k] ?? 1; i.value = v; i.nextElementSibling.textContent = (+v).toFixed(3); } }
  }
  function stkAdd() {
    const g = SP[sel].geo, f = FS(), E = g.eye || { x: .3, r: .03 }; snap();
    const xs = [-.12, -.02, .08, .18].map(x => Math.min(x, E.x - 2 * E.r));
    const S = { pts: xs.map(x => [+x.toFixed(4), +((f.top(x) + f.bot(x)) / 2).toFixed(4)]), w: .012, taper: .6, soft: .3, op: 1, col: STKCOL.slice() };
    (g.strokes || (g.strokes = [])).push(S); curStk = g.strokes.length - 1; selS = new Set(S.pts); selV = SV; afterShape(true); stkUI();
  }
  function stkDel() {
    const L = SP[sel].geo.strokes; if (!L || curStk < 0) return; snap();
    L.splice(curStk, 1); curStk = Math.min(curStk, L.length - 1); selS.clear(); afterShape(true); stkUI();
  }
  const lipLine = (M, t) => [M.corner[0] + (M.tip[0] - M.corner[0]) * t, M.corner[1] + (M.tip[1] - M.corner[1]) * t + M.bend * t * (1 - t)];
  function lipHandles(H) {
    const M = SP[sel].geo.mouth; if (!M || !M.tip) return H;
    H.push({ id: 'mouth.tip', grp: 'mouth', get: () => M.tip, set: (x, y) => { M.tip[0] = x; M.tip[1] = y; } },
      { id: 'mouth.corner', grp: 'mouth', get: () => M.corner, set: (x, y) => { M.corner[0] = x; M.corner[1] = y; } },
      { id: 'mouth.bend', grp: 'mouth', rad: 1, get: () => lipLine(M, 0.5), set: (x, y) => { M.bend = +((y - (M.corner[1] + M.tip[1]) / 2) / 0.25).toFixed(4); } },
      { id: 'mouth.th', grp: 'teeth', rad: 1, get: () => { const q = lipLine(M, 0.5); return [q[0], q[1] + M.th * 0.8]; }, set: (x, y) => { M.th = +max(0.002, (y - lipLine(M, 0.5)[1]) / 0.8).toFixed(4); } });
    return H;
  }
  function lipFront(H) {
    const M = SP[sel].geo.mouth; if (!M || !M.tip) return H;
    const q = lipLine(M, 0.5), w = M.th * 0.8, z0 = () => FS().skinZ(q[0], q[1] + w * 0.5);
    H.push({ id: 'mouth.lip', grp: 'mouth', rad: 1, line: [z0(), q[1] + w * 0.5], get: () => [z0() + w * 0.5 * M.lip * 0.65 + 0.002, q[1] + w * 0.5], set: (z) => { M.lip = +max(0, (z - z0() - 0.002) / (w * 0.5 * 0.65)).toFixed(3); } });
    return H;
  }
  function lipDraw(c, P, front) {
    const M = SP[sel].geo.mouth; if (!M || !M.tip) return;
    if (front) { const q = lipLine(M, 0.5), w = M.th * 0.8, z = FS().skinZ(q[0], q[1] + w * 0.5), r = w * 0.5 * M.lip * 0.65; if (r > 0) for (const sg of [1, -1]) { ring(c, P, sg * z, q[1] + w * 0.5, r, COL.mouth); ring(c, P, sg * z, q[1] - w * 0.5, r * 0.9, COL.mouth); } return; }
    const L = [], U = [], D = []; for (let k = 0; k <= 24; k++) { const t = k / 24, q = lipLine(M, t), w = M.th * (0.6 + 0.4 * t); L.push(q); U.push([q[0], q[1] + w]); D.push([q[0], q[1] - w]); }
    poly(c, P, L, COL.mouth); poly(c, P, U, COL.mouth, false, [2, 3]); poly(c, P, D, COL.mouth, false, [2, 3]);
  }
  const topHandles = () => { if (BC) return BC.top(); const W2 = SP[sel].geo.wid || []; return eyeTop(W2.map(pt => ({ id: pt, grp: 'wid', list: W2, get: () => pt, set: (x, y) => { pt[0] = x; pt[1] = Math.max(.0005, Math.abs(y)); } }))); };
  // front view: the current station's half section (real size: z x width, y over the height), plus the fins' spread
  const secBox = x => { const f = FS(), yt = f.top(x), yb = f.bot(x); return { w: Math.max(f.wid(x), 1e-4), yc: (yt + yb) / 2, hy: Math.max((yt - yb) / 2, 1e-4) }; };
  function frontHandles() {
    if (BC) return BC.front();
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
    return lipFront(H);
  }
  SV.hl = handles; TV.hl = topHandles; FV.hl = frontHandles;
  // fit a view to what it shows (first draw, species change, window resize)
  const fit = P => {
    // (a hidden pane (another tab shown) has no size: nothing to fit yet; fitted when it is shown)
    if (P.c.clientWidth < 40 || P.c.clientHeight < 40) { if (!(P.s > 0)) { P.s = 1; P.cx = P.cy = 0; P.unfit = 1; } return; }
    if (P.unfit) { P.unfit = 0; P.s = 0; }
    const w = P.c.clientWidth, h = P.c.clientHeight, d = Math.min(1.5, devicePixelRatio || 1); P.c.width = w * d; P.c.height = h * d; P.d = d;
    // a resized pane keeps what was in its middle in its middle
    if (P.s && P.w0 && (w !== P.w0 || h !== P.h0)) { P.cx += (w - P.w0) / 2; P.cy += (h - P.h0) / 2; }
    P.w0 = w; P.h0 = h;
    if (P.s) return;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    const add = (x, y) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
    if (P === FV && BC) { const q = BC.sec(); add(-q.w * 1.6, q.yc - q.h * 1.4); add(q.w * 1.6, q.yc + q.h * 1.4); for (const h of P.hl()) { const [x, y] = h.get(); add(x, y); add(-x, y); } }
    else if (P === FV) { const f = FS(); for (let k = 0; k <= 40; k++) { const x = f.X0 + (f.X1 - f.X0) * k / 40; add(-f.wid(x) * 1.3, f.bot(x)); add(f.wid(x) * 1.3, f.top(x)); } }
    else for (const q of P.hl()) { const [x, y] = q.get(); add(x, y); if (P === TV) add(x, -y); }
    if (x0 > x1) { x0 = -.5; x1 = .5; y0 = -.2; y1 = .2; }
    const hb = P === FV && mode === 'reef' ? 62 : 0; P.s = Math.min((w - 30) / (x1 - x0 || .1), (h - 40 - hb) / (y1 - y0 || .1)); P.cx = w / 2 - (x0 + x1) / 2 * P.s; P.cy = (h + 16 - hb) / 2 + (y0 + y1) / 2 * P.s;
  };
  const toS = (P, x, y) => [P.cx + x * P.s, P.cy - y * P.s], toM = (P, sx, sy) => [(sx - P.cx) / P.s, (P.cy - sy) / P.s];
  const begin = P => { fit(P); const c = P.c.getContext('2d'); c.setTransform(P.d, 0, 0, P.d, 0, 0); c.fillStyle = '#0b1a24'; c.fillRect(0, 0, P.c.width, P.c.height); bgDraw(c, P); grid(c, P); return c; };
  // ---- the reference picture behind a view: B { img, x, y (its centre, in the fish's units), w (its width), rot, op,
  // flip, on }, one per view; kept in localStorage (scaled down to 1600 px) with its placing, for next time
  const BG = {}, bgKey = (n) => 'atollStudioBg.' + n;
  function bgDraw(c, P) {
    const B = BG[P.name]; if (!B || !B.img || !B.on || !(P.s > 0)) return;
    const [sx, sy] = toS(P, B.x, B.y), w = B.w * P.s, h = w * B.img.height / B.img.width;
    c.save(); c.globalAlpha = B.op; c.translate(sx, sy); c.rotate(-B.rot); c.scale(B.flip ? -1 : 1, 1); c.drawImage(B.img, -w / 2, -h / 2, w, h); c.restore();
  }
  const bgSave = (n) => { const B = BG[n]; try { if (!B) { localStorage.removeItem(bgKey(n)); return; } localStorage.setItem(bgKey(n), JSON.stringify({ src: B.src, x: B.x, y: B.y, w: B.w, rot: B.rot, op: B.op, flip: B.flip, on: B.on })); } catch { /* (too big for the storage: kept this session only) */ } };
  function bgSet(n, src, keep) {
    const img = new Image();
    img.onload = () => {
      // (scaled down to 1600 px, as a JPEG, so it fits in the storage)
      let data = src;
      if (!keep && (img.width > 1600 || img.height > 1600 || src.length > 1.5e6)) { const k = 1600 / Math.max(img.width, img.height), cv = document.createElement('canvas'); cv.width = Math.round(img.width * Math.min(1, k)); cv.height = Math.round(img.height * Math.min(1, k)); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); data = cv.toDataURL('image/jpeg', .85); }
      // (fish photos are taken head-left, the editor's views head-right: side and top pictures start flipped)
      const B = BG[n] = { ...(keep || { x: 0, y: 0, w: n === 'front' ? .4 : 1.2, rot: 0, op: .5, flip: n !== 'front', on: true }), img, src: data };
      if (!keep) bgFitTo(n, B);
      if (data !== src) { const im2 = new Image(); im2.onload = () => { B.img = im2; redraw(); }; im2.src = data; }
      bgSave(n); bgUI(); redraw();
    };
    img.src = src;
  }
  // (fit: the picture's width to the fish's length (side, top) or depth (front), centred; then line it up by hand)
  function bgFitTo(n, B) {
    const P = VIEWS.find((v) => v.name === n), H = P.hl(); if (!H.length) return;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const h of H) { const [x, y] = h.get(); x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y); }
    if (n === 'top') { y1 = max(y1, -y0); y0 = -y1; }
    const ar = B.img.width / B.img.height, w = max(x1 - x0, (y1 - y0) * ar);
    B.x = (x0 + x1) / 2; B.y = (y0 + y1) / 2; B.w = +(w * 1.08).toFixed(4); B.rot = 0;
  }
  const bgCur = () => $('fe-bgv').value;
  function bgUI() {
    const B = BG[bgCur()]; $('fe-bgop').value = B ? B.op : .5; $('fe-bgflip').checked = !!(B && B.flip); $('fe-bgon').checked = !B || B.on;
    const box = $('fe-bgnums'); box.innerHTML = ''; if (!B) return;
    for (const [k, lab, st] of [['x', 'x', .005], ['y', 'y', .005], ['w', 'width', .01], ['rot', 'turn (°)', 1]]) {
      const l = document.createElement('label'), i = document.createElement('input'); l.style.cssText = 'display:flex;gap:3px;align-items:center'; l.append(lab, i);
      i.type = 'number'; i.step = st; i.style.width = '72px'; i.value = k === 'rot' ? +(B.rot * 180 / PI).toFixed(1) : +B[k].toFixed(4);
      i.onchange = () => { const v = +i.value; if (!isFinite(v)) return; if (k === 'rot') B.rot = v * PI / 180; else B[k] = k === 'w' ? max(.01, v) : v; bgSave(bgCur()); redraw(); };
      box.append(l);
    }
  }
  const bgFile = (f, n) => { if (!f || !/^image\//.test(f.type)) return; const r = new FileReader(); r.onload = () => { $('fe-bgv').value = n; bgSet(n, r.result); }; r.readAsDataURL(f); };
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
    if (BC) { (BC.drawSide || genSide)(SV, begin(SV)); return; }
    const P = SV, c = begin(P), g = SP[sel].geo, f = FS();
    c.beginPath(); for (let k = 0; k <= 200; k++) { const x = f.X0 + (f.X1 - f.X0) * k / 200, s = toS(P, x, f.top(x)); k ? c.lineTo(...s) : c.moveTo(...s); }
    for (let k = 200; k >= 0; k--) { const x = f.X0 + (f.X1 - f.X0) * k / 200, s = toS(P, x, f.bot(x)); c.lineTo(...s); }
    c.closePath(); c.fillStyle = 'rgba(127,211,255,.12)'; c.fill(); c.strokeStyle = '#7fd3ff'; c.lineWidth = 1.2; c.stroke();
    for (const k of ['dorsal', 'dorsal2', 'anal']) if (g[k]) poly(c, P, g[k].edge, COL[k]);
    if (g.tail) { const t = g.tail; poly(c, P, [[t.root[0], t.root[1]], ...t.edge, [t.root[0], t.root[2]]], COL.tail, true); }
    if (g.pec) poly(c, P, [g.pec.A, ...g.pec.edge, g.pec.B], COL.pec, true);
    if (g.pel) poly(c, P, [g.pel.A, ...g.pel.edge, g.pel.B], COL.pel, true);
    if (g.eye) { const [sx, sy] = toS(P, g.eye.x, g.eye.y); c.beginPath(); c.arc(sx, sy, g.eye.r * P.s, 0, TAUf); c.strokeStyle = '#fff'; c.stroke(); if (g.eye.pupil != null) ring(c, P, g.eye.x, g.eye.y, g.eye.r * g.eye.pupil, COL.eye); }
    lipDraw(c, P); gillDraw(c, P); stkDraw(c, P);
    for (const st of stations()) poly(c, P, [[st.x, f.top(st.x) + .01], [st.x, f.bot(st.x) - .02]], st === curSt ? 'rgba(255,230,107,.9)' : 'rgba(255,230,107,.35)', false, [4, 3]);
    dots(c, P);
    label(c, 'Side · click/drag points · Shift+click add to selection · drag empty space: box select (Alt: remove) · S scale · R rotate · O soft · double-click line: add point · right-click: remove · wheel zoom · right-drag pan');
  }
  function drawTop() {
    if (BC) { (BC.drawTop || genTop)(TV, begin(TV)); return; }
    const P = TV, c = begin(P), f = FS();
    c.beginPath(); for (let k = 0; k <= 200; k++) { const x = f.X0 + (f.X1 - f.X0) * k / 200, s = toS(P, x, f.wid(x)); k ? c.lineTo(...s) : c.moveTo(...s); }
    for (let k = 200; k >= 0; k--) { const x = f.X0 + (f.X1 - f.X0) * k / 200, s = toS(P, x, -f.wid(x)); c.lineTo(...s); }
    c.closePath(); c.fillStyle = 'rgba(127,211,255,.12)'; c.fill(); c.strokeStyle = '#7fd3ff'; c.stroke();
    for (const st of stations()) poly(c, P, [[st.x, f.wid(st.x) + .01], [st.x, -f.wid(st.x) - .01]], st === curSt ? 'rgba(255,230,107,.9)' : 'rgba(255,230,107,.35)', false, [4, 3]);
    eyeDrawTop(c, P);
    dots(c, P);
    label(c, 'Top · half thickness (wid); the width is also limited by the height (wmax) · the eye\'s handle: how far it bulges out of the head');
  }
  function drawFront() {
    if (BC) { (BC.drawFront || genFront)(FV, begin(FV)); return; }
    const P = FV, c = begin(P), f = FS(), g = SP[sel].geo;
    if (!stations().length) { lipDraw(c, P, true); label(c, 'Front · the section is one shape for the whole fish (lens) · the red handle: the lips in the mesh (out: thicker, in: painted only)'); c.fillStyle = 'rgba(255,255,255,.6)'; c.fillText('Press "Start sections" to shape it along the body.', 8, 32); drawLensSection(c, P, f); return; }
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
    lipDraw(c, P, true);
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
    const Mo = SHK.mouth;
    H.push({ id: 'mouth.x', grp: 'mouth', get: () => [Mo.x, shBotY(SHP(Mo.x))], set: (x) => { Mo.x = +x.toFixed(4); } },
      { id: 'mouth.hinge', grp: 'mouth', rad: 1, get: () => [Mo.hinge, shBotY(SHP(Mo.hinge)) - 0.006], set: (x) => { Mo.hinge = +min(x, Mo.x - 0.01).toFixed(4); } });
    return H;
  }
  const shTop = () => {
    const H = SHK.body.map((r, i) => ({ id: r, grp: 'wid', list: SHK.body, get: () => [SHX(r[0]), r[2] ?? 0.03], set: (x, y) => { fixRow(r, i, SHK.body); r[0] = SHP(x); r[2] = max(0.0005, abs(y)); } }));
    // (the pectorals and pelvics from above: their root (where along, how far out) and their tip (back, spread))
    for (const [F, nm] of [[SHK.pec, 'pec'], [SHK.pel, 'pel']]) H.push(
      { id: nm + '.root', grp: nm, get: () => [SHX(F.lead0), F.z0], set: (x, y) => { F.lead0 = SHP(x); F.z0 = max(0, abs(y)); } },
      { id: nm + '.tip', grp: nm, get: () => [SHX(F.lead0 + F.lead), F.z0 + F.out], set: (x, y) => { F.lead = SHP(x) - F.lead0; F.out = abs(y) - F.z0; } });
    // (the mouth's U underneath: its front, and its corner (how wide, how far it sweeps back))
    const Mo = SHK.mouth;
    H.push({ id: 'mouth.x', grp: 'mouth', get: () => [Mo.x, 0], set: (x) => { Mo.x = +x.toFixed(4); } },
      { id: 'mouth.c', grp: 'mouth', get: () => [Mo.x - Mo.k * Mo.w * Mo.w, Mo.w], set: (x, y) => { Mo.w = +max(0.005, abs(y)).toFixed(4); Mo.k = +max(0, (Mo.x - x) / (Mo.w * Mo.w)).toFixed(2); } });
    return H;
  };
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
    { const M = SHK.mouth; poly(c, P, [[M.x, shBotY(SHP(M.x))], [M.hinge, shBotY(SHP(M.hinge)) - 0.006]], COL.mouth, false, [4, 3]); }
    label(c, 'Side · the blacktip (and the grey reef shark): body outline, fins by their roots and tips, the tail edges, the mouth (front, hinge) · the same keys as for the reef fish');
  }
  const shMouthTop = (c, P) => { const M = SHK.mouth, U = []; for (let k = -20; k <= 20; k++) { const z = M.w * k / 20; U.push([M.x - M.k * z * z, z]); } poly(c, P, U, COL.mouth, false, [4, 3]); poly(c, P, [[M.hinge, -M.w], [M.hinge, M.w]], COL.mouth, false, [1, 4]); };
  function shDrawTop(P, c) {
    const N = 160, B = shRows(), x0 = B[0][0], x1 = B[B.length - 1][0];
    c.beginPath(); for (let k = 0; k <= N; k++) { const x = x0 + (x1 - x0) * k / N, q = profAt(B, x); const s = toS(P, x, q[2]); k ? c.lineTo(...s) : c.moveTo(...s); }
    for (let k = N; k >= 0; k--) { const x = x0 + (x1 - x0) * k / N, q = profAt(B, x); c.lineTo(...toS(P, x, -q[2])); }
    c.closePath(); c.fillStyle = 'rgba(127,211,255,.12)'; c.fill(); c.strokeStyle = '#7fd3ff'; c.stroke();
    for (const [F, nm] of [[SHK.pec, 'pec'], [SHK.pel, 'pel']]) for (const sg of [1, -1]) poly(c, P, [[SHX(F.lead0), sg * F.z0], [SHX(F.lead0 + F.lead), sg * (F.z0 + F.out)], [SHX(F.trail0), sg * F.z0]], COL[nm]);
    shMouthTop(c, P); dots(c, P); label(c, 'Top · half width of the body, the pectorals and pelvics (root, tip), the mouth\'s U underneath');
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
  // ---------------- the other big creatures: outline views made from their spec ----------------
  // body rows [x, half height, half width, centre y] (x along the creature, head +x), their top and bottom edges in the
  // side view and their half width in the top view; each creature adds its fins, eye, etc. as handles (side, front) and
  // draws their outlines (extra, extraFront)
  const rowsOf = (B) => B.slice().sort((a, b) => a[0] - b[0]).map((r) => [r[0], r[1], r[2] ?? 0.03, r[3] || 0]);
  const rowAt = (B, x) => { const q = profAt(rowsOf(B), x); return { yc: q[3] || 0, h: q[1], w: q[2] }; };
  const topAt = (B, x) => { const q = rowAt(B, x); return q.yc + q.h; }, botAt = (B, x) => { const q = rowAt(B, x); return q.yc - q.h; };
  function hRows(B, H) {
    B.forEach((r, i) => {
      H.push({ id: r, grp: 'top', list: B, get: () => [r[0], (r[3] || 0) + (r[1] || 0)], set: (x, y) => { fixRow(r, i, B); const bt = (r[3] || 0) - (r[1] || 0); r[0] = x; r[1] = max(0.0005, (y - bt) / 2); r[3] = (y + bt) / 2; } });
      H.push({ id: bid(r), grp: 'bot', list: B, get: () => [r[0], (r[3] || 0) - (r[1] || 0)], set: (x, y) => { fixRow(r, i, B); const tp = (r[3] || 0) + (r[1] || 0); r[0] = x; r[1] = max(0.0005, (tp - y) / 2); r[3] = (tp + y) / 2; } });
    });
    return H;
  }
  const hRowsTop = (B) => B.map((r, i) => ({ id: r, grp: 'wid', list: B, get: () => [r[0], r[2] ?? 0.03], set: (x, y) => { fixRow(r, i, B); r[0] = x; r[2] = max(0.0005, abs(y)); } }));
  // the eye: its centre and a handle on its rim for its size
  const hEye = (E, H) => { H.push({ id: 'eye', grp: 'eye', get: () => [E.x, E.y], set: (x, y) => { E.x = x; E.y = y; } }, { id: 'eye.r', grp: 'eye', rad: 1, get: () => [E.x + E.r, E.y], set: (x) => { E.r = max(0.002, x - E.x); } }); return H; };
  const ring = (c, P, x, y, r, col = '#fff') => { const [sx, sy] = toS(P, x, y); c.beginPath(); c.arc(sx, sy, max(1, r * P.s), 0, TAUf); c.strokeStyle = col; c.lineWidth = 1; c.stroke(); };
  function outline(c, P, B, wid) {
    const R = rowsOf(B), N = 200, x0 = R[0][0], x1 = R[R.length - 1][0], at = (x) => profAt(R, x);
    c.beginPath(); for (let k = 0; k <= N; k++) { const x = x0 + (x1 - x0) * k / N, q = at(x), s = toS(P, x, wid ? q[2] : q[3] + q[1]); k ? c.lineTo(...s) : c.moveTo(...s); }
    for (let k = N; k >= 0; k--) { const x = x0 + (x1 - x0) * k / N, q = at(x); c.lineTo(...toS(P, x, wid ? -q[2] : q[3] - q[1])); }
    c.closePath(); c.fillStyle = 'rgba(127,211,255,.12)'; c.fill(); c.strokeStyle = '#7fd3ff'; c.lineWidth = 1.2; c.stroke();
  }
  function genSide(P, c) { outline(c, P, BC.rows()); if (BC.extra) BC.extra(c, P); const E = BC.spec.eye; if (E) ring(c, P, E.x, E.y, E.r); dots(c, P); label(c, `Side · ${BC.short}: ${BC.sideNote}`); }
  function genTop(P, c) { outline(c, P, BC.rows(), true); if (BC.extraTop) BC.extraTop(c, P); dots(c, P); label(c, `Top · half width of the body${BC.topNote ? ', ' + BC.topNote : ''}`); }
  function genFront(P, c) {
    const q = BC.sec(), pts = []; for (let k = 0; k <= 48; k++) { const a = k / 48 * TAUf; pts.push([q.w * cos(a), q.yc + q.h * sin(a)]); }
    poly(c, P, pts, '#7fd3ff', true); if (BC.extraFront) BC.extraFront(c, P); dots(c, P); label(c, `Front · ${BC.frontNote}`);
  }
  // the colour list's groups: by the part a colour is in (the last "part == n" before it)
  const byPart = (names, other) => (line, before) => {
    if (/\beye\b|\be\b.*iris|pupil|iris/.test(line)) return 'eye';
    const pm = [...before.matchAll(/part\s*==\s*(\d)/g)].pop();
    if (!pm) return other;
    return /\}\s*else\s*\{/.test(before.slice(pm.index).replace(/\}\s*else\s*if/g, '')) ? other : names[+pm[1]] || other;
  };
  const cutOf = (t, a, b) => { const i = t.indexOf(a), j = t.indexOf(b, i); return i >= 0 && j > i ? t.slice(i, j) : ''; };
  const big = (o) => { const W0 = cutOf(o.own ? o.own.code() : W_ANIM, ...o.cut); return { look: { gloss: 1, sheen: 1, metal: 1, bright: 1, sat: 1 }, orig: clone(o.spec), W0, W: W0, ...o }; };
  // (the humpback: its back line with the hump, its flipper's tip from root, direction and length)
  const srt = (L) => L.slice().sort((a, b) => a[0] - b[0]);
  const whT = (x) => pl(srt(HBK.top), x) + HBK.hump.h * Math.exp(-(((x - HBK.hump.x) / HBK.hump.w) ** 2));
  const flipTip = () => { const F = HBK.flipper, d = F.dir, l = Math.hypot(...d) || 1; return [F.x + d[0] / l * F.len, F.y + d[1] / l * F.len, F.zr + d[2] / l * F.len]; };
  const setFlip = (t) => { const F = HBK.flipper, v = [t[0] - F.x, t[1] - F.y, t[2] - F.zr], l = Math.hypot(...v) || 1; F.len = +l.toFixed(4); F.dir = v.map((q) => +(q / l).toFixed(4)); };
  // (the dolphin: its flipper's root on the flank (about: the body's half width there) and its tip; the shader's body
  // tables (DLP_T, DLP_C, DLP_H) from H and C when they changed)
  const DLK0 = typeof DLK === 'object' ? clone(DLK) : null;
  const dlpRoot = () => { const D = DLK, F = D.flipper, c = pl(srt(D.C), F.t), h = pl(srt(D.H), F.t), w = pl(srt(D.W), F.t); return [F.t - 0.5, c + F.s * h, w * Math.sqrt(max(0, 1 - F.s * F.s))]; };
  const dlpTip = () => { const F = DLK.flipper, r = dlpRoot(), d = F.dir, l = Math.hypot(...d) || 1; return [r[0] + d[0] / l * F.len, r[1] + d[1] / l * F.len, r[2] + d[2] / l * F.len]; };
  const dlpSetTip = (t) => { const F = DLK.flipper, r = dlpRoot(), v = [t[0] - r[0], t[1] - r[1], t[2] - r[2]], l = Math.hypot(...v) || 1; F.len = +l.toFixed(4); F.dir = v.map((q) => +(q / l).toFixed(4)); };
  const DLP_TAB0 = (() => { if (typeof DLP_WGSL !== 'string') return ''; const t = DLP_WGSL, i = t.indexOf('const DLP_T'), j = t.indexOf('\n', t.indexOf('const DLP_H')); return i < 0 || j < 0 ? '' : t.slice(i, j); })();
  const dlpTabs = (D) => {
    if (JSON.stringify([D.H, D.C]) === JSON.stringify([DLK0.H, DLK0.C])) return DLP_TAB0;
    const T = [0.05, 0.11, 0.16, 0.21, 0.26, 0.36, 0.46, 0.565, 0.665, 0.77, 0.82, 0.87, 0.905, 0.94, 0.96, 1], f = (v) => { const s = String(+v.toFixed(4)); return s.includes('.') ? s : s + '.'; };
    return `const DLP_T = array<f32, 16>(${T.map(f).join(', ')});\nconst DLP_C = array<f32, 16>(${T.map((t) => f(pl(srt(D.C), t))).join(', ')});\nconst DLP_H = array<f32, 16>(${T.map((t) => f(pl(srt(D.H), t) * (t > 0.985 ? 0.8 : 1))).join(', ')});`;
  };
  // (the manta: its wing at a point of the span (Catmull-Rom, as meshManta), a new row or point filled in from its
  // neighbours, the thickness handles' own ids, the section's height for a half thickness (MNK_K: the most of
  // sin a (0.62 + 0.38 cos a)))
  const mnAt = (u) => profAt(MNK.wing.slice().sort((a, b) => a[0] - b[0]), u);
  const mnFill = (r, L, u) => { if (r.length >= (L === MNK.wing ? 4 : 3)) return; if (L === MNK.wing) { const q = profAt(L.filter((x) => x !== r && x.length >= 4).sort((a, b) => a[0] - b[0]), u ?? 0.5); r.splice(0, r.length, ...q.map((v) => +v.toFixed(4))); } else { r[2] ??= r[0]; r[0] = 0.1; r[1] ??= 0; } };
  const thIds = new WeakMap(), thId = (r) => { let o = thIds.get(r); if (!o) thIds.set(r, (o = {})); return o; };
  const MNK_K = (() => { let m = 0; for (let k = 0; k <= 400; k++) { const a = k / 400 * PI; m = max(m, sin(a) * (0.62 + 0.38 * cos(a))); } return m; })();
  const mnMouthSide = (H) => { const M = MNK.mouth; H.push({ id: 'mouth', grp: 'mouth', get: () => [M.z, M.y], set: (x, y) => { M.z = +x.toFixed(4); M.y = +y.toFixed(4); } }, { id: 'mouth.d', grp: 'mouth', rad: 1, get: () => [M.z - M.d - 0.015, M.y], set: (x) => { M.d = +max(0, M.z - 0.015 - x).toFixed(4); } }); };
  const mnMouthTop = (H) => { const M = MNK.mouth; H.push({ id: 'mouth.w', grp: 'mouth', get: () => [M.z, M.w], set: (x, y) => { M.z = +x.toFixed(4); M.w = +max(0.01, abs(y)).toFixed(4); } }); };
  const mnMouthFront = (H) => { const M = MNK.mouth; H.push({ id: 'mouth.w', grp: 'mouth', get: () => [M.w, M.y], set: (x, y) => { M.w = +max(0.01, abs(x)).toFixed(4); M.y = +y.toFixed(4); } }, { id: 'mouth.lip', grp: 'teeth', rad: 1, get: () => [M.w * 0.5, M.y + 0.012 + 0.02 * M.lip], set: (x, y) => { M.lip = +clamp((y - M.y - 0.012) / 0.02, 0, 2).toFixed(2); } }); };
  const mnMouthDraw = (c, P, v) => { const M = MNK.mouth; if (v === 'side') poly(c, P, [[M.z + 0.01, M.y], [M.z - M.d - 0.015, M.y]], COL.mouth); else if (v === 'top') poly(c, P, [[M.z - M.d, -M.w], [M.z - M.d, M.w]], COL.mouth); else { poly(c, P, [[-M.w, M.y], [M.w, M.y]], COL.mouth); poly(c, P, [[-M.w, M.y + 0.012], [M.w, M.y + 0.012]], COL.mouth, false, [2, 3]); } };
  const MYK0 = clone(MYK); // (the moray's numbers as the game has them: its shader's constants are rewritten from them)
  const BIGS = [
    big({
      id: 'blacktip', name: 'Blacktip reef shark (and grey reef shark)', short: 'Blacktip', stK: 2, len: 3.8, kind: 'kind == 2',
      say: 'Blacktip reef shark, 3.8 m (the grey reef shark shares its shape and colours).',
      spec: SHK, specName: 'SHK', specFile: 'source/src/world.js', specNote: 'body, tailUp and tailLo: the S, UP and LO tables of meshShark; eye: SHK_EYE in source/src/shaders.js',
      specKey: (k) => (k === 'eye' ? 'SHK_EYE /* ' + js(SHK.eye) + ' */' : k === 'mouth' ? 'SHK_MOUTH /* ' + js(SHK.mouth) + ' */' : null),
      consts: (S) => shmConst(S.mouth),
      about: ['The blacktip reef shark of Atoll: Outer reef; the grey reef shark uses the same mesh (meshShark) and the same colour branch, with its own tints where gry says so.'],
      build: () => meshShark(SHK), mesh: SHARK,
      cut: ['  } else if (kind == 2) {\n', '  } else {\n    // dragonfish'], cutFile: 'source/src/shaders.js', cutNote: 'fsBig: the branch from "} else if (kind == 2) {" up to "} else {" before "// dragonfish"',
      eye: { name: 'SHE', val: (S) => [S.eye.x, S.eye.y, S.eye.r / 0.0115] },
      rows: shRows, side: shHandles, top: shTop, front: shFront, drawSide: shDrawSide, drawTop: shDrawTop, drawFront: shDrawFront,
      sec: () => shAt((SHK.pec.lead0 + SHK.pec.trail0) / 2),
      final: () => { SHK.body.sort((a, b) => a[0] - b[0]); SHK.tailUp.sort((a, b) => a[0] - b[0]); SHK.tailLo.sort((a, b) => a[0] - b[0]); },
      numKeys: ['throat', 'mouth', 'tailThick', 'eye', 'dorsal', 'dorsal2', 'anal', 'pec', 'pel', 'lowLobe'],
      where: (line) => (/\bb4\b|part == 4/.test(line) ? 'body' : /eye|ey\b|pupil|iris/.test(line) ? 'eye' : 'body, fins and markings'),
    }),
    big({
      id: 'dragonfish', name: 'Dragonfish', short: 'Dragonfish', stK: 3, len: 0.55, kind: 'kind == 3',
      say: 'Dragonfish, 55 cm (it lives below 150 m; here at the studio\'s spot).',
      spec: DRK, specName: 'DRK', specFile: 'source/src/dragonfish.js', specNote: 'buildDragonfish and DRG_WGSL\'s constants read it',
      about: ['The dragonfish of Atoll: Outer reef (the deep, below 150 m): its mesh is buildDragonfish (dragonfish.js), its colours drgSkin in DRG_WGSL.'],
      build: () => buildDragonfish(Mesh, LV > 1, DRK), mesh: DRAGON,
      cut: ['fn drgSkin(', '// ==== END DRAGONFISH SKIN'], cutFile: 'source/src/dragonfish.js', cutNote: 'DRG_WGSL: the function drgSkin, from "fn drgSkin(" up to "// ==== END DRAGONFISH SKIN"',
      consts: drgConsts, eye: { name: 'DRG_E', val: (S) => [S.eye.x, S.eye.y, S.eye.r / 0.0072] },
      rows: () => DRK.body,
      sideNote: 'body outline, eye, mouth line, the fins by their roots and height, the tail\'s root and tips, the fangs\' tips, the barbel and its lure',
      side: () => {
        const D = DRK, H = hEye(D.eye, hRows(D.body, [])), tp = (x) => topAt(D.body, x), bt = (x) => botAt(D.body, x), mY = (x) => D.mouth.y0 + D.mouth.rise * sstep(D.mouth.x0, 0.5, x);
        for (const [F, nm, sy] of [[D.dorsal, 'dorsal', 1], [D.anal, 'anal', -1]]) {
          const ed = (x) => (sy > 0 ? tp(x) : bt(x)), mx = () => (F.x0 + F.x1) / 2;
          H.push({ id: nm + '.x0', grp: nm, get: () => [F.x0, ed(F.x0)], set: (x) => { F.x0 = x; } }, { id: nm + '.x1', grp: nm, get: () => [F.x1, ed(F.x1)], set: (x) => { F.x1 = x; } },
            { id: nm + '.h', grp: nm, rad: 1, get: () => [mx() - 0.75 * F.h, ed(mx()) + sy * F.h], set: (x, y) => { F.h = max(0.003, sy * (y - ed(mx()))); } });
        }
        const T = D.tail;
        H.push({ id: 'tail.root', grp: 'tail', get: () => [T.x, T.root], set: (x, y) => { T.x = x; T.root = max(0.001, abs(y)); } }, { id: 'tail.tip', grp: 'tail', get: () => [T.x - T.len, T.spread], set: (x, y) => { T.len = max(0.005, T.x - x); T.spread = max(0.003, abs(y)); } });
        H.push({ id: 'mouth', grp: 'mouth', get: () => [D.mouth.x0, D.mouth.y0], set: (x, y) => { D.mouth.x0 = x; D.mouth.y0 = y; } });
        D.teethUp.forEach((t) => H.push({ id: t, grp: 'teeth', list: D.teethUp, get: () => [t[0], mY(t[0]) + 0.002 - (t[1] || 0.01)], set: (x, y) => { t[0] = x; t[1] = max(0.002, mY(x) + 0.002 - y); } }));
        D.teethLo.forEach((t) => H.push({ id: t, grp: 'teeth', list: D.teethLo, get: () => [t[0], mY(t[0]) - 0.002 + (t[1] || 0.01)], set: (x, y) => { t[0] = x; t[1] = max(0.002, y - mY(x) + 0.002); } }));
        D.barbel.forEach((q) => H.push({ id: q, grp: 'barbels', list: D.barbel, get: () => [q[0], q[1]], set: (x, y) => { q[0] = x; q[1] = y; q[2] ??= 0; } }));
        const L = D.lure; H.push({ id: 'lure', grp: 'lure', get: () => [L.x, L.y], set: (x, y) => { L.x = x; L.y = y; } }, { id: 'lure.r', grp: 'lure', rad: 1, get: () => [L.x + L.r, L.y], set: (x) => { L.r = max(0.004, x - L.x); } });
        return H;
      },
      extra: (c, P) => {
        const D = DRK, tp = (x) => topAt(D.body, x), bt = (x) => botAt(D.body, x), mY = (x) => D.mouth.y0 + D.mouth.rise * sstep(D.mouth.x0, 0.5, x);
        for (const [F, nm, sy] of [[D.dorsal, 'dorsal', 1], [D.anal, 'anal', -1]]) { const ed = (x) => (sy > 0 ? tp(x) : bt(x)), mx = (F.x0 + F.x1) / 2; poly(c, P, [[F.x0, ed(F.x0)], [mx - 0.75 * F.h, ed(mx) + sy * F.h], [F.x1 - 0.75 * F.h * 0.7, ed(F.x1) + sy * F.h * 0.7], [F.x1, ed(F.x1)]], COL[nm]); }
        const T = D.tail; poly(c, P, [[T.x, T.root], [T.x - T.len, T.spread], [T.x - T.len * 0.55, 0], [T.x - T.len, -T.spread], [T.x, -T.root]], COL.tail);
        const m = []; for (let k = 0; k <= 20; k++) { const x = D.mouth.x0 - 0.01 + (0.5 - D.mouth.x0 + 0.01) * k / 20; m.push([x, mY(x)]); } poly(c, P, m, COL.mouth);
        for (const t of D.teethUp) poly(c, P, [[t[0], mY(t[0]) + 0.002], [t[0], mY(t[0]) + 0.002 - t[1]]], COL.teeth);
        for (const t of D.teethLo) poly(c, P, [[t[0], mY(t[0]) - 0.002], [t[0], mY(t[0]) - 0.002 + t[1]]], COL.teeth);
        poly(c, P, [...D.barbel.map((q) => [q[0], q[1]]), [D.lure.x, D.lure.y + 0.02]], COL.barbels); ring(c, P, D.lure.x, D.lure.y, D.lure.r, COL.lure);
      },
      top: () => { const D = DRK, H = hRowsTop(D.body); D.barbel.forEach((q) => H.push({ id: q, grp: 'barbels', list: D.barbel, get: () => [q[0], q[2] || 0], set: (x, y) => { q[0] = x; q[2] = y; } })); return H; },
      extraTop: (c, P) => poly(c, P, [...DRK.barbel.map((q) => [q[0], q[2] || 0]), [DRK.lure.x, 0]], COL.barbels), topNote: 'the barbel (its side to side)',
      front: () => DRK.barbel.map((q) => ({ id: q, grp: 'barbels', list: DRK.barbel, get: () => [q[2] || 0, q[1]], set: (z, y) => { q[2] = z; q[1] = y; } })),
      extraFront: (c, P) => { poly(c, P, [...DRK.barbel.map((q) => [q[2] || 0, q[1]]), [0, DRK.lure.y]], COL.barbels); ring(c, P, 0, DRK.lure.y, DRK.lure.r, COL.lure); },
      sec: () => rowAt(DRK.body, 0.32), frontNote: 'the body at x 0.32, the barbel and its lure head-on',
      final: () => DRK.body.sort((a, b) => a[0] - b[0]),
      numKeys: ['eye', 'mouth', 'dorsal', 'anal', 'tail', 'lure'],
      where: byPart(['teeth', 'lure', 'barbel', 'fins', 'body'], 'teeth'),
    }),
    big({
      id: 'marlin', name: 'Blue marlin', short: 'Marlin', stK: 1, len: 3.4, kind: 'kind == 1',
      say: 'Blue marlin, 3.4 m.',
      spec: MRK, specName: 'MRK', specFile: 'source/src/world.js', specNote: 'meshMarlin reads it; eye: MRK_EYE in source/src/shaders.js',
      specKey: (k) => (k === 'eye' ? 'MRK_EYE /* ' + js(MRK.eye) + ' */' : null),
      about: ['The blue marlin of Atoll: Outer reef: its mesh is meshMarlin (world.js), its colours the marlin\'s branch of fsBig (shaders.js).'],
      build: () => meshMarlin(MRK), mesh: MARLIN,
      cut: ['  } else if (kind == 1) {\n', '  } else if (kind == 2) {\n'], cutFile: 'source/src/shaders.js', cutNote: 'fsBig: the branch from "} else if (kind == 1) {" up to "} else if (kind == 2) {"',
      eye: { name: 'MRE', val: (S) => [S.eye.x, S.eye.y, S.eye.r / 0.0098] },
      rows: () => MRK.body,
      sideNote: 'body outline, eye, the jaws and bill (their top and bottom edges), the fins (points along their edge), pectoral and pelvic tips, the keels, the tail\'s edges',
      side: () => {
        const M = MRK, H = hEye(M.eye, hRows(M.body, [])), tp = (x) => topAt(M.body, x), bt = (x) => botAt(M.body, x);
        M.jawUp.forEach((q, i) => H.push({ id: q, grp: 'mouth', get: () => [q[0], q[1] + q[2]], set: (x, y) => { q[0] = x; q[2] = max(0, y - q[1]); } }));
        M.jawLo.forEach((q, i) => H.push({ id: q, grp: 'mouth', get: () => [q[0], q[1] - q[3]], set: (x, y) => { q[0] = x; q[3] = max(0, q[1] - y); } }));
        for (const [nm, sy] of [['dorsal', 1], ['dorsal2', 1], ['anal', -1], ['anal2', -1]]) {
          const F = M[nm], ed = (x) => (sy > 0 ? tp(x) - 0.004 : bt(x) + 0.004);
          F.H.forEach((q) => H.push({ id: q, grp: nm.replace('2', ''), list: F.H, get: () => [q[0], ed(q[0]) + sy * (q[1] || 0)], set: (x, y) => { q[0] = x; q[1] = max(0, sy * (y - ed(x))); } }));
        }
        const C = M.pec, V = M.pel, K = M.keel;
        H.push({ id: 'pec.R', grp: 'pec', get: () => [C.R[0], C.R[1]], set: (x, y) => { C.R[0] = x; C.R[1] = y; } }, { id: 'pec.T', grp: 'pec', get: () => [C.T[0], C.T[1]], set: (x, y) => { C.T[0] = x; C.T[1] = y; } });
        H.push({ id: 'pel.x0', grp: 'pel', get: () => [V.x0, bt(V.x0)], set: (x) => { V.x0 = x; } }, { id: 'pel.tip', grp: 'pel', get: () => [V.x1, V.y1], set: (x, y) => { V.x1 = x; V.y1 = y; } });
        H.push({ id: 'keel.x0', grp: 'tail', rad: 1, get: () => [K.x0, rowAt(M.body, K.x0).yc], set: (x) => { K.x0 = x; } }, { id: 'keel.x1', grp: 'tail', rad: 1, get: () => [K.x1, rowAt(M.body, K.x1).yc], set: (x) => { K.x1 = x; } });
        for (const L of [M.tailUp, M.tailLo]) for (const E of [L.outer, L.inner]) E.forEach((q) => H.push({ id: q, grp: 'tail', list: E, get: () => q, set: (x, y) => { q[0] = x; q[1] = y; } }));
        return H;
      },
      extra: (c, P) => {
        const M = MRK, tp = (x) => topAt(M.body, x), bt = (x) => botAt(M.body, x), srt = (L) => L.slice().sort((a, b) => a[0] - b[0]);
        poly(c, P, srt(M.jawUp).map((q) => [q[0], q[1] + q[2]]), COL.mouth); poly(c, P, srt(M.jawUp).map((q) => [q[0], q[1] - q[3]]), COL.mouth, false, [3, 3]);
        poly(c, P, srt(M.jawLo).map((q) => [q[0], q[1] - q[3]]), COL.mouth);
        for (const [nm, sy] of [['dorsal', 1], ['dorsal2', 1], ['anal', -1], ['anal2', -1]]) { const ed = (x) => (sy > 0 ? tp(x) - 0.004 : bt(x) + 0.004); poly(c, P, srt(M[nm].H).map((q) => [q[0], ed(q[0]) + sy * q[1]]), COL[nm]); }
        const C = M.pec, V = M.pel; poly(c, P, [[C.R[0] - C.chord * 0.62, C.R[1]], [C.T[0], C.T[1]], [C.R[0] + C.chord * 0.38, C.R[1]]], COL.pec, true);
        poly(c, P, [[V.x0, bt(V.x0)], [V.x1, V.y1]], COL.pel);
        for (const L of [M.tailUp, M.tailLo]) { poly(c, P, srt(L.outer), COL.tail); poly(c, P, srt(L.inner), COL.tail); }
      },
      top: () => {
        const M = MRK, H = hRowsTop(M.body), C = M.pec, V = M.pel;
        for (const L of [M.jawUp, M.jawLo]) L.forEach((q) => H.push({ id: q, grp: 'mouth', get: () => [q[0], q[4]], set: (x, y) => { q[0] = x; q[4] = max(0.0003, abs(y)); } }));
        H.push({ id: 'pec.R', grp: 'pec', get: () => [C.R[0], C.R[2]], set: (x, y) => { C.R[0] = x; C.R[2] = max(0, abs(y)); } }, { id: 'pec.T', grp: 'pec', get: () => [C.T[0], C.T[2]], set: (x, y) => { C.T[0] = x; C.T[2] = max(0, abs(y)); } },
          { id: 'pel.tip', grp: 'pel', get: () => [V.x1, V.z1], set: (x, y) => { V.x1 = x; V.z1 = max(0, abs(y)); } });
        return H;
      },
      extraTop: (c, P) => {
        const M = MRK, C = M.pec, V = M.pel, srt = (L) => L.slice().sort((a, b) => a[0] - b[0]);
        for (const sg of [1, -1]) { for (const L of [M.jawUp, M.jawLo]) poly(c, P, srt(L).map((q) => [q[0], sg * q[4]]), COL.mouth, false, L === M.jawLo ? [3, 3] : null); poly(c, P, [[C.R[0], sg * C.R[2]], [C.T[0], sg * C.T[2]]], COL.pec); poly(c, P, [[V.x0, sg * V.z0], [V.x1, sg * V.z1]], COL.pel); }
      },
      front: () => {
        const C = MRK.pec, V = MRK.pel;
        return [{ id: 'pec.Rz', grp: 'pec', get: () => [C.R[2], C.R[1]], set: (z, y) => { C.R[2] = max(0, z); C.R[1] = y; } }, { id: 'pec.Tz', grp: 'pec', get: () => [C.T[2], C.T[1]], set: (z, y) => { C.T[2] = max(0, z); C.T[1] = y; } },
          { id: 'pel.z', grp: 'pel', get: () => [V.z1, V.y1], set: (z, y) => { V.z1 = max(0, z); V.y1 = y; } }];
      },
      extraFront: (c, P) => { const C = MRK.pec, V = MRK.pel; for (const s of [1, -1]) { poly(c, P, [[s * C.R[2], C.R[1]], [s * C.T[2], C.T[1]]], COL.pec); poly(c, P, [[s * V.z0, botAt(MRK.body, V.x0) + 0.006], [s * V.z1, V.y1]], COL.pel); } },
      sec: () => rowAt(MRK.body, 0.13), frontNote: 'the body at the pectorals, the pectorals\' root and tip and the pelvic tip (their spread and droop)',
      final: () => { const S = (L) => L.sort((a, b) => a[0] - b[0]); S(MRK.body); for (const k of ['dorsal', 'dorsal2', 'anal', 'anal2']) S(MRK[k].H); for (const L of [MRK.tailUp, MRK.tailLo]) { S(L.outer); S(L.inner); } },
      topNote: 'the jaws\' and bill\'s half width (solid upper, dashed lower), the pectorals (root, tip) and the pelvic tip',
      numKeys: ['eye', 'pec', 'pel', 'keel', 'dorsal', 'dorsal2', 'anal', 'anal2'],
      where: byPart(['part 0', 'tail', 'pectoral and pelvic fins', 'dorsal and anal fins', 'body'], 'body and fins'),
    }),
    big({
      id: 'humpback', name: 'Humpback whale (and its calf)', short: 'Humpback', stK: 0, len: 13, kind: 'kind == 0',
      say: 'Humpback whale, 13 m (the calf is the same whale, smaller).',
      spec: HBK, specName: 'HBK', specFile: 'source/src/humpback.js', specNote: 'buildHumpback and HBK_WGSL\'s constants read it',
      about: ['The humpback of Atoll: Outer reef (cow and calf: one mesh): its mesh is buildHumpback (humpback.js), its colours hbkBody and hbkSkin in HBK_WGSL. The flippers\' flap hinge (hbkFlap) stays where it was.'],
      build: () => { const m = buildHumpback(Mesh, LV > 1, HBK); if (buildHumpback.flipRoot) HBK.flipper.zr = +buildHumpback.flipRoot[2].toFixed(4); return m; }, mesh: WHALE,
      cut: ['fn hbkBody(', '// ==== END HUMPBACK SKIN'], cutFile: 'source/src/humpback.js', cutNote: 'HBK_WGSL: hbkBody and hbkSkin, from "fn hbkBody(" up to "// ==== END HUMPBACK SKIN"',
      consts: hbkConsts, eye: { name: 'HBE', val: (S) => [S.eye.x, S.eye.y, S.eye.r / 0.015] },
      rows: () => { const H = HBK, X = [...new Set([...H.top, ...H.bot].map((q) => q[0]))].sort((a, b) => a - b); return X.map((x) => { const T = whT(x), B = pl(srt(H.bot), x); return [x, (T - B) / 2, pl(srt(H.hw), x), (T + B) / 2]; }); },
      side: () => {
        const H = HBK, L = hEye(H.eye, []), F = H.flipper, D = H.dorsal, M = H.mouth;
        for (const [E, grp] of [[H.top, 'top'], [H.bot, 'bot']]) E.forEach((q) => L.push({ id: q, grp, list: E, get: () => q, set: (x, y) => { q[0] = x; q[1] = y; } }));
        L.push({ id: 'hump', grp: 'dorsal', rad: 1, get: () => [H.hump.x, pl(srt(H.top), H.hump.x) + H.hump.h], set: (x, y) => { H.hump.x = x; H.hump.h = max(0, y - pl(srt(H.top), x)); } });
        L.push({ id: 'mouth', grp: 'mouth', get: () => [M.x0, M.y0], set: (x, y) => { M.x0 = x; M.y0 = y; } }, { id: 'mouth.tip', grp: 'mouth', rad: 1, get: () => [0.5, M.y0 + M.rise - 0.008], set: (x, y) => { M.rise = y - M.y0 + 0.008; } });
        L.push({ id: 'flip.root', grp: 'pec', get: () => [F.x, F.y], set: (x, y) => { F.x = x; F.y = y; } }, { id: 'flip.tip', grp: 'pec', get: () => flipTip().slice(0, 2), set: (x, y) => { const t = flipTip(); setFlip([x, y, t[2]]); } });
        L.push({ id: 'dorsal.x0', grp: 'dorsal', get: () => [D.x0, whT(D.x0 - 0.012) - 0.01], set: (x) => { D.x0 = x; } }, { id: 'dorsal.tip', grp: 'dorsal', get: () => [D.x1, whT(D.x0 - 0.012) - 0.01 + D.h], set: (x, y) => { D.x1 = x; D.h = max(0.005, y - whT(D.x0 - 0.012) + 0.01); } });
        L.push({ id: 'fluke', grp: 'tail', get: () => [H.fluke.dx - 0.48, 0], set: (x) => { H.fluke.dx = x + 0.48; } });
        return L;
      },
      drawSide: (P, c) => {
        const H = HBK, R = BC.rows(), x0 = R[0][0], x1 = R[R.length - 1][0], N = 200, up = [], dn = [];
        for (let k = 0; k <= N; k++) { const x = x0 + (x1 - x0) * k / N; up.push([x, whT(x)]); dn.push([x, pl(srt(H.bot), x)]); }
        c.beginPath(); [...up, ...dn.reverse()].forEach((q, k) => (k ? c.lineTo(...toS(P, ...q)) : c.moveTo(...toS(P, ...q)))); c.closePath(); c.fillStyle = 'rgba(127,211,255,.12)'; c.fill(); c.strokeStyle = '#7fd3ff'; c.lineWidth = 1.2; c.stroke();
        const M = H.mouth, m = []; for (let k = 0; k <= 30; k++) { const x = M.x0 + (0.5 - M.x0) * k / 30, t = (x - M.x0) / (0.5 - M.x0); m.push([x, M.y0 + M.rise * (1 - Math.pow(1 - t, 2.2)) - 0.008 * t * t * t]); } poly(c, P, m, COL.mouth);
        const F = H.flipper, t = flipTip(); poly(c, P, [[F.x + 0.03, F.y], t.slice(0, 2), [F.x - 0.04, F.y]], COL.pec, true);
        const D = H.dorsal, Tb = whT(D.x0 - 0.012) - 0.01; poly(c, P, [[D.x0, Tb], [D.x1, Tb + D.h], [D.x1 - 0.014, Tb + D.h + 0.004], [D.x0 - 0.07, Tb]], COL.dorsal);
        const fx = H.fluke.dx; poly(c, P, [[fx - 0.44, 0.01], [fx - 0.55, 0.012], [fx - 0.52, 0], [fx - 0.44, -0.01]], COL.tail);
        ring(c, P, H.eye.x, H.eye.y, H.eye.r); dots(c, P); label(c, 'Side · Humpback: the back and belly lines, the hump, eye, mouth line, the flipper\'s root and tip, the dorsal fin, the tail (drag along)');
      },
      top: () => {
        const H = HBK, L = H.hw.map((q) => ({ id: q, grp: 'wid', list: H.hw, get: () => q, set: (x, y) => { q[0] = x; q[1] = max(0.001, abs(y)); } }));
        L.push({ id: 'fluke.span', grp: 'tail', get: () => [H.fluke.dx - 0.48, H.fluke.span], set: (x, y) => { H.fluke.span = max(0.05, abs(y)); } });
        L.push({ id: 'flip.root', grp: 'pec', get: () => [H.flipper.x, H.flipper.zr], set: (x) => { H.flipper.x = x; } }, { id: 'flip.tip', grp: 'pec', get: () => { const t = flipTip(); return [t[0], t[2]]; }, set: (x, y) => { const t = flipTip(); setFlip([x, t[1], abs(y)]); } });
        return L;
      },
      drawTop: (P, c) => {
        const H = HBK, W = srt(H.hw), x0 = W[0][0], x1 = W[W.length - 1][0], N = 200, up = [];
        for (let k = 0; k <= N; k++) { const x = x0 + (x1 - x0) * k / N; up.push([x, pl(W, x)]); }
        c.beginPath(); [...up, ...up.slice().reverse().map(([x, y]) => [x, -y])].forEach((q, k) => (k ? c.lineTo(...toS(P, ...q)) : c.moveTo(...toS(P, ...q)))); c.closePath(); c.fillStyle = 'rgba(127,211,255,.12)'; c.fill(); c.strokeStyle = '#7fd3ff'; c.stroke();
        const fx = H.fluke.dx, S = H.fluke.span; for (const s of [1, -1]) poly(c, P, [[fx - 0.44, 0], [fx - 0.51 - 0.03, s * S], [fx - 0.52 - 0.022, s * S * 0.9], [fx - 0.49, 0]], COL.tail);
        { const F = H.flipper, t = flipTip(); for (const s of [1, -1]) poly(c, P, [[F.x + 0.03, s * F.zr], [t[0], s * t[2]], [F.x - 0.04, s * F.zr]], COL.pec, true); }
        dots(c, P); label(c, 'Top · half width of the body, the flukes\' span, the flipper (root along, tip)');
      },
      front: () => { const F = HBK.flipper; return [{ id: 'flip.tipz', grp: 'pec', get: () => { const t = flipTip(); return [t[2], t[1]]; }, set: (z, y) => { const t = flipTip(); setFlip([t[0], y, z]); } }]; },
      extraFront: (c, P) => { const F = HBK.flipper, t = flipTip(); for (const s of [1, -1]) poly(c, P, [[s * F.zr, F.y], [s * t[2], t[1]]], COL.pec); },
      sec: () => { const x = 0.165, T = whT(x), B = pl(srt(HBK.bot), x); return { yc: (T + B) / 2, h: (T - B) / 2, w: pl(srt(HBK.hw), x) }; }, frontNote: 'the body at the flippers, the flipper\'s tip (its spread and droop)',
      final: () => { for (const L of [HBK.top, HBK.bot, HBK.hw]) L.sort((a, b) => a[0] - b[0]); },
      numKeys: ['eye', 'hump', 'mouth', 'flipper', 'fluke', 'dorsal'],
      where: byPart(['tubercles', 'flukes', 'flippers', 'dorsal fin', 'body'], 'body'),
    }),
    ...(DOLPHIN ? [big({
      id: 'dolphin', name: 'Spinner dolphin', short: 'Dolphin', stK: 5, len: 2, kind: '',
      say: 'Spinner dolphin, 2 m (it swims on from the studio\'s spot, leaping; the camera follows it).',
      spec: DLK, specName: 'DLK', specFile: 'source/src/dolphin.js', specNote: 'buildSpinnerDolphin reads it; if H or C changed, also DLP_T, DLP_C and DLP_H in DLP_WGSL (the shader tables below)',
      about: ['The spinner dolphin of Atoll: Outer reef (High detail only): its mesh is buildSpinnerDolphin (dolphin.js), its colours dlpSkin in DLP_WGSL, its own pipeline (vsDolphin, fsDolphin). The flippers\' flap hinge stays where it was.'],
      build: () => buildSpinnerDolphin(Mesh, false, DLK), mesh: DOLPHIN,
      own: {
        code: () => W_SURF + DLP_WGSL, lookAt: '  let mat = dlpSkin(o, on, pt, i.sd);',
        look: (a, b) => `  var mat = dlpSkin(o, on, pt, i.sd);\n  { let lka = ${a}; let lkb = ${b}; mat.gloss = sat(mat.gloss * lka.x); let lu = dot(mat.alb, vec3f(.3, .59, .11)); mat.alb = max(mix(vec3f(lu), mat.alb, lkb.y) * lkb.x, vec3f(0.)); }`,
        desc: (m) => ({ layout: pl0, vertex: { module: m, entryPoint: 'vsDolphin', buffers: [vbSolid, ibDlp] }, fragment: { module: m, entryPoint: 'fsDolphin', targets: [{ format: HDR }] },
          primitive: { topology: 'triangle-list', cullMode: 'none' }, depthStencil: { format: DEPTH, depthWriteEnabled: true, depthCompare: 'greater' }, multisample: { count: AA } }),
        set: (p) => { pDolphin = p; },
      },
      cut: ['fn dlpSkin(', '@fragment fn fsDolphin'], cutFile: 'source/src/dolphin.js', cutNote: 'DLP_WGSL: the function dlpSkin, from "fn dlpSkin(" up to "@fragment fn fsDolphin"',
      consts: (D) => dlpTabs(D) + '\n' + dlmConst(D.mouth), eye: { name: 'DLE', val: (S) => [S.eye.t, S.eye.s, S.eye.r / 0.0066] },
      rows: () => { const D = DLK, T = [...new Set(D.H.map((q) => q[0]))].sort((a, b) => a - b); return T.map((t) => [t - 0.5, pl(srt(D.H), t), pl(srt(D.W), t), pl(srt(D.C), t)]); },
      side: () => {
        const D = DLK, L = [], cc = (t) => pl(srt(D.C), t), hh = (t) => pl(srt(D.H), t), E = D.eye, Fd = D.dorsal, F = D.flipper;
        D.H.forEach((q) => L.push({ id: q, grp: 'top', list: D.H, get: () => [q[0] - 0.5, cc(q[0]) + q[1]], set: (x, y) => { q[0] = x + 0.5; q[1] = max(0.001, y - cc(q[0])); } }));
        D.C.forEach((q) => L.push({ id: q, grp: 'bot', list: D.C, get: () => [q[0] - 0.5, q[1]], set: (x, y) => { q[0] = x + 0.5; q[1] = y; } }));
        L.push({ id: 'eye', grp: 'eye', get: () => [E.t - 0.5, cc(E.t) + E.s * hh(E.t)], set: (x, y) => { E.t = x + 0.5; E.s = (y - cc(E.t)) / max(hh(E.t), 1e-4); } },
          { id: 'eye.r', grp: 'eye', rad: 1, get: () => [E.t - 0.5 + E.r * 1.28, cc(E.t) + E.s * hh(E.t)], set: (x) => { E.r = max(0.002, (x - E.t + 0.5) / 1.28); } });
        const bk = (t) => cc(t) + hh(t);
        L.push({ id: 'd.le', grp: 'dorsal', get: () => [Fd.le - 0.5, bk(Fd.le)], set: (x) => { Fd.le = x + 0.5; } }, { id: 'd.te', grp: 'dorsal', get: () => [Fd.te - 0.5, bk(Fd.te)], set: (x) => { Fd.te = x + 0.5; } },
          { id: 'd.apex', grp: 'dorsal', get: () => [Fd.apex - 0.5, bk(0.55) + Fd.h], set: (x, y) => { Fd.apex = x + 0.5; Fd.h = max(0.01, y - bk(0.55)); } });
        L.push({ id: 'flip.root', grp: 'pec', get: () => [F.t - 0.5, cc(F.t) + F.s * hh(F.t)], set: (x, y) => { F.t = x + 0.5; F.s = clamp((y - cc(F.t)) / max(hh(F.t), 1e-4), -1, 1); } },
          { id: 'flip.tip', grp: 'pec', get: () => dlpTip().slice(0, 2), set: (x, y) => { const t = dlpTip(); dlpSetTip([x, y, t[2]]); } });
        L.push({ id: 'fluke', grp: 'tail', get: () => [D.fluke.dt + 0.075 - 0.5, cc(0.07)], set: (x) => { D.fluke.dt = x + 0.5 - 0.075; } });
        const Mo = D.mouth, sY = (t, s) => cc(t) + s * hh(t), sS = (t, y) => clamp((y - cc(t)) / max(hh(t), 1e-4), -1, 1);
        L.push({ id: 'mouth.tip', grp: 'mouth', get: () => [Mo.t1 - 0.5, sY(Mo.t1, Mo.tip)], set: (x, y) => { Mo.t1 = +clamp(x + 0.5, Mo.t0 + 0.02, 0.999).toFixed(4); Mo.tip = +sS(Mo.t1, y).toFixed(3); } },
          { id: 'mouth.corner', grp: 'mouth', get: () => [Mo.t0 - 0.5, sY(Mo.t0, Mo.corner)], set: (x, y) => { Mo.t0 = +clamp(x + 0.5, 0.8, Mo.t1 - 0.02).toFixed(4); Mo.corner = +sS(Mo.t0, y).toFixed(3); } });
        return L;
      },
      drawSide: (P, c) => {
        const D = DLK, cc = (t) => pl(srt(D.C), t), hh = (t) => pl(srt(D.H), t), up = [], dn = [];
        for (let k = 0; k <= 200; k++) { const t = 0.05 + 0.95 * k / 200; up.push([t - 0.5, cc(t) + hh(t)]); dn.push([t - 0.5, cc(t) - hh(t)]); }
        c.beginPath(); [...up, ...dn.reverse()].forEach((q, k) => (k ? c.lineTo(...toS(P, ...q)) : c.moveTo(...toS(P, ...q)))); c.closePath(); c.fillStyle = 'rgba(127,211,255,.12)'; c.fill(); c.strokeStyle = '#7fd3ff'; c.lineWidth = 1.2; c.stroke();
        poly(c, P, srt(D.C).map((q) => [q[0] - 0.5, q[1]]), 'rgba(127,211,255,.4)', false, [3, 3]);
        const Fd = D.dorsal, bk = (t) => cc(t) + hh(t); poly(c, P, [[Fd.le - 0.5, bk(Fd.le)], [Fd.apex - 0.5, bk(0.55) + Fd.h], [Fd.te - 0.5 + 0.012, bk(Fd.te) + Fd.h * 0.4], [Fd.te - 0.5, bk(Fd.te)]], COL.dorsal);
        const F = D.flipper, r = [F.t - 0.5, cc(F.t) + F.s * hh(F.t)], t = dlpTip(); poly(c, P, [[r[0] + 0.02, r[1]], t.slice(0, 2), [r[0] - 0.02, r[1]]], COL.pec, true);
        const fx = D.fluke.dt - 0.5; poly(c, P, [[fx + 0.105, cc(0.07)], [fx + 0.022, cc(0.07) + 0.004], [fx + 0.046, cc(0.07)]], COL.tail);
        { const Mo = D.mouth, m = []; for (let k = 0; k <= 30; k++) { const t = Mo.t0 - 0.01 + (0.999 - Mo.t0 + 0.01) * k / 30, s = mix(Mo.tip, Mo.corner, sstep(Mo.t1, Mo.t0, t)); m.push([t - 0.5, cc(t) + s * hh(t)]); } poly(c, P, m, COL.mouth); }
        const E = D.eye; ring(c, P, E.t - 0.5, cc(E.t) + E.s * hh(E.t), E.r); dots(c, P);
        label(c, 'Side · Dolphin: the back (half height over the centre line), the centre line (dashed), eye, the mouth line (tip, corner), dorsal fin, the flipper\'s root and tip, the flukes (drag along)');
      },
      top: () => { const D = DLK, L = D.W.map((q) => ({ id: q, grp: 'wid', list: D.W, get: () => [q[0] - 0.5, q[1]], set: (x, y) => { q[0] = x + 0.5; q[1] = max(0.001, abs(y)); } })); L.push({ id: 'fluke.span', grp: 'tail', get: () => [D.fluke.dt + 0.06 - 0.5, D.fluke.span], set: (x, y) => { D.fluke.span = max(0.03, abs(y)); } });
        L.push({ id: 'flip.root', grp: 'pec', get: () => { const r = dlpRoot(); return [r[0], r[2]]; }, set: (x) => { D.flipper.t = x + 0.5; } }, { id: 'flip.tip', grp: 'pec', get: () => { const t = dlpTip(); return [t[0], t[2]]; }, set: (x, y) => { const t = dlpTip(); dlpSetTip([x, t[1], abs(y)]); } });
        return L; },
      drawTop: (P, c) => {
        const D = DLK, W = srt(D.W), up = []; for (let k = 0; k <= 200; k++) { const t = W[0][0] + (W[W.length - 1][0] - W[0][0]) * k / 200; up.push([t - 0.5, pl(W, t)]); }
        c.beginPath(); [...up, ...up.slice().reverse().map(([x, y]) => [x, -y])].forEach((q, k) => (k ? c.lineTo(...toS(P, ...q)) : c.moveTo(...toS(P, ...q)))); c.closePath(); c.fillStyle = 'rgba(127,211,255,.12)'; c.fill(); c.strokeStyle = '#7fd3ff'; c.stroke();
        const fx = D.fluke.dt - 0.5, S = D.fluke.span; for (const s of [1, -1]) poly(c, P, [[fx + 0.105, 0], [fx + 0.022, s * S], [fx + 0.008, s * S * 0.95], [fx + 0.046, 0]], COL.tail);
        { const r = dlpRoot(), t = dlpTip(); for (const s of [1, -1]) poly(c, P, [[r[0] + 0.02, s * r[2]], [t[0], s * t[2]], [r[0] - 0.02, s * r[2]]], COL.pec, true); }
        dots(c, P); label(c, 'Top · half width of the body, the flukes\' span, the flipper (root along, tip)');
      },
      front: () => [{ id: 'flip.tipz', grp: 'pec', get: () => { const t = dlpTip(); return [t[2], t[1]]; }, set: (z, y) => { const t = dlpTip(); dlpSetTip([t[0], y, z]); } }],
      extraFront: (c, P) => { const t = dlpTip(), r = dlpRoot(); for (const s of [1, -1]) poly(c, P, [[s * r[2], r[1]], [s * t[2], t[1]]], COL.pec); },
      sec: () => { const D = DLK, t = 0.8; return { yc: pl(srt(D.C), t), h: pl(srt(D.H), t), w: pl(srt(D.W), t) }; }, frontNote: 'the body at the flippers, the flipper\'s tip (its spread and droop)',
      final: () => { for (const L of [DLK.H, DLK.C, DLK.W]) L.sort((a, b) => a[0] - b[0]); },
      numKeys: ['eye', 'mouth', 'dorsal', 'flipper', 'fluke'],
      where: byPart(['part 0', 'flukes', 'flippers', 'dorsal fin', 'body'], 'body'),
    })] : []),
    big({
      id: 'manta', name: 'Manta ray', short: 'Manta', stK: 6, len: 6, kind: '',
      say: 'Manta ray, 6 m across (held at the studio\'s spot, nose along +x; its wings always beat).',
      spec: MNK, specName: 'MNK', specFile: 'source/src/world.js', specNote: 'meshManta reads it; mouth: MNK_MOUTH in source/src/shaders.js',
      specKey: (k) => (k === 'mouth' ? 'MNK_MOUTH /* ' + js(MNK.mouth) + ' */' : null), consts: (S) => mnmConst(S.mouth),
      about: ['The manta of Atoll: Outer reef: its mesh is meshManta (world.js, from MNK), its colours fsManta (shaders.js); vsManta beats its wings by the span (the mesh\'s x), so the shape keeps its half span at 1.'],
      build: () => meshManta(MNK), mesh: MANTA,
      cut: ['@fragment fn fsManta(', '// ---- the whales, the marlin'], cutFile: 'source/src/shaders.js', cutNote: 'the function fsManta, from "@fragment fn fsManta(" up to "// ---- the whales, the marlin"',
      lookAt: '  var alb = mix(belly, back, top);\n', pipe: 'manta',
      rows: () => [],
      side: () => {
        const M = MNK, T = M.tail, H = [];
        M.ceph.pts.forEach((q) => H.push({ id: q, grp: 'lure', list: M.ceph.pts, get: () => [q[2], q[1]], set: (x, y) => { mnFill(q, M.ceph.pts); q[2] = x; q[1] = y; } }));
        H.push({ id: 'ceph.r', grp: 'lure', rad: 1, get: () => [M.ceph.pts[0][2], M.ceph.pts[0][1] + M.ceph.r], set: (x, y) => { M.ceph.r = max(0.005, y - M.ceph.pts[0][1]); } });
        H.push({ id: 'tail.z0', grp: 'tail', get: () => [T.z0, 0], set: (x) => { T.z0 = min(x, 0); } }, { id: 'tail.tip', grp: 'tail', get: () => [T.z0 - T.len, 0], set: (x) => { T.len = max(0.05, T.z0 - x); } },
          { id: 'tail.r', grp: 'tail', rad: 1, get: () => [T.z0 - 0.06, T.r], set: (x, y) => { T.r = max(0.003, y); } });
        mnMouthSide(H);
        return H;
      },
      drawSide: (P, c) => {
        const q = mnAt(0), pts = []; for (let k = 0; k <= 64; k++) { const a = k / 64 * TAUf; pts.push([mix(q[2], max(q[1], q[2] + 0.004), 0.5 + 0.5 * cos(a)), q[3] * sin(a) * (0.62 + 0.38 * cos(a))]); }
        c.beginPath(); pts.forEach((p, k) => (k ? c.lineTo(...toS(P, ...p)) : c.moveTo(...toS(P, ...p)))); c.closePath(); c.fillStyle = 'rgba(127,211,255,.12)'; c.fill(); c.strokeStyle = '#7fd3ff'; c.lineWidth = 1.2; c.stroke();
        const M = MNK, T = M.tail; poly(c, P, M.ceph.pts.map((p) => [p[2], p[1]]), COL.lure); poly(c, P, [[T.z0, T.r], [T.z0 - T.len, 0], [T.z0, -T.r]], COL.tail);
        mnMouthDraw(c, P, 'side'); dots(c, P);
        label(c, 'Side · Manta: the body down its middle (head +x), the cephalic fins, the tail (root, tip, thickness), the mouth');
      },
      top: () => {
        const M = MNK, W = M.wing, H = [];
        W.forEach((r) => {
          H.push({ id: r, grp: 'top', list: W, get: () => [r[1], r[0]], set: (x, y) => { mnFill(r, W, abs(y)); r[0] = clamp(abs(y), 0, 1); r[1] = x; } });
          H.push({ id: bid(r), grp: 'bot', list: W, get: () => [r[2], r[0]], set: (x, y) => { mnFill(r, W, abs(y)); r[0] = clamp(abs(y), 0, 1); r[2] = x; } });
        });
        M.ceph.pts.forEach((q) => H.push({ id: q, grp: 'lure', list: M.ceph.pts, get: () => [q[2], q[0]], set: (x, y) => { mnFill(q, M.ceph.pts); q[2] = x; q[0] = max(0, abs(y)); } }));
        mnMouthTop(H); // (the tail's tip: in the side view; here it would squash the wing to fit)
        return H;
      },
      drawTop: (P, c) => {
        const up = [], dn = []; for (let k = 0; k <= 200; k++) { const u = k / 200, q = mnAt(u); up.push([max(q[1], q[2] + 0.004), u]); dn.push([q[2], u]); }
        const half = [...up, ...dn.reverse()];
        for (const s of [1, -1]) { c.beginPath(); half.forEach((p, k) => (k ? c.lineTo(...toS(P, p[0], s * p[1])) : c.moveTo(...toS(P, p[0], s * p[1])))); c.closePath(); c.fillStyle = 'rgba(127,211,255,.12)'; c.fill(); c.strokeStyle = '#7fd3ff'; c.lineWidth = 1.2; c.stroke(); }
        const M = MNK, T = M.tail; for (const s of [1, -1]) poly(c, P, M.ceph.pts.map((p) => [p[2], s * p[0]]), COL.lure); poly(c, P, [[T.z0, 0], [T.z0 - min(T.len, 0.3), 0]], COL.tail, false, [3, 3]);
        mnMouthDraw(c, P, 'top'); dots(c, P);
        label(c, 'Top · Manta (head +x): the wing\'s leading edge (blue) and trailing edge (blue, lower) by the span, the cephalic fins, the tail, the mouth');
      },
      front: () => {
        const M = MNK, W = M.wing, H = [];
        W.forEach((r) => H.push({ id: thId(r), grp: 'wid', list: W, get: () => [r[0], (r[3] ?? 0.01) * MNK_K], set: (x, y) => { mnFill(r, W, abs(x)); r[0] = clamp(abs(x), 0, 1); r[3] = max(0.002, abs(y) / MNK_K); } }));
        M.ceph.pts.forEach((q) => H.push({ id: q, grp: 'lure', list: M.ceph.pts, get: () => [q[0], q[1]], set: (x, y) => { mnFill(q, M.ceph.pts); q[0] = max(0, abs(x)); q[1] = y; } }));
        mnMouthFront(H);
        return H;
      },
      drawFront: (P, c) => {
        const up = []; for (let k = 0; k <= 200; k++) { const u = k / 100 - 1, q = mnAt(abs(u)); up.push([u, q[3] * MNK_K]); }
        c.beginPath(); [...up, ...up.slice().reverse().map(([x, y]) => [x, -y])].forEach((p, k) => (k ? c.lineTo(...toS(P, ...p)) : c.moveTo(...toS(P, ...p)))); c.closePath(); c.fillStyle = 'rgba(127,211,255,.12)'; c.fill(); c.strokeStyle = '#7fd3ff'; c.lineWidth = 1.2; c.stroke();
        for (const s of [1, -1]) poly(c, P, MNK.ceph.pts.map((p) => [s * p[0], p[1]]), COL.lure);
        mnMouthDraw(c, P, 'front'); dots(c, P);
        label(c, 'Front · Manta: the wing\'s thickness along the span (drag up / down), the cephalic fins, the mouth');
      },
      sec: () => ({ w: 1, yc: 0, h: 0.25 }), frontNote: 'the wing\'s thickness along the span',
      final: () => { MNK.wing.sort((a, b) => a[0] - b[0]); },
      numKeys: ['mouth', 'tail', 'ceph'],
      where: (line) => (/belly/.test(line) ? 'belly' : /back/.test(line) ? 'back' : /\bir\b|ir \*/.test(line) ? 'sheen' : 'markings and light'),
    }),
    big({
      id: 'sardine', name: 'Sardine (the sardine ball)', short: 'Sardine', stK: 7, len: 0.29, kind: '',
      say: 'Sardine, about 29 cm (as in the sardine ball, each a little bigger or smaller; held at the studio\'s spot).',
      spec: SDK, specName: 'SDK', specFile: 'source/src/world.js', specNote: 'meshSardine reads it; eye: SDK_EYE in source/src/shaders.js',
      specKey: (k) => (k === 'eye' ? 'SDK_EYE /* ' + js(SDK.eye) + ' */' : null),
      about: ['The sardines of Atoll: Outer reef\'s sardine ball: their mesh is meshSardine (world.js, from SDK), their colours sardAlb (shaders.js, read by fsFish); vsSard mills them round the ball, a little bigger or smaller each.'],
      build: () => meshSardine(SDK), mesh: SARD,
      cut: ['fn sardAlb(', '// (end of sardAlb)'], cutFile: 'source/src/shaders.js', cutNote: 'the function sardAlb, from "fn sardAlb(" up to "// (end of sardAlb)"',
      lookAt: "  // (its look: the fish editor's brightness and colour strength, here)\n", lookFn: 'sardAlb',
      eye: { name: 'SDE', val: (S) => [S.eye.x, S.eye.y, S.eye.r / 0.038] },
      rows: () => [],
      side: () => {
        const B = SDK.body, T = SDK.tail, E = SDK.eye, H = [], yr = () => B.slice().sort((a, b) => a[0] - b[0])[0][1];
        // (each ring: its top and its bottom; dragging one keeps the other where it is)
        B.forEach((r) => H.push(
          { id: r, grp: 'top', get: () => [r[0], r[1] + r[2]], set: (x, y) => { const lo = r[1] - r[2], hi = max(y, lo + 0.004); r[0] = +x.toFixed(4); r[1] = +((hi + lo) / 2).toFixed(4); r[2] = +((hi - lo) / 2).toFixed(4); } },
          { id: bid(r), grp: 'bot', get: () => [r[0], r[1] - r[2]], set: (x, y) => { const hi = r[1] + r[2], lo = min(y, hi - 0.004); r[0] = +x.toFixed(4); r[1] = +((hi + lo) / 2).toFixed(4); r[2] = +((hi - lo) / 2).toFixed(4); } }));
        H.push({ id: 'tail.root', grp: 'tail', get: () => [T.root, yr()], set: (x) => { T.root = +x.toFixed(4); } },
          { id: 'tail.up', grp: 'tail', get: () => T.up, set: (x, y) => { T.up = [+x.toFixed(4), +y.toFixed(4)]; } },
          { id: 'tail.lo', grp: 'tail', get: () => T.lo, set: (x, y) => { T.lo = [+x.toFixed(4), +y.toFixed(4)]; } },
          { id: 'tail.fork', grp: 'tail', get: () => [T.fork, yr()], set: (x) => { T.fork = +x.toFixed(4); } },
          { id: 'eye', grp: 'eye', get: () => [E.x, E.y], set: (x, y) => { E.x = +x.toFixed(4); E.y = +y.toFixed(4); } },
          { id: 'eye.r', grp: 'eye', rad: 1, get: () => [E.x + E.r, E.y], set: (x) => { E.r = +max(0.005, x - E.x).toFixed(4); } });
        return H;
      },
      drawSide: (P, c) => {
        const B = SDK.body.slice().sort((a, b) => b[0] - a[0]), T = SDK.tail, E = SDK.eye, yr = B[B.length - 1][1];
        const out = [...B.map((r) => [r[0], r[1] + r[2]]), ...B.slice().reverse().map((r) => [r[0], r[1] - r[2]])];
        c.beginPath(); out.forEach((p, k) => (k ? c.lineTo(...toS(P, ...p)) : c.moveTo(...toS(P, ...p)))); c.closePath(); c.fillStyle = 'rgba(127,211,255,.12)'; c.fill(); c.strokeStyle = '#7fd3ff'; c.lineWidth = 1.2; c.stroke();
        poly(c, P, [[T.root, yr], T.up, [T.fork, yr], T.lo], COL.tail, true);
        const e = []; for (let k = 0; k <= 32; k++) { const a = k / 32 * TAUf; e.push([E.x + E.r * cos(a), E.y + E.r * sin(a)]); } poly(c, P, e, COL.eye, true);
        dots(c, P);
        label(c, 'Side · Sardine (head +x): the body\'s rings (top and bottom of each), the tail fin (root, tips, fork), the eye (and its size)');
      },
      top: () => SDK.body.map((r) => ({ id: r, grp: 'wid', get: () => [r[0], r[3]], set: (x, y) => { r[0] = +x.toFixed(4); r[3] = +max(0.002, abs(y)).toFixed(4); } })),
      drawTop: (P, c) => {
        const B = SDK.body.slice().sort((a, b) => b[0] - a[0]), out = [...B.map((r) => [r[0], r[3]]), ...B.slice().reverse().map((r) => [r[0], -r[3]])];
        c.beginPath(); out.forEach((p, k) => (k ? c.lineTo(...toS(P, ...p)) : c.moveTo(...toS(P, ...p)))); c.closePath(); c.fillStyle = 'rgba(127,211,255,.12)'; c.fill(); c.strokeStyle = '#7fd3ff'; c.lineWidth = 1.2; c.stroke();
        poly(c, P, [[SDK.tail.root, 0], [min(SDK.tail.up[0], SDK.tail.lo[0]), 0]], COL.tail);
        dots(c, P);
        label(c, 'Top · Sardine (head +x): the body\'s half width at each ring');
      },
      front: () => SDK.body.map((r) => ({ id: thId(r), grp: 'wid', get: () => [r[3], r[1] + r[2]], set: (x, y) => { r[3] = +max(0.002, abs(x)).toFixed(4); r[2] = +max(0.002, y - r[1]).toFixed(4); } })),
      drawFront: (P, c) => {
        for (const r of SDK.body) { const e = []; for (let k = 0; k <= 32; k++) { const a = k / 32 * TAUf; e.push([r[3] * cos(a), r[1] + r[2] * sin(a)]); } poly(c, P, e, '#7fd3ff', true); }
        dots(c, P);
        label(c, 'Front · Sardine: each ring\'s section (drag: its half width and its top)');
      },
      sec: () => { const r = SDK.body.reduce((a, b) => (b[2] > a[2] ? b : a)); return { yc: r[1], h: r[2], w: r[3] }; }, frontNote: 'each ring of the body, seen nose on',
      final: () => { SDK.body.sort((a, b) => b[0] - a[0]); },
      numKeys: ['tail', 'eye'],
      where: (line) => (/spot/.test(line) ? 'spots' : /tail/.test(line) ? 'tail' : /back|belly|flank/.test(line) ? 'back and belly' : 'markings and light'),
    }),
    // (1.6) the giant moray, a creature of a den (den.js): its own shader (DEN_WGSL), its constants written from MYK
    big({
      id: 'moray', name: 'Giant moray (in its den)', short: 'Moray', stK: 8, len: 2.2, kind: '',
      say: 'Giant moray, 2.2 m, out of its den at the studio\'s spot (W and S: draw it in and out of the den).',
      spec: MYK, specName: 'MYK', specFile: 'source/src/den.js', specNote: 'buildMoray and the moray\'s shader constants (moraConsts) read it; cave: its den\'s rock, form (0 a coral head, 1 fallen rocks, 2 either, by each den\'s shape number; each den may have its own in Behaviours), size (of its length) and style (0 grown over as the reef, 1 bare dark rock)',
      about: ['The giant moray (Gymnothorax javanicus) of Atoll: Outer reef: a creature of a den (den.js: DEN_KINDS.moray). Its mesh is buildMoray, its colours dkSkin; its den a rock with a hollow it lives in (buildCave: dark inside of itself): a coral head or fallen rocks (its cave form), each den its own shape; its size and look its cave numbers (style 0: grown over as the reef; 1: bare dark rock). It draws back in when a diver comes near and comes out again later; its mouth opens and closes as it breathes. Placed in Behaviours (Add fish).'],
      build: () => buildMoray(Mesh, LV > 1, MYK), mesh: DENM.moray,
      own: {
        code: () => W_SURF + DEN_WGSL('moray', MYK0), fs: 'fsDen', lookAt: '  var m = dkSkin(i.op, normalize(i.n), pt, i.sd, inside);\n',
        look: () => '  var m = dkSkin(i.op, normalize(i.n), pt, i.sd, inside);\n', // (its look is in its spec now: Look, dkLook)
        desc: (m) => ({ layout: pl0, vertex: { module: m, entryPoint: 'vsDen', buffers: [vbSolid, ibDenL] }, fragment: { module: m, entryPoint: 'fsDen', targets: [{ format: HDR }] },
          primitive: { topology: 'triangle-list', cullMode: 'none' }, depthStencil: { format: DEPTH, depthWriteEnabled: true, depthCompare: 'greater' }, multisample: { count: AA } }),
        set: (p) => { PDEN.moray[0] = p; },
      },
      cut: ['fn dkSkin(', 'fn dnH3('], cutFile: 'source/src/den.js', cutNote: 'MORA_FN: the function dkSkin, from "fn dkSkin(" to the end of MORA_FN',
      consts: (D) => moraConsts(D), eye: { name: 'MRY_EYE', val: (S) => [S.eye.x, S.eye.y, S.eye.r] },
      rows: () => MYK.body,
      sideNote: 'body outline, eye, the mouth\'s corner, the gill opening, the nostril, the fins along the back and the belly (their height)',
      side: () => {
        const D = MYK, H = hEye(D.eye, hRows(D.body, [])), tp = (x) => topAt(D.body, x), bt = (x) => botAt(D.body, x);
        H.push({ id: 'mouth', grp: 'mouth', get: () => [D.mouth.x0, D.mouth.y0], set: (x, y) => { D.mouth.x0 = +x.toFixed(4); D.mouth.y0 = +y.toFixed(4); } },
          { id: 'mouth.tip', grp: 'mouth', get: () => [0.5, D.mouth.tip], set: (x, y) => { D.mouth.tip = +y.toFixed(4); } },
          { id: 'gill', grp: 'gill', get: () => [D.gill.x, D.gill.y], set: (x, y) => { D.gill.x = +x.toFixed(4); D.gill.y = +y.toFixed(4); } },
          { id: 'nostril', grp: 'gill', get: () => [D.nostril.x, D.nostril.y], set: (x, y) => { D.nostril.x = +x.toFixed(4); D.nostril.y = +y.toFixed(4); } });
        for (const [F, nm, sy] of [[D.dorsal, 'dorsal', 1], [D.anal, 'anal', -1]]) F.forEach((q) => H.push({ id: q, grp: nm, list: F, get: () => [q[0], (sy > 0 ? tp(q[0]) : bt(q[0])) + sy * q[1]], set: (x, y) => { q[0] = +x.toFixed(4); q[1] = +max(0, sy * (y - (sy > 0 ? tp(x) : bt(x)))).toFixed(4); } }));
        return H;
      },
      extra: (c, P) => {
        const D = MYK, tp = (x) => topAt(D.body, x), bt = (x) => botAt(D.body, x);
        for (const [F, nm, sy] of [[D.dorsal, 'dorsal', 1], [D.anal, 'anal', -1]]) { const S = F.slice().sort((a, b) => b[0] - a[0]); poly(c, P, S.map((q) => [q[0], (sy > 0 ? tp(q[0]) : bt(q[0])) + sy * q[1]]), COL[nm]); }
        poly(c, P, [[D.mouth.x0, D.mouth.y0], [0.5, D.mouth.tip]], COL.mouth); ring(c, P, D.gill.x, D.gill.y, D.gill.r, COL.gill); ring(c, P, D.nostril.x, D.nostril.y, D.nostril.r, COL.gill);
      },
      top: () => hRowsTop(MYK.body), front: () => [],
      sec: () => rowAt(MYK.body, 0.42), frontNote: 'the body behind the head, at x 0.42',
      final: () => { MYK.body.sort((a, b) => a[0] - b[0]); MYK.dorsal.sort((a, b) => b[0] - a[0]); MYK.anal.sort((a, b) => b[0] - a[0]); },
      numKeys: ['eye', 'mouth', 'gill', 'nostril', 'cave'],
      lookSpec: true, // (its Look tab: its look by part, its filth, how its individuals differ, how it moves: all in MYK)
      where: byPart(['body', 'lower jaw', 'fins', 'mouth', 'mouth'], 'body'),
    }),
  ];
  const BIGS_NEXT = [];
  let hot = null, undo = [], selS = new Set(), selV = null, op = null, lastV = SV;
  const soft = { on: false, r: .05 };
  const snap = () => { undo.push(JSON.stringify(clone(geoObj()))); if (undo.length > 80) undo.shift(); };
  const near = (P, sx, sy) => { let b = null, bd = 9; for (const h of P.hl()) { const [hx, hy] = toS(P, ...h.get()), d = Math.hypot(hx - sx, hy - sy); if (d < bd) { bd = d; b = h; } } return b; };
  let redrawT = 0;
  const redraw = () => { if (SX.cur() !== 'editor') return; if (!redrawT) redrawT = requestAnimationFrame(() => { redrawT = 0; drawSide(); drawTop(); drawFront(); stBar(); }); };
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
      if (!P.s) { redraw(); return; } // (not fitted yet: nothing to pick)
      const [sx, sy] = pos(e), m = toM(P, sx, sy); lastV = P;
      if (op && (op.type === 'scale' || op.type === 'rotate')) { if (e.button === 0) { op = null; afterShape(true); } else cancelOp(); return; }
      const Bg = BG[P.name]; if (e.button === 0 && $('fe-bgmove').checked && Bg && Bg.img) { $('fe-bgv').value = P.name; bgUI(); op = { type: 'bg', P, sx, sy, x: Bg.x, y: Bg.y }; P.c.setPointerCapture(e.pointerId); return; } // (moving the reference picture)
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
      else if (op.type === 'bg') { const B = BG[P.name]; B.x = op.x + (sx - op.sx) / P.s; B.y = op.y - (sy - op.sy) / P.s; redraw(); }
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
      if (op.type === 'bg') { op = null; bgSave(P.name); bgUI(); return; }
      if (op.type === 'pan') op = null;
    });
    P.c.addEventListener('wheel', e => {
      e.preventDefault();
      if (e.altKey) { soft.r = Math.max(.005, Math.min(.5, soft.r * Math.exp(-e.deltaY * .002))); softUI(); redraw(); return; }
      const Bg = BG[P.name];
      if ($('fe-bgmove').checked && Bg && Bg.img) { // (the reference picture: the wheel scales it round the mouse, Shift+wheel turns it)
        const dy = e.deltaY || e.deltaX, [sx, sy] = pos(e), [mx, my] = toM(P, sx, sy);
        if (e.shiftKey) Bg.rot += dy * .0008; else { const k = Math.exp(-dy * .0012); Bg.w *= k; Bg.x = mx + (Bg.x - mx) * k; Bg.y = my + (Bg.y - my) * k; }
        $('fe-bgv').value = P.name; clearTimeout(bgT); bgT = setTimeout(() => { bgSave(P.name); bgUI(); }, 250); redraw(); return;
      }
      const [sx, sy] = pos(e), [x, y] = toM(P, sx, sy), k = Math.exp(-e.deltaY * .0015); P.s *= k; P.cx = sx - x * P.s; P.cy = sy + y * P.s; redraw();
    }, { passive: false });
    P.c.addEventListener('dragover', (e) => e.preventDefault());
    P.c.addEventListener('drop', (e) => { e.preventDefault(); bgFile(e.dataTransfer.files[0], P.name); }); // (a picture dropped on a view: its reference)
    P.c.addEventListener('dblclick', e => {
      if ($('fe-bgmove').checked) return;
      // add a point on the nearest segment of a point list (a section: between its points, or after the top / before the bottom)
      const [sx, sy] = pos(e); let best = null, bd = 10;
      const lists = new Set(P.hl().filter(h => h.list && !(h.list.max && h.list.length >= h.list.max)).map(h => h.list));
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
    if (final && BC) { if (BC.final) BC.final(); }
    else if (final) { for (const k of ['top', 'bot', 'wid']) if (g[k]) g[k].sort((a, b) => a[0] - b[0]); if (g.sect) g.sect.sort((a, b) => a.x - b.x); lipsWrite(); eyeWrite(); gillWrite(); stkWrite(); }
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
  // (the reference picture's controls; Ctrl+V pastes a picture into the view under the mouse, or the one chosen)
  let bgT = 0;
  $('fe-bgload').onclick = () => $('fe-bgfile').click();
  $('fe-bgfile').onchange = () => { bgFile($('fe-bgfile').files[0], bgCur()); $('fe-bgfile').value = ''; };
  $('fe-bgv').onchange = bgUI;
  $('fe-bgfit').onclick = () => { const n = bgCur(), B = BG[n]; if (!B) return; bgFitTo(n, B); bgSave(n); bgUI(); redraw(); };
  $('fe-bgclear').onclick = () => { const n = bgCur(); delete BG[n]; bgSave(n); bgUI(); redraw(); };
  $('fe-bgop').oninput = () => { const n = bgCur(), B = BG[n]; if (!B) return; B.op = +$('fe-bgop').value; clearTimeout(bgT); bgT = setTimeout(() => bgSave(n), 250); redraw(); };
  $('fe-bgflip').onchange = () => { const n = bgCur(), B = BG[n]; if (!B) return; B.flip = $('fe-bgflip').checked; bgSave(n); redraw(); };
  $('fe-bgon').onchange = () => { const n = bgCur(), B = BG[n]; if (!B) return; B.on = $('fe-bgon').checked; bgSave(n); redraw(); };
  document.addEventListener('paste', (e) => {
    if (SX.cur() !== 'editor' || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) return;
    const it = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith('image/')); if (!it) return;
    e.preventDefault(); bgFile(it.getAsFile(), mouseV ? mouseV.name : bgCur());
  });
  for (const P of VIEWS) { try { const o = JSON.parse(localStorage.getItem(bgKey(P.name)) || 'null'); if (o && o.src) bgSet(P.name, o.src, o); } catch {} }
  bgUI();
  function stBar() {
    $('stbar').hidden = !!BC;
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
  // (the Strokes box: pick, add, delete; width, taper and softness of the one picked, written when the slider is let go)
  $('fe-stkadd').onclick = stkAdd; $('fe-stkdel').onclick = stkDel;
  $('fe-stk').onchange = () => { curStk = +$('fe-stk').value; const S = (SP[sel].geo.strokes || [])[curStk]; if (S) { selS = new Set(S.pts); selV = SV; } stkUI(); redraw(); };
  for (const [k, id, d] of [['w', 'fe-stkw', .012], ['taper', 'fe-stkt', .6], ['soft', 'fe-stks', .3], ['op', 'fe-stko', 1]]) {
    const i = $(id); let snapped = false;
    i.oninput = () => { const S = (SP[sel].geo.strokes || [])[curStk]; if (!S) return; if (!snapped) { snap(); snapped = true; } S[k] = +i.value; i.nextElementSibling.textContent = (+i.value).toFixed(3); redraw(); };
    i.onchange = () => { snapped = false; afterShape(true); };
    i.ondblclick = () => { i.value = d; i.oninput(); i.onchange(); };
  }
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
    if (BC) {
      const S = BC.spec;
      for (const k of BC.numKeys) { if (typeof S[k] === 'number') b.append(numRow(k, () => S[k], (x) => { S[k] = x; afterShape(true); })); else numInputs(b, { [k]: S[k] }, '', () => afterShape(true)); }
      // (its individuals, BIV in shaders.js: its size, times its default length, and how much they differ in size, girth and
      // colours (1 the default, 0 all alike); the dragonfish's and the sardines' sizes show at once, the others' on the
      // next one that comes, or the next visit)
      for (const [key, who, m] of BIVED[BC.id] || []) {
        const I = BIV[key], hI = document.createElement('h4'); hI.textContent = 'Individuals' + (who ? ': ' + who : ''); b.append(hI);
        const now = key === 'dragonfish' || key === 'sardine', lab = () => `Size (x) = about ${m < 1 ? Math.round(m * I.size * 100) + ' cm' : +(m * I.size).toFixed(1) + ' m'}${now ? '' : ' (on the next one)'}`;
        const rS = numRow(lab(), () => I.size, (x) => { I.size = Math.min(4, Math.max(0.05, x)); rS.firstChild.textContent = lab(); if (now) compileBig(); }); b.append(rS);
        b.append(numRow('Vary (x): 0 all alike, 1 default', () => I.vary, (x) => { I.vary = Math.min(10, Math.max(0, x)); compileBig(); }));
      }
      return;
    }
    // (its individuals: its size, times what it was (cm: its typical length), and how much its fish differ in shape,
    // colours and size (1 the default, 0 all alike); the size shows on the reef at once, the vary when recompiled)
    { const S = SP[sel], hI = document.createElement('h4'), bz = S.beh && S.beh.size ? (S.beh.size[0] + S.beh.size[1]) / 2 : null; hI.textContent = 'Individuals'; b.append(hI);
      const lab = () => `Size (x)${bz ? ' = about ' + Math.round(bz * S.indiv.size * 100) + ' cm' : ''}`;
      const rS = numRow(lab(), () => S.indiv.size, (x) => { S.indiv.size = Math.min(4, Math.max(0.05, x)); rS.firstChild.textContent = lab(); }); b.append(rS);
      b.append(numRow('Vary (x): 0 all alike, 1 default', () => S.indiv.vary, (x) => { S.indiv.vary = Math.min(10, Math.max(0, x)); compile(); }));
      // (how bold: 0 flees everything (the default), 1 hardly reacts at all; to you fully, to sharks only past 0.5)
      b.append(numRow('Boldness (0 skittish, 1 hardly reacts)', () => S.bold || 0, (x) => { S.bold = +Math.min(1, Math.max(0, x)).toFixed(2); })); }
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
  // (1.6) a creature whose look is in its spec (the moray: MYK look, filth, vary, anim): its own Look tab, its shader
  // made again as you move a slider (a moment after)
  let specT = 0;
  function specLook(b) {
    const D = BC.spec, O = BC.orig || {}, re = () => { clearTimeout(specT); specT = setTimeout(() => { compile(); codeStale = true; }, 250); };
    const slider = (obj, k, name, a, z, st, d, live, show) => {
      const r = document.createElement('label'), i = document.createElement('input'), o = document.createElement('output'), nm = document.createElement('span');
      const sh = (v) => { o.textContent = (+v).toFixed(2); nm.textContent = show ? show(+v) : name; };
      i.type = 'range'; i.min = a; i.max = z; i.step = st; i.value = obj[k]; sh(obj[k]);
      i.oninput = () => { obj[k] = +i.value; sh(i.value); if (!live) re(); };
      i.ondblclick = () => { i.value = d; i.oninput(); };
      r.append(nm, i, o); b.append(r);
    };
    const h = (t) => { const e = document.createElement('h4'); e.textContent = t; b.append(e); };
    const p = (t) => { const e = document.createElement('p'); e.className = 'n'; e.textContent = t; b.append(e); };
    const MLK = [['gloss', 'Gloss x', 0, 4, .01, 1], ['sheen', 'Sheen x', 0, 4, .01, 1], ['metal', 'Metal (its sheen in its own colour)', 0, 3, .01, 0], ['bright', 'Brightness x', 0, 3, .01, 1], ['sat', 'Saturation x', 0, 3, .01, 1]];
    D.look = D.look || {};
    for (const [g, t] of [['body', 'Body'], ['fins', 'Fins'], ['eye', 'Eye']]) {
      h(t); const L = (D.look[g] = { gloss: 1, sheen: 1, metal: 0, bright: 1, sat: 1, ...(D.look[g] || {}) }), L0 = (O.look || {})[g] || {};
      MLK.forEach(([k, name, a, z, st, d]) => slider(L, k, name, a, z, st, L0[k] ?? d));
    }
    h('Filth (wear and dirt over the colours)');
    const F = (D.filth = { ...RF_FILTH_D, ...(D.filth || {}) }), F0 = { ...RF_FILTH_D, ...(O.filth || {}) };
    FILK.forEach(([k, name, a, z, st]) => slider(F, k, name, a, z, st, F0[k], false, k === 'type' ? (v) => `Map: ${filName(v)}` : null));
    p('Map: 0 blotches, 1 speckles, 2 chaotic spots, 3 scratches, 4 all four (in between: the two blended). Wavy edges: how ragged the patches are; relief: how bumpy the skin. Grime .. wear: -1 dark dirt, 1 pale worn patches.');
    h('Individuals');
    D.vary = { amount: 1, ...(D.vary || {}) };
    slider(D.vary, 'amount', 'How much they differ (tint, brightness, colour, blotches, filth)', 0, 2, .01, (O.vary || {}).amount ?? 1);
    p('Each moray in the sea differs by its den. Turn on Variation (above) to see another one every 3 s here; off, the kind as it is.');
    h('Movement');
    D.anim = { wave: 1, restless: 1, ...(D.anim || {}) };
    slider(D.anim, 'wave', 'Wave along its body (x)', 0, 3, .01, (O.anim || {}).wave ?? 1);
    slider(D.anim, 'restless', 'Restless: how often and how much it comes further out or draws back (x)', 0, 2, .01, (O.anim || {}).restless ?? 1, true);
    p('Restless is for every moray in the sea (each den may have its own, in Behaviours); here at the spot it stays out as you set it with W and S. Double-click a slider to reset it. All of these are in its spec (Export).');
  }
  function buildLook() {
    const b = $('fe-look'); b.textContent = '';
    if (BC && BC.lookSpec) { specLook(b); return; }
    if (BC) {
      const SHLK = BC.look, h = document.createElement('h4'); h.textContent = 'Body and fins'; b.append(h);
      (BC.lookAt ? LOOKS.filter(([k]) => k === 'bright' || k === 'sat') : LOOKS).forEach(([k, name, a, z, d]) => {
        const r = document.createElement('label'), i = document.createElement('input'), o = document.createElement('output');
        i.type = 'range'; i.min = a; i.max = z; i.step = .01; i.value = SHLK[k]; o.textContent = (+SHLK[k]).toFixed(2);
        i.oninput = () => { SHLK[k] = +i.value; o.textContent = (+i.value).toFixed(2); pushED(); };
        i.ondblclick = () => { i.value = d; i.oninput(); };
        r.append(name, i, o); b.append(r);
      });
      const p = document.createElement('p'); p.className = 'n'; p.textContent = 'Double-click a slider to reset it. These are added after the creature\'s colours (in the studio only): Export gives them as a line to add to fsBig.'; b.append(p);
      return;
    }
    const L = lookOf(SP[sel]);
    LOOKG.forEach(g => {
      const h = document.createElement('h4'); h.textContent = { body: 'Body', fins: 'Fins', eye: 'Eye', strokes: 'Strokes (painted lines on the body)' }[g]; b.append(h);
      LOOKK.forEach(([k, name, a, z]) => {
        const r = document.createElement('label'), i = document.createElement('input'), o = document.createElement('output');
        i.type = 'range'; i.min = a; i.max = z; i.step = .01; i.value = L[g][k]; o.textContent = (+L[g][k]).toFixed(2);
        i.oninput = () => { L[g][k] = +i.value; o.textContent = (+i.value).toFixed(2); pushED(); };
        i.ondblclick = () => { const d = LOOKK.find(q => q[0] === k)[4]; i.value = d; i.oninput(); };
        r.append(name, i, o); b.append(r);
      });
    });
    { // the filth: the wear and dirt over its colours (rfFilth)
      const h = document.createElement('h4'); h.textContent = 'Filth (wear and dirt over the colours)'; b.append(h);
      const F = L.filth;
      FILK.forEach(([k, name, a, z, st]) => {
        const r = document.createElement('label'), i = document.createElement('input'), o = document.createElement('output'), nm = document.createElement('span');
        const show = (v) => { o.textContent = (+v).toFixed(2); nm.textContent = k === 'type' ? `Map: ${filName(+v)}` : name; };
        i.type = 'range'; i.min = a; i.max = z; i.step = st; i.value = F[k]; show(F[k]);
        i.oninput = () => { F[k] = +i.value; show(i.value); pushED(); };
        i.ondblclick = () => { i.value = RF_FILTH_D[k]; i.oninput(); };
        r.append(nm, i, o); b.append(r);
      });
      const p = document.createElement('p'); p.className = 'n'; p.textContent = 'Map: 0 blotches, 1 speckles, 2 chaotic spots, 3 scratches, 4 all four (in between: the two blended). Wavy edges: how ragged the patches are; relief: how bumpy the skin. Grime .. wear: darker dirt (-1) or paler worn patches (+1). Each fish gets its own pattern, each side its own; with Variation its amount differs too.'; b.append(p);
    }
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
  // (the fish editor's creatures and their individuals in BIV: [key, who (when one entry has two), default length (m)])
  const BIVED = { blacktip: [['shark', 'blacktip', 3.8], ['grey', 'grey reef shark', 5.5]], dragonfish: [['dragonfish', '', 0.575]], marlin: [['marlin', '', 3.4]],
    humpback: [['humpback', '', 13]], dolphin: [['dolphin', '', 1.95]], manta: [['manta', '', 3.8]], sardine: [['sardine', '', 0.285]] };
  function exportText() {
    if (BC) {
      const C = BC, S = C.spec, out = [`// ${C.name}: changes from the fish editor.`];
      for (const [key] of BIVED[C.id] || []) if (BIV[key].size !== 1 || BIV[key].vary !== 1) out.push(`// its individuals (size: x its default length; vary: 0 all alike, 1 the default). In source/src/shaders.js, const BIV: ${key}: ${js(BIV[key])},`);
      const ch = Object.keys(S).filter((k) => JSON.stringify(S[k]) !== JSON.stringify(C.orig[k]));
      out.push(ch.length ? `// shape changed: ${ch.join(', ')}. In ${C.specFile}: ${C.specName}${C.specNote ? ' (' + C.specNote + ')' : ''}\nconst ${C.specName} = {\n${Object.keys(S).map((k) => `  ${k}: ${C.specKey ? C.specKey(k) || js(S[k]) : js(S[k])},`).join('\n')}\n};` : '// shape: unchanged');
      out.push(lookOn(C) ? (C.own ? `// look: in ${C.cutFile}, ${C.own.fs || 'fsDolphin'}, replace "${C.own.lookAt.trim()}" with:\n${lookText(C)}` : C.lookAt ? `// look: add to ${C.lookFn || 'fsManta'} in source/src/shaders.js, just after "${C.lookAt.trim()}":\n${lookText(C)}` : `// look: add to fsBig in source/src/shaders.js, just before "let E = sunE(i.wp.y, z) * min(lt + .3, 1.);":\n${lookText(C)}`) : '// look: unchanged');
      if (C.consts && C.consts(C.spec) !== C.consts(C.orig)) out.push(`// ---- the shader's constants written from the shape (in ${C.cutFile}; normally made from ${C.specName} by the build) ----\n${C.consts(C.spec)}`);
      const w = baked();
      out.push(w !== C.W0 ? `// ---- shader: in ${C.cutFile}, replace ${C.cutNote} with ----\n${w}` : '// shader: unchanged');
      return out.join('\n');
    }
    const s = SP[sel], o = ORIG[sel], out = [`// ${s.name} (${s.id}): changes from the fish editor. Replace these fields in source/src/reef/species/NN_<name>.js (its wgsl: the whole shader).`];
    const g = clone(s.geo), go = o.geo, nrm = (k, v) => JSON.stringify(['top', 'bot', 'wid'].includes(k) && Array.isArray(v) ? v.slice().sort((a, b) => a[0] - b[0]) : v), ch = Object.keys({ ...g, ...go }).filter(k => nrm(k, g[k]) !== nrm(k, go[k]));
    out.push(ch.length ? `// geometry changed: ${ch.join(', ')}\ngeo: {\n${Object.keys(g).map(k => `  ${k}: ${js(g[k])},`).join('\n')}\n},` : '// geometry: unchanged');
    if (JSON.stringify(s.swim) !== JSON.stringify(o.swim)) out.push(`swim: ${js(s.swim)},`);
    if ((s.bold || 0) !== o.bold) out.push(`// how bold (0 flees everything, 1 hardly reacts: to you fully, to sharks past 0.5)\nbold: ${s.bold || 0},`);
    if (JSON.stringify(s.indiv) !== JSON.stringify(o.indiv)) out.push(`// its individuals: size (x the old), vary (0 all alike, 1 the default)\nindiv: ${js(s.indiv)},`);
    const L = lookOf(s), lk = {};
    LOOKG.forEach(gn => { if (gn !== 'strokes') LOOKK.forEach(([k, , , , d]) => { if (Math.abs(L[gn][k] - d) > 1e-4) (lk[gn] = lk[gn] || {})[k] = L[gn][k]; }); });
    if (LOOKK.some(([k]) => Math.abs(L.strokes[k] - L.body[k]) > 1e-4)) lk.strokes = { ...L.strokes }; // (the strokes' look, whole, when it is not the body's)
    { const fl = {}; FILK.forEach(([k]) => { if (Math.abs(L.filth[k] - RF_FILTH_D[k]) > 1e-4) fl[k] = L.filth[k]; }); if (Object.keys(fl).length) lk.filth = fl; } // (the filth: what differs from RF_FILTH_D)
    out.push(Object.keys(lk).length ? `// look (needs RF_LOOK, in the integration since the editor)\nlook: ${js(lk)},` : '// look: unchanged');
    const w = baked();
    out.push(w !== o.wgsl ? `// ---- shader (the entry's wgsl, whole) ----\n${w}` : '// shader: unchanged');
    return out.join('\n');
  }
  $('fe-export').onclick = () => ($('fe-out').value = exportText());
  $('fe-copy').onclick = async () => { $('fe-out').value = exportText(); try { await navigator.clipboard.writeText($('fe-out').value); say('Changes copied.'); } catch { $('fe-out').select(); say('Copy blocked by the browser: the text is selected, press Ctrl+C.'); } };  // ---------------- the creature file: the whole species, for the simulation and the LLM that adds it ----------------
  function creatureFile() {
    if (BC) {
      const C = BC;
      return {
        format: 'atoll-creature', version: 1, kind: 'big-creature', id: C.id, name: C.name, made: new Date().toISOString(),
        engine: `Atoll: Outer reef, creature-editor (big creatures: ${C.specFile}, ${C.cutFile})`,
        howToAdd: [...C.about,
          `spec: replaces ${C.specName} in ${C.specFile}${C.specNote ? ' (' + C.specNote + ')' : ''}.`,
          `shader.text: replaces, in ${C.cutFile}, ${C.cutNote}. look: if not all 1, the line in lookLine goes ${C.lookAt ? `just after "${C.lookAt.trim()}" in ${C.lookFn || 'fsManta'}` : 'just before "let E = sunE(i.wp.y, z) * min(lt + .3, 1.);" in fsBig'} (source/src/shaders.js).`,
          'Then run npm run build in source/.'],
        spec: clone(C.spec), shader: { file: C.cutFile, where: C.cutNote, text: baked() },
        look: { ...C.look }, lookLine: lookText(C), lookWhere: C.lookAt ? `in ${C.lookFn || 'fsManta'}, just after "${C.lookAt.trim()}"` : C.own ? `in ${C.own.fs || 'fsDolphin'}, replacing "${C.own.lookAt.trim()}"` : 'in fsBig, just before "let E = sunE(i.wp.y, z) * min(lt + .3, 1.);"',
        ...(C.consts && C.consts(C.spec) !== C.consts(C.orig) ? { shaderConsts: C.consts(C.spec) } : {}),
      };
    }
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
    if (BC) {
      const C = BC; if (!confirm(`Undo every edit of the ${C.short.toLowerCase()}?`)) return;
      for (const k in C.orig) C.spec[k] = clone(C.orig[k]); C.W = C.W0; Object.assign(C.look, { gloss: 1, sheen: 1, metal: 1, bright: 1, sat: 1 }); touched = false; BC = null; selectBig(C); return;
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
    for (const C of BIGS) { const o = document.createElement('option'); o.value = 'big:' + C.id; o.textContent = C.name; g2.append(o); }
    for (const n of BIGS_NEXT) { const o = document.createElement('option'); o.disabled = true; o.textContent = n + ' (next)'; g2.append(o); }
  }
  spSel.onchange = () => (spSel.value.startsWith('big:') ? selectBig(BIGS.find((C) => 'big:' + C.id === spSel.value)) : select(+spSel.value));
  function selectBig(C) {
    leave(); mode = 'big'; BC = C; spSel.value = 'big:' + C.id;
    cols = scan(C.W); undo = []; SV.s = TV.s = FV.s = 0; selS.clear(); selV = null; curSt = null; op = null;
    if (!stu) studioOn(true); studioPick(C.stK);
    remesh(); buildNums(); buildCols(); buildLook(); pushED(); refreshCode(); redraw(); compile();
    say(`${C.say} Compiling...`);
  }
  const selectShark = () => selectBig(BIGS[0]);
  function select(k) {
    leave(); mode = 'reef'; BC = null;
    sel = k; spSel.value = k; lipsRead(k); eyeRead(k); gillRead(k); stkRead(k); curStk = SP[k].geo.strokes ? 0 : -1; stkUI(); cols = scan(SP[k].wgsl); undo = []; SV.s = TV.s = FV.s = 0; selS.clear(); selV = null; curSt = null; op = null;
    studioReef(k);
    remesh(); buildNums(); buildCols(); buildLook(); pushED(); refreshCode(); redraw(); compile();
    const b = SP[k].beh; say(`${SP[k].name}: ${Math.round(b.size[0] * 100)}-${Math.round(b.size[1] * 100)} cm. Compiling...`);
  }
  $('fe-fit').onclick = () => { stOff = 0; stY = -12; stD = BC ? BC.len * 1.5 + 0.8 : reefL(sel) * 2.4 + 0.25; VIEWS.forEach((P) => (P.s = 0)); redraw(); };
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
  SX.onShow('editor', () => { if (!started) { started = true; select(0); } else { if (!stu) studioOn(true); if (BC) studioPick(BC.stK); else studioReef(sel); redraw(); } });
  self.FEDEV = { handles, frontHandles, SV, FV, TV, toS, geo: () => geoObj(), sel: () => selS, select, selectShark, selectBig, BIGS: () => BIGS, mode: () => mode, creatureFile, compile: () => compile(), after: () => afterShape(true), wgsl: () => (BC ? BC.W : SP[sel].wgsl) }; // (for tests)
}
