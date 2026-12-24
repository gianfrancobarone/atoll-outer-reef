// ============================================================================
// renderer, camera and input
// ============================================================================
const $ = (id) => document.getElementById(id);
const canvas = $('c'), info = $('i'), dv = $('dv'), body = document.body;
// a phone held upright gets the page turned on its side (see template.html)
const rot = matchMedia('(orientation:portrait) and (pointer:coarse)');
// loading bar: each stage glides it to `to` (the share done) over ~`ms` on the compositor, so it moves while this
// thread is busy
let loaded = 0, dead; // dead: the graphics device was lost
const say = (m, to, ms) => {
  if (!dead) $('s').textContent = m;
  const a = $('b').animate({ transform: [`scaleX(${loaded})`, `scaleX(${to})`] }, { duration: ms, fill: 'forwards', easing: 'cubic-bezier(.3,.5,.5,1)' });
  loaded = to;
  // go on once the animation runs: one not started before the thread gets busy stays stuck (timer: hidden tabs)
  return new Promise((r) => { a.ready.then(() => setTimeout(r)); setTimeout(r, document.hidden ? 0 : 1e3); });
};
const fail = (m) => { throw new Error(m, { cause: 1 }); }; // cause marks a message that is shown as it is
if (!navigator.gpu) fail('This scene needs WebGPU. Try a current Chrome or Edge.');
const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
if (!adapter) fail('No WebGPU adapter found.');
$('w').hidden = !!navigator.userAgentData; // only Chromium-based browsers have it
const hasTS = adapter.features.has('timestamp-query');
const device = await adapter.requestDevice({ requiredFeatures: hasTS ? ['timestamp-query'] : [] });
device.addEventListener('uncapturederror', (e) => console.error('GPU: ' + e.error.message));
// out of memory or a GPU timeout: reload a level lower, or on Low say what happened
device.lost.then((l) => {
  if (l.reason === 'destroyed') return; // the page is closing
  if (LV < 2) { keep('abyssal', ULT ? 0 : LV + 1); location.reload(); }
  dead = body.className = 'l e'; $('s').textContent = 'The graphics device was lost. Reload the page to try again.';
});
const ctx = canvas.getContext('webgpu'), FMT = navigator.gpu.getPreferredCanvasFormat();
const Q = device.queue, HDR = 'rgba16float', DEPTH = 'depth32float';
const TU = GPUTextureUsage, BU = GPUBufferUsage, SS = GPUShaderStage;

const mod = (code) => device.createShaderModule({ code });
const buf = (data, usage) => { const b = device.createBuffer({ size: (data.byteLength + 3) & ~3, usage: usage | BU.COPY_DST }); Q.writeBuffer(b, 0, data.buffer || data, data.byteOffset || 0, data.byteLength); return b; };
const tex = (w, h, format, usage, o = {}) => device.createTexture({ size: [w, h, o.d || 1], format, usage, mipLevelCount: o.mips || 1, sampleCount: o.samples || 1, dimension: o.d ? '3d' : '2d' });

// ---------------------------------------------------------------- static resources
const sRep = device.createSampler({ addressModeU: 'repeat', addressModeV: 'repeat', magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', maxAnisotropy: LV > 1 ? 1 : 8 });
const sClamp = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
const sCmp = device.createSampler({ compare: 'less-equal', magFilter: 'linear', minFilter: 'linear' });
const tShadow = tex(SHADOW, SHADOW, DEPTH, TU.RENDER_ATTACHMENT | TU.TEXTURE_BINDING);
const tDummy = tex(1, 1, DEPTH, TU.RENDER_ATTACHMENT | TU.TEXTURE_BINDING);
const tWater = tex(WATER, WATER, HDR, TU.RENDER_ATTACHMENT | TU.TEXTURE_BINDING, { mips: 5 });
const tDetail = tex(1024, 1024, 'rgba8unorm', TU.RENDER_ATTACHMENT | TU.TEXTURE_BINDING, { mips: 11 });
const tVol = tex(NX / 2, NY / 2, 'rg8unorm', TU.TEXTURE_BINDING | TU.COPY_DST, { d: NZ / 2 });
const tMap = tex(512, 512, 'rgba8unorm', TU.TEXTURE_BINDING | TU.COPY_DST);
const tCloud = tex(CLW, CLH, HDR, TU.RENDER_ATTACHMENT | TU.TEXTURE_BINDING);

// the uniforms (struct G in shaders.js): 60 floats of camera, sun and settings, 8 of torch, 12 per big swimmer
const SCO = 68 + BIGS.length * 12, DVO = SCO + 8, MTO = DVO + 8, WKO = MTO + 24, SPO = WKO + 248, BTO = SPO + 768, RLO = BTO + 48, DNO = RLO + 16, WHO = DNO + 260, PKO = WHO + 16, UBN = PKO + PKN * 4, UB = new Float32Array(UBN), UBS = new Float32Array(UBN); // SCO: the sardine school
const ubo = device.createBuffer({ size: UBN * 4, usage: BU.UNIFORM | BU.COPY_DST }), uboS = device.createBuffer({ size: UBN * 4, usage: BU.UNIFORM | BU.COPY_DST });
const WT = new Float32Array(4), uboW = device.createBuffer({ size: 16, usage: BU.UNIFORM | BU.COPY_DST });

const VF = SS.VERTEX | SS.FRAGMENT;
const bgl0 = device.createBindGroupLayout({ entries: [
  { binding: 0, visibility: VF, buffer: {} },
  { binding: 1, visibility: VF, sampler: {} }, { binding: 2, visibility: VF, sampler: {} }, { binding: 3, visibility: VF, sampler: { type: 'comparison' } },
  { binding: 4, visibility: VF, texture: { sampleType: 'depth' } },
  { binding: 5, visibility: VF, texture: {} }, { binding: 6, visibility: VF, texture: {} },
  { binding: 7, visibility: VF, texture: { viewDimension: '3d' } }, { binding: 8, visibility: VF, texture: {} }, { binding: 9, visibility: VF, texture: {} },
  { binding: 10, visibility: VF, texture: {} }, { binding: 11, visibility: VF, texture: { sampleType: 'unfilterable-float' } },
  { binding: 12, visibility: VF, texture: {} },
  ...(self.STUDIO ? [{ binding: 13, visibility: VF, buffer: {} }] : [])] }); // (13: the studio's creature editor, its live values)
// (binding 13, the studio only: the creature editor's live values, 160 vec4: the edited species' look, eye, colours)
const EDB = self.STUDIO ? device.createBuffer({ size: 160 * 16, usage: BU.UNIFORM | BU.COPY_DST }) : null;
// (binding 10: the mirror's picture, the reef seen in the underside of the surface: Ultra only)
const tPrev0 = tex(1, 1, HDR, TU.TEXTURE_BINDING);
// (binding 11: the real stars by night, stars.js; by day nothing)
const tStar = (() => {
  const S = NIGHT ? starTable() : { T: new Float32Array(4), w: 1, h: 1 };
  const t = device.createTexture({ size: [S.w, S.h], format: 'rgba32float', usage: TU.TEXTURE_BINDING | TU.COPY_DST });
  Q.writeTexture({ texture: t }, S.T, { bytesPerRow: S.w * 16 }, [S.w, S.h]); return t;
})();
// (binding 12: the moon's face by night, stars.js; by day nothing)
const tMoon = device.createTexture({ size: NIGHT ? [256, 256] : [1, 1], format: 'rgba8unorm', usage: TU.TEXTURE_BINDING | TU.COPY_DST | TU.RENDER_ATTACHMENT });
if (NIGHT) {
  const im = await createImageBitmap(new Blob([Uint8Array.from(atob(MOON_JPG), (c) => c.charCodeAt(0))], { type: 'image/jpeg' }));
  Q.copyExternalImageToTexture({ source: im }, { texture: tMoon }, [256, 256]);
}
const mkBG0 = (u, sh, pv = tPrev0) => device.createBindGroup({ layout: bgl0, entries: [
  { binding: 0, resource: { buffer: u } }, { binding: 1, resource: sRep }, { binding: 2, resource: sClamp }, { binding: 3, resource: sCmp },
  { binding: 4, resource: sh.createView() }, { binding: 5, resource: tWater.createView() }, { binding: 6, resource: tDetail.createView() },
  { binding: 7, resource: tVol.createView() }, { binding: 8, resource: tMap.createView() }, { binding: 9, resource: tCloud.createView() },
  { binding: 10, resource: pv.createView() }, { binding: 11, resource: tStar.createView() }, { binding: 12, resource: tMoon.createView() },
  ...(EDB ? [{ binding: 13, resource: { buffer: EDB } }] : [])] });
let bg0 = mkBG0(ubo, tShadow), bg0s = mkBG0(uboS, tDummy);
// the mirror (Ultra): the scene drawn again, at half size, from the camera's reflection in the plane of the surface
// (its own uniforms, uboM: the view flipped upside down, the camera at its reflection; mis.w = 1 tells the shaders)
const uboM = ULT ? device.createBuffer({ size: UBN * 4, usage: BU.UNIFORM | BU.COPY_DST }) : null, UBM = ULT ? new Float32Array(UBN) : null;
const bgM = ULT ? mkBG0(uboM, tShadow) : null;
let passMir = null, MW = 2, MH = 2;
const pl0 = device.createPipelineLayout({ bindGroupLayouts: [bgl0] });

const bglBlit = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: SS.FRAGMENT, texture: {} }, { binding: 1, visibility: SS.FRAGMENT, sampler: {} }] });
const plBlit = device.createPipelineLayout({ bindGroupLayouts: [bglBlit] });
const mBlit = mod(W_BLIT);
const blitPipe = (entry, format, add) => device.createRenderPipeline({ layout: plBlit, vertex: { module: mBlit, entryPoint: 'vs' },
  fragment: { module: mBlit, entryPoint: entry, targets: [{ format, blend: add ? { color: { srcFactor: 'one', dstFactor: 'one' }, alpha: { srcFactor: 'one', dstFactor: 'one' } } : undefined }] } });
const pMip8 = blitPipe('fsMip', 'rgba8unorm'), pMip16 = blitPipe('fsMip', HDR), pDown0 = blitPipe('fsDown0', HDR), pDown = blitPipe('fsDown', HDR), pUp = blitPipe('fsUp', HDR, true);
const blitBG = (view) => device.createBindGroup({ layout: bglBlit, entries: [{ binding: 0, resource: view }, { binding: 1, resource: sClamp }] });
const colorAtt = (view, clear) => ({ view, loadOp: clear ? 'clear' : 'load', storeOp: 'store', clearValue: [0, 0, 0, 0] });

// vertex layouts
const A = (shaderLocation, offset, format) => ({ shaderLocation, offset, format });
const vbSolid = { arrayStride: 16, attributes: [A(0, 0, 'float32x3'), A(1, 12, 'snorm8x4')] };
const ibSolid = { arrayStride: 48, stepMode: 'instance', attributes: [A(2, 0, 'float32x4'), A(3, 16, 'float32x4'), A(4, 32, 'float32x4')] };
const ibLeaf = { arrayStride: 36, stepMode: 'instance', attributes: [A(0, 0, 'float32x4'), A(1, 16, 'float32x4'), A(2, 32, 'unorm8x4')] };
const ibAnim = { arrayStride: 32, stepMode: 'instance', attributes: [A(2, 0, 'float32x4'), A(3, 16, 'float32x4')] };
const ibBub = { arrayStride: 32, stepMode: 'instance', attributes: [A(0, 0, 'float32x4'), A(1, 16, 'float32x4')] };
const ibSnow = { arrayStride: 16, stepMode: 'instance', attributes: [A(0, 0, 'float32x4')] };

const scenePipe = (m, vsE, fsE, buffers, o = {}) => device.createRenderPipeline({ layout: pl0,
  vertex: { module: m, entryPoint: vsE, buffers, constants: o.constants },
  fragment: { module: m, entryPoint: fsE, targets: [{ format: HDR, blend: o.blend }], constants: o.fconstants },
  primitive: { topology: o.strip ? 'triangle-strip' : 'triangle-list', cullMode: o.cull || 'none' },
  depthStencil: { format: DEPTH, depthWriteEnabled: !o.blend, depthCompare: 'greater' }, multisample: { count: AA, alphaToCoverageEnabled: !!o.a2c && AA > 1 } });
const shadowPipe = (m, vsE, buffers, o = {}) => device.createRenderPipeline({ layout: pl0,
  vertex: { module: m, entryPoint: vsE, buffers, constants: o.constants },
  primitive: { topology: o.strip ? 'triangle-strip' : 'triangle-list', cullMode: o.cull || 'none' },
  depthStencil: { format: DEPTH, depthWriteEnabled: true, depthCompare: 'less', depthBias: o.nobias ? 0 : 2, depthBiasSlopeScale: o.nobias ? 0 : 1.5 } });

await say('Compiling shaders…', 0.05, 300);
const pDecal = scenePipe(mod(W_DECAL), 'vs', 'fs', [{ arrayStride: 48, stepMode: 'instance', attributes: [A(2, 0, 'float32x4')] }], { blend: { color: { srcFactor: 'dst', dstFactor: 'zero' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } } });
const mSand = mod(W_SAND), pSand = scenePipe(mSand, 'vs', 'fs', []), SANDN = (LV > 1 ? 96 : 160) ** 2 * 6;
// the pinnacle out at sea (pinnacle.js; PIN.on false: none): its mesh, drawn by the terrain's pipeline as bare rock
// (material 2), with its own one instance (in place, scale 1, not turned)
let PINM = [];
if (PIN.on) {
  // (its grids of how far inside the rock, from the GPU, as the reef's own: pinnacle.js; one mesh each)
  const p = device.createComputePipeline({ layout: 'auto', compute: { module: mod(pinDensWGSL()), entryPoint: 'main' } });
  for (let k = 0; k < PIN_G.length; k++) {
    const G = PIN_G[k], size = G.NU * G.NY * G.NV * 4, u = new ArrayBuffer(32);
    new Uint32Array(u, 0, 4).set([G.NU, G.NY, G.NV, k]); new Float32Array(u, 16, 4).set([G.U0, G.Y0, G.V0, G.VS]);
    const bu = buf(new Uint8Array(u), BU.UNIFORM);
    const bd = device.createBuffer({ size, usage: BU.STORAGE | BU.COPY_SRC }), br = device.createBuffer({ size, usage: BU.MAP_READ | BU.COPY_DST });
    const bg = device.createBindGroup({ layout: p.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: bu } }, { binding: 1, resource: { buffer: bd } }] });
    const e = device.createCommandEncoder(), c = e.beginComputePass();
    c.setPipeline(p); c.setBindGroup(0, bg); c.dispatchWorkgroups(Math.ceil(G.NU / 4), Math.ceil(G.NY / 4), Math.ceil(G.NV / 4)); c.end();
    e.copyBufferToBuffer(bd, 0, br, 0, size); Q.submit([e.finish()]);
    await br.mapAsync(GPUMapMode.READ);
    const M = buildPinnacle(new Float32Array(br.getMappedRange().slice(0)), G); br.unmap(); br.destroy(); bd.destroy();
    M.vbuf = buf(new Uint8Array(M.vb), BU.VERTEX); M.ibuf = buf(M.ib, BU.INDEX); PINM.push(M);
  }
}
const ibPinI = PIN.on ? buf(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 2, 0.37, 1, 0]), BU.VERTEX) : null;
const mSolid = mod(W_SOLID), mLeaf = mod(W_LEAF), mAnim = mod(W_ANIM), mSurf = mod(W_SURF), mSpr = mod(W_SPR);
const pTerrain = scenePipe(mSolid, 'vs', 'fs', [vbSolid, ibSolid], { cull: 'back' }), pTerrainM = ULT ? scenePipe(mSolid, 'vs', 'fs', [vbSolid, ibSolid], { cull: 'front' }) : null; // (M: in the mirror, the faces turn the other way)
const pSolid = scenePipe(mSolid, 'vs', 'fs', [vbSolid, ibSolid]);
// the corals' and the massive corals' two versions blended over a band of distances (High, Ultra: shaders.js W_SOLID,
// LODM): [detailed, fading out; simpler, fading in] for each band. BLENDC: the branching corals' band (m), BLENDK: the
// massive corals' (in place of the switch at 40 m)
const BLENDC = [10, 14], BLENDK = [36, 44];
const lodPipes = (b) => [1, 2].map((md) => { const c = { LODM: md, LODA: b[0], LODB: b[1] }; return scenePipe(mSolid, 'vs', 'fsL', [vbSolid, ibSolid], { constants: c, fconstants: c }); });
const [pSolidCN, pSolidCF] = LV ? [pSolid, pSolid] : lodPipes(BLENDC), [pSolidKN, pSolidKF] = LV ? [pSolid, pSolid] : lodPipes(BLENDK);
const pLeaf = scenePipe(mLeaf, 'vs', 'fs', [ibLeaf], { strip: true, constants: { ROWS: 9 } });
const pLeaf5 = scenePipe(mLeaf, 'vs', 'fs', [ibLeaf], { strip: true, constants: { ROWS: 5 } });
const pLeafS = scenePipe(mLeaf, 'vs', 'fs', [ibLeaf], { strip: true, constants: { ROWS: 3, FAR: 70 } });
const pLeafF = scenePipe(mLeaf, 'vs', 'fs', [ibLeaf], { strip: true, constants: { ROWS: 3 } });
const pFish = scenePipe(mAnim, 'vsFish', 'fsFish', [vbSolid, ibAnim]);
let pManta = scenePipe(mAnim, 'vsManta', 'fsManta', [vbSolid, ibAnim]); // (let: the studio's editor swaps it)
// (alpha to coverage: a fragment's alpha decides how many of a pixel's samples it covers, so the marlin's thin fins
// let what is behind them through, without sorting; with no multisampling they are simply opaque)
let pBig = scenePipe(mAnim, 'vsBig', 'fsBig', [vbSolid], { a2c: true }); // (let: the studio's editor swaps these for new ones as you edit a big creature)
let pShark = scenePipe(mAnim, 'vsShark', 'fsBig', [vbSolid, ibAnim], { a2c: true }); // (a2c: the open mouth's gap, as pBig)
let pDragon = scenePipe(mAnim, 'vsDragon', 'fsBig', [vbSolid], { a2c: true }); // (see-through fins; let: the studio's editor swaps it)
let pSardStu = self.STUDIO ? scenePipe(mAnim, 'vsSardStu', 'fsFish', [vbSolid, ibAnim]) : null; // (the studio's sardine)
let pSard = scenePipe(mAnim, 'vsSard', 'fsFish', [vbSolid]); const pLantern = scenePipe(mAnim, 'vsLantern', 'fsFish', [vbSolid]);
// (the surface: blended over what is under it, the colour it gives plus what is there times its alpha (from above, how
// much shows through; from below, 0: none), drawn last)
// the crystal jellies (High only): see-through, blended over what is behind them (premultiplied), no depth written
const pJelly = LV ? null : scenePipe(mod(S_B + JLY_WGSL), 'vsJelly', 'fsJelly', [vbSolid, ibAnim], { blend: { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } } });
// the dolphins (dolphin.js): their own shader, after the surface's (it uses its sky); 3 x vec4 per dolphin
const ibDlp = { arrayStride: 48, stepMode: 'instance', attributes: [A(2, 0, 'float32x4'), A(3, 16, 'float32x4'), A(4, 32, 'float32x4')] };
let pDolphin = LV ? null : scenePipe(mod(W_SURF + DLP_WGSL), 'vsDolphin', 'fsDolphin', [vbSolid, ibDlp]); // (let: the studio's editor swaps it)
// (1.6) the den creatures (den.js): for each kind placed (in the studio every kind) its pipeline and its rocks'
// (vsDen, fsDen; vsCave, fsCave), every detail level (a handful, cheap)
const ibDenL = { arrayStride: 48, stepMode: 'instance', attributes: [A(2, 0, 'float32x4'), A(3, 16, 'float32x4'), A(4, 32, 'float32x4')] };
const PDEN = {}; // (kind: [its pipeline, its rocks']; the studio's editor swaps the first)
for (const k of DEN_IDS) if (self.STUDIO || DENS.some((d) => d.kind === k)) { const m = mod(W_SURF + DEN_WGSL(k, DEN_KINDS[k].spec)); PDEN[k] = [scenePipe(m, 'vsDen', 'fsDen', [vbSolid, ibDenL]), scenePipe(m, 'vsCave', 'fsCave', [vbSolid, ibDenL])]; }
// the reef fish (reef/): one shader for every species (with the swimmers' module, so it shares their skin, lights and
// fog; alpha to coverage for the see-through fins), two pipelines: REEF's own groups (4 vec4 per fish), and the old reef
// fish drawn as a species (their 2 vec4, then the predators (8 vec4, the same for all) and each one's pitch (1 vec4))
const ibRF = { arrayStride: 64, stepMode: 'instance', attributes: [A(2, 0, 'float32x4'), A(3, 16, 'float32x4'), A(4, 32, 'float32x4'), A(5, 48, 'float32x4')] };
const ibRFP = { arrayStride: 0, stepMode: 'instance', attributes: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => A(4 + i, i * 16, 'float32x4')) };
// (the old reef fish's own, REEF.oldPitch: pitch, heading, flag, speed; and their flight from a predator, REEF.oldSort)
const ibRFT = { arrayStride: 32, stepMode: 'instance', attributes: [A(12, 0, 'float32x4'), A(13, 16, 'float32x4')] };
// Ultra only (and the studio, where the creature editor works on them); below Ultra the old reef fish as they were.
// (the studio's: binding 13, the editor's live values (rfEd), and the pipelines it swaps for new ones as you edit)
const RFON = ULT || !!self.STUDIO;
const reefCode = (extra = '') => W_ANIM + (self.STUDIO ? '\n@group(0) @binding(13) var<uniform> rfEd: array<vec4f, 160>;\n' : '') + extra;
let pReef = null, pReefOld = null;
if (RFON) { const m = mod(reefCode(reefWGSL())); pReef = scenePipe(m, 'vsReef', 'fsReef', [vbSolid, ibRF], { a2c: true }); pReefOld = scenePipe(m, 'vsReefOld', 'fsReef', [vbSolid, ibAnim, ibRFP, ibRFT], { a2c: true }); }
// the splashes' particles (splash.js): premultiplied blending; (only the dolphins leap, so High only)
const ibDrag = { arrayStride: 48, stepMode: 'instance', attributes: [A(0, 0, 'float32x4'), A(1, 16, 'float32x4'), A(2, 32, 'float32x4')] };
const pDrag = LV ? null : scenePipe(mod(S_B + splPartWGSL()), 'vsDrag', 'fsSpl', [ibDrag], { strip: true, blend: { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } }, constants: { SPL_KEEP: [1, 0.6, 0.35][LV] } });
const pSpl = LV ? null : scenePipe(mod(S_B + splPartWGSL()), 'vsSpl', 'fsSpl', [], { strip: true, blend: { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } }, constants: { SPL_KEEP: [1, 0.6, 0.35][LV] } });
const pSurf = scenePipe(mSurf, 'vs', 'fs', [], { strip: true, blend: { color: { srcFactor: 'one', dstFactor: 'src-alpha' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } } }),
  pBack = scenePipe(mSurf, 'vsB', 'fsB', [], { strip: true });
// (the sea as a grid the waves lift, near the pinnacle)
const pSurfG = PIN.on ? scenePipe(mSurf, 'vsG', 'fs', [], { blend: { color: { srcFactor: 'one', dstFactor: 'src-alpha' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } } }) : null;
const pDiv = !ULT ? null : scenePipe(mSpr, 'vsDiv', 'fsDiv', [ibBub], { strip: true, blend: { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } } });
const pBub = scenePipe(mSpr, 'vsBub', 'fsBub', [ibBub], { strip: true, blend: { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } } });
const ADD = { color: { srcFactor: 'one', dstFactor: 'one' }, alpha: { srcFactor: 'one', dstFactor: 'one' } };
const pSnow = scenePipe(mSpr, 'vsSnow', 'fsSnow', [ibSnow], { strip: true, blend: ADD });
const pFog = !LV ? scenePipe(mSpr, 'vsFog', 'fsFog', [], { strip: true, blend: ADD }) : null; // (1.7: the dolphins' and whales' glowing trail, High detail)
const pGl = scenePipe(mLeaf, 'vsGl', 'fsGl', [ibBub], { strip: true, blend: ADD, constants: { ROWS: 7 } });
const pSolidSh = shadowPipe(mSolid, 'vs', [vbSolid, ibSolid]), // (the reef goes in by its back faces (cull front), so what it shades (its front faces, a rock's thickness away) needs
// no bias; with one (1.6: none now), on a wall almost along the sun's light the slope part pushed it far back, and
// whatever stood just in front of it (the sand at its foot, the boulders' rims, plants on it) read as in the sun)
pTerrSh = shadowPipe(mSolid, 'vs', [vbSolid, ibSolid], { cull: 'front', nobias: true });
const pLeafSh = shadowPipe(mLeaf, 'vs', [ibLeaf], { strip: true, constants: { ROWS: 3 } });

const mWater = mod(W_WATER);
const pWater = device.createRenderPipeline({ layout: 'auto', vertex: { module: mWater, entryPoint: 'vs' }, fragment: { module: mWater, entryPoint: 'fs', targets: [{ format: HDR }] } });
const bgWater = device.createBindGroup({ layout: pWater.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: uboW } }] });
const waterViews = [0, 1, 2, 3, 4].map((m) => tWater.createView({ baseMipLevel: m, mipLevelCount: 1 }));
const waterBG = waterViews.map((v) => blitBG(v));
const waterPass = waterViews.map((v) => ({ colorAttachments: [colorAtt(v, true)] }));

const mRays = mod(W_RAYS), mPost = mod(W_POST), mRB = mod(W_RBLUR);
const pRB = device.createRenderPipeline({ layout: 'auto', vertex: { module: mRB, entryPoint: 'vs' }, fragment: { module: mRB, entryPoint: 'fs', targets: [{ format: HDR }] } });
const pRays = device.createRenderPipeline({ layout: 'auto', vertex: { module: mRays, entryPoint: 'vs' }, fragment: { module: mRays, entryPoint: 'fs', targets: [{ format: HDR }] } });
const pPost = device.createRenderPipeline({ layout: 'auto', vertex: { module: mPost, entryPoint: 'vs' }, fragment: { module: mPost, entryPoint: 'fs', targets: [{ format: FMT }] } });

// ---------------------------------------------------------------- sun + shadow matrix
// (by night the moon is in its place: full, 23 degrees up over the open sea out past the arch, towards the pinnacle, its
// glitter on the water pointing there. The starry night has no moon: only the faint light of the whole sky, taken as
// coming from high overhead (no moon, no glitter, no glow: shaders.js))
const SUN = (() => {
  if (NIGHT) { const el = (MOON ? 23 : 75) * Math.PI / 180, az = MOON ? -1.2013 : -0.15; return [cos(el) * cos(az), sin(el), cos(el) * sin(az)]; }
  const v = [0.27, 1, -0.24], l = hypot(...v); return v.map((c) => c / l);
})();
{
  const L = SUN, lr = [L[1], -L[0], 0], ll = hypot(...lr); lr[0] /= ll; lr[1] /= ll;
  const lu = [L[1] * lr[2] - L[2] * lr[1], L[2] * lr[0] - L[0] * lr[2], L[0] * lr[1] - L[1] * lr[0]];
  const R = 225, d0 = NIGHT ? -260 : -175, d1 = NIGHT ? 200 : 125, m = UBS; // (a lower moon: a longer way through the reef)
  m[0] = lr[0] / R; m[4] = lr[1] / R; m[8] = lr[2] / R; m[12] = 0;
  m[1] = lu[0] / R; m[5] = lu[1] / R; m[9] = lu[2] / R; m[13] = 0;
  m[2] = -L[0] / (d1 - d0); m[6] = -L[1] / (d1 - d0); m[10] = -L[2] / (d1 - d0); m[14] = d1 / (d1 - d0);
  m[3] = 0; m[7] = 0; m[11] = 0; m[15] = 1;
  for (let i = 0; i < 16; i++) { UBS[16 + i] = m[i]; UB[16 + i] = m[i]; }
  for (let i = 0; i < 3; i++) { UB[48 + i] = UBS[48 + i] = SUN[i]; }
  UBS[32] = 0; UBS[33] = -20; UBS[34] = 0; UBS[35] = 0; UBS[58] = 1;
  Q.writeBuffer(uboS, 0, UBS);
}

// ---------------------------------------------------------------- world generation
await say('Sculpting the seabed…', 0.25, 1200);
// marks a load in progress (quality.js); leaving the page before it ends is not a crash
keep('abyssalLoad', 1);
addEventListener('pagehide', () => keep('abyssalLoad', ''));
let D;
{
  const prims = primBuffer();
  const m = mod(W_DENS), p = device.createComputePipeline({ layout: 'auto', compute: { module: m, entryPoint: 'main' } });
  const size = NX * NY * NZ * 4;
  const u = new ArrayBuffer(48), uu = new Uint32Array(u), uf = new Float32Array(u);
  uu[0] = NX; uu[1] = NY; uu[2] = NZ; uf[4] = OX; uf[5] = OY; uf[6] = OZ; uf[7] = VS;
  uu[8] = MESAS.length; uu[9] = ARCHES.length; uu[10] = HOLES.length; uu[11] = CLEARS.length;
  const bu = buf(new Uint8Array(u), BU.UNIFORM), bp = buf(prims, BU.STORAGE);
  const bd = device.createBuffer({ size, usage: BU.STORAGE | BU.COPY_SRC }), br = device.createBuffer({ size, usage: BU.MAP_READ | BU.COPY_DST });
  const bg = device.createBindGroup({ layout: p.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: bu } }, { binding: 1, resource: { buffer: bd } }, { binding: 2, resource: { buffer: bp } }] });
  const e = device.createCommandEncoder(), c = e.beginComputePass();
  c.setPipeline(p); c.setBindGroup(0, bg); c.dispatchWorkgroups(NX / 4, NY / 4, NZ / 4); c.end();
  e.copyBufferToBuffer(bd, 0, br, 0, size);
  Q.submit([e.finish()]);
  await br.mapAsync(GPUMapMode.READ);
  D = new Float32Array(br.getMappedRange().slice(0));
  br.unmap(); br.destroy(); bd.destroy();
  // rock connected to the seabed: each column's unbroken run up from the bottom is, and the rock above a gap
  // (overhangs, specks) is when it touches rock that is. What never connects is a speck of noise floating in
  // the water (surface nets would make it a small box), so it becomes water
  const S = NX * NY, R = new Uint8Array(D.length), O = [1, -1, NX, -NX, S, -S], b = new Uint8Array(NX), L = [];
  for (let i = 0; i < D.length;) { b.fill(1); for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++, i++) if (D[i] <= 0) b[x] = 0; else if (b[x]) R[i] = 1; else L.push(i); }
  for (let k = 1; k; L.reverse()) { k = 0; for (const i of L) if (!R[i] && O.some((o) => R[i + o])) R[i] = k = 1; }
  for (const i of L) if (!R[i]) D[i] = -D[i];
}
// Distance to the rock for collide(), in 1/127 m (> 0 in rock, clamped to ±1 m), kept only in the 4x4x4-voxel
// bricks near the surface within the camera's reach (~2 MB). CI per brick: 0 all water, 1 all rock, n brick n-2 in CG.
const CO = 52, CN = 102, CI = new Uint16Array(CN * CN * NY / 4);
let CG = new Int8Array(64 * 65534);
{
  let n = 0;
  for (let bz = 0; bz < CN; bz++) for (let by = 0; by < NY / 4 - 1; by++) for (let bx = 0; bx < CN; bx++) {
    if (hypot(bx - CN / 2 + 0.5, bz - CN / 2 + 0.5) > 52) continue; // more than 156 m out: never reached
    let lo = 127, hi = -127;
    for (let z = 0; z < 4; z++) for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const i = CO + bx * 4 + x + NX * (by * 4 + y + NY * (CO + bz * 4 + z)), gz = D[i + NX * NY] - D[i - NX * NY];
      const gx = D[i + 1] - D[i - 1], g = by + y ? D[i + NX] - D[i - NX] : 0, l = sqrt(gx * gx + g * g + gz * gz) / 1.5;
      const q = round(clamp(D[i] / max(l, 0.05), -1, 1) * 127);
      CG[n * 64 + x + 4 * y + 16 * z] = q; if (q < lo) lo = q; if (q > hi) hi = q;
    }
    CI[bx + CN * (by + NY / 4 * bz)] = lo === hi && lo * lo === 16129 ? +(lo > 0) : (n++, n + 1);
  }
  CG = CG.slice(0, n * 64);
}
await say('Cutting the wall…', 0.32, 400);
const T = buildTerrain(D);

// preset viewpoints (x, height above the floor, z, look-at), keys 1-6; the world generator keeps them clear
const POSES = [
  [4, 1.7, -3, -10, -6, 12],          // in the lagoon, by a coral head
  [57, 3.2, -72, 70, -15, -50],       // coral gardens of the fore reef, the wreck beyond
  [66, 2.2, 6, 110, -13, 13],         // the pass, looking out to sea
  [30.5, 2.6, -79, 41, -19, -106],     // the arch on the lip of the wall
  [34, -27, -117, 14, -22, -100],     // at the foot of the wall (height is the depth)
  [150, -16, -40, 104, -14, -22],     // out over the slope, looking back at the wall
];
// 60 s camera path (position + look-at, Catmull-Rom): the world generator keeps it clear, dev.js flies along it
const FLY = new Float32Array([
  4, -13, -3, -10, -8, 12,
  14, -11, -4, 40, -11, 2,
  36, -10, 2, 70, -12, 6,
  60, -12, 5, 100, -13, 10,
  90, -12, 10, 130, -14, 10,
  118, -13, 12, 140, -18, -20,
  138, -16, -6, 130, -12, -27,
  142, -16, -34, 110, -26, -60,
  122, -28, -58, 80, -34, -100,
  96, -28, -92, 50, -27, -110,
  64, -27, -114, 36, -20, -93,
  43, -18, -110, 36, -16, -93,
  35.5, -15, -92, 30, -9, -70,
  32, -7.5, -80, 60, -10, -55,
  50, -12, -68, 69, -13, -49,
  74, -9, -62, 69, -15, -49,
  90, -11, -36, 100, -14, 0,
  108, -13, -8, 100, -13, 12,
  114, -12, 13, 70, -12, 8,
  84, -11, 9, 40, -11, 3,
  52, -10.5, 4, 10, -11, -2,
]);
const FLYN = FLY.length / 6, FLYT = 60, LUTN = 1024, flyLUT = new Float32Array(LUTN + 1);
const flyPts = [];
// per-frame float state lives in one preallocated array, so the frame loop allocates no heap numbers
const F = new Float64Array(44), P6 = new Float64Array(6);
const CX = 0, CY = 1, CZ = 2, YAW = 3, PIT = 4, FX = 5, FY = 6, FZ = 7, RX = 8, RZ = 9, UX = 10, UY = 11, UZ = 12, VX = 13, VY = 14, VZ = 15, TIME = 16, FLT = 17, LAST = 18, GPU = 19, HUDT = 20, SPLN = 21, MX = 22, MY = 23, MZ = 24,
  TOR = 25, TORI = 26, TDX = 27, TDY = 28, TDZ = 29, DT = 30, WHD = 31, WHP = 32, BX = 33, BY = 34, BZ = 35, LITE = 36, DEVT = 37, FLR = 38,
  DLD = 40, DLPN = 41, DLS = 42, DLA = 43; // (the dolphins for audio.js: nearest one's distance and side, the pod's state, charges so far)
F[LITE] = 1; // developer mode: light (exposure) multiplier
// aim the camera from P6 = position + look-at point
function aim() {
  const dx = P6[3] - P6[0], dy = P6[4] - P6[1], dz = P6[5] - P6[2];
  F[CX] = P6[0]; F[CY] = P6[1]; F[CZ] = P6[2];
  F[YAW] = atan2(dx, -dz); F[PIT] = atan2(dy, sqrt(dx * dx + dz * dz));
}
const lookAt = (x, y, z, tx, ty, tz) => { P6[0] = x; P6[1] = y; P6[2] = z; P6[3] = tx; P6[4] = ty; P6[5] = tz; aim(); };
// camera spline (Catmull-Rom over position + look-at) at parameter F[SPLN]
function flyRaw() {
  const s = F[SPLN]; let i = floor(s) | 0; if (i > FLYN - 2) i = FLYN - 2;
  const u = s - i, i0 = (i > 0 ? i - 1 : 0) * 6, i1 = i * 6, i2 = (i + 1) * 6, i3 = (i + 2 < FLYN ? i + 2 : FLYN - 1) * 6;
  for (let o = 0; o < 6; o++) {
    const a = FLY[i0 + o], b = FLY[i1 + o], c = FLY[i2 + o], d = FLY[i3 + o];
    P6[o] = 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
  }
  aim();
}
{ // arc-length table: flyLUT[k] = spline parameter at fraction k/LUTN of the total path length
  const M = 4096, len = new Float32Array(M + 1); let px = 0, py = 0, pz = 0;
  for (let k = 0; k <= M; k++) { F[SPLN] = k / M * (FLYN - 1); flyRaw(); if (k) len[k] = len[k - 1] + hypot(F[CX] - px, F[CY] - py, F[CZ] - pz); px = F[CX]; py = F[CY]; pz = F[CZ]; }
  for (let k = 0, j = 0; k <= LUTN; k++) { const d = k / LUTN * len[M]; while (j < M - 1 && len[j + 1] < d) j++; flyLUT[k] = (j + (d - len[j]) / max(len[j + 1] - len[j], 1e-6)) / M * (FLYN - 1); }
}
// camera on the scripted path at time F[FLT]
function flyAt() {
  let s = F[FLT] / FLYT; s = s < 0 ? 0 : s > 1 ? 1 : s; s = s * s * (3 - 2 * s) * 0.25 + s * 0.75;
  s *= LUTN; let k = floor(s) | 0; if (k > LUTN - 1) k = LUTN - 1;
  F[SPLN] = flyLUT[k] + (flyLUT[k + 1] - flyLUT[k]) * (s - k); flyRaw();
}
for (let t = 0; t <= FLYT; t += 0.1) { F[FLT] = t; flyAt(); flyPts.push([F[CX], F[CY], F[CZ]]); }


await say('Growing the reef…', 0.73, 2500);
const Wd = makeWorld(D, T, flyPts, POSES);
for (const p of POSES) if (p[1] > 0) p[1] += Wd.gy(p[0], p[2]);
D = Wd.gy = T.smp = null; // with gy goes the generator's working memory (about 200 MB)

await say('Sinking a ship…', 0.94, 1200);
// mesh ids: 0-3 boulders, 4-6 sponges, 9 tube sponge, 11 ship, 12 manta, 13 fish, 14-20 rock chunks + rubble,
// 23-25 far LOD of the large rock chunks, 26-27 and 48-49 table corals, 28-47 branching corals (each with its LOD),
// 50-57 rocks of the slope, 58 humpback whale, 59 blue marlin, 60 blacktip shark, 61 dragonfish, 62 (empty);
// 7 8 10 21 22 are unused
const meshes = [meshChunk(1, 3), meshChunk(7, 3), meshChunk(13, 3), meshChunk(22, 3),
  meshLathe([[0, 0, 0.5], [0.34, 0, 0.6], [0.5, 0.2, 0.85], [0.6, 0.6, 1], [0.55, 0.95, 1], [0.47, 1.08, 1], [0.38, 1.1, 0.9], [0.3, 1.0, 0.45], [0.26, 0.6, 0.15], [0, 0.35, 0.05]], 18, 0.3, 9),
  meshLathe([[0, 0, 0.5], [0.2, 0, 0.6], [0.26, 0.5, 0.85], [0.4, 1.25, 1], [0.4, 1.42, 1], [0.33, 1.48, 0.9], [0.26, 1.38, 0.4], [0.18, 0.8, 0.12], [0, 0.5, 0.05]], 16, 0.35, 8),
  meshLathe([[0, 0, 0.5], [0.5, 0, 0.7], [0.72, 0.18, 1], [0.74, 0.38, 1], [0.62, 0.5, 0.9], [0.48, 0.42, 0.45], [0.4, 0.2, 0.15], [0, 0.14, 0.06]], 18, 0.25, 10),
  meshChunk(9, 1), meshChunk(9, 1), meshTubes()].map((m) => m.build());
meshes.push(meshChunk(9, 1).build(), meshShip().build(), meshManta().build(), meshFish().build(),
  meshChunk(3).build(), meshChunk(11).build(), meshChunk(29).build(), meshChunk(5, 3).build(), meshChunk(17, 3).build(), meshChunk(41, 3).build(), meshChunk(9, 1).build(), meshChunk(9, 1).build(), meshChunk(9, 1).build(), meshChunk(5, 2, 1).build(), meshChunk(17, 2, 1).build(), meshChunk(41, 2, 1).build(),
  meshTable(0).build(), meshTable(1).build());
for (const b of BRANCH) meshes.push(meshCoral(b[0], b[1], LV > 1).build(), meshCoral(b[0], b[1], true).build());
meshes.push(meshTable(2).build(), meshTable(3).build());
for (let i = 0; i < 8; i++) meshes.push(meshRock(i).build()); // 50-57: rocks of the slope
meshes.push(meshWhale().build(), meshMarlin().build(), meshShark().build(), meshDragon().build(), new Mesh().build()); // 58-62 (62: the anemone's place, kept empty)
// 63-72: the branching corals' coarsest versions (3-sided, no twigs at the tips: about a quarter of the far ones'
// triangles), drawn past 20 m; PROPV: each prop's (or -1)
for (const b of BRANCH) meshes.push(meshCoral(b[0], b[1], LV ? 2 : true).build()); // (not used on High: a stand-in)
const PROPV = PROPM.map((m) => m > 27 && m < 48 ? 63 + (m - 28) / 2 : -1);
// 73: the crystal jelly (High only)
const JELLY = LV ? null : buildCrystalJelly(Mesh, false).build();
if (JELLY) meshes.push(JELLY);
// then the spinner dolphin (Medium and Low: its lighter mesh)
const DOLPHIN = LV ? null : buildSpinnerDolphin(Mesh, false).build(); if (DOLPHIN) meshes.push(DOLPHIN); // (High only)
// then the den creatures, one mesh per kind (1.6), and each kind's rocks (its den)
const DENM = Object.fromEntries(DEN_IDS.map((k) => [k, DEN_KINDS[k].mesh(Mesh, LV > 1, DEN_KINDS[k].spec).build()])); for (const k of DEN_IDS) meshes.push(DENM[k]);
// (the dens' rocks: each den its own (its form and shape number), built once and kept, drawn from its own buffers)
const DENCV = new Map();
const caveMesh = (form, shape) => { const k = form + '|' + shape; let V = DENCV.get(k); if (!V) { const M = buildCave(Mesh, LV > 1, form, shape).build(); V = { vb: buf(new Uint8Array(M.vb), BU.VERTEX), ib: buf(M.ib, BU.INDEX), n: M.ib.length, cut: caveField(form, shape).cut }; DENCV.set(k, V); } return V; };
for (const d of DENS) { const K = DEN_KINDS[d.kind]; if (K) caveMesh(caveForm(d, K), caveShape(d)); }
const caveDraw = (r, V, o) => { r.setVertexBuffer(0, V.vb); r.setIndexBuffer(V.ib, 'uint32'); r.drawIndexed(V.n, 1, 0, 0, o); };
// then the reef fish: three meshes per species, near / middle / far (Medium and Low: the middle one for near too)
const RFM = RFON ? REEF_SPECIES.map((S) => [0, 1, 2].map((l) => REEF_GEO.build(Mesh, S.geo, LV ? max(l, 1) : l).build())) : [];
const RFOV = []; // (the studio's editor: a species being edited, drawn from its own mesh { vb, ib, n })
// one draw of a reef species: from the shared buffers, or (being edited) its own
const rfDraw = (r, s, lod, n, o) => {
  const V = RFOV[s];
  if (V) { r.setVertexBuffer(0, V.vb); r.setIndexBuffer(V.ib, 'uint32'); r.drawIndexed(V.n, n, 0, 0, o); }
  else { const M = RFM[s][lod]; r.setVertexBuffer(0, vbMesh); r.setIndexBuffer(ibMesh, 'uint32'); r.drawIndexed(M.ib.length, n, M.i0, M.v0, o); }
};
const SARD = meshSardine().build(); meshes.push(SARD); // (the sardine: its own mesh, from SDK)
for (const s of RFM) meshes.push(...s);
let nV = 0, nI = 0;
for (const m of meshes) { m.v0 = nV; m.i0 = nI; nV += m.nv; nI += m.ib.length; }
const allV = new Uint8Array(nV * 16), allI = new Uint32Array(nI);
for (const m of meshes) { allV.set(new Uint8Array(m.vb), m.v0 * 16); allI.set(m.ib, m.i0); }
const vbMesh = buf(allV, BU.VERTEX), ibMesh = buf(allI, BU.INDEX);
const vbTerrain = buf(new Uint8Array(T.vb), BU.VERTEX), ibTerrain = buf(T.ib, BU.INDEX);
const nSolid = Wd.solids.data.length / 12;
const solidData = new Float32Array((nSolid + 1) * 12); solidData.set(Wd.solids.data); solidData.set([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0], nSolid * 12);
const ibSolids = buf(solidData, BU.VERTEX);
const ibChunk = Wd.chunks.map((c) => buf(c.data, BU.VERTEX)), ibProp = Wd.props.map((c) => buf(c.data, BU.VERTEX));
const ibBig = buf(new Uint8Array(Wd.big.buf), BU.VERTEX), ibBigF = buf(new Uint8Array(Wd.bigF.buf), BU.VERTEX), ibSmall = buf(new Uint8Array(Wd.small.buf), BU.VERTEX);
let ibFish = buf(Wd.fish, BU.VERTEX), ibFishM = ULT ? buf(Wd.fish, BU.VERTEX) : null; // (let: a school's size changed in the studio)
const ibManta = buf(Wd.mantas, BU.VERTEX), ibMantaM = ULT ? buf(Wd.mantas, BU.VERTEX) : null, ibBubbles = buf(Wd.bubbles, BU.VERTEX), ibSnowB = buf(Wd.snow, BU.VERTEX);
const ibGl = buf(Wd.glints, BU.VERTEX), nGl = Wd.glints.length / 8;
let nFish = Wd.fish.length / 8; const nManta = Wd.mantas.length / 8, nBub = Wd.bubbles.length / 8, nSnow = Wd.snow.length / 4;
const MANTA = meshes[12], FISH = meshes[13], WHALE = meshes[58], MARLIN = meshes[59], SHARK = meshes[60], DRAGON = meshes[61];
// (the studio's creature editor: a big creature being edited, drawn from its own mesh { vb, ib, n } in place of its
// shared one, wherever it is drawn)
const BIGOV = new Map();
const bigDraw = (r, m, n, o) => {
  const V = BIGOV.get(m);
  if (!V) { r.drawIndexed(m.ib.length, n, m.i0, m.v0, o); return; }
  r.setVertexBuffer(0, V.vb); r.setIndexBuffer(V.ib, 'uint32'); r.drawIndexed(V.n, n, 0, 0, o);
  r.setVertexBuffer(0, vbMesh); r.setIndexBuffer(ibMesh, 'uint32');
};
let FV = new Float32Array(Wd.fish.length + 8); const MV = new Float32Array(Wd.mantas.length + 8), NSARD = LV > 1 ? 6000 : 16000;
// the reef fish's buffers: REEF's groups, the predators, the old fish's pitch (one each for the mirror, as for the fish)
const ibRFB = buf(REEF.inst, BU.VERTEX), ibRFPB = buf(REEF.preds, BU.VERTEX);
let ibRFT0 = buf(new Float32Array(Wd.fish.length + 1024), BU.VERTEX), ibRFTM = ULT ? buf(new Float32Array(Wd.fish.length + 1024), BU.VERTEX) : null;
// REEF's view of the world: rock and sand, the view test, and every coral and rock of the scene as something to swim round
REEF.env.solid = (x, y, z) => y < sandH(x, z) || (abs(x) < 148 && abs(z) < 148 && sdAt(x, y, z) > 0);
REEF.env.visible = (x, y, z, r, far) => inView(x, y, z, r, far);
REEF.env.rock = (x, y, z) => y >= sandH(x, z) && abs(x) < 148 && abs(z) < 148 && sdAt(x, y, z) > 0;
if (RFON) REEF.setOld(Wd.fish);
// ---- the reef fish schools' behaviour (SCHB, world.js; the studio's Behaviours tab edits it). An edited school's fish
// follow its path, worked out here each frame, at every detail level: Low and High draw them with vsFish (a.w < -1:
// a.xyz where the fish is, a.w + 2 its pitch, b.y its heading), Ultra as a species on a path (REEF.oldSort, the same as
// the patrolling species) or, for the kinds no species takes over, with vsFish as on High. The other schools swim their
// circles in the shaders as they always did. SCHE: the edited schools, by their home point (x * 7919 + z, as REEF's
// groups): { P: the path's points, C: the length along it to each, L: its length, v: speed, ... }
let SCHE = null;
const schHash = (v) => { const h = Math.sin(v * 12.9898 + 4.1) * 43758.5453; return h - Math.floor(h); };
// a school's circle (as vsFish swims it, the way round it goes) as a path of 16 points: round its grazing point g
// ([x, y, z, radius]) if given, else round its home
function schLoop(s, g) {
  const cx = g ? g[0] : s[0], cy = g ? g[1] : s[1], cz = g ? g[2] : s[2], R = g ? g[3] : s[3], dir = s[6] < 0 ? -1 : 1, P = [];
  for (let k = 0; k < 16; k++) { const a = dir * k / 16 * TAU; P.push([cx + R * cos(a), cy, cz + R * 0.6 * sin(a)]); }
  return P;
}
// A closed path through waypoints (as the schools': schPos samples it): the length along it to each point, and round
const mkLoop = (P0, r) => { const Pe = r ? turnSafe(P0, r) : P0, P = Pe.map((p) => [+p[0], +p[1], +p[2]]), n = P.length, C = [0]; for (let i = 0; i < n; i++) { const a = P[i], c = P[(i + 1) % n]; C.push(C[i] + hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2])); } const E = { P, n, C, L: max(C[n], 0.5) }; wayV(E, P0, Pe !== P0); return E; };
// Speeds along a path (the studio): a waypoint may have a speed of its own (its 4th number, m/s; none, or null: the
// path's pace, as before) and a chance of a sprint as it passes (its 5th, 0-1: blacktips). At each of E's points
// (where the path was eased, at the same share of the way round between the waypoints): E.V the waypoints' own speeds
// as far as they hold there, E.W how far that is (between a waypoint with a speed of its own and one without, the
// speed goes over from one to the swimmer's pace: speedAt); null if no waypoint has its own (its pace all round);
// E.SP: the sprint chances, [share of the way round, chance]
function wayV(E, P0, eased) {
  E.V = null; E.SP = null;
  if (!P0 || !P0.some((q) => q[3] != null || q[4] > 0)) return;
  const m = P0.length, C0 = [0]; for (let i = 0; i < m; i++) { const a = P0[i], c = P0[(i + 1) % m]; C0.push(C0[i] + hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2])); }
  const L0 = max(C0[m], 1e-6), vOf = (q) => (q[3] == null ? 0 : +q[3]), wOf = (q) => (q[3] == null ? 0 : 1);
  const at = (f, g) => { const d = f * L0; let i = 0; while (i < m - 1 && C0[i + 1] <= d) i++; return mix(g(P0[i]), g(P0[(i + 1) % m]), clamp((d - C0[i]) / max(C0[i + 1] - C0[i], 1e-9), 0, 1)); };
  if (P0.some((q) => q[3] != null)) { E.V = eased ? E.P.map((_, k) => at(k / E.n, vOf)) : P0.map(vOf); E.W = eased ? E.P.map((_, k) => at(k / E.n, wOf)) : P0.map(wOf); }
  const S = []; P0.forEach((q, i) => { if (q[4] > 0) S.push([C0[i] / L0, +q[4]]); }); if (S.length) E.SP = S;
}
// the speed d along a path for a swimmer whose own pace is v: the waypoints' own speeds where they hold, its pace
// where they do not; as [own part, how far it holds] in SPW too
const SPW = [0, 0];
function speedAt(E, d, v) {
  if (!E.V) { SPW[0] = 0; SPW[1] = 0; return v; }
  d = ((d % E.L) + E.L) % E.L; let lo = 0, hi = E.n;
  while (hi - lo > 1) { const mi = (lo + hi) >> 1; if (E.C[mi] <= d) lo = mi; else hi = mi; }
  const u = clamp((d - E.C[lo]) / max(E.C[lo + 1] - E.C[lo], 1e-9), 0, 1), j = (lo + 1) % E.n;
  SPW[0] = mix(E.V[lo], E.V[j], u); SPW[1] = mix(E.W[lo], E.W[j], u); return SPW[0] + (1 - SPW[1]) * v;
}
// How far along its path a school or a manta has come at time t: its pace times t, as before; or, where its waypoints
// have speeds of their own, those added up as it goes (kept from frame to frame; begun again if the time jumps)
const TQ2 = [0, 0, 0, 0, 0, 0];
function pathD(E, t) {
  if (!E.V && !(E.B && E.B.V)) return t * E.v;
  if (E.tl == null || abs(t - E.tl) > 2) { E.tl = t; E.dd = t * E.v; return E.dd; }
  if (t !== E.tl) { twoPos(E, E.dd + E.ph, TQ2); E.dd += (E.vh ?? E.v) * (t - E.tl); E.tl = t; }
  return E.dd;
}
// How tight a swimmer may turn. A body going at v can turn no tighter than v² / a (a: the sideways push its body and
// fins can give, m/s²), and, however slowly it goes, no tighter than about its own length: a shark cannot pivot on its
// middle. TURN, by kind: [that least radius (m), a (m/s²)]; turnR: the least radius at speed v
const TURN = { shark: [3.8, 0.6], grey: [3, 0.6], manta: [3, 0.5], school: [1.5, 1.5] };
const turnR = (k, v) => max(TURN[k][0], (v || 0) ** 2 / TURN[k][1]);
// the radius of the circle through three points, seen from above (1e9: in a line)
const rad3 = (a, b, c) => { const ux = b[0] - a[0], uz = b[2] - a[2], vx = c[0] - b[0], vz = c[2] - b[2], cr = abs(ux * vz - uz * vx); return cr < 1e-9 ? 1e9 : hypot(ux, uz) * hypot(vx, vz) * hypot(c[0] - a[0], c[2] - a[2]) / (2 * cr); };
// n points evenly along a closed line through P
function evenLoop(P, n) {
  const m = P.length, C = [0]; for (let i = 0; i < m; i++) { const a = P[i], b = P[(i + 1) % m]; C.push(C[i] + hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])); }
  const out = []; let j = 0;
  for (let k = 0; k < n; k++) { const d = k * C[m] / n; while (C[j + 1] < d) j++; const a = P[j], b = P[(j + 1) % m], u = (d - C[j]) / max(C[j + 1] - C[j], 1e-9); out.push([mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u)]); }
  return out;
}
// A closed path (waypoints, as drawn) as it can be swum turning no tighter than r: the line through the waypoints, a
// point every half metre, eased wherever it bends tighter (each such point drawn halfway to its neighbours' middle,
// over and over: the bend spreads along the line until it is wide enough). As drawn if it needs nothing, or if the
// whole loop is too small to hold such a turn (a little round is swum as it is)
function turnSafe(P0, r) {
  if (!r || !P0 || P0.length < 3) return P0;
  const E = mkLoop(P0), n = max(12, Math.ceil(E.L / 0.5)), Q = [0, 0, 0, 0, 0, 0];
  if (E.L < TAU * r * 1.2) return P0;
  let P = []; for (let k = 0; k < n; k++) { schPos(E, k * E.L / n, Q); P.push([Q[0], Q[1], Q[2]]); }
  let eased = false;
  for (let it = 0; it < 4000; it++) {
    let bad = 0; const M = P.map((p) => p.slice());
    for (let i = 0; i < n; i++) {
      const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n];
      if (rad3(a, b, c) < r * 1.05) { bad++; M[i][0] += 0.5 * ((a[0] + c[0]) / 2 - b[0]); M[i][2] += 0.5 * ((a[2] + c[2]) / 2 - b[2]); }
    }
    if (!bad) break;
    eased = true; P = M; if (it % 8 === 7) P = evenLoop(P, n);
  }
  return eased ? evenLoop(P, n) : P0;
}
function schoolsSet() {
  SCHE = null;
  const S = Wd.sch;
  for (const j in SCHB) {
    const b = SCHB[j], s = S[j];
    if (!s || !b || schMode(b) !== 'path') continue; // (only a school set to follow its path: a grazing one swims its own way)
    // (its path eased where it turns tighter than the school can, at its speed: TURN)
    const v0 = b.speed ?? abs(s[6] * 1.9 / s[3] * (s[8] || 1)) * s[3] * 0.8246, rT = turnR('school', v0);
    const raw = b.path && b.path.length >= 3 ? b.path : schLoop(s, b.graze), Pm = raw.map((p) => [+p[0], +p[1], +p[2]]), P = turnSafe(Pm, rT), n = P.length, C = [0];
    for (let i = 0; i < n; i++) { const a = P[i], c = P[(i + 1) % n]; C.push(C[i] + hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2])); }
    const R0 = s[3], sm = min(1, R0 / 9), spread = b.spread ?? 1;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const p of P) { x0 = min(x0, p[0]); x1 = max(x1, p[0]); y0 = min(y0, p[1]); y1 = max(y1, p[1]); z0 = min(z0, p[2]); z1 = max(z1, p[2]); }
    const bobA = b.bob ? b.bob[0] : 2.2 * sm, E = {
      j: +j, P, n, C, L: max(C[n], 0.5), rT, v: v0, along: 26 * spread,
      spr: spread * mix(0.45, 1, sm) * (s[7] === 6 ? 0.1 : 1), bobA, bobN: b.bob ? b.bob[1] : 3, ph: schHash(+j + 0.3) * 1000, phb: schHash(+j + 0.7) * TAU,
    };
    wayV(E, raw, P !== Pm); twoSet(E, b.path2, b.swap, +j);
    if (E.B) for (const p of E.B.P) { x0 = min(x0, p[0]); x1 = max(x1, p[0]); y0 = min(y0, p[1]); y1 = max(y1, p[1]); z0 = min(z0, p[2]); z1 = max(z1, p[2]); }
    E.b = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + 4 + bobA + 3 * spread];
    (SCHE || (SCHE = new Map())).set(Math.fround(s[0]) * 7919 + Math.fround(s[2]), E);   // (Wd.fish holds the home as float32)
  }
  REEF.edSchool = SCHE ? (x, z) => SCHE.get(x * 7919 + z) : null;
  // (each school's fish (Behaviours), by their home point: how much they differ in shape and colours (vary), their
  // average size (size, times the species') and how widely their sizes spread round it (sdev, a fraction: 0.11 = 11%))
  // (and a grazing one's own motion, on Ultra (gz): its spread, rising and falling, band over the coral, hiding and
  // raiding pulses; ownY: its depth is the one set (not the species' own))
  const SCHV = new Map();
  for (const j in SCHB) {
    const b = SCHB[j]; if (!b || !S[j]) continue;
    const H = schHome(S[j], b), gz = schMode(b) === 'graze' ? b.gz || {} : {}, own = schMode(b) === 'graze' && !!b.graze;
    if (b.vary != null || b.size != null || b.sdev != null || Object.keys(gz).length || own)
      SCHV.set(Math.fround(H[0]) * 7919 + Math.fround(H[2]), { vary: b.vary, size: b.size, sdev: b.sdev, spr: gz.spread, bob: gz.bob, band: gz.band, hide: gz.hide, pulse: gz.pulse, ownY: own });
  }
  REEF.schOf = SCHV.size ? (x, z) => SCHV.get(x * 7919 + z) : null;
  // (the copies (SCHX): on Ultra the species of the school each copies, by their home points; and a school moved to a
  // new spot keeps its species: the species of where it was, and of its own radius class (R: under or over 8 m))
  REEF.alias = null;
  const al = (H, x, z, R) => (REEF.alias || (REEF.alias = new Map())).set(Math.fround(H[0]) * 7919 + Math.fround(H[2]), [Math.fround(x), Math.fround(z), R]);
  S.forEach((r, j) => {
    const H = schHome(r, SCHB[j]), o = r.of != null && S[r.of] ? S[r.of] : r;
    if (o !== r || H[0] !== r[0] || H[2] !== r[2] || H[3] !== r[3]) al(H, o[0], o[2], r[3]);
  });
  // (1.6: a fish added anew (Add fish: SCHX sp), and any copy of one, is its own species on Ultra, whatever the old
  // fish's rules say: by its home and by its row's own point (where an alias leads))
  REEF.spForce = null;
  S.forEach((r, j) => {
    const o = r.of != null && S[r.of] ? S[r.of] : r; if (o.sp == null) return;
    const k = REEF_SPECIES.findIndex((q) => q.id === o.sp); if (k < 0) return;
    const H = schHome(r, SCHB[j]), M = REEF.spForce || (REEF.spForce = new Map());
    M.set(Math.fround(H[0]) * 7919 + Math.fround(H[2]), k); M.set(Math.fround(o[0]) * 7919 + Math.fround(o[2]), k);
  });
}
// A second path (path2, the studio: drawn in green), and the chance (swap) that, each time it comes to where the two
// meet, it takes the other one: E.B the second loop, E.ja and E.jb where they meet (along each), E.gap how far apart
// they are there (if they do not touch it jumps across), E.laps which path each lap from the meeting point is on.
function twoSet(E, P2, swap, seed) {
  E.B = null; E.laps = null; E.bw = 0;
  if (!P2 || P2.length < 3) return E;
  const B = mkLoop(P2, E.rT), NA = 160, NB = 160, A = [], Bs = [], Q = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < NA; i++) { schPos(E, i * E.L / NA, Q); A.push(Q[0], Q[1], Q[2]); }
  for (let k = 0; k < NB; k++) { schPos(B, k * B.L / NB, Q); Bs.push(Q[0], Q[1], Q[2]); }
  let best = 1e18, ia = 0, ib = 0;
  for (let i = 0; i < NA; i++) for (let k = 0; k < NB; k++) { const d = (A[i * 3] - Bs[k * 3]) ** 2 + (A[i * 3 + 1] - Bs[k * 3 + 1]) ** 2 + (A[i * 3 + 2] - Bs[k * 3 + 2]) ** 2; if (d < best) { best = d; ia = i; ib = k; } }
  Object.assign(E, { B, ja: ia * E.L / NA, jb: ib * B.L / NB, gap: sqrt(best), sw: swap ?? 0.3, sd: seed });
  // (where they meet, how far apart their ways are (E.ang, radians): if they do not run together there, the change
  // from one to the other is eased over E.bw metres before it, as wide a turn as the swimmer can make (E.rT), so it
  // never turns about its middle where the paths were drawn meeting at an angle)
  schPos(E, E.ja, Q); const ax = atan2(Q[5], Q[3]); schPos(B, E.jb, Q);
  { const da = atan2(Q[5], Q[3]) - ax; E.ang = abs(da - TAU * Math.round(da / TAU)); } E.bw = E.ang > 0.2 || E.gap > 0.5 ? min(30, max(3, E.ang * (E.rT || 2) * 1.5 + E.gap * 2)) : 0;
  return E;
}
// where it is d metres on (on one path, or lap by lap on the two): as schPos; E.u how far round its lap (0-1), E.lc
// that lap's length
const TQ = [0, 0, 0, 0, 0, 0];
function twoPos(E, d, Q) {
  if (!E.B) { schPos(E, d, Q); E.u = (((d % E.L) + E.L) % E.L) / E.L; E.lc = E.L; E.vh = speedAt(E, d, E.v); return Q; }
  const len = (l) => (l.p ? E.B.L : E.L);
  let L = E.laps;
  if (!L || d < L[0].d0 - 400 || d > L[L.length - 1].d0 + 4000) { const o = (((d - E.ja) % E.L) + E.L) % E.L; E.laps = L = [{ d0: d - o, p: 0, n: 0 }]; }
  while (d + E.bw >= L[L.length - 1].d0 + len(L[L.length - 1])) { const l = L[L.length - 1]; L.push({ d0: l.d0 + len(l), p: schHash(E.sd + l.n * 1.37 + 0.11) < E.sw ? 1 - l.p : l.p, n: l.n + 1 }); }
  while (d < L[0].d0) { const l = L[0], p = l.p; L.unshift({ d0: l.d0 - (p ? E.B.L : E.L), p, n: l.n - 1 }); }
  while (L.length > 48) L.shift();
  let l = L[L.length - 1], li = L.length - 1; for (let k = L.length - 1; k >= 0; k--) if (L[k].d0 <= d) { l = L[k]; li = k; break; }
  const o = d - l.d0;
  if (l.p) schPos(E.B, E.jb + o, Q); else schPos(E, E.ja + o, Q);
  E.vh = l.p ? speedAt(E.B, E.jb + o, E.v) : speedAt(E, E.ja + o, E.v);
  // (the last E.bw metres before it changes path: from this one over to the other as it comes to where they meet)
  const nl = L[li + 1], x = o - len(l);
  if (E.bw && nl && nl.p !== l.p && x > -E.bw) {
    if (nl.p) schPos(E.B, E.jb + x, TQ); else schPos(E, E.ja + x, TQ);
    const w = sstep(-E.bw, 0, x); for (let k = 0; k < 6; k++) Q[k] = mix(Q[k], TQ[k], w);
  }
  E.u = o / len(l); E.lc = len(l);
  return Q;
}
// where on the path, d metres along it: the point (Catmull-Rom through the points, closed) and the way on (Q[0..5])
function schPos(E, d, Q) {
  const L = E.C[E.n], P = E.P, n = E.n; d = ((d % L) + L) % L;
  let lo = 0, hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (E.C[m] <= d) lo = m; else hi = m; }
  const u = (d - E.C[lo]) / max(E.C[lo + 1] - E.C[lo], 1e-6), a = P[(lo + n - 1) % n], b = P[lo], c = P[(lo + 1) % n], e = P[(lo + 2) % n];
  for (let k = 0; k < 3; k++) {
    const A = -a[k] + c[k], B = 2 * a[k] - 5 * b[k] + 4 * c[k] - e[k], D = -a[k] + 3 * b[k] - 3 * c[k] + e[k];
    Q[k] = 0.5 * (2 * b[k] + A * u + B * u * u + D * u * u * u); Q[k + 3] = 0.5 * (A + 2 * B * u + 3 * D * u * u);
  }
  return Q;
}
// one fish of an edited school at time t (its seed s): F6 = x, y, z, pitch, heading, speed
const SQ = [0, 0, 0, 0, 0, 0];
// A path school's rock: the top of the rock and coral under a point, for lifting its fish over it. 0.5 m cells, each
// the highest solid point from the school's ceiling (its path's highest point, its bob and 2.5 m over) down 12 m,
// worked out once as fish come by (1 m steps, then 0.25 m); then widened (a cell: the highest of it and its 8
// neighbours) and read smoothly between cells (bilinear), so the fish glide over the coral instead of jumping in steps.
function schTop(E, x, z) {
  if (E.ceil == null) { let c = -1e9; for (const L of [E, E.B]) if (L) for (const p of L.P) c = max(c, p[1]); E.ceil = c + E.bobA + 2.5; E.tR = new Map(); E.tD = new Map(); }
  const raw = (i, k) => {
    const key = i * 65537 + k; let v = E.tR.get(key); if (v !== undefined) return v;
    const px = i * 0.5, pz = k * 0.5; v = -1e9;
    for (let y = E.ceil; y > E.ceil - 12; y -= 1) if (sdAt(px, y, pz) > 0) { let yy = y + 1; while (yy > y && sdAt(px, yy, pz) <= 0) yy -= 0.25; v = yy; break; }
    E.tR.set(key, v); return v;
  };
  const dil = (i, k) => {
    const key = i * 65537 + k; let v = E.tD.get(key); if (v !== undefined) return v;
    v = -1e9; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) v = max(v, raw(i + a, k + b));
    E.tD.set(key, v); return v;
  };
  const gx = x / 0.5, gz = z / 0.5, i = floor(gx), k = floor(gz), fx = gx - i, fz = gz - k;
  const v00 = dil(i, k), v10 = dil(i + 1, k), v01 = dil(i, k + 1), v11 = dil(i + 1, k + 1), lo = max(v00, v10, v01, v11) - 3;
  // (a cell with no rock in reach counts as a little under its neighbours, so the edge of the rock is a slope too)
  const f = (v) => (v < -1e8 ? lo : v);
  return (f(v00) * (1 - fx) + f(v10) * fx) * (1 - fz) + (f(v01) * (1 - fx) + f(v11) * fx) * fz;
}
function schFish(E, s, t, F6) {
  const h1 = schHash(s), h2 = schHash(s + 0.37), h3 = schHash(s + 0.71), d = pathD(E, t) + E.ph + (h1 - 0.5) * E.along;
  twoPos(E, d, SQ);
  const tl = hypot(SQ[3], SQ[5]) || 1, sx = SQ[5] / tl, sz = -SQ[3] / tl, u = E.u;
  const side = ((h2 - 0.5) * 5 + sin(t * 0.6 + s * 40) * 0.5) * E.spr, up = ((h3 - 0.5) * 3.2 + cos(t * 0.5 + s * 31) * 0.4) * E.spr;
  const x = SQ[0] + sx * side, z = SQ[2] + sz * side;
  let y = SQ[1] + E.bobA * sin(TAU * E.bobN * u + E.phb) + up;
  // over the rock and coral, not through it: lifted smoothly over the rock's top under it (schTop), and pitched up or
  // down with the rise of that ahead of it (0.8 m on)
  const y0 = max(min(y, -0.4), sandH(x, z) + 0.45), hx = SQ[3] / tl, hz = SQ[5] / tl;
  const lf = abs(x) < 148 && abs(z) < 148 ? schTop(E, x, z) + 0.45 : -1e9, la = lf > -1e8 ? schTop(E, x + hx * 0.8, z + hz * 0.8) + 0.45 : -1e9;
  y = max(y0, lf);
  const sl = SQ[4] / tl + E.bobA * cos(TAU * E.bobN * u + E.phb) * TAU * E.bobN / E.lc + (max(y0, la) - y) / 0.8;
  F6[0] = x; F6[1] = y; F6[2] = z; F6[3] = clamp(atan2(sl, 1), -0.5, 0.5); F6[4] = atan2(SQ[5], SQ[3]); F6[5] = E.vh ?? E.v; // (5: its speed here, for its tail)
  return F6;
}
REEF.edFish = (E, s, t) => schFish(E, s, t, [0, 0, 0, 0, 0, 0]);
schoolsSet();
// the reef fish to draw (Low, High): those in view, the edited schools' fish where their path has them now
const FQ = [0, 0, 0, 0, 0, 0];
function cullFishE(src, n, dst) {
  if (!SCHE) return cullCopy(src, n, dst, 3, 1, 150);
  const t = F[TIME]; let m = 0;
  for (let i = 0; i < n; i++) {
    const o = i * 8, E = SCHE.get(src[o] * 7919 + src[o + 2]);
    // (round its home as REEF.cullFish: its loop and room for the fish straying from it)
    if (!E) { if (!inView(src[o], src[o + 1], src[o + 2], 9 + src[o + 3] * 1.1, 150)) continue; const d = m++ * 8; for (let k = 0; k < 8; k++) dst[d + k] = src[o + k]; continue; }
    schFish(E, src[o + 4], t, FQ);
    if (!inView(FQ[0], FQ[1], FQ[2], 3, 150)) continue;
    const d = m++ * 8; dst[d] = FQ[0]; dst[d + 1] = FQ[1]; dst[d + 2] = FQ[2]; dst[d + 3] = -2 + FQ[3]; dst[d + 4] = src[o + 4]; dst[d + 5] = FQ[4]; dst[d + 6] = src[o + 6]; dst[d + 7] = src[o + 7];
  }
  return m;
}
// a school's size changed (the studio): the fish again, from those there were (the same seeds; new ones for more)
function fishRebuild() {
  const S = Wd.sch, R = Wd.schR, old = Wd.fish, out = [], nr = [];
  S.forEach((s, j) => {
    const [o0, n0] = R[j], b = SCHB[j], H = schHome(s, b), n = Math.round(schCount(s, b) * FISH_F);   // (1.6: schCount, world.js)
    nr.push([out.length / 8, n]);
    for (let i = 0; i < n; i++) {
      // (the same fish as before, each at its school's home now: schHome, world.js; new ones for more)
      if (n0) { const q = (o0 + (i % n0)) * 8, e = out.length; for (let k = 0; k < 8; k++) out.push(old[q + k]); if (i >= n0) out[e + 4] = Math.random(); out[e] = H[0]; out[e + 1] = H[1]; out[e + 2] = H[2]; out[e + 3] = H[3]; out[e + 5] = H[4]; }
      else out.push(H[0], H[1], H[2], H[3], Math.random(), H[4], s[5], ((s[7] || 0) + 0.5) / 6);
    }
  });
  Wd.fish = new Float32Array(out); Wd.schR = nr; nFish = Wd.fish.length / 8;
  for (const b of [ibFish, ibFishM, ibRFT0, ibRFTM]) if (b) setTimeout(() => b.destroy(), 500);
  ibFish = buf(Wd.fish, BU.VERTEX); ibFishM = ULT ? buf(Wd.fish, BU.VERTEX) : null; FV = new Float32Array(Wd.fish.length + 8);
  ibRFT0 = buf(new Float32Array(Wd.fish.length + 1024), BU.VERTEX); ibRFTM = ULT ? buf(new Float32Array(Wd.fish.length + 1024), BU.VERTEX) : null;
  if (RFON) REEF.setOld(Wd.fish, true);
}
// ---- the mantas edited in the studio (MTB, shaders.js): each on its path, worked out here (cullMantaE: vsManta takes
// them with a.w < -1; the reef fish shy from them where they are; their shadows as the blacktips' are cast). MTE: by
// their circle's centre, as Wd.mantas has it
let MTE = null;
// a manta's circle as a path of 16 points (the way round it swims)
const mantaLoop = (m) => { const P = [], dir = m[5] < 0 ? -1 : 1; for (let k = 0; k < 16; k++) { const a = dir * k / 16 * TAU; P.push([m[0] + m[3] * cos(a), m[1], m[2] + m[3] * 0.75 * sin(a)]); } return P; };
function mantasSet() {
  MTE = null;
  for (const i in MTB) {
    const b = MTB[i], m = MANTA_C[i];
    if (!b || !m || !(b.path || b.path2 || b.speed != null || b.bob)) continue;
    const v = b.speed ?? abs(m[5]) * m[3] * 0.884, rT = turnR('manta', v), E = mkLoop(b.path && b.path.length >= 3 ? b.path : mantaLoop(m), rT); E.rT = rT;
    twoSet(E, b.path2, b.swap, +i + 50);
    Object.assign(E, { i: +i, v, bobA: b.bob ? b.bob[0] : 2.5, bobN: b.bob ? b.bob[1] : 2, ph: schHash(+i + 0.9) * 1000, phb: m[7], sz: mantaSz(+i) });
    (MTE || (MTE = new Map())).set(Math.fround(m[0]) * 7919 + Math.fround(m[2]), E);
  }
}
// where an edited manta is at time t: M6 = x, y, z, pitch, heading, the way it turns (+-1)
const MQ2 = [0, 0, 0, 0, 0, 0];
function mantaAt(E, t, M6) {
  const d = pathD(E, t) + E.ph;
  twoPos(E, d + 1, MQ2); const a2 = atan2(MQ2[5], MQ2[3]);
  twoPos(E, d, SQ); const u = E.u;
  const tl = hypot(SQ[3], SQ[5]) || 1, a1 = atan2(SQ[5], SQ[3]), sl = SQ[4] / tl + E.bobA * cos(TAU * E.bobN * u + E.phb) * TAU * E.bobN / E.lc;
  M6[0] = SQ[0]; M6[1] = min(SQ[1] + E.bobA * sin(TAU * E.bobN * u + E.phb), -0.8); M6[2] = SQ[2];
  M6[3] = clamp(atan2(sl, 1), -0.5, 0.5); M6[4] = a1; M6[5] = wrapA(a2 - a1) < 0 ? -1 : 1;
  return M6;
}
mantasSet();
const MQ = [0, 0, 0, 0, 0, 0];
// (1.6: a manta not there at this hour (MTB hours) is left out; MIDX: Wd.mantas' order (MANTAS) to MANTA_C's)
const MIDX = MANTAS.map((m) => MANTA_C.indexOf(m));
function cullMantaE(src, n, dst) {
  const hid = MIDX.some((k) => !hoursOn(MTB[k]));
  if (!MTE && !hid) return cullCopy(src, n, dst, 4, 1, 250);
  const t = F[TIME]; let m = 0;
  for (let i = 0; i < n; i++) {
    if (hid && !hoursOn(MTB[MIDX[i]])) continue;
    const o = i * 8, E = MTE && MTE.get(src[o] * 7919 + src[o + 2]);
    if (!E) { if (!inView(src[o], src[o + 1], src[o + 2], 4 + src[o + 3], 250)) continue; const d = m++ * 8; for (let k = 0; k < 8; k++) dst[d + k] = src[o + k]; continue; }
    mantaAt(E, t, MQ);
    if (!inView(MQ[0], MQ[1], MQ[2], 4 + E.sz, 250)) continue;
    const d = m++ * 8; dst[d] = MQ[0]; dst[d + 1] = MQ[1]; dst[d + 2] = MQ[2]; dst[d + 3] = -2 + MQ[3]; dst[d + 4] = MQ[4]; dst[d + 5] = MQ[5]; dst[d + 6] = src[o + 6]; dst[d + 7] = src[o + 7];
  }
  return m;
}
if (self.STUDIO) self.SCHDEV = { dens: DENS, set: schoolsSet, rebuild: fishRebuild, fish: schFish, pos: schPos, loop: schLoop, E: () => SCHE, schb: SCHB, schx: SCHX, nFish: () => nFish, mtb: MTB, btb: BTB, mantasSet, mantaAt, MTE: () => MTE, mantaLoop, BT: () => BT, btRemake: (i) => btRemake(i), btGen: (i, m) => btGen(i, m), rules: RULES, grb: GRB, sc: () => (SC[0] ? [schoolX(), SC[5], schoolZ(), scR()] : null), dp: () => DP, repod: () => dlpRepod(), pod: () => [NDL, NCALF], dv: () => DV, jcall: () => JCALL, nsard: NSARD, call: { whale: () => callPass(WHALE_I), marlin: () => callPass(MARLIN_I), grey: () => callPass(GREY_I), sardines: () => newSchool(true), dolphins: () => callDolphins(), dragonfish: () => callDeep(true), lanternfish: () => callDeep(false), jellies: () => callJellies() } };
if (RFON) {
  const ob = (d, o, n, M) => n && REEF.addObstacles(d, o, n, M.vb);
  for (let i = 0; i < 12; i++) { const g = Wd.solids.ranges[i]; ob(Wd.solids.data, g[0], g[1], meshes[i]); }
  for (let i = 0; i < NCHUNK; i++) ob(Wd.chunks[i].data, 0, Wd.chunks[i].n, meshes[14 + i]);
  for (let i = 0; i < PROPM.length; i++) ob(Wd.props[i].data, 0, Wd.props[i].n, meshes[PROPM[i]]);
}
Q.writeTexture({ texture: tVol }, Wd.volD, { bytesPerRow: NX, rowsPerImage: NY / 2 }, [NX / 2, NY / 2, NZ / 2]);
Q.writeTexture({ texture: tMap }, Wd.gm, { bytesPerRow: 2048 }, [512, 512]);

// ---------------------------------------------------------------- one-time bakes: clouds, detail texture, shadow map
{ // (the clouds, raymarched once: in bands, each its own submission, so no one piece of GPU work runs long)
  const m = mod(W_CLOUD), p = device.createRenderPipeline({ layout: 'auto', vertex: { module: m, entryPoint: 'vs' }, fragment: { module: m, entryPoint: 'fs', targets: [{ format: HDR }] } });
  const ub = device.createBuffer({ size: 16, usage: BU.UNIFORM | BU.COPY_DST }); Q.writeBuffer(ub, 0, new Float32Array([...SUN, 0]));
  const bg = device.createBindGroup({ layout: p.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: ub } }] });
  for (let y = 0, n = 8; y < n; y++) {
    const e = device.createCommandEncoder(), r = e.beginRenderPass({ colorAttachments: [colorAtt(tCloud.createView(), y === 0)] });
    r.setPipeline(p); r.setBindGroup(0, bg); r.setScissorRect(0, y * CLH / n, CLW, CLH / n); r.draw(3); r.end(); Q.submit([e.finish()]);
  }
}
{
  const m = mod(W_DETAIL), p = device.createRenderPipeline({ layout: 'auto', vertex: { module: m, entryPoint: 'vs' }, fragment: { module: m, entryPoint: 'fs', targets: [{ format: 'rgba8unorm' }] } });
  const e = device.createCommandEncoder();
  let r = e.beginRenderPass({ colorAttachments: [colorAtt(tDetail.createView({ baseMipLevel: 0, mipLevelCount: 1 }), true)] });
  r.setPipeline(p); r.draw(3); r.end();
  for (let i = 1; i < 11; i++) {
    r = e.beginRenderPass({ colorAttachments: [colorAtt(tDetail.createView({ baseMipLevel: i, mipLevelCount: 1 }), true)] });
    r.setPipeline(pMip8); r.setBindGroup(0, blitBG(tDetail.createView({ baseMipLevel: i - 1, mipLevelCount: 1 }))); r.draw(3); r.end();
  }
  r = e.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: tShadow.createView(), depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' } });
  r.setBindGroup(0, bg0s);
  r.setPipeline(pTerrSh);
  r.setVertexBuffer(0, vbTerrain); r.setVertexBuffer(1, ibSolids); r.setIndexBuffer(ibTerrain, 'uint32');
  r.drawIndexed(T.ib.length, 1, 0, 0, nSolid);
  r.setPipeline(pSolidSh); r.setVertexBuffer(0, vbMesh); r.setIndexBuffer(ibMesh, 'uint32');
  for (let i = 0; i < 12; i++) { const g = Wd.solids.ranges[i]; if (g[1]) r.drawIndexed(meshes[i].ib.length, g[1], meshes[i].i0, meshes[i].v0, g[0]); }
  // small rocks, sponges and corals (~35M triangles) only on High: too much for a phone's driver
  if (!LV) for (let i = 0; i < NCHUNK; i++) { r.setVertexBuffer(1, ibChunk[i]); r.drawIndexed(meshes[14 + i].ib.length, Wd.chunks[i].n, meshes[14 + i].i0, meshes[14 + i].v0, 0); }
  if (!LV) for (let i = 0; i < PROPM.length; i++) if (Wd.props[i].n) { const m = meshes[PROPM[i]]; r.setVertexBuffer(1, ibProp[i]); r.drawIndexed(m.ib.length, Wd.props[i].n, m.i0, m.v0, 0); }
  r.setPipeline(pLeafSh); r.setVertexBuffer(0, ibBig); r.draw(6, Wd.big.n);
  r.end();
  Q.submit([e.finish()]);
}
// the GPU has its own copies now: let go of the generator's (about 300 MB)
for (const o of [Wd.big, Wd.bigF, Wd.small, ...Wd.chunks, ...Wd.props]) o.buf = o.data = 0;
Wd.glints = Wd.volD = Wd.gm = T.vb = T.ib = 0; // (T.wp and T.wn go once the sharks have found their loops)

// ---------------------------------------------------------------- render targets (rebuilt on resize)
// The scene is drawn at `pix` pixels and scaled up to the window. frame() tunes it and the draw distance scale `det`
// for 60 fps; both start where the last visit left them.
// On High and Ultra the draw distance is kept: when frames are too slow the resolution goes down to half (a quarter of
// the pixels) before it is touched, and then by 15% at most (DETMIN), so rocks, corals and plants never grow in close
// (at 40% they had come up at 36-52 m instead of 91-130); lower levels as before (resolution to 70%, distance to 40%).
const PIXMAX = 2560 * 1440, PIXMIN = mob ? 25e4 : 5e5, DETMIN = LV ? 0.4 : 0.85, PIXMID = LV ? 2 : 4;
let W = 0, H = 0, DW = 0, DH = 0, pix = +SV[1] || (LV > 1 ? 41e4 : mob ? 1280 * 720 : PIXMAX), det = max(+SV[2] || 1, DETMIN), dynN = 0, dynT = 0, dynG = 0, dynGN = 0, dynBad = 0, dynOk = 0, dynWait = 3;
// (the scene's groups, for the detailed timing (see the timing below); here because resize() builds a pass for each)
const SPART = ['floor', 'big rocks', 'rock chunks', 'corals+sponges', 'animals', 'plants', 'particles+surface'], NSP = SPART.length;
let passScene, passSplit = [], passRays, passBlur, bgBlur, passPost, bgRays, bgPost, bloomPass = [], bloomBG = [], targets = [];
const NB = 6;
function resize() {
  DW = max(2, round(canvas.clientWidth * devicePixelRatio)); DH = max(2, round(canvas.clientHeight * devicePixelRatio));
  const s = min(1, sqrt(pix / (DW * DH)));
  const w = max(2, round(DW * s) & ~1), h = max(2, round(DH * s) & ~1);
  if (w === W && h === H) return;
  dynN = dynG = dynGN = 0; dynT = -300; // let the new size settle before measuring again
  W = w; H = h; canvas.width = W; canvas.height = H;
  ctx.configure({ device, format: FMT, alphaMode: 'opaque' });
  for (const t of targets) t.destroy();
  const tMS = tex(AA > 1 ? W : 1, H, HDR, TU.RENDER_ATTACHMENT, { samples: AA }), tDp = tex(W, H, DEPTH, TU.RENDER_ATTACHMENT | TU.TEXTURE_BINDING, { samples: AA });
  const tRes = tex(W, H, HDR, TU.RENDER_ATTACHMENT | TU.TEXTURE_BINDING), tRay = tex(W / 2, H / 2, HDR, TU.RENDER_ATTACHMENT | TU.TEXTURE_BINDING), tRay2 = tex(W / 2, H / 2, HDR, TU.RENDER_ATTACHMENT | TU.TEXTURE_BINDING);
  targets = [tMS, tDp, tRes, tRay, tRay2];
  if (ULT) {
    MW = max(2, W >> 1); MH = max(2, H >> 1);
    const tMs = tex(MW, MH, HDR, TU.RENDER_ATTACHMENT, { samples: AA }), tMd = tex(MW, MH, DEPTH, TU.RENDER_ATTACHMENT, { samples: AA }), tMir = tex(MW, MH, HDR, TU.RENDER_ATTACHMENT | TU.TEXTURE_BINDING);
    targets.push(tMs, tMd, tMir); bg0 = mkBG0(ubo, tShadow, tMir);
    passMir = { colorAttachments: [{ view: tMs.createView(), resolveTarget: tMir.createView(), loadOp: 'clear', storeOp: 'discard', clearValue: [0, 0, 0, 1] }],
      depthStencilAttachment: { view: tMd.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'discard' } };
  }
  const bl = [];
  for (let i = 0; i < NB; i++) { const t = tex(max(1, W >> (i + 1)), max(1, H >> (i + 1)), HDR, TU.RENDER_ATTACHMENT | TU.TEXTURE_BINDING); bl.push(t); targets.push(t); }
  const vDp = tDp.createView(), vRes = tRes.createView(), vRay = tRay.createView(), vRay2 = tRay2.createView(), vBl = bl.map((t) => t.createView());
  // without anti-aliasing (Low) the scene goes straight into the resolve target, and tMS is one unused column
  passScene = { colorAttachments: [{ view: AA > 1 ? tMS.createView() : vRes, resolveTarget: AA > 1 ? vRes : undefined, loadOp: 'clear', storeOp: AA > 1 ? 'discard' : 'store', clearValue: [0, 0, 0, 1] }],
    depthStencilAttachment: { view: vDp, depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' } };
  // the same scene in 7 passes, one per group (detailed timing): the first clears, the last resolves, the ones between
  // carry the picture and the depth on
  const vMS = AA > 1 ? tMS.createView() : vRes, kl = NSP - 1;
  passSplit = SPART.map((_, k) => ({ colorAttachments: [{ view: vMS, resolveTarget: AA > 1 && k === kl ? vRes : undefined, loadOp: k ? 'load' : 'clear', storeOp: AA > 1 && k === kl ? 'discard' : 'store', clearValue: [0, 0, 0, 1] }],
    depthStencilAttachment: { view: vDp, depthClearValue: 0, depthLoadOp: k ? 'load' : 'clear', depthStoreOp: 'store' } }));
  passRays = { colorAttachments: [colorAtt(vRay, true)] };
  passBlur = { colorAttachments: [colorAtt(vRay2, true)] };
  bgBlur = device.createBindGroup({ layout: pRB.getBindGroupLayout(0), entries: [{ binding: 0, resource: vRay }] });
  passPost = { colorAttachments: [{ view: null, loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }] };
  bgRays = device.createBindGroup({ layout: pRays.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: ubo } }, { binding: 1, resource: sRep }, { binding: 2, resource: sCmp },
    { binding: 3, resource: tShadow.createView() }, { binding: 4, resource: tWater.createView() }, { binding: 5, resource: vDp }, { binding: 6, resource: tVol.createView() }, { binding: 7, resource: sClamp }] });
  bgPost = device.createBindGroup({ layout: pPost.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: ubo } }, { binding: 1, resource: sClamp }, { binding: 2, resource: vRes },
    { binding: 3, resource: vRay2 }, { binding: 4, resource: vBl[0] }, { binding: 5, resource: vDp }] });
  bloomPass = []; bloomBG = [];
  // down: res -> b0 -> ... -> b5 ; up: b5 -> b4 (additive) ... -> b0
  for (let i = 0; i < NB; i++) { bloomPass.push({ colorAttachments: [colorAtt(vBl[i], true)] }); bloomBG.push(blitBG(i ? vBl[i - 1] : vRes)); }
  for (let i = NB - 1; i > 0; i--) { bloomPass.push({ colorAttachments: [colorAtt(vBl[i - 1], false)] }); bloomBG.push(blitBG(vBl[i])); }
  UB[52] = W; UB[53] = H; UB[54] = 1 / W; UB[55] = 1 / H;
}
resize();
addEventListener('resize', resize);

// ---------------------------------------------------------------- timing (GPU timestamp queries)
// The whole frame, and each part of it: the water texture, the scene, the light shafts (and their blur), the bloom,
// the final image. Each part's start and end are stamped (10 stamps); TP sums each part's time (ms) over the stats
// line's half second, TPN counts the frames (the stats line, H, shows the averages). CPU: the frame's JavaScript.
// Detailed timing (P in developer mode, or ?split=1 in the address) draws the scene as 7 passes, one per group, each
// stamped too (stamps 10-23; the scene's own 2 and 3 are not written then): TS2 and TSN2 sum and count them.
// ?stats=1 in the address shows the stats line from the start (for a phone, with no H key).
const TPART = ['water', 'scene', 'rays', 'bloom', 'final'], TP = new Float64Array(5), TPN = [0], CPU = [0, 0];
const TS2 = new Float64Array(NSP), TSN2 = [0];
let SPLIT = /[?&]split=1/.test(location.search || '');
let qs, qResolve, qRead = [], TS = [];
if (hasTS) {
  qs = device.createQuerySet({ type: 'timestamp', count: 24 });
  qResolve = device.createBuffer({ size: 192, usage: BU.QUERY_RESOLVE | BU.COPY_SRC });
  for (let i = 0; i < 6; i++) {
    const b = device.createBuffer({ size: 192, usage: BU.MAP_READ | BU.COPY_DST });
    const o = { b, busy: false, done: null, split: false };
    o.done = () => {
      const a = new BigInt64Array(b.getMappedRange());
      const ms = Number(a[9] - a[0]) / 1e6; F[GPU] = ms;
      if (ms > 0 && ms < 1e3) {
        for (let k = 0; k < 5; k++) TP[k] += Number(a[k * 2 + 1] - a[k * 2]) / 1e6;
        if (o.split) { TP[1] += Number(a[23] - a[10]) / 1e6 - Number(a[3] - a[2]) / 1e6; for (let k = 0; k < NSP; k++) TS2[k] += Number(a[11 + k * 2] - a[10 + k * 2]) / 1e6; TSN2[0]++; }
        TPN[0]++;
      }
      b.unmap(); o.busy = false;
      if (dynT > 0 && ms > 0 && ms < 1e3) { dynG += ms; dynGN++; }
    };
    qRead.push(o);
  }
  for (let k = 0; k < 10; k++) TS.push(k & 1 ? { querySet: qs, endOfPassWriteIndex: k } : { querySet: qs, beginningOfPassWriteIndex: k });
  for (let k = 0; k < 24; k += 2) TS.push({ querySet: qs, beginningOfPassWriteIndex: k, endOfPassWriteIndex: k + 1 }); // TS[10 + k/2]: both
}

// ---------------------------------------------------------------- frame
let hud = /[?&]stats=1/.test(location.search || ''), statsShow = () => {};
let kf = 0, kb = 0, kl = 0, kr = 0, wf = 0, wb = 0, wl = 0, wr = 0, ku = 0, kd = 0, ks = 0, kw = 0, kbk = 0, mdx = 0, mdy = 0, lkx = 0, lky = 0, l2x = 0, l2y = 0, hN = 0, hMax = 0, hMin = 1e9, hPer = 1e9, hLate = 0, hTot = 0, tId = -1, tN = 0, tx0 = 0, ty0 = 0, tx = 0, ty = 0;
// LOOK2: how quickly a turn of the mouse settles (per second: lower glides on longer); SWIM2: the same for the speed
// when swimming without Shift (two stages of it, so about 2 s to get going or to glide to a stop). swx, swy, swz: that speed's
// first stage
// TUNE: developer mode's dials for the feel of moving, in % of the default (100): the inertia of a turn and of the swim
// (higher: a turn glides on longer, the swim starts and stops more softly; the rates above divided by it) and the speed
// of the swim without Shift (7 m/s at 100%) and of a turn of the mouse. K picks an inertia, R a speed, + and - change it
// by 10%, 0 puts it back to 100%; ADJ: the one picked (0 the light, as before)
const TUNE = [100, 100, 100, 100], TUNEN = ['turn inertia', 'swim inertia', 'swim speed', 'turn speed'];
// (1.6) CINE: cinema mode (Ctrl+G), for filming: the view turns through much slower stages (a slow ease in and out of
// every turn, the hand's tremor filtered out) at half the mouse's speed, and you glide at a slow, steady 1.4 m/s (Shift:
// 7 m/s) that eases in and out over a couple of seconds (scuba too: no kicks); the dials (K, R) still scale both
let CINE = false;
let LOOK2 = 11, SWIM2 = 2.2, ADJ = 0,   // (SWIM2: from full speed, half after ~0.8 s, near still after ~2 s: a diver's glide; was 6.5, ~0.6 s)
    swx = 0, swy = 0, swz = 0;
const tuneText = () => `${ADJ === 0 ? '▸' : ' '}light ${(F[LITE] * 100).toFixed(0)}%     `
  + TUNE.map((v, i) => `${ADJ === i + 1 ? '▸' : ' '}${TUNEN[i]} ${v}%${v === 100 ? ' (default)' : ''}${i === 2 ? ` = ${(7 * v / 100).toFixed(1)} m/s` : ''}`).join('     ')
  + `\nK  inertia (turn, swim)     R  speed (swim, turn)     + / -  the one marked ▸ by 10%     0  it back to default`
  + `\n9  the nearest blacktip sprints`
  + `\nnow: resolution ${(sqrt(pix / max(1, min(PIXMAX, DW * DH))) * 100).toFixed(0)}%, draw distance ${(det * 100).toFixed(0)}% (both set by the speed of the frames)`
  + `\nlagoon coral heads: ${HEADS_KEEP ? `${HEADS_KEEP.length} of 9 (?heads=few)` : 'all 9'}, seagrass ${GRASS_ON ? 'on' : 'off (?grass=off)'}`
  + `\ngrown (of all there once were; ?corals= ?carpets= ?fish= in the address, 0-1): corals and sponges ${(CORALS_F * 100).toFixed(0)}%, soft-coral carpets ${(CARPETS_F * 100).toFixed(0)}%, fish ${(FISH_F * 100).toFixed(0)}%  (defaults ${CORALS_D * 100}%, ${CARPETS_D * 100}%, 100%)`;
// NEAR: nothing nearer the eye than this is drawn (3 cm: at 10 cm a small fish swum up to vanished and a bigger one was
// cut open; the depth buffer is 32-bit floats, reversed, so a small near costs no precision)
// TANH: the view's half height, as a tangent, by the mode: scuba 0.414, a 45 degree view up and down (about 73 across on
// a 16:9 screen), as a diver sees through a mask (the water and the glass make things look a third bigger); free swim
// 0.6, 62 degrees (94 across), the wide lens. Eased to the other in about a second when the mode changes (TANH_T)
const TANH_DIVER = 0.414, TANH_WIDE = 0.6, NEAR = 0.03, EXPO = 0.62, RAYS = 0.54;
let TANH = TANH_WIDE, TANH_T = TANH_WIDE;
const submitList = [null];
const rowOrd = new Uint8Array(CELLS);
// Is a sphere (centre x, y, z, radius rad) in view and within the fog's reach (far)? For the swimmers, so the GPU is
// not sent the ones that are not there, behind you or lost in the blue.
// Copies into dst the instances (8 floats each, the first three the middle) of src that are in view: each counted rad0
// + radK times its 4th float across, within far. Returns how many.
function cullCopy(src, n, dst, rad0, radK, far) {
  let m = 0;
  for (let i = 0; i < n; i++) {
    const o = i * 8;
    if (!inView(src[o], src[o + 1], src[o + 2], rad0 + radK * src[o + 3], far)) continue;
    const d = m++ * 8; for (let k = 0; k < 8; k++) dst[d + k] = src[o + k];
  }
  return m;
}
function inView(x, y, z, rad, far) {
  const dx = x - F[CX], dy = y - F[CY], dz = z - F[CZ];
  if (dx * dx + dy * dy + dz * dz > (far + rad) * (far + rad)) return false;
  const zf = dx * F[FX] + dy * F[FY] + dz * F[FZ];
  if (zf < -rad) return false;
  const tx = TANH * W / H, kx = rad * sqrt(1 + tx * tx), ky = rad * sqrt(1 + TANH * TANH);
  return abs(dx * F[RX] + dz * F[RZ]) <= zf * tx + kx && abs(dx * F[UX] + dy * F[UY] + dz * F[UZ]) <= zf * TANH + ky;
}
// Draws the cells of a cell-sorted buffer that are in view and within [minD, maxD) (scaled by `det`, but not for the
// terrain) as merged runs, nearest rows first.
function drawCells(r, start, lo, hi, mar, indexed, verts, minD, maxD) {
  const cx = F[CX], cy = F[CY], cz = F[CZ], fx = F[FX], fy = F[FY], fz = F[FZ], rx = F[RX], rz = F[RZ], ux = F[UX], uy = F[UY], uz = F[UZ];
  const ds = indexed === 1 ? 1 : det * det;
  const tx = TANH * W / H, hw = CELLW * 0.5, ex = hw + mar, min2 = minD * minD * ds, max2 = maxD * maxD * ds;
  for (let k = 0; k < CELLS; k++) {
    const rw = rowOrd[k], row = rw * CELLS, pz = OZ + (rw + 0.5) * CELLW - cz, hz = max(abs(pz) - hw, 0);
    let run = -1;
    for (let x = 0; x <= CELLS; x++) {
      const c = row + x; let v = false;
      if (x < CELLS) {
        const l = lo[c], h = hi[c];
        if (l <= h) {
          const px = OX + (x + 0.5) * CELLW - cx, py = (l + h) * 0.5 - cy, ey = (h - l) * 0.5 + mar, hx = max(abs(px) - hw, 0), h2 = hx * hx + hz * hz;
          if (h2 < max2 && h2 >= min2) {
            const lim = px * fx + py * fy + pz * fz + ex * abs(fx) + ey * abs(fy) + ex * abs(fz);
            if (lim >= 0 && abs(px * rx + pz * rz) - ex * (abs(rx) + abs(rz)) <= lim * tx) v = abs(px * ux + py * uy + pz * uz) - ex * (abs(ux) + abs(uz)) - ey * abs(uy) <= lim * TANH;
          }
        }
      }
      if (v) { if (run < 0) run = c; } else if (run >= 0) {
        const a = start[run], n = start[c] - a;
        if (n > 0) { if (indexed === 1) r.drawIndexed(n * 6, 1, a * 6, 0, nSolid); else if (indexed) r.drawIndexed(indexed.ib.length, n, indexed.i0, indexed.v0, a); else r.draw(verts, n, 0, a); }
        run = -1;
      }
    }
  }
}
// Rocks on the sand slope. Each 10 m cell (100 m2) has a 0.5% chance of a rock; where there is one, the chance of another
// against it is 30%, and of one more after each 30% again: rare, but here and there they pile into outcrops. A hash of the
// cell decides it all, so a rock is always where it was. Only the cells around the camera are kept.
const RKC = 10, RKR = 22, RKM = 8, RKMAX = 64, RK = new Float32Array(RKM * RKMAX * 12), RKN = new Int32Array(RKM), RKS = new Float32Array(RKM * RKMAX * 4);
const ibRock = device.createBuffer({ size: RK.byteLength, usage: BU.VERTEX | BU.COPY_DST });
let rkx = 1e9, rkz = 1e9, rkn = 0;
function slopeRocks() {
  const cx = floor(F[CX] / RKC), cz = floor(F[CZ] / RKC);
  if (cx === rkx && cz === rkz) return;
  rkx = cx; rkz = cz; rkn = 0; RKN.fill(0);
  for (let j = -RKR; j <= RKR; j++) for (let i = -RKR; i <= RKR; i++) {
    const X = cx + i, Z = cz + j;
    if (ihash(X, 1, Z) >= 0.005) continue;
    let x = (X + ihash(X, 2, Z)) * RKC, z = (Z + ihash(X, 3, Z)) * RKC, y = 0, sc = 0.5 + 3.4 * pow(ihash(X, 4, Z), 2.5);
    if (x * x + z * z < 118 * 118) continue;
    for (let k = 0; k < 16; k++) {
      const s = k * 10;
      if (k) {
        if (ihash(X, s, Z) >= 0.3) break;
        // the next one leans against the last, or lies on top of it
        const ps = sc, a = ihash(X, s + 1, Z) * TAU, on = ihash(X, s + 2, Z) < 0.2;
        sc = ps * (0.45 + 0.7 * ihash(X, s + 3, Z));
        const d = (ps + sc) * (on ? 0.25 : 0.62); x += cos(a) * d; z += sin(a) * d; y = on ? y + ps * 0.6 : 0;
      }
      const m = ihash(X, s + 5, Z) * RKM | 0; if (RKN[m] >= RKMAX) continue;
      let q0 = ihash(X, s + 6, Z) - 0.5, q1 = ihash(X, s + 7, Z) - 0.5, q2 = ihash(X, s + 8, Z) - 0.5, q3 = ihash(X, s + 9, Z) - 0.5; const ql = sqrt(q0 * q0 + q1 * q1 + q2 * q2 + q3 * q3) || 1;
      const Y = sandH(x, z) + sc * 0.12 + y, o = (m * RKMAX + RKN[m]) * 12;
      RK[o] = x; RK[o + 1] = Y; RK[o + 2] = z; RK[o + 3] = sc; RK[o + 4] = q0 / ql; RK[o + 5] = q1 / ql; RK[o + 6] = q2 / ql; RK[o + 7] = q3 / ql; RK[o + 8] = 2; RK[o + 9] = ihash(X, s + 4, Z); RK[o + 10] = 1; RK[o + 11] = 0;
      RKN[m]++; RKS[rkn * 4] = x; RKS[rkn * 4 + 1] = Y; RKS[rkn * 4 + 2] = z; RKS[rkn * 4 + 3] = sc * 0.8 + CR; rkn++;
    }
  }
  Q.writeBuffer(ibRock, 0, RK);
}
// The passes of the big swimmers (BIGS in shaders.js). Per swimmer: on (0 no, 1 a pass of its own, 2 called up in
// developer mode, 3 the marlin hunting round the sardines), start time, start x, z, heading x, z, weave phase, when
// to try for the next pass, depth (0: its own), half the length of the pass, length of the animal, with a calf (whales),
// girth (marlin); (1.7) whales: a series of breaths on this pass (1 / 0), where along it the first is (m), how many,
// how far apart (m)
// How hard a swimmer works its tail, from how fast its speed is changing: wider strokes as it speeds up (up to 1.6
// times, mostly the strong first beats of a sprint), narrower as it slows (down to 0.6, nearly a glide), against what
// is a hard push for its size (0.12 of its length per s², about 0.45 m/s² for a blacktip). ES: per swimmer, its speed
// (eased), its acceleration (eased), its effort, set. The effort goes to the shaders with the tail's phase (phPack:
// the phase, under 512, plus 512 for each of 63 steps of effort; shaders.js, unpackPh, takes them apart)
function effort(ES, i, v, L, dt) {
  const o = i * 4;
  if (!ES[o + 3]) { ES[o] = v; ES[o + 1] = 0; ES[o + 2] = 1; ES[o + 3] = 1; return 1; }
  if (!(dt > 0)) return ES[o + 2];
  const vE = ES[o] + (v - ES[o]) * (1 - exp(-dt * 6)), a = (vE - ES[o]) / dt; ES[o] = vE;
  ES[o + 1] += (a - ES[o + 1]) * (1 - exp(-dt * 4));
  ES[o + 2] += (clamp(1 + 0.35 * ES[o + 1] / (0.12 * L), 0.6, 1.6) - ES[o + 2]) * (1 - exp(-dt * 3));
  return ES[o + 2];
}
const phPack = (ph, e) => ph + 512 * Math.round(clamp(e - 0.6, 0, 1) * 63);
const ESB = new Float64Array(BIGS.length * 4);
const SWN = 17, SW = new Float64Array(BIGS.length * SWN), PH = new Float64Array(BIGS.length * 4), PHS = new Float64Array(BIGS.length), KS = new Float64Array(BIGS.length); // PH: last position, PHS: tail phase
const WHALE_I = BIGS.findIndex((b) => b[1] === 0 && b[11] < 0), GREY_I = BIGS.findIndex((b) => b[1] === 4); // (MARLIN_I is in shaders.js)
// where leader i is at time t of its pass, into F[BX..BZ]
function passAt(i, t) {
  const b = BIGS[i], o = i * SWN;
  if (SW[o] === 3) return circleAt();
  if (b[1] === 4) return greyAt((t - SW[o + 1]) * b[3]);
  const h = SW[o + 9], s = (t - SW[o + 1]) * b[3], u = s / (2 * h), w = (b[1] === 4 ? 2 : 4) * sin(u * 9.42 + SW[o + 6]);
  F[BX] = SW[o + 2] + SW[o + 4] * s - SW[o + 5] * w; F[BZ] = SW[o + 3] + SW[o + 5] * s + SW[o + 4] * w;
  // past the end of the pass, and still in sight: it turns out to sea and dives, gently at first
  const e = s - 2 * h; let dv = 0;
  if (e > 0) {
    const ex = SW[o + 2] + SW[o + 4] * 2 * h, ez = SW[o + 3] + SW[o + 5] * 2 * h, rl = sqrt(ex * ex + ez * ez) || 1, f = e * e / (e + 30) * 0.8;
    F[BX] += ex / rl * f; F[BZ] += ez / rl * f; dv = e * e / (e + 40) * 0.45;
  }
  let y = (SW[o + 8] || b[5]) + b[6] * sin(u * TAU + SW[o + 6]) - dv; const sz = SW[o + 10] || b[0];
  // (1.7) a whale's breaths (BRW below): up to just under the surface and back between them, then down to its depth
  passE = 0;
  if (b[1] === 0 && SW[o + 13]) { const B = brW(s, SW[o + 14], SW[o + 15], SW[o + 16], SW[o + 13] === 2); passE = B[0]; if (passE > 0) { const yt = 0.12 - 0.071 * sz; y = mix(y, yt - BRW.dip + BRW.dip * B[1], passE); } }
  // never into the floor: it keeps 5 m (and half its height) above it, following it down
  const cl = 5 + sz * 0.12;
  if (abs(F[BX]) < 150 && abs(F[BZ]) < 150) floorBelow(F[BX], y + cl, F[BZ]); else F[FLR] = sandH(F[BX], F[BZ]);
  F[BY] = min(max(y, F[FLR] + cl), passE > 0 ? 1 : -1 - sz * 0.1);
}
// (1.7) A whale's breathing. Real humpbacks breathe in a series, 3-5 blows 15-30 s apart, near the surface between them,
// then dive for minutes: here a series of 2 or 3 on two passes in three (always when called up), about where the pass
// comes nearest you. For each breath the whale rises in a gentle arc till its blowholes (.33 of its length ahead of its
// middle, .071 above it) are 12 cm out of the water, and goes down again, rolling its back and fin out after them;
// between breaths it stays dip m under (its blowholes), and before the first and after the last it eases from and back
// to its depth over ru and rd m (no steeper than about 11 degrees). w: half of each breath's arc (m).
// passE: how far into its breathing the last passAt found it (0 at its own depth .. 1 near the surface)
const BRW = { dip: 2.6, w: 15, ru: 45, rd: 55 };
let passE = 0;
// at s m along: [how far into the breathing (0-1), how far up one breath's arc (0-1)]
function brW(s, s0, n, sp, all) {
  const s1 = s0 + (n - 1) * sp, W = BRW.w;
  const e = (all ? 1 : sstep(s0 - W - BRW.ru, s0 - W, s)) * sstep(s1 + W + BRW.rd, s1 + W, s);
  const k = clamp(Math.round((s - s0) / sp), 0, n - 1), d = abs(s - s0 - k * sp);
  return [e, d < W ? (1 + cos(PI * d / W)) / 2 : 0];
}
// (developer mode, Shift + Z) the breathing whale, to watch and film it: a cow with her calf, called up as Z calls one,
// but just under the surface the whole way across (brW's all: SW[o + 13] 2), breathing every 45 m (about 19 s), the
// first 20 m into the pass (about 8 s after the call). Shift + Z again while it is on its way: a breath now (its next one
// moved up to start at once, the rest following on as before), unless it is in the middle of one
function breathWhale() {
  const i = WHALE_I, o = i * SWN, b = BIGS[i];
  if ((SW[o] === 1 || SW[o] === 2) && SW[o + 13] === 2) {
    const s = (F[TIME] - SW[o + 1]) * b[3], W = BRW.w, sp = SW[o + 16];
    if (s < SW[o + 14] + (SW[o + 15] - 1) * sp && brW(s, SW[o + 14], SW[o + 15], sp, true)[1] === 0) {
      const s1 = SW[o + 14] + (SW[o + 15] - 1) * sp; SW[o + 14] = s + W + 1; SW[o + 15] = max(1, Math.floor((s1 - SW[o + 14]) / sp) + 1);
      flashMsg('The whale: a breath now'); return;
    }
    if (s < 2 * SW[o + 9]) { flashMsg('The whale is mid-breath: try again in a moment'); return; }
  }
  callWhale(i); SW[o + 11] = 1; SW[o + 13] = 2; SW[o + 16] = 45; SW[o + 14] = 20;
  SW[o + 15] = max(1, Math.floor((2 * SW[o + 9] - BRW.w - BRW.rd - 5 - 20) / 45) + 1);
  flashMsg('The breathing whale (Shift + Z again: a breath now)');
}
// a pass's series: 2 or 3 breaths, 40-65 m apart (17-27 s at a whale's pace), the middle of it near the pass's middle
// (where it comes nearest you), all of it within the pass
function brSet(o, h, on) {
  SW[o + 13] = on ? 1 : 0; if (!on) return;
  const n = rnd() < 0.5 ? 2 : 3, sp = rr(40, 65), lo = BRW.ru + BRW.w + 5, hi = 2 * h - BRW.w - BRW.rd - 5 - (n - 1) * sp;
  SW[o + 15] = n; SW[o + 16] = sp; SW[o + 14] = clamp(h - (n - 1) * sp / 2 + rr(-15, 15), lo, max(lo, hi));
  if (hi < lo) SW[o + 13] = 0; // (too short a pass for it)
}
function startPass(i, t, x0, z0, dx, dz, h, y) {
  const o = i * SWN, b = BIGS[i];
  SW[o] = y ? 2 : 1; SW[o + 1] = t; SW[o + 2] = x0; SW[o + 3] = z0; SW[o + 4] = dx; SW[o + 5] = dz; SW[o + 6] = rr(0, TAU); SW[o + 8] = y; SW[o + 9] = h;
  // no two alike. Whales: two times in five a cow (10% either way) with her calf, otherwise a lone adult of 12-16 m.
  // The marlin: 20% either way in length, 5% in girth. The grey reef shark: 10% either way in length, and 20% stockier
  // than a blacktip, 10% either way (1.08-1.32), the two drawn apart: no two alike
  // (now: its length b[0], 14/13 of it for a lone whale, times its creature's size (fish editor) and a draw, 11% either
  // way at the default (bivSize); the marlin's girth 3%, the grey reef shark's 1.2 times, 6%, both times its vary. A new
  // seed for its looks (BSD), and the calf's with her)
  const bk = BIVB[b[1]], gz = () => 1 + bivK(bk) * gaussJS() * (b[1] === 4 ? 0.06 : 0.03); BSD[i] = rnd();
  if (b[1] === 0) { brSet(o, h, y ? true : rnd() < 2 / 3); SW[o + 11] = rnd() < 0.4 ? 1 : 0; SW[o + 10] = b[0] * (SW[o + 11] ? 1 : 14 / 13) * bivSize(bk); SW[o + 12] = 1; BIGS.forEach((f, j) => { if (f[11] === i) { BSD[j] = rnd(); BFS[j] = bivSize(bk); } }); }
  else if (b[1] === 4) { SW[o + 11] = 0; SW[o + 10] = b[0] * bivSize(bk); SW[o + 12] = 1.2 * gz(); }
  else { SW[o + 11] = 0; SW[o + 10] = b[0] * bivSize(bk); SW[o + 12] = gz(); }
}
// A new pass of leader i past the camera: roughly along the slope (across the line to the atoll's centre), on its
// seaward side. Four tries at a heading; it happens only if all of it is over water at least 105 m deep, and (while
// there are sardines about) never within 80 m of them.
function newPass(i, t) {
  if (BIGS[i][1] === 4) return roamPass(i, t);
  const b = BIGS[i], cx = F[CX], cz = F[CZ], far = SC[0] ? 1 : 0;
  for (let n = 0; n < 4; n++) {
    const a = atan2(cz, cx) + PI / 2 + rr(-0.5, 0.5) + (rnd() < 0.5 ? PI : 0), dx = cos(a), dz = sin(a);
    let l = far ? rr(110, 150) : rr(b[7], b[8]); if (-dz * cx + dx * cz < 0) l = -l; // the side away from the reef
    const x0 = cx - dz * l - dx * b[4], z0 = cz + dx * l - dz * b[4];
    let ok = true;
    for (let k = 0; k <= 12 && ok; k++) {
      const s = k / 12 * 2 * b[4], x = x0 + dx * s, z = z0 + dz * s;
      ok = sandH(x, z) <= -105 && (!far || hypot(x - SC[3], z - SC[4]) > 80 && hypot(x - schoolX(), z - schoolZ()) > 80);
    }
    if (!ok) continue;
    startPass(i, t, x0, z0, dx, dz, b[4], 0);
    return true;
  }
  return false;
}
// The grey reef shark patrols round the atoll near the bottom. Each pass a route is worked out once, a point every
// metre (GR, a route: see mkRoute), then swum along it (greyAt):
//  - along a ring round the atoll at the reef's edge (120-220 m from the centre: wherever you are along that, 20 m
//    either way), wandering in and out a little, about 3 m above the bottom, following it up and down (rising ahead of
//    rocks: the height is the most it needs over the next few metres, smoothed); it starts 250-310 m back along the
//    ring, out of sight (over the rock it keeps above every outcrop, so there it is higher over the gaps between);
//  - half the time, near you, a U-turn: it leaves the atoll (turning out in a quarter circle of about 20 m), swims
//    straight out about 30 m, turns round in a wide U of about 50 m radius, rising to about 10 m below the surface at
//    its far end, swims back in and down, and turns along the ring the other way, back where it came from;
//  - then on along the ring 220-280 m, out of sight again.
// Each of those sizes is drawn afresh every pass, 15% either way. Called up (developer mode): it starts 25 m back
// along the ring through where you are.
// A route (the grey reef shark's, each blacktip's): a point every metre (P: x, y, z; n of them, N at most), U: the
// U-turn's lift there, F: the bottom under it; T, W, L: working space; dx, dz: its heading at the end
const mkRoute = (N) => ({ N, P: new Float64Array(N * 3), U: new Float64Array(N), F: new Float64Array(N), T: new Float64Array(N), W: new Float64Array(N), L: new Float64Array(N), n: 0, dx: 1, dz: 0 });
const GR = mkRoute(1200), GPN = GR.N;
const wrapA = (a) => a - TAU * Math.round(a / TAU);
function greyPath(called) {
  const GP = GR.P, GU = GR.U;
  const cx = F[CX], cz = F[CZ], rcam = hypot(cx, cz), ac = atan2(cz, cx), J = () => rr(0.85, 1.15);
  const rc = called ? clamp(rcam, 30, 260) : clamp(rcam + rr(-20, 20), 120, 220), h = 3 * J(), yTop = -10 * J(), Ru = 50 * J(), Lo = 30 * J(), Rq = 20 * J();
  const uturn = rnd() < 0.5, LA = called ? 25 : 280 * rr(0.9, 1.1), LB = 250 * J(), wph = rr(0, TAU);
  let dir = rnd() < 0.5 ? 1 : -1, a = ac - dir * LA / rc, x = cos(a) * rc, z = sin(a) * rc, hd = a + dir * PI / 2, n = 0;
  // its own route (GRB, the studio): the stretch of its loop by you, from LA m back to LB on, each point at the depth
  // its waypoints give (never under 1.5 m over the bottom), a point every metre
  if (GRB.path && GRB.path.length >= 3) {
    const E = mkLoop(GRB.path, turnR('grey', 0)), Q = [0, 0, 0, 0, 0, 0], N = 400; let best = 0, bd = 1e18; E.rT = turnR('grey', 0);
    twoSet(E, GRB.path2, GRB.swap, rnd() * 99);
    for (let k = 0; k < N; k++) { schPos(E, k * E.L / N, Q); const d = (Q[0] - cx) ** 2 + (Q[2] - cz) ** 2; if (d < bd) { bd = d; best = k * E.L / N; } }
    const len = min(GPN, called ? 300 : LA + LB, E.L * 3 | 0), d0 = best - (called ? 25 : min(LA, E.L * 0.45)), Yw = GR.Yw || (GR.Yw = new Float64Array(GPN));
    for (let k = 0; k < len; k++) { twoPos(E, d0 + k, Q); GP[k * 3] = Q[0]; GP[k * 3 + 2] = Q[2]; GU[k] = 0; Yw[k] = Q[1]; }
    routeFinish(GR, len, h, yTop, Yw);
    return;
  }
  const put = (u) => { if (n < GPN) { GP[n * 3] = x; GP[n * 3 + 2] = z; GU[n] = u; n++; } };
  const step = () => { x += cos(hd); z += sin(hd); };
  // along the ring: heading for its tangent, steering back towards a radius that wanders 12 m in and out, never
  // turning faster than one radian in 25 m
  // (and round the coral: 8 and 14 m ahead it looks at the height of the rock; where it rises 3 m or more above the
  // bottom here, it looks half a radian to either side, 10 m off, and turns hard towards the lower)
  const top = (px, pz) => { if (abs(px) < 150 && abs(pz) < 150) floorBelow(px, -1.5, pz); else F[FLR] = sandH(px, pz); return F[FLR]; };
  const roam = (len) => {
    for (let k = 0; k < len; k++) {
      const p = atan2(z, x), r = hypot(x, z), rt = rc + 12 * sin(n / 70 + wph);
      let want = p + dir * PI / 2 + dir * clamp((r - rt) * 0.03, -0.6, 0.6);
      if (abs(x) < 165 && abs(z) < 165) {
        const here = top(x, z), fc = max(top(x + cos(hd) * 8, z + sin(hd) * 8), top(x + cos(hd) * 14, z + sin(hd) * 14));
        if (fc > here + 3) {
          const fl = top(x + cos(hd + 0.5) * 10, z + sin(hd + 0.5) * 10), fr = top(x + cos(hd - 0.5) * 10, z + sin(hd - 0.5) * 10);
          want = hd + (fl < fr ? 0.9 : -0.9);
        }
      }
      const d = clamp(wrapA(want - hd), -0.06, 0.06);
      hd += d; step(); put(0);
    }
  };
  roam(LA + (uturn ? rr(0, 30) : LB));
  if (uturn) {
    const su = -dir, qn = Rq * PI / 2, un = Ru * PI, tot = 2 * qn + 2 * Lo + un; let m = 0;
    const lift = () => { const f = m / tot; return sstep(0, 0.42, f) * sstep(1, 0.58, f); };
    for (let k = 0; k < qn; k++, m++) { hd += su / Rq; step(); put(lift()); }      // out from the atoll
    for (let k = 0; k < Lo; k++, m++) { step(); put(lift()); }
    for (let k = 0; k < un; k++, m++) { hd += su / Ru; step(); put(lift()); }      // the U, rising
    for (let k = 0; k < Lo; k++, m++) { step(); put(lift()); }                     // back in, going down
    for (let k = 0; k < qn; k++, m++) { hd -= su / Rq; step(); put(lift()); }      // along the ring the other way
    dir = -dir;
    roam(LB);
  }
  routeFinish(GR, n, h, yTop);
}
// A route's finishing: its line smoothed, then its heights (h over the bottom, the U's lift towards yTop)
function routeFinish(R, n, h, yTop, Yw) {
  const GP = R.P, GU = R.U, GF = R.F, GT = R.T, GW = R.W, GL = R.L;
  // the line smoothed (three times over 11 m), so it turns evenly, not by the walker's little steps; its first point
  // put back where it began (and the next 20 m eased onto it)
  const x0 = GP[0], z0 = GP[2];
  for (let pass = 0; pass < 3; pass++) for (const c of [0, 2]) {
    for (let k = 0; k < n; k++) { let sum = 0, cn = 0; for (let j = max(0, k - 5); j <= min(n - 1, k + 5); j++) { sum += GP[j * 3 + c]; cn++; } GT[k] = sum / cn; }
    for (let k = 0; k < n; k++) GP[k * 3 + c] = GT[k];
  }
  { const ex = x0 - GP[0], ez = z0 - GP[2]; for (let k = 0; k < min(n, 20); k++) { const w = 1 - k / 20; GP[k * 3] += ex * w; GP[k * 3 + 2] += ez * w; } }
  R.n = n; { const a = (n - 1) * 3, b = (n - 3) * 3, l = hypot(GP[a] - GP[b], GP[a + 2] - GP[b + 2]) || 1; R.dx = (GP[a] - GP[b]) / l; R.dz = (GP[a + 2] - GP[b + 2]) / l; }
  // The heights, as a shark swims: it sees what is ahead and climbs or dives gently and early, never steeper than 1 in
  // 8 (about 7 degrees), and evenly, not bouncing from one rock to the next.
  //  - GF: the bottom under each point; R: the least height it may be at: 3 m (h) over the bottom, the U's lift towards
  //    10 m down mixed in, never shallower than 3 m;
  //  - Y: what it swims at: R raised to no slope steeper than 1 in 8 either side of its highs, then smoothed twice
  //    over 12 m either way, and again no lower than R and no steeper (so it rises before a rock and comes down after
  //    it, slowly);
  //  - then over the reef its whole body is checked against the rock: the point itself, 1 m above it (the dorsal), 1.2
  //    m below, and 1.3 m to either side (the pectorals), each at least 0.95 m from the rock; where any is not, R there
  //    is raised until it is, and Y is worked out again (up to five times)
  const S = 0.125;
  for (let k = 0; k < n; k++) { const px = GP[k * 3], pz = GP[k * 3 + 2]; if (abs(px) < 150 && abs(pz) < 150) floorBelow(px, -1.5, pz); else F[FLR] = sandH(px, pz); GF[k] = F[FLR]; }
  for (let k = 0; k < n; k++) GT[k] = Yw ? max(min(Yw[k], -1.5), GF[k] + 1.5) : max(min(mix(GF[k] + h, yTop, GU[k]), -3), GF[k] + 1.5); // R (kept in GT; Yw: an edited route's own depths)
  const env = () => {
    for (let k = 1; k < n; k++) GP[k * 3 + 1] = max(GP[k * 3 + 1], GP[k * 3 - 2] - S);
    for (let k = n - 2; k >= 0; k--) GP[k * 3 + 1] = max(GP[k * 3 + 1], GP[k * 3 + 4] - S);
  };
  const smooth = () => {
    for (let k = 0; k < n; k++) { let sum = 0, c = 0; for (let j = max(0, k - 12); j <= min(n - 1, k + 12); j++) { sum += GP[j * 3 + 1]; c++; } GW[k] = sum / c; }
    for (let k = 0; k < n; k++) GP[k * 3 + 1] = GW[k];
  };
  const clear = (k, py) => {
    const px = GP[k * 3], pz = GP[k * 3 + 2], a = max(0, k - 1) * 3, b = min(n - 1, k + 1) * 3;
    const dl = hypot(GP[b] - GP[a], GP[b + 2] - GP[a + 2]) || 1, sx = -(GP[b + 2] - GP[a + 2]) / dl * 1.3, sz = (GP[b] - GP[a]) / dl * 1.3;
    return sdAt(px, py, pz) < -0.95 && sdAt(px, py + 1, pz) < -0.95 && sdAt(px, py - 1.2, pz) < -0.95
      && sdAt(px + sx, py, pz + sz) < -0.95 && sdAt(px - sx, py, pz - sz) < -0.95;
  };
  for (let round = 0; round < 5; round++) {
    // the smooth line, lifted where smoothing took it below R by lifting R itself there and smoothing again, so that
    // it passes over every high in a gentle curve, without a sharp crest (GL: the lifted R)
    for (let k = 0; k < n; k++) GL[k] = GT[k];
    for (let it = 0; it < 6; it++) {
      for (let k = 0; k < n; k++) GP[k * 3 + 1] = GL[k];
      env(); smooth(); smooth();
      let short = 0;
      for (let k = 0; k < n; k++) { const d = GT[k] - GP[k * 3 + 1]; if (d > 0.02) { GL[k] += d * 1.3; short = 1; } }
      if (!short) break;
    }
    for (let k = 0; k < n; k++) GP[k * 3 + 1] = max(GP[k * 3 + 1], GT[k]);
    let raised = false;
    for (let k = 0; k < n; k++) {
      const px = GP[k * 3], pz = GP[k * 3 + 2];
      if (abs(px) > 146 || abs(pz) > 146) continue;
      let y = GP[k * 3 + 1];
      while (y < -2.5 && !clear(k, y)) y += 0.3;
      if (y > GP[k * 3 + 1] + 0.01) { GT[k] = max(GT[k], y); raised = true; }
    }
    if (!raised) break;
  }
  for (let k = 0; k < n; k++) GP[k * 3 + 1] = min(GP[k * 3 + 1], -2.5);
}
// where a shark is s metres along route R (past the end: straight on, about 3 m over the bottom)
function routeAt(R, s) {
  const GP = R.P, GN = R.n, GDX = R.dx, GDZ = R.dz;
  if (GN < 2) { F[BX] = 1e6; F[BY] = -50; F[BZ] = 1e6; return; }
  if (s < GN - 1) {
    // a smooth curve through the points (Catmull-Rom), not straight from one to the next
    const k = max(0, s) | 0, f = max(0, s) - k, p0 = max(0, k - 1) * 3, p1 = k * 3, p2 = min(GN - 1, k + 1) * 3, p3 = min(GN - 1, k + 2) * 3;
    const f2 = f * f, f3 = f2 * f, w0 = -0.5 * f3 + f2 - 0.5 * f, w1 = 1.5 * f3 - 2.5 * f2 + 1, w2 = -1.5 * f3 + 2 * f2 + 0.5 * f, w3 = 0.5 * f3 - 0.5 * f2;
    F[BX] = GP[p0] * w0 + GP[p1] * w1 + GP[p2] * w2 + GP[p3] * w3;
    F[BY] = GP[p0 + 1] * w0 + GP[p1 + 1] * w1 + GP[p2 + 1] * w2 + GP[p3 + 1] * w3;
    F[BZ] = GP[p0 + 2] * w0 + GP[p1 + 2] * w1 + GP[p2 + 2] * w2 + GP[p3 + 2] * w3;
  } else {
    const e = s - (GN - 1), a = (GN - 1) * 3, x = GP[a] + GDX * e, z = GP[a + 2] + GDZ * e;
    if (abs(x) < 150 && abs(z) < 150) floorBelow(x, -1.5, z); else F[FLR] = sandH(x, z);
    F[BX] = x; F[BZ] = z; F[BY] = min(mix(GP[a + 1], F[FLR] + 3, sstep(0, 40, e)), -2.5);
  }
}
const greyAt = (s) => routeAt(GR, s);
// a new patrol, while you are within 330 m of the atoll's centre
function roamPass(i, t) {
  if (hypot(F[CX], F[CZ]) > 330) return false;
  greyPath(false); startPass(i, t, 0, 0, 1, 0, GR.n / 2, 0);
  return true;
}
// Developer mode: leader i comes by now, wherever you are: across the view, 30 m ahead (the marlin 14), at your
// depth (but not too near the surface), from 40 m off to one side
// Called whales: they cross near the surface (7 m down), in the light, along a long straight pass (240 m, about 100
// s), and only then turn out to sea and dive. The line is chosen so that all of it, and the dive after it, is over
// water 25 m deep or more: of 16 headings (and the line moved out to sea, up to 150 m, if none fits where you are),
// the one passing nearest 30 m ahead of you.
function callWhale(i) {
  const fl = sqrt(F[FX] * F[FX] + F[FZ] * F[FZ]) || 1, fx = F[FX] / fl, fz = F[FZ] / fl, h = 120;
  const deep = (x, z) => { if (abs(x) < 150 && abs(z) < 150) floorBelow(x, -1.5, z); else F[FLR] = sandH(x, z); return F[FLR] < -25; };
  const rl = hypot(F[CX], F[CZ]) || 1, ox = F[CX] / rl, oz = F[CZ] / rl;
  for (let out = 0; out <= 150; out += 25) {
    const cx = F[CX] + fx * 30 + ox * out, cz = F[CZ] + fz * 30 + oz * out, a0 = atan2(fz, fx) + PI / 2;
    let best = NaN, bd = 1e9;
    for (let k = 0; k < 16; k++) {
      const a = a0 + k / 16 * TAU, dx = cos(a), dz = sin(a);
      let ok = true;
      for (let s = -h; s <= h + 60 && ok; s += 10) ok = deep(cx + dx * s, cz + dz * s);
      // and the dive's way out to sea from the end
      const ex = cx + dx * h, ez = cz + dz * h, el = hypot(ex, ez) || 1;
      for (let s = 10; s <= 80 && ok; s += 10) ok = deep(ex + ex / el * s, ez + ez / el * s);
      const d = min(k % 8, 8 - k % 8); // as nearly across your view as it can
      if (ok && d < bd) { bd = d; best = a; }
    }
    if (best === best) {
      const dx = cos(best), dz = sin(best);
      startPass(i, F[TIME], cx - dx * h, cz - dz * h, dx, dz, h, -7);
      return;
    }
  }
  const dx = -fz, dz = fx; startPass(i, F[TIME], F[CX] + fx * 30 - dx * h, F[CZ] + fz * 30 - dz * h, dx, dz, h, -7);
}
function callPass(i) {
  if (BIGS[i][1] === 4) { greyPath(true); startPass(i, F[TIME], 0, 0, 1, 0, GR.n / 2, 0); SW[i * SWN] = 2; return; }
  if (BIGS[i][1] === 0) { callWhale(i); return; }
  const b = BIGS[i], ahead = b[1] === 4 ? 16 : b[1] ? 14 : 30, fl = sqrt(F[FX] * F[FX] + F[FZ] * F[FZ]) || 1, fx = F[FX] / fl, fz = F[FZ] / fl, sd = rnd() < 0.5 ? 1 : -1;
  const dx = -fz * sd, dz = fx * sd, y = min(F[CY], b[1] === 4 ? -5 : b[1] ? -4 : -7);
  startPass(i, F[TIME], F[CX] + fx * ahead - dx * 40, F[CZ] + fz * ahead - dz * 40, dx, dz, 40, y);
}
// developer mode: every pass ends now, the sardines and the called deep ones go too, and the next of their own come
// after the usual pause
function sendAway() {
  JCALL.length = 0; // (and the jellies you called)
  for (let i = 0; i < BIGS.length; i++) if (BIGS[i][11] < 0) { SW[i * SWN] = 0; SW[i * SWN + 7] = F[TIME] + rr(BIGS[i][9], BIGS[i][10]); }
  SC[0] = 0; SC[9] = F[TIME] + 30; DV[3] = DV[7] = 0;
  SFC.on = 0; wkReset(); // (and the blacktip called to the surface)
  DP.st = 0; DP.next = F[TIME] + 60; // (and the dolphins)
  SOLO.on = false;
}
// developer mode: a lanternfish shoal (centre 14 m ahead) or a dragonfish (4 m ahead), at your depth, wherever you
// are; they stay there until sent away. DV: shoal x, y, z, on, dragonfish x, y, z, on
const DV = new Float64Array(8);
function callDeep(angler) {
  const fl = sqrt(F[FX] * F[FX] + F[FY] * F[FY] + F[FZ] * F[FZ]) || 1, d = angler ? 4 : 14, o = angler ? 4 : 0;
  DV[o] = F[CX] + F[FX] / fl * d; DV[o + 1] = min(F[CY] + F[FY] / fl * d, -1.5); DV[o + 2] = F[CZ] + F[FZ] / fl * d; DV[o + 3] = 1;
}

// The sardine school: one at a time, in open water (100 m deep or more). Now and then, while you are out there, one
// gathers about 150 m off to seaward, and drifts in to settle 40 m from where you were, 18 m down; there it
// stays, turning through its shapes, until you leave it 500 m behind. It never dives and never goes on its own. Half
// the schools come with a marlin hunting round them (and then no other marlin comes by).
// (Over deep water with no school, a 3 in 4 chance every 10 s; the first try 30 s in, the next 45 s after one is left.)
// SC: on, start x, z, where it settles x, z, depth, start time, seed, with a marlin, when to try for the next
const SC = new Float64Array(10), TR = new Float64Array(33 * 4); let TRT = 0, TRI = 0;
const RS = RULES.sardines, scR = () => RS.radius ?? 7; // (the school's radius: RULES, shaders.js)
const schoolK = () => exp(-(F[TIME] - SC[6]) / (RS.arrive ?? 50));
const schoolX = () => SC[3] + (SC[1] - SC[3]) * schoolK(), schoolZ = () => SC[4] + (SC[2] - SC[4]) * schoolK();
function newSchool(called) {
  const cx = F[CX], cz = F[CZ], rl = hypot(cx, cz) || 1;
  let ox = cx / rl, oz = cz / rl; // out to sea
  if (called) { const fl = sqrt(F[FX] * F[FX] + F[FZ] * F[FZ]) || 1; ox = F[FX] / fl; oz = F[FZ] / fl; }
  const tx = cx + ox * (called ? 45 : 40), tz = cz + oz * (called ? 45 : 40), sx = called ? tx : tx + ox * 110, sz = called ? tz : tz + oz * 110;
  if (!called && (sandH(tx, tz) > -100 || sandH(sx, sz) > -100)) return;
  SC[0] = 1; SC[1] = sx; SC[2] = sz; SC[3] = tx; SC[4] = tz; SC[5] = called ? min(F[CY], -10) : -(RS.depth ?? 18); SC[6] = F[TIME]; SC[7] = rnd(); SC[8] = rnd() < 0.5 ? 1 : 0;
  // called up in developer mode, its marlin (if it has one) is there at once
  const o = MARLIN_I * SWN;
  if (called && SC[8]) { SW[o] = 3; SW[o + 8] = 0; SW[o + 10] = BIGS[MARLIN_I][0] * bivSize('marlin'); SW[o + 12] = 1 + 0.03 * bivK('marlin') * gaussJS(); BSD[MARLIN_I] = rnd(); huntStart(); }
}
function school() {
  const t = F[TIME];
  if (SC[0] && hypot(schoolX() - F[CX], schoolZ() - F[CZ]) > 500) { SC[0] = 0; SC[9] = t + 45; }
  if (!SC[0] && t >= SC[9]) { SC[9] = t + 10; if (hoursOn(RS) && sandH(F[CX], F[CZ]) <= -100 && rnd() < (RS.chance ?? 0.75)) newSchool(false); }   // (1.6: hoursOn)
  // its marlin: it joins the hunt only out of sight, and leaves with the school
  const o = MARLIN_I * SWN;
  if (SW[o] === 3 && !(SC[0] && SC[8])) { SW[o] = 0; SW[o + 7] = t + 30; }
  if (SC[0] && SC[8] && !SW[o] && hypot(schoolX() - F[CX], schoolZ() - F[CZ]) > 260) {
    SW[o] = 3; SW[o + 8] = 0; SW[o + 10] = BIGS[MARLIN_I][0] * bivSize('marlin'); SW[o + 12] = 1 + 0.03 * bivK('marlin') * gaussJS(); BSD[MARLIN_I] = rnd(); huntStart();
  }
  if (SW[o] === 3) hunt(t, F[DT]);
  // the trail the sardines shy from: where the hunting marlin was, kept every 0.1 s for 3.2 s and read back in between
  // samples (so the points the sardines shy from glide along with it, never jump): now, 0.6, 1.2 ... 3 s ago
  // (or a dolphin charging through them: DAT, the leader of the charge)
  const dh = DAT[3] && SC[0], on = (SW[o] === 3 && SC[0]) || dh ? 1 : 0, HX = dh ? DAT[0] : HT[0], HY = dh ? DAT[1] : HT[1], HZ = dh ? DAT[2] : HT[2];
  if ((TRT += F[DT]) >= 0.1) {
    TRT -= 0.1; if (TRT > 0.1) TRT = 0; TRI = (TRI + 1) % 33;
    TR[TRI * 4] = HX; TR[TRI * 4 + 1] = HY; TR[TRI * 4 + 2] = HZ; TR[TRI * 4 + 3] = on;
  }
  for (let k = 0; k < 6; k++) {
    const u = MTO + k * 4, wk = 1 - k / 6.5;
    if (k === 0) { UB[u] = HX; UB[u + 1] = HY; UB[u + 2] = HZ; UB[u + 3] = on; continue; }
    // age k x 0.6 s: between samples j and j + 1 back from the newest (taken TRT s ago)
    const a = (k * 0.6 - TRT) / 0.1, j = floor(a), f = a - j, q0 = ((TRI - j) % 33 + 33) % 33, q1 = ((TRI - j - 1) % 33 + 33) % 33;
    // (a sample from before the hunt began counts for nothing, its position neither)
    const w0 = TR[q0 * 4 + 3], w1 = TR[q1 * 4 + 3], g = w0 && w1 ? f : w1 ? 1 : 0;
    for (let c = 0; c < 3; c++) UB[u + c] = TR[q0 * 4 + c] + (TR[q1 * 4 + c] - TR[q0 * 4 + c]) * g;
    UB[u + 3] = (w0 + (w1 - w0) * f) * wk * wk;
  }
  UB[SCO] = schoolX(); UB[SCO + 1] = SC[5] + (RS.bob ? RS.bob[0] * sin(TAU * F[TIME] / max(RS.bob[1], 1)) : 0); UB[SCO + 2] = schoolZ(); UB[SCO + 3] = SC[0] ? scR() : 0; UB[SCO + 4] = SC[7];
  for (let k = 0; k < 8; k++) UB[DVO + k] = DV[k];
}
// The marlin's hunt round the sardines, swum for real (position, heading and speed carried from frame to frame, the
// turns limited, so it can never cut a corner): it circles slowly 25 m out, charges at 8 m/s on a line through the
// school (a little off its centre), sweeps round in a wide turn at an easier pace and circles again. After 5-6
// charges it leaves on a pass of its own, and the sardines are left in peace.
// HT: x, y, z, heading x, z, speed, state (0 circling, 1 charging, 2 turning back), time in it, charges, charges
// before it leaves, aim off the centre
const HT = new Float64Array(11), hR = () => scR() + 18;
function huntStart() {
  const a = rr(0, TAU), d = rnd() < 0.5 ? 1 : -1;
  HT[0] = schoolX() + hR() * cos(a); HT[1] = SC[5]; HT[2] = schoolZ() + hR() * sin(a); HT[3] = -sin(a) * d; HT[4] = cos(a) * d;
  HT[5] = 1.6; HT[6] = 0; HT[7] = rr(-6, 0); HT[8] = 0; HT[9] = 5 + (rnd() * 2 | 0);
}
function hunt(t, dt) {
  const cx = schoolX(), cz = schoolZ(), dx = HT[0] - cx, dz = HT[2] - cz, r = hypot(dx, dz) || 1;
  let hx = HT[3], hz = HT[4], wx, wz, vt, turn;
  HT[7] += dt;
  // the way round the school it is going, and the line back to its circle
  const s = (hx * -dz + hz * dx) >= 0 ? 1 : -1, k = clamp((r - hR()) / 10, -1, 1);
  const cwx = -dz / r * s - dx / r * k, cwz = dx / r * s - dz / r * k;
  if (HT[6] === 0) {
    wx = cwx; wz = cwz; vt = 1.6; turn = 0.3;
    if (HT[7] > 14) { HT[6] = 1; HT[7] = 0; HT[10] = rr(3.5, 6) * (rnd() < 0.5 ? 1 : -1); }
  } else if (HT[6] === 1) {
    const ax = cx - hz * HT[10] - HT[0], az = cz + hx * HT[10] - HT[2], al = hypot(ax, az) || 1;
    wx = ax / al; wz = az / al; vt = 8; turn = 0.45;
    if ((HT[7] > 2 && r > scR() + 6 && hx * dx + hz * dz > 0) || HT[7] > 12) { HT[6] = 2; HT[7] = 0; HT[8]++; }
  } else {
    wx = cwx; wz = cwz; vt = 2.5; turn = 2.5 / 16; // a turn 16 m across... wide
    if (HT[7] > 9) {
      if (HT[8] >= HT[9]) { // done: off on a pass of its own, straight on from here, then out of sight
        const o = MARLIN_I * SWN, sz = SW[o + 10], sl = SW[o + 12];
        startPass(MARLIN_I, t, HT[0], HT[2], hx, hz, 120, HT[1]); SW[o] = 1; SW[o + 6] = 0; SW[o + 10] = sz; SW[o + 12] = sl; SC[8] = 0;
        return;
      }
      HT[6] = 0; HT[7] = rr(0, 6);
    }
  }
  // turn towards the wanted heading by at most `turn` rad/s, speed up or slow down by 3 m/s each second
  const da = atan2(hx * wz - hz * wx, hx * wx + hz * wz), a = clamp(da, -turn * dt, turn * dt), c = cos(a), sn = sin(a);
  HT[3] = hx * c - hz * sn; HT[4] = hx * sn + hz * c;
  HT[5] += clamp(vt - HT[5], -3 * dt, 3 * dt);
  HT[0] += HT[3] * HT[5] * dt; HT[2] += HT[4] * HT[5] * dt;
  HT[1] += (SC[5] + 2 * sin(t * 0.2) - HT[1]) * min(1, dt * 0.5);
}
function circleAt() { F[BX] = HT[0]; F[BY] = HT[1]; F[BZ] = HT[2]; }
// each swimmer's position, length, heading, kind, tail beat and seed into the uniforms (far away and of no size
// between passes); how far off and to which side the cow is, for her song (audio.js)
function swimmers() {
  const t = F[TIME]; F[WHD] = 1e9;
  if (!stu) school();
  for (let i = 0; i < BIGS.length; i++) {
    const b = BIGS[i], o = 68 + i * 12;
    if (b[11] < 0) {
      // the pass is over once it is done and out of sight: farther than the water lets you see, or down in the dark
      if ((SW[i * SWN] === 1 || SW[i * SWN] === 2) && t > SW[i * SWN + 1] + 2 * SW[i * SWN + 9] / b[3]) {
        passAt(i, t); const dx = F[BX] - F[CX], dy = F[BY] - F[CY], dz = F[BZ] - F[CZ];
        const far = b[1] === 4 ? 190 : 260;
        if (dx * dx + dy * dy + dz * dz > far * far || F[BY] < -170) { SW[i * SWN] = 0; SW[i * SWN + 7] = t + rr(b[9], b[10]); }
      }
      // the marlin keeps to itself: no pass begins until the other one's is over and out of sight (the marlin hunting
      // round the sardines doesn't count: the whales keep 80 m off the school), and no marlin comes by while one hunts.
      // The grey reef shark keeps to its own round, by the reef, and waits for nobody
      let busy = i === MARLIN_I && (SC[0] && SC[8] || DP.st === 2 || DP.st === 3);
      if (!hoursOn(b[1] === 4 ? GRB : b[1] ? RULES.marlin : RULES.whale)) busy = true;   // (1.6: not at this hour: no pass)
      for (let j = 0; j < BIGS.length; j++) if (j !== i && BIGS[j][11] < 0 && (BIGS[j][1] === 4) === (b[1] === 4) && (SW[j * SWN] === 1 || SW[j * SWN] === 2)) busy = true;
      if (!SW[i * SWN] && t >= SW[i * SWN + 7] && (busy || !newPass(i, t))) SW[i * SWN + 7] = t + 2;
    }
    const L = b[11] < 0 ? i : b[11], tl = t - b[14];
    if (!SW[L * SWN] || (SW[L * SWN] !== 3 && tl < SW[L * SWN + 1]) || (b[11] >= 0 && !SW[L * SWN + 11])) { // (a calf only with its mother)
      UB[o] = 1e6; UB[o + 1] = 0; UB[o + 2] = 1e6; UB[o + 3] = 0; UB[o + 4] = 1; UB[o + 5] = 0; UB[o + 6] = 0; UB[o + 7] = 0;
      PH[i * 4 + 3] = 0; if (!stu) BHY[i] = TLY[i] = -99; // (not in the studio: its humpback's breathing swim keeps slot 0's own)
      continue;
    }
    let tx, ty, tz;
    if (SW[L * SWN] === 3) { circleAt(); tx = HT[3]; ty = 0; tz = HT[4]; }
    else {
      // the heading over a second either side (smooth, however its path is drawn), and how the path bends here: the
      // turn between the two halves, per metre, towards the body's side (KS, eased in and out over half a second)
      passAt(L, tl - 1); const ax = F[BX], ay = F[BY], az = F[BZ];
      passAt(L, tl + 1); const nx = F[BX], ny = F[BY], nz = F[BZ];
      passAt(L, tl); tx = nx - ax; ty = ny - ay; tz = nz - az; const tn = sqrt(tx * tx + ty * ty + tz * tz) || 1;
      tx /= tn; ty /= tn; tz /= tn;
      const l1 = hypot(F[BX] - ax, F[BZ] - az) || 1, l2 = hypot(nx - F[BX], nz - F[BZ]) || 1, hh = hypot(tx, tz) || 1;
      const kx = (nx - F[BX]) / l2 - (F[BX] - ax) / l1, kz = (nz - F[BZ]) / l2 - (F[BZ] - az) / l1;
      const k = (kx * tz - kz * tx) / hh / ((l1 + l2) * 0.5);
      KS[i] += (clamp(k, -0.5, 0.5) - KS[i]) * (1 - exp(-F[DT] * 2));
    }
    const sz = b[11] < 0 ? SW[L * SWN + 10] || b[0] : b[0] * BFS[i];
    // (1.7: a calf breathes with its mother: as she nears the surface it comes down from 2 m above her to the depth that
    // puts its own blowholes as far out as hers)
    const pe = SW[L * SWN] === 3 ? 0 : passE, ab = b[11] >= 0 ? mix(b[13], 0.071 * ((SW[L * SWN + 10] || BIGS[L][0]) - sz), pe) : b[13];
    const h = sqrt(tx * tx + tz * tz) || 1, x = F[BX] - tz / h * b[12], y = F[BY] + ab, z = F[BZ] + tx / h * b[12];
    // the tail's phase: a beat for every `stride` body lengths actually swum since the last frame
    const p = i * 4, dt = F[DT], mv = PH[p + 3] ? hypot(x - PH[p], y - PH[p + 1], z - PH[p + 2]) : 0;
    PH[p + 3] = 1; PH[p] = x; PH[p + 1] = y; PH[p + 2] = z;
    PHS[i] = (PHS[i] + (mv < 3 ? mv : b[3] * dt) / (sz * b[2]) * TAU) % (TAU * 64);
    const ef = effort(ESB, i, dt > 0 ? (mv < 3 ? mv : b[3] * dt) / dt : 0, sz, dt);
    UB[o] = x; UB[o + 1] = y; UB[o + 2] = z; UB[o + 3] = sz;
    UB[o + 4] = tx; UB[o + 5] = ty; UB[o + 6] = tz; UB[o + 7] = SW[L * SWN] === 3 ? 0 : clamp(KS[i] * sz, -1.2, 1.2); // (w: the bend, curve() in shaders.js)
    // w: the marlin's and the grey reef shark's girth; a whale's strokes, a calf's smaller (60%)
    UB[o + 8] = b[1]; UB[o + 9] = phPack(PHS[i], ef); UB[o + 10] = BSD[i]; UB[o + 11] = b[1] ? SW[L * SWN + 12] || 1 : b[11] >= 0 ? 0.6 : 1;
    if (b[1] === 0 && !stu) whaleBreath(i, x, y, z, tx, ty, tz, sz, pe, b[11] < 0, PHS[i], UB[o + 11] * ef);
    if (i === 0) {
      const dx = x - F[CX], dy = y - F[CY], dz = z - F[CZ], d = sqrt(dx * dx + dy * dy + dz * dz) || 1;
      F[WHD] = d; F[WHP] = (dx * F[RX] + dz * F[RZ]) / d;
    }
  }
}
// (1.7) Bioluminescence: the dolphins glow (by night now and then: GLOW, dolphinsPod; in the studio with G, by day too):
// the water touching them (their shader, bioG), the foam they make, and on High a glowing trail behind them (vsFog in
// shaders.js) and a burst of flashing plankton where a leap drags air under (splash.js). BIOV: how bright, as it is to
// show on the screen (0: none). For the trail: the PKE of them nearest you, within 60 m and under the water, each with
// the path it has just swum (a point every .25 s, PKH of them: PKM, per one), how wide (its body's girth) and how much
// (its speed)
const PKM = new Map();
let stBio = false, BIOV = 0;
function plankton() {
  GLOW.k += ((F[TIME] < GLOW.until && DP.st ? 1 : 0) - GLOW.k) * (1 - exp(-F[DT] / 2)); // (in and out over a few s)
  BIOV = stu ? (stBio ? (NIGHT ? 1 / NIGHTX : 2.4) : 0) : NIGHT && GLOW.k > 0.01 ? GLOW.k / NIGHTX : 0; UB[WHO + 7] = BIOV;
  if (!pFog || !BIOV) return;
  const t = F[TIME], cx = F[CX], cy = F[CY], cz = F[CZ], C = [];
  const add = (key, x, y, z, v, r, k) => { if (y > 0.2) return; const d = hypot(x - cx, y - cy, z - cz); if (d < 60) C.push([d, key, x, min(y, -0.05), z, r, clamp(v * k, 0, 1)]); };
  // (the width: of the body; the pod, or the studio's dolphin alone)
  if (stu) { if (stDol && SOLO.on) add(SOLO.d, SOLO.p[0], SOLO.p[1], SOLO.p[2], SOLO.d.v || 3, 0.09 * SOLO.d.L, 0.3); }
  else for (const d of DOL) add(d, d.x, d.y, d.z, d.v, 0.09 * d.L, 0.3);
  C.sort((a, b) => a[0] - b[0]);
  for (let e = 0; e < PKE; e++) {
    const o = PKO + e * (PKH + 1) * 4, c = C[e];
    if (!c) { UB[o + 1] = 0; UB[o + 2] = 0; continue; }
    const [, key, x, y, z, r, st] = c;
    let h = PKM.get(key); if (!h) PKM.set(key, (h = { H: new Float32Array(PKH * 4), n: 0, t: -1e9, seen: t }));
    if (h.n && hypot(x - h.H[0], y - h.H[1], z - h.H[2]) > 4) h.n = 0; // (it jumped: a new path)
    if (t - h.t >= 0.25) { h.H.copyWithin(4, 0, (PKH - 1) * 4); h.H[0] = x; h.H[1] = y; h.H[2] = z; h.H[3] = t; h.n = min(h.n + 1, PKH - 1); h.t = t; }
    h.seen = t;
    UB[o] = r; UB[o + 1] = st; UB[o + 2] = 1 + h.n; UB[o + 3] = 0;
    UB[o + 4] = x; UB[o + 5] = y; UB[o + 6] = z; UB[o + 7] = t;
    UB.set(h.H.subarray(0, h.n * 4), o + 8);
  }
  for (const [k, h] of PKM) if (t - h.seen > 3) PKM.delete(k);
}
// (1.7) A whale breathing (its pass's series: passAt, brW; the studio's breathing swim): when its blowholes come out of
// the water, its blow (High detail: SPL.blow, splash.js) and its sound, a big breath out heard 300 m off; half the
// time, a little before, a burst of air let out under the water (Ultra: whaleBubbles); while any of its back is out,
// its wake (trail 4, the cow's or the lone whale's): from the middle of the part that is out, as wide as it (wkS); and
// as it rolls down again after a breath its flukes lift out of the water and go back in, each time with a splash
// (SPL.emit, the 'fluke' outline). BHY: each one's blowholes' height last frame (-99: not about); TLY: its flukes'
const WCF = [], ss1 = (a, b, x) => sstep(a, b, x); // (the flukes' trailing edge last frame, per whale: for its speed)
const BHY = new Float64Array(BIGS.length).fill(-99), TLY = new Float64Array(BIGS.length).fill(-99), TLO = new Uint8Array(BIGS.length), WBB = new Float64Array(BIGS.length);
const WIND = [-1.1, 0.35]; // (the trade wind, from the east, m/s: it carries the blow away)
// (the white water along a whale's sides: the cow's or the lone whale's, as whaleBreath last found it, k fading it in and
// out; into the uniform block each frame, whaleUB)
const WHS = { k: 0, x: 0, z: 0, hx: 1, hz: 0, m0: 0, m1: 0, mb: 0, w: new Float32Array(8), t: -1 };
function whaleUB() {
  if (WHS.t !== F[TIME]) WHS.k *= exp(-F[DT] * 1.5); WHS.t = -1; // (no whale this frame: it fades)
  UB[WHO] = WHS.x; UB[WHO + 1] = WHS.z; UB[WHO + 2] = WHS.hx; UB[WHO + 3] = WHS.hz;
  UB[WHO + 4] = WHS.m0; UB[WHO + 5] = WHS.m1; UB[WHO + 6] = WHS.k > 0.01 && hypot(WHS.x - F[CX], WHS.z - F[CZ]) < 200 ? WHS.k : 0; // ([WHO + 7]: plankton's BIOV)
  UB.set(WHS.w, WHO + 8);
}
// a table of [x, v] (HBK's top line, half width) at x, straight between its points
const hbkAt = (T, x) => { if (x <= T[0][0]) return T[0][1]; for (let k = 1; k < T.length; k++) if (x <= T[k][0]) return mix(T[k - 1][1], T[k][1], (x - T[k - 1][0]) / (T[k][0] - T[k - 1][0])); return T[T.length - 1][1]; };
function whaleBreath(i, x, y, z, tx, ty, tz, sz, pe, lead, ph, amp) {
  const t = F[TIME], dt = F[DT], cp = hypot(tx, tz) || 1, hx = tx / cp, hz = tz / cp;
  // a point mx along its body (model units, -.5 tail .. .5 snout), my above its axis: height, and where it is on the water
  const up = (mx, my) => y + sz * (mx * ty + my * cp), ox = (mx, my) => (mx * cp - my * ty) * sz;
  const bh = up(0.33, 0.071), was = BHY[i]; BHY[i] = bh;
  const bx = x + hx * ox(0.33, 0.071), bz = z + hz * ox(0.33, 0.071);
  const d = hypot(bx - F[CX], bh - F[CY], bz - F[CZ]);
  if (was > -90 && pe > 0) {
    if (was < 0 && bh >= 0) {
      if (pSpl && d < 420) SPL.blow({ x: bx, y: bh, z: bz, len: sz, wind: WIND });
      // (and a small splash as the head breaks the surface: the water pushed up and off it, along the head from the
      // blowholes to the snout as it comes out, the shape of the head from above)
      if (pSpl && d < 150) {
        const vy = (bh - was) / max(dt, 1e-3), hl = 0.17 * sz;
        SPL.emit({ kind: 'exit', x: bx, y: bh, z: bz, v: [hx * 2.4, clamp(vy, 0.6, 2), hz * 2.4], len: sz, width: 0.12 * sz, mass: 1.6 * sz * sz * sz,
          flat: 0, species: 'whaleHead', section: 'top', heading: [hx, hz], first: true,
          contact: { p0: [bx, bz], p1: [bx + hx * hl, bz + hz * hl], ts: max(0.4, hl / 2.4), w: 0.06 * sz } });
      }
      if (SPL.blowS && d < 300) SPL.blowS((1 - d / 300) ** 2 * min(1, sz / 13), F[CY] < 0, clamp((((bx - F[CX]) * F[RX] + (bz - F[CZ]) * F[RZ]) / max(d, 1)) * 0.8, -1, 1));
    }
    if (was < -2.5 && bh >= -2.5 && rnd() < 0.5) WBB[i] = t + 1.2;
  }
  if (t < WBB[i]) whaleBubbles(bx, bh, bz, sz, hx, hz);
  // the flukes (their middle, .48 back, on the axis, beating up and down as the shaders beat them: bwave, its tail's phase
  // ph and stroke amp): out and back in, each a splash the shape of the flukes from above, the bigger the faster they go
  // through (High detail, within 150 m). 3 cm either way of the surface to count, so a fluke just touching it is no
  // splash every frame
  const bw = (0.003 + 0.05 * amp * Math.pow(sstep(0.1, -0.56, -0.48), 1.6)) * sin(ph - 0.48 * mix(5.5, 7.2, amp));
  const fy = up(-0.48, 0) + bw * sz * cp, fw = TLY[i];
  const cross = fw > -90 && (TLO[i] === 0 ? fy >= 0.03 : fy < -0.03);
  TLY[i] = fy; if (fy >= 0.03) TLO[i] = 1; else if (fy < -0.03) TLO[i] = 0;
  if (cross && pe > 0 && pSpl && dt > 0) {
    const fx = x + hx * ox(-0.48, 0), fz = z + hz * ox(-0.48, 0);
    if (hypot(fx - F[CX], fz - F[CZ]) < 150) {
      // out and in alike: white water only where they cut the surface, a line across them tip to tip (the splash's line
      // of contact across, its direction the span's), as deep as their chord; going in, a burst of the air they take
      // under with them, just under the surface (depth: no trail of bubbles down a dive path, as a dolphin's: they go
      // in gently)
      const v0 = (fy - fw) / dt, out = fy >= 0, vy = (out ? 1 : -1) * max(abs(v0) * 1.5, 1.2), sx = -hz, sz2 = hx, hs = 0.17 * sz;
      SPL.emit({ kind: out ? 'exit' : 'entry', x: fx, y: fy, z: fz, v: [sx * 0.3, vy, sz2 * 0.3], len: sz, width: 0.03 * sz, mass: 1.6 * sz * sz * sz,
        flat: 0.25, species: 'fluke', section: 'top', heading: [hx, hz], first: true, lead: 0.02 * sz, tau: 0.6, depth: 0.5,
        contact: { p0: [fx - sx * hs, fz - sz2 * hs], p1: [fx + sx * hs, fz + sz2 * hs], ts: 0.12, w: 0.035 * sz } });
    }
  }
  // while they are out: water pouring off their trailing edge (and most at the tips and the notch), a curtain of threads
  // pinching into drops (SPL.shed: High detail, within 80 m), each let go with a little of the edge's own speed
  if (pSpl && fy > 0.02 && dt > 0 && pe > 0 && hypot(x - F[CX], z - F[CZ]) < 80 + sz) {
    const sx = -hz, sz2 = hx, PF = WCF[i] || (WCF[i] = new Float64Array(26 * 3));
    for (let k = 0; k < 26; k++) {
      const c = k / 12.5 - 1, ac = abs(c), mx = -0.5 - 0.018 * ac + 0.012 * ss1(0.12, 0, ac);       // (swept back to the tips, notched in the middle)
      const bwk = (0.003 + 0.05 * amp * Math.pow(sstep(0.1, -0.56, mx), 1.6)) * sin(ph + mx * mix(5.5, 7.2, amp));
      const py = up(mx, bwk), o3 = k * 3, px = x + hx * ox(mx, bwk) + sx * c * 0.176 * sz, pz = z + hz * ox(mx, bwk) + sz2 * c * 0.176 * sz;
      const vx = (px - PF[o3]) / dt, vy = (py - PF[o3 + 1]) / dt, vz = (pz - PF[o3 + 2]) / dt, ok = WCF[i].ok;
      PF[o3] = px; PF[o3 + 1] = py; PF[o3 + 2] = pz;
      if (py <= 0.01 || !ok) continue;
      const rate = (33 + 60 * ss1(0.8, 1, ac) + 45 * ss1(0.12, 0, ac)) * min(1, sz / 13) * dt * (SPL.keep ?? 1);
      for (let n = rate + rnd() | 0; n > 0; n--) {
        const thr = rnd() < 0.6, r = (thr ? 0.006 + 0.008 * rnd() : 0.003 + 0.008 * rnd() ** 2) * Math.sqrt(sz / 4); // (streams a few cm thick)
        SPL.shed(px + (rnd() - 0.5) * 0.06 * sz / 13, py - 0.02, pz + (rnd() - 0.5) * 0.06 * sz / 13,
          [vx * 0.35 + (rnd() - 0.5) * 0.2, min(vy * 0.3, 0.3) - 0.2 * rnd(), vz * 0.35 + (rnd() - 0.5) * 0.2], r, thr ? 7 : 0);
      }
    }
    WCF[i].ok = true;
  } else if (WCF[i]) WCF[i].ok = false;
  // the white water along its sides (whaleSide in shaders.js) and a narrow churned streak behind (trail 4): where along it
  // its back is out (its top line, every 2.5% of its length; the flukes apart), and how wide it is where the water meets
  // it (its cross-section an ellipse between its top and bottom lines, as wide as its half width table: cut by the water)
  if (lead) {
    const T = HBK.top, Bt = HBK.bot, Hw = HBK.hw, w = WK[4]; let top = -9, m0 = 9, m1 = -9;
    for (let mx = -0.45; mx <= 0.5; mx += 0.025) { const h = up(mx, hbkAt(T, mx)); if (h > top) top = h; if (h > 0) { m0 = min(m0, mx); m1 = max(m1, mx); } }
    const out = m1 >= m0 && pe > 0; WHS.t = F[TIME];
    WHS.k += ((out ? 1 : 0) - WHS.k) * (1 - exp(-dt * (out ? 6 : 1.5)));
    if (out) {
      m0 -= 0.0125; m1 += 0.0125;
      for (let k = 0; k < 8; k++) {
        const mx = m0 + (m1 - m0) * k / 7, tp = hbkAt(T, mx), bt = hbkAt(Bt, mx), yc = (tp + bt) / 2, rv = (tp - bt) / 2;
        const hwat = -(y + sz * mx * ty) / (sz * cp), e = (hwat - yc) / max(rv, 1e-4);
        WHS.w[k] = abs(e) < 1 ? hbkAt(Hw, mx) * sz * sqrt(1 - e * e) : 0;
      }
      WHS.m0 = m0 * sz * cp; WHS.m1 = m1 * sz * cp; WHS.x = x; WHS.z = z; WHS.hx = hx; WHS.hz = hz; WHS.mb = m0;
      w.sc = 1.4; w.until = t + 2.5;
    }
    const m = WHS.mb ?? 0, s = clamp(top / 0.25, 0, 1);
    if (t < (w.until || 0)) wakeRec(4, x + hx * ox(m, 0), z + hz * ox(m, 0), pe > 0 ? s : 0);
  }
}
// the air a whale lets out just under the surface (Ultra, with your own breath's bubbles): big ones, 1-4 cm, rising
// fast, from its blowholes, within 50 m of you
function whaleBubbles(x, y, z, sz, hx, hz) {
  if (!ULT || !(F[DT] > 0) || hypot(x - F[CX], z - F[CZ]) > 50) return;
  let n = F[DT] * 160 * min(1, sz / 13) + rnd(); n |= 0;
  for (let k = 0; k < n && dbN < DBN; k++) {
    const o = dbN++ * 10, r = 0.004 + 0.03 * rnd() ** 2.5, a = rnd() * TAU, q = rnd() * 0.4 * sz / 13;
    DBS[o] = x + cos(a) * q - hx * rnd() * 0.5; DBS[o + 1] = y - 0.1; DBS[o + 2] = z + sin(a) * q - hz * rnd() * 0.5;
    DBS[o + 3] = cos(a) * 0.3; DBS[o + 4] = 0.4 + 0.4 * rnd(); DBS[o + 5] = sin(a) * 0.3;
    DBS[o + 6] = r; DBS[o + 7] = DBS[o + 1]; DBS[o + 8] = 0; DBS[o + 9] = rnd();
  }
}
// The torch: held below and right of the eye, aimed where the view will be in a moment (it follows the view a little
// late, as a hand would) at a point 12 m ahead; it takes a few frames to come on or go off. TORCH is its brightness.
const TORCH = 40 / UWL; // the torch as bright as before the water was darkened (UWL, in render)
function torchAim() {
  const fx = F[FX], fy = F[FY], fz = F[FZ];
  if (F[TDX] === 0 && F[TDY] === 0 && F[TDZ] === 0) { F[TDX] = fx; F[TDY] = fy; F[TDZ] = fz; }
  const k = 1 - exp(-F[DT] * 12), ki = 1 - exp(-F[DT] * 20);
  F[TDX] += (fx - F[TDX]) * k; F[TDY] += (fy - F[TDY]) * k; F[TDZ] += (fz - F[TDZ]) * k;
  F[TORI] += (F[TOR] - F[TORI]) * ki; if (F[TORI] < 1e-3) F[TORI] = 0;
  const ox = F[RX] * 0.28 - F[UX] * 0.3 + fx * 0.15, oy = -F[UY] * 0.3 + fy * 0.15, oz = F[RZ] * 0.28 - F[UZ] * 0.3 + fz * 0.15;
  let dx = F[TDX] * 12 - ox, dy = F[TDY] * 12 - oy, dz = F[TDZ] * 12 - oz; const dl = sqrt(dx * dx + dy * dy + dz * dz);
  UB[60] = F[CX] + ox; UB[61] = F[CY] + oy; UB[62] = F[CZ] + oz; UB[63] = F[CY] < 0 ? F[TORI] * TORCH * (NIGHT ? NIGHTX ** -0.7 : 1) : 0; // (by night, the eye open wide: the torch the brighter)
  UB[64] = dx / dl; UB[65] = dy / dl; UB[66] = dz / dl; UB[67] = starB; // (td.w: the Stars setting, by night)
}
const torchT = () => { F[TOR] = 1 - F[TOR]; $('t').className = F[TOR] ? 'on' : ''; if (tick) tick(F[TOR]); };
if (NIGHT) { F[TOR] = 1; $('t').className = 'on'; } // (by night the torch is on from the start)
// (and how bright its stars and the Milky Way are shown: the real sky can be fainter than you like; kept)
let starB = 1;
if (NIGHT) {
  const sl = $('nsl'), so = $('nso'), set = (v) => { starB = 2 ** v; so.value = '×' + starB.toFixed(2); };
  $('ns').hidden = false; let v0 = 0; try { v0 = +(localStorage.atollStars || 0); } catch {} sl.value = v0; set(v0);
  sl.oninput = () => { set(+sl.value); keep('atollStars', sl.value); };
}
// (a night seen: remembered, for the Time row that will show in the menu once the night is released: quality.js)
if (NIGHT) keep('atollNightSeen', 1);
// open water: nothing bright in view (no sand, no coral), so the picture is opened up there, to OPENX at the open sea
// over the reef's outer edge (oceanAt: 0 on the reef, 1 some 25 m out), eased over a few seconds (opnE) so crossing
// the edge never jumps; under the water only, the Light setting on top
const OPENX = 1.5; let opnE = -1;
function render() {
  // camera basis (right vector is horizontal)
  const cx = F[CX], cy = F[CY], cz = F[CZ], pitch = F[PIT], yaw = F[YAW];
  const cp = cos(pitch), fy = sin(pitch), rx = cos(yaw), rz = sin(yaw), fx = cp * rz, fz = -cp * rx;
  const ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
  F[FX] = fx; F[FY] = fy; F[FZ] = fz; F[RX] = rx; F[RZ] = rz; F[UX] = ux; F[UY] = uy; F[UZ] = uz;
  TANH += (TANH_T - TANH) * 0.06; if (Math.abs(TANH_T - TANH) < 1e-4) TANH = TANH_T;   // (to the mode's view, smoothly)
  const asp = W / H, sx = 1 / (TANH * asp), sy = 1 / TANH, m = UB;
  m[0] = rx * sx; m[4] = 0; m[8] = rz * sx; m[12] = -(rx * cx + rz * cz) * sx;
  m[1] = ux * sy; m[5] = uy * sy; m[9] = uz * sy; m[13] = -(ux * cx + uy * cy + uz * cz) * sy;
  m[2] = 0; m[6] = 0; m[10] = 0; m[14] = NEAR;
  m[3] = fx; m[7] = fy; m[11] = fz; m[15] = -(fx * cx + fy * cy + fz * cz);
  m[32] = cx; m[33] = cy; m[34] = cz; m[35] = F[TIME];
  m[36] = rx; m[37] = 0; m[38] = rz; m[39] = TANH * asp;
  m[40] = ux; m[41] = uy; m[42] = uz; m[43] = TANH;
  m[44] = fx; m[45] = fy; m[46] = fz; m[47] = NEAR;
  m[51] = oceanAt(cx, cz);
  // the eye opens up as the light fades: over the first 34 m, and a little more on the way down the slope
  let ek = (-cy - 8) / 26; ek = ek < 0 ? 0 : ek > 1 ? 1 : ek; let ed = (-cy - 34) / 90; ed = ed < 0 ? 0 : ed > 1 ? 1 : ed;
  // under water the light is UWL of what it is above, changing over the 30 cm the eye takes to cross the surface
  let uw = (cy + 0.15) / 0.3; uw = uw < 0 ? 0 : uw > 1 ? 1 : uw;
  opnE = opnE < 0 ? m[51] : opnE + (m[51] - opnE) * min(1, F[DT] / TSC / 2.5);
  m[56] = NIGHTX * EXPO * (0.6 + 0.4 * ek) * (1 + 0.9 * ed) * (UWL + (1 - UWL) * uw) * F[LITE] * (1 + (OPENX - 1) * opnE * (1 - uw)); m[57] = RAYS; m[58] = det;
  torchAim(); swimmers(); blacktips(); jellies(); dolphins(); denFrame(F[DT]); deepUB(); if (stu) studioUB(); wakeUB(); whaleUB(); plankton();
  // the reef fish: the big animals they shy from, then their swimming (REEF.inst sent once for the mirror and the scene)
  if (RFON) {
    REEF.setPreds(reefPreds(), PX); Q.writeBuffer(ibRFPB, 0, REEF.preds);
    REEF.update(F[DT], F[TIME], [F[CX], F[CY], F[CZ]]);
    if (REEF.n) Q.writeBuffer(ibRFB, 0, REEF.inst, 0, REEF.n * 16);
  }
  SPL.upload(UB, SPO, F[TIME], F[CX], F[CY], F[CZ]); // (the live splashes)
  // the mirror (Ultra): under the water, while the surface can be in view (the top of the screen looking up) and not deep
  const mirOn = ULT && cy < 0 && cy > -80 && fy + uy * TANH > 0;
  // (the pinnacle: drawn above the water while within sight through the haze; under the water only near it, the water
  // hiding it beyond a few hundred metres (from far off it would show through the gaps, unfogged above the water))
  const pinD = hypot(cx - PIN.x, cz - PIN.z), pinDraw = PINM.length > 0 && (cy > 0 ? pinD < PIN.vis * 2.2 : pinD < 600), pinNear = PIN.on && pinD < 700;
  UB[59] = mirOn ? 2 : 0;
  Q.writeBuffer(ubo, 0, UB);
  if (mirOn) {
    UBM.set(UB); for (let k = 4; k < 8; k++) UBM[k] = -UB[k]; // (vp times the flip of y: the world seen upside down)
    UBM[33] = -cy; UBM[41] = -uy; UBM[45] = -fy; UBM[59] = 1; UBM[52] = MW; UBM[53] = MH; UBM[54] = 1 / MW; UBM[55] = 1 / MH;
    Q.writeBuffer(uboM, 0, UBM);
  }
  WT[0] = F[TIME]; Q.writeBuffer(uboW, 0, WT);

  { let cr = floor((cz - OZ) / CELLW) | 0; cr = cr < 0 ? 0 : cr > CELLS - 1 ? CELLS - 1 : cr; let n = 0; rowOrd[n++] = cr; for (let d = 1; d < CELLS; d++) { if (cr - d >= 0) rowOrd[n++] = cr - d; if (cr + d < CELLS) rowOrd[n++] = cr + d; } }
  const e = device.createCommandEncoder();
  let slot = null;
  if (hasTS) { for (let i = 0; i < qRead.length; i++) if (!qRead[i].busy) { slot = qRead[i]; break; } }
  // (the stamps: each part's first pass at its start, its last at its end)
  const stamp = (p, k) => { p.timestampWrites = slot ? TS[k] : undefined; };
  const both = (p, k) => { p.timestampWrites = slot ? TS[10 + k / 2] : undefined; };
  if (slot) slot.split = SPLIT;
  if (SPLIT) for (let k = 0; k < NSP; k++) both(passSplit[k], 10 + k * 2); else both(passScene, 2);
  stamp(waterPass[0], 0); stamp(waterPass[4], 1); stamp(passRays, 4); stamp(passBlur, 5);
  if (bloomPass.length > 1) { stamp(bloomPass[0], 6); stamp(bloomPass[bloomPass.length - 1], 7); } else both(bloomPass[0], 6);
  both(passPost, 8);
  // animated water texture + mips
  let r = e.beginRenderPass(waterPass[0]); r.setPipeline(pWater); r.setBindGroup(0, bgWater); r.draw(3); r.end();
  for (let i = 1; i < 5; i++) { r = e.beginRenderPass(waterPass[i]); r.setPipeline(pMip16); r.setBindGroup(0, waterBG[i - 1]); r.draw(3); r.end(); }
  // scene
  // (MM: drawing the mirror, the same things as the scene up to the background, seen from the reflected camera)
  let MM = false;
  // (detailed timing: a new pass for the next group, the state the groups rely on set again)
  const brk = (k, p) => { if (!SPLIT || MM) return; r.end(); r = e.beginRenderPass(passSplit[k]); r.setBindGroup(0, bg0); r.setVertexBuffer(0, vbMesh); r.setVertexBuffer(1, ibSolids); r.setIndexBuffer(ibMesh, 'uint32'); if (p) r.setPipeline(p); };
  const opaque = () => {
  r.setPipeline(MM ? pTerrainM : pTerrain); r.setVertexBuffer(0, vbTerrain); r.setVertexBuffer(1, ibSolids); r.setIndexBuffer(ibTerrain, 'uint32');
  drawCells(r, T.start, T.lo, T.hi, 1.5, 1, 0, 0, 240);
  // (the pinnacle, when you are near enough to see it at all through the haze)
  if (pinDraw) { r.setVertexBuffer(1, ibPinI); for (const M of PINM) { r.setVertexBuffer(0, M.vbuf); r.setIndexBuffer(M.ibuf, 'uint32'); r.drawIndexed(M.ni); } r.setVertexBuffer(1, ibSolids); }
  r.setPipeline(pSand); r.draw(SANDN);
  brk(1);
  r.setPipeline(pSolid); r.setVertexBuffer(0, vbMesh); r.setIndexBuffer(ibMesh, 'uint32');
  for (let i = 0; i < 12; i++) { const g = Wd.solids.ranges[i]; if (g[1]) r.drawIndexed(meshes[i].ib.length, g[1], meshes[i].i0, meshes[i].v0, g[0]); }
  slopeRocks();
  r.setVertexBuffer(1, ibRock); for (let i = 0; i < RKM; i++) if (RKN[i]) r.drawIndexed(meshes[50 + i].ib.length, RKN[i], meshes[50 + i].i0, meshes[50 + i].v0, i * RKMAX);
  r.setPipeline(pDecal); r.setVertexBuffer(0, ibRock); for (let i = 0; i < RKM; i++) if (RKN[i]) r.draw(6, RKN[i], 0, i * RKMAX);
  brk(2);
  r.setPipeline(pSolid); r.setVertexBuffer(0, vbMesh);
  // (High, Ultra: the massive corals blend from their detailed to their far version over 36-44 m, each by its own
  // distance, instead of whole cells switching at 40 m: the far version is sent for every cell in reach, the shader
  // keeps only what is past the band's start; the loose rubble out to 44 m, where its own shrinking has ended (it was
  // cut at 30 m, before it began); the small rock chunks out to 130 m, growing in over 91-130 m (world.js), in the haze.
  // In the mirror (MM): the far version only, no blend (the reflection is half size and blurred: the blend's pattern
  // showed in it as a shimmer). Medium, Low: as they were)
  const bl = !LV && !MM, old = false;
  for (let i = 0; i < NCHUNK; i++) {
    const c = Wd.chunks[i], big = i > 2 && i < 6; r.setVertexBuffer(1, ibChunk[i]);
    if (big && bl) r.setPipeline(pSolidKN);
    if (!(big && !LV && MM)) drawCells(r, c.start, c.lo, c.hi, 3, meshes[14 + i], 0, 0, i > 5 ? (LV ? 30 : 44) : big ? (LV || old ? 40 : BLENDK[1]) : LV ? 96 : 130);
    if (big && bl) r.setPipeline(pSolidKF);
    if (big) drawCells(r, c.start, c.lo, c.hi, 3, meshes[20 + i], 0, LV || old ? 40 : 0, 150);
    if (big && bl) r.setPipeline(pSolid);
  }
  brk(3, pSolid);
  for (let i = 0; i < PROPM.length; i++) {
    const lod = PROPL[i] > 0; r.setVertexBuffer(1, ibProp[i]);
    // (the branching corals. High, Ultra: the detailed version blends into the far one over BLENDC (10-14 m), coral by
    // coral, through a dither, instead of whole cells switching at 6 m (they looked to grow their twigs just ahead of
    // you); the far one is sent for every cell in reach, the shader keeps it past the band's start. Medium and Low:
    // the far version to 20 m, the coarsest beyond)
    if (!lod) { drawCells(r, Wd.props[i].start, Wd.props[i].lo, Wd.props[i].hi, 3, meshes[PROPM[i]], 0, 0, 110); continue; }
    if (!LV && MM) { drawCells(r, Wd.props[i].start, Wd.props[i].lo, Wd.props[i].hi, 3, meshes[PROPL[i]], 0, 0, 110); continue; } // (the mirror: the far version only)
    if (!LV) {
      r.setPipeline(pSolidCN); drawCells(r, Wd.props[i].start, Wd.props[i].lo, Wd.props[i].hi, 3, meshes[PROPM[i]], 0, 0, BLENDC[1]);
      r.setPipeline(pSolidCF); drawCells(r, Wd.props[i].start, Wd.props[i].lo, Wd.props[i].hi, 3, meshes[PROPL[i]], 0, 0, 110);
      r.setPipeline(pSolid); continue;
    }
    drawCells(r, Wd.props[i].start, Wd.props[i].lo, Wd.props[i].hi, 3, meshes[PROPM[i]], 0, 0, 6);
    drawCells(r, Wd.props[i].start, Wd.props[i].lo, Wd.props[i].hi, 3, meshes[PROPL[i]], 0, 6, 20);
    drawCells(r, Wd.props[i].start, Wd.props[i].lo, Wd.props[i].hi, 3, meshes[PROPV[i]], 0, 20, 110);
  }
  brk(4);
  // (the mantas and the reef fish: only those in view are sent, copied each frame into the buffers)
  const nMv = stu ? 0 : cullMantaE(Wd.mantas, nManta, MV), nFv = RFON ? REEF.cullFish(Wd.fish, nFish, FV, inView) : cullFishE(Wd.fish, nFish, FV); // (the reef fish: schools on a path tested round their whole path)
  const ibMa = MM ? ibMantaM : ibManta, ibFi = MM ? ibFishM : ibFish;
  if (nMv) { Q.writeBuffer(ibMa, 0, MV, 0, nMv * 8); r.setPipeline(pManta); r.setVertexBuffer(1, ibMa); bigDraw(r, MANTA, nMv, 0); }
  // the whales and the marlin: the instance number picks the swimmer
  r.setPipeline(pBig);
  if (stu && stK === 6) { // (the studio's manta: held at the spot, head along +x, as an edited manta is (vsManta, a.w < -1))
    STMI[0] = stX + stOff; STMI[1] = stY; STMI[2] = stZ; STMI[3] = -2; STMI[4] = 0; STMI[5] = 0; STMI[6] = STU[6][2] / 2; STMI[7] = 0.3;
    Q.writeBuffer(ibStuM, 0, STMI); r.setPipeline(pManta); r.setVertexBuffer(1, ibStuM); bigDraw(r, MANTA, 1, 0); r.setPipeline(pBig);
  } else if (stu && stK === 7) { // (the studio's sardine, alone: held at the spot, head along +x)
    STMI[0] = stX + stOff; STMI[1] = stY; STMI[2] = stZ; STMI[3] = 0.27; STMI[4] = stSwim ? 1 : 0; STMI[5] = 0; STMI[6] = 0; STMI[7] = 0;
    Q.writeBuffer(ibStuM, 0, STMI); r.setPipeline(pSardStu); r.setVertexBuffer(1, ibStuM); bigDraw(r, SARD, 1, 0); r.setPipeline(pBig);
  } else if (stu && STM[stK]) bigDraw(r, STM[stK], 1, 0);
  else for (let i = 0; i < BIGS.length; i++) {
    const o = 68 + i * 12, sz = UB[o + 3];
    if (sz <= 0 || !inView(UB[o], UB[o + 1], UB[o + 2], sz * 0.75, 320)) continue; // (not there, behind you or lost in the blue)
    const k = BIGS[i][1]; bigDraw(r, k === 4 ? SHARK : k ? MARLIN : WHALE, 1, i);
  }
  if (nBT && !stu) { r.setPipeline(pShark); r.setVertexBuffer(1, ibShark); bigDraw(r, SHARK, nBT, 0); }
  if (nD) { r.setPipeline(pDolphin); r.setVertexBuffer(0, vbMesh); r.setVertexBuffer(1, ibDolph); r.setIndexBuffer(ibMesh, 'uint32'); bigDraw(r, DOLPHIN, nD, 0); }
  // the den creatures (1.6): each kind's rocks, then the creatures in them (the studio's editor: its own, at its spot)
  // (the studio's moray at its spot, while its editor is open; the dens placed are drawn as well)
  if (stu && stK === 8 && PDEN.moray) { const K = DEN_KINDS.moray; r.setVertexBuffer(1, ibStuD); r.setPipeline(PDEN.moray[1]); caveDraw(r, caveMesh(caveForm({}, K), 1), 0); r.setVertexBuffer(0, vbMesh); r.setIndexBuffer(ibMesh, 'uint32'); r.setPipeline(PDEN.moray[0]); bigDraw(r, DENM.moray, 1, 0); }
  if (DNR.length) {
    r.setVertexBuffer(1, ibDen);
    for (const [k, V, o] of DNC) { if (!PDEN[k]) continue; r.setPipeline(PDEN[k][1]); caveDraw(r, V, o); }
    r.setVertexBuffer(0, vbMesh); r.setIndexBuffer(ibMesh, 'uint32');
    for (const [k, o, n] of DNR) { if (!PDEN[k]) continue; r.setPipeline(PDEN[k][0]); bigDraw(r, DENM[k], n, o); }
  }
  // the reef fish's own groups: one instanced draw per species and detail with fish in view (sent once a frame, render())
  if (RFON && REEF.n) { r.setPipeline(pReef); r.setVertexBuffer(1, ibRFB); for (const k of REEF.segs) rfDraw(r, k.s, k.lod, k.n, k.o); r.setVertexBuffer(0, vbMesh); r.setIndexBuffer(ibMesh, 'uint32'); }
  if (!stu && UB[SCO + 3] > 0 && inView(UB[SCO], UB[SCO + 1], UB[SCO + 2], 30, 200)) { r.setPipeline(pSard); bigDraw(r, SARD, RS.count ?? NSARD, 0); }
  // the deep ones below 150 m, lanternfish and dragonfish (cells round the camera, in the shaders)
  // (one more cell / instance: the ones called up in developer mode)
  if (F[CY] < -100 || DV[3]) { r.setPipeline(pLantern); r.drawIndexed(FISH.ib.length, 28 * 24, FISH.i0, FISH.v0, 0); }
  if (F[CY] < -100 || DV[7]) { r.setPipeline(pDragon); bigDraw(r, DRAGON, 28, 0); }
  // the old reef fish: the kinds a reef species replaces (REEF_SPECIES[k].old) drawn as that species (same home points,
  // numbers and loops), the others as they were (REEF.oldSort: sorted by species, each one's pitch in REEF.oldPitch)
  if (nFv && !RFON) { Q.writeBuffer(ibFi, 0, FV, 0, nFv * 8); r.setPipeline(pFish); r.setVertexBuffer(1, ibFi); r.drawIndexed(FISH.ib.length, nFv, FISH.i0, FISH.v0, 0); }
  else if (nFv) {
    REEF.oldSort(FV, nFv);
    const ibTh = MM ? ibRFTM : ibRFT0;
    Q.writeBuffer(ibFi, 0, FV, 0, nFv * 8); Q.writeBuffer(ibTh, 0, REEF.oldPitch, 0, nFv * 8);
    r.setVertexBuffer(0, vbMesh); r.setVertexBuffer(1, ibFi); r.setVertexBuffer(2, ibRFPB); r.setVertexBuffer(3, ibTh); r.setIndexBuffer(ibMesh, 'uint32');
    for (const k of REEF.oldSegs) {
      if (k.sp < 0) { r.setPipeline(pFish); r.drawIndexed(FISH.ib.length, k.n, FISH.i0, FISH.v0, k.o); }
      else { r.setPipeline(pReefOld); rfDraw(r, k.sp, k.lod, k.n, k.o); r.setVertexBuffer(0, vbMesh); r.setIndexBuffer(ibMesh, 'uint32'); }
    }
  }
  brk(5);
  // kelp and plants: 9-row blades up close, 5 rows mid-range, a decimated set far away
  r.setPipeline(pLeaf); r.setVertexBuffer(0, ibBig); drawCells(r, Wd.big.start, Wd.big.lo, Wd.big.hi, 5, false, 18, 0, 24);
  r.setPipeline(pLeaf5); drawCells(r, Wd.big.start, Wd.big.lo, Wd.big.hi, 5, false, 10, 24, 58);
  r.setPipeline(pLeafF); r.setVertexBuffer(0, ibBigF); drawCells(r, Wd.bigF.start, Wd.bigF.lo, Wd.bigF.hi, 5, false, 6, 58, 150);
  r.setPipeline(pLeafS); r.setVertexBuffer(0, ibSmall); drawCells(r, Wd.small.start, Wd.small.lo, Wd.small.hi, 1.5, false, 6, 0, 70);
  brk(6);
  r.setPipeline(pBack); r.draw(4);
  };
  if (mirOn) {
    // (the culling too from the reflected camera: its height, and its forward and up directions, flipped)
    const c0 = F[CY], f0 = F[FY], u0 = F[UY]; F[CY] = -c0; F[FY] = -f0; F[UY] = -u0; MM = true;
    r = e.beginRenderPass(passMir); r.setBindGroup(0, bgM); opaque(); r.end();
    F[CY] = c0; F[FY] = f0; F[UY] = u0; MM = false;
  }
  r = e.beginRenderPass(SPLIT ? passSplit[0] : passScene);
  r.setBindGroup(0, bg0);
  opaque();
  // (the surface: under water, before the see-through things (jellies, particles), which do not mark the depth, so it
  // would cover them where it lies behind them; above water, last, over them all, so they show through it)
  const surfFirst = F[CY] < 0;
  // (near the pinnacle, the sea as a grid its waves lift; elsewhere one flat quad)
  const surf = () => { if (pinNear) { r.setPipeline(pSurfG); r.draw(SURFG * SURFG * 6); } else { r.setPipeline(pSurf); r.draw(4); } };
  if (surfFirst) surf();
  if (nJ) { Q.writeBuffer(ibJelly, 0, JB, 0, nJ * 8); r.setPipeline(pJelly); r.setVertexBuffer(0, vbMesh); r.setVertexBuffer(1, ibJelly); r.setIndexBuffer(ibMesh, 'uint32'); r.drawIndexed(JELLY.ib.length, nJ, JELLY.i0, JELLY.v0, 0); }
  r.setPipeline(pGl); r.setVertexBuffer(0, ibGl); r.draw(4, nGl);
  r.setPipeline(pSnow); r.setVertexBuffer(0, ibSnowB); r.draw(4, nSnow);
  if (pFog && BIOV) { r.setPipeline(pFog); r.draw(4, PKE); } // (1.7: the dolphins' and whales' glowing trail)
  if (dbN) { r.setPipeline(pDiv); r.setVertexBuffer(0, ibDiv); r.draw(4, dbN); } // (your breath's bubbles)
  if (!surfFirst) surf();
  // the splashes' particles, last (only while one is alive)
  if (pSpl && SPL.n) { r.setPipeline(pSpl); r.draw(4, SPL.MAX * SPL.NP); }
  if (pDrag && SPL.dn) { r.setPipeline(pDrag); r.setVertexBuffer(0, vbDrag); r.draw(4, SPL.dn); } // (the water shed by leaping bodies)
  r.end();
  // light shafts
  r = e.beginRenderPass(passRays); r.setPipeline(pRays); r.setBindGroup(0, bgRays); r.draw(3); r.end();
  r = e.beginRenderPass(passBlur); r.setPipeline(pRB); r.setBindGroup(0, bgBlur); r.draw(3); r.end();
  // bloom
  for (let i = 0; i < bloomPass.length; i++) {
    r = e.beginRenderPass(bloomPass[i]); r.setPipeline(i === 0 ? pDown0 : i < NB ? pDown : pUp); r.setBindGroup(0, bloomBG[i]); r.draw(3); r.end();
  }
  // composite
  passPost.colorAttachments[0].view = ctx.getCurrentTexture().createView();
  r = e.beginRenderPass(passPost); r.setPipeline(pPost); r.setBindGroup(0, bgPost); r.draw(3); r.end();
  if (slot) { e.resolveQuerySet(qs, 0, 24, qResolve, 0); e.copyBufferToBuffer(qResolve, 0, slot.b, 0, 192); }
  submitList[0] = e.finish();
  Q.submit(submitList);
  if (slot) { slot.busy = true; slot.b.mapAsync(GPUMapMode.READ).then(slot.done); }
}

// CS[j] = distance to the rock (metres, < 0 in water) at the camera + CE[3j..3j+2]: the camera, then ±0.375 m on
// each axis for the gradient
const CE = new Float64Array([0, 0, 0, .375, 0, 0, -.375, 0, 0, 0, .375, 0, 0, -.375, 0, 0, 0, .375, 0, 0, -.375]), CS = new Float64Array(7);
const cv = (x, y, z) => { const b = CI[(x >> 2) + CN * ((y >> 2) + NY / 4 * (z >> 2))]; return b > 1 ? CG[b * 64 - 128 + (x & 3) + 4 * (y & 3) + 16 * (z & 3)] : b * 254 - 127; };
function sd(j) { CS[j] = sdAt(F[CX] + CE[j * 3], F[CY] + CE[j * 3 + 1], F[CZ] + CE[j * 3 + 2]); }
// the same at any point of the reef (within 150 m of the centre, below 1 m down)
function sdAt(px, py, pz) {
  const x = (px - OX) / VS - CO, yy = (py - OY) / VS, y = yy < 0 ? 0 : yy, z = (pz - OZ) / VS - CO;
  const ix = x | 0, iy = y | 0, iz = z | 0, u = x - ix, v = y - iy, a = cv(ix, iy, iz), b = cv(ix, iy + 1, iz), c = cv(ix, iy, iz + 1), d = cv(ix, iy + 1, iz + 1);
  const p = a + (cv(ix + 1, iy, iz) - a) * u, q = b + (cv(ix + 1, iy + 1, iz) - b) * u, r = c + (cv(ix + 1, iy, iz + 1) - c) * u, s = d + (cv(ix + 1, iy + 1, iz + 1) - d) * u;
  const e = p + (q - p) * v; return (e + (r + (s - r) * v - e) * (z - iz)) / 127;
}
// The floor straight below (x, y, z), into F[FLR]: the reef's rock if there is some under you, else the
// sand. Returns true for rock.
function floorBelow(x, y, z) {
  const sh = sandH(x, z);
  if (abs(x) < 150 && abs(z) < 150) for (let yy = min(y, -1.5); yy > max(sh, OY + 1); yy -= 0.5) if (sdAt(x, yy, z) > 0) { F[FLR] = yy; return true; }
  F[FLR] = sh; return false;
}
// The blacktips' paths (NSHARK of them, shaders.js), fixed, worked out once here and checked against the rock (the
// whole body: the middle, 1 m above and 1.2 m below it, 1.3 m to either side, each a metre clear), each at one
// depth, so they never bob up and down:
//  - the 1st (and a 4th and 5th, if there are): a circle 14-20 m in radius over the reef, 2.5-4 m over the bottom
//    at its middle; where there is room, a second circle the same size beside it, joined to it by two straight legs
//    that cross between them: a figure-eight. Each lap, at the leg, it takes the eight one time in three (round the
//    other circle the other way, and back on its own). If no room is found, smaller circles (8-12 m), no eight;
//  - the 2nd: round the lagoon's edge (wherever it is clear, 38-60 from the centre in the atoll's own measure),
//    3 m over its highest bottom;
//  - the 3rd: the same way round the lagoon, the other way round, 3 m under the surface.
// Paths are points every 0.5 m (x, z): M, the round it keeps to (closed), X, the eight's way out and back (from M's
// first point to M's point iX).
const BT = []; let nShark = 0, btRole = 0, btRemake = () => null, btGen = () => null;
// a blacktip at the surface: its back 12 cm under, so its first dorsal (its tip .166 of its length above its middle,
// the back .071) stands out of the water. Rising to it and sinking from it takes RMP m of swimming each way.
const SURFY = (L) => -0.12 - 0.071 * L, RMP = 24;
// how far up (0 at its depth, 1 at the surface) d m into a surfacing stretch W m long
const surfW = (d, W) => d <= 0 || d >= W ? 0 : sstep(0, RMP, d) * sstep(0, RMP, W - d);
// how much of the fin is out of the water (0-1), its middle at y
const finOut = (y, L) => clamp((y + 0.166 * L) / (0.095 * L), 0, 1);
// how much of the tail's upper lobe is out (0-1): its tip .13 of the length above the middle
const tailOut = (y, L) => clamp((y + 0.13 * L) / (0.08 * L), 0, 1);
// The wake (shaders.js, wake()): two trails, the first dorsal fin's and the tail's, each where it cut the surface
// over the last 2.2 s, recorded every .2 s (x, z, when, how much of it was out), newest first; where it is now goes
// in front of them each frame
// (trails 2 and 3: the two breathing dolphins nearest you, dolphins())
const WKN = 11, wkMk = () => ({ H: new Float32Array(WKN * 4), n: 0, t: -1e9, x: 0, z: 0, s: 0, on: false }), WK = [wkMk(), wkMk(), wkMk(), wkMk(), wkMk()]; // (1.7: trail 4, a whale breathing: whaleBreath)
const wkReset = () => { for (const w of WK) w.n = 0; };
function wakeRec(j, x, z, s) {
  const w = WK[j], H = w.H, t = F[TIME];
  if (w.n && hypot(x - H[0], z - H[1]) > 3) w.n = 0; // (it jumped: start a new trail)
  if (t - w.t >= 0.2 || !w.n) { H.copyWithin(4, 0, (WKN - 1) * 4); H[0] = x; H[1] = z; H[2] = t; H[3] = s; w.n = min(w.n + 1, WKN); w.t = t; }
  w.x = x; w.z = z; w.s = s; w.on = true;
}
// a shark's fin and tail as the shaders bend them (bwave, curve): where its centreline at mx along it (its model's
// x, -.5 tail to .5 snout) is, from its middle x, z, heading tx, tz (pitched: their length is cos of the pitch), length
// L, tail's phase ph and bend K; recorded into trail j with s out of the water
function wakeAt(j, x, z, tx, tz, L, ph, K, mx, s) {
  const d = (0.003 + 0.042 * Math.pow(sstep(0.05, -0.5, mx), 2.1)) * sin(ph + mx * 3.8) + 0.5 * K * mx * mx, h = hypot(tx, tz) || 1;
  wakeRec(j, x + (tx * mx + tz / h * d) * L, z + (tz * mx - tx / h * d) * L, s);
}
const sharkWake = (x, y, z, tx, tz, L, ph, K) => { wakeAt(0, x, z, tx, tz, L, ph, K, 0.09, finOut(y, L)); wakeAt(1, x, z, tx, tz, L, ph, K, -0.45, tailOut(y, L)); };
function wakeUB() {
  for (let j = 0; j < 5; j++) {
    const w = WK[j], o = WKO + 4 + j * 48; let n = 0, any = w.s > 0;
    if (w.on) {
      UB[o] = w.x; UB[o + 1] = w.z; UB[o + 2] = F[TIME]; UB[o + 3] = w.s; n = 1;
      for (let k = 0; k < w.n; k++) { for (let c = 0; c < 4; c++) UB[o + 4 + k * 4 + c] = w.H[k * 4 + c]; if (w.H[k * 4 + 3] > 0) any = true; n++; }
    }
    UB[j < 4 ? WKO + j : WKO + 244] = any && hypot(w.x - F[CX], w.z - F[CZ]) < 150 ? n : 0; w.on = false;
    if (j === 4) UB[WKO + 245] = w.sc || 1; // (its size: g.wk[61].y)
  }
}
{
  const sdc = (x, y, z, tx, tz, th) => { const sx = -tz * 1.3, sz = tx * 1.3;
    return sdAt(x, y, z) < th && sdAt(x, y + 1, z) < th && sdAt(x, y - 1.2, z) < th && sdAt(x + sx, y, z + sz) < th && sdAt(x - sx, y, z - sz) < th; };
  // is path P (n points; closed or not) clear at height y, the bottom never more than drop below, and 6 m from the
  // other blacktips' paths that are within 3 m of its depth?
  const ok = (P, n, y, drop, th) => {
    for (let k = 0; k < n; k += 2) {
      const x = P[k * 2], z = P[k * 2 + 1], j = (k + 1) % n, tl = hypot(P[j * 2] - x, P[j * 2 + 1] - z) || 1;
      if (abs(x) > 146 || abs(z) > 146 || !sdc(x, y, z, (P[j * 2] - x) / tl, (P[j * 2 + 1] - z) / tl, th)) return false;
      if (drop) { floorBelow(x, y, z); if (F[FLR] < y - drop) return false; }
      if (k % 8 === 0) for (const o of BT) if (abs(o.y - y) < 3) for (const Q2 of [o.M, o.X]) if (Q2) for (let m = 0; m < Q2.length; m += 8) if (hypot(Q2[m] - x, Q2[m + 1] - z) < 6) return false;
    }
    return true;
  };
  const add = (M, X, iX, y, dir) => BT.push({ M, X, nM: M.length / 2, nX: X ? X.length / 2 : 0, iX, y, sp: rr(0.6, 0.8) * (1 + rnd() * 0.2), vw: rr(0, TAU), L: 3.8 * BIV.shark.size * bivDraw('shark'), // (3.8 m, 11% either way at the default: bivDraw)
   
    s: rr(0, M.length / 2), onX: false, ph: rr(0, 99), K: 0, tx: 1, tz: 0, on: 0, dir, role: btRole });
  // one edited in the studio (BTB, shaders.js): its own loop through its waypoints, a point every 0.5 m, each with its
  // depth (Y: it swims up and down along it), no figure-eight, no surfacing
  const addEd = (i) => {
    // (a second path: X, from where the two meet round and back to it; M starts there too, so it may turn off at
    // M's first point, and at X's end turn back or go round X again, each time by the chance swap)
    // (both eased where they turn tighter than a blacktip can at its cruising pace: TURN; faster, it slows in the bends)
    const e = BTB[i], e2 = e, vD = e.speed ?? 0.8, rT = turnR('shark', vD), E = mkLoop(e.path, rT), Q = [0, 0, 0, 0, 0, 0]; E.rT = rT;
    twoSet(E, e.path2, e.swap, i); const a0 = E.B ? E.ja : 0, nM = max(8, Math.ceil(E.L / 0.5)), M = new Float32Array(nM * 2), Y = new Float32Array(nM);
    let ys = 0; for (let k = 0; k < nM; k++) { schPos(E, a0 + k * E.L / nM, Q); M[k * 2] = Q[0]; M[k * 2 + 1] = Q[2]; Y[k] = min(Q[1], -0.8); ys += Y[k]; }
    let X = null, YX = null;
    // (X: round the second path, from where they meet back to it. If they meet at an angle, its first E.bw metres ease
    // over from the first path (as if it went on round it) and its last ones back onto it (as it comes to where they
    // meet): it leaves and joins the first one along its way)
    if (E.B) {
      const B = E.B, nX = max(8, Math.ceil(B.L / 0.5)) + 1, w = min(E.bw, B.L * 0.45), R = [0, 0, 0, 0, 0, 0]; X = new Float32Array(nX * 2); YX = new Float32Array(nX);
      for (let k = 0; k < nX; k++) {
        const o = k * B.L / (nX - 1); schPos(B, E.jb + o, Q); let x = Q[0], z = Q[2], y = Q[1];
        if (w && o < w) { schPos(E, E.ja + o, R); const f = 1 - sstep(0, w, o); x = mix(x, R[0], f); z = mix(z, R[2], f); y = mix(y, R[1], f); }
        if (w && o > B.L - w) { schPos(E, E.ja + o - B.L, R); const f = sstep(B.L - w, B.L, o); x = mix(x, R[0], f); z = mix(z, R[2], f); y = mix(y, R[1], f); }
        X[k * 2] = x; X[k * 2 + 1] = z; YX[k] = min(y, -0.8);
      }
    }
    // (the waypoints' own speeds at each point of M and X: [own part, how far it holds] (speedAt; null: its pace all
    // round), and where it may sprint: [the point, the chance] on each)
    const share = (L, d0, n, step) => { if (!L.V) return null; const A = new Float32Array(n * 2); for (let k = 0; k < n; k++) { speedAt(L, d0 + k * step, 0); A[k * 2] = SPW[0]; A[k * 2 + 1] = SPW[1]; } return A; };
    const marks = (L, d0, n, step) => (L.SP ? L.SP.map(([f, c]) => [((((f * L.L - d0) % L.L) + L.L) % L.L) / step, c]).filter((q) => q[0] < n) : null);
    const VM = share(E, a0, nM, E.L / nM), SM = marks(E, a0, nM, E.L / nM);
    const VX = E.B ? share(E.B, E.jb, X.length / 2, E.B.L / (X.length / 2 - 1)) : null, SX = E.B ? marks(E.B, E.jb, X.length / 2, E.B.L / (X.length / 2 - 1)) : null;
    add(M, X, 0, ys / nM, 1); BT[BT.length - 1].L *= e.size ?? 1; Object.assign(BT[BT.length - 1], { Y, YX, ed: true, pX: E.B ? E.sw : 0, Xloop: !!E.B, shallow: !!e2.rise, VM, VX, SM, SX });
  };
  const make = (i) => {
    btRole = i;
    if (BTB[i] && BTB[i].path && BTB[i].path.length >= 3) { addEd(i); return true; }
    if (i === 1) { if (lagoon(false, rnd() < 0.5 ? 1 : -1)) return true; }
    else if (i === 2 && BT[1] && BT[1].k) { if (lagoon(true, -BT[1].dir)) return true; }
    return reefPath(false) || reefPath(true);
  };
  // (the studio: a circle and figure-eight for blacktip i, clear of the rock and of the others, without keeping it; null
  // if none was found this time)
  btGen = (i, mode) => {
    if (mode === 'clear') { BT.length = 0; return null; }   // (to lay out a new set from nothing)
    if (mode === 'keep') { BT.push(i); return i; }           // (one found, kept in the set: the next ones keep clear of it)
    btRole = i; const n0 = BT.length;
    if (mode === 'lagoon' || mode === 'lagoon3') { const L1 = BT.find((b) => b.role === 1); if (!lagoon(mode === 'lagoon3', mode === 'lagoon3' && L1 ? -L1.dir : 1)) return null; return BT.length > n0 ? BT.pop() : null; }
    // (an eight of the smaller circles, 8-12 m: the large ones seldom find room)
    for (let n = 0; n < 4000; n++) {
      const k = (Math.random() * T.nv | 0) * 3, x = T.wp[k], z = T.wp[k + 2], fy = T.wp[k + 1], rn = rN(x, z);
      if (T.wn[k + 1] < 0.7 || fy > -6 || fy < -22 || rn > 100 || rn < 15) continue;
      const R = rr(8, 12), y = fy + rr(2.5, 4), dir = rnd() < 0.5 ? 1 : -1, e = eight(x, z, R, rr(0, TAU), dir);
      if (y > -3.5 || !ok(e.M, e.M.length / 2, y, 8, -0.8) || !ok(e.X, e.X.length / 2, y, 8, -0.8)) continue;
      add(e.M, e.X, e.iX, y, dir); return BT.pop();
    }
    return null;
  };
  // (the studio: blacktip i made again, as edited or as new; it keeps its pace and where it is along)
  btRemake = (i) => {
    const j = BT.findIndex((b) => b.role === i); if (j < 0) return null;
    const old = BT[j], n0 = BT.length; BT.splice(j, 1);
    if (!make(i)) { BT.splice(j, 0, old); return null; }
    const b = BT.pop(); BT.splice(j, 0, b);
    for (const k of ['sp', 'wf', 'bt', 'b0', 'L', 'vw']) b[k] = old[k];
    if (BTB[i] && BTB[i].speed != null) b.sp = BTB[i].speed;
    if (b.shallow) btSurf(b);
    b.s = Math.min(old.s, b.nM - 1); return b;
  };
  // circle (and eight) about (cx, cz), radius R, the second circle towards angle psi, swum dir (1: anticlockwise
  // seen from above, as x, z go)
  const eight = (cx, cz, R, psi, dir) => {
    const D = 2.6 * R, al = Math.acos(2 * R / D), sg = -dir, c = cos(psi), sn = sin(psi), w = (u, v) => [cx + u * c - v * sn, cz + u * sn + v * c];
    const nM = Math.ceil(TAU * R / 0.5), M = new Float32Array(nM * 2);
    for (let k = 0; k < nM; k++) { const f = sg * al + dir * k / nM * TAU, p = w(R * cos(f), R * sin(f)); M[k * 2] = p[0]; M[k * 2 + 1] = p[1]; }
    const iX = Math.round(al / PI * nM), pts = [];
    const line = (u0, v0, u1, v1) => { const l = hypot(u1 - u0, v1 - v0), m = Math.ceil(l / 0.5); for (let k = 0; k < m; k++) pts.push(w(mix(u0, u1, k / m), mix(v0, v1, k / m))); };
    const Tu = R * cos(al), Tv = R * sin(al) * sg;
    line(Tu, Tv, D - Tu, -Tv);                                        // the first leg, across
    const a0 = atan2(-Tv, -Tu), sw = -dir * (TAU - 2 * al), m = Math.ceil(abs(sw) * R / 0.5);
    for (let k = 0; k < m; k++) { const f = a0 + sw * k / m; pts.push(w(D + R * cos(f), R * sin(f))); } // round the other circle
    line(D - Tu, Tv, Tu, -Tv);                                        // and back
    const X = new Float32Array(pts.length * 2); pts.forEach((p, k) => { X[k * 2] = p[0]; X[k * 2 + 1] = p[1]; });
    return { M, X, iX };
  };
  const reefPath = (loose) => {
    let best = null;
    for (let n = 0; n < 2500; n++) {
      const k = (Math.random() * T.nv | 0) * 3, x = T.wp[k], z = T.wp[k + 2], fy = T.wp[k + 1], rn = rN(x, z);
      if (T.wn[k + 1] < 0.7 || fy > -6 || fy < -22 || rn > 100 || rn < 15) continue;
      const R = loose ? rr(8, 12) : rr(14, 20), y = fy + rr(2.5, 4), dir = rnd() < 0.5 ? 1 : -1, e = eight(x, z, R, rr(0, TAU), dir);
      if (y > -3.5 || !ok(e.M, e.M.length / 2, y, 8, loose ? -0.8 : -0.95)) continue;
      if (!loose && ok(e.X, e.X.length / 2, y, 8, -0.95)) { add(e.M, e.X, e.iX, y, dir); return true; }
      if (!best) best = [e.M, y, dir];
      if (n > 1200 && best) break;
    }
    if (best) { add(best[0], null, 0, best[1], best[2]); return true; }
    return false;
  };
  // round the lagoon at k in the atoll's measure (its line smoothed by the atoll's own shape: no corners)
  const ring = (k, dir) => {
    const nP = Math.ceil(TAU * k * 1.05 / 0.5), P = new Float32Array(nP * 2);
    for (let j = 0; j < nP; j++) { const f = dir * j / nP * TAU, r = k * atollShape(f); P[j * 2] = cos(f) * r; P[j * 2 + 1] = sin(f) * r; }
    return P;
  };
  const lagoon = (shallow, dir) => {
    for (let tries = 0; tries < 40; tries++) {
      const k = shallow && tries === 0 && BT[1] ? BT[1].k : rr(38, 60), P = ring(k, dir), n = P.length / 2;
      let fmax = -1e9; for (let j = 0; j < n; j += 4) { floorBelow(P[j * 2], -1.5, P[j * 2 + 1]); fmax = max(fmax, F[FLR]); }
      const y = shallow ? -3 : min(fmax + 3, -6);
      if (!shallow && fmax + 3 > -5) continue;
      if (ok(P, n, y, 0, -0.95)) { add(P, null, 0, y, dir); BT[BT.length - 1].k = k; BT[BT.length - 1].shallow = shallow; return true; }
    }
    return false;
  };
  for (let i = 0; i < NSHARK; i++) if (hoursOn(BTB[i]) && make(i)) nShark++;   // (1.6: one not at this hour is left out)
  // their paces, all different: the range 0.6-1.3 m/s cut into as many equal bands as there are sharks, and the
  // bands dealt out at random, one each (a pace somewhere in its band); each also changes its pace by up to 15% either
  // way, over its own 40-120 s, and every 1-3 min puts on a short sprint (blacktips()). (bt: when the next one is due)
  {
    const n = BT.length, order = BT.map((_, k) => k).sort(() => rnd() - 0.5);
    BT.forEach((b, k) => { b.sp = 0.6 + (order[k] + rr(0.1, 0.9)) * 0.7 / n; b.wf = TAU / rr(40, 120); b.bt = rr(60, 180); b.b0 = -1e9; if (BTB[b.role] && BTB[b.role].speed != null) b.sp = BTB[b.role].speed; });
  }
  // the 3rd (round the lagoon 3 m down): on one stretch of each lap, a third of it and where the water is clear right
  // up to the surface, it rises until its fin cuts the surface, cruises so, its back just under, and sinks back again.
  // sw: where the stretch starts (metres along its round), how long it is (with its ramps), the depth it cruises at
  btSurf(BT.find((b) => b.shallow));
  function btSurf(b) {
    if (!b) return;
    const n = b.nM, M = b.M, yS = SURFY(b.L), clr = new Uint8Array(n);
    for (let j = 0; j < n; j++) {
      const x = M[j * 2], z = M[j * 2 + 1], jn = (j + 1) % n, tl = hypot(M[jn * 2] - x, M[jn * 2 + 1] - z) || 1, tx = (M[jn * 2] - x) / tl, tz = (M[jn * 2 + 1] - z) / tl;
      clr[j] = sdc(x, yS, z, tx, tz, -0.95) && sdc(x, -1.8, z, tx, tz, -0.95) ? 1 : 0;
    }
    // the longest clear run round the loop
    let best = 0, bs = 0;
    for (let j0 = 0; j0 < n; j0++) if (clr[j0] && !clr[(j0 + n - 1) % n]) { let m = 0; while (m < n && clr[(j0 + m) % n]) m++; if (m > best) { best = m; bs = j0; } }
    if (!best && clr[0]) best = n;
    const room = best * 0.5 - 4, W = min(n * 0.5 / 3 + RMP, room);
    if (W >= 2 * RMP + 20) b.sw = [bs * 0.5 + 2 + (room - W) / 2, W, yS];
  }
}
// (developer: the blacktip nearest the view sprints now, 5 s at 2 m/s, as one does now and then by itself)
function sprintNear() {
  let bi = -1, bd = 1e18;
  for (let i = 0; i < nShark; i++) { const b = BT[i]; if (b.wx == null) continue; const d = (b.wx - F[CX]) ** 2 + (b.wz - F[CZ]) ** 2; if (d < bd) { bd = d; bi = i; } }
  if (bi < 0) return; const b = BT[bi], t = F[TIME]; b.b0 = t; b.bd = 5; b.bv = 2; b.bt = t + rr(60, 180);
}
const SHB = new Float32Array((nShark + 1) * 8); let nBT = 0; // (nBT: how many are in view this frame; one more for SFC)
// developer mode, F: a blacktip called up to circle you at the surface (20 m round, its centre 24 m ahead, so it passes
// 4 m in front of you), wherever you are. F again: the same, rising and sinking as the 3rd does round the lagoon;
// again: gone (C sends it away too). on: 0 off, 1 at the surface all the way round, 2 rising and diving
const SFC = { on: 0, x: 0, z: 0, a: 0, L: 3.8 * BIV.shark.size * bivDraw('shark'), ph: 0 };
function callSurf() {
  SFC.on = (SFC.on + 1) % 3; SFC.a = 0; wkReset();
  if (SFC.on === 1) { const h = hypot(F[FX], F[FZ]) || 1; SFC.x = F[CX] + F[FX] / h * 24; SFC.z = F[CZ] + F[FZ] / h * 24; SFC.a = 20 * Math.atan2(F[CZ] - SFC.z, F[CX] - SFC.x); }
}
// where blacktip b is s points along (on X if onX, running on into M past X's end, and back into M before its start)
function btAt(b, onX, s) {
  let P = b.M, n = b.nM;
  if (onX) { if (s >= b.nX - 1) s = b.iX + s - (b.nX - 1); else if (s < 0) s += n; else { P = b.X; n = b.nX; } }
  s = ((s % n) + n) % n; const k = s | 0, f = s - k, j = (k + 1) % n;
  F[BX] = mix(P[k * 2], P[j * 2], f); F[BZ] = mix(P[k * 2 + 1], P[j * 2 + 1], f);
}
// every frame: each along its path at its pace (a beat for every 0.7 body lengths swum), its heading eased, its bend
// as for the big fish
// (their shadows on the sand and the reef, shaders.js mantaSh(): up to 6, each (x, y, z, length), (heading x, z); 0: none)
let nBSh = 0;
const btShadow = (x, y, z, L, tx, tz) => { if (nBSh >= 6) return; const o = BTO + nBSh++ * 8; UB[o] = x; UB[o + 1] = y; UB[o + 2] = z; UB[o + 3] = L; const h = hypot(tx, tz) || 1; UB[o + 4] = tx / h; UB[o + 5] = tz / h; };
function blacktips() {
  nBT = 0; nBSh = 0; UB.fill(0, BTO, BTO + 48);
  // (the edited mantas' shadows: the shaders know only the circles)
  if (MTE && !stu) for (const E of MTE.values()) { mantaAt(E, F[TIME], MQ); if (hypot(MQ[0] - F[CX], MQ[2] - F[CZ]) < 120) btShadow(MQ[0], MQ[1], MQ[2], E.sz, cos(MQ[4]), sin(MQ[4])); }
  if (stu) return;
  const dt = min(F[DT], 0.1);
  if (SFC.on) {
    // (the called one: round its circle at its own pace, as the studio's surface swim)
    const R = 20, lap = TAU * R, W = lap / 3 + RMP, L = SFC.L, yS = SURFY(L), dy = yS + 3, sp = 0.7;
    SFC.a = ((SFC.a + sp * dt) % lap + lap) % lap; SFC.ph = (SFC.ph + sp * dt / (L * 0.7) * TAU) % (TAU * 64);
    const top = SFC.on === 1, a = SFC.a / R, w = top ? 1 : surfW(SFC.a, W), pit = top ? 0 : Math.atan(dy * (surfW(SFC.a + 0.5, W) - surfW(SFC.a - 0.5, W))), cq = cos(pit);
    const x = SFC.x + R * cos(a), y = -3 + dy * w, z = SFC.z + R * sin(a), tx = -sin(a), tz = cos(a);
    sharkWake(x, y, z, tx * cq, tz * cq, L, SFC.ph, -L / R); SFC.px = x; SFC.py = y; SFC.pz = z;
    const o = nBT++ * 8;
    btShadow(x, y, z, L, tx, tz);
    SHB[o] = x; SHB[o + 1] = y; SHB[o + 2] = z; SHB[o + 3] = L + 200; SHB[o + 4] = atan2(tz, tx); SHB[o + 5] = pit; SHB[o + 6] = phPack(SFC.ph, effort(SFC.ES || (SFC.ES = new Float64Array(4)), 0, sp, L, F[DT])); SHB[o + 7] = -L / R;
  }
  for (let i = 0; i < nShark; i++) {
    // (its pace: its own, changing slowly by up to 15% either way; and now and then a sprint of 3-6 s at 1.8-2.2 m/s,
    // up in 1 s and down in 1.5, its tail beating faster with it; never with its fin out at the surface)
    const b = BT[i], t = F[TIME];
    // (a path with sprint points (the studio) sprints only there, by their chance as it passes them (below), not now
    // and then)
    const sprint = () => { if (!(b.yNow > b.y + 0.3) && !(t - b.b0 < (b.bd || 0))) { b.b0 = t; b.bd = rr(3, 6); b.bv = rr(1.8, 2.2); } };
    if (t >= b.bt) { if (!b.SM && !b.SX) sprint(); b.bt = t + rr(60, 180); }
    const u = t - b.b0, kk = u < b.bd ? sstep(0, 1, u) * sstep(b.bd, b.bd - 1.5, u) : 0;
    // (and it slows into a bend too tight for its pace, looking 3 m ahead: no faster than √(a r) round a bend of radius
    // r (TURN), back up gently after it)
    btAt(b, b.onX, b.s + 4); const q0 = [F[BX], 0, F[BZ]]; btAt(b, b.onX, b.s + 6); const q1 = [F[BX], 0, F[BZ]]; btAt(b, b.onX, b.s + 8);
    const kA = max(abs(b.K), 1 / rad3(q0, q1, [F[BX], 0, F[BZ]])), vT = sqrt(TURN.shark[1] / max(kA, 1e-4));
    b.vT = b.vT == null ? vT : b.vT + (vT - b.vT) * (1 - exp(-dt * (vT < b.vT ? 2 : 0.7)));
    // (its pace, or the waypoints' own speeds here where they have them (the studio))
    const sv = b.onX ? b.VX : b.VM, pace = b.sp * (1 + 0.15 * sin(t * b.wf + b.vw));
    let own = pace; if (sv) { const n = sv.length / 2, k0 = Math.floor(b.s) % n, k1 = (k0 + 1) % n, f = b.s % 1; own = mix(sv[k0 * 2], sv[k1 * 2], f) + (1 - mix(sv[k0 * 2 + 1], sv[k1 * 2 + 1], f)) * pace; }
    const sp = min(mix(own, b.bv || 0, kk), b.vT), ds = sp * dt / 0.5; b.spd = sp;
    { const mk = b.onX ? b.SX : b.SM; if (mk) for (const [at, c] of mk) if (b.s < at && b.s + ds >= at && rnd() < c) sprint(); }
    if (b.onX) { b.s += ds; if (b.s >= b.nX - 1) { if (b.Xloop && rnd() >= b.pX) b.s -= b.nX - 1; else { b.s = b.iX + b.s - (b.nX - 1); b.onX = false; } } }
    else {
      const s1 = b.s + ds;
      if (b.X && s1 >= b.nM) { b.s = s1 - b.nM; b.onX = rnd() < (b.ed ? b.pX : 0.3); } else b.s = s1 % b.nM;
    }
    btAt(b, b.onX, b.s - 2); const ax = F[BX], az = F[BZ];
    btAt(b, b.onX, b.s + 2); const nx = F[BX], nz = F[BZ];
    btAt(b, b.onX, b.s); const x = F[BX], z = F[BZ];
    let tx = nx - ax, tz = nz - az; const tn = hypot(tx, tz) || 1; tx /= tn; tz /= tn;
    const l1 = hypot(x - ax, z - az) || 1, l2 = hypot(nx - x, nz - z) || 1;
    const k = (((nx - x) / l2 - (x - ax) / l1) * tz - ((nz - z) / l2 - (z - az) / l1) * tx) / ((l1 + l2) * 0.5);
    const e = b.on ? 1 - exp(-dt * 3) : 1; b.on = 1;
    b.K += (clamp(k, -0.5, 0.5) - b.K) * e;
    b.tx += (tx - b.tx) * e; b.tz += (tz - b.tz) * e;
    b.ph = (b.ph + sp * dt / (b.L * 0.7) * TAU) % (TAU * 64); b.ef = effort(b.ES || (b.ES = new Float64Array(4)), 0, sp, b.L, dt);
    // (on its surfacing stretch: up and down, pitched along the slope, and its fin's wake recorded)
    let y = b.y, pit = 0;
    if (b.Y) { const ox = b.onX && b.YX, A = ox ? b.YX : b.Y, n = ox ? b.nX : b.nM, yA = (q) => { q = ((q % n) + n) % n; const k = q | 0, f = q - k; return mix(A[k], A[(k + 1) % n], f); }; y = yA(b.s); pit = Math.atan((yA(b.s + 2) - yA(b.s - 2)) / 2); }
    if (b.sw) {
      const lap = b.nM * 0.5, d = ((b.s * 0.5 - b.sw[0]) % lap + lap) % lap, W = b.sw[1], dy = b.sw[2] - b.y;
      y += dy * surfW(d, W); pit = Math.atan(dy * (surfW(d + 0.5, W) - surfW(d - 0.5, W)));
      if (!SFC.on) sharkWake(x, y, z, b.tx * cos(pit), b.tz * cos(pit), b.L, b.ph, b.K * b.L); // (the wake is drawn for one at a time: the called one first)
      b.yNow = y;
    }
    b.px = x; b.py = y; b.pz = z; // (for the reef fish: where it is, in view or not)
    if (hypot(x - F[CX], z - F[CZ]) < 120) btShadow(x, y, z, b.L, b.tx, b.tz); // (its shadow, if near you: even out of view)
    if (!inView(x, y, z, b.L * 0.75, 200)) continue;
    const o = nBT++ * 8;
    SHB[o] = x; SHB[o + 1] = y; SHB[o + 2] = z; SHB[o + 3] = b.L + 100 * i; SHB[o + 4] = atan2(b.tz, b.tx); SHB[o + 5] = pit; b.wx = x; b.wz = z; SHB[o + 6] = phPack(b.ph, b.ef); SHB[o + 7] = b.K * b.L; // (o+3: the length, and which it is)
  }
  if (nBT) Q.writeBuffer(ibShark, 0, SHB, 0, nBT * 8);
}
const ibShark = buf(SHB, BU.VERTEX);
// The big animals the reef fish shy from, every frame: [x, y, z, w, ...], w the fear radius (w < 0: a passer they only
// make way for): the blacktips (in view or not), the one called to circle you, the mantas (their loops, as vsManta), and
// the big swimmers in the slots (the whales and the marlin only make way)
const PX = [];
function reefPreds() {
  const P = [];
  if (stu) return P;
  // (how far off they scare fish grows with their speed: a sprinting shark scatters a school from further off, up to
  // 1.6 times as far at 2.7 m/s; cruising, as before)
  const fast = (v) => clamp(0.8 + 0.3 * v, 1, 1.6);
  // (PX: for each strong one, its body for the reef fish's danger box (REEF.setPreds): length, fin span, height)
  PX.length = 0;
  for (let i = 0; i < nShark; i++) { const b = BT[i]; if (b.px !== undefined) { P.push(b.px, b.py, b.pz, (2.5 + 1.2 * b.L) * fast(b.spd || 0)); PX.push([b.L, 0.5 * b.L, 0.3 * b.L]); } }
  if (SFC.on && SFC.px !== undefined) { P.push(SFC.px, SFC.py, SFC.pz, 2.5 + 1.2 * SFC.L); PX.push([SFC.L, 0.5 * SFC.L, 0.3 * SFC.L]); }
  const t = F[TIME], M = Wd.mantas;
  for (let o = 0; o < M.length; o += 8) { const a = t * M[o + 5] + M[o + 4], R = M[o + 3], ME = MTE && MTE.get(M[o] * 7919 + M[o + 2]); if (ME) mantaAt(ME, t, MQ); P.push(ME ? MQ[0] : M[o] + R * cos(a), ME ? MQ[1] : M[o + 1] + 2.5 * sin(2 * a + M[o + 7]), ME ? MQ[2] : M[o + 2] + R * 0.75 * sin(a), -(1.5 + 0.8 * M[o + 6])); }
  // (you, in scuba mode: a diver's body (2.2 m with the fins, 0.7 m across, 0.5 m tall), turned the way you swim, or
  // look when still; your own velocity. Swimming fast (over 2.4 m/s: kicking hard) you scare the reef fish as a shark
  // does; slower they only move out of your way (PX: mild))
  if (snork) { const v = hypot(F[VX], F[VY], F[VZ]); P.push(F[CX], F[CY], F[CZ], 2.5); PX.push([2.2, 0.7, 0.5, v <= 2.4, [F[FX], F[FY], F[FZ]], [F[VX], F[VY], F[VZ]], true]); } // (true: you)
  for (let k = 0; k < BIGS.length; k++) { const o = 68 + k * 12, z = UB[o + 3]; if (z > 0) { const mild = k === 1 || z >= 12; P.push(UB[o], UB[o + 1], UB[o + 2], mild ? -(2 + 0.6 * z) : (2.5 + 1.2 * z) * fast(ESB[k * 4])); if (!mild) PX.push(BIGS[k][1] === 1 ? [z, 0.35 * z, 0.3 * z] : [z, 0.5 * z, 0.3 * z]); } }
  return P;
}

// The crystal jellies (High detail only), in the upper water, never near rock or sand: round you, 3 x 3 columns of
// water 30 m across; in 45% of them a group: one (60%), two or three (30%) or a swarm of 15-20 (10%), on a loose
// spiral about a metre apart, 6-26 m down (always 2.5-30 m), each 16-30 cm across. Worked out each frame from where you
// are (the same jellies come back when you return); only those within 34 m and in view are sent, with any you called
// up (J in developer mode: one, then a few, then a swarm, 3 m in front of you). JB: per jelly, its place and size,
// its seed.
const JB = new Float32Array(220 * 8), JCALL = []; let nJ = 0, jCall = 0;
const ibJelly = buf(JB, BU.VERTEX);
const jh3 = (x, y, z, o) => { // (as the shaders' hash: three numbers 0-1 for a point)
  const fr = (v) => v - floor(v);
  let a = fr(x * 0.1031), b = fr(y * 0.103), c = fr(z * 0.0973);
  const d = a * (b + 33.33) + b * (a + 33.33) + c * (c + 33.33); a += d; b += d; c += d;
  o[0] = fr((a + b) * c); o[1] = fr((a + a) * b); o[2] = fr((b + a) * a); return o;
};
const JH = [0, 0, 0], JK = [0, 0, 0], JS = [0, 0, 0];
function jellyAdd(x, y, z, S, seed) {
  if (nJ >= 220 || !inView(x, y - S * 0.6, z, S + 1.6, 34)) return;
  const o = nJ++ * 8; JB[o] = x; JB[o + 1] = y; JB[o + 2] = z; JB[o + 3] = S; JB[o + 4] = seed;
}
// the deep fish's rules for the shaders (RULES, shaders.js: g.rl), as the game had them where not set
function deepUB() {
  const D = RULES.dragonfish, L = RULES.lanternfish, o = RLO;
  UB[o] = hoursOn(D) ? D.chance ?? 0.4 : 0; UB[o + 1] = D.floor ?? 154;   // (1.6: none outside their hours)
  UB[o + 2] = D.height ?? 2.5; UB[o + 3] = D.radius ?? 9;
  UB[o + 4] = D.speed ?? 0.12; UB[o + 5] = hoursOn(L) ? L.chance ?? 0.45 : 0; UB[o + 6] = L.depth ?? 150; UB[o + 7] = L.clear ?? 10;
  UB[o + 12] = D.size ?? 1; UB[o + 13] = L.size ?? 1; UB[o + 14] = RULES.sardines.size ?? 1; // (their average sizes, from the Behaviours)
  UB[o + 8] = min(24, L.count ?? 24); UB[o + 9] = (L.radius || [2.5, 7.5])[0]; UB[o + 10] = (L.radius || [2.5, 7.5])[1] - (L.radius || [2.5, 7.5])[0]; UB[o + 11] = L.speed ?? 0.15;
}
function jellies() {
  nJ = 0;
  if (!JELLY || stu) return;
  const CELL = 30, X0 = floor(F[CX] / CELL), Z0 = floor(F[CZ] / CELL);
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const X = X0 + dx, Z = Z0 + dz, hc = jh3(X * 1.13 + 41, 7.31 * 1.13 + 41, Z * 1.13 + 41, JH);
    const JR = RULES.jellies;
    if (!hoursOn(JR) || hc[0] >= (JR.chance ?? 0.225)) continue;   // (1.6: hoursOn) // (a group in about 1 cell in 4.5)
    const hk = jh3(X * 2.17 + 9, 3.7 * 2.17 + 9, Z * 2.17 + 9, JK);
    const sw = 1 - (JR.swarm ?? 0.1), gn = hk[0] < sw * 0.667 ? 1 : hk[0] < sw ? 2 + (hk[1] * 1.99 | 0) : 15 + (hk[1] * 5.99 | 0), big = gn > 3;
    const cx = (X + 0.5 + (hc[2] - 0.5) * 0.5) * CELL, cy = mix(-(JR.bottom ?? 26), -(JR.top ?? 6), hc[1]), cz = (Z + 0.5 + (hk[2] - 0.5) * 0.5) * CELL;
    if (hypot(cx - F[CX], cy - F[CY], cz - F[CZ]) > 60) continue;
    for (let s = 0; s < gn; s++) {
      const hs = jh3(X * 2.71 + 5, Z * 1.37 + 5, s * 3.3 + 5, JS);
      const ang = s * 2.39996 + hc[2] * 6.28, rad = (big ? 1.25 : 1.4) * sqrt(s + 0.3 * hs[0]);
      const x = cx + cos(ang) * rad, y = cy + (hs[1] - 0.5) * (big ? 4 : 1.5), z = cz + sin(ang) * rad;
      if (y > -2.5 || y < -max(30, (JR.bottom ?? 26) + 4) || y < sandH(x, z) + 3) continue;
      // (clear of the reef: a metre and more from the rock where it is, and 1.5 m below it, where the tentacles hang)
      if (abs(x) < 146 && abs(z) < 146 && (sdAt(x, y, z) > -0.95 || sdAt(x, y - 1.5, z) > -0.95)) continue;
      const jz = JR.size || [0.16, 0.3];
      jellyAdd(x, y, z, jz[0] + (jz[1] - jz[0]) * hs[0], (hs[2] + s * 0.31 + hc[2]) % 1);
    }
  }
  for (let k = 0; k < JCALL.length; k += 5) jellyAdd(JCALL[k], JCALL[k + 1], JCALL[k + 2], JCALL[k + 3], JCALL[k + 4]);
}
// J (developer mode): one jelly, then a few, then a swarm, 3 m in front of you (at least 1.5 m down)
function callJellies() {
  JCALL.length = 0;
  if (!JELLY) return;
  const n = [1, 3, 18][jCall]; jCall = (jCall + 1) % 3;
  const cx = F[CX] + F[FX] * 3, cy = min(F[CY] + F[FY] * 3, -1.5), cz = F[CZ] + F[FZ] * 3, a0 = rnd() * TAU;
  for (let s = 0; s < n; s++) {
    const ang = s * 2.39996 + a0, rad = (n > 3 ? 1.25 : 1.4) * sqrt(s + 0.3 * rnd());
    JCALL.push(cx + cos(ang) * rad * (s ? 1 : 0), cy + (rnd() - 0.5) * (n > 3 ? 3 : 1), cz + sin(ang) * rad * (s ? 1 : 0), rr(0.16, 0.3), rnd());
  }
}
if (!self.STUDIO) T.wp = T.wn = 0; // (the studio keeps them: its Behaviours tab may look for new paths)
// Moves the camera by F[MX..MZ] in steps shorter than its radius CR (so it can't pass through thin rock), pushing it
// back out after each step and dropping velocity into the rock, so it slides along.
const CR = 0.5, HEAD = 0.8, SKY = 30;
// snorkel mode (the menu's Mode switch, kept for the next visit): the mask round the view, your breathing through a
// regulator under the water (audio.js), a little dive computer (depth, the bottom below), no Shift / second finger to go faster, and
// your head no more than HEAD out of the water; free swim can rise to SKY, 30 m up in the air
let snork = false;
// scuba: you swim with fins. Each kick pushes (the push rising and falling over the kick, every 1.1 s, 0.75 s with Shift),
// the water holds you back (more the faster you go), so you speed up over a second or two and glide to a stop:
// SCUBA_V, SCUBA_V2 the speeds it settles at (m/s); the push that gives them
const SCUBA_V = 1.8, SCUBA_V2 = 3.2, SCD0 = 0.35, SCD1 = 0.45, SCA = SCUBA_V * (SCD0 + SCD1 * SCUBA_V), SCA2 = SCUBA_V2 * (SCD0 + SCD1 * SCUBA_V2);
let kickPh = 0;
// your exhaled bubbles: a breath out every 7 s (the sound's own timing, audio.js calls breathOut; without sound, the
// same clock here), out of the regulator's exhaust under your chin to both sides, rising past your mask, mostly small,
// a few big ones, growing as they rise (less pressure), gone at the surface. Ultra only. DBN at most
const DBN = 3000, DBS = new Float32Array(DBN * 10), DBI = new Float32Array(DBN * 8), ibDiv = device.createBuffer({ size: DBN * 32, usage: BU.VERTEX | BU.COPY_DST });
let dbN = 0, exAt = 1e9, exLen = 1.4, exHeard = -1e9, exOwn = 0;
function breathOut(d, len) { const n = performance.now() / 1000; exAt = n + d; exLen = len; exHeard = n; }
function diverBubbles(dt) {
  if (!ULT) return; // (Ultra only)
  const now = performance.now() / 1000;
  if (!snork || F[CY] > -0.3) { exAt = 1e9; } // (head out of the water: no bubbles)
  else if (now - exHeard > 10 && now > exOwn) { exOwn = now + 7.1; exAt = now + 1.65; exLen = 1.4; } // (no sound: our own clock)
  // breathing out: most at the start, tailing off
  const u = (now - exAt) / exLen;
  if (u >= 0 && u < 1 && dt > 0) {
    let n = dt * 360 * (1.6 - 1.4 * u) + rnd(); n |= 0;
    for (let k = 0; k < n && dbN < DBN; k++) {
      const o = dbN++ * 10, sd = rnd() < 0.5 ? -1 : 1, r = 0.001 + 0.0048 * rnd() ** 3;
      DBS[o] = F[CX] + F[FX] * 0.1 - F[UX] * 0.17 + F[RX] * 0.09 * sd; DBS[o + 1] = F[CY] + F[FY] * 0.1 - F[UY] * 0.17; DBS[o + 2] = F[CZ] + F[FZ] * 0.1 - F[UZ] * 0.17 + F[RZ] * 0.09 * sd;
      const sp = 0.25 + 0.4 * rnd();
      DBS[o + 3] = F[VX] + F[RX] * sp * sd + (rnd() - 0.5) * 0.2; DBS[o + 4] = F[VY] + 0.1 + 0.2 * rnd(); DBS[o + 5] = F[VZ] + F[RZ] * sp * sd + (rnd() - 0.5) * 0.2;
      DBS[o + 6] = r; DBS[o + 7] = DBS[o + 1]; DBS[o + 8] = 0; DBS[o + 9] = rnd();
    }
  }
  // rising: each settles to its own speed (bigger, faster: 0.15-0.35 m/s) in a quarter of a second, wobbling
  const kv = 1 - exp(-dt / 0.25);
  for (let i = 0; i < dbN; i++) {
    const o = i * 10, r = DBS[o + 6], up = r > 0.006 ? min(1, 0.35 + 25 * (r - 0.006)) : min(0.35, 0.12 + 12 * r); // (1.7: a whale's big ones up to 1 m/s)
    DBS[o + 3] -= DBS[o + 3] * kv; DBS[o + 4] += (up - DBS[o + 4]) * kv; DBS[o + 5] -= DBS[o + 5] * kv;
    DBS[o] += DBS[o + 3] * dt; DBS[o + 1] += DBS[o + 4] * dt; DBS[o + 2] += DBS[o + 5] * dt; DBS[o + 8] += dt;
    const dx = DBS[o] - F[CX], dz = DBS[o + 2] - F[CZ];
    if (DBS[o + 1] > -0.03 || DBS[o + 8] > 30 || dx * dx + dz * dz > 3600) { DBS.copyWithin(o, (dbN - 1) * 10, dbN * 10); dbN--; i--; }
  }
  for (let i = 0; i < dbN; i++) {
    const o = i * 10, q = i * 8, a = DBS[o + 8], sd = DBS[o + 9], r = DBS[o + 6] * Math.cbrt((10 - DBS[o + 7]) / (10 - DBS[o + 1])), w = r * 3 * min(1, a * 2);
    DBI[q] = DBS[o] + sin(a * (5 + 4 * sd) + sd * 40) * w; DBI[q + 1] = DBS[o + 1]; DBI[q + 2] = DBS[o + 2] + cos(a * (4 + 5 * sd) + sd * 70) * w;
    DBI[q + 3] = r * min(1, a * 12 + 0.3); DBI[q + 4] = sd; DBI[q + 5] = DBI[q + 6] = DBI[q + 7] = 0;
  }
  if (dbN) Q.writeBuffer(ibDiv, 0, DBI, 0, dbN * 8);
}
function collide() {
  collideReef();
  // the sand floor, and the rocks lying on it
  const fy = sandH(F[CX], F[CZ]) + 0.7; if (F[CY] < fy) { F[CY] = fy; if (F[VY] < 0) F[VY] = 0; }
  for (let i = 0; i < rkn; i++) {
    const dx = F[CX] - RKS[i * 4], dy = F[CY] - RKS[i * 4 + 1], dz = F[CZ] - RKS[i * 4 + 2], r = RKS[i * 4 + 3], l = sqrt(dx * dx + dy * dy + dz * dz);
    if (l < r && l > 1e-3) { F[CX] += dx / l * (r - l); F[CY] += dy / l * (r - l); F[CZ] += dz / l * (r - l); }
  }
  denCollide();
}
// (1.6) the dens' rocks are solid: each by its own shape (caveField, in its unit, its rock's own frame; the hollow open,
// though too narrow for you), the camera kept CR off them
const DENF = new Map();
function denCollide() {
  for (const d of DENS) {
    const K = DEN_KINDS[d.kind]; if (!K || !d.at || !hoursOn(d)) continue;
    const L = d.len || K.len, sd = denSeed(d), Uu = denCave(d, K, L, sd)[0], P = d.at;
    const vx = F[CX] - P[0], vy = F[CY] - P[1], vz = F[CZ] - P[2];
    if (vx * vx + vy * vy + vz * vz > (Uu * 1.8 + CR) ** 2) continue;
    const fm = caveForm(d, K), sh = caveShape(d), key = fm + '|' + sh;
    let f = DENF.get(key); if (!f) { f = caveField(fm, sh); DENF.set(key, f); }
    const yw = (d.dir ? d.dir[0] : 0) * PI / 180, pt = (d.dir ? d.dir[1] : 0) * PI / 180;
    const D = [cos(pt) * cos(yw), sin(pt), cos(pt) * sin(yw)], U0 = abs(D[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0];
    let S = [D[1] * U0[2] - D[2] * U0[1], D[2] * U0[0] - D[0] * U0[2], D[0] * U0[1] - D[1] * U0[0]]; const sl = hypot(...S); S = S.map((c) => c / sl);
    const Uv = [S[1] * D[2] - S[2] * D[1], S[2] * D[0] - S[0] * D[2], S[0] * D[1] - S[1] * D[0]], mr = sd > 0.5 ? -1 : 1;
    const lx = (vx * D[0] + vy * D[1] + vz * D[2]) / Uu, ly = (vx * Uv[0] + vy * Uv[1] + vz * Uv[2]) / Uu, lz = (vx * S[0] + vy * S[1] + vz * S[2]) / Uu * mr;
    const r = CR / Uu, v = f(lx, ly, lz);
    if (v >= r) continue;
    const e = 0.02, gx = f(lx + e, ly, lz) - f(lx - e, ly, lz), gy = f(lx, ly + e, lz) - f(lx, ly - e, lz), gz = (f(lx, ly, lz + e) - f(lx, ly, lz - e)) * mr;
    const wx = D[0] * gx + Uv[0] * gy + S[0] * gz, wy = D[1] * gx + Uv[1] * gy + S[1] * gz, wz = D[2] * gx + Uv[2] * gy + S[2] * gz, wl = hypot(wx, wy, wz) || 1;
    const push = (r - v) * Uu; F[CX] += wx / wl * push; F[CY] += wy / wl * push; F[CZ] += wz / wl * push;
    const vn = (F[VX] * wx + F[VY] * wy + F[VZ] * wz) / wl; if (vn < 0) { F[VX] -= vn * wx / wl; F[VY] -= vn * wy / wl; F[VZ] -= vn * wz / wl; } // (no pushing on into it)
  }
}
function collideReef() {
  // the reef ends well inside 150 m
  if (abs(F[CX]) > 150 || abs(F[CZ]) > 150 || F[CY] > -1) { F[CX] += F[MX]; F[CY] += F[MY]; F[CZ] += F[MZ]; return; }
  const n = floor(sqrt(F[MX] * F[MX] + F[MY] * F[MY] + F[MZ] * F[MZ]) / 0.4) + 1;
  for (let i = 0; i < n; i++) {
    F[CX] += F[MX] / n; F[CY] += F[MY] / n; F[CZ] += F[MZ] / n;
    for (let k = 0; k < 2; k++) {
      sd(0); const s = CS[0] + CR; if (s <= 0) break;
      for (let j = 1; j < 7; j++) sd(j);
      let gx = CS[1] - CS[2], gy = CS[3] - CS[4], gz = CS[5] - CS[6]; const l = sqrt(gx * gx + gy * gy + gz * gz);
      if (l < 0.075) break; // flat: deep in rock
      gx /= l; gy /= l; gz /= l; const vn = F[VX] * gx + F[VY] * gy + F[VZ] * gz;
      F[CX] -= gx * s; F[CY] -= gy * s; F[CZ] -= gz * s;
      if (vn > 0) { F[VX] -= gx * vn; F[VY] -= gy * vn; F[VZ] -= gz * vn; }
    }
  }
}

// ---------------------------------------------------------------- studio (developer mode, I; or studio.html)
// One creature held still in the water, drawn by the game's own shaders and lit by the same sea, to be looked at from
// every side: the camera turns round it (drag, wheel, arrows), Q / E take it all deeper or shallower, W / S swim it
// forward and back past the camera (R: back to the middle). It stands in open water, 700 m off the reef and 12 m down,
// with nothing but blue behind it (no sardines come there while the studio is open).
// ---- the dolphins ----
// A pod of spinner dolphins (dolphin.js: their mesh, shader and swim / jump maths; here, where they go). DP.st:
//  0 none: none about (the next pass begins at DP.next);
//  1 patrol: a pass round the atoll, like the grey reef shark's but 50 m further out (over the slope) and near the
//    surface (2-3.5 m down), at an easy 1.5 m/s: it begins 200-240 m back along the ring from you, out of sight, and goes
//    on 200-240 m past you; a dolphin rises to breathe every 40-100 s (a gentle arc till its blowhole is out), and now and then one leaps (about one a minute);
//  2 arriving: at a sardine school with no marlin, the first time you come within 60 m of it, half the time the pod
//    comes for it (from out of sight, 150 m off, if it was far), fast (4.5 m/s), near the surface, leaping all the way;
//  3 hunting: round the school, 13-19 m out at its depth; every 5-9 s one dolphin charges through it, or two side by side, or
//    two or three at once from different sides (never a calf; the sardines shy from the first, as from the marlin);
//    after 15-30 charges (each dolphin's counting) they leave:
//  4 leaving: back to the ring round the atoll at an easy 2.3 m/s, leaping (each first building up speed), then on
//    along it as a patrol, out of sight. (High detail only.)
// The pod moves as one: a centre goes along (DP x, y, z, heading hx, hz, speed v), each dolphin keeps its own place
// round it (an ellipse about 10 m long and 5 m across; the places drift slowly), steering for it with limited turns,
// faster when behind, slower when ahead, and keeping 2 m from the others; the calves keep at their mother's side.
// The pod's size: picked each time the game starts, in the ranges of RULES.dolphins (shaders.js; else 10 to 16, 2 of
// them calves). (let: the studio makes the pod again when they change)
const rangeI = (R, d) => { const a = (R || d)[0] | 0, b = max(a, (R || d)[1] | 0); return a + ((rnd() * (b - a + 1)) | 0); };
let NDL = 0, NCALF = 0; // (High only)
const DOL = [];
function dlpPod() {
  NDL = LV ? 0 : max(1, rangeI(RULES.dolphins.pod, [10, 16])); NCALF = NDL ? clamp(rangeI(RULES.dolphins.calves, [2, 2]), 0, NDL - 1) : 0;
  DOL.length = 0;
  for (let i = 0; i < NDL; i++) {
    const calf = i >= NDL - NCALF;
    let su = 0, sw = 0;
    for (let k = 0; k < 40; k++) { // (a place in the ellipse, 1.8 m or more from the others')
      su = rr(-5, 5); sw = rr(-2.5, 2.5); if ((su * su) / 25 + (sw * sw) / 6.25 > 1) continue;
      if (DOL.every((d) => d.calf || hypot(d.su - su, d.sw - sw) > 1.8)) break;
    }
    DOL.push({ calf, cs: i % 2 ? 1 : -1, mom: calf ? (rnd() * (NDL - NCALF)) | 0 : -1, L: (calf ? rr(0.85, 1) : 1.95 * bivDraw('dolphin')) * BIV.dolphin.size * (RULES.dolphins.size ?? 1), seed: rnd(), // (an adult 1.95 m, 11% either way at the default)
      su, sw, sy: rr(-0.7, 0.7), wph: rr(0, TAU),
      x: 0, y: -3, z: 0, hx: 1, hz: 0, v: 1.5, vy: 0, turn: 0, pit: 0, kv: 0, ph: rr(0, TAU), br: 0, bs: -1, prep: 0, prepT: 0,
      J: null, jt: 0, jx: 0, jy: 0, jz: 0, jhx: 1, jhz: 0, jNext: 0, att: 0, at: 0, aim: 0, ang: 0, rr: 16 });
  }
}
dlpPod();
const DP = { st: 0, next: 40, x: 0, y: -3.5, z: 0, hx: 1, hz: 0, v: 1.5, a: 0, rP: 200, dir: 1, s: 0, sEnd: 0, wph: 0,
  atk: 0, atkN: 5, nextAtk: 0, school: -1, jumpT: 0, pend: [], jType: 0 };
let DLI = new Float32Array((NDL + 1) * 12), nD = 0; // (one more: the developer's lone dolphin, SOLO)
let ibDolph = buf(DLI, BU.VERTEX);
// (the studio: the pod again, of the size its rules give now)
function dlpRepod() { if (LV) return; dlpPod(); const old = ibDolph; DLI = new Float32Array((NDL + 1) * 12); ibDolph = buf(DLI, BU.VERTEX); setTimeout(() => old.destroy(), 500); nD = 0; DP.st = 0; DP.next = F[TIME] + 1; }
const vbDrag = device.createBuffer({ size: SPL.dbuf.byteLength, usage: BU.VERTEX | BU.COPY_DST });
const DAT = [0, 0, 0, 0]; // (the leading attacker, for the sardines: x, y, z, on)
const DWK = [{ d: null, until: 0 }, { d: null, until: 0 }]; // (the breathing dolphins with a wake trail)
// is the water clear at (x, y, z) for a dolphin (1.2 m from the rock, and 1.5 m below)?
const dlpClear = (x, y, z) => abs(x) < 148 && abs(z) < 148 ? sdAt(x, min(y, -1), z) < -1.2 && sdAt(x, min(y, -1) - 1.5, z) < -1.2 : sandH(x, z) < y - 2.5;
// the pod placed round its centre, as it is
function dlpPlace() {
  const nx = -DP.hz, nz = DP.hx;
  for (const d of DOL) {
    d.x = DP.x + DP.hx * d.su + nx * d.sw; d.z = DP.z + DP.hz * d.su + nz * d.sw; d.y = DP.y + d.sy;
    d.hx = DP.hx; d.hz = DP.hz; d.v = DP.v; d.vy = 0; d.J = null; d.att = 0; d.br = F[TIME] + rr(10, 90);
    d.bs = -1; d.prep = 0; d.ttx = undefined; d.turn = 0; d.pit = 0; d.kvs = d.khs = 0;
  }
}
// a pass round the atoll: from LA m back along the ring through where you are (called: 30 m), on for LB past you
function dlpPass(called) {
  const cx = F[CX], cz = F[CZ], rcam = hypot(cx, cz);
  if (!called && rcam > 380) return false;
  DP.rP = called ? clamp(rcam, 40, 320) : clamp(rcam + rr(-20, 20), 120, 220) + (RULES.dolphins.ring ?? 50);
  DP.dir = rnd() < 0.5 ? 1 : -1;
  const LA = called ? 30 : rr(200, 240);
  DP.a = atan2(cz, cx) - DP.dir * LA / DP.rP; DP.s = 0; DP.sEnd = LA + (called ? 260 : rr(200, 240)); DP.wph = rr(0, TAU);
  DP.st = 1; DP.v = RULES.dolphins.speed ?? 1.5; DP.y = -(RULES.dolphins.depth ?? 2.8);
  DP.x = cos(DP.a) * DP.rP; DP.z = sin(DP.a) * DP.rP; DP.hx = -sin(DP.a) * DP.dir; DP.hz = cos(DP.a) * DP.dir;
  dlpPlace(); DP.jumpT = F[TIME] + rr(...(RULES.dolphins.leap || [20, 80]));
  return true;
}
// to the sardines (from out of sight, 150 m off on the atoll's side, if the pod is not near; called: 60 m off)
function dlpHuntStart(called) {
  const sx = schoolX(), sz = schoolZ();
  if (!DP.st || hypot(DP.x - sx, DP.z - sz) > 250 || called) {
    let ux = -sx, uz = -sz; const ul = hypot(ux, uz) || 1; ux /= ul; uz /= ul;
    if (called) { const h = hypot(F[FX], F[FZ]) || 1; ux = -F[FX] / h; uz = -F[FZ] / h; } // (called: from ahead of you, past the school)
    const D = called ? 60 : 150;
    DP.x = sx + ux * D; DP.z = sz + uz * D; DP.hx = -ux; DP.hz = -uz; DP.y = -2.5; DP.v = 4.5; dlpPlace();
  }
  DP.st = 2; DP.v = 4.5; DP.atk = 0; DP.atkN = 15 + (rnd() * 16 | 0); // (15-30 charges) DP.jumpT = F[TIME] + rr(0.5, 2);
}
// a leap: type 0-3 (leap, porpoising, spin leap, tail-over-head), each a little different
const DJT = ['arc', 'porpoise', 'spin', 'flip'];
// falling back in: how quickly it slows under the water, from its own path over the next 0.8 s (tau of an exponential
// braking that covers the same distance), for the splash's bubbles
// the splashes of a leap, each the moment it really begins: coming out, as the first part of the body breaks the surface;
// falling back, as the first part touches it again once the whole body has been out. d.sa: 0 under, 1 coming out, 2 all
// the way out. (Its velocity from the pose a moment later; its roll, for how it lands: head first, on its flank, belly or
// back)
function dlpSurf(d, p, I) {
  // (how far the body reaches above / below its middle: a thin snout and tail at its ends, its full girth only near its middle)
  const fy = Math.abs(I.fwd[1]), ey = max(fy * d.L * 0.5, fy * d.L * 0.2 + 0.07 * d.L * Math.sqrt(max(1 - fy * fy, 0))), top = I.pos[1] + ey, bot = I.pos[1] - ey;
  const st = d.sa | 0, out = st === 0 && top > 0.03 && p.y > -d.L, inn = st === 2 && bot < -0.03;   // (3 cm in: really touching)
  if (st === 1 && bot > 0) d.sa = 2;
  if (!out && !inn) return;
  const q = d.J.pose(d.jt + 0.02), u = (q.x - p.x) / 0.02, vy = (q.y - p.y) / 0.02;
  if (out && vy <= 0) return;
  d.sa = out ? 1 : 0;
  // (falling in: how far its middle still goes along its path to the surface, less how far its head runs ahead of its
  // middle along that path: the bubbles are left as its front half goes in)
  const v = hypot(u, vy), lead = (I.pos[1] / max(-vy, 0.1)) * v - 0.7 * d.L * 0.5 * abs((I.fwd[0] * d.jhx + I.fwd[2] * d.jhz) * u + I.fwd[1] * vy) / v;
  SPL.dolphin(I.pos, [d.jhx * u, vy, d.jhz * u], I.fwd, d.L, out, I.roll, d, out ? 0 : dlpBrake(d, v), true, lead, dlpContact(d, out));
}
// where the body really meets the surface, from now (its first touch) until it is all the way through (in: all under;
// out: all above), on the leap's own path: where its axis crosses the surface (or its middle, lying flat), clamped to
// the body. A dive along its own axis meets it in one spot; a flat or slanted one sweeps a line. For the foam: born
// there, where and when the body gets there
function dlpContact(d, out) {
  const L = d.L, at = (tt) => {
    const p = d.J.pose(tt), I = DLP.place(p, [d.jx, d.jy, d.jz], [d.jhx, d.jhz]), fy = I.fwd[1];
    const ey = max(abs(fy) * L * 0.5, abs(fy) * L * 0.2 + 0.07 * L * Math.sqrt(max(1 - fy * fy, 0)));
    const s = abs(fy) > 0.05 ? clamp(-I.pos[1] / (fy * L), -0.5, 0.5) : 0;
    return { x: I.pos[0] + I.fwd[0] * s * L, z: I.pos[2] + I.fwd[2] * s * L, top: I.pos[1] + ey, bot: I.pos[1] - ey };
  };
  const a = at(d.jt); let b = a, ts = 0;
  for (let k = 1; k <= 160; k++) {
    const tt = d.jt + k * 0.005; if (tt > d.J.dur) break;
    const c = at(tt); if (out ? c.bot > 0 : c.top < 0) break;
    b = c; ts = k * 0.005;
  }
  return { p0: [a.x, a.z], p1: [b.x, b.z], ts, w: 0.08 * L };
}
function dlpBrake(d, v0) {
  let D = 0, prev = d.J.pose(d.jt), T = 0;
  for (let k = 1; k <= 40; k++) { const tt = d.jt + k * 0.02; if (tt > d.J.dur) break; const q = d.J.pose(tt); D += hypot(q.x - prev.x, q.y - prev.y); prev = q; T = k * 0.02; }
  if (T < 0.1 || D >= v0 * T * 0.98) return 99;
  let lo = 0.02, hi = 50;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (v0 * m * (1 - exp(-T / m)) < D) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
function dlpJump(d, ty) {
  const spins = [1, 2, 2, 3, 3, 3, 4, 4, 5, 6, 7][(rnd() * 11) | 0], hops = 2 + (rnd() * 4 | 0);
  const J = DLP.jump(DJT[ty], { depth: max(0.8, -d.y), speed: max(d.v, 2.5), L: d.L, spins, hops, vk: rr(0.93, 1.07) });
  // (only with clear water all the way, and a little past)
  for (let s = 2; s < J.dist + 4; s += 2) if (!dlpClear(d.x + d.hx * s, d.y, d.z + d.hz * s)) return false;
  d.J = J; d.jt = 0; d.sa = 0; d.jx = d.x; d.jy = d.y; d.jz = d.z; d.jhx = d.hx; d.jhz = d.hz;
  return true;
}
// a breath (on patrol): one gentle arc, up till the top of its head, with the blowhole on it (5.6% of its length above
// its middle), just breaks the surface (2 cm), and straight on down again to where it was, with no swimming along the
// top; up at no more than 18 degrees, down at no more than 12 (cosine ramps: their steepest slope is pi / 2 times the
// rise over their length). d.bs: metres along it (-1: not breathing)
const BRP = 0;
function breathStart(d, t) {
  d.by0 = d.y; d.bya = 0.02 - 0.056 * d.L; const h = max(d.bya - d.y, 0.2);
  d.bU = PI / 2 * h / Math.tan(18 * PI / 180); d.bD = PI / 2 * h / Math.tan(12 * PI / 180); d.bs = 0; d.br = t + rr(40, 100);
}
function breathY(d) {
  const s = d.bs, w = s < d.bU ? (1 - cos(PI * s / d.bU)) / 2 : s < d.bU + BRP ? 1 : (1 + cos(PI * min(1, (s - d.bU - BRP) / d.bD))) / 2;
  return d.by0 + (d.bya - d.by0) * w;
}
const dlpCan = (d, t, go) => !d.calf && !d.J && !d.att && (go || !d.prep) && d.bs < 0 && t >= d.jNext && d.y > -4 && d.y < -0.5;
const dlpType = () => { const r = rnd(); return r < 0.32 ? 0 : r < 0.57 ? 1 : r < 0.97 ? 2 : 3; }; // (32% leap, 25% porpoising, 40% spin, 3% tail-over-head)
// one of the pod leaps (and, three times in ten, one or two of its nearest join in, a moment later, the same way):
// first it builds up speed for 2 s (and they with it), then goes, if the water ahead is clear
function dlpLeap(t, ty) {
  const c = DOL.filter((d) => dlpCan(d, t));
  if (!c.length) return false;
  const d = c[(rnd() * c.length) | 0];
  if (ty < 0) ty = dlpType();
  d.prep = t + 2; d.prepT = ty; // (first 2 s building up speed: see dolphins())
  if (rnd() < 0.3) {
    const nb = c.filter((e) => e !== d).sort((a, b) => hypot(a.x - d.x, a.z - d.z) - hypot(b.x - d.x, b.z - d.z)).slice(0, rnd() < 0.5 ? 1 : 2);
    for (const e of nb) if (hypot(e.x - d.x, e.z - d.z) < 6) { e.prep = d.prep + rr(0.1, 0.4); e.prepT = ty; }
  }
  return true;
}
// (1.6) the dens, each frame: each creature's state (how far out, waiting: denStep, den.js), and those there at this
// hour, near and in view, sent as instances, grouped by kind (DNR: [kind, first, how many]); the studio's editor's own
// at its spot (STDN)
const DNMAX = 64, DNI = new Float32Array(DNMAX * 12), ibDen = buf(DNI, BU.VERTEX), DNS = new Map(); let DNR = [], DNC = []; // (DNC: each den's rocks: [kind, its mesh, its instance])
const STDN = new Float32Array(12), ibStuD = self.STUDIO ? buf(STDN, BU.VERTEX) : null;
// (its rocks: their unit (m: the creature's length x its kind's cave size x the den's own), how deep its hollow goes
// (m: to the back rock), their look (1 mirrored, by its seed, + 2 x the kind's style + 4 x its form))
const denCave = (d, K, L, sd) => { const U = L * (K.spec.cave ? K.spec.cave.size : 0.85) * (d.cave ?? 1); return [U, U * 0.76, (sd > 0.5 ? 1 : 0) + 2 * ((K.spec.cave && K.spec.cave.style) | 0) + 4 * caveForm(d, K)]; };
const denSeed = (d) => { const h = Math.sin((+d.id || 7) * 12.9898 + 4.1) * 43758.5453; return h - Math.floor(h); };
function denFrame(dt) {
  const t = F[TIME]; let n = 0, nc = 0; DNR = []; DNC = [];
  for (const k of DEN_IDS) {
    const K = DEN_KINDS[k], o0 = n;
    for (const d of DENS) {
      if (d.kind !== k || n >= DNMAX || !hoursOn(d) || !d.at) continue;
      const L = d.len || K.len, P = d.at, sd = denSeed(d);
      let S = DNS.get(d); if (!S) { S = { out: L * (d.out ?? K.outK), wait: 0 }; DNS.set(d, S); }
      const out = denStep(S, { len: L, P, seed: sd, outK: d.out, shy: d.shy, wait: d.wait, restless: d.restless }, K, dt, t, snork ? F[CX] : 1e9, F[CY], F[CZ]); // (shy of a diver only: free swim (and the studio's camera) never frightens it)
      const C = denCave(d, K, L, sd);
      if (hypot(F[CX] - P[0], F[CY] - P[1], F[CZ] - P[2]) > 150 + L || !inView(P[0], P[1], P[2], max(L, C[0] * 1.3), 160)) continue;
      const yw = (d.dir ? d.dir[0] : 0) * PI / 180, pt = (d.dir ? d.dir[1] : 0) * PI / 180;
      const V = caveMesh(caveForm(d, K), caveShape(d));
      DNI.set([P[0], P[1], P[2], L, cos(pt) * cos(yw), sin(pt), cos(pt) * sin(yw), out, C[0], C[1], sd, C[2]], n * 12); DNC.push([k, V, n]); n++;
      if (nc < 16) { const c = V.cut, m = sd > 0.5 ? -1 : 1, o = DNO + 4 + nc * 16; nc++; // (its hollow, cutting the reef: S_B denCut)
        UB.set([P[0], P[1], P[2], C[0], cos(pt) * cos(yw), sin(pt), cos(pt) * sin(yw), c[3], c[4], c[5] * m, c[6], c[7], c[0], c[1] * m, c[2], 0], o); }
    }
    if (n > o0) DNR.push([k, o0, n - o0]);
  }
  if (n) Q.writeBuffer(ibDen, 0, DNI, 0, n * 12);
  UB[DNO] = nc; UB[DNO + 2] = snork && !stu ? 1 : 0; // (and whether a scuba diver is about: the morays follow one with their heads)
  if (stu && stK === 8) { // (the studio's moray: its den's mouth behind the spot, head along +x; W and S draw it in and out)
    const L = STU[8][2], out = L * 1.02 + stOff, C = denCave({}, DEN_KINDS.moray, L, 0.37);
    STDN.set([stX - L * 0.5, stY, stZ, L, 1, 0, 0, out, C[0], C[1], (stSwim ? 1 : -1) * (BIG_VAR ? (0.37 + Math.floor(F[TIME] / 3) * 0.618) % 1 : 1.37), C[2]]); Q.writeBuffer(ibStuD, 0, STDN); // (swim off: held still; Variation on: another moray every 3 s, off (a seed of 1 or more): the kind's own)
  }
}
function dolphins() {
  nD = 0; DAT[3] = 0; F[DLD] = 1e9; F[DLS] = DP.st;
  if (!NDL) return;
  const t = F[TIME], dt = min(F[DT], 0.1);
  if (stu) { if (stDol && SOLO.on) soloStep(t, dt); } // (the studio's dolphin alone)
  else { if (SOLO.on) soloStep(t, dt); dolphinsPod(t, dt); }
  if (nD) Q.writeBuffer(ibDolph, 0, DLI, 0, nD * 12);
  SPL.step(t, dt); if (SPL.dn) Q.writeBuffer(vbDrag, 0, SPL.dbuf, 0, SPL.dn * SPL.DST);
}
// (1.8) The dolphins glowing (bioluminescence, by night): not always, a rare sight (a photograph of it, one day, worth
// more): the plankton lies in patches, so each time the pod swims into a new 100 m square of sea, a chance that it
// meets one and glows for a minute (GLOW.until): 5% on patrol, 20% as it leaves a sardine hunt (the plankton gathered
// where the fish are). Developer mode: Shift + B, a minute of it now
const GLOW = { until: 0, cell: '', k: 0 };
function glowRoll(t) {
  if (!NIGHT || stu) return;
  if (DP.st !== 1 && DP.st !== 4) { GLOW.cell = ''; return; }
  const c = Math.floor(DP.x / 100) + ',' + Math.floor(DP.z / 100);
  if (c === GLOW.cell) return;
  if (GLOW.cell && t >= GLOW.until && rnd() < (DP.st === 4 ? 0.2 : 0.05)) GLOW.until = t + 60;
  GLOW.cell = c;
}
function dolphinsPod(t, dt) {
  glowRoll(t);
  // the sardines: half the time the pod comes for a school with no marlin, the first time you are within 60 m of it
  if (SC[0] && !SC[8] && DP.school !== SC[6] && DP.st < 2 && hypot(schoolX() - F[CX], schoolZ() - F[CZ]) < 60) {
    DP.school = SC[6]; if (rnd() < 0.5) dlpHuntStart(false);
  }
  if ((DP.st === 2 || DP.st === 3) && !SC[0]) DP.st = 4; // (the school gone: they leave)
  if (!DP.st) { if (!hoursOn(RULES.dolphins)) return; if (t >= DP.next && !dlpPass(false)) DP.next = t + 20; if (!DP.st) return; }   // (1.6: hoursOn)
  // ---- the pod's centre ----
  const sx = schoolX(), sz = schoolZ();
  if (DP.st === 1) {
    DP.v += (1.5 - DP.v) * (1 - exp(-dt * 0.3));
    DP.s += DP.v * dt; DP.a += DP.dir * DP.v * dt / DP.rP;
    const r = DP.rP + 8 * sin(DP.s / 60 + DP.wph);
    const nx = cos(DP.a) * r, nz = sin(DP.a) * r, hl = hypot(nx - DP.x, nz - DP.z);
    if (hl > 1e-4) { DP.hx = (nx - DP.x) / hl; DP.hz = (nz - DP.z) / hl; }
    DP.x = nx; DP.z = nz; DP.y = -(RULES.dolphins.depth ?? 2.8);
    if (DP.s >= DP.sEnd) { DP.st = 0; DP.next = t + rr(...(RULES.dolphins.gap || [60, 150])); return; }
  } else if (DP.st === 2) {
    const dx = sx - DP.x, dz = sz - DP.z, dl = hypot(dx, dz) || 1;
    DP.hx = dx / dl; DP.hz = dz / dl; DP.x += DP.hx * DP.v * dt; DP.z += DP.hz * DP.v * dt;
    DP.y = dl > 45 ? -2.5 : SC[5];
    if (dl < 22) {
      DP.st = 3; DP.nextAtk = t + rr(3, 6); DP.dir = rnd() < 0.5 ? 1 : -1;
      for (const d of DOL) { d.ang = atan2(d.z - sz, d.x - sx); d.rr = 16 + d.sw * 1.2; }
    }
  } else if (DP.st === 3) {
    DP.x = sx; DP.z = sz; DP.y = SC[5];
    const busy = DOL.some((d) => d.att);
    if (DP.atk >= DP.atkN && !busy) {
      DP.st = 4; DP.v = 2.3; DP.jumpT = t + rr(1, 3); // (an easy pace back: only a dolphin about to leap goes fast)
      let ux = sx, uz = sz; const ul = hypot(ux, uz) || 1; DP.hx = -ux / ul; DP.hz = -uz / ul;
    } else if (t >= DP.nextAtk && DP.atk < DP.atkN) {
      // a charge (each charging dolphin counts one): a grown-up alone (45%), two side by side (25%), or two or three
      // together from different sides of the circle (30%), each a little off the middle and in depth, not to collide
      const c = DOL.filter((d) => !d.calf && !d.J && !d.att && !d.prep);
      if (c.length) {
        const a = c[(rnd() * c.length) | 0], aim = rr(2, 4) * (rnd() < 0.5 ? 1 : -1), r = rnd();
        a.att = 1; a.at = 0; a.aim = aim; a.wing = null; a.ady = 0; DP.atk++; F[DLA]++; for (const e of DOL) e.lead = e === a; // (the sardines shy from a)
        if (r >= 0.45 && r < 0.7 && c.length > 1) {
          const b = c.filter((e) => e !== a).sort((p, q) => hypot(p.x - a.x, p.z - a.z) - hypot(q.x - a.x, q.z - a.z))[0];
          b.att = 1; b.at = 0; b.aim = aim; b.wing = a; b.ady = 0; DP.atk++; F[DLA]++;
        } else if (r >= 0.7) {
          const team = [a], n = rnd() < 0.5 ? 2 : 3, ang = (d) => atan2(d.z - sz, d.x - sx);
          while (team.length < n) {
            let best = null, bd = 0.9; // (at least 0.9 rad, about 50 degrees, from the others round the circle)
            for (const e of c) if (!team.includes(e)) { const m = min(...team.map((f) => abs(wrapA(ang(e) - ang(f))))); if (m > bd) { bd = m; best = e; } }
            if (!best) break;
            const k = team.length; best.att = 1; best.at = 0; best.wing = null; best.aim = (k % 2 ? -1 : 1) * rr(1, 2.5); best.ady = k % 2 ? 0.9 : -0.9; team.push(best); DP.atk++; F[DLA]++;
          }
        }
      }
      DP.nextAtk = t + rr(5, 9);
    }
  } else if (DP.st === 4) {
    // back to the ring round the atoll (200 m from its centre), then on along it as a patrol
    const r0 = hypot(DP.x, DP.z) || 1, rT = 200, tx = DP.x / r0 * rT, tz = DP.z / r0 * rT, dx = tx - DP.x, dz = tz - DP.z, dl = hypot(dx, dz);
    if (dl < 15 || r0 < rT) {
      DP.st = 1; DP.rP = max(r0, 150); DP.a = atan2(DP.z, DP.x); DP.dir = rnd() < 0.5 ? 1 : -1; DP.s = 0; DP.sEnd = rr(200, 260); DP.wph = rr(0, TAU);
      DP.jumpT = t + rr(20, 60);
    } else { DP.hx = dx / dl; DP.hz = dz / dl; DP.x += DP.hx * DP.v * dt; DP.z += DP.hz * DP.v * dt; DP.y = -2.5; }
  }
  // ---- leaps: now and then on patrol, often arriving and leaving ----
  if (t >= DP.jumpT) {
    const lively = DP.st === 2 || DP.st === 4;
    if (DP.st !== 3) dlpLeap(t, -1);
    DP.jumpT = t + (lively ? rr(2, 5) : rr(...(RULES.dolphins.leap || [40, 90])));
  }
  // ---- each dolphin ----
  const pnx = -DP.hz, pnz = DP.hx;
  for (let i = 0; i < NDL; i++) {
    const d = DOL[i];
    let amp, kv = 0, kh = 0, roll = 0, fx, fy, fz, x, y, z;
    // (about to leap: it has been building up speed for 2 s; now it goes, if the water ahead is clear)
    if (d.prep && t >= d.prep) { d.prep = 0; if (dlpCan(d, t, true)) dlpJump(d, d.prepT); }
    if (d.J) {
      // in a leap: its pose from DLP (its own path, straight on), then back to swimming where it ends, carrying on from
      // its last pose (no kick in the bends)
      d.jt += dt; const p = d.J.pose(d.jt), I = DLP.place(p, [d.jx, d.jy, d.jz], [d.jhx, d.jhz]);
      // (a splash as it leaves the water and as it falls back in: its velocity from the pose a moment later, its roll for
      // how it lands - head first, on its flank, on its belly or back)
      dlpSurf(d, p, I); SPL.body(d, I.pos, I.fwd, I.roll, d.L, t, dt);
      d.ph += p.rate * dt; amp = p.amp; kv = p.kv;
      [x, y, z] = I.pos; [fx, fy, fz] = I.fwd; roll = I.roll;
      if (d.jt >= d.J.dur) {
        d.x = x; d.y = y; d.z = z; d.hx = d.jhx; d.hz = d.jhz; d.vy = 0; d.pit = 0; d.turn = 0; d.kvs = p.kv; d.khs = 0;
        d.ttx = x + d.hx * 5; d.tty = y; d.ttz = z + d.hz * 5; d.J = null; d.jNext = t + rr(3, 7);
      }
    } else {
      // where it wants to be
      let tx, ty, tz, vw, tm = 0.9, fast = false;
      const dr = 0.8 * sin(t * 0.05 + d.wph), dw = 0.6 * sin(t * 0.07 + d.wph * 1.7);
      if (DP.st === 3 || (d.att && DP.st >= 3)) {
        if (d.att === 1) {
          // the charge: through the school, a little off its middle, at 7.5 m/s (a wingman 1.8 m to the leader's side)
          d.at += dt; fast = true;
          if (d.wing) { tx = d.wing.x - d.wing.hz * 1.8 - d.wing.hx * 0.8; tz = d.wing.z + d.wing.hx * 1.8 - d.wing.hz * 0.8; ty = d.wing.y; vw = 7.8; }
          else { const ax = sx - d.hz * d.aim, az = sz + d.hx * d.aim; ty = SC[5] + (d.ady || 0); vw = 7.5; if (d.at < 0.3) { const l = hypot(ax - d.x, az - d.z) || 1; d.cx = (ax - d.x) / l; d.cz = (az - d.z) / l; } tx = d.x + d.cx * 10; tz = d.z + d.cz * 10; }
          tm = 1.3;
          const rs = hypot(d.x - sx, d.z - sz), away = (d.x - sx) * d.hx + (d.z - sz) * d.hz > 0;
          if ((d.at > 1.5 && rs > d.rr + 4 && away) || d.at > 10) { d.att = 2; d.at = 0; } // (out past the circle, then round)
        } else {
          // circling the school (and after a charge, back to its place in the circle at 4 m/s)
          d.ang += DP.dir * 2.4 * dt / d.rr;
          const a2 = d.ang + DP.dir * 0.3;
          const rl = d.rr + (d.att === 2 ? 4 : 0); // (coming back from a charge: along an outer lane, 4 m out, then in)
          tx = sx + cos(a2) * rl; tz = sz + sin(a2) * rl; ty = SC[5] + d.sy * 1.5 + (d.att === 2 ? 1.5 : 0); vw = 2.4;
          if (d.att === 2) { vw = 4; d.at += dt; if (hypot(d.x - (sx + cos(d.ang) * rl), d.z - (sz + sin(d.ang) * rl)) < 3 || d.at > 15) d.att = 0; }
          if (d.calf && !DOL[d.mom].att) { const m = DOL[d.mom]; tx = m.x - m.hz * 0.9 * d.cs - m.hx * 0.6; tz = m.z + m.hx * 0.9 * d.cs - m.hz * 0.6; ty = m.y; vw = min(m.v, 3); } // (with its mother off on a charge, it keeps circling)
        }
      } else {
        // its place round the pod's centre (aiming a little ahead of it, so it never circles its own place)
        const su = d.su + dr, sw = d.sw + dw;
        if (d.calf) { const m = DOL[d.mom]; tx = m.x - m.hz * 0.9 * d.cs - m.hx * 0.6; tz = m.z + m.hx * 0.9 * d.cs - m.hz * 0.6; ty = m.y + 0.2; }
        else { tx = DP.x + DP.hx * su + pnx * sw; tz = DP.z + DP.hz * su + pnz * sw; ty = DP.y + d.sy; }
        const ahead = (tx - d.x) * DP.hx + (tz - d.z) * DP.hz;
        vw = DP.v * (1 + clamp(ahead * 0.12, -0.4, 0.6));
        if (d.calf) vw = min(vw, max(DP.v * 1.1, 1.6)); // (a calf never sprints to catch up)
        tx += DP.hx * 5; tz += DP.hz * 5;
      }
      // getting ready to leap: up to 4.8 m/s, a couple of metres under the surface
      if (d.prep) { vw = max(vw, 4.8); ty = max(ty, -2.2); fast = true; }
      // keeping 2.2 m from the others (1.4 in a charge; a calf close by its mother), pushed away more the closer they
      // are, smoothly, and a little up or down by how far apart they already are in depth
      for (const e of DOL) {
        if (e === d || e.J) continue; const ex = d.x - e.x, ez = d.z - e.z, el = hypot(ex, ez);
        const sp = d.calf && e === DOL[d.mom] ? 0.8 : d.att === 1 || e.att === 1 ? 1.4 : 2.2;
        if (el < sp && el > 1e-3) { const f = (1 - el / sp) ** 2 * 8; tx += ex / el * f; tz += ez / el * f; ty += clamp(d.y - e.y, -1, 1) * f * 0.3; }
      }
      // (the target followed smoothly, about a second behind: a quarter of a second in a charge)
      if (d.ttx === undefined) { d.ttx = tx; d.tty = ty; d.ttz = tz; }
      const kt = 1 - exp(-dt / (fast ? 0.25 : 0.9));
      d.ttx += (tx - d.ttx) * kt; d.tty += (ty - d.tty) * kt; d.ttz += (tz - d.ttz) * kt;
      // steering: a turn in proportion to how far off it is, the rate of turn itself changing gently (so the body
      // bends smoothly), and with the target behind it, round the way it is already turning
      const cur = atan2(d.hz, d.hx); let err = wrapA(atan2(d.ttz - d.z, d.ttx - d.x) - cur);
      if (abs(err) > 2.4 && abs(d.turn) > 0.02) err = Math.sign(d.turn) * abs(err);
      const tw = clamp(err * 1.2, -tm, tm), tacc = fast ? 3 : 1.2;
      d.turn += clamp(tw - d.turn, -tacc * dt, tacc * dt);
      const na = cur + d.turn * dt; d.hx = cos(na); d.hz = sin(na);
      d.v += (clamp(vw, 0.4, 8) - d.v) * (1 - exp(-dt * (fast ? 1.6 : 0.8)));
      d.x += d.hx * d.v * dt; d.z += d.hz * d.v * dt;
      // up and down: on a breath, along its arc (BRE); otherwise easing to its depth, never steeper than 10 degrees
      // up or down, the climb rate itself changing gently
      if (d.bs >= 0) {
        const b0 = breathY(d); d.bs += d.v * dt; const b = breathY(d);
        d.vy = (b - b0) / max(dt, 1e-4); d.y = b; // (its climb from the arc itself, so its pitch follows the arc exactly)
        if (d.bs >= d.bU + BRP + d.bD) d.bs = -1;
      } else {
        if (DP.st === 1 && t >= d.br && !d.prep && !d.att) breathStart(d, t);
        const vyw = clamp((d.tty - d.y) * 0.4, -0.176 * d.v, 0.176 * d.v);
        d.vy += clamp(vyw - d.vy, -0.25 * dt, 0.25 * dt);
        d.y = min(d.y + d.vy * dt, -0.15);
      }
      // the body's bends from its smoothed turning and climbing, never changing faster than 1.5 a second
      const pit = Math.atan2(d.vy, d.v), dpit = (pit - (d.pit ?? pit)) / max(dt, 1e-4); d.pit = pit;
      const kvw = clamp(dpit * d.L / max(d.v, 0.5) * 0.5, -0.3, 0.3), khw = clamp(d.turn * d.L / max(d.v, 0.3), -1.2, 1.2);
      d.kvs = d.kvs ?? 0; d.khs = d.khs ?? 0;
      d.kvs += clamp((kvw - d.kvs) * (1 - exp(-dt * 3)), -1.5 * dt, 1.5 * dt);
      d.khs += clamp((khw - d.khs) * (1 - exp(-dt * 3)), -1.5 * dt, 1.5 * dt);
      kv = d.kvs; kh = d.khs;
      d.ph += DLP.beat(d.v, d.calf ? max(d.L, 1.5) : d.L) * dt; amp = DLP.amp(d.v, d.L); // (a calf's beat no faster than a small adult's)
      x = d.x; y = d.y; z = d.z; const cp = cos(pit); fx = d.hx * cp; fy = sin(pit); fz = d.hz * cp;
    }
    d.kvo = kv; d.kho = kh; // (for the tests)
    if (d.att === 1 && d.lead) { DAT[0] = x; DAT[1] = y; DAT[2] = z; DAT[3] = 1; }
    if (!inView(x, y, z, d.L, 120)) continue;
    DLP.pack(DLI, nD++, [x, y, z], [fx, fy, fz], roll, d.ph, amp, kv, kh, d.L, d.seed);
  }
  // (and two that still come within 1.2 m of each other, crossing, are eased apart, aside and in depth: they never
  // pass through each other; not in a leap, nor a calf by its mother)
  for (let i = 0; i < NDL; i++) for (let j = i + 1; j < NDL; j++) {
    const a = DOL[i], b = DOL[j]; if (a.J || b.J || DOL[a.mom] === b || DOL[b.mom] === a) continue;
    const ex = b.x - a.x, ez = b.z - a.z, ey = b.y - a.y, el = hypot(ex, ez, ey * 2);
    if (el >= 1.2 || el < 1e-4) continue;
    const k = (1.2 - el) * 0.5 * min(1, dt * 8) / el;
    a.x -= ex * k; a.z -= ez * k; b.x += ex * k; b.z += ez * k;
    if (a.bs < 0 && b.bs < 0) { const sy = (ey >= 0 ? 1 : -1) * (1.2 - el) * 0.25 * min(1, dt * 8); a.y = min(a.y - sy, -0.15); b.y = min(b.y + sy, -0.15); }
  }
  // (the two dolphins nearest you breathing: their backs and fins breaking the surface leave a little wake, trails 2
  // and 3; each keeps its trail until it has faded, 2.5 s after the dolphin is under again)
  for (let j = 0; j < 2; j++) { const w = DWK[j]; if (w.d && (t > w.until || w.d.J)) w.d = null; }
  const out = (d) => clamp((d.y + 0.19 * d.L) / (0.12 * d.L), 0, 1);
  for (const d of DOL) {
    if (d.J || d.bs < 0 || out(d) <= 0 || DWK.some((w) => w.d === d)) continue;
    const free = DWK.find((w) => !w.d) || (DWK[0].d.bs < 0 ? DWK[0] : DWK[1].d.bs < 0 ? DWK[1] : null);
    if (!free || hypot(d.x - F[CX], d.z - F[CZ]) > 80) continue;
    free.d = d; WK[2 + DWK.indexOf(free)].n = 0;
  }
  for (let j = 0; j < 2; j++) {
    const w = DWK[j], d = w.d; if (!d) continue;
    const s = out(d); if (s > 0) w.until = t + 2.5;
    wakeRec(2 + j, d.x + d.hx * 0.05 * d.L, d.z + d.hz * 0.05 * d.L, s);
  }
  // (for the sound: the nearest dolphin, how far and to which side)
  for (const d of DOL) { const dx = d.x - F[CX], dz = d.z - F[CZ], dd = hypot(dx, d.y - F[CY], dz); if (dd < F[DLD]) { F[DLD] = dd; F[DLPN] = (dx * F[RX] + dz * F[RZ]) / max(dd, 1); } }
  F[DLS] = DP.st;
}
// developer mode: B a pass right by you; N a sardine school ahead with no marlin, and the pod coming for it at once;
// O a lone dolphin of its own, leaping each kind in turn (SOLO, below)
function callDolphins() { if (NDL) dlpPass(true); }
function callDolphinHunt() { if (!NDL) return; newSchool(true); SC[8] = 0; SW[MARLIN_I * SWN] = 0; DP.school = SC[6]; dlpHuntStart(true); } // (no marlin with this one)
// O: one dolphin of its own (not of the pod), round a 22 m circle about where you are, 2.5 m down at 3 m/s, leaping
// every few seconds, each leap the next kind in turn (leap, porpoising, spin leap, tail-over-head), each first building
// up speed; O again: gone. (It leaps only where the water ahead is clear: best in the open ocean)
const SOLO = { on: false, d: null, cx: 0, cz: 0, dir: 1, type: 0, p: [0, 0, 0], man: false, line: false, hold: false }; // (hold: swimming on the spot, Space in the studio) // (man: leaps only when told; line: straight on, not round: both the studio's)
function dolphinLeap(cx = F[CX], cz = F[CZ]) {
  if (!NDL) return;
  if (SOLO.on && cx === F[CX]) { SOLO.on = false; return; }
  const h = hypot(F[FX], F[FZ]) || 1, fx = F[FX] / h, fz = F[FZ] / h, R = 22;
  SOLO.cx = cx; SOLO.cz = cz; SOLO.dir = 1; SOLO.type = 0; SOLO.on = true; SOLO.man = false; SOLO.line = false; SOLO.hold = false;
  // (it starts on the circle straight ahead of you, swimming across your view)
  SOLO.d = { L: 2, seed: rnd(), calf: false, x: cx + fx * R, y: -2.5, z: cz + fz * R, hx: -fz, hz: fx, v: 3, vy: 0, turn: 0, pit: 0, kvs: 0, khs: 0,
    ph: 0, J: null, jt: 0, jNext: F[TIME] + 2, prep: 0, prepT: 0, bs: -1, att: 0, sa: false };
}
function soloStep(t, dt) {
  const d = SOLO.d;
  let x, y, z, fx, fy, fz, roll = 0, amp, kv = 0, kh = 0;
  if (d.prep && t >= d.prep) { d.prep = 0; if (dlpJump(d, SOLO.type)) { if (!SOLO.man) SOLO.type = (SOLO.type + 1) % 4; } else d.jNext = t + 2; }
  if (d.J) {
    d.jt += dt; const p0 = d.J.pose(d.jt);
    // (held: the leap goes on, up, round and down, but no further forward; let go, on from where it is: hofs, the
    // distance it has been held back)
    if (d.jpx == null) { d.jpx = p0.x; d.hofs = 0; }
    if (SOLO.hold) d.hofs += p0.x - d.jpx; d.jpx = p0.x;
    const p = d.hofs ? { ...p0, x: p0.x - d.hofs } : p0, I = DLP.place(p, [d.jx, d.jy, d.jz], [d.jhx, d.jhz]);
    dlpSurf(d, p0, I); SPL.body(d, I.pos, I.fwd, I.roll, d.L, t, dt);
    d.ph += p.rate * dt; amp = p.amp; kv = p.kv;
    [x, y, z] = I.pos; [fx, fy, fz] = I.fwd; roll = I.roll;
    if (d.jt >= d.J.dur) { d.jpx = null; d.x = x; d.y = y; d.z = z; d.hx = d.jhx; d.hz = d.jhz; d.vy = 0; d.pit = 0; d.turn = 0; d.kvs = p.kv; d.khs = 0; d.J = null; d.jNext = SOLO.man ? 1e9 : t + rr(2.5, 4); }
  } else {
    // round the circle (aiming a little ahead on it), faster while getting ready to leap
    if (!d.prep && t >= d.jNext) { d.prep = t + 2; d.prepT = SOLO.type; }
    // (the studio's: straight on along +x, out to sea; 150 m on, between leaps, back to where it began, which the
    // camera following it does not show)
    if (SOLO.line && !d.prep && !SPL.dn && d.x - SOLO.cx > 150) d.x -= 150;
    const a = atan2(d.z - SOLO.cz, d.x - SOLO.cx) + SOLO.dir * 0.35, tx = SOLO.line ? d.x + 30 : SOLO.cx + cos(a) * 22, tz = SOLO.line ? SOLO.cz : SOLO.cz + sin(a) * 22;
    const vw = d.prep ? 4.8 : 3, tm = 0.9;
    const cur = atan2(d.hz, d.hx), err = wrapA(atan2(tz - d.z, tx - d.x) - cur), tw = clamp(err * 1.2, -tm, tm);
    d.turn += clamp(tw - d.turn, -1.2 * dt, 1.2 * dt);
    const na = cur + d.turn * dt; d.hx = cos(na); d.hz = sin(na);
    d.v += (vw - d.v) * (1 - exp(-dt * 1.6));
    // (held: it swims on the spot, its tail and body as at its pace, going nowhere; so the camera following it stays)
    if (!SOLO.hold) { d.x += d.hx * d.v * dt; d.z += d.hz * d.v * dt; }
    const vyw = clamp((-2.5 - d.y) * 0.4, -0.176 * d.v, 0.176 * d.v);
    d.vy += clamp(vyw - d.vy, -0.25 * dt, 0.25 * dt); d.y = min(d.y + d.vy * dt, -0.15);
    const pit = Math.atan2(d.vy, d.v), dpit = (pit - d.pit) / max(dt, 1e-4); d.pit = pit;
    d.kvs += clamp((clamp(dpit * d.L / max(d.v, 0.5) * 0.5, -0.3, 0.3) - d.kvs) * (1 - exp(-dt * 3)), -1.5 * dt, 1.5 * dt);
    d.khs += clamp((clamp(d.turn * d.L / max(d.v, 0.3), -1.2, 1.2) - d.khs) * (1 - exp(-dt * 3)), -1.5 * dt, 1.5 * dt);
    kv = d.kvs; kh = d.khs; d.ph += DLP.beat(d.v, d.L) * dt; amp = DLP.amp(d.v, d.L);
    x = d.x; y = d.y; z = d.z; const cp = cos(pit); fx = d.hx * cp; fy = sin(pit); fz = d.hz * cp;
  }
  SOLO.p[0] = x; SOLO.p[1] = y; SOLO.p[2] = z;
  if (inView(x, y, z, d.L, 150)) DLP.pack(DLI, nD++, [x, y, z], [fx, fy, fz], roll, d.ph, amp, kv, kh, d.L, d.seed);
}
const dlpState = () => !NDL ? 'none (High detail only)' : DP.st ? `${['', 'on patrol round the atoll', 'coming for the sardines', `hunting the sardines (${DP.atk} of ${DP.atkN} charges)`, 'leaving the sardines'][DP.st]}, ${hypot(DP.x - F[CX], DP.z - F[CZ]).toFixed(0)} m away` : `none about (the next pass in ${max(0, DP.next - F[TIME]).toFixed(0)} s)`;
const STU = [ // name, kind, length, beats per body length swum, speed
  ['humpback', 0, 13, 0.7, 2.4], ['blue marlin', 1, 3.4, 0.9, 3.5], ['blacktip reef shark', 2, 3.8, 0.7, 0.7], ['dragonfish', 3, 0.55, 0.45, 0.25],
  ['grey reef shark', 4, 5.5, 0.7, 1.4], null, ['manta ray', 6, 6, 1.2, 1.2], ['sardine', 7, 0.29, 1, 0.5], ['giant moray', 8, 2.2, 1, 0.3]]; // (5: the dolphin, its own; 6: the manta, its span; 7: the sardine; 8: the moray, in its den)
const STM = [WHALE, MARLIN, SHARK, DRAGON, SHARK, null, MANTA, SARD, null];
const STMI = new Float32Array(8), ibStuM = self.STUDIO ? buf(STMI, BU.VERTEX) : null;
let stu = false, stK = 2, stYaw = 2.3, stPit = -0.12, stD = 4, stX = 0, stY = 0, stZ = 0, stSwim = true, stPh = 0, stDrag = false, stOff = 0;
// (stPX, stPY, stPZ: where the camera looks, moved off the creature by the fish editor's pan, to look at a detail close up)
let stPX = 0, stPY = 0, stPZ = 0;
// U: the surface swim (the blacktip only): round a 20 m circle at its own pace, on a stretch of each lap rising till
// its fin cuts the surface, cruising so with its wake behind it, and sinking back to 3 m, as the 3rd blacktip does
// round the lagoon. The camera turns round the shark as it goes. (stA: metres round the circle; stS*: where it is,
// stT*: its heading, pitched)
// 6: the dolphin (High detail only): O's lone dolphin, but swimming straight on from the studio's spot near the surface,
// leaping each kind in turn, with the camera following it (stDol)
// a reef species in the studio (stReef: its number, -1 none): one fish held at the studio's spot (REEF.inspect), the
// camera round it as round the others; the creature editor and viewer pick it
let stReef = -1, stAnim = 'cruise'; // (stAnim: how it swims, the studio's viewer: cruise, burst, turn, graze)
const stRI = { species: 0, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, L: 0.2, anim: 'cruise', speed: 1 };
const reefL = (k) => { const b = REEF_SPECIES[k].beh; return (b.size[0] + b.size[1]) / 2; };
const stS = () => (stReef >= 0 ? [REEF_SPECIES[stReef].name, 99, reefL(stReef), 0.8, 0.35] : STU[stK]);
const studioReef = (k) => { if (stDol) { stDol = false; SOLO.on = false; } stSurf = stTop = stWh = false; stReef = k; const L = reefL(k); stD = L * 2.4 + 0.25; F[DEVT] = 1; };
// (1.7) U with the humpback: its breathing swim, to watch the breaths close up (stWh): straight on at its pace, just under
// the surface (its blowholes 2.6 m down), a breath every 45 m (19 s) by itself, or (N) only when told, Z a breath now;
// the camera following it. stWs: metres swum, stWpk: where its next breath peaks (1e9: none due)
let stWh = false, stWs = 0, stWpk = 1e9, stWman = false;
let stDol = false, stSurf = false, stTop = false, stA = 0, stSX = 0, stSY = 0, stSZ = 0, stTx = 1, stTy = 0, stTz = 0;
const STR = 20;
const studioPick = (k) => {
  stReef = -1;
  if (k === 5) { if (!NDL) return; stSurf = stTop = false; stDol = true; dolphinLeap(stX, stZ); SOLO.man = true; SOLO.line = true; Object.assign(SOLO.d, { x: stX - 20, z: stZ, hx: 1, hz: 0, jNext: 1e9 }); stD = 12; stPit = 0.12; wkReset(); F[DEVT] = 1; return; }
  if (stDol) { stDol = false; SOLO.on = false; }
  if (k !== 2) stSurf = stTop = false; if (k !== 0) stWh = false; stK = k; const L = STU[k][2]; stD = L * 1.5 + 0.8; F[DEVT] = 1;
};
function studioOn(on) {
  ADJ = 0; // (+ and - are the light's in the studio: its K and R are its own)
  stu = on; stSurf = stTop = stWh = false; if (stDol) { stDol = false; SOLO.on = false; } wkReset();
  if (on) {
    stX = 700; stY = -12; stZ = 0; stOff = stPX = stPY = stPZ = 0;
    studioPick(stK);
    if (!dev) devT();
    if (document.pointerLockElement) document.exitPointerLock();
    ui(false);
  } else { stDrag = false; lookAt(F[CX], F[CY], F[CZ], stX, stY, stZ); }
  F[DEVT] = 1;
}
// each frame, after the swim: the camera on its sphere round the creature, the creature's own swim in place
function studio(dt) {
  const s = stS(), L = s[2];
  stYaw += ((kr || wr) - (kl || wl)) * dt * 1.2; stPit += (kf - kb) * dt * 0.8; stPit = stPit < -1.45 ? -1.45 : stPit > 1.45 ? 1.45 : stPit;
  stY += (ku - kd) * dt * (ks ? 12 : stY > -3 ? 0.5 : 3); // (slowly near the surface, for the waterline)
  floorBelow(stX, stY, stZ); const lo = F[FLR] + L * 0.35 + 0.4, hi = L * 0.2; stY = stY < lo ? lo : stY > hi ? hi : stY; // (E takes it up through the surface and out of the water, to look at the waterline)
  const ds = F[DT]; // (the creature's own motion on the game's clock: slowed by Y)
  if (stSwim) stPh = (stPh + s[4] * ds / (L * s[3]) * TAU) % (TAU * 64);
  const lim = max(8, L * 3); stOff += (kw - kbk) * ds * s[4] * (ks ? 3 : 1); stOff = stOff < -lim ? -lim : stOff > lim ? lim : stOff;
  if (stK === 8 && stReef < 0) stOff = stOff < -L * 1.07 ? -L * 1.07 : stOff > 0 ? 0 : stOff; // (the moray: from all out (0) to all in its den)
  let tx = stX, ty = stY, tz = stZ;
  if (stSurf) {
    const lap = TAU * STR, W = lap / 3 + RMP, yS = SURFY(L), dy = yS + 3;
    if (stSwim) stA = (stA + s[4] * ds) % lap;
    const a = stA / STR, w = stTop ? 1 : surfW(stA, W), pit = stTop ? 0 : Math.atan(dy * (surfW(stA + 0.5, W) - surfW(stA - 0.5, W))), cq = cos(pit);
    stSX = stX + STR * cos(a); stSY = -3 + dy * w; stSZ = stZ + STR * sin(a);
    stTx = -sin(a) * cq; stTy = sin(pit); stTz = cos(a) * cq;
    sharkWake(stSX, stSY, stSZ, stTx, stTz, L, stPh, -L / STR);
    tx = stSX; ty = stSY; tz = stSZ;
  } else if (stWh) {
    // (the breathing swim: its depth as a pass's breathing has it (BRW), each breath an arc up till its blowholes are
    // out; its pitch from the slope of that)
    if (stSwim) stWs += s[4] * ds;
    if (stWs > stWpk + BRW.w) stWpk = stWman ? 1e9 : stWpk + 45;
    const yAt = (q) => { const dd = abs(q - stWpk); return 0.12 - 0.071 * L - BRW.dip + BRW.dip * (dd < BRW.w ? (1 + cos(PI * dd / BRW.w)) / 2 : 0); };
    const wy = yAt(stWs), pit = Math.atan((yAt(stWs + 1) - yAt(stWs - 1)) / 2), cq = cos(pit);
    stSX = stX - 60 + stWs; stSY = wy; stSZ = stZ; stTx = cq; stTy = sin(pit); stTz = 0;
    whaleBreath(0, stSX, stSY, stSZ, stTx, stTy, stTz, L, 1, true, stPh, 1);
    tx = stSX; ty = stSY; tz = stSZ;
  } else if (stDol) { tx = SOLO.p[0]; ty = SOLO.p[1]; tz = SOLO.p[2]; } // (following the dolphin)
  else if (stK === 2 || stK === 4) sharkWake(stX + stOff, stY, stZ, 1, 0, L, stPh, 0); // (a shark brought up to the surface leaves a wake as W / S swim it)
  // (a reef fish: held at the spot, head along +x, swimming in place or still)
  if (stReef >= 0) { Object.assign(stRI, { species: stReef, x: stX + stOff, y: stY, z: stZ, L, anim: stSwim ? stAnim : 'hover' }); REEF.inspect = [stRI]; tx = stX + stOff; }
  else if (REEF.inspect && REEF.inspect[0] === stRI) REEF.inspect = null;
  tx += stPX; ty += stPY; tz += stPZ;
  const cp = cos(stPit);
  lookAt(tx + cos(stYaw) * cp * stD, ty + sin(stPit) * stD, tz + sin(stYaw) * cp * stD, tx, ty, tz);
  F[VX] = F[VY] = F[VZ] = 0; swx = swy = swz = 0;
}
// the creature in the first swimmer's place (head along +x), every other swimmer put away
function studioUB() {
  for (let i = 0; i < BIGS.length; i++) UB[68 + i * 12 + 3] = 0;
  const s = stS();
  UB[68] = stX + stOff; UB[69] = stY; UB[70] = stZ; UB[71] = s[2]; UB[72] = 1; UB[73] = 0; UB[74] = 0; UB[75] = 0;
  if (stSurf) { UB[68] = stSX; UB[69] = stSY; UB[70] = stSZ; UB[72] = stTx; UB[73] = stTy; UB[74] = stTz; UB[75] = -s[2] / STR; } // (the circle's bend)
  if (stWh) { UB[68] = stSX; UB[69] = stSY; UB[70] = stSZ; UB[72] = stTx; UB[73] = stTy; UB[74] = stTz; UB[75] = 0; } // (the humpback's breathing swim)
  UB[76] = s[1]; UB[77] = phPack(stPh, 1); UB[78] = 0.37; UB[79] = s[1] === 4 ? 1.2 : 1;
  if (stDol || stReef >= 0 || stK === 7 || stK === 8) UB[71] = 0; // (the dolphin alone; a reef fish alone; the sardine and the moray, drawn on their own)
}
canvas.addEventListener('mousedown', (e) => { if (stu && e.button === 0) stDrag = true; });
addEventListener('mouseup', (e) => { if (e.button === 0) stDrag = false; });
addEventListener('mousemove', (e) => { if (stu && stDrag) { stYaw += e.movementX * 0.008; stPit += e.movementY * 0.006; } });
// (the wheel: in to an eighth of the creature's length from its centre, close enough to look at an eye or a scale;
// seen nose or tail on, that far in the camera is inside it)
canvas.addEventListener('wheel', (e) => { if (!stu) return; e.preventDefault(); const L = stS()[2]; stD *= exp(e.deltaY * 0.001); const n = L * 0.12; stD = stD < n ? n : stD > L * 10 ? L * 10 : stD; }, { passive: false });

// ---------------------------------------------------------------- developer mode (Ctrl+D)
let dev = false, TSC = 1;
// (1.6) the view, as a line to paste (where you are, and a point 5 m ahead), and copying it (Ctrl+C in developer mode)
// (1.6) a short message at the top of the screen, gone after 2 s
let flashEl = null, flashT = 0;
const flashMsg = (t) => {
  if (!flashEl) { flashEl = document.createElement('div'); flashEl.style.cssText = 'position:fixed;top:14px;left:50%;transform:translateX(-50%);padding:6px 14px;border-radius:6px;background:rgba(0,20,30,.7);color:#dff;font:13px system-ui,sans-serif;pointer-events:none;z-index:50;transition:opacity .4s'; document.body.append(flashEl); }
  flashEl.textContent = t; flashEl.style.opacity = '1'; clearTimeout(flashT); flashT = setTimeout(() => { flashEl.style.opacity = '0'; }, 2000);
};
const viewLine = () => `[${[F[CX], F[CY], F[CZ], F[CX] + sin(F[YAW]) * cos(F[PIT]) * 5, F[CY] + sin(F[PIT]) * 5, F[CZ] - cos(F[YAW]) * cos(F[PIT]) * 5].map((v) => v.toFixed(2)).join(', ')}]`;
let copied = -1;
const copyView = () => {
  const t = viewLine(), done = () => { copied = F[TIME] + 2; F[DEVT] = 1; };
  const old = () => { const a = document.createElement('textarea'); a.value = t; a.style.position = 'fixed'; a.style.opacity = '0'; document.body.append(a); a.select(); try { document.execCommand('copy'); done(); } catch {} a.remove(); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, old); else old();
};
const devPanel = () => {
  if (stu) {
    const s = stS(); floorBelow(stX, stY, stZ);
    const sf = stSurf ? `surface swim${stTop ? ', all the way round at the surface' : ''}: ${(-stSY).toFixed(2)} m down, fin ${(finOut(stSY, s[2]) * 100).toFixed(0)}% out, ${(stA % (TAU * STR)).toFixed(0)} of ${(TAU * STR).toFixed(0)} m round` : '';
    const spd = TSC === 1 ? '' : `  ·  SLOW MOTION 1/${1 / TSC}`, JN = ['leap', 'porpoising', 'spin leap', 'tail-over-head'];
    if (stDol) dv.textContent = `STUDIO  ·  spinner dolphin, 2 m long  ·  ${SOLO.d && SOLO.d.J ? `leaping: ${JN[SOLO.type]}` : SOLO.d && SOLO.d.prep ? `speeding up for: ${JN[SOLO.type]}` : (SOLO.hold ? 'held, swimming on the spot' : 'swimming on') + (SOLO.man ? ', waiting for you' : `, next: ${JN[SOLO.type]}`)}  ·  ${(-SOLO.p[1]).toFixed(2)} m down${spd}\n`
      + `light x${F[LITE].toFixed(2)}  ·  camera ${stD.toFixed(1)} m away\n\n`
      + `drag  turn round it     wheel  closer / farther     arrows  turn round it too\n`
      + `Z  leap     X  porpoising     C  spin leap     V  tail-over-head     N  ${SOLO.man ? 'leap each kind in turn by itself' : 'leap only when told'}     Space  ${SOLO.hold ? 'swim on again' : 'stop here (swimming on the spot)'}\n`
      + `Y  slow motion: 1/2, 1/4, 1/8, normal     J / K / L  splash sounds: dive in / big landing / breaking out (Shift: heard under the water)     G  glow: ${stBio ? 'on' : 'off'}\n`
      + `1  humpback     2  marlin     3  blacktip     4  dragonfish     5  grey reef shark     6  dolphin\n`
      + `+ / -  light     0  light back to normal     T  torch     I  leave the studio     Ctrl+D  hide this`;
    if (stDol) return;
    dv.textContent = `STUDIO  ·  ${s[0]}, ${s[2]} m long  ·  ${stSurf ? sf : stWh ? `breathing swim: blowholes ${BHY[0] > -90 ? (BHY[0] >= 0 ? `${BHY[0].toFixed(2)} m out` : `${(-BHY[0]).toFixed(2)} m down`) : ''}, flukes ${TLY[0] > -90 ? (TLY[0] >= 0 ? `${TLY[0].toFixed(2)} m out` : `${(-TLY[0]).toFixed(2)} m down`) : ''}` : `${stY > 0 ? `${stY.toFixed(2)} m above the surface` : `${(-stY).toFixed(2)} m down`}, the bottom ${(stY - F[FLR]).toFixed(1)} m below it${stK === 2 || stK === 4 ? `, fin ${(finOut(stY, s[2]) * 100).toFixed(0)}% out` : ''}`}  ·  ${stSwim ? 'swimming' : 'still'}${spd}\n`
      + `light x${F[LITE].toFixed(2)}  ·  camera ${stD.toFixed(1)} m away\n\n`
      + `drag  turn round it     wheel  closer / farther     arrows  turn round it too\n`
      + `Q / E  deeper / shallower, up through the surface (Shift: faster)     W / S  swim it forward / back (Shift: faster)     R  back to the middle\n`
      + `J / K / L  splash sounds: dive in / big landing / breaking out (Shift: heard under the water)     Y  slow motion: 1/2, 1/4, 1/8, normal     G  glow: ${stBio ? 'on' : 'off'}\n`
      + `Space  ${stSwim ? 'hold it still' : 'let it swim'}     U  ${stK === 0 ? (stWh ? 'back to swimming in place' : 'breathing swim: just under the surface, breathing') : !stSurf ? 'surface swim (blacktip): round a circle with its fin out all the way' : stTop ? 'surface swim rising and diving, as in the lagoon' : 'back to swimming in place'}\n`
      + (stWh ? `Z  a breath now     N  ${stWman ? 'breathe by itself, every 19 s' : 'breathe only when told'}     (next breath: ${stWpk > 1e8 ? 'when told' : `in ${max(0, (stWpk - BRW.w - stWs) / s[4]).toFixed(0)} s`})\n` : '')
      + `1  humpback     2  marlin     3  blacktip     4  dragonfish     5  grey reef shark     6  dolphin${NDL ? ', leaping' : ' (High detail only)'}\n`
      + `+ / -  light     0  light back to normal     T  torch     I  leave the studio     Ctrl+D  hide this`;
    return;
  }
  const rock = floorBelow(F[CX], F[CY], F[CZ]), fl = -F[FLR], dp = -F[CY], deepHere = sandH(F[CX], F[CZ]) <= -100;
  let s = `DEVELOPER MODE  ·  Ctrl+D to close\n\n`
    + `depth        ${dp.toFixed(1)} m\n`
    + `cinema       ${CINE ? 'on' : 'off'}  (Ctrl+G)\n`
    + `view         ${viewLine()}  (where you are, and a point 5 m ahead: Ctrl+C copies it${copied > F[TIME] ? '  ·  copied' : ''})\n`
    + `floor here   ${fl.toFixed(1)} m (${rock ? 'the reef' : 'sand'}), ${(fl - dp).toFixed(1)} m below you\n`
    + `from centre  ${hypot(F[CX], F[CZ]).toFixed(0)} m  ·  ${deepHere ? 'deep water: whales and marlin pass here' : 'too shallow for whales and marlin (they need 100 m)'}\n`
    + `light        x${F[LITE].toFixed(2)} (under water x${(UWL * F[LITE]).toFixed(2)} of the light above)\n`
    + `on the reef  ${NMANTA} manta${NMANTA > 1 ? 's' : ''}, ${nShark} blacktip${nShark > 1 ? 's' : ''}${nShark < NSHARK ? ` (of ${NSHARK}: no room found for more)` : ''}${BT[2] && BT[2].sw ? `, the 3rd surfacing round the lagoon (fin ${(finOut(BT[2].yNow ?? BT[2].y, BT[2].L) * 100).toFixed(0)}% out)` : ''}\n`
    + `called deep  ${DV[3] ? `lanternfish ${hypot(DV[0] - F[CX], DV[1] - F[CY], DV[2] - F[CZ]).toFixed(0)} m away, ${(-DV[1]).toFixed(0)} m down` : 'no lanternfish'}  ·  ${DV[7] ? `dragonfish ${hypot(DV[4] - F[CX], DV[5] - F[CY], DV[6] - F[CZ]).toFixed(0)} m away, ${(-DV[5]).toFixed(0)} m down` : 'no dragonfish'}\n`
    + `sardines     ${SC[0] ? `${hypot(schoolX() - F[CX], schoolZ() - F[CZ]).toFixed(0)} m away, ${(-SC[5]).toFixed(0)} m down, ${SC[8] ? 'a marlin hunting round them' : 'no marlin'}` : 'none'}\n`
    + `dolphins     pod of ${NDL} (${NCALF} calf${NCALF > 1 ? 'ves' : ''}): ${dlpState()}\n\n`;
  const names = ['humpback', 'her calf', 'marlin', 'grey reef'], nearReef = hypot(F[CX], F[CZ]) < 330;
  for (let i = 0; i < BIGS.length; i++) {
    const o = 68 + i * 12, b = BIGS[i], L = b[11] < 0 ? i : b[11], st = SW[L * SWN];
    s += `${(names[i] || 'swimmer ' + i).padEnd(13)}`;
    if (UB[o] > 1e5) {
      const wait = SW[L * SWN + 7] - F[TIME];
      s += (b[1] === 4 ? nearReef : deepHere) && b[11] < 0 && !st && wait > 0 ? `not out (next pass in ${wait.toFixed(0)} s at the soonest)\n` : 'not out\n';
      continue;
    }
    const dx = UB[o] - F[CX], dy = UB[o + 1] - F[CY], dz = UB[o + 2] - F[CZ], past = st !== 3 && F[TIME] - SW[L * SWN + 1] > 2 * SW[L * SWN + 9] / BIGS[L][3];
    s += `${sqrt(dx * dx + dy * dy + dz * dz).toFixed(0).padStart(4)} m away, ${(-UB[o + 1]).toFixed(1)} m down, ${UB[o + 3].toFixed(1)} m long, floor ${(-sandH(UB[o], UB[o + 2])).toFixed(0)} m  ·  ${st === 3 ? 'hunting round the sardines' : st === 2 ? 'called up' : 'its own pass'}${past ? ', diving away' : ''}\n`;
  }
  dv.textContent = s + `\nZ  call the whales     X  call the marlin     G  call the grey reef shark     V  call the sardines     L  lanternfish     A  dragonfish     J  jellies (one, a few, a swarm)\nF  ${['a blacktip circling you at the surface, fin out', 'the blacktip rising and diving instead', 'the surface blacktip away'][SFC.on]}\nB  dolphins passing by     N  dolphins hunting sardines     O  a lone dolphin circling you, leaping each kind in turn (O again: gone)     C  send them all away     Y  slow motion (${TSC === 1 ? 'off' : `1/${1 / TSC}`})\nT  torch     1-6  viewpoints     7  the pinnacle, out at sea     8  time: ${['day', 'full moon', 'starry night'][['day', 'full', 'stars'].indexOf(TOD)]} (8: ${['full moon', 'starry night', 'day'][['day', 'full', 'stars'].indexOf(TOD)]})     I  studio\n${tuneText()}`;
};
const devT = () => { dev = !dev; dv.style.display = dev ? 'block' : 'none'; F[DEVT] = 1; $('tm').hidden = !dev; }; // (1.7: the menu's Time row, developer mode only)

function frame(now) {
  requestAnimationFrame(frame);
  const dtr = now - F[LAST]; F[LAST] = now;
  let dt = dtr / 1000; if (dt > 0.1) dt = 0.1;
  // Dynamic resolution for 60 fps: every second (0.4 s behind the menu) scale the load by k
  if (dtr < 1e3 && (dynT += dtr) > 0 && (dynN++, dynT > (menu ? 400 : 1000))) {
    const a = dynT / dynN, g = dynGN ? dynG / dynGN : 0; let k = 1;
    // with GPU timing: keep it between 9.8 and 13.6 ms
    if (g) { if (g > 13.6 || g < 9.8) k = 11.7 / g; }
    // without: slow for two periods in a row means fewer pixels, and twice as long before trying to go back up
    else if (a > 17.6) { dynOk = 0; if (++dynBad > 1) { k = 15 / a; dynBad = 0; dynWait = min(dynWait * 2, 20); } }
    // at the display's rate there is no telling if there is room, so try a little more now and then
    else { dynBad = 0; if (a < 12.5) k = 15 / a; else if (++dynOk > dynWait) { k = 1.17; dynOk = 0; } }
    k = k < 0.5 ? 0.5 : k > 1.7 ? 1.7 : k; const top = min(PIXMAX, DW * DH), mid = max(top / PIXMID, PIXMIN), was = pix + det;
    // too slow: pixels down to `mid` first, then draw distance, then the remaining pixels; faster goes back the same way
    if (k < 1 ? pix > mid || det <= DETMIN : pix < mid || det >= 1) {
      const end = k < 1 ? (det > DETMIN ? mid : PIXMIN) : det < 1 ? mid : top;
      pix *= k; if (k < 1 ? pix < end : pix > end) pix = end;
    } else { det *= sqrt(k); det = det < DETMIN ? DETMIN : det > 1 ? 1 : det; }
    if (was !== pix + det) keep('abyssal', [QL, pix < top ? pix | 0 : '', det]); // nothing kept at full resolution
    dynN = dynT = dynG = dynGN = 0; resize();
  }
  F[TIME] += dt * TSC; F[DT] = dt * TSC; // (Y: everything but you and the camera at 1/2, 1/4 or 1/8 speed, to watch it closely)
  {
    // touch: holding the finger away from where it went down keeps turning, like a joystick
    if (tId >= 0) {
      const tr = 4 / (innerWidth < innerHeight ? innerWidth : innerHeight); let jx = (tx - tx0) * tr, jy = (ty - ty0) * tr;
      jx = jx > 1 ? 1 : jx < -1 ? -1 : jx; jy = jy > 1 ? 1 : jy < -1 ? -1 : jy;
      lkx += jx * 1.5 * dt; lky += jy * dt;
    }
    // mouse look through two cascaded low-pass stages: a quick one that takes out the jitter of the mouse's counts, then
    // a slower one (LOOK2) that lets each turn glide to a stop, slowing down at the end instead of halting dead (the
    // camera's 'slerp'). A finger on a phone keeps both quick: the view should stay under it.
    const cin = CINE && tId < 0, kq = 1 - exp(-dt * (cin ? 5 : 30)), kq2 = tId >= 0 ? kq : 1 - exp(-dt * (cin ? 1.6 : LOOK2) * 100 / TUNE[0]), ts = 0.0022 * TUNE[3] / 100 * (cin ? 0.45 : 1); lkx += mdx * ts; lky += mdy * ts; mdx = 0; mdy = 0;
    const ax = lkx * kq, ay = lky * kq; lkx -= ax; lky -= ay; l2x += ax; l2y += ay;
    const dyw = l2x * kq2, dpt = l2y * kq2; l2x -= dyw; l2y -= dpt;
    const yaw = F[YAW] + dyw; let pitch = F[PIT] - dpt;
    // at the top or bottom of the pitch, what is still to come that way is dropped: kept, it would have to be undone
    // before a turn back took effect
    if (pitch < -1.55 || pitch > 1.55) { pitch = pitch < 0 ? -1.55 : 1.55; if ((l2y < 0) === (pitch > 0)) l2y = 0; if ((lky < 0) === (pitch > 0)) lky = 0; }
    const fast = !snork && (ks || tN > 1), sp = fast ? 26 : 7 * TUNE[2] / 100, k = 1 - exp(-dt * 4.5), mf = tId >= 0 ? 0.7 : (kf || wf) - (kb || wb), mr = (kr || wr) - (kl || wl), mu = ku - kd, cp = cos(pitch), sy = sin(yaw), cw = cos(yaw);
    let vx, vy, vz;
    if (cin) {
      // cinema mode: the cruise's two easing stages, slower, to a slow steady speed (no Shift, no kicks)
      const k2 = 1 - exp(-dt * 0.8 * 100 / TUNE[1]), sc = (ks || tN > 1 ? 7 : 1.4) * TUNE[2] / 100; // (Shift: 7 m/s, to move between spots, eased the same)
      swx += ((sy * cp * mf + cw * mr) * sc - swx) * k2; swy += ((sin(pitch) * mf + mu) * sc - swy) * k2; swz += ((-cw * cp * mf + sy * mr) * sc - swz) * k2;
      vx = F[VX] + (swx - F[VX]) * k2; vy = F[VY] + (swy - F[VY]) * k2; vz = F[VZ] + (swz - F[VZ]) * k2;
    } else if (snork) {
      // scuba: the fins' push towards where you steer (pulsing with each kick), the water's drag against your speed
      let wx = sy * cp * mf + cw * mr, wy = sin(pitch) * mf + mu, wz = -cw * cp * mf + sy * mr; const wl = sqrt(wx * wx + wy * wy + wz * wz);
      if (wl > 1) { wx /= wl; wy /= wl; wz /= wl; }
      const fast = ks || tN > 1; if (wl > 0.01) kickPh = (kickPh + dt / (fast ? 0.75 : 1.1)) % 1;
      const A = wl > 0.01 ? (fast ? SCA2 : SCA) * (1 + 0.4 * sin(kickPh * TAU)) : 0, s = sqrt(F[VX] * F[VX] + F[VY] * F[VY] + F[VZ] * F[VZ]), dr = SCD0 + SCD1 * s;
      vx = F[VX] + (A * wx - F[VX] * dr) * dt; vy = F[VY] + (A * wy - F[VY] * dr) * dt; vz = F[VZ] + (A * wz - F[VZ] * dr) * dt;
      swx = vx; swy = vy; swz = vz; // (likewise when the fins come off)
    } else if (fast) {
      vx = F[VX] + ((sy * cp * mf + cw * mr) * sp - F[VX]) * k; vy = F[VY] + ((sin(pitch) * mf + mu) * sp - F[VY]) * k; vz = F[VZ] + ((-cw * cp * mf + sy * mr) * sp - F[VZ]) * k;
      swx = vx; swy = vy; swz = vz; // (so letting go of Shift carries on smoothly from here)
    } else {
      // the cruise (no Shift): the speed eases in and out through two stages, so a start or a stop has no jolt, the push
      // building up and dying away like a swimmer's, not switching on and off
      const k2 = 1 - exp(-dt * SWIM2 * 100 / TUNE[1]);
      swx += ((sy * cp * mf + cw * mr) * sp - swx) * k2; swy += ((sin(pitch) * mf + mu) * sp - swy) * k2; swz += ((-cw * cp * mf + sy * mr) * sp - swz) * k2;
      vx = F[VX] + (swx - F[VX]) * k2; vy = F[VY] + (swy - F[VY]) * k2; vz = F[VZ] + (swz - F[VZ]) * k2;
    }
    let x = F[CX] + vx * dt, z = F[CZ] + vz * dt, y = F[CY] + vy * dt;
    if (PIN.on) [x, y, z] = pinPush(x, y, z); // (not through the pinnacle)
    // no walls around the sea: the sand below; above, snorkelling, your head out of the water, swimming free, up to 30 m
    // into the air (switching to the snorkel up there: you come down, quickly)
    if (snork ? y > HEAD : y > SKY) { y = snork ? max(HEAD, F[CY] - 12 * dt) : SKY; }

    F[YAW] = yaw; F[PIT] = pitch; F[VX] = vx; F[VY] = vy; F[VZ] = vz; F[MX] = x - F[CX]; F[MY] = y - F[CY]; F[MZ] = z - F[CZ];
    collide();
  }
  if (stu) studio(dt);
  diverBubbles(F[DT]);
  const c0 = performance.now(); render(); CPU[0] += performance.now() - c0; CPU[1]++;
  if (dev && (F[DEVT] += dtr / 1000) > 0.25) { F[DEVT] = 0; devPanel(); }
  // (the snorkel's dive computer, 4 times a second: how deep you are, and the bottom below you)
  if (snork && (dcT += dtr / 1000) > 0.25) { dcT = 0; floorBelow(F[CX], F[CY], F[CZ]); dcEl.textContent = `DEPTH ${max(0, -F[CY]).toFixed(1)} m    BOTTOM ${max(0, -F[FLR]).toFixed(1)} m`; }
  if (hud) {
    hN++; if (dtr > hMax) hMax = dtr; if (dtr < hMin) hMin = dtr; if (dtr > hPer * 1.5) { hLate++; hTot++; }
    F[HUDT] += dtr / 1000;
    if (F[HUDT] > 0.5) {
      // second line: the GPU's time per part of the frame, and the frame's JavaScript, averaged over the half second
      const n = TPN[0], parts = n ? TPART.map((p, k) => `${p} ${(TP[k] / n).toFixed(2)}`).join('  ·  ') : 'GPU timing not available here';
      info.textContent = `${(hN / F[HUDT]).toFixed(0)} fps  ·  worst frame ${hMax.toFixed(1)} ms  ·  late frames ${hLate} (total ${hTot})  ·  GPU ${F[GPU].toFixed(2)} ms  ·  ${W}x${H} (${W * 100 / DW | 0}%)\n`
        + `GPU ms: ${parts}  ·  CPU ${(CPU[1] ? CPU[0] / CPU[1] : 0).toFixed(2)} ms  ·  detail ${ULT ? 'Ultra' : ['High', 'Medium', 'Low'][LV]}`
        + (SPLIT ? '\nscene ms: ' + (TSN2[0] ? SPART.map((p, k) => `${p} ${(TS2[k] / TSN2[0]).toFixed(2)}`).join('  ·  ') : 'GPU timing not available here') : '');
      F[HUDT] = 0; hPer = hMin; hN = 0; hMax = 0; hMin = 1e9; hLate = 0; TP.fill(0); TPN[0] = 0; CPU[0] = CPU[1] = 0; TS2.fill(0); TSN2[0] = 0;
    }
  }
}

// ---------------------------------------------------------------- input
const key = (e, v) => {
  switch (e.code) {
    case 'ArrowUp': kf = v; e.preventDefault(); break; case 'ArrowDown': kb = v; e.preventDefault(); break; case 'ArrowLeft': kl = v; e.preventDefault(); break; case 'ArrowRight': kr = v; e.preventDefault(); break;
    case 'KeyE': ku = v; break; case 'KeyQ': kd = v; break; case 'ShiftLeft': case 'ShiftRight': ks = v; break;
    // (1.7) W A S D swim too, as the arrows do (in the studio W and S swim the creature forward and back instead)
    case 'KeyW': kw = v; wf = v; break; case 'KeyS': kbk = v; wb = v; break; case 'KeyA': wl = v; break; case 'KeyD': wr = v; break;
    default: if (v && !e.repeat) {
      if (e.code === 'KeyH') { hud = !hud; hTot = 0; hPer = 1e9; info.textContent = ''; statsShow(); }
      else if (e.code === 'KeyM') mute();
      else if (e.code === 'KeyT') torchT();
      else if (e.code === 'Escape') ui(true);
      else if (stu && e.code >= 'Digit1' && e.code <= 'Digit6') studioPick(e.code.charCodeAt(5) - 49);
      // (the studio's dolphin: Z X C V a leap of that kind, after a short burst of speed, if it is not already at one; N
      // leaping each kind in turn by itself, or only when told)
      else if (stu && stDol && SOLO.on && ['KeyZ', 'KeyX', 'KeyC', 'KeyV'].includes(e.code)) {
        const d = SOLO.d; if (!d.J && !d.prep) { SOLO.type = ['KeyZ', 'KeyX', 'KeyC', 'KeyV'].indexOf(e.code); d.prep = F[TIME] + 1.2; d.prepT = SOLO.type; } F[DEVT] = 1; }
      else if (stu && stDol && SOLO.on && e.code === 'KeyN') { SOLO.man = !SOLO.man; SOLO.d.jNext = SOLO.man ? 1e9 : F[TIME] + 1; F[DEVT] = 1; }
      else if ((stu || dev) && e.code === 'KeyY') { TSC = TSC === 1 ? 0.5 : TSC === 0.5 ? 0.25 : TSC === 0.25 ? 0.125 : 1; F[DEVT] = 1; }
      else if (stu && stDol && SOLO.on && e.code === 'Space') { SOLO.hold = !SOLO.hold; F[DEVT] = 1; e.preventDefault(); }
      else if (stu && e.code === 'Space') { stSwim = !stSwim; e.preventDefault(); }
      else if (stu && e.code === 'KeyR') stOff = stPX = stPY = stPZ = 0;
      // (the splash sounds, to listen to: J a dive in, K a big landing on the flank, L breaking out of the water; as heard
      // above the water, with Shift from under it)
      else if (stu && (e.code === 'KeyJ' || e.code === 'KeyK' || e.code === 'KeyL')) { sound(); if (SPL.snd) SPL.snd(e.code !== 'KeyL', 1, e.code === 'KeyK' ? 0.9 : 0, ks); }
      else if (stu && e.code === 'KeyG') { stBio = !stBio; F[DEVT] = 1; } // (1.7: bioluminescence on / off, by day too)
      else if (stu && stWh && e.code === 'KeyZ') { if (abs(stWs - stWpk) >= BRW.w) stWpk = stWs + BRW.w + 1; F[DEVT] = 1; } // (1.7: the humpback, a breath now)
      else if (stu && stWh && e.code === 'KeyN') { stWman = !stWman; if (!stWman && stWpk > 1e8) stWpk = stWs + BRW.w + 1; F[DEVT] = 1; }
      else if (stu && e.code === 'KeyU' && stK === 0 && stReef < 0 && !stDol) { // (1.7: U with the humpback: its breathing swim, on and off)
        stWh = !stWh; stWs = 0; stWpk = stWman ? 1e9 : 20; BHY[0] = TLY[0] = -99; wkReset(); F[DEVT] = 1; }
      else if (stu && e.code === 'KeyU') { // (U: fin out all the way round, then rising and diving, then off)
        if (!stSurf) { studioPick(2); stSurf = stTop = true; } else if (stTop) stTop = false; else stSurf = false;
        stA = 0; wkReset(); F[DEVT] = 1; }
      else if (e.code >= 'Digit1' && e.code <= 'Digit6') lookAt(...POSES[e.code.charCodeAt(5) - 49]);
      // (developer mode, 8: the time of day, day, full moon, starry night and round again; the page loaded again with it,
      // kept)
      else if (dev && e.code === 'Digit8') { const n = { day: 'full', full: 'stars', stars: 'day' }[TOD]; location.replace(location.pathname + '?time=' + n); }
      // (7: out at sea, at the surface 450 m from the pinnacle on the way from the atoll, looking at it)
      else if (e.code === 'Digit7' && PIN.on) {
        const a = atan2(PIN.z, PIN.x); F[CX] = PIN.x - cos(a) * 450; F[CZ] = PIN.z - sin(a) * 450; F[CY] = 0.3;
        F[YAW] = atan2(cos(a), -sin(a)); F[PIT] = 0.12; F[VX] = F[VY] = F[VZ] = 0; swx = swy = swz = 0; F[MX] = F[MY] = F[MZ] = 0; }
      // developer mode only (+ and - by the character, wherever the keyboard puts them)
      else if (!dev) break;
      else if (e.code === 'KeyI') studioOn(!stu);
      else if (e.code === 'Digit9') sprintNear(); // (the nearest blacktip sprints now: to watch its tail)
      else if (e.code === 'KeyP') { SPLIT = !SPLIT; TS2.fill(0); TSN2[0] = 0; statsShow(); }
      else if (e.code === 'KeyZ') { if (ks) breathWhale(); else callPass(WHALE_I); } // (1.7: Shift + Z the breathing whale)
      else if (e.code === 'KeyG') callPass(GREY_I);
      else if (e.code === 'KeyX') callPass(MARLIN_I);
      else if (e.code === 'KeyC') sendAway();
      else if (e.code === 'KeyV') newSchool(true);
      else if (e.code === 'KeyL') callDeep(false);
      else if (e.code === 'KeyU') callDeep(true); // (1.7: was A, now a swim key)
      else if (e.code === 'KeyF') callSurf();
      else if (e.code === 'KeyB') { if (ks) { GLOW.until = F[TIME] + 60; flashMsg(NIGHT ? 'The dolphins: a minute of glowing' : 'The dolphins glow only by night (or in the studio, G)'); } else callDolphins(); } // (1.8: Shift + B)
      else if (e.code === 'KeyN') callDolphinHunt();
      else if (e.code === 'KeyO') dolphinLeap();
      else if (e.code === 'KeyJ') callJellies();
      else if (e.code === 'KeyK') ADJ = ADJ === 1 ? 2 : ADJ === 2 ? 0 : 1; // (turn inertia, swim inertia, the light)
      else if (e.code === 'KeyR') ADJ = ADJ === 3 ? 4 : ADJ === 4 ? 0 : 3; // (swim speed, turn speed, the light)
      else if (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd' || e.key === '-' || e.code === 'NumpadSubtract') {
        const up = !(e.key === '-' || e.code === 'NumpadSubtract');
        if (ADJ === 0) F[LITE] = min(max(F[LITE] * (up ? 1.25 : 0.8), 0.05), 20);
        else TUNE[ADJ - 1] = min(max(TUNE[ADJ - 1] + (up ? 10 : -10), 10), 400);
      }
      else if (e.code === 'Digit0' || e.code === 'Numpad0') { if (ADJ === 0) F[LITE] = 1; else TUNE[ADJ - 1] = 100; }
      if (dev) F[DEVT] = 1; // show the change at once
    }
  }
};
// behind the menu only the stats and mute keys work
addEventListener('contextmenu', (e) => e.preventDefault()); // the right button is the torch
canvas.addEventListener('mousedown', (e) => { if (e.button === 2 && !menu) { sound(); torchT(); } });
addEventListener('keydown', (e) => {
  if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return; // (typing in a panel: not a game key)
  if (e.ctrlKey && e.code === 'KeyD') { e.preventDefault(); if (!e.repeat) devT(); return; } // developer mode (not a bookmark)
  if (e.ctrlKey && e.code === 'KeyG') { e.preventDefault(); if (!e.repeat) { CINE = !CINE; flashMsg(CINE ? 'Cinema mode: on (Ctrl+G)' : 'Cinema mode: off'); } return; } // (1.6) cinema mode (not find)
  if (dev && e.ctrlKey && e.code === 'KeyC' && !String(getSelection())) { e.preventDefault(); copyView(); return; } // (1.6) the view line, copied
  if (menu && e.code !== 'KeyH' && e.code !== 'KeyM') return; sound(); key(e, 1);
});
addEventListener('keyup', (e) => key(e, 0));
const release = () => { kf = kb = kl = kr = wf = wb = wl = wr = ku = kd = ks = kw = kbk = 0; tId = -1; tN = 0; };
const capture = () => { sound(); const p = canvas.requestPointerLock({ unadjustedMovement: true }); if (p && p.catch) p.catch(() => canvas.requestPointerLock()).catch(() => 0); };
canvas.addEventListener('click', () => { if (!stu) capture(); });
addEventListener('mousemove', (e) => { if (document.pointerLockElement === canvas) { mdx += e.movementX; mdy += e.movementY; } });
addEventListener('blur', release);
const touch = (e) => {
  e.preventDefault(); sound(); tN = e.touches.length;
  let f = null, first = false; for (let i = 0; i < tN; i++) if (e.touches[i].identifier === tId) f = e.touches[i];
  if (!f) { tId = -1; if (tN) { f = e.touches[0]; tId = f.identifier; first = true; } }
  if (f) {
    // the touch axes turn with the page when it lies on its side
    const x = rot.matches ? f.clientY : f.clientX, y = rot.matches ? -f.clientX : f.clientY, s = 1100 / min(innerWidth, innerHeight);
    if (first) { tx0 = x; ty0 = y; } else { mdx += (x - tx) * s; mdy += (y - ty) * s; } // the view follows the finger at once
    tx = x; ty = y;
  }
};
for (const n of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) canvas.addEventListener(n, touch, { passive: false });

// ---------------------------------------------------------------- menu
// The scene keeps rendering (blurred by CSS) behind the menu. Esc, losing the mouse or the corner button open it.
let menu = true;
const bDive = $('d');
const ui = (m) => {
  if (dead) return;
  menu = m; body.className = m ? 'm' : document.pointerLockElement ? 'g p' : 'g';
  // focus the dive button so Enter works (delayed: it can't take focus while still hidden)
  if (m) { release(); setTimeout(() => menu && bDive.focus(), 100); } else document.activeElement.blur();
};
const go = () => {
  sound(); ui(false); bDive.textContent = 'Resume';
  // phones: go fullscreen and ask for landscape; where that is refused the CSS rotation still applies
  if (mob) document.documentElement.requestFullscreen?.()?.then(() => screen.orientation.lock('landscape')).catch(() => 0);
  if (!mob && !stu) capture();
};
bDive.onclick = go; $('o').onclick = () => ui(true); $('t').onclick = () => { sound(); torchT(); };
// detail buttons: the current level is lit, the others reload the page with theirs
// the menu's Stats switch (for a phone, with no H or P key): Off, On (the stats line, H), Detailed (and the scene's time
// by group, P)
{
  const bs = $('st').querySelectorAll('button'), show = () => bs.forEach((b, k) => { b.className = k === (hud ? (SPLIT ? 2 : 1) : 0) ? 'on' : ''; });
  bs.forEach((b, k) => { b.onclick = () => { hud = k > 0; SPLIT = k === 2; hTot = 0; hPer = 1e9; info.textContent = ''; TS2.fill(0); TSN2[0] = 0; show(); }; });
  show(); statsShow = show;
}
// the menu's Mode switch: free swim (as it was) or snorkel
let dcT = 0; const dcEl = $('dc');
{
  const bs = $('sn').querySelectorAll('button'), set = (on) => {
    snork = on; TANH_T = on ? TANH_DIVER : TANH_WIDE; bs.forEach((b, k) => { b.className = k === (on ? 1 : 0) ? 'on' : ''; }); // (scuba: the diver's view; free swim: the wide one)
    $('mk').classList.toggle('on', on); dcEl.classList.toggle('on', on); dcT = 1;
  };
  let s0 = false; try { s0 = localStorage.atollSnorkel === '1'; } catch {}
  set(s0);
  bs.forEach((b, k) => { b.onclick = () => { set(k === 1); keep('atollSnorkel', k ? '1' : '0'); }; });
}
// the menu's Light slider: the same multiplier as + and - in developer mode, 0.35-2.8 (in even steps of its log),
// kept for the next visit
{
  const sl = $('vl'), so = $('vo'), set = (v) => { F[LITE] = 2 ** v; so.value = '×' + F[LITE].toFixed(2); };
  let v0 = 0; try { v0 = clamp(+localStorage.abyssalLight || 0, -1.5, 1.5); } catch {}
  sl.value = v0; set(v0);
  sl.oninput = () => { set(+sl.value); keep('abyssalLight', sl.value); };
  sl.onkeydown = (e) => e.stopPropagation();
}
// (1.7) the menu's Time row, in developer mode only (the night stays a surprise): day, full moon, starry night, the
// page loaded again with it (as developer mode's 8), at the same detail level
$('tm').querySelectorAll('button').forEach((b, i) => { const n = ['day', 'full', 'stars'][i]; if (n === TOD) b.className = 'on'; else b.onclick = () => location.replace(location.pathname + '?q=' + QL + '&time=' + n); });
$('q').querySelectorAll('button').forEach((b, i) => { const q = [2, 1, 0, 3][i]; if (q === QL) b.className = 'on'; else b.onclick = () => { keep('abyssal', q); location.replace(location.pathname + '?q=' + q + (/[?&]time=(full|stars)/.test(location.search) ? '&time=' + TOD : '')); }; });
// the mouse let go (Esc, another app, a screenshot): the dive stays on screen and goes on; a click takes the mouse back,
// Esc (now with the mouse free) opens the menu
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) ui(false); else if (!menu && !stu && !dead) { release(); body.className = 'g'; } });

// draw the first frame and wait for the GPU to finish it (pipelines get compiled on first use) before the reveal
lookAt(...POSES[0]);
await say('Letting the light in…', 1, 400);
render(); await Q.onSubmittedWorkDone();
setTimeout(keep, 15e3, 'abyssalLoad', ''); // the load counts as survived after 15 s of frames
ui(true);
// (the studio page: the reef fish, for the tools that drive it (the creature editor, the tests))
if (self.STUDIO) self.RFDEV = { reef: REEF, species: REEF_SPECIES, get old() { return Wd.fish; }, cam: () => [F[CX], F[CY], F[CZ]], fwd: () => [F[FX], F[FY], F[FZ]], look: lookAt, ground: sandH };
if (self.STUDIO) { render(); studioOn(true); }
requestAnimationFrame((t) => { F[LAST] = t; requestAnimationFrame(frame); });
