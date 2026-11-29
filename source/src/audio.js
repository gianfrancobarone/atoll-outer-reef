// ============================================================================
// audio: procedural underwater ambience (no sample files)
// ============================================================================
// A fixed Web Audio graph, built on the first click / key / touch and driven by a 10 Hz timer, not the frame loop.
// Kept spare: a splash as you go through the surface, a little low bubbling while you are under, whale calls (only with
// a humpback within 400 m, from her side) and the click of the torch.
let AC, OUT, muted = false, tick = null; // tick(on): the torch's switch
const VOL = 0.78; // master level
function mkSound(ac) {
  const sr = ac.sampleRate;
  // node of class C with options o, connected to every node / param in `to`; sources start at once
  const N = (C, o, ...to) => { const n = new C(ac, o); for (const d of to) n.connect(d); if (n.start) n.start(); return n; };
  const G = (gain, ...to) => N(GainNode, { gain }, ...to);
  const BQ = (type, frequency, Q, ...to) => N(BiquadFilterNode, { type, frequency, Q }, ...to);
  const noise = (secs, f) => { const n = sr * secs | 0, b = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: sr }); f(b.getChannelData(0), n); f(b.getChannelData(1), n); return b; };
  // reverb impulse: 3.5 s of noise that fades out and gets darker
  const ir = noise(3.5, (d, n) => { for (let i = 0, b = 0; i < n; i++) { const t = i / sr; b += (rnd() * 2 - 1 - b) * (0.05 + 0.5 * exp(-t * 2)); d[i] = b * (1 - exp(-t * 30)) * exp(-t * 1.8) * (1 - i / n); } });
  const wn = noise(1.5, (d, n) => { for (let i = 0; i < n; i++) d[i] = rnd() * 2 - 1; });

  const lim = N(DynamicsCompressorNode, { threshold: -6, knee: 6, ratio: 20, attack: 0.003, release: 0.3 }, ac.destination);
  const out = OUT = G(0, lim), wet = N(ConvolverNode, { buffer: ir }, out);
  // pooled voices: oscillator -> envelope -> pan -> dry + reverb
  const pool = (n, send, type, to = out) => Array.from({ length: n }, () => { const p = N(StereoPannerNode, {}, to, G(send, wet)), g = G(0, p); return { p, g, o: N(OscillatorNode, { type }, g) }; });
  const bubF = BQ('lowpass', 700, 0.7, out);
  const bub = pool(4, 0.12), bbl = pool(6, 0.25, 'sine', bubF), whale = pool(2, 2, 'triangle');
  // one note: pitch glides f0 -> f1 over dur, level rises to vol in att then dies away
  const play = (vs, t, f0, f1, dur, vol, att, pan = rr(-0.7, 0.7)) => {
    const v = vs.shift(), f = v.o.frequency, g = v.g.gain; vs.push(v);
    v.p.pan.setValueAtTime(pan, t);
    f.cancelScheduledValues(t); f.setValueAtTime(f0, t); f.exponentialRampToValueAtTime(f1, t + dur);
    g.cancelScheduledValues(t); g.setValueAtTime(0, t); g.linearRampToValueAtTime(vol, t + att); g.setTargetAtTime(0, t + att, (dur - att) / 5);
  };
  tick = (on) => { const t = ac.currentTime + 0.01; play(bub, t, on ? 2300 : 1900, on ? 1500 : 1200, 0.03, 0.07, 0.002, 0.35); };
  // the splash through the surface: a burst of noise, bright then dull, and (going in) a rush of bubbles after it, all
  // as if played at half speed (twice as long) and three octaves lower
  const splash = (t, down) => {
    const g = G(0, out, G(0.5, wet)), f = BQ('bandpass', down ? 175 : 275, 0.7, g);
    N(AudioBufferSourceNode, { buffer: wn, playbackRate: rr(0.45, 0.55) }, f);
    f.frequency.setValueAtTime(down ? 225 : 325, t); f.frequency.exponentialRampToValueAtTime(down ? 38 : 100, t + 1.8);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(down ? 0.55 : 0.32, t + 0.03); g.gain.setTargetAtTime(0, t + 0.08, down ? 0.44 : 0.28);
    // (the bubbles go on for about 5 s, past the splash: thick at first, then fewer and quieter as they rise away)
    if (down) for (let k = 0, tt = t + 0.3; tt < t + 5.5; k++) { const e = (tt - t) / 5.5, fr = rr(23, 65); play(bbl, tt, fr, fr * rr(1.4, 2.2), 0.16 + 10 / fr, rr(0.06, 0.11) * (1 - 0.7 * e), 0.01); tt += rr(0.08, 0.24) * (1 + 2 * e); }
  };

  let lt = ac.currentTime, tW = lt + 12, tBb = lt + 1, lAir = F[CY] > 0 ? 1 : 0;
  out.gain.setTargetAtTime(VOL, lt, 1);
  return () => {
    const now = ac.currentTime, t = now + 0.05, dt = now - lt;
    if (dt <= 0) return;
    lt = now;
    const air = F[CY] > 0 ? 1 : 0;
    if (air !== lAir) { splash(t, !air); lAir = air; }
    // under water: now and then a small, low bubbling
    if (!air && t > tBb) { for (let k = 0, n = 1 + (rnd() * 3 | 0), tt = t; k < n; k++) { const fr = rr(150, 330); play(bbl, tt, fr, fr * rr(1.3, 1.8), 0.1 + 18 / fr, rr(0.015, 0.035), 0.008); tt += rr(0.05, 0.14); } tBb = t + rr(0.8, 2.6); }
    // whale song: only while a humpback is within 400 m, from her side, the louder the nearer; a phrase of 2-3 slow
    // glides every 12-30 s
    if (t > tW) {
      const near = F[WHD] < 400 ? 1 - F[WHD] / 400 : 0;
      if (near > 0) {
        let tt = t;
        for (let n = 2 + rnd() * 2 | 0; n--;) { const f = rr(170, 380) * (1 - 0.2 * near), d = rr(1.6, 3.2); play(whale, tt, f, f * rr(0.6, 1.7), d, 0.2 * pow(near, 1.3), d * 0.4, F[WHP] * 0.8); tt += d * 0.8; }
        tW = tt + rr(12, 30);
      } else tW = t + 2;
    }
  };
}
// called on every click / key / touch: builds the graph once and resumes it when the browser allows
function sound() {
  if (!AC) { AC = new AudioContext({ latencyHint: 'playback' }); setInterval(mkSound(AC), 100); }
  if (AC.state === 'suspended' && !document.hidden) AC.resume();
}
const mute = () => { muted = !muted; OUT.gain.setTargetAtTime(muted ? 0 : VOL, AC.currentTime, 0.08); };
document.addEventListener('visibilitychange', () => { if (AC) document.hidden ? AC.suspend() : AC.resume(); });
