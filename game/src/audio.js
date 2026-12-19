'use strict';
/* LANTERN POST — procedural audio. A soft pentatonic pluck backsound,
   engine and wind tied to the flight model, and small honest SFX.
   Mute sets the master gain to exactly 0. */
LP.audio = {
  ctx: null, master: null, muted: false, started: false,
  engineOsc: null, engineGain: null, windGain: null, noteTimer: 0, noteIdx: 0,
  init: function () {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    var ctx = this.ctx = new AC();
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(ctx.destination);
    /* engine: two detuned saws through a lowpass */
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.connect(this.master);
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0; this.engineGain.connect(lp);
    this.engineOsc = ctx.createOscillator(); this.engineOsc.type = 'sawtooth'; this.engineOsc.frequency.value = 55;
    var osc2 = ctx.createOscillator(); osc2.type = 'square'; osc2.frequency.value = 28;
    var g2 = ctx.createGain(); g2.gain.value = 0.5;
    this.engineOsc.connect(this.engineGain); osc2.connect(g2); g2.connect(this.engineGain);
    this.engineOsc.start(); osc2.start();
    /* wind: filtered noise */
    var len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    var src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 0.6;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    src.connect(bp); bp.connect(this.windGain); this.windGain.connect(this.master);
    src.start();
    this.started = true;
  },
  setMuted: function (m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.9;
  },
  gainValue: function () { return this.master ? this.master.gain.value : (this.muted ? 0 : 0.9); },
  /* called each frame with flight state */
  update: function (dt, flying, throttle, speed01, gust) {
    if (!this.ctx) return;
    var t = this.ctx.currentTime;
    var eg = flying ? 0.028 + throttle * 0.05 : 0.008;
    this.engineGain.gain.setTargetAtTime(eg, t, 0.1);
    this.engineOsc.frequency.setTargetAtTime(48 + throttle * 62, t, 0.1);
    this.windGain.gain.setTargetAtTime(flying ? speed01 * 0.05 + gust * 0.03 : 0.004, t, 0.15);
    /* backsound: gentle gamelan-ish plucks, sparse enough to live with */
    this.noteTimer -= dt;
    if (this.noteTimer <= 0) {
      this.noteTimer = 0.62 + Math.random() * 0.5;
      var scale = [0, 2, 4, 7, 9, 12, 14, 16];
      var step = scale[(this.noteIdx * 3 + ((Math.random() * 3) | 0)) % scale.length];
      this.noteIdx++;
      this.pluck(220 * Math.pow(2, step / 12), 0.05);
      if (this.noteIdx % 4 === 0) this.pluck(110 * Math.pow(2, scale[this.noteIdx % 4] / 12), 0.035);
    }
  },
  pluck: function (freq, vol) {
    if (!this.ctx) return;
    var ctx = this.ctx, t = ctx.currentTime;
    var o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = freq;
    var o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = freq * 2.01;
    var g = ctx.createGain(), g2 = ctx.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
    g2.gain.setValueAtTime(vol * 0.35, t); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    o.connect(g); g.connect(this.master); o2.connect(g2); g2.connect(this.master);
    o.start(t); o2.start(t); o.stop(t + 1.5); o2.stop(t + 0.6);
  },
  tone: function (freq, dur, vol, type, slideTo) {
    if (!this.ctx) return;
    var ctx = this.ctx, t = ctx.currentTime;
    var o = ctx.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    var g = ctx.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  },
  click: function () { this.tone(840, 0.07, 0.05, 'triangle'); },
  stamp: function () { this.tone(180, 0.16, 0.16, 'sine', 70); this.tone(1200, 0.05, 0.03, 'square'); },
  gate: function () { this.pluck(660, 0.09); this.pluck(990, 0.07); },
  gateMiss: function () { this.tone(240, 0.3, 0.06, 'sine', 170); },
  drop: function () { this.tone(520, 0.45, 0.05, 'sine', 180); },
  delivered: function () { this.pluck(784, 0.09); this.pluck(1046, 0.08); },
  thud: function (hard) { this.tone(hard ? 90 : 130, 0.25, hard ? 0.22 : 0.12, 'sine', 45); },
  scrape: function () { this.tone(300, 0.2, 0.08, 'sawtooth', 120); },
  decision: function () { this.pluck(440, 0.08); this.pluck(554, 0.08); },
  fanfare: function () {
    var self = this, notes = [523, 659, 784, 1046];
    notes.forEach(function (f, i) { setTimeout(function () { self.pluck(f, 0.1); }, i * 140); });
  }
};
