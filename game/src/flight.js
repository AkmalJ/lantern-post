'use strict';
/* LANTERN POST — flight model and sortie rules. Gentle arcade handling
   with real discipline: throttle, bank, pitch, flaps, trim, fuel burn,
   wind drift and gusts, per-surface damage, gate threading, mail drops
   with a lead marker, the divert-or-push decision, and landings that
   read soft or hard. */
LP.damageSurface = function (surface, amount) {
  var soak = LP.stats().armour * 2.2;
  var real = Math.max(0, amount - soak);
  LP.S.damage[surface] = LP.clamp(LP.S.damage[surface] + real, 0, 100);
  return real;
};
LP.predictedDropLanding = function () {
  var S = LP.S, p = S.plane;
  if (!p || !p.airborne || S.pouchesLeft <= 0) return null;
  var x = p.x, y = p.y - 4, z = p.z;
  var vx = Math.sin(p.heading) * p.speed * 0.82, vz = -Math.cos(p.heading) * p.speed * 0.82, vy = p.vy - 2;
  for (var i = 0; i < 240; i++) {
    vy -= 55 * 0.05; x += vx * 0.05; y += vy * 0.05; z += vz * 0.05;
    if (y <= LP.groundAt(x, z) + 1) break;
  }
  return { x: x, y: LP.groundAt(x, z), z: z };
};
LP.dropPouch = function () {
  var S = LP.S, p = S.plane;
  if (S.screen !== 'fly' || !p.airborne || S.pouchesLeft <= 0 || S.paused) return false;
  S.pouchesLeft--;
  S.pouches.push({
    x: p.x, y: p.y - 4, z: p.z,
    vx: Math.sin(p.heading) * p.speed * 0.82, vy: p.vy - 2, vz: -Math.cos(p.heading) * p.speed * 0.82,
    spin: 0
  });
  LP.audio.drop();
  LP.setHeadline('MAIL AWAY!', S.pouchesLeft > 0 ? 'ONE POUCH STILL ABOARD' : 'LAST POUCH AWAY — STRIP AHEAD', 2.4);
  return true;
};
LP.chooseDecision = function (which) {
  var S = LP.S;
  if (S.decision !== 'pending') return false;
  S.decision = which;
  if (which === 'divert') {
    S.timer += 20; S.windMul = 0.55; S.score += 300; S.diverted = true;
    LP.setHeadline('DIVERTING WIDE', '+20S OF LANTERN LIGHT · CALM AIR · +300 PTS', 3);
  } else {
    S.windMul = 1.65; S.score += 800; S.pushed = true;
    LP.setHeadline('PUSHING THROUGH', '+800 PTS · ROUGH AIR — GUSTS WILL SHOVE THE PLANE', 3);
    LP.awardFeat('push-through');
  }
  LP.audio.decision();
  return true;
};
LP.finishSortie = function (landedOk) {
  var S = LP.S;
  if (S.phase === 'done') return;
  S.phase = 'done';
  S.beatClock = landedOk && S.timer > 0;
  if (landedOk) {
    S.score += Math.round(Math.max(0, S.timer) * 12 + LP.airframeSound() * 14 + S.fuel * 6);
    if (S.gatesHit >= 6) LP.awardFeat('full-string');
    if (S.mailDone >= 2) LP.awardFeat('both-pouches');
    if (S.beatClock) LP.awardFeat('beat-lanterns');
    if (S.diverted && S.beatClock) LP.awardFeat('wise-divert');
    if (S.camera === 'cockpit') LP.awardFeat('cockpit-home');
    if (S.fuel < 15) LP.awardFeat('fumes-home');
    if (LP.airframeSound() >= 100) LP.awardFeat('unmarked');
    if (S.touchdown && S.touchdown.gentle) LP.awardFeat('gentle-hands');
  }
  var sc = S.score;
  S.grade = !landedOk ? '—' : sc >= 15000 ? 'S' : sc >= 11500 ? 'A' : sc >= 8000 ? 'B' : sc >= 4500 ? 'C' : 'D';
  S.stampsEarned = landedOk ? Math.round(sc / 420) : Math.round(sc / 900);
  S.stamps += S.stampsEarned;
  S.sortiesFlown++;
  var idx = S.sortieIdx;
  if (!S.bestScores[idx] || sc > S.bestScores[idx]) { S.bestScores[idx] = sc; S.grades[idx] = S.grade; S.newBest = true; }
  else S.newBest = false;
  LP.audio.fanfare();
  S.screen = landedOk ? 'turnaround' : 'recorder';
  S.turnPick = null;
};
LP.turnaroundOptions = function () {
  var S = LP.S;
  var unowned = LP.REFITS.map(function (r, i) { return { r: r, i: i }; })
    .filter(function (x) { return !S.ownedRefits[x.i]; });
  var freeRefit = unowned.length ? unowned[(S.sortieIdx * 5 + 2) % unowned.length] : null;
  return [
    { id: 'fuel', title: 'Lantern oil & fuel', icon: 'lantern',
      body: 'Tanks filled to the brim, fresh oil in every lantern.',
      detail: 'Fuel now ' + Math.round(S.fuel) + ' → full\nNext clock runs longer.', stamp: '+25S NEXT RUN' },
    { id: 'repair', title: 'Canvas & spar repair', icon: 'patch',
      body: 'Village crew patches wings, straightens the tail spar.',
      detail: 'Airframe ' + LP.airframeSound() + '% → ' + Math.min(100, LP.airframeSound() + 12) + '%\nDamage carried drops.', stamp: 'REPAIR 65%' },
    { id: 'refit', title: 'Postmaster refit', icon: 'post',
      body: 'The postmaster fits one refit on the house:',
      detail: freeRefit ? freeRefit.r.name + '\n' + freeRefit.r.desc : 'Every refit already fitted.\nTake the stamps instead.',
      stamp: 'FREE REFIT', refitIdx: freeRefit ? freeRefit.i : -1 }
  ];
};
LP.applyTurnaround = function (opt) {
  var S = LP.S;
  if (opt.id === 'fuel') { S.fuel = LP.stats().tank; S.nextBonusTime = 25; }
  if (opt.id === 'repair') {
    Object.keys(S.damage).forEach(function (k) { S.damage[k] *= 0.35; });
  }
  if (opt.id === 'refit') {
    if (opt.refitIdx >= 0) {
      S.ownedRefits[opt.refitIdx] = true;
      S.fittedRefits[LP.REFITS[opt.refitIdx].group] = opt.refitIdx;
    } else S.stamps += 20;
  }
  LP.audio.stamp();
  S.screen = 'recorder';
};

