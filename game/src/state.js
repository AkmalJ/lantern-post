'use strict';
/* LANTERN POST — career state and sortie setup. Stamps, owned planes,
   fitted refits, feats and grades persist for the session; each sortie
   builds its winding gate course, mail jobs and wind front. */
LP.S = {
  screen: 'title',           /* title board garage refits howto fly turnaround recorder */
  sortieIdx: 0, selectedSortie: 0,
  stamps: 60,
  planeId: 0, previewPlaneId: 0, ownedPlanes: [true, false, false, false],
  ownedRefits: {}, fittedRefits: { engine: -1, wing: -1, frame: -1 },
  feats: {}, grades: {}, bestScores: {}, sortiesFlown: 0,
  garageMsg: '', refitMsg: '', turnMsg: '',
  time: 0, paused: false, muted: false,
  /* flight state, filled by startSortie */
  plane: null, gates: [], phase: 'roll', /* roll fly landed crashed done */
  score: 0, fuel: 100, timer: 150, gatesHit: 0, mailDone: 0, pouchesLeft: 2,
  damage: { ENG: 0, 'WING L': 0, 'WING R': 0, TAIL: 0, GEAR: 0, FUSE: 0 },
  decision: null, decisionT: 0, windMul: 1, windKt: 0, windDirSign: 1, gust: 0,
  headline: '', headlineSub: '', headlineT: 0,
  radio: '', radioWho: '', flaps: false, trim: 0, camera: 'chase',
  pouches: [], history: [], histT: 0, touchdown: null, grade: null,
  streak: 0, beatClock: false, diverted: false, pushed: false,
  buttons: [], mouse: { x: 640, y: 360, down: false }, keys: {},
  shotMode: false
};
LP.sortie = function () { return LP.SORTIES[LP.S.sortieIdx]; };
LP.front = function () { return LP.FRONTS[LP.sortie().front]; };
LP.windBaseKt = function () { return LP.front().kt + LP.sortie().windAdd; };

/* Effective stats: fitted plane plus one fitted refit per group. */
LP.stats = function (planeId) {
  var p = LP.PLANES[planeId === undefined ? LP.S.planeId : planeId];
  var st = { power: p.power, lift: p.lift, roll: p.roll, armour: p.armour, tank: p.tank, burn: p.burn };
  LP.REFIT_GROUPS.forEach(function (g) {
    var idx = LP.S.fittedRefits[g.id];
    if (idx < 0) return;
    var r = LP.REFITS[idx];
    ['power', 'lift', 'roll', 'armour', 'tank', 'burn'].forEach(function (k) {
      if (r[k]) st[k] += r[k];
    });
  });
  return st;
};
LP.fittedRefitName = function (groupId) {
  var idx = LP.S.fittedRefits[groupId];
  if (idx >= 0) return LP.REFITS[idx].name;
  var g = LP.REFIT_GROUPS.filter(function (x) { return x.id === groupId; })[0];
  return g.stock;
};
LP.awardFeat = function (id) {
  if (LP.S.feats[id]) return;
  LP.S.feats[id] = true;
  var f = LP.FEATS.filter(function (x) { return x.id === id; })[0];
  if (f && LP.S.screen === 'fly') LP.setHeadline('FEAT — ' + f.name.toUpperCase(), f.desc, 2.6);
};
LP.featCount = function () { return Object.keys(LP.S.feats).length; };
LP.setHeadline = function (h, sub, dur) {
  LP.S.headline = h; LP.S.headlineSub = sub || ''; LP.S.headlineT = dur || 3.4;
};
LP.setRadio = function (who, quote) { LP.S.radioWho = who; LP.S.radio = quote; };
LP.airframeSound = function () {
  var d = LP.S.damage, total = 0;
  Object.keys(d).forEach(function (k) { total += d[k]; });
  return LP.clamp(Math.round(100 - total / 2.4), 0, 100);
};

/* Build a fresh sortie: plane parked on the departure strip, six
   winding lantern gates climbing and diving to the arrival strip. */
LP.startSortie = function (idx) {
  var S = LP.S;
  S.sortieIdx = idx; S.selectedSortie = idx;
  var so = LP.sortie(), st = LP.stats();
  var mirror = idx % 2 === 1 ? -1 : 1;
  var spread = 0.88 + (idx % 4) * 0.07;
  S.gates = LP.GATE_X.map(function (gx, i) {
    return {
      x: gx * mirror * spread, y: LP.GATE_Y[i] + (idx % 3) * 14, z: LP.GATE_Z[i],
      heading: 0, state: 'todo', idx: i
    };
  });
  /* gate headings face along the course so rings read head-on */
  S.gates.forEach(function (g, i) {
    var prev = i === 0 ? { x: 0, z: LP.DEP.z } : S.gates[i - 1];
    var next = i === 5 ? { x: 0, z: LP.ARR.z } : S.gates[i + 1];
    g.heading = Math.atan2(next.x - prev.x, -(next.z - prev.z));
  });
  S.plane = {
    x: 0, y: 9.5, z: LP.DEP.z + 90, heading: 0, pitch: 0, roll: 0,
    speed: 0, throttle: 0, vy: 0, propAngle: 0, airborne: false, onStrip: true
  };
  S.phase = 'roll'; S.score = 0; S.fuel = st.tank; S.timer = so.time;
  S.gatesHit = 0; S.mailDone = 0; S.pouchesLeft = 2; S.pouches = [];
  S.damage = { ENG: 0, 'WING L': 0, 'WING R': 0, TAIL: 0, GEAR: 0, FUSE: 0 };
  S.decision = null; S.decisionT = 0; S.windMul = 1;
  S.windKt = LP.windBaseKt(); S.windDirSign = LP.front().dir === 'EAST' ? 1 : -1;
  S.flaps = false; S.trim = 0; S.camera = 'chase'; S.paused = false;
  S.history = []; S.histT = 0; S.touchdown = null; S.grade = null;
  S.streak = 0; S.beatClock = false; S.diverted = false; S.pushed = false;
  S.lanternsOut = false; S.fuelWarned = false; S.camSide = undefined; S.lookY = undefined;
  S.screen = 'fly';
  LP.setHeadline('WINDING MAIL RUN', 'TAKE OFF — THREAD THE LANTERNS — LAND AT ' + so.to.toUpperCase(), 4);
  LP.setRadio(LP.front().keeper, LP.front().quote);
};
LP.nextGate = function () {
  return LP.S.gates.filter(function (g) { return g.state === 'todo'; })[0] || null;
};
LP.checklist = function () {
  var S = LP.S, so = LP.sortie();
  return [
    { label: 'Take off from ' + so.from, done: S.phase !== 'roll' },
    { label: 'Thread winding lanterns ' + S.gatesHit + '/6', done: S.gatesHit >= 6 },
    { label: 'Drop ' + so.mail[0], done: S.mailDone >= 1 },
    { label: 'Drop ' + so.mail[1], done: S.mailDone >= 2 },
    { label: 'Land at ' + so.to + ' strip', done: S.phase === 'landed' || S.phase === 'done' },
    { label: 'Beat the lanterns-out clock', done: S.beatClock }
  ];
};
