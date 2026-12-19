'use strict';
/* LANTERN POST — flight HUD: enamel-and-brass masthead, post checklist,
   valley chart, blueprint airframe with pouches aboard, approach
   profile, radio log, decision cards, and a solid eight-gauge row
   whose dials carry their numbers inside the dial. Cockpit mode
   condenses the side columns so the windshield stays ~800px wide
   with no centre post. */
LP.PAPER = '#f3ead2'; LP.PAPER2 = '#e9dcbc'; LP.INK = '#2c2418';
LP.PLATE = '#14282a'; LP.PLATE2 = '#1b3436'; LP.BRASS = '#c9a45c';
LP.RED = '#a63a2e'; LP.TEAL = '#17706a'; LP.CREAM = '#f6eeda';

LP.ui = {
  rect: function (c, x, y, w, h, fill, stroke, lw) {
    if (fill) { c.fillStyle = fill; c.fillRect(x, y, w, h); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1.5; c.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5); }
  },
  paper: function (c, x, y, w, h) {
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 10; c.shadowOffsetY = 3;
    this.rect(c, x, y, w, h, LP.PAPER, '#8a6f42', 2);
    c.restore();
    this.rect(c, x + 5, y + 5, w - 10, h - 10, null, 'rgba(138,111,66,0.55)', 1);
  },
  plate: function (c, x, y, w, h) {
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 10; c.shadowOffsetY = 3;
    this.rect(c, x, y, w, h, LP.PLATE, LP.BRASS, 2);
    c.restore();
    this.rect(c, x + 4, y + 4, w - 8, h - 8, null, 'rgba(201,164,92,0.5)', 1);
    /* rivets */
    c.fillStyle = LP.BRASS;
    [[x + 9, y + 9], [x + w - 9, y + 9], [x + 9, y + h - 9], [x + w - 9, y + h - 9]].forEach(function (p) {
      c.beginPath(); c.arc(p[0], p[1], 2.2, 0, 7); c.fill();
    });
  },
  text: function (c, str, x, y, font, colour, align) {
    c.font = font; c.fillStyle = colour; c.textAlign = align || 'left'; c.textBaseline = 'alphabetic';
    c.fillText(str, x, y);
  },
  tracked: function (c, str, x, y, font, colour, align, spacing) {
    c.font = font; c.fillStyle = colour; c.textBaseline = 'alphabetic';
    var widths = [], total = 0, i;
    for (i = 0; i < str.length; i++) { var w = c.measureText(str[i]).width; widths.push(w); total += w + (spacing || 2); }
    total -= spacing || 2;
    var cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
    c.textAlign = 'left';
    for (i = 0; i < str.length; i++) { c.fillText(str[i], cx, y); cx += widths[i] + (spacing || 2); }
    return total;
  },
  lantern: function (c, x, y, s, glow) {
    c.save(); c.translate(x, y); c.scale(s, s);
    if (glow) {
      var g = c.createRadialGradient(0, 0, 2, 0, 0, 30);
      g.addColorStop(0, 'rgba(255,196,110,0.55)'); g.addColorStop(1, 'rgba(255,196,110,0)');
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, 30, 0, 7); c.fill();
    }
    c.fillStyle = '#f2b25c';
    c.beginPath(); c.ellipse(0, 0, 11, 14, 0, 0, 7); c.fill();
    c.strokeStyle = 'rgba(146,92,40,0.8)'; c.lineWidth = 1.1;
    [-7, -3.5, 0, 3.5, 7].forEach(function (rx) {
      c.beginPath(); c.ellipse(0, 0, Math.abs(rx) + 1.5, 14, 0, 0, 7); c.stroke();
    });
    c.fillStyle = '#8a5c28'; c.fillRect(-6, -17, 12, 3.4); c.fillRect(-6, 13.6, 12, 3.4);
    c.strokeStyle = '#a63a2e'; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(0, 17); c.lineTo(0, 24); c.stroke();
    c.restore();
  },
  button: function (c, x, y, w, h, label, action, opts) {
    opts = opts || {};
    var S = LP.S;
    var hover = S.mouse.x >= x && S.mouse.x <= x + w && S.mouse.y >= y && S.mouse.y <= y + h;
    var fill = opts.red ? (hover ? '#bc4636' : '#9c3629') : (hover ? '#24504e' : LP.PLATE);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    this.rect(c, x, y, w, h, fill, LP.BRASS, 2);
    c.restore();
    this.rect(c, x + 4, y + 4, w - 8, h - 8, null, 'rgba(246,238,218,0.35)', 1);
    c.fillStyle = LP.BRASS;
    [[x + 16, y + h / 2], [x + w - 16, y + h / 2]].forEach(function (p) {
      c.save(); c.translate(p[0], p[1]); c.rotate(Math.PI / 4); c.fillRect(-3.4, -3.4, 6.8, 6.8); c.restore();
    });
    this.tracked(c, label, x + w / 2, y + h / 2 + (opts.fontSize || 17) * 0.36,
      'bold ' + (opts.fontSize || 17) + 'px Arial', LP.CREAM, 'center', 2.4);
    S.buttons.push({ x: x, y: y, w: w, h: h, action: action, data: opts.data });
  },
  screenHeader: function (c, title, sub) {
    this.rect(c, 0, 0, 1280, 104, 'rgba(13,30,31,0.92)');
    c.fillStyle = LP.BRASS; c.fillRect(0, 102, 1280, 2.5);
    this.tracked(c, 'VALLEY POSTAL SERVICE · DAWN MAIL DIVISION', 48, 32, 'bold 12px Arial', '#d8b878', 'left', 2.6);
    this.text(c, title, 46, 76, 'bold 44px Georgia, serif', LP.CREAM);
    this.tracked(c, sub, 48, 96, 'bold 12.5px Arial', '#cfe0d8', 'left', 1.8);
    this.lantern(c, 1172, 44, 1.15, true);
    c.strokeStyle = 'rgba(201,164,92,0.7)'; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(1096, 52); c.lineTo(1144, 52); c.moveTo(1200, 52); c.lineTo(1248, 52); c.stroke();
    this.tracked(c, 'LANTERN   POST', 1172, 88, 'bold 11px Arial', '#d8b878', 'center', 2);
  },
  leader: function (c, x0, x1, y) {
    c.fillStyle = 'rgba(90,72,44,0.65)';
    for (var x = x0; x < x1; x += 7) c.fillRect(x, y, 2, 1.6);
  }
};

