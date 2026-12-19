'use strict';
/* LANTERN POST — boot, input, cameras, render loop, screen dispatch,
   and deterministic shot states used for the entry screenshots, in
   exact-4 order: ?shot=1|cover winding mail run, ?shot=2|dusk landing
   (sortie 12, MAIL AWAY, gates 6/6), ?shot=3|board sortie choice map,
   ?shot=4|garage showcase (Kestrel Post fitted on the stage).
   ?shot=cockpit and ?shot=bank keep those states; ?screen=garage
   previews the Terrace Swift. The same states are reachable by
   playing; shots only park the plane in front of the camera. */
LP.debugState = function () {
  var S = LP.S;
  return {
    screen: S.screen, phase: S.phase, stamps: S.stamps, planeId: S.planeId,
    previewPlaneId: S.previewPlaneId, fuel: Math.round(S.fuel * 10) / 10,
    tank: LP.stats().tank, stats: LP.stats(), gatesHit: S.gatesHit,
    mailDone: S.mailDone, pouchesLeft: S.pouchesLeft, decision: S.decision,
    windMul: S.windMul, camera: S.camera, flaps: S.flaps, paused: S.paused,
    muted: S.muted, masterGain: LP.audio.gainValue(),
    speed: S.plane ? Math.round(S.plane.speed * 10) / 10 : 0,
    airborne: S.plane ? S.plane.airborne : false,
    altitude: S.plane ? Math.round(S.plane.y) : 0,
    x: S.plane ? Math.round(S.plane.x) : 0,
    z: S.plane ? Math.round(S.plane.z) : 0,
    heading: S.plane ? Math.round(LP.deg(S.plane.heading)) : 0,
    pitch: S.plane ? Math.round(LP.deg(S.plane.pitch)) : 0,
    vy: S.plane ? Math.round(S.plane.vy * 10) / 10 : 0,
    throttle: S.plane ? Math.round(S.plane.throttle * 100) / 100 : 0,
    score: S.score, grade: S.grade, feats: LP.featCount(),
    ownedPlanes: S.ownedPlanes.slice(), fittedRefits: Object.assign({}, S.fittedRefits),
    depth: {
      sorties: LP.SORTIES.length,
      gates: LP.SORTIES.length * LP.GATE_X.length,
      fronts: LP.FRONTS.length,
      mailJobs: LP.SORTIES.reduce(function (n, s) { return n + s.mail.length; }, 0),
      planes: LP.PLANES.length, refits: LP.REFITS.length,
      feats: LP.FEATS.length, decisions: LP.SORTIES.length
    }
  };
};
window.__LP = LP;

