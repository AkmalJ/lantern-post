'use strict';
/* LANTERN POST — menu screens over the live 3D valley / showroom:
   title manifest, sortie board, plane garage showcase, refit ledger,
   how-to-fly, post turnaround pick-1-of-3, and the flight recorder. */
LP.drawTitle = function (c) {
  var S = LP.S, ui = LP.ui, so = LP.SORTIES[S.selectedSortie];
  c.fillStyle = 'rgba(10,24,26,0.34)'; c.fillRect(0, 0, 1280, 720);
  ui.lantern(c, 640, 52, 1.25, true);
  c.strokeStyle = 'rgba(246,238,218,0.65)'; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(360, 58); c.lineTo(596, 58); c.moveTo(684, 58); c.lineTo(920, 58); c.stroke();
  ui.tracked(c, 'VALLEY POSTAL SERVICE PRESENTS', 640, 96, 'bold 13px Arial', '#f6d488', 'center', 4);
  ui.tracked(c, 'LANTERN POST', 640, 152, 'bold 72px Georgia, serif', LP.CREAM, 'center', 7);
  ui.tracked(c, '12 SORTIES · 72 LANTERN GATES · 6 WIND FRONTS · 24 MAIL JOBS · 4 MAIL PLANES · 18 REFITS · 12 FEATS',
    640, 182, 'bold 14.5px Arial', '#eef3e4', 'center', 1.6);
  ui.text(c, 'Thread the giant lanterns and drop the mail before they go out.', 640, 212,
    'italic 20px Georgia, serif', '#f3e2bc', 'center');
  /* manifest */
  ui.paper(c, 44, 252, 330, 330);
  ui.tracked(c, 'MANIFEST', 68, 284, 'bold 11px Arial', LP.RED, 'left', 2.4);
  ui.text(c, "Today's Post", 66, 316, 'bold 27px Georgia, serif', LP.INK);
  ui.tracked(c, 'No.' + (S.selectedSortie + 1), 350, 316, 'bold 15px Arial', LP.RED, 'right', 1);
  var rows = [
    ['ROUTE', so.from + ' → ' + so.to],
    ['LIGHT', so.light + ' · ' + LP.FRONTS[so.front].name],
    ['LANTERN GATES', '6 to thread'],
    ['MAIL DROPS', '2 pouches'],
    ['LANTERNS OUT', LP.fmtTime(so.time)],
    ['STAMPS IN PURSE', String(S.stamps)],
    ['SORTIES FLOWN', S.sortiesFlown + ' / 12'],
    ['BEST GRADE', S.grades[S.selectedSortie] || '—']
  ];
  rows.forEach(function (row, i) {
    var ry = 352 + i * 28;
    ui.tracked(c, row[0], 68, ry, 'bold 11.5px Arial', '#5a4a30', 'left', 1.4);
    c.font = '600 14px Arial';
    var valueW = c.measureText(row[1]).width;
    ui.leader(c, 68 + row[0].length * 8.4 + 8, Math.max(150, 342 - valueW), ry - 3);
    ui.text(c, row[1], 350, ry, c.font, LP.INK, 'right');
  });
  /* standing orders */
  ui.paper(c, 906, 252, 330, 330);
  ui.tracked(c, 'STANDING ORDERS', 930, 284, 'bold 11px Arial', LP.RED, 'left', 2.4);
  ui.text(c, 'The Job', 928, 316, 'bold 27px Georgia, serif', LP.INK);
  var orders = ['Thread each glowing lantern gate', 'Drop pouches in the gold rings',
    'Ride the wind ribbons, mind gusts', 'Watch fuel and every surface',
    'Land at the village strip', '1 divert wide · 2 push the front',
    'C cockpit · Space drop · W/S power'];
  orders.forEach(function (o, i) {
    var oy = 352 + i * 32;
    ui.text(c, '0' + (i + 1), 930, oy, 'bold 14px "Courier New", monospace', LP.RED);
    ui.text(c, o, 962, oy, '600 15.5px Arial', LP.INK);
    c.strokeStyle = 'rgba(90,72,44,0.35)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(930, oy + 9); c.lineTo(1212, oy + 9); c.stroke();
  });
  /* centre buttons */
  var bx = 452, bw = 376;
  ui.button(c, bx, 244, bw, 54, 'FLY SORTIE ' + (S.selectedSortie + 1), 'fly', { red: true, fontSize: 19 });
  ui.button(c, bx, 310, bw, 50, 'SORTIE BOARD', 'board');
  ui.button(c, bx, 372, bw, 50, 'PLANE GARAGE — 4 MAIL PLANES', 'garage', { fontSize: 15.5 });
  ui.button(c, bx, 434, bw, 50, 'REFITS — 18 FITTED PARTS', 'refits', { fontSize: 15.5 });
  ui.button(c, bx, 496, bw, 50, 'HOW TO FLY', 'howto');
  ui.tracked(c, 'MOUSE STEERS · W/S THROTTLE · SPACE DROP · C COCKPIT · M MUTE · P PAUSE',
    640, 690, 'bold 12px Arial', 'rgba(246,238,218,0.9)', 'center', 2);
};