LP.drawGauge = function (c, cx, cy, r, label, value, min, max, numbers, valueText, redFrom) {
  var a0 = Math.PI * 0.78, a1 = Math.PI * 2.22;
  var ang = function (v) { return a0 + (LP.clamp(v, min, max) - min) / (max - min) * (a1 - a0); };
  c.save();
  var g = c.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.2, cx, cy, r);
  g.addColorStop(0, '#2a3a3a'); g.addColorStop(1, '#0d1a1b');
  c.fillStyle = g; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill();
  c.strokeStyle = LP.BRASS; c.lineWidth = 3; c.stroke();
  c.strokeStyle = 'rgba(246,238,218,0.35)'; c.lineWidth = 1;
  c.beginPath(); c.arc(cx, cy, r - 4.5, 0, 7); c.stroke();
  if (redFrom !== undefined) {
    c.strokeStyle = '#d8543e'; c.lineWidth = 4.5;
    c.beginPath(); c.arc(cx, cy, r - 8, ang(redFrom), a1); c.stroke();
  }
  for (var i = 0; i <= 24; i++) {
    var v = min + (max - min) * i / 24, a = ang(v), major = i % 6 === 0;
    c.strokeStyle = major ? LP.CREAM : 'rgba(246,238,218,0.55)';
    c.lineWidth = major ? 2.4 : 1.2;
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * (r - (major ? 13 : 9)), cy + Math.sin(a) * (r - (major ? 13 : 9)));
    c.lineTo(cx + Math.cos(a) * (r - 5.5), cy + Math.sin(a) * (r - 5.5));
    c.stroke();
  }
  /* needle under the numerals so digits are never half-covered */
  var na = ang(value);
  c.strokeStyle = '#f0c46a'; c.lineWidth = 3.4; c.lineCap = 'round';
  c.beginPath();
  c.moveTo(cx - Math.cos(na) * r * 0.22, cy - Math.sin(na) * r * 0.22);
  c.lineTo(cx + Math.cos(na) * (r - 15), cy + Math.sin(na) * (r - 15));
  c.stroke();
  c.fillStyle = '#0d1a1b'; c.beginPath(); c.arc(cx, cy, 5.5, 0, 7); c.fill();
  c.strokeStyle = LP.BRASS; c.lineWidth = 1.6; c.stroke();
  /* numerals inside the dial, wide-spaced, bright with dark halo */
  c.font = 'bold 10.5px "Courier New", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
  numbers.forEach(function (n) {
    var a = ang(n[0]);
    var nx = cx + Math.cos(a) * (r - 20), ny = cy + Math.sin(a) * (r - 20);
    c.fillStyle = 'rgba(0,0,0,0.75)';
    c.fillText(n[1], nx + 1, ny + 1);
    c.fillStyle = '#fdf6e0';
    c.fillText(n[1], nx, ny);
  });
  LP.ui.tracked(c, label, cx, cy + r * 0.52,
    label.length > 6 ? 'bold 8.5px Arial' : 'bold 9.5px Arial', '#d8b878', 'center', label.length > 6 ? 0.6 : 1);
  /* value window */
  LP.ui.rect(c, cx - 31, cy + r - 4, 62, 19, '#0a1516', 'rgba(201,164,92,0.8)', 1.2);
  LP.ui.text(c, valueText, cx, cy + r + 10.5, 'bold 16px "Courier New", monospace', LP.CREAM, 'center');
  c.restore();
};

