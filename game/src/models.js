'use strict';
/* LANTERN POST — dynamic models rebuilt each frame: four genuinely
   different mail-plane airframes (Kestrel high-wing tricycle, Heron
   parasol twin-float boat hull, Swift low swept wing + bubble canopy +
   V-tail, Freighter boxy twin-engine cargo hull), structural double-ring
   lantern gates, falling pouches, wind ribbons, and the symmetric luxury
   showcase gallery. The same airframe builder serves flight and garage. */

/* Tapered wing panel: root->tip with chord taper, sweep and dihedral. */
LP.wingPanel = function (M, xf, side, rootX, tipX, rootY, tipY, rootZ, tipZ,
    chordRoot, chordTip, thick, col, tipCol) {
  var rx = side * rootX, tx = side * tipX, t = thick / 2;
  var rLE = rootZ - chordRoot / 2, rTE = rootZ + chordRoot / 2;
  var tLE = tipZ - chordTip / 2, tTE = tipZ + chordTip / 2;
  var top = LP.scaleCol(col, 1.07), under = LP.scaleCol(col, 0.8);
  M.quad(xf, [rx, rootY + t, rLE], [tx, tipY + t * 0.6, tLE],
    [tx, tipY + t * 0.6, tTE], [rx, rootY + t, rTE], top);
  M.quad(xf, [rx, rootY - t, rTE], [tx, tipY - t * 0.6, tTE],
    [tx, tipY - t * 0.6, tLE], [rx, rootY - t, rLE], under);
  M.quad(xf, [rx, rootY - t, rLE], [tx, tipY - t * 0.6, tLE],
    [tx, tipY + t * 0.6, tLE], [rx, rootY + t, rLE], col);
  M.quad(xf, [rx, rootY + t, rTE], [tx, tipY + t * 0.6, tTE],
    [tx, tipY - t * 0.6, tTE], [rx, rootY - t, rTE], under);
  M.quad(xf, [tx, tipY - t * 0.6, tLE], [tx, tipY - t * 0.6, tTE],
    [tx, tipY + t * 0.6, tTE], [tx, tipY + t * 0.6, tLE], tipCol || col);
  if (tipCol) { /* accent tip band inboard of the tip */
    var bx = side * (tipX - 4.6), by = rootY + (tipY - rootY) * 0.82;
    var bz = rootZ + (tipZ - rootZ) * 0.82, bc = chordRoot + (chordTip - chordRoot) * 0.82;
    M.quad(xf, [bx, by + t + 0.06, bz - bc / 2], [tx, tipY + t * 0.6 + 0.06, tLE],
      [tx, tipY + t * 0.6 + 0.06, tTE], [bx, by + t + 0.06, bz + bc / 2], tipCol);
  }
};

/* Propeller: walnut blades with accent tips + spinner; optional blur disc
   in flight, crisp parked blades on the showcase stage. */
LP.propeller = function (M, xf, cx, cy, cz, radius, angle, blades, accent, blur) {
  var walnut = [96, 62, 38];
  M.tube(xf, [cx, cy, cz + 1.6], [cx, cy, cz - 1.9], radius * 0.16, radius * 0.045, 8,
    [196, 156, 84], 0, 1, true);
  for (var b = 0; b < blades; b++) {
    var a = angle + b / blades * Math.PI * 2;
    var dx = Math.cos(a), dy = Math.sin(a);
    var px = -dy, py = dx, w0 = radius * 0.11, w1 = radius * 0.075;
    var root = [cx + dx * radius * 0.14, cy + dy * radius * 0.14, cz];
    var tip = [cx + dx * radius, cy + dy * radius, cz];
    M.quad(xf,
      [root[0] + px * w0, root[1] + py * w0, cz - 0.22],
      [tip[0] + px * w1, tip[1] + py * w1, cz - 0.22],
      [tip[0] - px * w1, tip[1] - py * w1, cz - 0.22],
      [root[0] - px * w0, root[1] - py * w0, cz - 0.22], walnut);
    M.quad(xf,
      [root[0] - px * w0, root[1] - py * w0, cz + 0.22],
      [tip[0] - px * w1, tip[1] - py * w1, cz + 0.22],
      [tip[0] + px * w1, tip[1] + py * w1, cz + 0.22],
      [root[0] + px * w0, root[1] + py * w0, cz + 0.22], LP.scaleCol(walnut, 0.78));
    var tx0 = cx + dx * radius * 0.84, ty0 = cy + dy * radius * 0.84;
    M.quad(xf,
      [tx0 + px * w1, ty0 + py * w1, cz - 0.26], [tip[0] + px * w1, tip[1] + py * w1, cz - 0.26],
      [tip[0] - px * w1, tip[1] - py * w1, cz - 0.26], [tx0 - px * w1, ty0 - py * w1, cz - 0.26],
      accent);
  }
  if (blur > 0) {
    for (var i = 0; i < 22; i++) {
      var a0 = i / 22 * Math.PI * 2, a1 = (i + 1) / 22 * Math.PI * 2;
      M.quad(xf,
        [cx + Math.cos(a0) * radius * 0.24, cy + Math.sin(a0) * radius * 0.24, cz - 0.1],
        [cx + Math.cos(a1) * radius * 0.24, cy + Math.sin(a1) * radius * 0.24, cz - 0.1],
        [cx + Math.cos(a1) * radius * 1.04, cy + Math.sin(a1) * radius * 1.04, cz - 0.1],
        [cx + Math.cos(a0) * radius * 1.04, cy + Math.sin(a0) * radius * 1.04, cz - 0.1],
        [70, 58, 50], 0, blur);
    }
  }
};