LP.drawBoard = function (c) {
  var S = LP.S, ui = LP.ui;
  /* deep valley backdrop wash so the paper cards sit in the world */
  var bg = c.createLinearGradient(0, 104, 0, 720);
  bg.addColorStop(0, 'rgba(9,28,30,0.72)'); bg.addColorStop(0.6, 'rgba(12,34,34,0.6)');
  bg.addColorStop(1, 'rgba(24,30,28,0.78)');
  c.fillStyle = bg; c.fillRect(0, 0, 1280, 720);
  ui.screenHeader(c, 'Sortie Board', '12 DAWN-MAIL RUNS UP THE TERRACED VALLEY — PICK A ROUTE, THEN FLY IT');
  var lightCol = { dawn: '#e8873a', day: '#3d8fa8', dusk: '#8a4a72' };
  LP.SORTIES.forEach(function (so, i) {
    var col = i % 2, row = (i / 2) | 0;
    var x = 44 + col * 352, y = 126 + row * 88, w = 338, h = 78;
    var sel = i === S.selectedSortie;
    ui.paper(c, x, y, w, h);
    if (sel) {
      c.fillStyle = 'rgba(176,52,40,0.1)'; c.fillRect(x + 5, y + 5, w - 10, h - 10);
      c.strokeStyle = LP.RED; c.lineWidth = 3.4; c.strokeRect(x + 2, y + 2, w - 4, h - 4);
      c.fillStyle = LP.RED;
      c.beginPath(); c.moveTo(x + w - 26, y + 2); c.lineTo(x + w - 2, y + 2);
      c.lineTo(x + w - 2, y + 26); c.closePath(); c.fill();
    }
    /* light band down the left edge + numbered badge */
    c.fillStyle = lightCol[so.light] || '#8a6f42';
    c.fillRect(x + 5, y + 5, 6, h - 10);
    c.strokeStyle = sel ? LP.RED : '#a68a58'; c.lineWidth = 1.8;
    c.beginPath(); c.arc(x + 34, y + 30, 16, 0, 7); c.stroke();
    ui.text(c, LP.pad(i + 1, 2), x + 34, y + 37, 'bold 16px "Courier New", monospace',
      sel ? LP.RED : '#8a6f42', 'center');
    var cardTitle = so.from + ' → ' + so.to;
    c.font = 'bold 15.5px Georgia, serif';
    while (c.measureText(cardTitle).width > w - 132 && cardTitle.length > 6) cardTitle = cardTitle.slice(0, -2);
    ui.text(c, cardTitle, x + 60, y + 30, c.font, LP.INK);
    ui.tracked(c, so.light.toUpperCase() + ' · ' + LP.FRONTS[so.front].name.toUpperCase(),
      x + 60, y + 49, 'bold 10.5px Arial', '#7a6440', 'left', 1.2);
    /* mini route: DEP dot, six lantern gates, ARR diamond */
    var rx0 = x + 60, rx1 = x + w - 118, ry = y + 65;
    c.strokeStyle = 'rgba(176,52,40,0.75)'; c.lineWidth = 1.8; c.setLineDash([4, 3]);
    c.beginPath(); c.moveTo(rx0, ry);
    for (var gi = 0; gi < 6; gi++) {
      c.lineTo(rx0 + (rx1 - rx0) * (gi + 1) / 7, ry + (gi % 2 ? 3.4 : -3.4));
    }
    c.lineTo(rx1, ry); c.stroke(); c.setLineDash([]);
    c.fillStyle = LP.INK; c.beginPath(); c.arc(rx0, ry, 3, 0, 7); c.fill();
    for (var gj = 0; gj < 6; gj++) {
      c.fillStyle = '#e8a33d';
      c.beginPath(); c.arc(rx0 + (rx1 - rx0) * (gj + 1) / 7, ry + (gj % 2 ? 3.4 : -3.4), 2.9, 0, 7); c.fill();
    }
    c.save(); c.translate(rx1, ry); c.rotate(Math.PI / 4);
    c.fillStyle = LP.TEAL; c.fillRect(-3.6, -3.6, 7.2, 7.2); c.restore();
    ui.tracked(c, (LP.FRONTS[so.front].kt + so.windAdd) + ' KT WIND',
      x + w - 18, y + 68, 'bold 10px Arial', '#7a6440', 'right', 1.1);
    if (S.grades[i]) {
      c.save(); c.translate(x + w - 36, y + 28); c.rotate(-0.14);
      c.strokeStyle = LP.TEAL; c.lineWidth = 2.4;
      c.beginPath(); c.arc(0, 0, 16, 0, 7); c.stroke();
      ui.text(c, S.grades[i], 0, 7, 'bold 19px Georgia, serif', LP.TEAL, 'center');
      c.restore();
    } else {
      ui.tracked(c, 'OPEN', x + w - 18, y + 28, 'bold 11px Arial', '#8a6f42', 'right', 1.6);
    }
    ui.text(c, LP.fmtTime(so.time), x + w - 18, y + 49, 'bold 15px "Courier New", monospace', LP.INK, 'right');
    S.buttons.push({ x: x, y: y, w: w, h: h, action: 'select-sortie', data: i });
  });
  var so2 = LP.SORTIES[S.selectedSortie], front = LP.FRONTS[so2.front];
  ui.paper(c, 772, 126, 464, 452);
  c.fillStyle = lightCol[so2.light] || '#8a6f42'; c.fillRect(777, 131, 454, 7);
  ui.tracked(c, 'ROUTE MANIFEST · SORTIE ' + (S.selectedSortie + 1) + ' OF 12', 798, 164, 'bold 11px Arial', LP.RED, 'left', 2);
  ui.text(c, so2.from + ' → ' + so2.to, 796, 198, 'bold 26px Georgia, serif', LP.INK);
  var rows = [
    ['LIGHT', so2.light], ['LANTERN GATES', '6 winding rings'],
    ['WIND FRONT', front.name + ' · ' + (front.kt + so2.windAdd) + ' kt'],
    ['LANTERNS OUT', LP.fmtTime(so2.time)], ['STAMPS IN PURSE', String(S.stamps)],
    ['SORTIES FLOWN', S.sortiesFlown + ' / 12']
  ];
  rows.forEach(function (row, i) {
    var ry = 230 + i * 25;
    ui.tracked(c, row[0], 798, ry, 'bold 11.5px Arial', '#5a4a30', 'left', 1.6);
    ui.leader(c, 798 + row[0].length * 8.6 + 10, 1030, ry - 3);
    ui.text(c, row[1], 1210, ry, '600 16px Arial', LP.INK, 'right');
  });
  ui.text(c, '\u201C' + so2.note + '\u201D', 798, 392, 'italic 16px Georgia, serif', '#5a4a30');
  ui.tracked(c, 'MAIL ABOARD', 798, 418, 'bold 11px Arial', LP.RED, 'left', 2);
  so2.mail.forEach(function (m, i) {
    var my2 = 440 + i * 22;
    ui.rect(c, 798, my2 - 12, 20, 14, '#7a4a9e');
    c.strokeStyle = '#f3ead2'; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(798, my2 - 12); c.lineTo(808, my2 - 3); c.lineTo(818, my2 - 12); c.stroke();
    ui.text(c, m + ' — for ' + (i === 0 ? so2.from : so2.to), 828, my2, '600 15px Arial', LP.INK);
  });
  /* route map inset: survey hills, teal river, dashed red course */
  var mx = 798, my3 = 486, mw = 412, mh = 76;
  ui.rect(c, mx, my3, mw, mh, '#efe6c8', '#8a6f42', 1.6);
  c.save(); c.beginPath(); c.rect(mx + 2, my3 + 2, mw - 4, mh - 4); c.clip();
  [-1, 1].forEach(function (side) {
    for (var layer = 0; layer < 3; layer++) {
      c.fillStyle = ['rgba(126,158,92,0.5)', 'rgba(104,140,80,0.55)', 'rgba(82,120,68,0.6)'][layer];
      c.beginPath();
      var ex = side < 0 ? mx + 86 - layer * 26 : mx + mw - 86 + layer * 26;
      if (side < 0) {
        c.moveTo(mx, my3); c.quadraticCurveTo(ex + 26, my3 + mh / 2, mx, my3 + mh);
      } else {
        c.moveTo(mx + mw, my3); c.quadraticCurveTo(ex - 26, my3 + mh / 2, mx + mw, my3 + mh);
      }
      c.closePath(); c.fill();
    }
  });
  c.lineCap = 'round';
  [['rgba(250,244,222,0.9)', 7], ['#2e7d8c', 4.2]].forEach(function (style) {
    c.strokeStyle = style[0]; c.lineWidth = style[1]; c.beginPath();
    for (var ri = 0; ri <= 16; ri++) {
      var rxx = mx + mw / 2 + Math.sin(ri / 16 * Math.PI * 2.4) * 34;
      var ryy = my3 + mh - ri / 16 * mh;
      if (ri === 0) c.moveTo(rxx, ryy); else c.lineTo(rxx, ryy);
    }
    c.stroke();
  });
  var gatePts = LP.GATE_X.map(function (gx, gi) {
    return [mx + mw / 2 + gx / 720 * (mw / 2 - 34), my3 + mh - 12 - gi * (mh - 24) / 5];
  });
  [['rgba(250,244,222,0.95)', 5], ['#b03327', 2.8]].forEach(function (style) {
    c.strokeStyle = style[0]; c.lineWidth = style[1]; c.setLineDash([6, 4]); c.beginPath();
    c.moveTo(mx + mw / 2, my3 + mh - 6);
    gatePts.forEach(function (p) { c.lineTo(p[0], p[1]); });
    c.lineTo(mx + mw / 2, my3 + 7); c.stroke(); c.setLineDash([]);
  });
  gatePts.forEach(function (p, gi) {
    c.save(); c.translate(p[0], p[1]); c.rotate(Math.PI / 4);
    c.fillStyle = '#f0a83e'; c.fillRect(-5.4, -5.4, 10.8, 10.8);
    c.strokeStyle = '#fff6e0'; c.lineWidth = 1.5; c.strokeRect(-5.4, -5.4, 10.8, 10.8);
    c.restore();
    ui.text(c, String(gi + 1), p[0], p[1] + 3.4, 'bold 9.5px Arial', '#fffaf0', 'center');
  });
  c.restore();
  ui.rect(c, mx + 8, my3 + mh - 24, 52, 17, 'rgba(250,244,222,0.96)', '#8a6f42', 1.1);
  ui.tracked(c, 'DEP 18', mx + 34, my3 + mh - 12, 'bold 10px Arial', LP.INK, 'center', 1.1);
  ui.rect(c, mx + mw - 60, my3 + 7, 52, 17, 'rgba(250,244,222,0.96)', '#8a6f42', 1.1);
  ui.tracked(c, 'ARR 36', mx + mw - 34, my3 + 19, 'bold 10px Arial', LP.INK, 'center', 1.1);
  ui.button(c, 772, 588, 464, 48, 'FLY THIS SORTIE', 'fly', { red: true, fontSize: 19 });
  ui.button(c, 772, 644, 224, 42, 'PLANE GARAGE', 'garage', { fontSize: 15 });
  ui.button(c, 1012, 644, 224, 42, 'TITLE', 'title', { fontSize: 15 });
  ui.tracked(c, 'EVERY SORTIE: TAKE OFF · 6 WINDING LANTERNS · 2 MAIL DROPS · 1 DECISION · LAND',
    400, 684, 'bold 11.5px Arial', 'rgba(246,238,218,0.92)', 'center', 1.6);
};

