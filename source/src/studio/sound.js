// ---------------------------------------------------------------- the sound editor (studio.html only)
// Every sound's settings (SNDP, audio.js) as sliders, with buttons to play each sound; the game itself uses the same
// values, so what you set here is what you hear in the scene too. Copy gives the changed (or all) values to paste back
// into audio.js (or to an LLM). Changed values show in yellow; ↺ puts one back.
{
  const $ = (id) => document.getElementById(id);
  const P = SX.tab('sound', 'Sound editor');
  P.innerHTML = `
<div class="bar"><button class="b" id="sd-uw">Listening: above the water</button><button class="b" id="sd-rep">Repeat: off</button><button class="b" id="sd-cpc">Copy changed values</button><button class="b" id="sd-cpa">Copy all values</button><button class="b" id="sd-rsa">Reset all</button></div>
<div class="scroll" id="sd-body"></div>
<div style="padding:6px 12px;border-top:1px solid #1d3442;font-size:12px;color:#9cf0a8" id="sd-msg">Play any sound; changed values show in yellow.</div>`;
  const css = document.createElement('style');
  css.textContent = `#sd-body section{background:#04202b;border:1px solid #7ff3ff2a;border-radius:8px;padding:8px 10px;margin-bottom:10px}
#sd-body h2{font-size:13px;margin:0 0 4px;display:flex;justify-content:space-between;gap:6px;align-items:center}
#sd-body label{display:grid;grid-template-columns:150px 1fr 64px 22px;gap:6px;align-items:center;font-size:12px;padding:1px 0}
#sd-body label.ch span{color:#ffd27a}#sd-body label button{padding:0 5px;font-size:11px;background:#173445;color:#e6f4fb;border:1px solid #2f5d75;border-radius:3px;cursor:pointer}
#sd-body .play{background:#0d5a3a!important}`;
  document.head.append(css);
  const DEF = JSON.parse(JSON.stringify(SNDP));
  let uwOn = false, repOn = false, last = null;
  const T = () => SNDT.ac.currentTime + 0.03;
  const ready = () => { sound(); return !!SNDT; };
  const PLAY = {
    splashSmall: [['Dive in (small)', () => SPL.snd(true, 1, 0, uwOn)]],
    splashBig: [['Big landing (flat)', () => SPL.snd(true, 1, 0.9, uwOn)]],
    splashExit: [['Breaking out', () => SPL.snd(false, 1, 0, uwOn)]],
    splashUnder: [['Small, heard under', () => SPL.snd(true, 1, 0, true)], ['Big, heard under', () => SPL.snd(true, 1, 0.9, true)], ['Breaking out, under', () => SPL.snd(false, 1, 0, true)]],
    crossing: [['Going under', () => SNDT.splash(T(), true)], ['Coming out', () => SNDT.splash(T(), false)]],
    bubbling: [['Bubbling', () => SNDT.bubbling(T())]],
    whale: [['A phrase (close by)', () => SNDT.whalePhrase(T(), 1, 0)], ['A phrase (200 m off)', () => SNDT.whalePhrase(T(), 0.5, 0)]],
    dolphinWhistle: [['A whistle', () => SNDT.whistle(T(), 1, 0)], ['Three', () => { for (let k = 0; k < 3; k++) SNDT.whistle(T() + k * 0.5, 1, k - 1); }]],
    dolphinClicks: [['Click train', () => SNDT.clickTrain(T(), 1, 0)], ['Buzz (a charge)', () => SNDT.buzz(T(), 1, 0)]],
    breath: [['A breath', () => SNDT.breathe(T())]],
    torch: [['On', () => SNDT.tick(true)], ['Off', () => SNDT.tick(false)]],
  };
  const NOTE = { splashSmall: 'A dolphin diving back in after a leap or a porpoising hop (heard above the water, unless Listening is set to under).',
    splashBig: 'A dolphin landing flat: on its side after a spin leap, on its back after a tail-over-head.',
    splashExit: 'A dolphin breaking out of the water into a leap.', splashUnder: 'How the three splashes change when you hear them from under the water.',
    crossing: 'Your own splash as you go through the surface, and the bubbles after it.', bubbling: 'The little low bubbling while you are under.',
    whale: 'The humpback song (heard from under the water).', dolphinWhistle: 'Dolphin whistles (heard from under the water).',
    dolphinClicks: 'Dolphin clicks, and the buzz that ends each charge at the sardines.', breath: 'Scuba: breathing through a regulator.', torch: 'The torch switch.' };
  const fmt = (v) => (Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : Math.abs(v) >= 1 ? v.toFixed(2) : v.toFixed(3));
  const play = (f) => { if (!ready()) { $('sd-msg').textContent = 'Sound is starting: click again.'; return; } last = f; f(); };
  const body = $('sd-body');
  for (const g in SNDP) {
    const s = document.createElement('section'), h = document.createElement('h2');
    h.textContent = g; const rs = document.createElement('button'); rs.className = 'b'; rs.textContent = 'Reset'; h.append(rs); s.append(h);
    const p = document.createElement('p'); p.className = 'n'; p.textContent = NOTE[g] || ''; s.append(p);
    const bb = document.createElement('div');
    for (const [name, f] of PLAY[g] || []) { const b = document.createElement('button'); b.className = 'b play'; b.textContent = '▶ ' + name; b.onclick = () => { b.blur(); play(f); }; bb.append(b); }
    s.append(bb);
    const rows = [];
    for (const k in SNDP[g]) {
      const [, lo, hi, what] = SNDP[g][k], lg = lo > 0 && hi / lo >= 20;
      const l = document.createElement('label'), sp = document.createElement('span'); sp.textContent = what; sp.title = k;
      const r = document.createElement('input'); r.type = 'range'; r.min = 0; r.max = 1000; r.step = 1;
      const n = document.createElement('input'); n.type = 'number'; n.step = 'any';
      const x = document.createElement('button'); x.textContent = '↺'; x.title = "back to the game's value";
      const toR = (v) => Math.round(1000 * (lg ? Math.log(v / lo) / Math.log(hi / lo) : (v - lo) / (hi - lo)));
      const fromR = (q) => (lg ? lo * Math.pow(hi / lo, q / 1000) : lo + (hi - lo) * q / 1000);
      const show = () => { const c = SNDP[g][k][0]; r.value = toR(c); n.value = fmt(c); l.className = Math.abs(c - DEF[g][k][0]) > 1e-9 ? 'ch' : ''; };
      const set = (c) => { SNDP[g][k][0] = Math.min(hi, Math.max(lo, c)); show(); };
      r.oninput = () => set(+fmt(fromR(+r.value))); n.onchange = () => set(+n.value); x.onclick = () => set(DEF[g][k][0]);
      l.append(sp, r, n, x); s.append(l); show(); rows.push(show);
    }
    rs.onclick = () => { for (const k in SNDP[g]) SNDP[g][k][0] = DEF[g][k][0]; rows.forEach((f) => f()); };
    body.append(s);
  }
  $('sd-uw').onclick = () => { uwOn = !uwOn; $('sd-uw').textContent = 'Listening: ' + (uwOn ? 'under the water' : 'above the water'); $('sd-uw').classList.toggle('on', uwOn); };
  $('sd-rep').onclick = () => { repOn = !repOn; $('sd-rep').textContent = 'Repeat: ' + (repOn ? 'every 5 s' : 'off'); $('sd-rep').classList.toggle('on', repOn); };
  setInterval(() => { if (repOn && last && SNDT && SX.cur() === 'sound') last(); }, 5000);
  const out = (all) => { const o = {}; for (const g in SNDP) for (const k in SNDP[g]) if (all || Math.abs(SNDP[g][k][0] - DEF[g][k][0]) > 1e-9) (o[g] ||= {})[k] = SNDP[g][k][0]; return JSON.stringify(o, null, 1); };
  const copy = async (all) => { const t = out(all); try { await navigator.clipboard.writeText(t); $('sd-msg').textContent = 'Copied ' + (all ? 'all values' : 'the changed values') + ': paste them into audio.js (SNDP) or to the LLM.'; } catch { prompt('Copy these values:', t); } };
  $('sd-cpc').onclick = () => copy(false); $('sd-cpa').onclick = () => copy(true);
  $('sd-rsa').onclick = () => { if (!confirm("Back to the game's values for every sound?")) return; for (const g in SNDP) for (const k in SNDP[g]) SNDP[g][k][0] = DEF[g][k][0]; body.querySelectorAll('label').forEach((l) => l.className = ''); body.querySelectorAll('section').forEach((s) => s.querySelector('h2 button').click()); };
}
// the studio's tools are ready: open the last tab used (the editor the first time)
{ let t = 'editor'; try { t = localStorage.atollStudioTab || t; } catch {} SX.show(SX.T[t] ? t : 'editor'); }
