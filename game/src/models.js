'use strict';
/* LANTERN POST — dynamic models rebuilt each frame: the mail plane
   (cream/red high-wing with prop blur), structural double-ring lantern
   gates, falling pouches, wind ribbons, and the garage showcase set. */
LP.buildPlane = function (M, xf, def, opts) {
  opts = opts || {};
  var main = def.main, accent = def.accent, dark = def.dark;
  var glass = [38, 84, 96];
  /* fuselage: tapered tubes nose to tail */
  M.tube(xf, [0, 0, 15], [0, 0.4, 2], 1.5, 3.6, 9, main, 0, 1, true);
  M.tube(xf, [0, 0.4, 2], [0, 0.6, -7], 3.6, 3.9, 9, main);
  M.tube(xf, [0, 0.6, -7], [0, 0.9, -12.5], 3.9, 3.1, 9, accent);          /* cowl */
  M.tube(xf, [0, 0.9, -12.5], [0, 1, -14.2], 3.1, 1.5, 9, LP.scaleCol(accent, 0.82), 0, 1, true);
  /* cheatline stripe along the cabin */
  M.tube(xf, [0, -0.7, 12], [0, -0.4, -6.8], 2.15, 3.95, 9, accent);
  M.tube(xf, [0, 0.9, 12], [0, 1.2, -6.8], 1.9, 3.7, 9, main);
  /* cabin glasshouse */
  M.box(xf, 0, 3.9, -2.5, 5.6, 3.4, 9.5, glass, 0.18);
  M.box(xf, 0, 5.7, -2.5, 6.1, 0.7, 10.2, main);
  [-2.85, 2.85].forEach(function (px) { M.box(xf, px, 3.9, -2.5, 0.5, 3.4, 9.5, accent); });
  M.box(xf, 0, 4.1, -7.4, 5.2, 3.2, 0.6, LP.scaleCol(glass, 1.25), 0.22);   /* windshield */
  /* high wing with accent tips + flaps/ailerons */
  var flapDroop = opts.flaps ? 1.5 : 0;
  M.box(xf, 0, 6.3, -2.2, 39, 1.05, 7.6, main);
  [-16.8, 16.8].forEach(function (wx) { M.box(xf, wx, 6.32, -2.2, 5.6, 1.12, 7.7, accent); });
  [-9.5, 9.5].forEach(function (wx) {
    M.box(xf, wx, 6.05 - flapDroop * 0.55, 2.6, 12.5, 0.6, 2.6, LP.scaleCol(main, 0.92));
  });
  M.box(xf, 0, 6.9, -2.2, 8, 0.5, 5.4, accent);                              /* centre section */
  /* wing struts */
  [-1, 1].forEach(function (s) {
    M.tube(xf, [s * 2.6, -2.2, -4.6], [s * 13.5, 5.9, -4.2], 0.42, 0.42, 5, dark);
    M.tube(xf, [s * 2.6, -2.2, 0.6], [s * 13.5, 5.9, 0.2], 0.42, 0.42, 5, dark);
  });
  /* tail: fin, rudder, stabiliser, elevators */
  M.box(xf, 0, 4.6, 13.2, 0.85, 7.6, 5.6, accent);
  M.box(xf, 0, 7.6, 13.4, 0.95, 1.7, 5.2, main);
  M.box(xf, 0, 3.4, 15.1, 0.7, 5.4, 1.9, LP.scaleCol(accent, 0.85));
  M.box(xf, 0, 1.7, 13.6, 15.5, 0.75, 4.6, main);
  [-6.4, 6.4].forEach(function (wx) { M.box(xf, wx, 1.72, 13.6, 3, 0.82, 4.7, accent); });
  /* prop: spinner, two blades, translucent blur disc */
  var pa = opts.propAngle || 0;
  M.tube(xf, [0, 1, -14.2], [0, 1, -16.1], 1.25, 0.35, 8, dark, 0, 1, true);
  var bx = Math.cos(pa) * 8.6, by = Math.sin(pa) * 8.6;
  M.tube(xf, [-bx, 1 - by, -15.2], [bx, 1 + by, -15.2], 0.85, 0.85, 5, [52, 40, 34]);
  M.sphere(xf, bx, 1 + by, -15.2, 1.15, accent, 0, 1, 1, 6);
  M.sphere(xf, -bx, 1 - by, -15.2, 1.15, accent, 0, 1, 1, 6);
  var discXf = { o: xf.o, m: xf.m };
  /* blur disc drawn as a thin ring band facing forward */
  for (var i = 0; i < 22; i++) {
    var a0 = i / 22 * Math.PI * 2, a1 = (i + 1) / 22 * Math.PI * 2;
    M.quad(discXf,
      [Math.cos(a0) * 2.2, 1 + Math.sin(a0) * 2.2, -15.25],
      [Math.cos(a1) * 2.2, 1 + Math.sin(a1) * 2.2, -15.25],
      [Math.cos(a1) * 9.3, 1 + Math.sin(a1) * 9.3, -15.25],
      [Math.cos(a0) * 9.3, 1 + Math.sin(a0) * 9.3, -15.25],
      [70, 58, 50], 0, opts.propBlur === undefined ? 0.16 : opts.propBlur);
  }
  /* exhaust + intake + nav lights */
  M.tube(xf, [2.4, -1.6, -11], [3.1, -2.6, -8.6], 0.55, 0.45, 5, [60, 54, 50]);
  M.sphere(xf, -19.6, 6.3, -2.2, 0.85, [255, 60, 48], 0.95, 1, 1, 6);
  M.sphere(xf, 19.6, 6.3, -2.2, 0.85, [70, 255, 130], 0.95, 1, 1, 6);
  M.sphere(xf, 0, 8.6, 13.4, 0.7, [255, 240, 210], 0.9, 1, 1, 6);
  /* landing gear: legs, fairings, wheels (or floats for the Heron) */
  if (def.name === 'Sungai Heron') {
    [-4.6, 4.6].forEach(function (gx) {
      M.tube(xf, [gx, -6.4, -11], [gx, -6.4, 7], 1.9, 1.5, 7, accent, 0, 1, true);
      M.tube(xf, [gx * 0.55, -2.6, -6], [gx, -5.6, -6], 0.45, 0.45, 5, dark);
      M.tube(xf, [gx * 0.55, -2.6, 3], [gx, -5.6, 3], 0.45, 0.45, 5, dark);
    });
  } else {
    [-4.4, 4.4].forEach(function (gx) {
      M.tube(xf, [gx * 0.5, -2.4, -5.4], [gx, -6.6, -5.4], 0.55, 0.55, 5, dark);
      M.tube(xf, [gx * 0.5, -2.4, -1.6], [gx, -6.6, -5.4], 0.45, 0.45, 5, dark);
      M.box(xf, gx, -5.2, -5.4, 1.5, 3.6, 4.6, accent);                     /* wheel spat */
      M.tube(xf, [gx - 1, -7.3, -5.4], [gx + 1, -7.3, -5.4], 2.15, 2.15, 10, [34, 34, 38], 0, 1, true);
      M.tube(xf, [gx - 1.05, -7.3, -5.4], [gx + 1.05, -7.3, -5.4], 0.95, 0.95, 8, [196, 190, 178]);
    });
    M.tube(xf, [0, -0.6, 13.8], [0, -3.4, 14.6], 0.4, 0.4, 5, dark);
    M.tube(xf, [-0.7, -3.9, 14.7], [0.7, -3.9, 14.7], 1.15, 1.15, 8, [34, 34, 38], 0, 1, true);
  }
  /* mail sacks strapped behind the cabin */
  if (opts.pouches) {
    for (var p = 0; p < opts.pouches; p++) {
      M.sphere(xf, (p - 0.5) * 3.4, 3.1, 5.6, 2.15, [196, 160, 104], 0, 1, 0.9, 8);
      M.box(xf, (p - 0.5) * 3.4, 4.6, 5.6, 1.1, 1.2, 1.1, [150, 110, 66]);
    }
  }
};