LP.drawGarage = function (c) {
  var S = LP.S, ui = LP.ui;
  var preview = LP.PLANES[S.previewPlaneId], fitted = LP.PLANES[S.planeId];
  ui.screenHeader(c, 'Plane Garage', 'LUXURY SHOWCASE GALLERY · HANGAR NO. 1 · 4 MAIL PLANES ON THE STAGE · STAMPS IN PURSE: ' + S.stamps);
  /* register */
  ui.paper(c, 36, 126, 292, 470);
  ui.tracked(c, 'AIRCRAFT REGISTER', 58, 156, 'bold 11px Arial', LP.RED, 'left', 2.2);
  ui.text(c, 'Choose Your Plane', 56, 186, 'bold 25px Georgia, serif', LP.INK);
  LP.PLANES.forEach(function (pl, i) {
    var y = 202 + i * 96, x = 52, w = 260, h = 86;
    var sel = i === S.previewPlaneId;
    ui.rect(c, x, y, w, h, sel ? '#fbf4de' : '#efe3c4', sel ? LP.RED : '#a68a58', sel ? 3 : 1.4);
    /* register silhouette: each airframe's own side profile */
    ui.rect(c, x + 14, y + 16, 46, 34, '#17383a', '#6a5636', 1.4);
    (function () {
      var sx = x + 17, sy = y + 33, cream = LP.css(pl.main), acc = LP.css(pl.accent);
      c.fillStyle = cream; c.strokeStyle = cream; c.lineWidth = 2.4; c.lineCap = 'round';
      function fus(yOff, fat) {
        c.beginPath(); c.ellipse(sx + 20, sy + yOff, 17, fat, 0, 0, 7); c.fill();
        c.fillStyle = acc; c.fillRect(sx + 4, sy + yOff + fat * 0.25, 32, 2.6); c.fillStyle = cream;
      }
      function wing(wx, wy, len, ang) {
        c.save(); c.translate(sx + wx, sy + wy); c.rotate(ang);
        c.fillRect(-len / 2, -1.7, len, 3.4); c.restore();
      }
      if (pl.shape === 'heron') {
        fus(-3, 4.2); wing(19, -11, 30, -0.1);                    /* parasol wing */
        c.strokeStyle = cream; c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(sx + 14, sy - 6); c.lineTo(sx + 16, sy - 11);
        c.moveTo(sx + 24, sy - 6); c.lineTo(sx + 23, sy - 11); c.stroke();
        c.fillStyle = acc;                                        /* twin floats */
        c.beginPath(); c.ellipse(sx + 19, sy + 8, 16, 2.8, 0, 0, 7); c.fill();
        c.beginPath(); c.ellipse(sx + 21, sy + 12.5, 14, 2.4, 0, 0, 7); c.fill();
        c.fillRect(sx + 35, sy - 11, 3.4, 9);                     /* fin */
      } else if (pl.shape === 'swift') {
        fus(-2, 4); wing(18, 3.5, 27, 0.32);                      /* low swept wing */
        c.beginPath(); c.arc(sx + 17, sy - 7.5, 5.4, Math.PI, 0); c.fill(); /* bubble */
        c.save(); c.translate(sx + 36, sy - 4); c.rotate(-0.7);   /* V-tail */
        c.fillRect(-1.6, -9, 3.2, 10); c.restore();
        c.fillStyle = acc;
        c.beginPath(); c.ellipse(sx + 13, sy + 8.5, 5.4, 3, 0, 0, 7); c.fill(); /* spat */
      } else if (pl.shape === 'freighter') {
        fus(-2, 6.4); wing(19, -8.5, 32, -0.06);                  /* shoulder wing */
        c.fillStyle = acc;                                        /* twin nacelles */
        c.beginPath(); c.ellipse(sx + 13, sy - 3.5, 8.5, 3.1, 0, 0, 7); c.fill();
        c.beginPath(); c.ellipse(sx + 16, sy + 2.5, 8, 2.8, 0, 0, 7); c.fill();
        c.fillStyle = cream;
        c.fillRect(sx + 34.5, sy - 13, 3.2, 8); c.fillRect(sx + 38.5, sy - 11, 3, 7); /* twin fins */
        c.fillStyle = '#22262a';
        c.beginPath(); c.arc(sx + 15, sy + 9.5, 2.7, 0, 7); c.arc(sx + 23, sy + 9.5, 2.7, 0, 7); c.fill();
      } else {
        fus(-2, 4.6); wing(18, -9.5, 29, -0.08);                  /* high wing */
        c.fillRect(sx + 15, sy - 8, 9, 4.6);                      /* cabin */
        c.fillStyle = acc; c.fillRect(sx + 35, sy - 12, 4, 10);   /* fin */
        c.beginPath(); c.ellipse(sx + 14, sy + 8.5, 5.6, 3.1, 0, 0, 7); c.fill(); /* spat */
        c.beginPath(); c.arc(sx + 36.5, sy + 5.5, 2.2, 0, 7); c.fill();
      }
      c.strokeStyle = 'rgba(246,238,218,0.85)'; c.lineWidth = 1.7; /* prop */
      c.beginPath(); c.moveTo(sx + 2.5, sy - 10); c.lineTo(sx + 2.5, sy + 4); c.stroke();
    })();
    ui.text(c, pl.name, x + 72, y + 34, 'bold 19px Georgia, serif', LP.INK);
    ui.tracked(c, pl.role, x + 73, y + 52, 'bold 9.5px Arial', '#7a6440', 'left', 1.2);
    ui.text(c, pl.note, x + 14, y + 74, 'italic 13px Georgia, serif', '#5a4a30');
    if (i === S.planeId) {
      c.save(); c.translate(x + w - 36, y + 30); c.rotate(-0.18);
      c.strokeStyle = LP.RED; c.lineWidth = 2.2;
      c.beginPath(); c.arc(0, 0, 21, 0, 7); c.stroke();
      ui.tracked(c, 'FITTED', 0, 4, 'bold 10px Arial', LP.RED, 'center', 1.2);
      c.restore();
    } else if (S.ownedPlanes[i]) {
      ui.tracked(c, 'OWNED', x + w - 16, y + 34, 'bold 11px Arial', LP.TEAL, 'right', 1.6);
    } else {
      ui.text(c, String(pl.price), x + w - 16, y + 36, 'bold 21px Georgia, serif', LP.INK, 'right');
      ui.tracked(c, 'STAMPS', x + w - 16, y + 52, 'bold 9px Arial', '#7a6440', 'right', 1.6);
    }
    S.buttons.push({ x: x, y: y, w: w, h: h, action: 'preview-plane', data: i });
  });
  /* centre showcase frame + nameplate centred at the top of the frame */
  c.strokeStyle = 'rgba(201,164,92,0.85)'; c.lineWidth = 2;
  c.strokeRect(344, 126, 592, 470);
  ui.plate(c, 472, 138, 336, 58);
  ui.text(c, preview.name, 640, 168, 'bold 27px Georgia, serif', LP.CREAM, 'center');
  ui.tracked(c, preview.role + (S.previewPlaneId === S.planeId ? ' · FITTED' : ' · PREVIEW ONLY'),
    640, 188, 'bold 10.5px Arial', '#d8b878', 'center', 1.8);
  /* buy & fit */
  var buyLabel, buyAction = 'buy-plane';
  if (S.previewPlaneId === S.planeId) buyLabel = 'FITTED — ' + preview.name.toUpperCase();
  else if (S.ownedPlanes[S.previewPlaneId]) buyLabel = 'FIT THE ' + preview.name.toUpperCase();
  else buyLabel = 'BUY & FIT — ' + preview.price + ' STAMPS';
  ui.button(c, 344, 606, 592, 50, buyLabel, buyAction, { red: true, fontSize: 18 });
  if (S.garageMsg) {
    ui.rect(c, 344, 562, 592, 34, 'rgba(13,30,31,0.92)', 'rgba(201,164,92,0.8)', 1.2);
    ui.tracked(c, S.garageMsg, 640, 584, 'bold 12.5px Arial', '#f6d488', 'center', 1.2);
  }
  /* walkaround + performance */
  ui.paper(c, 952, 126, 292, 470);
  ui.tracked(c, 'WALKAROUND', 974, 156, 'bold 11px Arial', LP.RED, 'left', 2.2);
  ui.text(c, 'Fitted & Sound', 972, 186, 'bold 25px Georgia, serif', LP.INK);
  var walk = [
    ['ENGINE', LP.fittedRefitName('engine')],
    ['WING', LP.fittedRefitName('wing')],
    ['FRAME', LP.fittedRefitName('frame')],
    ['AIRFRAME SOUND', LP.airframeSound() + '%'],
    ['STAMPS IN PURSE', String(S.stamps)]
  ];
  walk.forEach(function (row, i) {
    var ry = 222 + i * 31;
    ui.tracked(c, row[0], 974, ry, 'bold 11px Arial', '#5a4a30', 'left', 1.4);
    ui.leader(c, 974 + row[0].length * 8.2 + 8, 1120, ry - 3);
    ui.text(c, row[1], 1224, ry, '600 14.5px Arial', LP.INK, 'right');
    c.strokeStyle = 'rgba(90,72,44,0.35)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(974, ry + 9); c.lineTo(1224, ry + 9); c.stroke();
  });
  ui.tracked(c, 'PREVIEW PERFORMANCE — ' + preview.name.toUpperCase(), 974, 398, 'bold 10.5px Arial', LP.RED, 'left', 1.2);
  var pst = LP.stats(S.previewPlaneId), fst = LP.stats(S.planeId);
  var bars = [
    ['POWER', pst.power, fst.power, '×' + pst.power.toFixed(2), pst.power - fst.power, 1.45],
    ['LIFT', pst.lift, fst.lift, '×' + pst.lift.toFixed(2), pst.lift - fst.lift, 1.45],
    ['ROLL', pst.roll, fst.roll, '×' + pst.roll.toFixed(2), pst.roll - fst.roll, 1.45],
    ['ARMOUR', pst.armour, fst.armour, String(pst.armour), pst.armour - fst.armour, 6],
    ['TANK', pst.tank, fst.tank, String(pst.tank), pst.tank - fst.tank, 175]
  ];
  bars.forEach(function (bar, i) {
    var by = 420 + i * 30;
    ui.tracked(c, bar[0], 974, by + 4, 'bold 11px Arial', '#5a4a30', 'left', 1.4);
    ui.rect(c, 1046, by - 8, 86, 13, '#ddd0ac', '#a68a58', 1);
    c.fillStyle = S.previewPlaneId === S.planeId ? LP.TEAL : LP.RED;
    c.fillRect(1047, by - 7, 84 * LP.clamp(bar[1] / bar[5], 0, 1), 11);
    ui.text(c, bar[3], 1140, by + 4, 'bold 13.5px "Courier New", monospace', LP.INK);
    var d = bar[4];
    if (Math.abs(d) > 0.001) {
      ui.text(c, (d > 0 ? '+' : '') + (Math.abs(d) < 3 ? d.toFixed(2) : Math.round(d)),
        1224, by + 4, 'bold 13px "Courier New", monospace', d > 0 ? LP.TEAL : LP.RED, 'right');
    }
  });
  if (S.previewPlaneId === S.planeId) {
    ui.text(c, 'Click a plane to preview it on the', 974, 576, 'italic 13px Georgia, serif', '#5a4a30');
    ui.text(c, 'showcase stage.', 974, 592, 'italic 13px Georgia, serif', '#5a4a30');
  } else {
    ui.text(c, 'Previewing the ' + preview.name + ' — fitted', 974, 576, 'italic 13px Georgia, serif', '#5a4a30');
    ui.text(c, 'plane is the ' + fitted.name + '.', 974, 592, 'italic 13px Georgia, serif', '#5a4a30');
  }
  /* bottom nav row, aligned under the three columns */
  ui.button(c, 36, 664, 292, 42, 'TITLE', 'title', { fontSize: 15 });
  ui.button(c, 344, 664, 592, 42, 'REFITS — 18 FITTED PARTS', 'refits', { fontSize: 15 });
  ui.button(c, 952, 664, 292, 42, 'FLY SORTIE ' + (S.selectedSortie + 1), 'fly', { red: true, fontSize: 15 });
};

