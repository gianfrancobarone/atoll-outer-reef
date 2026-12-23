// ============================================================================
// audio: procedural underwater ambience (no sample files)
// ============================================================================
// A fixed Web Audio graph, built on the first click / key / touch and driven by a 10 Hz timer, not the frame loop.
// Kept spare: a splash as you go through the surface, a little low bubbling while you are under, whale calls (only with
// a humpback within 400 m, from her side), dolphins whistling and clicking (within 150 m; both barely heard above the
// water), the dolphins' splashes, in snorkel mode your breathing through a regulator, and the click of the torch.
//
// SNDP: every sound's settings, [value, lowest, highest, what it is] - the game uses the values; the sound tuner page
// (tools/mktuner.mjs) makes a slider of each, to find them by ear. Times in seconds, frequencies in Hz.
const SNDP = {
  splashSmall: { // a dolphin diving back in (a leap, a porpoising hop)
    time: [1.75, 0.25, 4, 'all its times x'], pitch: [1.08, 0.25, 4, 'all its frequencies x'], vol: [0.681, 0, 3, 'level x'],
    slapVol: [0.69, 0, 3, 'slap: level'], slapAtt: [0.041, 0.001, 0.1, 'slap: attack'], slapDecay: [0.098, 0.01, 1, 'slap: fade'],
    slapLo: [89.8, 50, 3000, 'slap: lowest (cut below)'], slapHi: [2945, 500, 12000, 'slap: highest (cut above)'],
    thumpVol: [0.174, 0, 1.5, 'thud: level'], thumpDelay: [0.046, 0, 0.5, 'thud: after the slap'], thumpDecay: [0.14, 0.01, 1.5, 'thud: fade'], thumpHi: [200, 40, 1000, 'thud: highest'],
    rainVol: [0.251, 0, 1.5, 'rain back: level'], rainLen: [0.792, 0.5, 8, 'rain back: length'], rainF: [1400, 200, 6000, 'rain back: centre'], rainLowF: [600, 100, 3000, 'rain back: lower band centre'], rainLow: [0.6, 0, 2, 'rain back: lower band level'],
    patN: [16, 0, 200, 'patter: drops'], patDelay: [0.28, 0, 1, 'patter: starts after'], patSpan: [0.7, 0.1, 6, 'patter: lasts'], patLo: [800, 100, 10000, 'patter: lowest'], patHi: [2600, 100, 12000, 'patter: highest'], patVol: [0.21, 0, 1, 'patter: level'],
    bubN: [22, 0, 150, 'bubbles: how many'], bubDelay: [0.22, 0, 1, 'bubbles: start after'], bubSpan: [0.6, 0.1, 5, 'bubbles: last'], bubLo: [350, 50, 5000, 'bubbles: lowest'], bubHi: [1100, 50, 6000, 'bubbles: highest'],
    bubRise: [1.35, 1, 3, 'bubbles: pitch rise x'], bubVol: [0.065, 0, 0.5, 'bubbles: level'], bubDecay: [0.025, 0.005, 0.2, 'bubbles: ring'],
    wet: [0.25, 0, 1.5, 'reverb'],
  },
  splashBig: { // a dolphin landing flat (on its side after a spin, on its back after a tail-over-head)
    time: [1, 0.25, 4, 'all its times x'], pitch: [1, 0.25, 4, 'all its frequencies x'], vol: [1, 0, 3, 'level x'],
    slapVol: [1.3, 0, 3, 'slap: level'], slapAtt: [0.012, 0.001, 0.1, 'slap: attack'], slapDecay: [0.18, 0.01, 1, 'slap: fade'],
    slapLo: [267, 50, 3000, 'slap: lowest (cut below)'], slapHi: [3240, 500, 12000, 'slap: highest (cut above)'],
    thumpVol: [0.3, 0, 1.5, 'thud: level'], thumpDelay: [0.01, 0, 0.5, 'thud: after the slap'], thumpDecay: [0.3, 0.01, 1.5, 'thud: fade'], thumpHi: [200, 40, 1000, 'thud: highest'],
    rainVol: [0.42, 0, 1.5, 'rain back: level'], rainLen: [2.18, 0.5, 8, 'rain back: length'], rainF: [1400, 200, 6000, 'rain back: centre'], rainLowF: [600, 100, 3000, 'rain back: lower band centre'], rainLow: [0.6, 0, 2, 'rain back: lower band level'],
    patN: [70, 0, 200, 'patter: drops'], patDelay: [0.28, 0, 1, 'patter: starts after'], patSpan: [3.1, 0.1, 6, 'patter: lasts'], patLo: [800, 100, 10000, 'patter: lowest'], patHi: [2600, 100, 12000, 'patter: highest'], patVol: [0.21, 0, 1, 'patter: level'],
    bubN: [34, 0, 150, 'bubbles: how many'], bubDelay: [0.22, 0, 1, 'bubbles: start after'], bubSpan: [1.9, 0.1, 5, 'bubbles: last'], bubLo: [350, 50, 5000, 'bubbles: lowest'], bubHi: [1100, 50, 6000, 'bubbles: highest'],
    bubRise: [1.35, 1, 3, 'bubbles: pitch rise x'], bubVol: [0.065, 0, 0.5, 'bubbles: level'], bubDecay: [0.025, 0.005, 0.2, 'bubbles: ring'],
    wet: [0.25, 0, 1.5, 'reverb'],
  },
  splashExit: { // a dolphin breaking out of the water into a leap
    time: [0.497, 0.25, 4, 'all its times x'], pitch: [0.351, 0.25, 4, 'all its frequencies x'], vol: [0.753, 0, 3, 'level x'],
    slapVol: [0.297, 0, 3, 'slap: level'], slapAtt: [0.002, 0.001, 0.1, 'slap: attack'], slapDecay: [0.01, 0.01, 1, 'slap: fade'],
    slapLo: [456, 50, 3000, 'slap: lowest (cut below)'], slapHi: [566, 500, 12000, 'slap: highest (cut above)'],
    thumpVol: [1.19, 0, 1.5, 'thud: level'], thumpDelay: [0, 0, 0.5, 'thud: after the slap'], thumpDecay: [0.14, 0.01, 1.5, 'thud: fade'], thumpHi: [200, 40, 1000, 'thud: highest'],
    rainVol: [0.188, 0, 1.5, 'rain back: level'], rainLen: [2.94, 0.5, 8, 'rain back: length'], rainF: [1307, 200, 6000, 'rain back: centre'], rainLowF: [600, 100, 3000, 'rain back: lower band centre'], rainLow: [0.6, 0, 2, 'rain back: lower band level'],
    patN: [26, 0, 200, 'patter: drops'], patDelay: [0.394, 0, 1, 'patter: starts after'], patSpan: [0.8, 0.1, 6, 'patter: lasts'], patLo: [800, 100, 10000, 'patter: lowest'], patHi: [2600, 100, 12000, 'patter: highest'], patVol: [0.21, 0, 1, 'patter: level'],
    bubN: [4.5, 0, 150, 'bubbles: how many'], bubDelay: [0.1, 0, 1, 'bubbles: start after'], bubSpan: [0.6, 0.1, 5, 'bubbles: last'], bubLo: [350, 50, 5000, 'bubbles: lowest'], bubHi: [1100, 50, 6000, 'bubbles: highest'],
    bubRise: [1.35, 1, 3, 'bubbles: pitch rise x'], bubVol: [0.065, 0, 0.5, 'bubbles: level'], bubDecay: [0.025, 0.005, 0.2, 'bubbles: ring'],
    wet: [0.21, 0, 1.5, 'reverb'],
  },
  splashUnder: { // the dolphins' splashes heard from under the water
    cut: [900, 100, 8000, 'highest heard (cut above)'], gain: [0.6, 0, 2, 'level x'], wet: [0.5, 0, 1.5, 'reverb'], lowBoost: [1.6, 0, 4, 'thud and bubbles x'],
  },
  crossing: { // your own splash going through the surface (down: going under; up: coming out)
    rate: [0.308, 0.1, 2, 'noise speed'], glide: [3.97, 0.2, 5, 'pitch glide time'],
    downF0: [27.1, 20, 2000, 'going under: from'], downF1: [38, 20, 2000, 'going under: to'], downVol: [0.55, 0, 2, 'going under: level'], downDecay: [0.44, 0.02, 2, 'going under: fade'],
    upF0: [126, 20, 2000, 'coming out: from'], upF1: [21.7, 20, 2000, 'coming out: to'], upVol: [1.03, 0, 2, 'coming out: level'], upDecay: [0.025, 0.02, 2, 'coming out: fade'],
    bubLen: [5.5, 0, 12, 'bubbles after: how long'], bubLo: [23, 10, 500, 'bubbles: lowest'], bubHi: [65, 10, 800, 'bubbles: highest'], bubVol: [0.135, 0, 0.5, 'bubbles: level'],
  },
  bubbling: { // the little low bubbling while you are under
    gapLo: [0.8, 0.1, 10, 'every (shortest)'], gapHi: [2.6, 0.1, 20, 'every (longest)'], fLo: [150, 20, 2000, 'lowest'], fHi: [343, 20, 3000, 'highest'], vol: [0.067, 0, 0.3, 'level'],
  },
  whale: { // the humpback's song (at full level: right by her)
    fLo: [170, 30, 1000, 'lowest start'], fHi: [380, 30, 1500, 'highest start'], durLo: [1.6, 0.2, 8, 'a note: shortest'], durHi: [3.2, 0.2, 10, 'a note: longest'],
    notes: [2.5, 1, 8, 'notes in a phrase'], vol: [0.2, 0, 1, 'level'], gapLo: [12, 1, 120, 'phrases every (shortest)'], gapHi: [30, 1, 180, 'phrases every (longest)'],
  },
  dolphinWhistle: {
    fLo: [5000, 500, 15000, 'lowest start'], fHi: [9000, 500, 18000, 'highest start'], spanLo: [1.2, 1, 3, 'sweep x (least)'], spanHi: [1.6, 1, 4, 'sweep x (most)'],
    durLo: [0.3, 0.05, 3, 'shortest'], durHi: [1.1, 0.05, 4, 'longest'], vol: [0.045, 0, 0.3, 'level (by them)'],
  },
  dolphinClicks: {
    nLo: [10, 1, 200, 'clicks (fewest)'], nHi: [35, 1, 300, 'clicks (most)'], gapLo: [0.017, 0.002, 0.3, 'gap (shortest)'], gapHi: [0.07, 0.002, 0.5, 'gap (longest)'],
    hp: [2500, 100, 10000, 'lowest (cut below)'], vol: [0.11, 0, 1, 'level (by them)'],
    buzzN: [95, 5, 400, 'buzz: clicks'], buzz0: [0.03, 0.002, 0.2, 'buzz: first gap'], buzz1: [0.004, 0.001, 0.1, 'buzz: last gap'], buzzVol: [0.22, 0, 1, 'buzz: level'],
  },
  breath: { // snorkel mode: breathing through a regulator
    inF: [2300, 200, 8000, 'in: centre'], inQ: [5.18, 0.1, 10, 'in: narrowness'], inHp: [138, 50, 5000, 'in: lowest'], inVol: [0.027, 0, 0.5, 'in: level'], inAtt: [0.4, 0.02, 2, 'in: rise'], inLen: [1.32, 0.1, 3, 'in: length'],
    exDelay: [1.65, 0.2, 5, 'out: starts after'], exF: [187, 50, 4000, 'out: highest'], exVol: [0.2, 0, 1, 'out: level'], exAtt: [0.25, 0.02, 2, 'out: rise'], exLen: [1.42, 0.1, 4, 'out: length'],
    bubN: [14, 0, 60, 'out: bubbles'], bubVol: [0.048, 0, 0.3, 'out: bubbles level'], periodLo: [7.02, 1, 15, 'a breath every (shortest)'], periodHi: [7.16, 1, 20, 'a breath every (longest)'],
  },
  whaleBlow: { // (1.7) a humpback's blow (at full level: right by her): a loud breath out, a quick breath in
    exVol: [0.55, 0, 2, 'out: level'], exAtt: [0.06, 0.01, 0.5, 'out: rise'], exLen: [0.9, 0.2, 3, 'out: length'], exFade: [0.45, 0.05, 2, 'out: fade'],
    exF: [520, 100, 3000, 'out: centre'], exQ: [0.6, 0.1, 5, 'out: narrowness'], exLow: [0.5, 0, 2, 'out: rumble level'], exLowF: [140, 40, 600, 'out: rumble highest'],
    inDelay: [1.25, 0.3, 4, 'in: starts after'], inVol: [0.22, 0, 1, 'in: level'], inLen: [0.75, 0.1, 2, 'in: length'], inF: [900, 200, 4000, 'in: centre'],
    uwCut: [420, 100, 3000, 'under water: highest heard'], uwGain: [0.35, 0, 2, 'under water: level x'],
  },
  torch: { fOn: [2300, 200, 8000, 'on: pitch'], fOff: [1900, 200, 8000, 'off: pitch'], vol: [0.07, 0, 0.5, 'level'] },
};
const SNV = (g) => { const o = {}; for (const k in SNDP[g]) o[k] = SNDP[g][k][0]; return o; }; // (a group's values)
let AC, OUT, muted = false, tick = null; // tick(on): the torch's switch
let SNDT = null; // (the sounds by name, for the tuner page)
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
  // sounds made in the water (the whale, the dolphins) go through a bus of their own: above the water almost none of
  // it gets through (water and air differ so much for sound that about 0.1% of it passes, straight up, and none at a
  // slant), and only the deep part of what does (through the body): there a bus keeps lvl of its level, below 600 Hz
  const UW = [];
  const uw = (send, lvl) => { const g = G(1, out, G(send, wet)), f = BQ('lowpass', 20000, 0.7, g); UW.push([f, g, lvl]); return f; };
  const bub = pool(4, 0.12), bbl = pool(6, 0.25, 'sine', bubF), whale = pool(2, 0, 'triangle', uw(2, 0.05));
  // one note: pitch glides f0 -> f1 over dur, level rises to vol in att then dies away
  const play = (vs, t, f0, f1, dur, vol, att, pan = rr(-0.7, 0.7)) => {
    const v = vs.shift(), f = v.o.frequency, g = v.g.gain; vs.push(v);
    v.p.pan.setValueAtTime(pan, t);
    f.cancelScheduledValues(t); f.setValueAtTime(f0, t); f.exponentialRampToValueAtTime(f1, t + dur);
    g.cancelScheduledValues(t); g.setValueAtTime(0, t); g.linearRampToValueAtTime(vol, t + att); g.setTargetAtTime(0, t + att, (dur - att) / 5);
  };
  tick = (on) => { const p = SNV('torch'), t = ac.currentTime + 0.01, f = on ? p.fOn : p.fOff; play(bub, t, f, f * 0.64, 0.03, p.vol, 0.002, 0.35); };
  // the splash through the surface: a burst of noise, bright then dull, and (going in) a rush of bubbles after it, all
  // as if played at half speed (twice as long) and three octaves lower
  const splash = (t, down) => {
    const p = SNV('crossing'), g = G(0, out, G(0.5, wet)), f = BQ('bandpass', down ? p.downF1 * 4.6 : p.upF1 * 2.75, 0.7, g);
    N(AudioBufferSourceNode, { buffer: wn, playbackRate: p.rate * rr(0.9, 1.1) }, f);
    f.frequency.setValueAtTime(down ? p.downF0 : p.upF0, t); f.frequency.exponentialRampToValueAtTime(down ? p.downF1 : p.upF1, t + p.glide);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(down ? p.downVol : p.upVol, t + 0.03); g.gain.setTargetAtTime(0, t + 0.08, down ? p.downDecay : p.upDecay);
    // (the bubbles go on for about 5 s, past the splash: thick at first, then fewer and quieter as they rise away)
    if (down) for (let k = 0, tt = t + 0.3; tt < t + p.bubLen; k++) { const e = (tt - t) / p.bubLen, fr = rr(p.bubLo, p.bubHi); play(bbl, tt, fr, fr * rr(1.4, 2.2), 0.16 + 10 / fr, p.bubVol * rr(0.7, 1.3) * (1 - 0.7 * e), 0.01); tt += rr(0.08, 0.24) * (1 + 2 * e); }
  };
  const bubbling = (t) => { const p = SNV('bubbling'); for (let k = 0, n = 1 + (rnd() * 3 | 0), tt = t; k < n; k++) { const fr = rr(p.fLo, p.fHi); play(bbl, tt, fr, fr * rr(1.3, 1.8), 0.1 + 18 / fr, p.vol * rr(0.6, 1.4), 0.008); tt += rr(0.05, 0.14); } return t + rr(p.gapLo, p.gapHi); };
  // a phrase of the whale's song, near: 0-1 (1 by her), pan: her side; returns when the next may come
  const whalePhrase = (t, near, pan) => {
    const p = SNV('whale'); let tt = t;
    for (let n = max(1, round(p.notes + rr(-0.5, 0.5))); n--;) { const f = rr(p.fLo, p.fHi) * (1 - 0.2 * near), d = rr(p.durLo, p.durHi); play(whale, tt, f, f * rr(0.6, 1.7), d, p.vol * pow(near, 1.3), d * 0.4, pan); tt += d * 0.8; }
    return tt + rr(p.gapLo, p.gapHi);
  };

  // dolphins: whistles (a pure tone sweeping between 5 and 13 kHz in one of five shapes: up, down, up and down, down and
  // up, or wavering) and click trains (short ticks of noise, 15-60 a second); a charge at the sardines ends in a buzz,
  // the clicks closing up to 250 a second
  const dlb = uw(0.35, 0.03), dlw = pool(4, 0, 'sine', dlb), clkF = BQ('highpass', SNV('dolphinClicks').hp, 0.7, dlb);
  const clickB = noise(0.004, (d, n) => { for (let i = 0; i < n; i++) d[i] = (rnd() * 2 - 1) * exp(-i / n * 6); });
  const whistle = (t, lvl, pan) => {
    const p = SNV('dolphinWhistle'), vol = p.vol * lvl * rr(0.67, 1.33);
    const v = dlw.find((w) => (w.end || 0) <= t); if (!v) return; // (a voice free by then: a sweep may not overlap another)
    const f = v.o.frequency, g = v.g.gain;
    const dur = rr(p.durLo, p.durHi), a = rr(p.fLo, p.fHi), b = a * rr(p.spanLo, p.spanHi), sh = rnd() * 5 | 0, wv = rr(3, 7), c = new Float32Array(32);
    for (let i = 0; i < 32; i++) {
      const u = i / 31;
      c[i] = sh === 0 ? a + (b - a) * u : sh === 1 ? b - (b - a) * u : sh === 2 ? a + (b - a) * sin(PI * u) : sh === 3 ? b - (b - a) * sin(PI * u)
        : (a + b) / 2 + (b - a) / 2 * sin(TAU * wv * u * dur);
    }
    v.end = t + dur + 0.02;
    v.p.pan.setValueAtTime(pan, t);
    f.cancelScheduledValues(t); f.setValueCurveAtTime(c, t, dur);
    g.cancelScheduledValues(t); g.setValueAtTime(0, t); g.linearRampToValueAtTime(vol, t + 0.04); g.setValueAtTime(vol, t + dur - 0.06); g.linearRampToValueAtTime(0, t + dur);
  };
  const clicks = (t, n, gap0, gap1, vol, pan) => {
    clkF.frequency.setValueAtTime(SNV('dolphinClicks').hp, t);
    const g = G(vol, N(StereoPannerNode, { pan }, clkF));
    for (let k = 0, tt = t; k < n; k++) {
      const s = new AudioBufferSourceNode(ac, { buffer: clickB, playbackRate: rr(0.8, 1.2) }); s.connect(g); s.start(tt);
      tt += (gap0 + (gap1 - gap0) * k / max(1, n - 1)) * rr(0.85, 1.15);
    }
  };
  const clickTrain = (t, lvl, pan) => { const p = SNV('dolphinClicks'); clicks(t, rr(p.nLo, p.nHi) | 0, rr(p.gapLo, p.gapHi), rr(p.gapLo, p.gapHi), p.vol * lvl * rr(0.73, 1.27), pan); };
  const buzz = (t, lvl, pan) => { const p = SNV('dolphinClicks'); clicks(t, p.buzzN * rr(0.75, 1.25) | 0, p.buzz0, p.buzz1, p.buzzVol * lvl, pan); };
  // snorkel mode: your breathing through a regulator, as with a scuba set, while your head is under (the menu's Mode
  // switch): in, a hiss through the regulator; a pause; out, a low rush and a gurgle of bubbles rising past the mask;
  // a breath every 4.3-5 s, slow and deep. With your head out of the water, none
  const sIn = G(0, out, G(0.3, wet)), sOut = G(0, out, G(0.4, wet)), b0 = SNV('breath');
  const inBp = BQ('bandpass', b0.inF, b0.inQ, sIn), inHp = BQ('highpass', b0.inHp, 0.7, inBp), exLp = BQ('lowpass', b0.exF, 0.8, sOut);
  N(AudioBufferSourceNode, { buffer: wn, loop: true }, inHp);
  N(AudioBufferSourceNode, { buffer: wn, loop: true, playbackRate: 0.6 }, exLp);
  const breathe = (t) => {
    const p = SNV('breath'), gi = sIn.gain, go = sOut.gain, te = t + p.exDelay;
    inHp.frequency.setValueAtTime(p.inHp, t); inBp.frequency.setValueAtTime(p.inF, t); inBp.Q.setValueAtTime(p.inQ, t); // (its filters follow the settings)
    exLp.frequency.setValueAtTime(p.exF, t);
    gi.cancelScheduledValues(t); gi.setValueAtTime(0, t); gi.linearRampToValueAtTime(p.inVol, t + p.inAtt); gi.setTargetAtTime(0, t + p.inLen, 0.12);
    go.cancelScheduledValues(te); go.setValueAtTime(0, te); go.linearRampToValueAtTime(p.exVol, te + p.exAtt); go.setTargetAtTime(0, te + p.exLen, 0.22);
    for (let k = 0, tt = te + 0.1; k < p.bubN; k++) { const f = rr(140, 430); play(bbl, tt, f, f * rr(1.3, 2), 0.06 + 30 / f, p.bubVol * rr(0.63, 1.37), 0.005); tt += rr(0.07, 0.13); }
    breathOut(te - ac.currentTime, p.exLen); // (the bubbles you see, main.js)
    return t + rr(p.periodLo, p.periodHi);
  };
  // splashes (splash.js calls it, already quieter with distance), modelled on two recordings: a falling-back landing
  // (flat: on its side after a spin, on its back after a tail-over-head) is the big one, a sharp hiss with a dull thump,
  // then 2-3 s of water raining back and a slow fade; a dive in, the small one, a short bright slap, a dull thud as the
  // air pocket behind the body closes, then gurgling bubbles, gone in 1.4 s; leaving the water, the slap and a patter of
  // water falling off it. Heard from under the water: the same, muffled (the highs lost on the way in), quieter, the
  // thud and the bubbles closer. Each from its settings (SNDP.splashSmall / splashBig / splashExit, splashUnder)
  const nzSrc = (t, dur, rate, ...fl) => {
    const g = new GainNode(ac, { gain: 0 }); let n = g;
    for (let k = fl.length - 1; k >= 0; k--) { const f = new BiquadFilterNode(ac, fl[k]); f.connect(n); n = f; }
    const s = new AudioBufferSourceNode(ac, { buffer: wn, loop: true, playbackRate: rate }); s.connect(n);
    s.start(t, rnd() * 0.5); s.stop(t + dur); return g;
  };
  // (uw: heard from under the water; left out: where the camera is. The studio's J / K / L try them)
  SPL.snd = (ent, vol, flat, uw) => {
    const p = SNV(!ent ? 'splashExit' : flat > 0.4 ? 'splashBig' : 'splashSmall'), u = SNV('splashUnder');
    const T = p.time, Pf = p.pitch, t = ac.currentTime + 0.02, uwL = uw ?? F[CY] < 0;
    vol *= p.vol;
    const bus = G(uwL ? u.gain : 1, out, G(uwL ? u.wet : p.wet, wet)), dst = uwL ? BQ('lowpass', u.cut, 0.7, bus) : bus;
    const lo = uwL ? u.lowBoost : 1;
    let end = t;
    // the slap: a burst of hiss
    if (p.slapVol > 0) {
      const sl = nzSrc(t, 1 + p.slapDecay * T * 6, 1, { type: 'highpass', frequency: p.slapLo * Pf }, { type: 'lowpass', frequency: p.slapHi * Pf }); sl.connect(dst);
      sl.gain.setValueAtTime(0, t); sl.gain.linearRampToValueAtTime(p.slapVol * vol, t + p.slapAtt * T);
      sl.gain.setTargetAtTime(0, t + p.slapAtt * T + 0.004, p.slapDecay * T); end = max(end, t + 1 + p.slapDecay * T * 6);
    }
    // the thud: a short dull rumble of low noise (no tone)
    if (p.thumpVol > 0) {
      const t1 = t + max(0, p.thumpDelay + (p.thumpDelay > 0.05 ? rr(-0.025, 0.025) : 0)) * T;
      const rb = nzSrc(t1, 0.2 + p.thumpDecay * T * 8, 0.5, { type: 'lowpass', frequency: p.thumpHi * Pf }); rb.connect(dst);
      rb.gain.setValueAtTime(0, t1); rb.gain.linearRampToValueAtTime(p.thumpVol * vol * lo, t1 + 0.01 * T); rb.gain.setTargetAtTime(0, t1 + 0.04 * T, p.thumpDecay * T);
      end = max(end, t1 + 0.2 + p.thumpDecay * T * 8);
    }
    // the rain back: broad patter, held, then fading (its shape over rainLen)
    if (p.rainVol > 0) {
      const R = p.rainLen / 4.1 * T;
      for (const [fq, k] of [[p.rainF, 1], [p.rainLowF, p.rainLow]]) {
        if (k <= 0) continue;
        const w = nzSrc(t, 4.3 * R, 1, { type: 'bandpass', frequency: fq * Pf, Q: 0.45 }); w.connect(dst); const g = w.gain, v = p.rainVol * k * vol;
        g.setValueAtTime(0, t); g.linearRampToValueAtTime(v, t + 0.25 * R); g.exponentialRampToValueAtTime(v * 0.45, t + 0.6 * R);
        g.setValueAtTime(v * 0.45, t + 1.6 * R); g.exponentialRampToValueAtTime(v * 0.18, t + 2.4 * R); g.exponentialRampToValueAtTime(v * 0.07, t + 3.3 * R); g.linearRampToValueAtTime(0, t + 4.1 * R);
      }
      end = max(end, t + 4.3 * R);
    }
    // the patter of drops hitting the water: short ticks of noise, thinning out
    const t2 = t + p.patDelay * T, span = p.patSpan * T;
    for (let k = 0; k < p.patN; k++) {
      const tt = t2 + span * Math.pow(rnd(), 1.6), d = rr(0.006, 0.02) * T, gr = nzSrc(tt, d + 0.02, rr(0.8, 1.3), { type: 'bandpass', frequency: rr(p.patLo, p.patHi) * Pf, Q: 1.2 });
      gr.connect(dst); gr.gain.setValueAtTime(0, tt); gr.gain.linearRampToValueAtTime(p.patVol * rr(0.57, 1.43) * vol * (1 - (tt - t2) / (span * 1.15)), tt + 0.002); gr.gain.linearRampToValueAtTime(0, tt + d);
    }
    end = max(end, t2 + span + 0.1);
    // gurgling bubbles: each a short tone rising in pitch as it rings down
    const t3 = t + p.bubDelay * T, bs = p.bubSpan * T;
    for (let k = 0; k < p.bubN; k++) {
      const tt = t3 + bs * Math.pow(rnd(), 1.4), f0 = rr(p.bubLo, p.bubHi) * Pf, o = new OscillatorNode(ac, { type: 'sine', frequency: f0 }), og = new GainNode(ac, { gain: 0 });
      o.connect(og); og.connect(dst); o.start(tt); o.stop(tt + 0.2 + p.bubDecay * 6);
      o.frequency.setValueAtTime(f0, tt); o.frequency.exponentialRampToValueAtTime(f0 * p.bubRise * rr(0.89, 1.11), tt + 0.06 * T);
      og.gain.setValueAtTime(0, tt); og.gain.linearRampToValueAtTime(p.bubVol * rr(0.62, 1.38) * vol * lo * (1 - 0.7 * (tt - t3) / bs), tt + 0.003); og.gain.setTargetAtTime(0, tt + 0.004, p.bubDecay * rr(0.6, 1.4));
    }
    end = max(end, t3 + bs + 0.4);
    setTimeout(() => bus.disconnect(), (end - ac.currentTime + 0.5) * 1000);
  };
  // (1.7) a whale's blow (main.js, whaleBreath: vol already for how far, uw heard from under the water, pan its side):
  // a broad rush of breath out with a low rumble in it, then a quicker, softer breath in. From under the water only a
  // dull, quiet rush
  SPL.blowS = (vol, uw, pan) => {
    const p = SNV('whaleBlow'), t = ac.currentTime + 0.02;
    const bus = G(uw ? p.uwGain : 1, N(StereoPannerNode, { pan: pan || 0 }, out), G(0.35, wet)), dst = uw ? BQ('lowpass', p.uwCut, 0.7, bus) : bus;
    const ex = nzSrc(t, p.exLen + p.exFade * 6, 0.8, { type: 'bandpass', frequency: p.exF, Q: p.exQ }); ex.connect(dst);
    ex.gain.setValueAtTime(0, t); ex.gain.linearRampToValueAtTime(p.exVol * vol, t + p.exAtt); ex.gain.setTargetAtTime(p.exVol * vol * 0.6, t + p.exAtt, p.exLen * 0.5);
    ex.gain.setTargetAtTime(0, t + p.exLen, p.exFade);
    const lo = nzSrc(t, p.exLen + p.exFade * 6, 0.5, { type: 'lowpass', frequency: p.exLowF }); lo.connect(dst);
    lo.gain.setValueAtTime(0, t); lo.gain.linearRampToValueAtTime(p.exLow * vol, t + p.exAtt * 1.5); lo.gain.setTargetAtTime(0, t + p.exLen * 0.7, p.exFade);
    const ti = t + p.inDelay, ib = nzSrc(ti, p.inLen * 4, 1.1, { type: 'bandpass', frequency: p.inF, Q: 0.9 }); ib.connect(dst);
    ib.gain.setValueAtTime(0, ti); ib.gain.linearRampToValueAtTime(p.inVol * vol, ti + p.inLen * 0.6); ib.gain.setTargetAtTime(0, ti + p.inLen * 0.6, p.inLen * 0.3);
    setTimeout(() => bus.disconnect(), (p.inDelay + p.inLen * 4 + p.exLen + p.exFade * 6 + 1) * 1000);
  };
  SNDT = { splash, bubbling, whalePhrase, whistle, clickTrain, buzz, breathe, tick: (on) => tick(on), ac };
  let tS = 0;
  let tDw = 0, tDc = 0, nDa = F[DLA];
  let lt = ac.currentTime, tW = lt + 12, tBb = lt + 1, lAir = F[CY] > 0 ? 1 : 0;
  if (lAir) for (const [f, g, lvl] of UW) { f.frequency.value = 600; g.gain.value = lvl; }
  out.gain.setTargetAtTime(VOL, lt, 1);
  return () => {
    const now = ac.currentTime, t = now + 0.05, dt = now - lt;
    if (dt <= 0) return;
    lt = now;
    const air = F[CY] > 0 ? 1 : 0;
    if (air !== lAir) { splash(t, !air); lAir = air; for (const [f, g, lvl] of UW) { f.frequency.setTargetAtTime(air ? 600 : 20000, t, 0.12); g.gain.setTargetAtTime(air ? lvl : 1, t, 0.12); } }
    // under water: now and then a small, low bubbling
    if (!air && t > tBb) tBb = bubbling(t);
    // whale song: only while a humpback is within 400 m, from her side, the louder the nearer; a phrase of 2-3 slow
    // glides every 12-30 s
    if (t > tW) {
      const near = F[WHD] < 400 ? 1 - F[WHD] / 400 : 0;
      tW = near > 0 ? whalePhrase(t, near, F[WHP] * 0.8) : t + 2;
    }
    if (snork && !menu && !air) { if (t > tS) tS = breathe(t); }
    else tS = max(tS, t + 1.2); // (the first breath a moment after you go under)
    // dolphins: only within 150 m of the nearest, from its side (each a little to either side of it), the louder the
    // nearer, as the whale's song (above the water: their bus, UW). Talking more when they come for the sardines and hunt
    // (a whistle every 0.4-1.2 s, sometimes two together, clicks every 1.5-4 s), less going back, little on patrol
    // (a whistle every 2-6 s, clicks every 6-14 s); each charge ends in a buzz
    const dn = F[DLD] < 150 ? pow(1 - F[DLD] / 150, 1.3) : 0, st = F[DLS], hunt = st === 2 || st === 3;
    if (F[DLA] !== nDa) { if (dn > 0) buzz(t, dn, F[DLPN] * 0.8); nDa = F[DLA]; }
    if (dn > 0) {
      const pan = () => clamp(F[DLPN] * 0.8 + rr(-0.3, 0.3), -1, 1);
      if (t > tDw) { whistle(t, dn, pan()); if (hunt && rnd() < 0.3) whistle(t + rr(0.1, 0.4), dn * 0.83, pan()); tDw = t + (hunt ? rr(0.4, 1.2) : st === 4 ? rr(1, 3) : rr(2, 6)); }
      if (t > tDc) { clickTrain(t, dn, pan()); tDc = t + (hunt ? rr(1.5, 4) : rr(6, 14)); }
    } else { tDw = max(tDw, t); tDc = max(tDc, t + rr(0, 3)); }
  };
}
// called on every click / key / touch: builds the graph once and resumes it when the browser allows
function sound() {
  if (!AC) { AC = new AudioContext({ latencyHint: 'playback' }); setInterval(mkSound(AC), 100); }
  if (AC.state === 'suspended' && !document.hidden) AC.resume();
}
const mute = () => { muted = !muted; OUT.gain.setTargetAtTime(muted ? 0 : VOL, AC.currentTime, 0.08); };
document.addEventListener('visibilitychange', () => { if (AC) document.hidden ? AC.suspend() : AC.resume(); });
