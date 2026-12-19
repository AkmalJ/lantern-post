'use strict';
/* LANTERN POST — the valley. One static WebGL mesh: ridged mountains,
   terraced parcels, a wide meandering river that stays in its banks,
   proportional villages with tiled roofs, clustered trees, a switchback
   road, and two fully marked strips (18 departure, 36 arrival). */
LP.riverX = function (z) {
  return 470 + 175 * Math.sin(z * 0.00105 + 1.15) + 72 * Math.sin(z * 0.0029 + 0.4);
};
LP.terrainH = function (x, z) {
  var ax = Math.abs(x);
  /* valley walls: ridged fbm mountains east and west */
  var wall = LP.smooth(720, 1850, ax);
  var ridge = 1 - Math.abs(2 * LP.fbm(x * 0.00072 + 7, z * 0.00072, 4) - 1);
  var crest = Math.pow(ridge, 1.15);
  var h = wall * wall * (300 + 560 * crest) + LP.smooth(1000, 2000, ax) * 220;
  /* backdrop ranges north and south */
  var back = Math.max(LP.smooth(-2750, -3400, z), LP.smooth(750, 1400, z));
  h += back * back * (300 + 420 * crest);
  /* rolling foothills + terraced steps on the lower slopes */
  var foot = LP.smooth(500, 980, ax) * (1 - wall);
  h += foot * 64 * LP.fbm(x * 0.004, z * 0.004, 3);
  if (h > 14 && h < 240) h = LP.lerp(h, Math.round(h / 17) * 17, 0.45);
  /* gentle valley floor undulation, flattened near the strips */
  h += (1 - wall) * 5 * LP.fbm(x * 0.006 + 3, z * 0.006, 2);
  var stripFlat = Math.max(
    LP.smooth(190, 90, Math.abs(x)) * LP.smooth(430, 300, Math.abs(z + 60)),
    LP.smooth(190, 90, Math.abs(x)) * LP.smooth(430, 300, Math.abs(z + 2260)));
  h = LP.lerp(h, 0, stripFlat);
  /* river containment: bed below water, bank ramp and levee above it,
     floodplain floor held over the waterline so nothing seeps out */
  var rd = Math.abs(x - LP.riverX(z));
  if (rd < 230) {
    var bed = -5, bank = LP.lerp(3.4, 6.6, LP.smooth(46, 96, rd));
    var floor = Math.max(h, LP.lerp(6.6, 5.8, LP.smooth(96, 230, rd)));
    var riverH = rd < 46 ? LP.lerp(bed, 3.4, LP.smooth(30, 46, rd)) : (rd < 96 ? bank : floor);
    h = LP.lerp(riverH, h, LP.smooth(190, 230, rd));
    if (rd >= 46 && rd < 190) h = Math.max(h, 5.7);
  }
  return h;
};
LP.groundAt = function (x, z) {
  /* strips are dead flat at y=0 */
  if (Math.abs(x) < 46 && z < LP.DEP.stripZ0 + 30 && z > LP.DEP.stripZ1 - 30) return 0;
  if (Math.abs(x) < 46 && z < LP.ARR.stripZ0 + 30 && z > LP.ARR.stripZ1 - 30) return 0;
  return LP.terrainH(x, z);
};