LP.drawRefits = function (c) {
  var S = LP.S, ui = LP.ui;
  c.fillStyle = 'rgba(10,24,26,0.62)'; c.fillRect(0, 0, 1280, 720);
  ui.screenHeader(c, 'Refit Ledger', '18 PARTS IN 3 GROUPS · ONE FITTED PER GROUP · STAMPS IN PURSE: ' + S.stamps +
    ' · FLYING THE ' + LP.PLANES[S.planeId].name.toUpperCase());
  LP.REFIT_GROUPS.forEach(function (group, gi) {
    var x = 44 + gi * 408, w = 392;
    ui.paper(c, x, 126, w, 474);
    ui.tracked(c, group.name, x + 22, 158, 'bold 13px Arial', LP.RED, 'left', 3);
    ui.text(c, 'Fitted: ' + LP.fittedRefitName(group.id), x + 22, 182, 'italic 14.5px Georgia, serif', '#5a4a30');
    var items = LP.REFITS.map(function (r, i) { return { r: r, i: i }; })
      .filter(function (x2) { return x2.r.group === group.id; });
    items.forEach(function (item, k) {
      var y = 196 + k * 66, fitted = S.fittedRefits[group.id] === item.i, owned = S.ownedRefits[item.i];
      ui.rect(c, x + 14, y, w - 28, 58, fitted ? '#fbf4de' : '#efe3c4', fitted ? LP.TEAL : '#a68a58', fitted ? 2.6 : 1.2);
      ui.text(c, item.r.name, x + 28, y + 25, 'bold 16px Georgia, serif', LP.INK);
      ui.text(c, item.r.desc, x + 28, y + 46, '13px Arial', '#5a4a30');
      if (fitted) ui.tracked(c, 'FITTED', x + w - 28, y + 34, 'bold 12px Arial', LP.TEAL, 'right', 1.6);
      else if (owned) ui.tracked(c, 'FIT IT', x + w - 28, y + 34, 'bold 12px Arial', LP.RED, 'right', 1.6);
      else {
        ui.text(c, String(item.r.price), x + w - 28, y + 30, 'bold 19px Georgia, serif', LP.INK, 'right');
        ui.tracked(c, 'STAMPS', x + w - 28, y + 47, 'bold 8.5px Arial', '#7a6440', 'right', 1.4);
      }
      S.buttons.push({ x: x + 14, y: y, w: w - 28, h: 58, action: 'buy-refit', data: item.i });
    });
  });
  if (S.refitMsg) ui.tracked(c, S.refitMsg, 640, 624, 'bold 13px Arial', '#f6d488', 'center', 1.4);
  ui.button(c, 44, 640, 300, 50, 'TITLE', 'title');
  ui.button(c, 490, 640, 300, 50, 'PLANE GARAGE', 'garage', { fontSize: 15 });
  ui.button(c, 936, 640, 300, 50, 'FLY SORTIE ' + (S.selectedSortie + 1), 'fly', { red: true, fontSize: 15 });
};