LP.drawFlightHUD = function (c) {
  var S = LP.S, p = S.plane, so = LP.sortie(), front = LP.front(), ui = LP.ui;
  var cockpit = S.camera === 'cockpit';
  var headingDeg = ((LP.deg(p.heading) % 360) + 360) % 360;
  var speedKt = Math.round(p.speed * 2.6), altFt = Math.max(0, Math.round((p.y - 9.5) * 2.2));

  /* cockpit frame first: slim A-pillars far out, header, low cowl.
     No centre post; the windshield stays about 800px wide. */
  if (cockpit) {
    c.fillStyle = '#18282a';
    c.beginPath(); c.moveTo(238, 66); c.lineTo(272, 66); c.lineTo(306, 596); c.lineTo(252, 596); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(1042, 66); c.lineTo(1008, 66); c.lineTo(974, 596); c.lineTo(1028, 596); c.closePath(); c.fill();
    c.fillStyle = 'rgba(201,164,92,0.65)';
    c.fillRect(268, 66, 3, 530); c.fillRect(1009, 66, 3, 530);
    /* low narrow cowl with a slim red stripe, below the sightline */
    c.fillStyle = '#e9dfc6';
    c.beginPath(); c.moveTo(500, 596); c.lineTo(560, 548); c.lineTo(720, 548); c.lineTo(780, 596); c.closePath(); c.fill();
    c.fillStyle = '#a63a2e';
    c.beginPath(); c.moveTo(628, 596); c.lineTo(636, 548); c.lineTo(644, 548); c.lineTo(652, 596); c.closePath(); c.fill();
    c.fillStyle = '#22363a';
    c.beginPath(); c.moveTo(252, 596); c.lineTo(306, 500); c.lineTo(380, 596); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(1028, 596); c.lineTo(974, 500); c.lineTo(900, 596); c.closePath(); c.fill();
  }

  /* ---- masthead ---- */
  ui.plate(c, 10, 8, 1260, 58);
  ui.lantern(c, 46, 37, 0.82, true);
  ui.tracked(c, 'LANTERN POST', 74, 38, 'bold 25px Georgia, serif', LP.CREAM, 'left', 3.2);
  ui.tracked(c, 'SORTIE ' + (S.sortieIdx + 1) + ' OF 12 · ' + so.from.toUpperCase() + ' TO ' + so.to.toUpperCase() + ' · ' + so.light.toUpperCase(),
    76, 56, 'bold 10.5px Arial', '#b9cdc2', 'left', 1.5);
  ui.tracked(c, 'LANTERNS GO OUT IN', 640, 26, 'bold 11px Arial', '#d8b878', 'center', 2.6);
  ui.text(c, LP.fmtTime(S.timer), 640, 58, 'bold 34px "Courier New", monospace',
    S.timer < 25 && S.phase === 'fly' ? '#ff9a7a' : '#f6d488', 'center');
  ui.tracked(c, 'SCORE', 1006, 24, 'bold 11px Arial', '#d8b878', 'right', 2.6);
  ui.text(c, LP.pad(S.score, 6), 1006, 49, 'bold 26px "Courier New", monospace', LP.CREAM, 'right');
  ui.tracked(c, 'MAIL ' + S.mailDone + '/2 · GATES ' + S.gatesHit + '/6 · STAMPS ' + S.stamps,
    1006, 61, 'bold 10px Arial', '#b9cdc2', 'right', 1.1);
  /* pause + mute chips */
  [[1022, '❚❚', 'PAUSE', 'pause'], [1096, S.muted ? '✕' : '♪', 'MUTE', 'mute']].forEach(function (chip) {
    ui.rect(c, chip[0], 14, 62, 46, '#1d3638', 'rgba(201,164,92,0.75)', 1.4);
    ui.text(c, chip[1], chip[0] + 31, 40, 'bold 19px Arial', LP.CREAM, 'center');
    ui.tracked(c, chip[2], chip[0] + 31, 55, 'bold 9px Arial', '#b9cdc2', 'center', 1.8);
    S.buttons.push({ x: chip[0], y: 14, w: 62, h: 46, action: chip[3] });
  });
  ui.rect(c, 1168, 14, 92, 46, '#1d3638', 'rgba(201,164,92,0.75)', 1.4);
  ui.tracked(c, cockpit ? 'COCKPIT' : 'CHASE', 1214, 34, 'bold 12px Arial', LP.CREAM, 'center', 1.6);
  ui.tracked(c, 'CAMERA C', 1214, 52, 'bold 9px Arial', '#b9cdc2', 'center', 1.6);
  S.buttons.push({ x: 1168, y: 14, w: 92, h: 46, action: 'camera' });

  /* ---- compass strip ---- */
  ui.plate(c, 472, 72, 336, 28);
  c.save(); c.beginPath(); c.rect(478, 75, 324, 22); c.clip();
  for (var d = -60; d <= 60; d += 15) {
    var hd = Math.round((headingDeg + d) / 15) * 15;
    var off = LP.wrapAngle(LP.rad(hd) - p.heading);
    var cxp = 640 + LP.deg(off) * 5.2;
    var label = ((hd % 360) + 360) % 360;
    var txt = label === 0 ? 'N' : label === 90 ? 'E' : label === 180 ? 'S' : label === 270 ? 'W' : String(label);
    ui.text(c, txt, cxp, 92, 'bold 12px "Courier New", monospace', label === 0 ? '#f6d488' : '#cfe0d8', 'center');
  }
  c.restore();
  c.fillStyle = '#d8543e';
  c.beginPath(); c.moveTo(634, 72); c.lineTo(646, 72); c.lineTo(640, 81); c.closePath(); c.fill();

  /* ---- headline band ---- */
  if (S.headlineT > 0 && S.headline) {
    ui.plate(c, 400, 108, 480, 46);
    ui.lantern(c, 428, 131, 0.62, true); ui.lantern(c, 852, 131, 0.62, true);
    ui.tracked(c, S.headline, 640, 130, 'bold 21px Georgia, serif', LP.CREAM, 'center', 2);
    if (S.headlineSub) ui.tracked(c, S.headlineSub, 640, 147, 'bold 10px Arial', '#d8b878', 'center', 1.3);
  }

  /* ---- checklist (condensed in cockpit) ---- */
  var clW = cockpit ? 232 : 302, clX = 18, clY = 96;
  var items = LP.checklist();
  var rowH = cockpit ? 24 : 27, clH = 62 + items.length * rowH + 26;
  ui.paper(c, clX, clY, clW, clH);
  ui.tracked(c, 'POST CHECKLIST', clX + 16, clY + 24, 'bold 10px Arial', LP.RED, 'left', 2);
  ui.text(c, 'Post Checklist', clX + 15, clY + 47, 'bold 20px Georgia, serif', LP.INK);
  ui.tracked(c, 'NO. ' + LP.pad(S.sortieIdx + 1, 2) + '/12', clX + clW - 14, clY + 24, 'bold 10.5px Arial', LP.RED, 'right', 1.4);
  var entered = S.gates.filter(function (g) { return g.state !== 'todo'; }).length;
  if (!cockpit) ui.tracked(c, entered + ' OF 6 ENTERED', clX + clW - 14, clY + 44, 'bold 9.5px Arial', '#7a6440', 'right', 1.2);
  c.strokeStyle = 'rgba(90,72,44,0.6)'; c.lineWidth = 1.2;
  c.beginPath(); c.moveTo(clX + 14, clY + 54); c.lineTo(clX + clW - 14, clY + 54); c.stroke();
  items.forEach(function (item, i) {
    var iy = clY + 62 + i * rowH;
    ui.rect(c, clX + 15, iy + 3, 15, 15, item.done ? LP.TEAL : '#fffaf0', '#6a5636', 1.6);
    if (item.done) {
      c.strokeStyle = '#fff'; c.lineWidth = 2.6; c.lineCap = 'round';
      c.beginPath(); c.moveTo(clX + 18, iy + 11); c.lineTo(clX + 22.5, iy + 15.5); c.lineTo(clX + 28.5, iy + 5.5); c.stroke();
    }
    var label = item.label;
    if (cockpit) {
      label = label.replace('Take off from ', 'Take off — ')
        .replace('Thread winding lanterns', 'Thread lanterns')
        .replace(/^Land at (.+) strip$/, 'Land — $1')
        .replace('Beat the lanterns-out clock', 'Beat the clock');
    }
    c.font = (cockpit ? '600 13.5px' : '600 15px') + ' Arial';
    while (c.measureText(label).width > clW - 52 && label.length > 4) label = label.slice(0, -2);
    ui.text(c, label, clX + 39, iy + 16, c.font, item.done ? LP.TEAL : LP.INK);
  });
  ui.rect(c, clX + 8, clY + clH - 24, clW - 16, 18, LP.PLATE);
  ui.tracked(c, cockpit
      ? 'WIND — ' + front.dir + ' ' + Math.round(S.windKt) + ' KT'
      : 'WIND — ' + front.name.toUpperCase() + ' ' + front.dir + ' ' + Math.round(S.windKt) + ' KT',
    clX + clW / 2, clY + clH - 11, 'bold 10px Arial', '#f6d488', 'center', 1.1);

  /* ---- valley chart: clean survey paper, two stepped green hill
     masses, pale valley floor, thick teal river, thick dashed red
     route DEP -> gates 1-6 -> ARR, numbered diamond gates ---- */
  var chW = cockpit ? 232 : 302, chH = cockpit ? 196 : 194, chX = 18, chY = 596 - chH - 2;
  ui.paper(c, chX, chY, chW, chH);
  ui.tracked(c, 'VALLEY CHART', chX + 14, chY + 20, 'bold 11px Arial', LP.INK, 'left', 2);
  ui.tracked(c, 'S.' + (S.sortieIdx + 1), chX + chW - 14, chY + 20, 'bold 11px Arial', LP.RED, 'right', 1.4);
  /* markers clamped inside the chart inset, however wide the course */
  var mapX = function (wx) {
    return LP.clamp(chX + 18 + (wx + 720) / 1440 * (chW - 36), chX + 16, chX + chW - 16);
  };
  var mapZ = function (wz) {
    return LP.clamp(chY + 32 + (420 - wz) / 3200 * (chH - 66), chY + 34, chY + chH - 36);
  };
  c.save(); c.beginPath(); c.rect(chX + 8, chY + 26, chW - 16, chH - 54); c.clip();
  c.fillStyle = '#efe6c8'; c.fillRect(chX + 8, chY + 26, chW - 16, chH - 54);
  /* two hill masses: stepped green wash, terrace lines parallel to the
     valley edge, one clean ridge line each side */
  var hillEdge = function (side, inset) {
    var pts = [], steps = 9;
    for (var i = 0; i <= steps; i++) {
      var f = i / steps;
      var bulge = Math.sin(f * Math.PI * 2.1 + (side < 0 ? 0.4 : 2.2)) * chW * 0.055
        + Math.sin(f * Math.PI * 5.3) * chW * 0.018;
      var ex = side < 0
        ? chX + 8 + chW * 0.30 - inset + bulge
        : chX + chW - 8 - chW * 0.30 + inset - bulge;
      pts.push([ex, chY + 26 + f * (chH - 54)]);
    }
    return pts;
  };
  [-1, 1].forEach(function (side) {
    var washes = ['rgba(126,158,92,0.55)', 'rgba(104,140,80,0.6)', 'rgba(82,120,68,0.65)'];
    for (var layer = 0; layer < 3; layer++) {
      var edge = hillEdge(side, layer * chW * 0.075);
      c.fillStyle = washes[layer];
      c.beginPath();
      if (side < 0) {
        c.moveTo(chX + 8, chY + 26);
        edge.forEach(function (p) { c.lineTo(p[0], p[1]); });
        c.lineTo(chX + 8, chY + chH - 28);
      } else {
        c.moveTo(chX + chW - 8, chY + 26);
        edge.forEach(function (p) { c.lineTo(p[0], p[1]); });
        c.lineTo(chX + chW - 8, chY + chH - 28);
      }
      c.closePath(); c.fill();
      c.strokeStyle = 'rgba(74,104,58,0.75)'; c.lineWidth = layer === 0 ? 1.8 : 1.2;
      c.beginPath();
      edge.forEach(function (p, i) { if (i === 0) c.moveTo(p[0], p[1]); else c.lineTo(p[0], p[1]); });
      c.stroke();
    }
  });
  /* thick teal river with a pale halo, winding down the valley */
  c.lineCap = 'round'; c.lineJoin = 'round';
  [['rgba(246,240,216,0.95)', 9], ['#2e7d8c', 5.6], ['rgba(140,205,210,0.65)', 2]].forEach(function (style) {
    c.strokeStyle = style[0]; c.lineWidth = style[1]; c.beginPath();
    for (var rz = 420; rz >= -2780; rz -= 100) {
      var rx = mapX(LP.riverX(rz)), ry = mapZ(rz);
      if (rz === 420) c.moveTo(rx, ry); else c.lineTo(rx, ry);
    }
    c.stroke();
  });
  /* route: thick dashed red with paper halo, DEP -> gates 1-6 -> ARR */
  var routePts = [[0, LP.DEP.z]].concat(S.gates.map(function (g) { return [g.x, g.z]; }), [[0, LP.ARR.z]]);
  [['rgba(250,244,222,0.95)', 6.4], ['#b03327', 3.4]].forEach(function (style) {
    c.strokeStyle = style[0]; c.lineWidth = style[1]; c.setLineDash([7, 4.5]); c.beginPath();
    routePts.forEach(function (pt, i) {
      var px = mapX(pt[0]), py = mapZ(pt[1]);
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    });
    c.stroke(); c.setLineDash([]);
  });
  /* drop greens */
  LP.DROPS.forEach(function (dr) {
    c.fillStyle = '#7a4a9e';
    c.save(); c.translate(mapX(dr.x), mapZ(dr.z)); c.rotate(Math.PI / 4);
    c.fillRect(-4.5, -4.5, 9, 9); c.restore();
  });
  /* gates as big numbered diamonds: passed teal, next red with a
     pulsing ring, ahead amber */
  var next = LP.nextGate();
  S.gates.forEach(function (g) {
    var gx = mapX(g.x), gy = mapZ(g.z);
    if (g === next) {
      c.strokeStyle = 'rgba(200,52,40,' + (0.6 + Math.sin(S.time * 4) * 0.35) + ')'; c.lineWidth = 2.6;
      c.beginPath(); c.arc(gx, gy, 12.5 + Math.sin(S.time * 4) * 2, 0, 7); c.stroke();
    }
    c.save(); c.translate(gx, gy); c.rotate(Math.PI / 4);
    c.fillStyle = g === next ? '#c83428'
      : g.state === 'passed' ? LP.TEAL : g.state === 'missed' ? '#9a948a' : '#f0a83e';
    c.fillRect(-7.2, -7.2, 14.4, 14.4);
    c.strokeStyle = '#fff6e0'; c.lineWidth = 1.8; c.strokeRect(-7.2, -7.2, 14.4, 14.4);
    c.restore();
    ui.text(c, String(g.idx + 1), gx, gy + 4, 'bold 11px Arial', '#fffaf0', 'center');
  });
  /* strip labels on paper backing, clamped inside the border */
  [[0, LP.DEP.z, 'DEP 18'], [0, LP.ARR.z, 'ARR 36']].forEach(function (lab) {
    var lx = LP.clamp(mapX(lab[0]) + 34, chX + 40, chX + chW - 40);
    var ly = LP.clamp(mapZ(lab[1]), chY + 42, chY + chH - 44);
    ui.rect(c, lx - 29, ly - 10, 58, 19, 'rgba(250,244,222,0.96)', '#8a6f42', 1.2);
    ui.tracked(c, lab[2], lx, ly + 4, 'bold 11px Arial', LP.INK, 'center', 1.2);
    c.fillStyle = LP.INK;
    c.fillRect(mapX(lab[0]) - 2.2, mapZ(lab[1]) - 7, 4.4, 14);              /* strip tick */
  });
  /* wind arrow + KT on its own plate, inside the border */
  var wax = chX + chW - 52, way = chY + 46;
  ui.rect(c, wax - 31, way - 14, 62, 26, 'rgba(250,244,222,0.96)', '#8a6f42', 1.2);
  var wdir = S.windDirSign;
  c.strokeStyle = LP.INK; c.lineWidth = 2;
  c.beginPath(); c.moveTo(wax - 22 * wdir, way - 1); c.lineTo(wax + 6 * wdir, way - 1); c.stroke();
  c.beginPath(); c.moveTo(wax + 12 * wdir, way - 1); c.lineTo(wax + 3 * wdir, way - 5.5);
  c.lineTo(wax + 3 * wdir, way + 3.5); c.closePath(); c.fillStyle = LP.INK; c.fill();
  ui.text(c, Math.round(S.windKt) + ' KT', wax + 17, way + 4, 'bold 10.5px Arial', LP.INK, 'center');
  /* plane marker: white halo, red arrow, heading tick */
  var pmx = mapX(p.x), pmy = mapZ(p.z);
  c.fillStyle = 'rgba(255,250,238,0.92)';
  c.beginPath(); c.arc(pmx, pmy, 11.5, 0, 7); c.fill();
  c.strokeStyle = '#b03327'; c.lineWidth = 1.8; c.stroke();
  c.save(); c.translate(pmx, pmy); c.rotate(p.heading);
  c.fillStyle = LP.RED;
  c.beginPath(); c.moveTo(0, -9.5); c.lineTo(6, 6.5); c.lineTo(0, 3.2); c.lineTo(-6, 6.5); c.closePath(); c.fill();
  c.strokeStyle = '#7c241c'; c.lineWidth = 1.4;
  c.beginPath(); c.moveTo(0, -9.5); c.lineTo(0, -14); c.stroke();
  c.restore();
  c.restore();
  /* scale bar + north arrow, neat inside the border */
  var scY = chY + chH - 15;
  c.strokeStyle = LP.INK; c.lineWidth = 1.8;
  c.beginPath(); c.moveTo(chX + 40, scY); c.lineTo(chX + 40 + (chW - 104), scY); c.stroke();
  [[0, '0'], [0.5, '1 KM'], [1, '2']].forEach(function (tick) {
    var tx = chX + 40 + tick[0] * (chW - 104);
    c.beginPath(); c.moveTo(tx, scY - 4.5); c.lineTo(tx, scY + 4.5); c.stroke();
    ui.text(c, tick[1], tx, scY - 8, 'bold 9.5px Arial', LP.INK, 'center');
  });
  c.fillStyle = LP.INK;
  c.beginPath(); c.moveTo(chX + 20, scY - 12); c.lineTo(chX + 25, scY + 2);
  c.lineTo(chX + 20, scY - 1.5); c.lineTo(chX + 15, scY + 2); c.closePath(); c.fill();
  ui.text(c, 'N', chX + 20, scY + 13, 'bold 10.5px Arial', LP.INK, 'center');

  /* ---- airframe blueprint + pouches aboard ---- */
  var afW = cockpit ? 204 : 240, afH = cockpit ? 186 : 212, afX = 1262 - afW, afY = 96;
  ui.plate(c, afX, afY, afW, afH);
  ui.tracked(c, 'AIRFRAME', afX + 14, afY + 22, 'bold 12px Arial', '#d8b878', 'left', 2.2);
  ui.text(c, LP.airframeSound() + '%', afX + afW - 14, afY + 26, 'bold 24px Georgia, serif', LP.CREAM, 'right');
  ui.tracked(c, 'SOUND · FEATS ' + LP.featCount() + '/12', afX + afW - 14, afY + 42, 'bold 9.5px Arial', '#b9cdc2', 'right', 1.2);
  /* blueprint top view */
  var bx = afX + afW / 2, by = afY + (cockpit ? 70 : 84), bs = cockpit ? 0.54 : 0.76;
  c.strokeStyle = 'rgba(160,205,215,0.28)'; c.lineWidth = 1;
  for (var gl = -3; gl <= 3; gl++) {
    c.beginPath(); c.moveTo(bx + gl * 26 * bs, by - 52 * bs); c.lineTo(bx + gl * 26 * bs, by + 52 * bs); c.stroke();
    c.beginPath(); c.moveTo(bx - 88 * bs, by + gl * 17 * bs); c.lineTo(bx + 88 * bs, by + gl * 17 * bs); c.stroke();
  }
  var dmgCol = function (v) { return v > 24 ? '#ff8a6a' : v > 8 ? '#f6d488' : '#bfe3ea'; };
  c.lineWidth = 2;
  c.strokeStyle = dmgCol(S.damage.FUSE);
  c.beginPath(); c.ellipse(bx, by, 11 * bs, 48 * bs, 0, 0, 7); c.stroke();
  c.strokeStyle = dmgCol(S.damage['WING L']);
  c.beginPath(); c.moveTo(bx - 6 * bs, by - 12 * bs); c.lineTo(bx - 86 * bs, by - 4 * bs);
  c.lineTo(bx - 86 * bs, by + 8 * bs); c.lineTo(bx - 6 * bs, by + 10 * bs); c.closePath(); c.stroke();
  c.strokeStyle = dmgCol(S.damage['WING R']);
  c.beginPath(); c.moveTo(bx + 6 * bs, by - 12 * bs); c.lineTo(bx + 86 * bs, by - 4 * bs);
  c.lineTo(bx + 86 * bs, by + 8 * bs); c.lineTo(bx + 6 * bs, by + 10 * bs); c.closePath(); c.stroke();
  c.strokeStyle = dmgCol(S.damage.TAIL);
  c.beginPath(); c.moveTo(bx - 30 * bs, by + 44 * bs); c.lineTo(bx + 30 * bs, by + 44 * bs);
  c.lineTo(bx + 26 * bs, by + 52 * bs); c.lineTo(bx - 26 * bs, by + 52 * bs); c.closePath(); c.stroke();
  c.strokeStyle = dmgCol(S.damage.ENG);
  c.beginPath(); c.arc(bx, by - 46 * bs, 8 * bs, 0, 7); c.stroke();
  c.beginPath(); c.moveTo(bx - 20 * bs, by - 46 * bs); c.lineTo(bx + 20 * bs, by - 46 * bs); c.stroke();
  var rows = [['ENG', S.damage.ENG, 'WING L', S.damage['WING L']],
    ['WING R', S.damage['WING R'], 'TAIL', S.damage.TAIL],
    ['GEAR', S.damage.GEAR, 'FUSE', S.damage.FUSE]];
  rows.forEach(function (row, i) {
    var ry = afY + afH - 78 + i * 17;
    ui.tracked(c, row[0], afX + 14, ry, 'bold 10.5px Arial', '#b9cdc2', 'left', 1);
    ui.text(c, String(Math.round(row[1])), afX + afW / 2 - 16, ry, 'bold 12px "Courier New", monospace', dmgCol(row[1]), 'right');
    ui.tracked(c, row[2], afX + afW / 2 + 4, ry, 'bold 10.5px Arial', '#b9cdc2', 'left', 1);
    ui.text(c, String(Math.round(row[3])), afX + afW - 16, ry, 'bold 12px "Courier New", monospace', dmgCol(row[3]), 'right');
  });
  /* pouches aboard — the one place aboard mail is shown */
  var py2 = afY + afH - 22;
  ui.tracked(c, 'POUCHES', afX + 14, py2 + 4, 'bold 10.5px Arial', '#b9cdc2', 'left', 1.2);
  for (var pi = 0; pi < 2; pi++) {
    var ex = afX + (cockpit ? 60 : 86) + pi * (cockpit ? 33 : 38), aboard = pi < S.pouchesLeft;
    ui.rect(c, ex, py2 - 8, 32, 19, aboard ? '#f3ead2' : 'rgba(120,130,128,0.35)', aboard ? '#8a6f42' : 'rgba(160,170,168,0.4)', 1.2);
    c.strokeStyle = aboard ? '#a63a2e' : 'rgba(160,170,168,0.5)'; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(ex, py2 - 8); c.lineTo(ex + 16, py2 + 3); c.lineTo(ex + 32, py2 - 8); c.stroke();
  }
  ui.text(c, S.pouchesLeft + ' ABOARD', afX + afW - 14, py2 + 4, 'bold 12px Arial',
    S.pouchesLeft === 0 ? '#ff9a7a' : LP.CREAM, 'right');

  /* ---- approach profile (final) ---- */
  var distToStrip = Math.max(0, p.z - LP.ARR.stripZ0);
  var showApproach = entered >= 4 || distToStrip < 900;
  if (showApproach) {
    var apW = afW, apH = 164, apX = afX, apY = afY + afH + 10;
    ui.plate(c, apX, apY, apW, apH);
    ui.tracked(c, 'APPROACH PROFILE', apX + 14, apY + 21, 'bold 11px Arial', '#d8b878', 'left', 1.8);
    var gx0 = apX + 36, gx1 = apX + apW - 16, gy0 = apY + 34, gy1 = apY + 104;
    var idealFt = Math.min(440, distToStrip * 0.62);
    var devFt = Math.round(altFt - idealFt);
    /* glide corridor ±45ft shaded */
    var yFor = function (ft) { return gy1 - LP.clamp(ft, 0, 460) / 460 * (gy1 - gy0); };
    var xFor = function (dist) { return gx1 - LP.clamp(dist, 0, 1500) / 1500 * (gx1 - gx0); };
    c.fillStyle = 'rgba(23,112,106,0.4)';
    c.beginPath();
    c.moveTo(xFor(1500), yFor(485)); c.lineTo(xFor(0), yFor(45));
    c.lineTo(xFor(0), yFor(0)); c.lineTo(xFor(1500), yFor(395));
    c.closePath(); c.fill();
    c.strokeStyle = '#7fd8c8'; c.lineWidth = 2; c.setLineDash([5, 4]);
    c.beginPath(); c.moveTo(xFor(1500), yFor(440)); c.lineTo(xFor(0), yFor(0)); c.stroke(); c.setLineDash([]);
    c.strokeStyle = 'rgba(246,238,218,0.35)'; c.lineWidth = 1;
    [0, 150, 300].forEach(function (ft) {
      c.beginPath(); c.moveTo(gx0, yFor(ft)); c.lineTo(gx1, yFor(ft)); c.stroke();
      ui.text(c, String(ft), gx0 - 5, yFor(ft) + 3.5, 'bold 9.5px Arial', '#b9cdc2', 'right');
    });
    ui.tracked(c, 'FT', apX + 14, gy0 + 4, 'bold 9.5px Arial', '#b9cdc2', 'left', 1);
    [[1400, '1400'], [700, '700'], [0, 'STRIP']].forEach(function (tick) {
      ui.text(c, tick[1], xFor(tick[0]), gy1 + 15, 'bold 9.5px Arial', '#b9cdc2', 'center');
    });
    /* flown profile trace from history */
    if (S.history.length > 2) {
      c.strokeStyle = 'rgba(246,212,136,0.75)'; c.lineWidth = 1.8; c.beginPath();
      S.history.slice(-40).forEach(function (hst, i, arr) {
        var hx = gx0 + i / Math.max(1, arr.length - 1) * (xFor(distToStrip) - gx0);
        var hy = yFor(hst.alt * 2.2);
        if (i === 0) c.moveTo(hx, hy); else c.lineTo(hx, hy);
      });
      c.stroke();
    }
    var dotX = xFor(distToStrip), dotY = yFor(altFt);
    c.fillStyle = '#f6d488'; c.beginPath(); c.arc(dotX, dotY, 5, 0, 7); c.fill();
    c.strokeStyle = LP.INK; c.lineWidth = 1.4; c.stroke();
    ui.text(c, Math.round(distToStrip) + ' m', apX + 14, apY + apH - 34, 'bold 15px "Courier New", monospace', LP.CREAM);
    ui.text(c, 'DEV ' + (devFt >= 0 ? '+' : '') + devFt + ' FT', apX + apW - 14, apY + apH - 34,
      'bold 13px "Courier New", monospace', Math.abs(devFt) <= 45 ? '#7fd8c8' : '#f6d488', 'right');
    var status = Math.abs(devFt) <= 45 ? 'ON GLIDE — LAND SLOW' : devFt > 45 ? 'HIGH — EASE DOWN' : 'LOW — ADD POWER';
    ui.tracked(c, status, apX + apW / 2, apY + apH - 13, 'bold 11.5px Arial',
      Math.abs(devFt) <= 45 ? '#7fd8c8' : '#f6d488', 'center', 1.4);
  }

  /* ---- radio log ---- */
  if (cockpit) {
    var rdX = 18, rdY = clY + clH + 8, rdW = 232, rdH = 66;
    ui.plate(c, rdX, rdY, rdW, rdH);
    ui.tracked(c, 'RADIO', rdX + 12, rdY + 18, 'bold 10px Arial', '#d8b878', 'left', 2);
    ui.tracked(c, S.radioWho, rdX + rdW - 12, rdY + 18, 'bold 9px Arial', '#b9cdc2', 'right', 0.8);
    c.font = 'italic 12.5px Georgia, serif'; c.fillStyle = LP.CREAM;
    var words = ('\u201C' + S.radio + '\u201D').split(' '), line = '', ly = rdY + 38;
    words.forEach(function (w) {
      if (c.measureText(line + w).width > rdW - 24 && line) { c.fillText(line, rdX + 12, ly); ly += 16; line = ''; }
      line += w + ' ';
    });
    if (line && ly < rdY + rdH - 4) c.fillText(line, rdX + 12, ly);
  } else {
    var rdW2 = 560, rdX2 = 640 - rdW2 / 2, rdY2 = S.decision === 'pending' ? 548 : 546;
    ui.plate(c, rdX2, rdY2, rdW2, 44);
    ui.tracked(c, 'RADIO LOG', rdX2 + 16, rdY2 + 19, 'bold 10.5px Arial', '#d8b878', 'left', 2);
    /* signal bars */
    for (var sb = 0; sb < 5; sb++) {
      c.fillStyle = sb < 4 ? '#7fd8c8' : 'rgba(127,216,200,0.3)';
      c.fillRect(rdX2 + 16 + sb * 7, rdY2 + 36 - sb * 3, 4.5, 4 + sb * 3);
    }
    ui.tracked(c, S.radioWho, rdX2 + 118, rdY2 + 19, 'bold 11.5px Arial', LP.CREAM, 'left', 1.4);
    ui.text(c, '\u201C' + S.radio + '\u201D', rdX2 + 118, rdY2 + 37, 'italic 13.5px Georgia, serif', '#e8dfc8');
  }

  /* ---- decision cards ---- */
  if (S.decision === 'pending') {
    var cards = [
      { n: '1', title: 'Divert Wide', lines: ['+20 S OF LANTERN LIGHT', 'CALM AIR · +300 PTS'], action: 'decision-divert', col: LP.TEAL },
      { n: '2', title: 'Push Through', lines: ['+800 PTS · ROUGH AIR', 'GUSTS WILL SHOVE THE PLANE'], action: 'decision-push', col: LP.RED }
    ];
    cards.forEach(function (card, i) {
      var cx2 = 640 + (i === 0 ? -308 : 14), cy2 = 462, cw = 294, ch2 = 74;
      ui.paper(c, cx2, cy2, cw, ch2);
      c.fillStyle = card.col; c.fillRect(cx2 + 6, cy2 + 6, cw - 12, 5);
      c.strokeStyle = card.col; c.lineWidth = 2.4;
      c.beginPath(); c.arc(cx2 + 42, cy2 + 42, 21, 0, 7); c.stroke();
      ui.text(c, card.n, cx2 + 42, cy2 + 51, 'bold 26px Georgia, serif', card.col, 'center');
      ui.text(c, card.title, cx2 + 78, cy2 + 40, 'bold 23px Georgia, serif', LP.INK);
      ui.tracked(c, card.lines[0], cx2 + 79, cy2 + 57, 'bold 10.5px Arial', '#5a4a30', 'left', 1);
      ui.tracked(c, card.lines[1], cx2 + 79, cy2 + 69, 'bold 10.5px Arial', '#5a4a30', 'left', 1);
      S.buttons.push({ x: cx2, y: cy2, w: cw, h: ch2, action: card.action });
    });
  }

  /* ---- next-gate label projected from the world ---- */
  if (next && LP.project && p.airborne) {
    var gp = LP.project([next.x, next.y + 104, next.z]);
    if (gp && gp.x > 330 && gp.x < 950 && gp.y > 170 && gp.y < 520) {
      var climb = next.idx === 0 ? next.y > 60 : LP.GATE_Y[next.idx] > LP.GATE_Y[next.idx - 1];
      var txt = 'GATE ' + (next.idx + 1) + (climb ? ' ▲ CLIMB ' : ' ▼ DIVE ') + Math.round(next.y * 2.2) + ' FT';
      c.font = 'bold 12px Arial';
      var tw = c.measureText(txt).width + 22;
      ui.rect(c, gp.x - tw / 2, gp.y - 13, tw, 24, 'rgba(20,40,42,0.85)', 'rgba(201,164,92,0.8)', 1.2);
      ui.tracked(c, txt, gp.x, gp.y + 4, 'bold 12px Arial', '#f6d488', 'center', 1.2);
    }
  }

  /* ---- gauge row: solid panel, eight dials, readouts ---- */
  ui.plate(c, 10, 596, 1260, 114);
  var gy = 648, gr = 41;
  var vsi = LP.clamp(p.vy * 0.55, -40, 40);
  LP.drawGauge(c, 92, gy, gr, 'ALT FT', altFt, 0, 1000, [[300, '300'], [600, '600'], [900, '900']], String(altFt));
  LP.drawGauge(c, 208, gy, gr, 'SPEED KT', speedKt, 0, 200, [[50, '50'], [100, '100'], [150, '150']], String(speedKt), 172);
  LP.drawGauge(c, 324, gy, gr, 'HEADING', headingDeg, 0, 360, [[90, '90'], [180, '180'], [270, '270']], LP.pad(headingDeg, 3) + '°');
  /* artificial horizon */
  c.save();
  c.beginPath(); c.arc(440, gy, gr, 0, 7); c.clip();
  c.translate(440, gy); c.rotate(-p.roll);
  c.fillStyle = '#7fa8c8'; c.fillRect(-gr - 8, -gr - 8 + p.pitch * 60, (gr + 8) * 2, gr + 8);
  c.fillStyle = '#8a6a48'; c.fillRect(-gr - 8, p.pitch * 60, (gr + 8) * 2, gr + 8);
  c.fillStyle = LP.CREAM; c.fillRect(-gr - 8, p.pitch * 60 - 1.2, (gr + 8) * 2, 2.4);
  c.restore();
  c.strokeStyle = LP.BRASS; c.lineWidth = 3;
  c.beginPath(); c.arc(440, gy, gr, 0, 7); c.stroke();
  c.strokeStyle = '#f0c46a'; c.lineWidth = 3.4; c.lineCap = 'round';
  c.beginPath(); c.moveTo(440 - 24, gy); c.lineTo(440 - 8, gy); c.lineTo(440, gy + 6);
  c.lineTo(440 + 8, gy); c.lineTo(440 + 24, gy); c.stroke();
  ui.tracked(c, 'HORIZON', 440, gy + gr + 16, 'bold 10.5px Arial', '#d8b878', 'center', 1.6);
  LP.drawGauge(c, 556, gy, gr, 'VSI', vsi, -40, 40, [[-30, '-30'], [0, '0'], [30, '30']],
    (vsi >= 0 ? '+' : '') + Math.round(vsi));
  var tank = LP.stats().tank;
  LP.drawGauge(c, 672, gy, gr, 'FUEL', S.fuel, 0, tank,
    [[tank * 0.25, String(Math.round(tank * 0.25))], [tank * 0.5, String(Math.round(tank * 0.5))], [tank * 0.75, String(Math.round(tank * 0.75))]],
    String(Math.round(S.fuel)));
  LP.drawGauge(c, 788, gy, gr, 'THROTTLE', p.throttle * 100, 0, 100, [[25, '25'], [50, '50'], [75, '75']],
    Math.round(p.throttle * 100) + '%');
  LP.drawGauge(c, 904, gy, gr, 'WIND KT', S.windKt, 0, 30, [[10, '10'], [20, '20']], String(Math.round(S.windKt)));
  /* flaps / trim / camera readouts with key chips inside the panel */
  var rx = 972;
  [['FLAPS', S.flaps ? 'DOWN' : 'UP', 'F'], ['TRIM', (S.trim > 0 ? '+' : '') + S.trim, 'T'],
   ['CAMERA', cockpit ? 'COCKPIT' : 'CHASE', 'C']].forEach(function (row, i) {
    var ry = 626 + i * 27;
    ui.tracked(c, row[0], rx, ry, 'bold 12px Arial', '#b9cdc2', 'left', 1.8);
    ui.leader(c, rx + 74, rx + 150, ry - 3);
    ui.text(c, row[1], rx + 216, ry, 'bold 15px Arial', LP.CREAM, 'right');
    ui.rect(c, rx + 228, ry - 15, 30, 20, '#1d3638', 'rgba(201,164,92,0.8)', 1.2);
    ui.text(c, row[2], rx + 243, ry, 'bold 12px Arial', '#f6d488', 'center');
  });
  ui.tracked(c, 'MOUSE STEER · SPACE = DROP', rx + 144, 702, 'bold 10.5px Arial', '#8fa8a0', 'center', 1.4);
  c.strokeStyle = 'rgba(201,164,92,0.4)'; c.lineWidth = 1.2;
  c.beginPath(); c.moveTo(958, 612); c.lineTo(958, 696); c.stroke();

  if (S.paused) {
    c.fillStyle = 'rgba(8,18,19,0.62)'; c.fillRect(0, 0, 1280, 720);
    ui.plate(c, 440, 250, 400, 210);
    ui.tracked(c, 'PAUSED', 640, 312, 'bold 34px Georgia, serif', LP.CREAM, 'center', 4);
    ui.tracked(c, 'THE LANTERNS WAIT FOR NO ONE — ALMOST', 640, 340, 'bold 11px Arial', '#d8b878', 'center', 1.6);
    ui.button(c, 500, 362, 280, 46, 'RESUME', 'resume');
    ui.button(c, 500, 416, 280, 40, 'ABANDON SORTIE', 'abandon', { fontSize: 14 });
  }
};