/* Teardrop wheel spat + tyre + pale hub. */
LP.spatWheel = function (M, xf, gx, gy, gz, accent, dark, scale) {
  var s = scale || 1;
  M.sphere(xf, gx, gy + 1.9 * s, gz + 0.4 * s, 2.5 * s, accent, 0, 1, 1.12, 9);
  M.box(xf, gx, gy + 2.2 * s, gz + 2.4 * s, 1.7 * s, 3.4 * s, 3.4 * s, accent);
  M.tube(xf, [gx - 1.05 * s, gy, gz], [gx + 1.05 * s, gy, gz],
    2.1 * s, 2.1 * s, 11, [34, 34, 38], 0, 1, true);
  M.tube(xf, [gx - 1.12 * s, gy, gz], [gx + 1.12 * s, gy, gz],
    0.92 * s, 0.92 * s, 8, [226, 216, 196]);
  M.tube(xf, [gx, gy + 4.6 * s, gz - 0.6 * s], [gx, gy + 1.2 * s, gz], 0.42 * s, 0.42 * s, 5, dark);
};

/* Rounded fin from stacked, shrinking chord slices. */
LP.roundedFin = function (M, xf, baseY, topY, baseZ, chord, accent, main) {
  var slices = 5;
  for (var i = 0; i < slices; i++) {
    var f = i / slices, y = baseY + (topY - baseY) * (f + 0.5 / slices);
    var c = chord * (1 - f * 0.52), z = baseZ + f * chord * 0.24;
    M.box(xf, 0, y, z, 0.85 - f * 0.25, (topY - baseY) / slices + 0.25, c,
      i === slices - 1 ? main : accent);
  }
  M.sphere(xf, 0, topY + 0.5, baseZ + chord * 0.22, 0.62, [255, 240, 210], 0.9, 1, 1, 6);
};

LP.mailSacks = function (M, xf, count, y, z) {
  for (var p = 0; p < count; p++) {
    M.sphere(xf, (p - 0.5) * 3.4, y, z, 2.05, [196, 160, 104], 0, 1, 0.9, 8);
    M.box(xf, (p - 0.5) * 3.4, y + 1.5, z, 1.1, 1.2, 1.1, [150, 110, 66]);
  }
};

LP.buildPlane = function (M, xf, def, opts) {
  opts = opts || {};
  if (def.shape === 'heron') return LP.buildHeron(M, xf, def, opts);
  if (def.shape === 'swift') return LP.buildSwift(M, xf, def, opts);
  if (def.shape === 'freighter') return LP.buildFreighter(M, xf, def, opts);
  return LP.buildKestrel(M, xf, def, opts);
};

/* Kestrel Post — the main plane: high-wing tricycle, shape unchanged.
   On the showcase stage she parks in profile with a crisp 3-blade walnut
   prop and accent wheel spats. */