LP.drawHowto = function (c) {
  var ui = LP.ui;
  c.fillStyle = 'rgba(10,24,26,0.62)'; c.fillRect(0, 0, 1280, 720);
  ui.screenHeader(c, 'How to Fly', 'ONE VALLEY, SIX LANTERNS, TWO POUCHES — HOME BEFORE THEY GO OUT');
  ui.paper(c, 190, 140, 900, 430);
  var cols = [
    ['THE STICK', [
      'Mouse steers — bank and climb with it',
      'W / S — throttle up and down',
      'F — flaps for slow, soft landings',
      'T — trim, C — cockpit / chase camera',
      'Space — drop the mail pouch',
      '1 / 2 — divert wide or push through',
      'P — pause · M — mute'
    ]],
    ['THE JOB', [
      'Take off from the home strip (18)',
      'Thread 6 winding lantern rings —',
      'they climb and dive across the valley',
      'After ring 3 the front closes: choose',
      'Drop both pouches in the gold rings',
      'Land slow on the village strip (36)',
      'Beat the lanterns-out clock'
    ]],
    ['THE LEDGER', [
      'Score buys stamps; stamps buy planes',
      'and 18 refits in the garage ledger',
      'Fuel, wind and damage are all real —',
      'watch every surface on the blueprint',
      '12 feats wait for brave post pilots',
      'Turnaround: one job only, choose well',
      'Grades run D to S, keeper approved'
    ]]
  ];
  cols.forEach(function (col, i) {
    var x = 232 + i * 296;
    ui.tracked(c, col[0], x, 186, 'bold 13px Arial', LP.RED, 'left', 2.6);
    col[1].forEach(function (line, k) {
      ui.text(c, line, x, 224 + k * 40, '600 15.5px Arial', LP.INK);
    });
  });
  ui.button(c, 490, 596, 300, 52, 'TITLE', 'title');
  ui.button(c, 810, 596, 300, 52, 'FLY SORTIE 1', 'fly', { red: true });
};