LP.buildWorld = function () {
  var M = new LP.Mesh(), I = LP.XF_IDENTITY;
  var rng = LP.makeRng(20261219);
  var i, j, x, z;

  /* ---------- terrain heightfield with painted zones ---------- */
  var X0 = -2100, X1 = 2100, Z0 = -3500, Z1 = 1100, STEP = 56;
  var cols = {
    meadow: [74, 132, 60], meadowDry: [122, 146, 70], terraceA: [96, 142, 70],
    terraceB: [150, 158, 82], paddy: [70, 128, 92], forest: [40, 98, 60],
    forestDeep: [30, 80, 56], rock: [116, 104, 94], rockWarm: [132, 112, 92],
    snow: [236, 240, 244], sand: [196, 172, 128], mud: [112, 92, 66]
  };
  function terrainColour(x, z, h, slope) {
    var n = LP.fbm(x * 0.008 + 11, z * 0.008, 3);
    var rd = Math.abs(x - LP.riverX(z));
    if (rd < 58) return LP.mixCol(cols.mud, cols.sand, LP.smooth(40, 58, rd));
    if (h > 820) return LP.mixCol(cols.rock, cols.snow, LP.smooth(820, 1020, h));
    if (slope > 2.3 || h > 640) return LP.mixCol(cols.rockWarm, cols.rock, n);
    if (h > 190) return LP.mixCol(cols.forestDeep, cols.forest, n);
    if (h > 60) {
      var band = Math.floor(h / 17) % 2;
      return LP.mixCol(band ? cols.terraceA : cols.terraceB, cols.forest, LP.smooth(150, 230, h) * 0.7);
    }
    var c = LP.mixCol(cols.meadow, cols.meadowDry, n);
    if (LP.hash2(Math.floor(x / 150), Math.floor(z / 150)) > 0.72 && rd > 190) c = LP.mixCol(c, cols.paddy, 0.55);
    return c;
  }
  var nx = Math.floor((X1 - X0) / STEP), nz = Math.floor((Z1 - Z0) / STEP);
  var heights = [];
  for (j = 0; j <= nz; j++) { heights.push([]); for (i = 0; i <= nx; i++) heights[j].push(LP.terrainH(X0 + i * STEP, Z0 + j * STEP)); }
  function gridNormal(gi, gj) {
    var hl = heights[gj][Math.max(0, gi - 1)], hr = heights[gj][Math.min(nx, gi + 1)];
    var hd = heights[Math.max(0, gj - 1)][gi], hu = heights[Math.min(nz, gj + 1)][gi];
    var nxv = (hl - hr) / (2 * STEP), nzv = (hd - hu) / (2 * STEP);
    var nl = Math.hypot(nxv, 1, nzv);
    return [nxv / nl, 1 / nl, nzv / nl];
  }
  for (j = 0; j < nz; j++) for (i = 0; i < nx; i++) {
    var x0 = X0 + i * STEP, z0 = Z0 + j * STEP, x1 = x0 + STEP, z1 = z0 + STEP;
    var h00 = heights[j][i], h10 = heights[j][i + 1], h01 = heights[j + 1][i], h11 = heights[j + 1][i + 1];
    var slope = Math.max(Math.abs(h10 - h00), Math.abs(h01 - h00)) / STEP;
    var c = terrainColour((x0 + x1) / 2, (z0 + z1) / 2, (h00 + h11) / 2, slope);
    var jitter = 0.97 + LP.hash2(i * 3, j * 7) * 0.06;
    c = LP.scaleCol(c, jitter);
    var P00 = [x0, h00, z0], P10 = [x1, h10, z0], P01 = [x0, h01, z1], P11 = [x1, h11, z1];
    var N00 = gridNormal(i, j), N10 = gridNormal(i + 1, j), N01 = gridNormal(i, j + 1), N11 = gridNormal(i + 1, j + 1);
    if ((i + j) % 2) {
      M.triN([P00, P10, P11], [N00, N10, N11], c);
      M.triN([P00, P11, P01], [N00, N11, N01], c);
    } else {
      M.triN([P00, P10, P01], [N00, N10, N01], c);
      M.triN([P10, P11, P01], [N10, N11, N01], c);
    }
  }

  /* ---------- river: wide ribbon, sand banks, dawn glints ---------- */
  var water = [26, 96, 116], waterHi = [52, 138, 140], sand = [202, 178, 132], grassBank = [92, 132, 70];
  for (z = Z1; z > Z0 + 40; z -= 42) {
    var za = z, zb = z - 42, xa = LP.riverX(za), xb = LP.riverX(zb);
    var tone = 0.92 + LP.hash2(z, 5) * 0.16;
    M.quad(I, [xa - 78, 4.6, za], [xa + 78, 4.6, za], [xb + 78, 4.6, zb], [xb - 78, 4.6, zb], LP.scaleCol(grassBank, tone));
    M.quad(I, [xa - 60, 4.1, za], [xa + 60, 4.1, za], [xb + 60, 4.1, zb], [xb - 60, 4.1, zb], LP.scaleCol(sand, tone));
    var wc = LP.mixCol(water, waterHi, LP.hash2(z, 9));
    M.quad(I, [xa - 46, 3.2, za], [xa + 46, 3.2, za], [xb + 46, 3.2, zb], [xb - 46, 3.2, zb], wc, 0.16);
    if (LP.hash2(z, 13) > 0.55) { /* sun glint streak */
      var gx = xa + (LP.hash2(z, 17) - 0.5) * 50;
      M.quad(I, [gx - 16, 3.35, za - 6], [gx + 16, 3.35, za - 6], [gx + 10, 3.35, zb + 8], [gx - 10, 3.35, zb + 8],
        [255, 196, 130], 0.5, 0.35);
    }
  }
  /* little river boats */
  for (i = 0; i < 7; i++) {
    var bz = -300 - i * 330 - rng() * 120, bx = LP.riverX(bz) + (rng() - 0.5) * 36;
    var bxf = LP.xform([bx, 3.4, bz], rng() * 0.6 - 0.3, 0, 0, 1);
    M.box(bxf, 0, 1.6, 0, 7, 3.2, 26, [120, 78, 52]);
    M.box(bxf, 0, 4.6, -3, 5.6, 3, 10, [176, 120, 74]);
    M.box(bxf, 0, 7.4, -3, 6.6, 0.8, 12, [150, 62, 48]);
    M.tube(bxf, [0, 3, 8], [0, 15, 8], 0.5, 0.35, 5, [90, 64, 44]);
    M.disc(bxf, 0, 15.6, 8, 2.2, [255, 178, 92], 0.85, 1, 10);
  }
  /* two arched bridges */
  [-820, -1960].forEach(function (bz2) {
    var cx = LP.riverX(bz2);
    for (var s = -4; s <= 4; s++) {
      var px = cx + s * 17, py = 6 + (16 - Math.abs(s) * 3.4);
      M.box(I, px, py, bz2, 18, 2.2, 15, [146, 112, 80]);
      M.box(I, px, py + 3.4, bz2 - 6.6, 18, 1, 1.2, [110, 80, 56]);
      M.box(I, px, py + 3.4, bz2 + 6.6, 18, 1, 1.2, [110, 80, 56]);
    }
    M.box(I, cx - 34, 2, bz2, 8, 9, 13, [128, 116, 104]);
    M.box(I, cx + 34, 2, bz2, 8, 9, 13, [128, 116, 104]);
  });

  /* ---------- terraced parcels on the lower slopes ---------- */
  var parcelCols = [[104, 150, 72], [150, 164, 84], [84, 138, 88], [172, 158, 92], [120, 156, 96]];
  for (i = 0; i < 130; i++) {
    var side = rng() < 0.5 ? -1 : 1;
    var px2 = side * (300 + rng() * 480), pz2 = 500 - rng() * 3300;
    if (Math.abs(px2 - LP.riverX(pz2)) < 170) continue;
    if (Math.abs(px2) < 210 && (Math.abs(pz2 + 60) < 380 || Math.abs(pz2 + 2260) < 380)) continue;
    var pw = 90 + rng() * 130, pd = 60 + rng() * 90;
    var corners = [[px2 - pw / 2, pz2 - pd / 2], [px2 + pw / 2, pz2 - pd / 2], [px2 + pw / 2, pz2 + pd / 2], [px2 - pw / 2, pz2 + pd / 2]];
    var hs = corners.map(function (c) { return LP.terrainH(c[0], c[1]) + 0.7; });
    if (Math.max.apply(null, hs) - Math.min.apply(null, hs) > 42) continue;
    var pc = parcelCols[(rng() * parcelCols.length) | 0];
    M.quad(I, [corners[0][0], hs[0], corners[0][1]], [corners[1][0], hs[1], corners[1][1]],
      [corners[2][0], hs[2], corners[2][1]], [corners[3][0], hs[3], corners[3][1]], pc);
  }

  /* ---------- switchback road up the west slope ---------- */
  for (z = 700; z > -3100; z -= 55) {
    var rxA = -560 + 170 * Math.sin(z * 0.0021), rxB = -560 + 170 * Math.sin((z - 55) * 0.0021);
    var ryA = LP.terrainH(rxA, z) + 1.1, ryB = LP.terrainH(rxB, z - 55) + 1.1;
    M.quad(I, [rxA - 13, ryA, z], [rxA + 13, ryA, z], [rxB + 13, ryB, z - 55], [rxB - 13, ryB, z - 55], [158, 138, 108]);
    M.quad(I, [rxA + 13, ryA, z], [rxA + 16, ryA - 2.4, z], [rxB + 16, ryB - 2.4, z - 55], [rxB + 13, ryB, z - 55], [120, 104, 82]);
  }

  /* ---------- villages: proportional houses, tiled roofs ---------- */
  var wallCols = [[238, 228, 204], [232, 214, 186], [240, 232, 218], [226, 206, 178], [234, 222, 196]];
  var roofCols = [[168, 76, 52], [148, 66, 48], [56, 104, 104], [84, 96, 112], [178, 92, 56], [120, 70, 58]];
  var houseSpots = [];
  function house(hx, hz, yaw, big) {
    var gy = LP.terrainH(hx, hz);
    var w = (big ? 40 : 30) + rng() * 8, d = (big ? 46 : 36) + rng() * 7, h = (big ? 22 : 18) + rng() * 5;
    var wall = wallCols[(rng() * wallCols.length) | 0];
    var roof = roofCols[(rng() * roofCols.length) | 0];
    var xf = LP.xform([hx, gy, hz], yaw, 0, 0, 1);
    M.disc(xf, 0, 0.35, 0, Math.max(w, d) * 0.78, [40, 52, 38], 0, 0.32, 14); /* contact shadow */
    M.box(xf, 0, 1.2, 0, w + 3, 2.4, d + 3, [150, 138, 120]);                  /* foundation */
    M.box(xf, 0, h / 2 + 2, 0, w, h, d, wall);
    /* corner posts + siding lines */
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) {
      M.box(xf, s[0] * (w / 2 - 0.8), h / 2 + 2, s[1] * (d / 2 - 0.8), 1.8, h, 1.8, [104, 76, 54]);
    });
    for (var sy = 6; sy < h; sy += 5.5) M.box(xf, 0, sy + 2, d / 2 + 0.25, w - 2, 0.55, 0.5, LP.scaleCol(wall, 0.88));
    /* pitched roof with tile courses, fascia and ridge */
    var rh = 9 + w * 0.16, ov = 3.4;
    var eaveY = h + 2, ridgeY = eaveY + rh;
    M.quad(xf, [-w / 2 - ov, eaveY, d / 2 + ov], [w / 2 + ov, eaveY, d / 2 + ov], [w / 2 + ov, ridgeY, 0], [-w / 2 - ov, ridgeY, 0], roof);
    M.quad(xf, [w / 2 + ov, eaveY, -d / 2 - ov], [-w / 2 - ov, eaveY, -d / 2 - ov], [-w / 2 - ov, ridgeY, 0], [w / 2 + ov, ridgeY, 0], LP.scaleCol(roof, 0.88));
    for (var t = 1; t <= 3; t++) {
      var ty = eaveY + rh * t / 4, tz = (d / 2 + ov) * (1 - t / 4);
      M.box(xf, 0, ty, tz, w + ov * 2, 0.7, 1.1, LP.scaleCol(roof, 0.8));
      M.box(xf, 0, ty, -tz, w + ov * 2, 0.7, 1.1, LP.scaleCol(roof, 0.74));
    }
    M.box(xf, 0, ridgeY + 0.5, 0, w + ov * 2 + 1, 1.3, 2.6, LP.scaleCol(roof, 0.72));
    M.tri(xf, [-w / 2, eaveY, d / 2], [-w / 2, eaveY, -d / 2], [-w / 2, ridgeY, 0], LP.scaleCol(wall, 0.94));
    M.tri(xf, [w / 2, eaveY, -d / 2], [w / 2, eaveY, d / 2], [w / 2, ridgeY, 0], LP.scaleCol(wall, 0.9));
    /* lit windows + door + porch */
    var win = [255, 196, 110];
    [-w / 4, w / 4].forEach(function (wx) {
      M.box(xf, wx, h * 0.58 + 2, d / 2 + 0.4, 5.4, 6.4, 0.8, [70, 54, 40]);
      M.box(xf, wx, h * 0.58 + 2, d / 2 + 0.75, 4.4, 5.4, 0.5, win, 0.75);
    });
    M.box(xf, w / 2 + 0.4, h * 0.55 + 2, 0, 0.8, 5.6, 5, win, 0.6);
    M.box(xf, 0, 6.5, d / 2 + 0.5, 6, 11, 1, [96, 60, 40]);
    M.box(xf, 0, 12.6, d / 2 + 4.6, w * 0.62, 0.9, 9.4, LP.scaleCol(roof, 0.92));
    M.tube(xf, [-w * 0.28, 0, d / 2 + 8.6], [-w * 0.28, 12.4, d / 2 + 8.6], 0.7, 0.7, 5, [104, 76, 54]);
    M.tube(xf, [w * 0.28, 0, d / 2 + 8.6], [w * 0.28, 12.4, d / 2 + 8.6], 0.7, 0.7, 5, [104, 76, 54]);
    if (rng() < 0.55) M.box(xf, w * 0.3, ridgeY + 2.4, -d * 0.18, 3.4, 7, 3.4, [150, 104, 86]); /* chimney */
    /* yard: stone path, front fence with gate gap, hedge */
    M.box(xf, 0, 0.45, d / 2 + 14, 5, 0.7, 20, [176, 166, 148]);
    for (var fx = -w / 2 - 6; fx <= w / 2 + 6; fx += 6) {
      if (Math.abs(fx) < 5) continue;
      M.box(xf, fx, 2.6, d / 2 + 22, 1.1, 5.2, 1.1, [128, 98, 68]);
    }
    M.box(xf, -w / 4 - 4, 4.4, d / 2 + 22, w / 2 + 4, 0.9, 0.9, [128, 98, 68]);
    M.box(xf, w / 4 + 4, 4.4, d / 2 + 22, w / 2 + 4, 0.9, 0.9, [128, 98, 68]);
    M.sphere(xf, -w / 2 - 7, 3.4, d / 2 + 8, 5.5, [58, 104, 58], 0, 1, 0.75, 8);
    M.sphere(xf, w / 2 + 7, 3.2, d / 2 + 10, 5, [64, 112, 62], 0, 1, 0.75, 8);
    houseSpots.push([hx, hz]);
  }
  function village(cx, cz, count, big) {
    /* packed-earth lane down the middle */
    var laneLen = count * 30;
    M.box(I, cx, LP.terrainH(cx, cz) + 0.5, cz, 26, 1, laneLen, [168, 146, 112]);
    for (var k = 0; k < count; k++) {
      var hz = cz - laneLen / 2 + 30 + k * 58;
      var side = k % 2 ? 1 : -1;
      var hx = cx + side * 52;
      if (Math.abs(hx - LP.riverX(hz)) < 150) hx = cx - side * 52;
      house(hx, hz + (rng() - 0.5) * 8, side > 0 ? -Math.PI / 2 : Math.PI / 2, big && k % 4 === 0);
    }
  }
  village(265, -520, 9, false);       /* east village under the cover gate */
  village(-300, -1180, 8, false);
  village(285, -1560, 8, false);
  village(-330, -2160, 10, true);     /* arrival village */
  village(300, 130, 7, false);        /* departure village */
  village(-320, -420, 7, false);
  /* drop-zone post houses with gold rings on the green */
  LP.DROPS.forEach(function (dr) {
    var gy = LP.terrainH(dr.x, dr.z);
    M.ringFlat(I, dr.x, gy + 1.2, dr.z, 52, 62, [255, 196, 92], 0.55, 1, 36);
    M.ringFlat(I, dr.x, gy + 1.1, dr.z, 30, 36, [255, 220, 150], 0.4, 1, 30);
    M.disc(I, dr.x, gy + 0.8, dr.z, 52, [96, 140, 74], 0, 0.55, 28);
    for (var a = 0; a < 8; a++) {
      var ang = a / 8 * Math.PI * 2, lx = dr.x + Math.cos(ang) * 68, lz = dr.z + Math.sin(ang) * 68;
      M.tube(I, [lx, LP.terrainH(lx, lz), lz], [lx, LP.terrainH(lx, lz) + 15, lz], 0.6, 0.5, 5, [84, 62, 44]);
      M.sphere(I, lx, LP.terrainH(lx, lz) + 17.5, lz, 3.1, [255, 190, 96], 0.9, 1, 1.2, 8);
    }
    house(dr.x + 105, dr.z + 40, -Math.PI / 2, true);
  });

  /* ---------- trees: broadleaf tiers, pines, palms ---------- */
  var treeSpots = [];
  function tree(tx, tz, kind) {
    var gy = LP.terrainH(tx, tz);
    if (gy > 520) return;
    M.disc(I, tx, gy + 0.4, tz, 11, [36, 50, 36], 0, 0.3, 10);
    if (kind === 0) { /* broadleaf, three canopy tiers */
      M.tube(I, [tx, gy, tz], [tx + 1.5, gy + 17, tz], 2.1, 1.2, 6, [96, 68, 48]);
      var greens = [[52, 104, 56], [64, 118, 60], [78, 132, 66]];
      M.sphere(I, tx, gy + 23, tz, 13.5, greens[0], 0, 1, 0.82, 9);
      M.sphere(I, tx - 7, gy + 29, tz + 4, 10, greens[1], 0, 1, 0.85, 8);
      M.sphere(I, tx + 6, gy + 33, tz - 3, 8, greens[2], 0, 1, 0.88, 8);
    } else if (kind === 1) { /* pine, four tapering tiers */
      M.tube(I, [tx, gy, tz], [tx, gy + 13, tz], 1.5, 1, 6, [84, 60, 44]);
      for (var t = 0; t < 4; t++) {
        var ty = gy + 12 + t * 9, tr = 11 - t * 2.3;
        M.tube(I, [tx, ty, tz], [tx, ty + 11, tz], tr, 0.6, 8, LP.mixCol([36, 84, 56], [52, 104, 64], t / 3));
      }
    } else { /* palm by the river */
      var lean = (rng() - 0.5) * 9;
      M.tube(I, [tx, gy, tz], [tx + lean, gy + 26, tz], 1.3, 0.8, 6, [128, 102, 72]);
      for (var f = 0; f < 9; f++) {
        var fa = f / 9 * Math.PI * 2;
        M.tube(I, [tx + lean, gy + 26, tz],
          [tx + lean + Math.cos(fa) * 13, gy + 21.5, tz + Math.sin(fa) * 13], 1.5, 0.25, 4, [62, 128, 66]);
      }
    }
    treeSpots.push([tx, tz]);
  }
  for (i = 0; i < 620; i++) {
    var tx = (rng() - 0.5) * 2600, tz = 700 - rng() * 3700;
    if (Math.abs(tx) < 130 && (Math.abs(tz + 60) < 430 || Math.abs(tz + 2260) < 430)) continue;
    var rd2 = Math.abs(tx - LP.riverX(tz));
    if (rd2 < 92) continue;
    var nearHouse = houseSpots.some(function (hs) { return Math.abs(hs[0] - tx) < 46 && Math.abs(hs[1] - tz) < 46; });
    if (nearHouse) continue;
    var clump = treeSpots.some(function (ts) { return Math.abs(ts[0] - tx) < 17 && Math.abs(ts[1] - tz) < 17; });
    if (clump) continue;
    var hgt = LP.terrainH(tx, tz);
    var kind = rd2 < 170 ? 2 : (hgt > 170 ? 1 : (rng() < 0.68 ? 0 : 1));
    tree(tx, tz, kind);
  }

  /* ---------- runways: standard markings, lights, props ---------- */
  var DIGITS = {
    '1': ['010', '110', '010', '010', '111'], '3': ['111', '001', '011', '001', '111'],
    '6': ['011', '100', '111', '101', '111'], '8': ['111', '101', '111', '101', '111']
  };
  function runwayNumber(cx, cz, text, flip) {
    var cell = 3.4;
    for (var d = 0; d < text.length; d++) {
      var glyph = DIGITS[text[d]];
      for (var r = 0; r < 5; r++) for (var c = 0; c < 3; c++) {
        if (glyph[r][c] !== '1') continue;
        var px = cx + (d - (text.length - 1) / 2) * cell * 4 + (c - 1) * cell;
        var pz = cz + (flip ? (r - 2) : (2 - r)) * cell;
        M.box(I, flip ? cx * 2 - px : px, 0.85, pz, cell * 0.92, 0.5, cell * 0.92, [240, 238, 228]);
      }
    }
  }
  function runway(strip, hangarSide) {
    var z0 = strip.stripZ0, z1 = strip.stripZ1, len = z0 - z1, cz = (z0 + z1) / 2;
    /* graded shoulder + asphalt slabs with tone variance */
    M.box(I, 0, -0.6, cz, 128, 1.2, len + 90, [104, 116, 72]);
    M.box(I, 0, -0.25, cz, 92, 1, len + 40, [128, 112, 88]);
    for (var s = 0; s < len; s += 45) {
      var tone = 0.9 + LP.hash2(s, cz) * 0.2;
      M.box(I, 0, 0.22, z0 - s - 22.5, 68, 0.55, 45.4, LP.scaleCol([52, 54, 60], tone));
    }
    /* wheel-track polish + oil stains */
    [-11, 11].forEach(function (wx) { M.box(I, wx, 0.52, cz, 7, 0.14, len - 60, [66, 68, 74]); });
    for (i = 0; i < 9; i++) M.disc(I, (rng() - 0.5) * 34, 0.56, z0 - rng() * len, 4 + rng() * 6, [34, 34, 38], 0, 0.5, 10);
    /* edge lines + centreline dashes */
    [-31.5, 31.5].forEach(function (ex) { M.box(I, ex, 0.6, cz, 1.7, 0.22, len - 8, [238, 236, 226]); });
    for (s = 70; s < len - 60; s += 52) M.box(I, 0, 0.62, z0 - s, 2.2, 0.22, 26, [242, 240, 230]);
    /* threshold piano keys, aiming bars, touchdown zone, numbers */
    for (var k = 0; k < 8; k++) M.box(I, -26.25 + k * 7.5, 0.62, z0 - 26, 4.4, 0.22, 34, [242, 240, 230]);
    [-13, 13].forEach(function (ax2) {
      M.box(I, ax2, 0.62, z0 - 118, 6, 0.22, 34, [242, 240, 230]);
      M.box(I, ax2, 0.62, z0 - 176, 4, 0.22, 22, [242, 240, 230]);
      M.box(I, ax2, 0.62, z0 - 216, 4, 0.22, 22, [242, 240, 230]);
    });
    runwayNumber(0, z0 - 74, strip.num, false);
    /* edge lights + approach lanterns + PAPI */
    for (s = 0; s <= len; s += 62) {
      [-38, 38].forEach(function (ex) {
        M.tube(I, [ex, 0, z0 - s], [ex, 3.4, z0 - s], 0.45, 0.45, 5, [70, 66, 60]);
        M.sphere(I, ex, 4.4, z0 - s, 1.7, [255, 214, 140], 0.9, 1, 1, 7);
      });
    }
    for (s = 1; s <= 6; s++) {
      M.tube(I, [0, 0, z0 + s * 34], [0, 4.5, z0 + s * 34], 0.5, 0.5, 5, [70, 66, 60]);
      M.sphere(I, 0, 5.8, z0 + s * 34, 2.3, [255, 190, 96], 0.95, 1, 1.15, 8);
    }
    for (k = 0; k < 4; k++) {
      M.box(I, -46, 2.2, z0 - 118 + k * 7, 4.6, 3, 4.6, [60, 58, 56]);
      M.box(I, -46, 2.6, z0 - 118 + k * 7, 4.8, 1.8, 2, k < 2 ? [255, 240, 220] : [255, 70, 56], 0.85);
    }
    /* windsock */
    var wx2 = 62, wz2 = z0 - 90;
    M.tube(I, [wx2, 0, wz2], [wx2, 21, wz2], 0.7, 0.5, 6, [210, 208, 200]);
    M.tube(I, [wx2, 20.4, wz2], [wx2 + 15, 18.6, wz2 + 3], 2.6, 0.9, 7, [232, 110, 44], 0.1);
    M.tube(I, [wx2 + 5, 19.8, wz2 + 1], [wx2 + 9.5, 19.3, wz2 + 1.9], 1.95, 1.5, 7, [244, 240, 230]);
    /* apron, hangar, crates, drums, tyre stack */
    var hx2 = hangarSide * 118, hz2 = cz + 60;
    M.box(I, hangarSide * 82, 0.18, hz2, 96, 0.5, 150, [96, 96, 100]);
    var hxf = LP.xform([hx2, 0, hz2], hangarSide > 0 ? Math.PI / 2 : -Math.PI / 2, 0, 0, 1);
    M.box(hxf, 0, 15, 0, 74, 30, 58, [112, 96, 78]);
    M.tube(hxf, [0, 30, -29], [0, 30, 29], 21, 21, 10, [86, 98, 104]);
    M.box(hxf, 0, 13, 29.4, 52, 26, 1.4, [52, 56, 60]);
    for (k = -2; k <= 2; k++) M.box(hxf, k * 10.4, 13, 30.2, 1.1, 26, 0.7, [86, 92, 98]);
    M.box(hxf, 0, 33.5, 30.4, 30, 5.5, 0.8, [176, 52, 44], 0.25);
    for (i = 0; i < 8; i++) {
      M.box(I, hangarSide * (58 + rng() * 30), 2.6, hz2 - 58 + rng() * 26, 6.4, 5.2, 6.4, [150, 112, 72]);
      M.tube(I, [hangarSide * (52 + rng() * 22), 0, hz2 + 44 + rng() * 22],
        [hangarSide * (52 + rng() * 22), 7.6, hz2 + 44 + rng() * 22], 2.7, 2.7, 9,
        [150, 62, 48], 0, 1, true);
    }
    for (k = 0; k < 3; k++) M.tube(I, [hangarSide * 48, k * 3.4, hz2 - 70], [hangarSide * 48, k * 3.4 + 3.2, hz2 - 70], 4.6, 4.6, 10, [38, 38, 42]);
    /* fence + grass tufts along the shoulder */
    for (s = 0; s < len; s += 34) {
      [-58, 58].forEach(function (fx) {
        M.box(I, fx, 2.4, z0 - s, 1, 4.8, 1, [120, 96, 68]);
        if (rng() < 0.7) M.tube(I, [fx + (rng() - 0.5) * 14, 0, z0 - s - 12], [fx + (rng() - 0.5) * 14, 4.4, z0 - s - 12], 2.6, 0.3, 5, [92, 138, 70]);
      });
    }
  }
  runway(LP.DEP, 1);
  runway(LP.ARR, -1);

  /* lantern poles lining the valley road into each village */
  for (z = 320; z > -2650; z -= 150) {
    [-86, 86].forEach(function (lx) {
      if (Math.abs(lx - LP.riverX(z)) < 100) return;
      var gy = LP.terrainH(lx, z);
      M.tube(I, [lx, gy, z], [lx, gy + 16, z], 0.55, 0.45, 5, [84, 62, 44]);
      M.sphere(I, lx, gy + 18.4, z, 3, [255, 192, 100], 0.9, 1, 1.2, 8);
    });
  }
  return M;
};