LP.updateFlight = function (dt) {
  var S = LP.S, p = S.plane;
  if (!p || S.paused || S.screen !== 'fly') return;
  var st = LP.stats(), keys = S.keys;
  if (S.headlineT > 0) S.headlineT -= dt;
  /* throttle */
  if (keys['KeyW']) p.throttle = LP.clamp(p.throttle + dt * 0.55, 0, 1);
  if (keys['KeyS']) p.throttle = LP.clamp(p.throttle - dt * 0.55, 0, 1);
  var effThrottle = S.fuel > 0 ? p.throttle : 0;
  /* steering: mouse position is the stick, arrows nudge too */
  var mx = (S.mouse.x - 640) / 640, my = (360 - S.mouse.y) / 360;
  if (Math.abs(mx) < 0.055) mx = 0;
  if (Math.abs(my) < 0.055) my = 0;
  var targetRoll = LP.clamp(mx, -1, 1) * 0.82;
  var targetPitch = LP.clamp(my, -1, 1) * 0.4 + S.trim * 0.035;
  if (keys['ArrowLeft'] || keys['KeyA']) targetRoll = -0.72;
  if (keys['ArrowRight'] || keys['KeyD']) targetRoll = 0.72;
  if (keys['ArrowUp']) targetPitch = 0.34;
  if (keys['ArrowDown']) targetPitch = -0.3;
  p.roll = LP.lerp(p.roll, targetRoll, 1 - Math.exp(-dt * 3.2));
  p.pitch = LP.lerp(p.pitch, targetPitch, 1 - Math.exp(-dt * 2.6));

  var prevZ = p.z, prevY = p.y;
  if (!p.airborne) {
    /* ground roll on the strip */
    var accel = effThrottle * 26 * st.power - p.speed * 0.16 - (S.flaps ? 1.6 : 0);
    p.speed = Math.max(0, p.speed + accel * dt);
    p.heading = LP.lerp(p.heading, LP.clamp(mx, -1, 1) * 0.12, dt * 1.4);
    p.z -= Math.cos(p.heading) * p.speed * dt;
    p.x += Math.sin(p.heading) * p.speed * dt;
    p.y = LP.groundAt(p.x, p.z) + 9.5;
    p.vy = 0;
    var rotateSpeed = S.flaps ? 27 : 32;
    if (p.speed > rotateSpeed && (targetPitch > 0.1 || p.speed > 48)) {
      p.airborne = true; S.phase = 'fly';
      LP.awardFeat('first-light');
      LP.setHeadline('AIRBORNE', 'THREAD THE WINDING LANTERNS — CLIMB AND DIVE', 3);
      LP.audio.gate();
    }
    if (p.z < LP.DEP.stripZ1 - 60 && !p.airborne) { /* ran off the end */
      p.airborne = true; S.phase = 'fly'; p.vy = -3;
    }
  } else {
    /* airborne: energy, lift, stall, wind */
    var maxSpeed = 78 * st.power;
    var thrust = effThrottle * 34 * st.power;
    var drag = p.speed * p.speed * 0.0075 + (S.flaps ? p.speed * 0.09 : 0);
    var gravityAlong = Math.sin(p.pitch) * 30;
    p.speed = LP.clamp(p.speed + (thrust - drag - gravityAlong) * dt, 0, maxSpeed + 26);
    var stallSpeed = (S.flaps ? 24 : 30) / st.lift;
    var liftFactor = LP.clamp(p.speed / (stallSpeed * 1.7), 0, 1.12) * st.lift;
    p.vy = Math.sin(p.pitch) * p.speed * 0.92 * liftFactor + (S.flaps ? 1.2 : 0);
    if (p.speed < stallSpeed) { p.vy -= (stallSpeed - p.speed) * 0.85; p.pitch = LP.lerp(p.pitch, -0.22, dt * 1.6); }
    p.heading = LP.wrapAngle(p.heading + p.roll * 0.8 * st.roll * LP.clamp(p.speed / 46, 0.35, 1.15) * dt);
    var front = LP.front();
    S.windKt = LP.windBaseKt() * S.windMul;
    S.gust = Math.max(0, Math.sin(S.time * 1.35) + Math.sin(S.time * 2.7) * 0.6) * front.gust * S.windMul;
    var drift = S.windDirSign * S.windKt * 0.5 + Math.sin(S.time * 2.3) * S.gust * 7;
    p.x += (Math.sin(p.heading) * p.speed + drift) * dt;
    p.z -= Math.cos(p.heading) * p.speed * dt;
    p.y += p.vy * dt + Math.sin(S.time * 3.1) * S.gust * 2.4 * dt;
    p.x = LP.clamp(p.x, -1500, 1500);
    p.y = Math.min(p.y, 760);
    /* fuel */
    S.fuel = Math.max(0, S.fuel - (0.22 + effThrottle * 0.85) * 0.62 * st.burn * dt);
    if (S.fuel <= 0 && !S.fuelWarned) {
      S.fuelWarned = true;
      LP.setHeadline('TANKS DRY', 'GLIDE HER HOME — NOSE DOWN, KEEP SPEED', 3.4);
    }
    /* gates: crossing the ring plane */
    S.gates.forEach(function (g) {
      if (g.state !== 'todo') return;
      if (prevZ > g.z && p.z <= g.z) {
        var dx = p.x - g.x, dy = p.y - g.y, dist = Math.hypot(dx, dy);
        if (dist < 76) {
          g.state = 'passed'; S.gatesHit++; S.streak++;
          var pts = 900 + Math.round((76 - dist) * 6) + S.streak * 60;
          S.score += pts;
          LP.audio.gate();
          if (S.streak >= 3) LP.awardFeat('ring-streak');
          LP.setHeadline('LANTERN ' + S.gatesHit + ' OF 6 THREADED', '+' + pts + ' PTS · ' +
            (g.idx < 5 ? (LP.GATE_Y[g.idx + 1] > LP.GATE_Y[g.idx] ? 'NEXT RING CLIMBS' : 'NEXT RING DIVES') : 'STRIP AHEAD — FLAPS DOWN'), 2.6);
        } else if (dist < 98) {
          g.state = 'passed'; S.gatesHit++; S.streak = 0; S.score += 420;
          LP.damageSurface(dx < 0 ? 'WING L' : 'WING R', 9);
          LP.audio.scrape();
          LP.setHeadline('CLIPPED THE RING', 'WING CANVAS TORN · +420 PTS', 2.6);
        } else {
          g.state = 'missed'; S.streak = 0;
          LP.audio.gateMiss();
          LP.setHeadline('LANTERN MISSED', 'THE STRING GOES ON — NEXT RING AHEAD', 2.6);
        }
        var resolved = S.gates.filter(function (x) { return x.state !== 'todo'; }).length;
        if (resolved === 3 && !S.decision) {
          S.decision = 'pending'; S.decisionT = 14;
          LP.setHeadline('FRONT CLOSING!', '1 DIVERT WIDE (+20S, CALM AIR) · 2 PUSH (+800, ROUGH AIR)', 5);
          LP.setRadio(LP.front().keeper, LP.front().pushQuote);
          LP.audio.decision();
        }
      }
    });
    if (S.decision === 'pending') {
      S.decisionT -= dt;
      if (S.decisionT <= 0) LP.chooseDecision('divert');
    }
    /* ground contact */
    var ground = LP.groundAt(p.x, p.z);
    if (p.y <= ground + 9.5) {
      var onArr = Math.abs(p.x) < 42 && p.z < LP.ARR.stripZ0 + 26 && p.z > LP.ARR.stripZ1 - 26;
      var onDep = Math.abs(p.x) < 42 && p.z < LP.DEP.stripZ0 + 26 && p.z > LP.DEP.stripZ1 - 26;
      var sink = p.vy, spd = p.speed;
      if (onArr && Math.abs(LP.wrapAngle(p.heading)) < 0.55) {
        var gentle = sink > -11 && spd < 56;
        var hard = sink < -19 || spd > 70;
        S.touchdown = { sink: sink, speed: spd, gentle: gentle, hard: hard };
        if (hard) {
          LP.damageSurface('GEAR', 26); LP.damageSurface('FUSE', 14); LP.damageSurface('WING L', 8);
        } else if (!gentle) {
          LP.damageSurface('GEAR', 10);
        }
        p.y = 9.5; p.airborne = false; p.vy = 0; S.phase = 'landed';
        LP.audio.thud(hard);
        LP.setHeadline(hard ? 'HARD ARRIVAL' : gentle ? 'GENTLE TOUCHDOWN' : 'DOWN AT ' + LP.sortie().to.toUpperCase(),
          'ROLLOUT — ' + Math.round(spd * 2.6) + ' KT · AIRFRAME ' + LP.airframeSound() + '%', 3.4);
      } else if (onDep) {
        p.y = 9.5; p.airborne = false; p.vy = 0; S.phase = 'roll';
        LP.setHeadline('BACK ON THE HOME STRIP', 'THROTTLE UP AND GO AGAIN', 2.6);
      } else {
        var inRiver = Math.abs(p.x - LP.riverX(p.z)) < 48;
        if (sink < -21 || spd > 58 || spd < 16 || inRiver) {
          LP.damageSurface('FUSE', 34); LP.damageSurface('ENG', 28); LP.damageSurface('GEAR', 30);
          p.y = ground + 7; p.airborne = false; S.phase = 'crashed'; S.crashT = 1.7;
          LP.audio.thud(true);
          LP.setHeadline(inRiver ? 'IN THE RIVER' : 'DOWN IN THE VALLEY', 'THE KEEPER IS SENDING A BOAT', 3.4);
        } else {
          LP.damageSurface('GEAR', 12); LP.damageSurface('FUSE', 6);
          p.y = ground + 12; p.vy = 9; p.speed *= 0.82;
          LP.audio.scrape();
          LP.setHeadline('SCRAPED THE GROUND', 'CLIMB — THE STRIP IS NORTH', 2.6);
        }
      }
    }
  }
  if (S.phase === 'landed') {
    p.speed = Math.max(0, p.speed - (9 + p.throttle * -14) * dt);
    if (p.throttle > 0.75 && p.speed > 30) { p.airborne = true; S.phase = 'fly'; }
    p.z -= Math.cos(p.heading) * p.speed * dt;
    p.x += Math.sin(p.heading) * p.speed * dt;
    p.y = 9.5; p.pitch = LP.lerp(p.pitch, 0, dt * 3); p.roll = LP.lerp(p.roll, 0, dt * 3);
    if (p.speed < 3.5) LP.finishSortie(true);
  }
  if (S.phase === 'crashed') {
    p.speed = Math.max(0, p.speed - 26 * dt);
    S.crashT -= dt;
    if (S.crashT <= 0) LP.finishSortie(false);
  }
  /* pouches in the air */
  S.pouches = S.pouches.filter(function (po) {
    po.vy -= 55 * dt; po.x += po.vx * dt; po.y += po.vy * dt; po.z += po.vz * dt; po.spin += dt * 4;
    var g = LP.groundAt(po.x, po.z);
    if (po.y <= g + 1.5) {
      var best = null, bestD = 1e9;
      LP.DROPS.forEach(function (dr) {
        var d = Math.hypot(po.x - dr.x, po.z - dr.z);
        if (d < bestD) { bestD = d; best = dr; }
      });
      if (bestD < 125 && S.mailDone < 2) {
        S.mailDone++;
        var pts = 1100 + Math.round(Math.max(0, 125 - bestD) * 5);
        S.score += pts;
        LP.audio.delivered();
        LP.setHeadline('MAIL DELIVERED', LP.sortie().mail[S.mailDone - 1].toUpperCase() + ' · +' + pts + ' PTS', 2.8);
      } else {
        LP.audio.thud(false);
        LP.setHeadline('POUCH LOST', 'IT LANDED ' + Math.round(bestD) + ' M FROM THE GREEN', 2.8);
      }
      return false;
    }
    return true;
  });
  /* lanterns-out clock */
  if (S.phase === 'roll' || S.phase === 'fly') {
    S.timer -= dt;
    if (S.timer <= 0 && !S.lanternsOut) {
      S.lanternsOut = true; S.timer = 0;
      LP.setHeadline('LANTERNS OUT', 'THE VALLEY IS DARK — LAND BY THE STRIP LIGHTS', 3.6);
    }
  }
  p.propAngle += dt * (4 + effThrottle * 46);
  S.histT -= dt;
  if (S.histT <= 0 && (S.phase === 'fly' || S.phase === 'roll')) {
    S.histT = 0.5;
    S.history.push({ alt: Math.max(0, p.y - 9.5), spd: p.speed * 2.6, fuel: S.fuel });
    if (S.history.length > 320) S.history.shift();
  }
  LP.audio.update(dt, p.airborne, effThrottle, LP.clamp(p.speed / 80, 0, 1), S.gust || 0);
};
