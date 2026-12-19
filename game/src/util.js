'use strict';
/* LANTERN POST — small shared helpers: math, seeded randomness, colour. */
var LP = window.LP = {};
LP.clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
LP.lerp = function (a, b, t) { return a + (b - a) * t; };
LP.smooth = function (a, b, v) { var t = LP.clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
LP.deg = function (r) { return r * 180 / Math.PI; };
LP.rad = function (d) { return d * Math.PI / 180; };
LP.wrapAngle = function (a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
LP.fmtTime = function (s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); };
LP.pad = function (n, w) { n = String(Math.floor(Math.abs(n))); while (n.length < w) n = '0' + n; return n; };
/* Deterministic RNG so the valley is the same every visit. */
LP.makeRng = function (seed) {
  var s = seed >>> 0;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
};
/* Value noise with smooth interpolation, used for ridged mountains. */
LP.hash2 = function (x, y) {
  var n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
LP.noise2 = function (x, y) {
  var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  var a = LP.hash2(xi, yi), b = LP.hash2(xi + 1, yi), c = LP.hash2(xi, yi + 1), d = LP.hash2(xi + 1, yi + 1);
  return LP.lerp(LP.lerp(a, b, u), LP.lerp(c, d, u), v);
};
LP.fbm = function (x, y, oct) {
  var sum = 0, amp = 0.5, f = 1, norm = 0;
  for (var i = 0; i < oct; i++) { sum += amp * LP.noise2(x * f, y * f); norm += amp; amp *= 0.5; f *= 2.03; }
  return sum / norm;
};
/* Colours are [r,g,b] 0..255 in data; the GL layer normalises. */
LP.mixCol = function (a, b, t) {
  return [LP.lerp(a[0], b[0], t), LP.lerp(a[1], b[1], t), LP.lerp(a[2], b[2], t)];
};
LP.scaleCol = function (a, k) { return [a[0] * k, a[1] * k, a[2] * k]; };
LP.css = function (c, a) {
  return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + (a === undefined ? 1 : a) + ')';
};