LP.drawTurnaround = function (c) {
  var S = LP.S, ui = LP.ui;
  c.fillStyle = 'rgba(10,24,26,0.58)'; c.fillRect(0, 0, 1280, 720);
  ui.screenHeader(c, 'Post Turnaround', 'PICK 1 OF 3 — THE VILLAGE CREW CAN DO ONE JOB BEFORE THE NEXT LANTERNS ARE LIT');
  /* sortie register */
  ui.paper(c, 36, 140, 246, 470);
  ui.tracked(c, 'REGISTER', 58, 170, 'bold 11px Arial', LP.RED, 'left', 2.4);
  ui.text(c, 'Sortie Board', 56, 200, 'bold 24px Georgia, serif', LP.INK);
  LP.SORTIES.forEach(function (so, i) {
    var ry = 228 + i * 31;
    if (i === S.sortieIdx) ui.rect(c, 48, ry - 19, 222, 27, '#fbf4de', LP.RED, 1.6);
    ui.text(c, LP.pad(i + 1, 2), 60, ry, 'bold 13px "Courier New", monospace', i === S.sortieIdx ? LP.RED : '#8a6f42');
    ui.text(c, so.from, 92, ry, '600 14.5px Arial', LP.INK);
    if (S.grades[i]) {
      c.strokeStyle = LP.TEAL; c.lineWidth = 1.8;
      c.beginPath(); c.arc(248, ry - 5, 12, 0, 7); c.stroke();
      ui.text(c, S.grades[i], 248, ry + 1, 'bold 14px Georgia, serif', LP.TEAL, 'center');
    }
  });
  /* three work orders */
  var options = LP.turnaroundOptions();
  var iconCols = ['#c9862e', LP.TEAL, LP.RED];
  options.forEach(function (opt, i) {
    var x = 314 + i * 262, y = 170, w = 244, h = 380;
    var hover = S.mouse.x >= x && S.mouse.x <= x + w && S.mouse.y >= y && S.mouse.y <= y + h;
    ui.paper(c, x, y, w, h);
    if (hover) { c.strokeStyle = LP.RED; c.lineWidth = 3; c.strokeRect(x + 2, y + 2, w - 4, h - 4); }
    c.fillStyle = iconCols[i]; c.fillRect(x + 6, y + 6, w - 12, 6);
    ui.tracked(c, 'WORK ORDER NO. ' + (i + 1), x + w / 2, y + 42, 'bold 11.5px Arial', LP.RED, 'center', 2);
    if (opt.icon === 'lantern') ui.lantern(c, x + w / 2, y + 104, 2.5, true);
    else if (opt.icon === 'patch') {
      c.strokeStyle = '#5a4a30'; c.lineWidth = 2.4; c.setLineDash([7, 5]);
      c.strokeRect(x + w / 2 - 44, y + 66, 88, 66); c.setLineDash([]);
      c.strokeStyle = LP.RED; c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(x + w / 2 - 32, y + 78); c.lineTo(x + w / 2 + 32, y + 120);
      c.moveTo(x + w / 2 + 32, y + 78); c.lineTo(x + w / 2 - 32, y + 120);
      c.stroke();
    } else {
      c.strokeStyle = '#8a6f42'; c.lineWidth = 2.6;
      c.beginPath(); c.arc(x + w / 2, y + 99, 40, 0, 7); c.stroke();
      ui.tracked(c, 'POST', x + w / 2, y + 106, 'bold 19px Georgia, serif', '#8a6f42', 'center', 3);
    }
    var titleParts = opt.title.split(' & ');
    if (titleParts.length === 2) {
      ui.text(c, titleParts[0] + ' &', x + w / 2, y + 176, 'bold 25px Georgia, serif', LP.INK, 'center');
      ui.text(c, titleParts[1], x + w / 2, y + 206, 'bold 25px Georgia, serif', LP.INK, 'center');
    } else {
      ui.text(c, opt.title, x + w / 2, y + 190, 'bold 25px Georgia, serif', LP.INK, 'center');
    }
    /* wrap body */
    c.font = '15.5px Arial'; c.fillStyle = '#4a3c26'; c.textAlign = 'center';
    var words = opt.body.split(' '), line = '', ly = y + 238;
    words.forEach(function (w2) {
      if (c.measureText(line + w2).width > w - 44 && line) { c.fillText(line, x + w / 2, ly); ly += 21; line = ''; }
      line += w2 + ' ';
    });
    if (line) c.fillText(line, x + w / 2, ly);
    opt.detail.split('\n').forEach(function (dl, k) {
      ui.text(c, dl, x + w / 2, y + 290 + k * 22, '600 14.5px Arial', LP.INK, 'center');
    });
    c.save(); c.translate(x + w / 2, y + h - 32); c.rotate(-0.14);
    c.strokeStyle = LP.RED; c.lineWidth = 2.2;
    c.beginPath(); c.arc(0, 0, 27, 0, 7); c.stroke();
    ui.tracked(c, opt.stamp, 0, 4, 'bold 9.5px Arial', LP.RED, 'center', 1);
    c.restore();
    S.buttons.push({ x: x, y: y, w: w, h: h, action: 'turnaround-pick', data: i });
  });
  /* airframe plate */
  ui.plate(c, 1116, 140, 128, 470);
  ui.tracked(c, 'AIRFRAME', 1180, 172, 'bold 11px Arial', '#d8b878', 'center', 2.2);
  ui.text(c, LP.airframeSound() + '%', 1180, 212, 'bold 38px Georgia, serif', LP.CREAM, 'center');
  ui.tracked(c, 'SOUND', 1180, 234, 'bold 10px Arial', '#b9cdc2', 'center', 2.6);
  var stats = [['FUEL', String(Math.round(S.fuel))], ['SCORE', String(S.score)],
    ['STAMPS', String(S.stamps)], ['GATES', S.gatesHit + '/6'], ['MAIL', S.mailDone + '/2']];
  stats.forEach(function (row, i) {
    var ry = 276 + i * 36;
    ui.tracked(c, row[0], 1132, ry, 'bold 11px Arial', '#b9cdc2', 'left', 1.4);
    ui.text(c, row[1], 1228, ry, 'bold 15px "Courier New", monospace', LP.CREAM, 'right');
  });
  ui.text(c, 'One job only —', 1180, 488, 'italic 14.5px Georgia, serif', '#e8dfc8', 'center');
  ui.text(c, 'choose well.', 1180, 510, 'italic 14.5px Georgia, serif', '#e8dfc8', 'center');
  ui.lantern(c, 1180, 562, 1.15, true);
  ui.tracked(c, 'YOUR PICK IS APPLIED AT ONCE, THEN THE FLIGHT RECORDER IS READ', 640, 592,
    'bold 12px Arial', 'rgba(246,238,218,0.95)', 'center', 1.8);
  ui.button(c, 490, 612, 300, 50, 'SKIP — READ RECORDER', 'turnaround-skip', { fontSize: 14.5 });
};

