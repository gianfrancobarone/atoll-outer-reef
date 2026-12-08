// ---------------------------------------------------------------- the studio's tools (studio.html only)
// The studio page puts three tools round the scene: the creature editor, the creature viewer and the sound editor. The
// scene itself is the game's, drawn in the left part of the page (the canvas moved into #sxv); the tools are in the panel
// on the right, one tab each; the editor adds its side / front / top views under the scene. Every bar between the parts
// can be dragged (double-click: back to its size); the sizes are kept for the next visit.
// Each file of src/studio/ is one block, so its names stay its own; they use the game's names (main.js) freely.
const SX = (() => {
  const css = document.createElement('style');
  css.textContent = `
#sx [hidden] { display: none !important; }
#sx button { display: inline-block; gap: 0; box-shadow: none; text-transform: none; letter-spacing: 0; transform: none; filter: none; transition: none; font: 12px system-ui, sans-serif; border-radius: 4px; }
#sx button:hover, #sx button:active { transform: none; filter: none; }
#sx:not(.help) #sxv #dv { display: none !important; }
#sx { position: fixed; inset: 0; display: grid; grid-template-columns: minmax(240px, 1fr) 6px var(--sxw, 460px); font: 13px/1.4 system-ui, sans-serif; color: #dfe9ee; user-select: none; }
#sxl { display: grid; grid-template-rows: minmax(120px, 1fr) 0 0; min-width: 0; min-height: 0; }
#sx.ed #sxl { grid-template-rows: minmax(120px, 1fr) 6px var(--sxh, 34vh); }
#sxv { position: relative; min-height: 0; overflow: hidden; }
#sxv canvas { position: absolute; inset: 0; width: 100%; height: 100%; filter: none !important; transform: none !important; }
#sx2 { display: none; min-height: 0; }
#sx.ed #sx2 { display: block; }
#sxp { display: flex; flex-direction: column; min-height: 0; background: #071722; border-left: 1px solid #1d3442; }
#sxt { display: flex; border-bottom: 1px solid #1d3442; }
#sxt button { flex: 1; background: none; border: 0; color: #9fb6c2; padding: 10px 0; cursor: pointer; font: 600 13px system-ui; border-bottom: 2px solid transparent; }
#sxt button.on { color: #fff; border-bottom-color: #4fb3e8; }
.sxtab { display: flex; flex-direction: column; flex: 1; min-height: 0; }
.sxtab[hidden] { display: none; }
.sxg { background: #132a36; touch-action: none; }
.sxg:hover, .sxg.on { background: #2f6d8c; }
#sxg0 { cursor: col-resize; } #sxg1 { cursor: row-resize; }
#sx button.b { background: #173445; color: #e6f4fb; border: 1px solid #2f5d75; border-radius: 4px; padding: 4px 9px; cursor: pointer; margin: 3px 4px 3px 0; font: 12px system-ui; }
#sx button.b:hover { background: #1f4760; } #sx button.b.on { background: #19c3d6; color: #03222d; border-color: #19c3d6; }
#sx button.b:disabled { opacity: .4; cursor: default; }
#sx h4 { margin: 12px 0 6px; color: #8fd0f0; font-size: 12px; text-transform: uppercase; letter-spacing: .05em; }
#sx p.n { color: #9fb6c2; font-size: 12px; margin: 4px 0 8px; }
#sx select { background: #10232e; color: #dfe9ee; border: 1px solid #2a4a5c; border-radius: 4px; padding: 5px; font: 13px system-ui; }
#sx input[type=number], #sx input[type=text] { background: #10232e; color: #dfe9ee; border: 1px solid #2a4a5c; border-radius: 3px; padding: 2px 4px; width: 100%; font: 12px system-ui; }
#sx textarea { width: 100%; background: #061016; color: #d7e6ee; border: 1px solid #2a4a5c; border-radius: 4px; font: 12px/1.45 ui-monospace, Consolas, monospace; padding: 8px; resize: vertical; user-select: text; box-sizing: border-box; }
#sx label.r { display: grid; grid-template-columns: 150px 1fr 52px; gap: 6px; align-items: center; margin: 3px 0; font-size: 12px; }
#sx .scroll { overflow: auto; padding: 10px 12px; flex: 1; min-height: 0; }
#sx .bar { padding: 8px 12px; border-bottom: 1px solid #1d3442; display: flex; flex-wrap: wrap; gap: 4px; align-items: center; }
#sxv #dv { left: .6em; top: .6em; bottom: auto; font-size: 11px; pointer-events: none; }
#sxs { position: absolute; right: 8px; bottom: 6px; font: 11px ui-monospace, monospace; color: #9fb6c2; pointer-events: none; text-shadow: 0 1px 2px #000; }
`;
  document.head.append(css);
  const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const k in attrs) k === 'class' ? (e.className = attrs[k]) : k.startsWith('on') ? (e[k] = attrs[k]) : e.setAttribute(k, attrs[k]); e.append(...kids); return e; };
  const root = el('div', { id: 'sx' }), left = el('div', { id: 'sxl' }), view = el('div', { id: 'sxv' }), g1 = el('div', { id: 'sxg1', class: 'sxg' }), two = el('div', { id: 'sx2' });
  const g0 = el('div', { id: 'sxg0', class: 'sxg' }), panel = el('div', { id: 'sxp' }), tabs = el('div', { id: 'sxt' }), stat = el('div', { id: 'sxs' });
  left.append(view, g1, two); root.append(left, g0, panel); panel.append(tabs); view.append(stat);
  document.body.append(root);
  // the scene, its developer panel and its corner buttons go into the left part
  view.prepend(canvas); for (const id of ['dv', 'o', 't', 'i']) { const e = document.getElementById(id); if (e) view.append(e); }
  const T = {};
  const tab = (id, name) => {
    const b = el('button', { onclick: () => show(id) }, name), p = el('div', { class: 'sxtab', id: 'sx-' + id });
    tabs.append(b); panel.append(p); T[id] = { b, p, on: [] }; if (cur && cur !== id) p.hidden = true; return p; // (a tab made after one was shown: hidden till picked)
  };
  let cur = null;
  const show = (id) => {
    cur = id; for (const k in T) { T[k].b.classList.toggle('on', k === id); T[k].p.hidden = k !== id; }
    root.classList.toggle('ed', id === 'editor' || id === 'behav'); root.dataset.tab = id;
    for (const f of T[id].on) f();
    try { localStorage.atollStudioTab = id; } catch {}
  };
  // the bars: [element, css variable, axis, grows when dragged (+1 right / down), min, max]
  const DEF = { sxw: '460px', sxh: '34vh' };
  try { const s = JSON.parse(localStorage.atollStudioLayout || '{}'); for (const k in DEF) if (s[k]) root.style.setProperty('--' + k, s[k]); } catch {}
  const px = (k) => { const v = getComputedStyle(root).getPropertyValue('--' + k).trim() || DEF[k]; return parseFloat(v) * (v.endsWith('vh') ? innerHeight / 100 : 1); };
  for (const [g, k, ax, sg, lo, hi] of [[g0, 'sxw', 'x', -1, 300, () => innerWidth - 260], [g1, 'sxh', 'y', -1, 90, () => innerHeight - 160]]) {
    let st = null;
    g.addEventListener('pointerdown', (e) => { st = { p: ax === 'x' ? e.clientX : e.clientY, v: px(k) }; g.classList.add('on'); g.setPointerCapture(e.pointerId); e.preventDefault(); });
    g.addEventListener('pointermove', (e) => { if (!st) return; const d = (ax === 'x' ? e.clientX : e.clientY) - st.p; root.style.setProperty('--' + k, Math.round(Math.max(lo, Math.min(hi(), st.v + sg * d))) + 'px'); SX.resized(); });
    g.addEventListener('pointerup', () => { if (!st) return; st = null; g.classList.remove('on'); save(); SX.resized(); });
    g.addEventListener('dblclick', () => { root.style.removeProperty('--' + k); save(); SX.resized(); });
  }
  const save = () => { try { const o = {}; for (const k in DEF) { const v = root.style.getPropertyValue('--' + k); if (v) o[k] = v; } localStorage.atollStudioLayout = JSON.stringify(o); } catch {} };
  // Out of the studio spot (swimming freely, the viewer's schools): Esc, or the mouse let go, only frees the mouse; the
  // scene stays sharp and live (no menu, no blur), so what the panel changes shows at once. Click the scene to swim again.
  document.addEventListener('keydown', (e) => { if (e.code === 'Escape' && !e.target.closest('input, textarea, select')) { e.stopPropagation(); if (document.pointerLockElement) document.exitPointerLock(); } }, true);
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && menu) ui(false); });
  return { el, root, view, two, panel, tab, show, T, stat, cur: () => cur, resized: () => {}, onShow: (id, f) => T[id].on.push(f) };
})();