LP.handleAction = function (action, data) {
  var S = LP.S;
  LP.audio.init();
  switch (action) {
    case 'fly':
      LP.startSortie(S.selectedSortie);
      if (S.nextBonusTime) { S.timer += S.nextBonusTime; S.nextBonusTime = 0; }
      LP.audio.click(); break;
    case 'fly-again': LP.startSortie(S.sortieIdx); LP.audio.click(); break;
    case 'next-sortie':
      S.selectedSortie = Math.min(11, S.sortieIdx + 1);
      if (S.sortieIdx >= 11) S.screen = 'board'; else LP.startSortie(S.selectedSortie);
      LP.audio.click(); break;
    case 'board': S.screen = 'board'; LP.audio.click(); break;
    case 'garage':
      S.screen = 'garage'; S.previewPlaneId = S.planeId; S.garageMsg = ''; LP.audio.click(); break;
    case 'refits': S.screen = 'refits'; S.refitMsg = ''; LP.audio.click(); break;
    case 'howto': S.screen = 'howto'; LP.audio.click(); break;
    case 'title': S.screen = 'title'; LP.audio.click(); break;
    case 'select-sortie': S.selectedSortie = data; LP.audio.click(); break;
    case 'preview-plane': S.previewPlaneId = data; S.garageMsg = ''; LP.audio.click(); break;
    case 'buy-plane': {
      var pl = LP.PLANES[S.previewPlaneId];
      if (S.previewPlaneId === S.planeId) { S.garageMsg = 'ALREADY FITTED — SHE IS READY ON THE PLINTH'; }
      else if (S.ownedPlanes[S.previewPlaneId]) {
        S.planeId = S.previewPlaneId; S.garageMsg = pl.name.toUpperCase() + ' FITTED — WALKAROUND COMPLETE';
        LP.audio.stamp();
      } else if (S.stamps < pl.price) {
        S.garageMsg = 'NEEDS ' + pl.price + ' STAMPS — YOU HOLD ' + S.stamps + ' · FLY MORE SORTIES';
        LP.audio.gateMiss();
      } else {
        S.stamps -= pl.price; S.ownedPlanes[S.previewPlaneId] = true; S.planeId = S.previewPlaneId;
        S.garageMsg = pl.name.toUpperCase() + ' BOUGHT & FITTED — ' + S.stamps + ' STAMPS LEFT';
        LP.awardFeat('new-wings'); LP.audio.stamp();
      }
      break;
    }
    case 'buy-refit': {
      var r = LP.REFITS[data];
      if (S.fittedRefits[r.group] === data) { S.refitMsg = r.name.toUpperCase() + ' IS ALREADY FITTED'; }
      else if (S.ownedRefits[data]) {
        S.fittedRefits[r.group] = data; S.refitMsg = r.name.toUpperCase() + ' FITTED';
        LP.audio.stamp();
      } else if (S.stamps < r.price) {
        S.refitMsg = r.name.toUpperCase() + ' NEEDS ' + r.price + ' STAMPS — YOU HOLD ' + S.stamps;
        LP.audio.gateMiss();
      } else {
        S.stamps -= r.price; S.ownedRefits[data] = true; S.fittedRefits[r.group] = data;
        S.refitMsg = r.name.toUpperCase() + ' BOUGHT & FITTED — ' + S.stamps + ' STAMPS LEFT';
        LP.audio.stamp();
      }
      break;
    }
    case 'pause': if (S.screen === 'fly') S.paused = !S.paused; break;
    case 'resume': S.paused = false; break;
    case 'abandon': S.paused = false; S.screen = 'title'; break;
    case 'mute':
      S.muted = !S.muted; LP.audio.setMuted(S.muted); break;
    case 'camera':
      S.camera = S.camera === 'chase' ? 'cockpit' : 'chase'; LP.audio.click(); break;
    case 'decision-divert': LP.chooseDecision('divert'); break;
    case 'decision-push': LP.chooseDecision('push'); break;
    case 'turnaround-pick': LP.applyTurnaround(LP.turnaroundOptions()[data]); break;
    case 'turnaround-skip': S.screen = 'recorder'; LP.audio.click(); break;
  }
};