LP.drawRecorder = function (c) {
  var S = LP.S, ui = LP.ui, so = LP.sortie();
  c.fillStyle = 'rgba(10,24,26,0.58)'; c.fillRect(0, 0, 1280, 720);
  var title = S.grade === '—' ? 'The keeper writes it down' : 'All mail home';
  ui.screenHeader(c, title, 'SORTIE ' + (S.sortieIdx + 1) + ' · ' + so.from.toUpperCase() + ' TO ' + so.to.toUpperCase() +
    ' · ' + S.gatesHit + '/6 GATES · ' + S.mailDone + '/2 MAIL · AIRFRAME ' + LP.airframeSound() + '%');
  /* recorder graph */
  ui.paper(c, 44, 140, 640, 380);
  ui.tracked(c, 'FLIGHT RECORDER', 70, 172, 'bold 11px Arial', LP.RED, 'left', 2.4);
  ui.text(c, 'What Happened, In Ink', 68, 202, 'bold 26px Georgia, serif', LP.INK);
  ui.text(c, 't ' + LP.fmtTime(Math.max(0, so.time - S.timer)), 658, 202, 'bold 16px "Courier New", monospace', LP.INK, 'right');
  var gx = 84, gy = 224, gw = 560, gh = 216;
  ui.rect(c, gx, gy, gw, gh, '#fbf6e4', '#8a6f42', 1.6);
  c.strokeStyle = 'rgba(138,111,66,0.4)'; c.lineWidth = 1;
  for (var i = 1; i < 6; i++) {
    c.beginPath(); c.moveTo(gx + gw * i / 6, gy); c.lineTo(gx + gw * i / 6, gy + gh); c.stroke();
    c.beginPath(); c.moveTo(gx, gy + gh * i / 6); c.lineTo(gx + gw, gy + gh * i / 6); c.stroke();
  }
  var series = [
    { key: 'alt', col: LP.RED, max: 380, label: 'ALTITUDE' },
    { key: 'spd', col: LP.TEAL, max: 230, label: 'SPEED' },
    { key: 'fuel', col: '#b8862e', max: Math.max(60, LP.stats().tank), label: 'FUEL' }
  ];
  series.forEach(function (ser) {
    if (S.history.length < 2) return;
    c.strokeStyle = ser.col; c.lineWidth = 2.6; c.beginPath();
    S.history.forEach(function (h, k) {
      var px = gx + k / (S.history.length - 1) * gw;
      var py = gy + gh - LP.clamp(h[ser.key] / ser.max, 0, 1) * (gh - 16) - 8;
      if (k === 0) c.moveTo(px, py); else c.lineTo(px, py);
    });
    c.stroke();
    var last = S.history[S.history.length - 1];
    c.fillStyle = ser.col;
    c.beginPath(); c.arc(gx + gw, gy + gh - LP.clamp(last[ser.key] / ser.max, 0, 1) * (gh - 16) - 8, 4.4, 0, 7); c.fill();
  });
  ui.tracked(c, 'TAKE-OFF', gx, gy + gh + 22, 'bold 10.5px Arial', '#5a4a30', 'left', 1.6);
  ui.tracked(c, 'TOUCHDOWN', gx + gw, gy + gh + 22, 'bold 10.5px Arial', '#5a4a30', 'right', 1.6);
  series.forEach(function (ser, i) {
    var lx = gx + 170 + i * 118;
    c.fillStyle = ser.col; c.fillRect(lx, gy + gh + 13, 22, 4);
    ui.tracked(c, ser.label, lx + 28, gy + gh + 22, 'bold 10.5px Arial', LP.INK, 'left', 1.4);
  });
  var touchTxt = S.touchdown
    ? 'TOUCHDOWN ' + Math.round(S.touchdown.speed * 2.6) + ' KT, ' + (S.touchdown.gentle ? 'GENTLE' : S.touchdown.hard ? 'HARD' : 'FIRM')
    : 'NO TOUCHDOWN RECORDED';
  ui.tracked(c, 'FEATS ' + LP.featCount() + '/12 · ' + touchTxt + ' · WIND ' + LP.front().name.toUpperCase() + ' ' + Math.round(S.windKt) + ' KT',
    68, 500, 'bold 11.5px Arial', '#5a4a30', 'left', 1.2);
  /* assessment */
  ui.paper(c, 716, 140, 520, 380);
  ui.tracked(c, 'POSTMASTER\u2019S ASSESSMENT', 742, 172, 'bold 11px Arial', LP.RED, 'left', 2.4);
  c.strokeStyle = LP.RED; c.lineWidth = 3;
  c.beginPath(); c.arc(816, 256, 56, 0, 7); c.stroke();
  c.lineWidth = 1.4;
  c.beginPath(); c.arc(816, 256, 48, 0, 7); c.stroke();
  ui.text(c, S.grade || '—', 816, 282, 'bold 68px Georgia, serif', LP.RED, 'center');
  ui.tracked(c, 'FINAL SCORE', 906, 222, 'bold 12px Arial', '#5a4a30', 'left', 2.4);
  ui.text(c, String(S.score), 904, 272, 'bold 54px "Courier New", monospace', LP.INK);
  if (S.newBest) {
    c.save(); c.translate(1136, 292); c.rotate(-0.16);
    c.strokeStyle = LP.RED; c.lineWidth = 2.2;
    c.beginPath(); c.arc(0, 0, 34, 0, 7); c.stroke();
    ui.tracked(c, 'NEW BEST', 0, 4, 'bold 11px Arial', LP.RED, 'center', 1.4);
    c.restore();
  }
  var rows = [
    ['LANTERN GATES', S.gatesHit + ' / 6', 'MAIL DELIVERED', S.mailDone + ' / 2'],
    ['FUEL REMAINING', String(Math.round(S.fuel)), 'AIRFRAME SOUND', LP.airframeSound() + '%'],
    ['LANTERN LIGHT LEFT', LP.fmtTime(S.timer), 'STAMPS EARNED', '+' + (S.stampsEarned || 0)]
  ];
  rows.forEach(function (row, i) {
    var ry = 356 + i * 56;
    c.strokeStyle = 'rgba(90,72,44,0.45)'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(742, ry - 26); c.lineTo(1210, ry - 26); c.stroke();
    ui.tracked(c, row[0], 742, ry, 'bold 11.5px Arial', '#5a4a30', 'left', 1.4);
    ui.text(c, row[1], 952, ry, 'bold 19px "Courier New", monospace', LP.INK, 'right');
    ui.tracked(c, row[2], 982, ry, 'bold 11.5px Arial', '#5a4a30', 'left', 1.4);
    ui.text(c, row[3], 1210, ry, 'bold 19px "Courier New", monospace', LP.INK, 'right');
  });
  /* score by sortie */
  ui.paper(c, 44, 536, 1192, 92);
  ui.tracked(c, 'SCORE BY', 68, 570, 'bold 11px Arial', LP.RED, 'left', 2);
  ui.tracked(c, 'SORTIE', 68, 590, 'bold 11px Arial', LP.RED, 'left', 2);
  var maxScore = 16000;
  for (var s2 = 0; s2 < 12; s2++) {
    var bx = 190 + s2 * 86, sc = S.bestScores[s2] || 0;
    var bh = sc ? Math.max(8, sc / maxScore * 38) : 3;
    c.fillStyle = s2 === S.sortieIdx ? LP.RED : '#b8862e';
    c.fillRect(bx, 602 - bh, 52, bh);
    if (sc) ui.text(c, (sc / 1000).toFixed(1) + 'k', bx + 26, 594 - bh, 'bold 11px "Courier New", monospace', LP.INK, 'center');
    ui.text(c, String(s2 + 1), bx + 26, 620, 'bold 12px Arial', s2 === S.sortieIdx ? LP.RED : '#5a4a30', 'center');
  }
  var nextIdx = Math.min(11, S.sortieIdx + 1);
  ui.button(c, 140, 644, 250, 52, S.sortieIdx >= 11 ? 'BOARD — ALL 12' : 'NEXT SORTIE', 'next-sortie', { red: true, fontSize: 16 });
  ui.button(c, 410, 644, 250, 52, 'FLY AGAIN', 'fly-again');
  ui.button(c, 680, 644, 250, 52, 'HANGAR', 'garage');
  ui.button(c, 950, 644, 250, 52, 'BOARD', 'board');
  LP.S.nextSortieIdx = nextIdx;
};