/* Structural lantern gate: bamboo double ring, spokes, cables, paper
   lanterns all round, top banner and tassels. state: next/passed/missed/todo */
LP.buildGate = function (M, gate, time, state, dim) {
  var xf = LP.xform([gate.x, gate.y, gate.z], -gate.heading, 0, 0, 1);
  var R = 82, bamboo = [150, 112, 66], bambooDark = [112, 82, 48];
  var glow = state === 'next' ? 0.95 : state === 'passed' ? 0.35 : state === 'missed' ? 0.05 : 0.62;
  if (dim) glow *= 0.35;
  var lanternCols = state === 'passed' ? [[120, 220, 190], [150, 235, 205]]
    : state === 'missed' ? [[120, 118, 112], [105, 104, 100]]
    : [[255, 186, 92], [255, 128, 76]];
  var pulse = state === 'next' ? 1 + Math.sin(time * 3.2) * 0.05 : 1;
  var seg = 30, i, a0, a1;
  for (i = 0; i < seg; i++) {
    a0 = i / seg * Math.PI * 2; a1 = (i + 1) / seg * Math.PI * 2;
    var p = function (r, a, zz) { return [Math.cos(a) * r * pulse, Math.sin(a) * r * pulse, zz]; };
    M.tube(xf, p(R, a0, 0), p(R, a1, 0), 2.5, 2.5, 5, bamboo);
    M.tube(xf, p(R - 13, a0, 0), p(R - 13, a1, 0), 1.7, 1.7, 5, bambooDark);
    if (i % 3 === 0) M.tube(xf, p(R - 13, a0, 0), p(R, a0, 0), 0.8, 0.8, 4, bambooDark);
    if (i % 5 === 0) M.tube(xf, p(R, a0, 0), p(R, a0, 9), 0.55, 0.55, 4, [90, 70, 50]);
  }
  /* hanging lanterns around the ring, swaying gently */
  for (i = 0; i < 18; i++) {
    var a = i / 18 * Math.PI * 2 + 0.17;
    var sway = Math.sin(time * 1.7 + i * 1.3) * 1.6;
    var lx = Math.cos(a) * (R - 6.5), ly = Math.sin(a) * (R - 6.5);
    M.tube(xf, [lx, ly, 0], [lx + sway * 0.4, ly - 4.5, 0], 0.4, 0.4, 4, [90, 70, 50]);
    var lc = lanternCols[i % 2];
    M.sphere(xf, lx + sway, ly - 9.5, 0, 4.6, lc, glow, 1, 1.18, 9);
    M.box(xf, lx + sway, ly - 4.6, 0, 3.4, 1.3, 3.4, [120, 84, 48]);
    M.tube(xf, [lx + sway, ly - 15, 0], [lx + sway, ly - 19.5, 0], 0.9, 0.25, 5, [196, 64, 48], glow * 0.4);
  }
  /* top banner with gate number colour block + side pennants */
  M.box(xf, 0, R + 9, 0, 34, 11, 1.6, state === 'next' ? [176, 52, 44] : [120, 88, 60], glow * 0.35);
  M.box(xf, 0, R + 9, 1, 30, 7.5, 0.7, [246, 234, 204], glow * 0.3);
  [-1, 1].forEach(function (s) {
    M.tri(xf, [s * R, 6, 0], [s * (R + 17), 0, 0], [s * R, -7, 0], [196, 64, 48], glow * 0.4);
  });
  /* soft halo behind the next gate so it reads at a glance */
  if (state === 'next') {
    for (i = 0; i < 26; i++) {
      a0 = i / 26 * Math.PI * 2; a1 = (i + 1) / 26 * Math.PI * 2;
      M.quad(xf,
        [Math.cos(a0) * 58, Math.sin(a0) * 58, -3], [Math.cos(a1) * 58, Math.sin(a1) * 58, -3],
        [Math.cos(a1) * 88, Math.sin(a1) * 88, -3], [Math.cos(a0) * 88, Math.sin(a0) * 88, -3],
        [255, 190, 100], 0.4, 0.13 + Math.sin(time * 3.2) * 0.04);
    }
  }
};