LP.setupShot = function (params) {
  var S = LP.S;
  S.shotMode = true; S.time = 12.3;
  var shot = params.get('shot'), screen = params.get('screen');
  function park(idx, px, py, pz, heading, roll, speed, throttle) {
    LP.startSortie(idx);
    S.plane.x = px; S.plane.y = py; S.plane.z = pz;
    S.plane.heading = heading; S.plane.roll = roll; S.plane.pitch = 0.04;
    S.plane.speed = speed; S.plane.throttle = throttle;
    S.plane.airborne = true; S.phase = 'fly'; S.plane.propAngle = 0.7;
    S.mouse.x = 640; S.mouse.y = 360;
  }
  if (shot === '1' || shot === 'cover') {
    park(0, -368, 130, -24, 0.15, 0.4, 55, 0.92);
    S.timer = 138; S.score = 0;
    LP.setHeadline('WINDING MAIL RUN', 'CLIMB/DIVE LANTERN RINGS — LAND AT KAMPUNG EMBUN', 99);
  } else if (shot === '2' || shot === 'dusk') {
    park(11, -74, 116, -1652, 0.12, -0.32, 46, 0.58);
    S.camSide = 10; S.lookY = -4;
    S.gates.forEach(function (g) { g.state = 'passed'; });
    S.gatesHit = 6; S.mailDone = 1; S.pouchesLeft = 1;
    S.timer = 47; S.score = 26400; S.fuel = 41;
    LP.setHeadline('MAIL AWAY!', 'LAST POUCH OVER HANGGAR SENJA · STRIP AHEAD', 99);
  } else if (shot === '3' || shot === 'board') {
    S.screen = 'board'; S.selectedSortie = 2; S.sortiesFlown = 2;
    S.grades = { 0: 'S', 1: 'A' }; S.stamps = 60;
  } else if (shot === 'cockpit') {
    park(0, 6, 80, -1738, 0.01, 0.02, 38, 0.42);
    S.camera = 'cockpit'; S.flaps = true;
    S.gates.forEach(function (g, i) { if (i < 5) g.state = 'passed'; });
    S.gatesHit = 5; S.mailDone = 1; S.pouchesLeft = 1;
    S.timer = 64; S.score = 18900; S.fuel = 58;
    LP.setHeadline('FINAL APPROACH', 'FLAPS DOWN · LANTERNS LINE THE STRIP · LAND SLOW', 99);
  } else if (shot === '4' || shot === 'garage') {
    /* showcase shot: the Kestrel Post herself, fitted, on the stage */
    S.screen = 'garage'; S.stamps = 200;
    S.ownedPlanes = [true, false, false, false];
    S.planeId = 0; S.previewPlaneId = 0; S.garageMsg = '';
  } else if (shot === 'bank') {
    park(2, -318, 268, -1046, 0.52, 0.55, 62, 0.8);
    S.camSide = -28; S.lookY = -16;
    S.gates.forEach(function (g, i) { if (i < 3) g.state = 'passed'; });
    S.gatesHit = 3; S.decision = 'pending'; S.decisionT = 99;
    S.timer = 92; S.score = 9800; S.fuel = 74;
    LP.setHeadline('FRONT CLOSING!', '1 DIVERT WIDE (+20S, CALM AIR) · 2 PUSH (+800, ROUGH AIR)', 99);
    LP.setRadio(LP.front().keeper, LP.front().pushQuote);
  } else if (screen === 'garage') {
    S.screen = 'garage'; S.stamps = 96;
    S.ownedPlanes = [true, true, false, false]; S.planeId = 1; S.previewPlaneId = 2;
  } else if (screen === 'board') {
    S.screen = 'board'; S.selectedSortie = 2; S.sortiesFlown = 2;
    S.grades = { 0: 'S', 1: 'A' };
  } else if (screen === 'refits') {
    S.screen = 'refits'; S.stamps = 60;
  } else if (screen === 'turnaround' || screen === 'recorder') {
    LP.startSortie(0);
    S.gates.forEach(function (g) { g.state = 'passed'; });
    S.gatesHit = 6; S.mailDone = 2; S.pouchesLeft = 0;
    S.score = 26707; S.fuel = 46; S.timer = 38; S.grade = 'S'; S.newBest = true;
    S.stamps = 116; S.stampsEarned = 56; S.sortiesFlown = 3;
    S.damage = { ENG: 4, 'WING L': 12, 'WING R': 8, TAIL: 3, GEAR: 14, FUSE: 5 };
    S.touchdown = { sink: -6, speed: 31, gentle: true, hard: false };
    S.grades = { 0: 'S', 1: 'A', 2: 'B' };
    S.bestScores = { 0: 26707, 1: 19200, 2: 15400 };
    for (var i = 0; i < 90; i++) {
      S.history.push({
        alt: 60 + Math.sin(i / 90 * Math.PI * 2.2) * 95 + i * 0.4,
        spd: 120 + Math.cos(i / 90 * Math.PI * 2.6) * 42,
        fuel: 96 - i * 0.56
      });
    }
    S.screen = screen;
  } else if (screen === 'howto') {
    S.screen = 'howto';
  } else {
    S.screen = 'title';
  }
};