/* Sky dome + sun glow + drifting cloud banks, rebuilt per light phase. */
LP.buildSky = function (pal) {
  var M = new LP.Mesh(), I = LP.XF_IDENTITY;
  var seg = 24, rings = 7, R = 4200;
  for (var j = 0; j < rings; j++) {
    var p0 = j / rings * Math.PI * 0.55, p1 = (j + 1) / rings * Math.PI * 0.55;
    for (var i = 0; i < seg; i++) {
      var a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      var pt = function (p, a) {
        return [Math.sin(p) * Math.cos(a) * R, Math.cos(p) * R - 160, Math.sin(p) * Math.sin(a) * R - 1200];
      };
      var t = j / (rings - 1);
      var c = t < 0.55 ? LP.mixCol(pal.skyTop, pal.skyMid, t / 0.55)
        : LP.mixCol(pal.skyMid, pal.skyHorizon, (t - 0.55) / 0.45);
      M.quad(I, pt(p0, a1), pt(p0, a0), pt(p1, a0), pt(p1, a1), c, 1);
    }
  }
  /* sun glow disc low over the ridge */
  var sd = pal.sunDir, sunPos = [sd[0] * 3600, Math.max(240, sd[1] * 3600), -1200 + sd[2] * 3600];
  M.sphere(I, sunPos[0], sunPos[1], sunPos[2], 300, pal.sunGlow, 1, 0.5, 1, 14);
  M.sphere(I, sunPos[0], sunPos[1], sunPos[2], 150, [255, 236, 196], 1, 0.85, 1, 14);
  /* stratus + cirrus banks */
  var rng = LP.makeRng(777);
  for (i = 0; i < 26; i++) {
    var cx = (rng() - 0.5) * 5200, cy = 780 + rng() * 620, cz = -1200 + (rng() - 0.5) * 5200;
    var cc = LP.mixCol(pal.cloud, pal.skyHorizon, rng() * 0.4);
    M.sphere(I, cx, cy, cz, 190 + rng() * 260, cc, 0.82, 0.5, 0.16, 10);
    M.sphere(I, cx + 180, cy - 24, cz + 60, 130 + rng() * 150, cc, 0.82, 0.42, 0.15, 9);
  }
  return M;
};

