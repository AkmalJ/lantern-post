// LANTERN POST — audio.js : theme song, engine, wind, ring whoosh, chimes.
// Mute = master gain exactly 0 (short ramp, then pinned to 0).
// v56 theme: slow dawn progression Cmaj7 -> Am7 -> Fmaj7 -> G6, warm
// detuned pad + soft pentatonic melody through a gentle feedback delay,
// scheduled with lookahead so timing never drifts with setInterval jitter.
LP.Audio = (() => {
  let ctx = null, master, musicBus, delaySend, engineOsc, engineGain,
      windGain, windFilter, noiseBuf = null, muted = false;
  let barTimer = null, nextBar = 0, barI = 0;
  const BAR = 3.6; // seconds per chord — unhurried dawn-mail pace
  // chord tones (Hz) + a melody note per bar, all C-major pentatonic-safe
  const CHORDS = [
    { pad: [130.81, 196.00, 246.94, 329.63], mel: [523.25, 659.25] }, // Cmaj7
    { pad: [110.00, 164.81, 261.63, 329.63], mel: [440.00, 523.25] }, // Am7
    { pad: [87.31, 174.61, 220.00, 329.63], mel: [349.23, 440.00] },  // Fmaj7
    { pad: [98.00, 146.83, 246.94, 329.63], mel: [392.00, 587.33] },  // G6
  ];

  function ensure() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9;
    // gentle compressor glue so pad+engine+wind never clip harshly
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.knee.value = 18; comp.ratio.value = 4;
    comp.attack.value = 0.01; comp.release.value = 0.24;
    master.connect(comp); comp.connect(ctx.destination);

    // music bus with soft dotted delay (echo of the lantern bells)
    musicBus = ctx.createGain(); musicBus.gain.value = 0.9; musicBus.connect(master);
    const delay = ctx.createDelay(1.5); delay.delayTime.value = 0.42;
    const fb = ctx.createGain(); fb.gain.value = 0.32;
    const dampF = ctx.createBiquadFilter(); dampF.type = "lowpass"; dampF.frequency.value = 1800;
    delaySend = ctx.createGain(); delaySend.gain.value = 0.35;
    delaySend.connect(delay); delay.connect(dampF); dampF.connect(fb); fb.connect(delay);
    const wet = ctx.createGain(); wet.gain.value = 0.5;
    delay.connect(wet); wet.connect(musicBus);

    // engine: two detuned saws through lowpass
    engineOsc = ctx.createOscillator(); engineOsc.type = "sawtooth"; engineOsc.frequency.value = 62;
    const o2 = ctx.createOscillator(); o2.type = "square"; o2.frequency.value = 31;
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 420; lp.Q.value = 2;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(lp); o2.connect(lp); lp.connect(engineGain); engineGain.connect(master);
    engineOsc.start(); o2.start(); engineOsc._sub = o2; engineOsc._lp = lp;

    // shared noise buffer (wind loop + ring whoosh)
    const len = ctx.sampleRate * 2;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    windFilter = ctx.createBiquadFilter(); windFilter.type = "bandpass";
    windFilter.frequency.value = 600; windFilter.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    src.connect(windFilter); windFilter.connect(windGain); windGain.connect(master); src.start();

    // theme scheduler: lookahead, bars land on the audio clock
    nextBar = ctx.currentTime + 0.15; barI = 0;
    barTimer = setInterval(() => {
      if (!ctx) return;
      while (nextBar < ctx.currentTime + 0.6) {
        if (!muted) playBar(barI, nextBar);
        nextBar += BAR; barI++;
      }
    }, 200);
  }

  function padNote(freq, t0, dur, vol) {
    for (const det of [-4, 4]) { // slow chorus shimmer
      const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
      o.type = "triangle"; o.frequency.value = freq; o.detune.value = det;
      f.type = "lowpass"; f.frequency.value = 900;
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + dur * 0.35);
      g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
      o.connect(f); f.connect(g); g.connect(musicBus);
      o.start(t0); o.stop(t0 + dur + 0.1);
    }
  }
  function bell(freq, t0, vol, dur) {
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine"; o.frequency.value = freq;
    o2.type = "sine"; o2.frequency.value = freq * 2.76; // lantern-bell partial
    const g2 = ctx.createGain(); g2.gain.value = 0.18;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); o2.connect(g2); g2.connect(g);
    g.connect(musicBus); g.connect(delaySend);
    o.start(t0); o2.start(t0); o.stop(t0 + dur + 0.1); o2.stop(t0 + dur + 0.1);
  }
  function playBar(i, t0) {
    const ch = CHORDS[i % CHORDS.length];
    ch.pad.forEach((f, k) => padNote(f, t0 + k * 0.06, BAR + 0.9, k === 0 ? 0.050 : 0.034));
    bell(ch.mel[0], t0 + 0.45, 0.055, 2.6);
    bell(ch.mel[1], t0 + BAR * 0.58, 0.042, 2.2);
    if (i % 4 === 3) bell(ch.mel[0] * 2, t0 + BAR * 0.82, 0.026, 1.8); // turnaround sparkle
  }

  function pluck(freq, vol, dur) {
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine"; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.1);
  }

  // Passing a lantern ring: air whoosh sweeping past + bell arpeggio.
  // Dead centre gets the full rising figure; a clip gets a dull scrape.
  function ring(centre) {
    ensure(); if (!ctx) return;
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    src.playbackRate.value = 1.7;
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 1.1;
    bp.frequency.setValueAtTime(420, t0);
    bp.frequency.exponentialRampToValueAtTime(centre ? 2400 : 1100, t0 + 0.22);
    bp.frequency.exponentialRampToValueAtTime(500, t0 + 0.55);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(centre ? 0.20 : 0.13, t0 + 0.16);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.65);
    src.connect(bp); bp.connect(g); g.connect(master);
    src.start(t0, Math.random() * 1.2); src.stop(t0 + 0.7);
    if (centre) [659.25, 783.99, 1046.50, 1318.51].forEach((f, i) =>
      bell(f, t0 + 0.05 + i * 0.09, 0.075 - i * 0.01, 1.6));
    else [523.25, 783.99].forEach((f, i) => bell(f, t0 + 0.05 + i * 0.11, 0.06, 1.3));
  }

  function update(throttle, speed, flying) {
    if (!ctx) return;
    const t = ctx.currentTime;
    engineOsc.frequency.setTargetAtTime(52 + throttle * 95, t, 0.08);
    engineOsc._sub.frequency.setTargetAtTime(26 + throttle * 47, t, 0.08);
    engineOsc._lp.frequency.setTargetAtTime(300 + throttle * 700, t, 0.1);
    engineGain.gain.setTargetAtTime(flying ? 0.05 + throttle * 0.075 : 0.012, t, 0.15);
    windGain.gain.setTargetAtTime(Math.min(0.16, speed / 900), t, 0.2);
    windFilter.frequency.setTargetAtTime(380 + speed * 5, t, 0.2);
  }
  function chime(good) { ensure(); if (!ctx) return;
    if (good) { bell(880, ctx.currentTime, 0.10, 1.2); bell(1318.51, ctx.currentTime + 0.11, 0.08, 1.4); }
    else pluck(220, 0.14, 1.0); }
  function thud() { ensure(); if (!ctx) return; pluck(64, 0.3, 0.5); pluck(96, 0.18, 0.35); }
  function drop() { ensure(); if (!ctx) return; pluck(660, 0.08, 0.5); setTimeout(() => pluck(440, 0.08, 0.7), 130); }
  function setMuted(m) {
    muted = m;
    if (master && ctx) {
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(master.gain.value, t);
      master.gain.linearRampToValueAtTime(m ? 0 : 0.9, t + 0.06); // no click
      if (m) master.gain.setValueAtTime(0, t + 0.07);             // exactly 0
    }
    return muted;
  }
  return { ensure, update, chime, ring, thud, drop, setMuted,
    get muted() { return muted; }, get ctx() { return ctx; }, get master() { return master; },
    get masterGain() { return master ? master.gain.value : (muted ? 0 : 0.9); } };
})();