LP.boot = function () {
  var S = LP.S;
  var glCanvas = document.getElementById('gl');
  var hudCanvas = document.getElementById('hud');
  var ctx = LP.ctx = hudCanvas.getContext('2d');
  if (!LP.GL.init(glCanvas)) {
    ctx.fillStyle = '#f3ead2'; ctx.font = '24px Georgia';
    ctx.fillText('LANTERN POST needs WebGL — please try a desktop browser.', 240, 360);
    return;
  }
  function fitStage() {
    var scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
    document.getElementById('stage').style.transform =
      'translate(-50%,-50%) scale(' + scale + ')';
  }
  window.addEventListener('resize', fitStage); fitStage();

  var worldMesh = LP.buildWorld();
  var worldSolid = LP.GL.upload(worldMesh.solid);
  var worldAlpha = LP.GL.upload(worldMesh.alpha);
  var skySolid = null, skyAlpha = null, skyKey = '';
  var empty = { pos: [], norm: [], col: [], em: [] };
  var dynSolid = LP.GL.upload(empty, true);
  var dynAlpha = LP.GL.upload(empty, true);

  var params = new URLSearchParams(window.location.search);
  if (params.get('shot') || params.get('screen')) LP.setupShot(params);
  else LP.startSortie(0), S.screen = 'title';

  /* input */
  function toStage(e) {
    var r = hudCanvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * 1280, y: (e.clientY - r.top) / r.height * 720 };
  }
  hudCanvas.addEventListener('mousemove', function (e) {
    var p = toStage(e); S.mouse.x = p.x; S.mouse.y = p.y;
  });
  hudCanvas.addEventListener('mousedown', function (e) {
    var p = toStage(e); S.mouse.x = p.x; S.mouse.y = p.y; S.mouse.down = true;
    LP.audio.init();
    for (var i = S.buttons.length - 1; i >= 0; i--) {
      var b = S.buttons[i];
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        LP.handleAction(b.action, b.data);
        break;
      }
    }
  });
  window.addEventListener('mouseup', function () { S.mouse.down = false; });
  window.addEventListener('keydown', function (e) {
    S.keys[e.code] = true;
    LP.audio.init();
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) LP.dropPouch(); }
    if (e.repeat) return;
    if (e.code === 'KeyC' && S.screen === 'fly') LP.handleAction('camera');
    if (e.code === 'KeyF' && S.screen === 'fly') { S.flaps = !S.flaps; LP.audio.click(); }
    if (e.code === 'KeyT' && S.screen === 'fly') { S.trim = S.trim >= 2 ? -2 : S.trim + 1; LP.audio.click(); }
    if (e.code === 'KeyP' || e.code === 'Escape') LP.handleAction('pause');
    if (e.code === 'KeyM') LP.handleAction('mute');
    if (e.code === 'Digit1') LP.chooseDecision('divert');
    if (e.code === 'Digit2') LP.chooseDecision('push');
    if (e.code === 'Enter' && S.screen !== 'fly') LP.handleAction('fly');
  });
  window.addEventListener('keyup', function (e) { S.keys[e.code] = false; });

  LP.project = function (pt) {
    if (!LP._mvp) return null;
    var m = LP._mvp;
    var cx = m[0] * pt[0] + m[4] * pt[1] + m[8] * pt[2] + m[12];
    var cy = m[1] * pt[0] + m[5] * pt[1] + m[9] * pt[2] + m[13];
    var w = m[3] * pt[0] + m[7] * pt[1] + m[11] * pt[2] + m[15];
    if (w <= 1) return null;
    return { x: (cx / w * 0.5 + 0.5) * 1280, y: (1 - (cy / w * 0.5 + 0.5)) * 720 };
  };

  var last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!S.shotMode) S.time += dt;
    if (S.screen === 'fly' && !S.shotMode) LP.updateFlight(dt);
    else if (!S.shotMode) LP.audio.update(dt, false, 0, 0, 0);

    /* palette + sky */
    var palKey = S.screen === 'garage' ? 'showroom'
      : (S.screen === 'fly' || S.screen === 'turnaround' || S.screen === 'recorder')
        ? LP.sortie().light : LP.SORTIES[S.selectedSortie].light;
    if (palKey !== skyKey) {
      skyKey = palKey;
      var skyMesh = LP.buildSky(LP.PALETTES[palKey]);
      skySolid = LP.GL.upload(skyMesh.solid);
      skyAlpha = LP.GL.upload(skyMesh.alpha);
    }
    var pal = LP.PALETTES[palKey];

    /* camera */
    var p = S.plane, cam, look, up = [0, 1, 0];
    var dyn = new LP.Mesh();
    if (S.screen === 'garage') {
      /* camera square to the gallery wall; hero parked in horizontal
         profile on the turntable, nose left, gentle turntable sway */
      cam = [0, 40, -88]; look = [0, 28, 26];
      var heroDef = LP.PLANES[S.previewPlaneId];
      LP.buildShowroom(dyn, heroDef, S.time);
      var sway = Math.sin(S.time * 0.35) * 0.03;
      var heroScale = heroDef.showcaseScale || 1.8;
      var heroY = 15.3 - (heroDef.gearY || -9) * heroScale;
      var planeXf = LP.xform([0, heroY, 10], 1.24 + sway, 0, 0, heroScale);
      LP.buildPlane(dyn, planeXf, heroDef,
        { hero: true, propAngle: 0.65 + S.time * 0.6, propBlur: 0, pouches: 0 });
      dyn.disc(LP.XF_IDENTITY, 2, 15.32, 12, 30, [18, 28, 28], 0, 0.3, 26);
    } else if (S.screen === 'fly' && p) {
      var fwd = [Math.sin(p.heading), 0, -Math.cos(p.heading)];
      var right = [Math.cos(p.heading), 0, Math.sin(p.heading)];
      if (S.camera === 'cockpit') {
        cam = [p.x + fwd[0] * 2, p.y + 8.6, p.z + fwd[2] * 2];
        look = [p.x + fwd[0] * 220, p.y + 4 + Math.sin(p.pitch) * 150, p.z + fwd[2] * 220];
        var cr = Math.cos(-p.roll * 0.34), sr = Math.sin(-p.roll * 0.34);
        up = [right[0] * sr, cr, right[2] * sr];
      } else {
        var side = S.camSide === undefined ? 27 : S.camSide;
        var camDist = S.camDist === undefined ? 76 : S.camDist;
        cam = [p.x - fwd[0] * camDist + right[0] * side, p.y + 16, p.z - fwd[2] * camDist + right[2] * side];
        var camGround = LP.groundAt(cam[0], cam[2]) + 16;
        if (cam[1] < camGround) cam[1] = camGround;
        look = [p.x + fwd[0] * 104, p.y + (S.lookY === undefined ? 7 : S.lookY), p.z + fwd[2] * 104];
        var cr2 = Math.cos(-p.roll * 0.14), sr2 = Math.sin(-p.roll * 0.14);
        up = [right[0] * sr2, cr2, right[2] * sr2];
      }
      /* gates, plane, pouches, lead marker, ribbons, shadow */
      var next = LP.nextGate();
      S.gates.forEach(function (g) {
        var state = g === next ? 'next' : g.state;
        LP.buildGate(dyn, g, S.time, state, S.lanternsOut);
      });
      if (S.camera !== 'cockpit') {
        var xf = LP.xform([p.x, p.y, p.z], -p.heading, p.pitch, -p.roll, 1);
        LP.buildPlane(dyn, xf, LP.PLANES[S.planeId],
          { propAngle: p.propAngle, flaps: S.flaps, pouches: S.pouchesLeft });
        var shY = LP.groundAt(p.x, p.z) + 1.1;
        var shR = LP.clamp(30 - (p.y - shY) * 0.05, 12, 30);
        dyn.disc(LP.XF_IDENTITY, p.x + 14, shY, p.z + 8, shR, [24, 36, 30], 0, 0.3, 20);
      }
      S.pouches.forEach(function (po) {
        var pxf = LP.xform([po.x, po.y, po.z], po.spin, po.spin * 0.7, 0, 1);
        dyn.sphere(pxf, 0, 0, 0, 3.4, [196, 160, 104], 0, 1, 0.9, 8);
        dyn.box(pxf, 0, 2.6, 0, 1.6, 1.8, 1.6, [150, 110, 66]);
      });
      var lead = LP.predictedDropLanding();
      if (lead && S.camera !== 'cockpit') {
        dyn.ringFlat(LP.XF_IDENTITY, lead.x, lead.y + 1.6, lead.z, 13, 17, [255, 210, 110], 0.7, 0.85, 26);
        dyn.disc(LP.XF_IDENTITY, lead.x, lead.y + 1.4, lead.z, 4, [255, 226, 150], 0.8, 0.9, 12);
      }
      if (p.airborne) LP.buildWindRibbons(dyn, p, S.windKt, S.time);
    } else {
      /* menu backdrop: slow orbit over the valley, plane circling a gate */
      var a = S.time * 0.045 + 2.4;
      cam = [Math.sin(a) * 640, 300, -950 + Math.cos(a) * 640];
      look = [0, 150, -1050];
      var menuGates = LP.GATE_X.map(function (gx, i) {
        return { x: gx, y: LP.GATE_Y[i], z: LP.GATE_Z[i], heading: 0, idx: i };
      });
      menuGates.forEach(function (g, i) {
        LP.buildGate(dyn, g, S.time, i === 1 ? 'next' : 'todo', false);
      });
      var pa = S.time * 0.16;
      var mpx = Math.cos(pa) * 330, mpz = -760 + Math.sin(pa) * 330;
      var mHeading = Math.atan2(-Math.sin(pa), -Math.cos(pa)) + Math.PI;
      var mxf = LP.xform([mpx, 300 + Math.sin(S.time * 0.5) * 26, mpz], -mHeading, 0.03, -0.42, 1);
      LP.buildPlane(dyn, mxf, LP.PLANES[S.planeId], { propAngle: S.time * 30, pouches: 2 });
    }

    var proj = LP.matPerspective(LP.rad(56), 1280 / 720, 1.5, 9000);
    var view = LP.matLookAt(cam, look, up);
    var mvp = LP._mvp = LP.matMul(proj, view);
    var gl = LP.GL.gl;
    gl.viewport(0, 0, 1280, 720);
    LP.GL.setScene(pal, cam);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    LP.GL.draw(skySolid, mvp, false);
    if (S.screen !== 'garage') {
      LP.GL.draw(worldSolid, mvp, false);
      LP.GL.draw(worldAlpha, mvp, true);
    }
    LP.GL.update(dynSolid, dyn.solid);
    LP.GL.update(dynAlpha, dyn.alpha);
    LP.GL.draw(dynSolid, mvp, false);
    LP.GL.draw(dynAlpha, mvp, true);
    LP.GL.draw(skyAlpha, mvp, true);

    /* 2D layer */
    ctx.clearRect(0, 0, 1280, 720);
    S.buttons = [];
    if (S.screen === 'fly') LP.drawFlightHUD(ctx);
    else if (S.screen === 'title') LP.drawTitle(ctx);
    else if (S.screen === 'board') LP.drawBoard(ctx);
    else if (S.screen === 'garage') LP.drawGarage(ctx);
    else if (S.screen === 'refits') LP.drawRefits(ctx);
    else if (S.screen === 'howto') LP.drawHowto(ctx);
    else if (S.screen === 'turnaround') LP.drawTurnaround(ctx);
    else if (S.screen === 'recorder') LP.drawRecorder(ctx);
    /* gentle vignette + grain for the painted finish */
    var vg = ctx.createRadialGradient(640, 360, 430, 640, 360, 860);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(6,14,14,0.34)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, 1280, 720);
    ctx.strokeStyle = 'rgba(10,20,20,0.9)'; ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, 1277, 717);
  }
  requestAnimationFrame(frame);
};
window.addEventListener('load', LP.boot);