/* Light palettes per phase of day. Values are 0..1 shader uniforms. */
LP.PALETTES = {
  dawn: {
    sunDir: [0.62, 0.34, -0.55], sunCol: [0.88, 0.62, 0.42], amb: [0.44, 0.52, 0.60],
    fog: [0.70, 0.70, 0.68], fogNear: 900, fogFar: 4600,
    skyTop: [52, 92, 148], skyMid: [132, 156, 190], skyHorizon: [248, 168, 104],
    sunGlow: [255, 166, 92], cloud: [244, 214, 196]
  },
  day: {
    sunDir: [0.45, 0.78, -0.3], sunCol: [0.8, 0.78, 0.7], amb: [0.56, 0.6, 0.64],
    fog: [0.72, 0.79, 0.84], fogNear: 1100, fogFar: 5200,
    skyTop: [62, 118, 178], skyMid: [140, 184, 216], skyHorizon: [214, 228, 228],
    sunGlow: [255, 240, 200], cloud: [250, 250, 248]
  },
  dusk: {
    sunDir: [-0.58, 0.2, -0.62], sunCol: [0.92, 0.54, 0.36], amb: [0.36, 0.40, 0.52],
    fog: [0.58, 0.50, 0.54], fogNear: 800, fogFar: 4200,
    skyTop: [44, 58, 110], skyMid: [116, 96, 140], skyHorizon: [250, 128, 72],
    sunGlow: [255, 128, 66], cloud: [216, 170, 170]
  },
  showroom: {
    sunDir: [0.35, 0.75, 0.85], sunCol: [1.05, 0.95, 0.78], amb: [0.62, 0.66, 0.68],
    fog: [0.07, 0.16, 0.17], fogNear: 900, fogFar: 3000,
    skyTop: [10, 34, 38], skyMid: [14, 44, 48], skyHorizon: [18, 54, 56],
    sunGlow: [255, 220, 170], cloud: [30, 70, 74]
  }
};