/* Wind ribbons: translucent streamers showing the gust field. */
LP.buildWindRibbons = function (M, plane, windKt, time) {
  if (windKt < 2) return;
  var dir = LP.S.windDirSign || 1;
  for (var r = 0; r < 3; r++) {
    var baseZ = plane.z - 120 - r * 130, baseY = plane.y + 14 - r * 9;
    var prev = null;
    for (var s = 0; s <= 10; s++) {
      var t = s / 10;
      var px = plane.x - dir * 190 + t * dir * 380;
      var py = baseY + Math.sin(t * 9 - time * 4.5 + r * 2) * 7;
      var pz = baseZ + Math.sin(t * 5 + r) * 26;
      if (prev) {
        M.quad(LP.XF_IDENTITY, prev, [px, py, pz], [px, py - 2.6, pz], [prev[0], prev[1] - 2.6, prev[2]],
          [240, 248, 250], 0.2, 0.09);
      }
      prev = [px, py, pz];
    }
  }
};

/* Garage showcase set: deep-teal backdrop, halo, banner, plinth drum,
   glossy floor with light pool, spot cones, rope barrier, red carpet. */
LP.buildShowroom = function (M, def, time) {
  var I = LP.XF_IDENTITY;
  var teal = [16, 52, 56], tealDark = [10, 36, 40], brass = [196, 156, 84];
  /* backdrop wall with panel seams + tall glowing windows */
  M.box(I, 0, 60, 95, 460, 190, 8, tealDark);
  for (var px = -180; px <= 180; px += 60) M.box(I, px, 60, 90.5, 2.2, 190, 1.4, teal);
  [-150, -52, 52, 150].forEach(function (wx) {
    M.box(I, wx, 96, 90, 40, 92, 1.6, [158, 190, 186], 0.38);
    M.box(I, wx, 96, 89, 3, 92, 1, tealDark);
    M.box(I, wx, 96, 89, 40, 3, 1, tealDark);
  });
  /* warm halo + accent glow behind the hero */
  M.disc(LP.xform([0, 42, 88], 0, Math.PI / 2, 0, 1), 0, 0, 0, 64, [255, 206, 140], 0.45, 0.22, 30);
  M.disc(LP.xform([0, 42, 87], 0, Math.PI / 2, 0, 1), 0, 0, 0, 44, def.accent, 0.4, 0.2, 28);
  /* accent banner with lantern emblem */
  M.box(I, 0, 128, 88, 210, 30, 2.4, def.accent, 0.22);
  M.box(I, 0, 128, 86.6, 196, 20, 1, LP.scaleCol(def.accent, 1.18), 0.25);
  M.sphere(I, 0, 128, 84.5, 9.5, [255, 196, 104], 0.9, 1, 1.2, 11);
  M.box(I, 0, 140.5, 84.5, 7, 2.2, 7, brass);
  M.tube(I, [0, 116, 84.5], [0, 110, 84.5], 1.6, 0.5, 6, [196, 64, 48], 0.4);
  /* side walls + ceiling beams + hanging lanterns */
  M.box(I, -228, 60, 0, 8, 190, 300, tealDark);
  M.box(I, 228, 60, 0, 8, 190, 300, tealDark);
  for (var bz = -90; bz <= 80; bz += 56) M.box(I, 0, 148, bz, 460, 7, 10, [26, 40, 40]);
  for (var lx = -160; lx <= 160; lx += 64) {
    var sway = Math.sin(time * 1.3 + lx) * 2.2;
    M.tube(I, [lx, 145, 30], [lx + sway, 122, 30], 0.5, 0.5, 4, [60, 52, 44]);
    M.sphere(I, lx + sway, 115, 30, 6.4, [255, 192, 100], 0.9, 1, 1.2, 10);
  }
  /* glossy dark floor + light pool + reflection streaks */
  M.box(I, 0, -3.2, 0, 470, 6, 330, [22, 34, 36]);
  M.disc(I, 0, 0.15, 6, 128, [255, 224, 170], 0.28, 0.14, 34);
  for (var s = 0; s < 7; s++) {
    M.box(I, -84 + s * 28, 0.22, -58 + (s % 3) * 16, 7, 0.3, 74, [190, 220, 218], 0.2, 0.13);
  }
  /* plinth drum: brass rim, pale top, glowing accent ring, rim ticks */
  M.tube(I, [0, 0, 6], [0, 9, 6], 74, 70, 30, [58, 48, 38], 0, 1, false);
  M.disc(I, 0, 9.15, 6, 70, [212, 200, 176], 0.05, 1, 34);
  M.ringFlat(I, 0, 9.3, 6, 61, 66, def.accent, 0.55, 1, 40);
  M.ringFlat(I, 0, 4.5, 6, 72.5, 74.5, brass, 0.25, 1, 40);
  for (var t = 0; t < 24; t++) {
    var ta = t / 24 * Math.PI * 2;
    M.box(I, Math.cos(ta) * 71, 7.6, 6 + Math.sin(ta) * 71, 2.2, 2.6, 2.2, brass, 0.3);
  }
  /* red carpet to the plinth */
  M.box(I, 0, 0.35, -104, 44, 0.7, 96, [148, 40, 42]);
  M.box(I, 0, 0.5, -104, 36, 0.4, 96, [168, 50, 50]);
  /* rope barrier: brass posts, sagging red ropes */
  var posts = [];
  for (var a = -2; a <= 2; a++) posts.push([a * 52, -66 - Math.abs(a) * -7]);
  posts.forEach(function (p) {
    M.tube(I, [p[0], 0, p[1]], [p[0], 21, p[1]], 1.5, 1.2, 7, brass, 0.2);
    M.sphere(I, p[0], 22.6, p[1], 2.6, brass, 0.35, 1, 1, 8);
    M.disc(I, p[0], 0.5, p[1], 6, brass, 0.15, 1, 12);
  });
  for (var rp = 0; rp < posts.length - 1; rp++) {
    var p0 = posts[rp], p1 = posts[rp + 1], prev = null;
    for (var rs = 0; rs <= 8; rs++) {
      var rt = rs / 8;
      var cur = [LP.lerp(p0[0], p1[0], rt), 20.4 - Math.sin(rt * Math.PI) * 5.2, LP.lerp(p0[1], p1[1], rt)];
      if (prev) M.tube(I, prev, cur, 1.15, 1.15, 5, [172, 44, 46], 0.12);
      prev = cur;
    }
  }
  /* three spot cones onto the plinth */
  [[-95, 146, -52], [0, 152, -78], [95, 146, -52]].forEach(function (sp, idx) {
    M.tube(I, sp, [0, 12, 6], 4.5, 40 + idx * 4, 14, [255, 232, 186], 0.5, idx === 1 ? 0.065 : 0.05);
    M.box(I, sp[0], sp[1] + 4, sp[2], 11, 7, 11, [34, 38, 40]);
    M.disc(I, sp[0], sp[1] - 1, sp[2], 5, [255, 240, 200], 0.9, 1, 12);
  });
  /* dim clutter at the edges: crates, barrels, mail sacks */
  [[-168, -30], [-152, -48], [166, -38], [182, -18]].forEach(function (cp, ci) {
    M.box(I, cp[0], 8, cp[1], 17, 16, 17, [104, 80, 56]);
    M.box(I, cp[0] + 4, 21, cp[1] - 3, 13, 10, 13, [120, 94, 64]);
    if (ci % 2) M.tube(I, [cp[0] - 16, 0, cp[1] + 8], [cp[0] - 16, 19, cp[1] + 8], 7, 7, 10, [96, 70, 60], 0, 1, true);
  });
  [[-128, 52], [132, 48]].forEach(function (sp2) {
    M.sphere(I, sp2[0], 7, sp2[1], 10, [150, 122, 82], 0, 1, 0.78, 9);
    M.sphere(I, sp2[0] + 13, 5.6, sp2[1] + 5, 8, [164, 134, 92], 0, 1, 0.78, 9);
  });
};