LP.buildKestrel = function (M, xf, def, opts) {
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
  /* prop: parked hero shows a crisp 3-blade walnut prop; in flight two
     blades spin inside a translucent blur disc */
  var pa = opts.propAngle || 0;
  if (opts.hero) {
    M.box(xf, 0, 4.35, 7.5, 1.5, 0.8, 11, accent);                        /* dorsal stripe */
    LP.propeller(M, xf, 0, 1, -15.4, 9.4, pa, 3, accent, 0);
  } else {
    LP.propeller(M, xf, 0, 1, -15.2, 8.9, pa, 2, accent,
      opts.propBlur === undefined ? 0.16 : opts.propBlur);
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
      if (opts.hero) {
        LP.spatWheel(M, xf, gx, -7.35, -5.4, accent, dark, 1);            /* showcase spats */
      } else {
        M.box(xf, gx, -5.2, -5.4, 1.5, 3.6, 4.6, accent);                   /* wheel spat */
        M.tube(xf, [gx - 1, -7.3, -5.4], [gx + 1, -7.3, -5.4], 2.15, 2.15, 10, [34, 34, 38], 0, 1, true);
        M.tube(xf, [gx - 1.05, -7.3, -5.4], [gx + 1.05, -7.3, -5.4], 0.95, 0.95, 8, [196, 190, 178]);
      }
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

/* Sungai Heron — parasol wing over a long slim boat hull, twin floats
   with upswept bows, no wheels at all. */
LP.buildHeron = function (M, xf, def, opts) {
  opts = opts || {};
  var main = def.main, accent = def.accent, dark = def.dark, glass = [34, 92, 104];
  /* long ramping boat hull, 14-seg tubes, stepped planing bottom */
  M.tube(xf, [0, 1.6, 16.5], [0, 0.7, 6], 0.9, 3.1, 14, main, 0, 1, true);
  M.tube(xf, [0, 0.7, 6], [0, 0.2, -4], 3.1, 3.7, 14, main);
  M.tube(xf, [0, 0.2, -4], [0, 0.8, -11], 3.7, 3.0, 14, accent);
  M.tube(xf, [0, 0.8, -11], [0, 1.1, -13.6], 3.0, 1.4, 14, LP.scaleCol(accent, 0.85), 0, 1, true);
  M.tube(xf, [0, -1.5, 13], [0, -1.9, -5], 1.7, 3.15, 14, accent);          /* cheatline */
  M.tube(xf, [0, 1.9, 13], [0, 1.6, -5], 1.5, 3.3, 14, main);
  M.box(xf, 0, -3.3, 1.5, 4.6, 1.1, 13, LP.scaleCol(accent, 0.8));           /* hull step */
  /* low sleek canopy under the parasol */
  M.sphere(xf, 0, 3.6, -2.5, 3.1, glass, 0.16, 1, 0.72, 11);
  M.box(xf, 0, 2.9, -2.5, 5.2, 1.7, 9.6, main);
  M.box(xf, 0, 4.15, -6.6, 4.4, 2.5, 0.55, LP.scaleCol(glass, 1.3), 0.2);
  /* parasol wing on cabane struts, thin, dihedral, tapered */
  var droop = opts.flaps ? 1.1 : 0;
  [-1, 1].forEach(function (s) {
    LP.wingPanel(M, xf, s, 0.5, 21.5, 8.3, 10.6 - droop * 0.3, -2.4, -1.2, 8, 5.2, 0.85, main, accent);
    M.tube(xf, [s * 2.2, 2.8, -5.6], [s * 6.5, 8.5, -5.2], 0.4, 0.4, 5, dark);
    M.tube(xf, [s * 2.2, 2.8, 0.8], [s * 6.5, 8.5, 0.4], 0.4, 0.4, 5, dark);
    M.tube(xf, [s * 2.8, -2.4, -4.4], [s * 13, 9.6, -4], 0.36, 0.36, 5, dark);
    M.tube(xf, [s * 2.8, -2.4, 0.2], [s * 13, 9.6, 0.2], 0.36, 0.36, 5, dark);
    M.sphere(xf, s * 21.7, 10.6, -1.2, 0.8, s < 0 ? [255, 60, 48] : [70, 255, 130], 0.95, 1, 1, 6);
  });
  M.box(xf, 0, 8.75, -2.4, 7.5, 0.55, 5.2, accent);
  /* small rounded fin + tailplane */
  LP.roundedFin(M, xf, 2.2, 8.6, 14.6, 5.4, accent, main);
  [-1, 1].forEach(function (s) {
    LP.wingPanel(M, xf, s, 0.4, 8.6, 2.6, 3.1, 15, 15.5, 4.4, 3.1, 0.6, main, accent);
  });
  LP.propeller(M, xf, 0, 1.1, -14.6, 8.7, opts.propAngle || 0,
    opts.hero ? 3 : 2, accent, opts.hero ? 0 : (opts.propBlur === undefined ? 0.16 : opts.propBlur));
  M.tube(xf, [2.3, -1.4, -10], [3, -2.3, -7.6], 0.5, 0.42, 5, [60, 54, 50]);
  /* twin floats: side-profile tubes, bow upswept, deck + step, struts */
  [-5.2, 5.2].forEach(function (gx) {
    M.tube(xf, [gx, -5.6, -14.5], [gx, -7.1, -8], 0.7, 1.85, 10, accent, 0, 1, true);
    M.tube(xf, [gx, -7.1, -8], [gx, -7.35, 3], 1.85, 1.95, 10, accent);
    M.tube(xf, [gx, -7.35, 3], [gx, -6.4, 11.5], 1.95, 0.85, 10, LP.scaleCol(accent, 0.9), 0, 1, true);
    M.box(xf, gx, -5.45, -2, 2.5, 0.65, 15, main);                           /* float deck */
    M.box(xf, gx, -9.05, 1.5, 2.2, 0.55, 7, LP.scaleCol(accent, 0.72));     /* planing step */
    M.tube(xf, [gx * 0.5, -2.6, -6.5], [gx, -5.8, -6.5], 0.44, 0.44, 5, dark);
    M.tube(xf, [gx * 0.5, -2.6, 2.5], [gx, -5.8, 2.5], 0.44, 0.44, 5, dark);
    M.tube(xf, [gx * 0.5, -2.6, -6.5], [gx, -5.8, 2.5], 0.34, 0.34, 5, dark);
  });
  M.tube(xf, [-5.2, -6.2, -6.5], [5.2, -6.2, -6.5], 0.4, 0.4, 5, dark);
  M.tube(xf, [-5.2, -6.2, 2.5], [5.2, -6.2, 2.5], 0.4, 0.4, 5, dark);
  if (opts.pouches) LP.mailSacks(M, xf, opts.pouches, 3.4, 6.4);
};

/* Terrace Swift — low swept clipped wing, big bubble canopy, V-tail,
   taildragger on teardrop spats. Fast between the rings. */
LP.buildSwift = function (M, xf, def, opts) {
  opts = opts || {};
  var main = def.main, accent = def.accent, dark = def.dark, glass = [44, 96, 110];
  /* slim fuselage, short cowl */
  M.tube(xf, [0, 1.9, 16], [0, 0.9, 5], 0.8, 2.9, 13, main, 0, 1, true);
  M.tube(xf, [0, 0.9, 5], [0, 0.5, -5], 2.9, 3.35, 13, main);
  M.tube(xf, [0, 0.5, -5], [0, 0.8, -10.5], 3.35, 2.75, 13, accent);
  M.tube(xf, [0, 0.8, -10.5], [0, 1, -12.6], 2.75, 1.35, 13, LP.scaleCol(accent, 0.85), 0, 1, true);
  M.tube(xf, [0, -1.15, 12.5], [0, -1.35, -4.6], 1.5, 2.85, 13, accent);    /* cheatline */
  M.tube(xf, [0, 2.1, 12.5], [0, 1.8, -4.6], 1.3, 3.0, 13, main);
  /* big bubble canopy, clearly the Swift's crown */
  M.sphere(xf, 0, 3.9, -1.6, 3.55, glass, 0.2, 1, 0.86, 12);
  M.box(xf, 0, 2.7, -1.6, 5.4, 1.5, 8.6, main);
  M.box(xf, 0, 5.9, -1.6, 1.15, 0.7, 7.4, accent);                          /* canopy spine */
  [-2.5, 2.5].forEach(function (px) { M.box(xf, px, 3.6, -1.6, 0.45, 2.6, 7.6, accent); });
  /* low-mid swept wing, dihedral so it reads clear of the fuselage */
  var droop = opts.flaps ? 1.2 : 0;
  [-1, 1].forEach(function (s) {
    LP.wingPanel(M, xf, s, 1.2, 18.5, -0.7, 1.5 - droop * 0.35, -0.6, 3.6, 10, 5.6, 0.95, main, accent);
    M.tube(xf, [s * 3, -1.9, -3.4], [s * 11, 0.45, 0.6], 0.38, 0.38, 5, dark);
    M.sphere(xf, s * 18.7, 1.5, 3.6, 0.78, s < 0 ? [255, 60, 48] : [70, 255, 130], 0.95, 1, 1, 6);
  });
  M.box(xf, 0, -0.55, -0.4, 6.4, 0.6, 6.2, accent);
  /* elegant V-tail: two panels angled up, no vertical fin */
  [-1, 1].forEach(function (s) {
    LP.wingPanel(M, xf, s, 0.5, 8.8, 2.5, 7.6, 14.8, 16.2, 4.8, 3.0, 0.62, accent, main);
  });
  M.sphere(xf, 0, 3.1, 15.4, 0.62, [255, 240, 210], 0.9, 1, 1, 6);
  LP.propeller(M, xf, 0, 1, -13.6, 8.4, opts.propAngle || 0,
    opts.hero ? 3 : 2, accent, opts.hero ? 0 : (opts.propBlur === undefined ? 0.16 : opts.propBlur));
  M.tube(xf, [2.2, -1.3, -9], [2.9, -2.2, -6.6], 0.5, 0.42, 5, [60, 54, 50]);
  /* taildragger: teardrop spats + small tail wheel */
  [-4.7, 4.7].forEach(function (gx) {
    M.tube(xf, [gx * 0.45, -2, -4.2], [gx, -5.4, -3.6], 0.52, 0.52, 5, dark);
    LP.spatWheel(M, xf, gx, -6.3, -3.6, accent, dark, 1);
  });
  M.tube(xf, [0, 0.9, 14.8], [0, -1.7, 15.8], 0.36, 0.36, 5, dark);
  M.tube(xf, [-0.6, -2.35, 16], [0.6, -2.35, 16], 0.95, 0.95, 8, [34, 34, 38], 0, 1, true);
  if (opts.pouches) LP.mailSacks(M, xf, opts.pouches, 3.2, 6.8);
};

/* Senja Freighter — boxy rounded cargo hull, shoulder wing, twin nacelle
   engines with their own props, twin fins, rear ramp, bogie gear. */
LP.buildFreighter = function (M, xf, def, opts) {
  opts = opts || {};
  var main = def.main, accent = def.accent, dark = def.dark, glass = [40, 84, 98];
  /* rounded cargo hull, no slab walls: fat tubes + belly fairing */
  M.tube(xf, [0, 2.6, 17], [0, 1.1, 7], 2.0, 4.9, 16, main, 0, 1, true);
  M.tube(xf, [0, 1.1, 7], [0, 0.7, -6], 4.9, 5.25, 16, main);
  M.tube(xf, [0, 0.7, -6], [0, 1.3, -12.5], 5.25, 3.7, 16, accent);
  M.tube(xf, [0, 1.3, -12.5], [0, 1.7, -14.6], 3.7, 1.9, 16, LP.scaleCol(accent, 0.85), 0, 1, true);
  M.tube(xf, [0, -2.3, 14], [0, -2.6, -5.6], 2.5, 4.55, 16, accent);       /* cheatline */
  M.tube(xf, [0, 3.4, 14], [0, 3.1, -5.6], 2.1, 4.75, 16, main);
  M.box(xf, 0, -4.35, 2.5, 6.8, 1.5, 17, LP.scaleCol(main, 0.9));           /* cargo belly */
  M.box(xf, 0, 3.1, 13.8, 6.2, 4.6, 5.4, LP.scaleCol(accent, 0.92));        /* rear ramp */
  /* flight-deck glazing band */
  M.box(xf, 0, 4.6, -9.8, 6.4, 2.7, 4.6, glass, 0.18);
  M.box(xf, 0, 6.15, -9.4, 6.9, 0.65, 5.2, main);
  [-3.3, 3.3].forEach(function (px) { M.box(xf, px, 3.4, -3.5, 0.5, 2.4, 3.2, glass, 0.14); });
  /* shoulder wing, thin, slight dihedral */
  var droop = opts.flaps ? 1 : 0;
  [-1, 1].forEach(function (s) {
    LP.wingPanel(M, xf, s, 2.5, 22.5, 5.3, 6.9 - droop * 0.3, -1.6, -0.4, 9, 5.8, 0.95, main, accent);
    M.sphere(xf, s * 22.7, 6.9, -0.4, 0.8, s < 0 ? [255, 60, 48] : [70, 255, 130], 0.95, 1, 1, 6);
    /* twin nacelle engine: rounded tube, cowl ring, own prop */
    var nx = s * 11.5;
    M.tube(xf, [nx, 3.6, 4.5], [nx, 3.9, -6.5], 1.55, 2.5, 12, accent, 0, 1, true);
    M.tube(xf, [nx, 3.9, -6.5], [nx, 4.1, -9.6], 2.5, 1.65, 12, LP.scaleCol(accent, 0.85), 0, 1, true);
    M.tube(xf, [nx, 4.9, 3], [nx, 5.1, -5], 1.1, 1.7, 10, main);
    LP.propeller(M, xf, nx, 4.1, -10.6, 6.9,
      (opts.propAngle || 0) * (s < 0 ? 1 : -1) + (s < 0 ? 0 : 0.9),
      opts.hero ? 3 : 2, accent, opts.hero ? 0 : (opts.propBlur === undefined ? 0.15 : opts.propBlur));
    M.tube(xf, [nx + s * 1.8, 2.2, -6], [nx + s * 2.4, 1.4, -3.6], 0.46, 0.38, 5, [60, 54, 50]);
  });
  M.box(xf, 0, 5.85, -1.6, 10, 0.6, 6.4, accent);
  /* tailplane + twin rounded fins at its tips */
  [-1, 1].forEach(function (s) {
    LP.wingPanel(M, xf, s, 0.5, 10.5, 4.4, 5.0, 15.2, 15.8, 5, 3.4, 0.65, main, accent);
    var fx = s * 9.6;
    for (var i = 0; i < 4; i++) {
      var f = i / 4;
      M.box(xf, fx, 5.6 + i * 1.55, 15.4 + f * 1.1, 0.72, 1.75, 4.6 - f * 1.9,
        i === 3 ? main : accent);
    }
    M.sphere(xf, fx, 11.6, 16.3, 0.55, [255, 240, 210], 0.9, 1, 1, 6);
  });
  /* bogie gear: tandem pairs under the hull + nose wheel */
  [-4.9, 4.9].forEach(function (gx) {
    M.tube(xf, [gx * 0.6, -3.6, -1], [gx, -6.4, -1], 0.6, 0.6, 5, dark);
    M.box(xf, gx, -6.1, 0.4, 1.7, 2.6, 8.6, accent);                        /* bogie fairing */
    [-2.6, 2.6].forEach(function (gz) {
      M.tube(xf, [gx - 1, -7.3, gz], [gx + 1, -7.3, gz], 1.9, 1.9, 11, [34, 34, 38], 0, 1, true);
      M.tube(xf, [gx - 1.06, -7.3, gz], [gx + 1.06, -7.3, gz], 0.85, 0.85, 8, [226, 216, 196]);
    });
  });
  M.tube(xf, [0, -2.4, -10.5], [0, -6.2, -10.5], 0.5, 0.5, 5, dark);
  M.tube(xf, [-0.85, -7.4, -10.5], [0.85, -7.4, -10.5], 1.55, 1.55, 10, [34, 34, 38], 0, 1, true);
  M.tube(xf, [-0.9, -7.4, -10.5], [0.9, -7.4, -10.5], 0.7, 0.7, 8, [226, 216, 196]);
  if (opts.pouches) LP.mailSacks(M, xf, opts.pouches, 4.6, 8.6);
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

/* Luxury symmetric showcase gallery, built in a camera-parallel frame:
   the back wall is parallel to the screen and every element sits on a
   measured grid mirrored about x=0 — triptych arch windows with a dusk
   valley view, paired ivory columns with brass capitals, pendant
   lanterns, a tiered stage with brass trim and a turntable, a burgundy
   carpet dead-centre, a straight 4-post rope, paired lantern stands and
   plaques. Palette: emerald, ivory/green checker marble, brass, burgundy. */
LP.buildShowroom = function (M, def, time) {
  var I = LP.XF_IDENTITY;
  var emerald = [18, 58, 54], emeraldDark = [11, 40, 40], emeraldDeep = [8, 30, 32];
  var brass = [205, 166, 92], brassDim = [158, 124, 66];
  var ivory = [238, 228, 202], burgundy = [122, 34, 44], burgundyHi = [146, 44, 54];
  var wallZ = 66;

  /* ---- back wall, parallel to the camera, panelled emerald ---- */
  M.box(I, 0, 62, wallZ + 4, 330, 128, 8, emeraldDark);
  for (var px = -144; px <= 144; px += 24) {
    M.box(I, px, 66, wallZ - 0.4, 1.5, 104, 1.2, emerald);
  }
  M.box(I, 0, 15, wallZ - 0.6, 330, 30, 1.6, emeraldDeep);                  /* wainscot */
  M.box(I, 0, 30.6, wallZ - 1, 330, 1.8, 2, brassDim);                      /* chair rail */
  M.box(I, 0, 114, wallZ - 1, 330, 3.2, 2.6, brass);                        /* cornice */
  M.box(I, 0, 110.4, wallZ - 0.7, 330, 1.6, 1.8, brassDim);
  M.box(I, 0, 2.2, wallZ - 0.8, 330, 4.4, 2, emeraldDeep);                  /* skirting */
  /* side returns, mostly behind the register/walkaround panels */
  M.box(I, -158, 62, -6, 8, 128, 160, emeraldDeep);
  M.box(I, 158, 62, -6, 8, 128, 160, emeraldDeep);
  M.box(I, 0, 126, -6, 330, 6, 160, emeraldDeep);                           /* ceiling */

  /* ---- triptych arch windows: dusk valley glass, brass frames ---- */
  function archWindow(cx, w, sillY, springY) {
    var r = w / 2, bands = 9, i, y0, y1, bw;
    var sky = [[74, 84, 128], [112, 96, 132], [162, 104, 116], [210, 120, 96],
      [242, 146, 88], [250, 172, 96], [244, 158, 92], [214, 122, 88], [150, 96, 92]];
    for (i = 0; i < bands; i++) {
      y0 = sillY + (springY + r - sillY) * i / bands;
      y1 = sillY + (springY + r - sillY) * (i + 1) / bands;
      var ym = (y0 + y1) / 2;
      bw = ym <= springY ? w : 2 * Math.sqrt(Math.max(4, r * r - (ym - springY) * (ym - springY)));
      M.box(I, cx, (y0 + y1) / 2, wallZ - 1.6, bw, y1 - y0 + 0.4, 1.2, sky[i], 0.5);
    }
    /* low sun + hill silhouettes + lantern string in the glass */
    M.disc(LP.xform([cx, sillY + 17, wallZ - 2.6], 0, Math.PI / 2, 0, 1),
      0, 0, 0, w * 0.17, [255, 206, 128], 0.85, 1, 22);
    M.tri(I, [cx - r, sillY, wallZ - 2.8], [cx - r * 0.18, sillY + 15, wallZ - 2.8],
      [cx + r * 0.34, sillY, wallZ - 2.8], [38, 58, 62], 0.12);
    M.tri(I, [cx - r * 0.3, sillY, wallZ - 2.9], [cx + r * 0.44, sillY + 11, wallZ - 2.9],
      [cx + r, sillY, wallZ - 2.9], [28, 46, 52], 0.12);
    for (i = -3; i <= 3; i++) {
      var lx = cx + i * w * 0.13, ly = springY - 4 - Math.abs(i) * 1.6;
      M.sphere(I, lx, ly, wallZ - 3, 1.15, [255, 196, 104], 0.95, 1, 1.2, 7);
    }
    /* brass frame: jambs, sill, arch ring, mullions */
    [-1, 1].forEach(function (s) {
      M.box(I, cx + s * (r + 1.1), (sillY + springY) / 2, wallZ - 2.2,
        2.2, springY - sillY + 2, 2.2, brass, 0.22);
      M.box(I, cx + s * r * 0.5, (sillY + springY) / 2, wallZ - 2.4,
        1.1, springY - sillY, 1.4, emeraldDeep);
    });
    M.box(I, cx, sillY - 1.4, wallZ - 2.2, w + 6, 2.6, 3, brass, 0.22);
    M.box(I, cx, (sillY + springY) / 2, wallZ - 2.4, 1.3, springY - sillY, 1.4, emeraldDeep);
    [0.36, 0.68].forEach(function (f) {
      M.box(I, cx, sillY + (springY - sillY) * f, wallZ - 2.4, w, 1.1, 1.4, emeraldDeep);
    });
    var prev = null;
    for (i = 0; i <= 18; i++) {
      var a = i / 18 * Math.PI;
      var pt = [cx + Math.cos(a) * (r + 1.1), springY + Math.sin(a) * (r + 1.1), wallZ - 2.2];
      if (prev) M.tube(I, prev, pt, 1.25, 1.25, 6, brass, 0.22);
      prev = pt;
    }
  }
  archWindow(0, 58, 34, 80);                                                 /* grand centre */
  archWindow(-74, 36, 34, 78);                                               /* flankers */
  archWindow(74, 36, 34, 78);

  /* ---- paired columns + pilasters, ivory with brass capitals ---- */
  function column(cx, w, z) {
    M.box(I, cx, 7, z, w + 3.4, 14, 5, ivory);
    M.box(I, cx, 14.8, z, w + 2, 1.8, 4.4, brass, 0.2);
    M.box(I, cx, 60, z, w, 88, 4, ivory);
    for (var f = -1; f <= 1; f++) M.box(I, cx + f * w * 0.3, 60, z - 2.2, 0.9, 84, 0.8,
      LP.scaleCol(ivory, 0.86));
    M.box(I, cx, 105.2, z, w + 2, 1.8, 4.4, brass, 0.2);
    M.box(I, cx, 108.4, z, w + 3.6, 4.6, 5.2, ivory);
    /* sconce lantern on each column */
    var sway = Math.sin(time * 1.4 + cx) * 0.7;
    M.tube(I, [cx, 88, z - 2], [cx + sway, 84.5, z - 6.5], 0.42, 0.42, 5, brassDim);
    M.sphere(I, cx + sway, 81.5, z - 6.5, 2.9, [255, 196, 104], 0.92, 1, 1.2, 9);
    M.box(I, cx + sway, 85.2, z - 6.5, 3.4, 1.1, 3.4, brass);
  }
  column(-44, 7, wallZ - 4); column(44, 7, wallZ - 4);                       /* pilasters */
  column(-112, 10, wallZ - 5); column(112, 10, wallZ - 5);                   /* grand pair */

  /* ---- pendant lanterns on the centre grid ---- */
  [-48, 0, 48].forEach(function (lx) {
    var sway = Math.sin(time * 1.25 + lx * 0.4) * 1.1;
    M.tube(I, [lx, 123, 16], [lx + sway, 103, 16], 0.45, 0.45, 5, [52, 44, 36]);
    M.sphere(I, lx + sway, 98.5, 16, 4.4, [255, 198, 108], 0.92, 1, 1.22, 10);
    M.box(I, lx + sway, 104.2, 16, 5.2, 1.4, 5.2, brass);
    M.tube(I, [lx + sway, 93, 16], [lx + sway, 89.5, 16], 0.9, 0.3, 5, burgundyHi, 0.35);
  });

  /* ---- checker marble floor: ivory / green, brass inlay ---- */
  var tile = 15;
  for (var fx = -9; fx < 9; fx++) {
    for (var fz = -6; fz < 5; fz++) {
      var light = (fx + fz) % 2 === 0;
      M.box(I, fx * tile + tile / 2, -0.55, fz * tile + 4,
        tile - 0.7, 1.1, tile - 0.7, light ? [232, 222, 196] : [44, 84, 72]);
    }
  }
  M.box(I, 0, 0.06, -14, 1.6, 0.24, 150, brass, 0.18);
  M.disc(I, 0, 0.12, -8, 86, [255, 226, 176], 0.22, 0.1, 34);               /* light pool */

  /* ---- tiered stage, brass trim, turntable ---- */
  function stageTier(w, d, topY, h, col) {
    M.box(I, 0, topY - h / 2, 10, w, h, d, col);
    M.box(I, 0, topY - 0.55, 10 - d / 2 - 0.4, w + 1.2, 1.1, 1.4, brass, 0.25);
    M.box(I, -w / 2 - 0.4, topY - 0.55, 10, 1.4, 1.1, d, brass, 0.25);
    M.box(I, w / 2 + 0.4, topY - 0.55, 10, 1.4, 1.1, d, brass, 0.25);
  }
  stageTier(158, 94, 5, 5, [26, 62, 58]);
  stageTier(140, 80, 10, 5, [32, 74, 68]);
  stageTier(122, 66, 14.5, 4.5, [214, 202, 176]);
  M.box(I, 0, 14.62, 10, 112, 0.3, 56, def.accent, 0.18);                    /* accent inlay */
  M.box(I, 0, 14.8, 10, 106, 0.3, 50, [226, 216, 192]);
  M.disc(I, 0, 15.05, 10, 38, [96, 104, 104], 0.04, 1, 40);                  /* turntable */
  M.ringFlat(I, 0, 15.18, 10, 36.4, 38.6, brass, 0.4, 1, 44);
  M.ringFlat(I, 0, 15.2, 10, 29.5, 31.5, def.accent, 0.55, 1, 44);
  for (var tk = 0; tk < 24; tk++) {
    var ta = tk / 24 * Math.PI * 2;
    M.box(I, Math.cos(ta) * 34, 15.24, 10 + Math.sin(ta) * 34, 1.7, 0.35, 1.7, brass, 0.3);
  }

  /* ---- burgundy carpet dead-centre, brass borders ---- */
  M.box(I, 0, 0.32, -58, 37, 0.65, 46, burgundy);
  M.box(I, 0, 0.5, -58, 31, 0.4, 46, burgundyHi);
  [-17.2, 17.2].forEach(function (bx) { M.box(I, bx, 0.62, -58, 1.5, 0.35, 46, brass, 0.25); });
  M.box(I, 0, 0.72, -58, 7, 0.3, 7, brass, 0.3);
  M.box(I, 0, 0.78, -58, 4.4, 0.3, 4.4, burgundy);

  /* ---- straight rope barrier: 4 brass posts in a line ---- */
  var posts = [-57, -19, 19, 57];
  posts.forEach(function (px2) {
    M.disc(I, px2, 0.55, -33, 4.6, brass, 0.2, 1, 14);
    M.tube(I, [px2, 0.6, -33], [px2, 19.5, -33], 1.25, 1.0, 8, brass, 0.25);
    M.sphere(I, px2, 21.2, -33, 2.3, brass, 0.4, 1, 1, 9);
  });
  for (var rp = 0; rp < posts.length - 1; rp++) {
    var prevR = null;
    for (var rs = 0; rs <= 10; rs++) {
      var rt = rs / 10;
      var cur = [LP.lerp(posts[rp], posts[rp + 1], rt),
        19.2 - Math.sin(rt * Math.PI) * 3.4, -33];
      if (prevR) M.tube(I, prevR, cur, 1.05, 1.05, 6, burgundyHi, 0.14);
      prevR = cur;
    }
  }

  /* ---- paired lantern stands + plaques flanking the stage ---- */
  [-1, 1].forEach(function (s) {
    var sx = s * 68;
    M.disc(I, sx, 0.55, -26, 5, brassDim, 0.15, 1, 14);
    M.tube(I, [sx, 0.6, -26], [sx, 30, -26], 1.1, 0.9, 7, [44, 36, 30]);
    M.box(I, sx, 31.4, -26, 6.4, 1.5, 6.4, brass);
    var sway2 = Math.sin(time * 1.5 + s * 2) * 0.6;
    M.sphere(I, sx + sway2, 36.5, -26, 4.6, [255, 198, 108], 0.92, 1, 1.22, 10);
    M.box(I, sx + sway2, 42.4, -26, 5.4, 1.4, 5.4, brass);
    /* lectern plaque */
    var qx = s * 68;
    M.tube(I, [qx, 0.5, -12], [qx, 15, -12], 1.3, 1.0, 7, brassDim, 0.15);
    M.disc(I, qx, 0.55, -12, 4.6, brassDim, 0.15, 1, 14);
    M.box(I, qx, 17.5, -12.6, 17, 11, 1.6, emeraldDeep);
    M.box(I, qx, 17.5, -13.6, 14.6, 8.6, 0.7, ivory, 0.1);
    M.box(I, qx, 19.6, -14.1, 10, 1.1, 0.5, def.accent, 0.3);
    M.box(I, qx, 17.2, -14.1, 11.5, 0.8, 0.5, brassDim);
    M.box(I, qx, 15.4, -14.1, 9, 0.8, 0.5, brassDim);
  });

  /* faint spot cones from the pendants onto the stage */
  [-48, 48].forEach(function (lx2) {
    M.tube(I, [lx2, 96, 16], [lx2 * 0.42, 16, 10], 3.6, 30, 14, [255, 234, 190], 0.5, 0.045);
  });
};
