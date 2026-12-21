/*
  sound.js - optional lake sounds, off until someone presses the button.

  Nothing is downloaded: the sound is made in the browser (Web Audio).
    - wind and water: soft random noise through slowly moving filters
    - crickets: a high tone pulsed in short chirps, louder at night
  window.LakeSound.set({ night: 0..1, inside: 0..1 }) follows the scene:
  "inside" muffles everything while the camera is in the lens.
*/
(function () {
  const btn = document.getElementById("sound");
  const AC = window.AudioContext || window.webkitAudioContext;
  const api = (window.LakeSound = { set() {} });
  if (!btn) return;
  if (!AC) { btn.hidden = true; return; }

  let ctx, master, muffle, crickets;
  let state = { night: 0, inside: 0 };

  function build() {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0;
    muffle = ctx.createBiquadFilter();
    muffle.type = "lowpass";
    muffle.connect(master).connect(ctx.destination);

    // Four seconds of brown noise, looped
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let v = 0;
    for (let i = 0; i < len; i++) { v = (v + (Math.random() * 2 - 1) * 0.02) / 1.02; d[i] = v * 3.2; }
    // Blend the ends so the loop has no click
    for (let i = 0; i < 4000; i++) d[len - 4000 + i] = d[len - 4000 + i] * (1 - i / 4000) + d[i] * (i / 4000);

    const layer = (type, freq, q, gain, rate, swing) => {
      const s = ctx.createBufferSource();
      s.buffer = buf; s.loop = true; s.loopStart = 4000 / ctx.sampleRate; s.loopEnd = 4;
      const f = ctx.createBiquadFilter();
      f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = gain;
      const lfo = ctx.createOscillator(), depth = ctx.createGain();
      lfo.frequency.value = rate; depth.gain.value = swing;
      lfo.connect(depth).connect(g.gain);
      s.connect(f).connect(g).connect(muffle);
      s.start(0, Math.random() * 3); lfo.start();
    };
    layer("lowpass", 420, 0.3, 0.5, 0.07, 0.22); // wind
    layer("bandpass", 900, 0.8, 0.34, 0.31, 0.24); // water on the bank

    crickets = ctx.createGain();
    crickets.gain.value = 0;
    crickets.connect(muffle);
    [[4350, 0.9, -0.6, 17], [4720, 0.63, 0.5, 21], [3980, 0.41, 0.1, 14]].forEach(([freq, every, side, trill]) => {
      const o = ctx.createOscillator(); o.frequency.value = freq;
      const pulse = ctx.createGain(); pulse.gain.value = 0;
      const am = ctx.createOscillator(), amG = ctx.createGain();
      am.frequency.value = trill; amG.gain.value = 0.5; am.connect(amG).connect(pulse.gain);
      const chirp = ctx.createGain(); chirp.gain.value = 0;
      const gate = ctx.createOscillator(), gateG = ctx.createGain();
      gate.frequency.value = every; gateG.gain.value = 0.035; gate.connect(gateG).connect(chirp.gain);
      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
      if (pan.pan) pan.pan.value = side;
      o.connect(pulse).connect(chirp).connect(pan).connect(crickets);
      o.start(); am.start(); gate.start();
    });
  }

  function apply() {
    if (!ctx) return;
    const t = ctx.currentTime;
    crickets.gain.setTargetAtTime(0.12 + state.night * 0.88, t, 0.8);
    muffle.frequency.setTargetAtTime(state.inside > 0.5 ? 480 : 12000, t, 0.35);
  }
  api.set = (s) => {
    const next = { ...state, ...s };
    if (Math.abs(next.night - state.night) < 0.02 && next.inside > 0.5 === state.inside > 0.5) return;
    state = next;
    apply();
  };

  let on = false;
  const fade = () => ctx && master.gain.setTargetAtTime(on && !document.hidden ? 0.8 : 0, ctx.currentTime, 0.5);
  btn.onclick = () => {
    on = !on;
    if (!ctx) { build(); apply(); }
    if (on) ctx.resume();
    btn.setAttribute("aria-pressed", String(on));
    fade();
  };
  document.addEventListener("visibilitychange", fade);
})();
