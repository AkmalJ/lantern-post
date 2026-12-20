// LANTERN POST — game.js : flight model, gates, mail, wind, damage, turnaround, grading
LP.Game = (() => {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // v56: frame-rate-independent exponential damping. The old
  // x += (target-x)*min(1,dt*k) is only approximately exponential and
  // its response changes with step size; damp() is exact for any dt.
  const damp = (x, target, rate, dt) => x + (target - x) * (1 - Math.exp(-rate * dt));
  const S = {
    screen: "title", t: 0, frozen: false, buttons: [], selectedSortie: 0,
    stamps: 60, ownedRefits: new Set([0, 6, 12]),
    equipped: { Engine: 0, Wing: 6, Frame: 12 },
    planeId: 0, ownedPlanes: new Set([0]), garageSel: 0, garageMsg: "",
    completed: new Map(), scoreBySortie: Array(12).fill(0), bestGrade: null,
    camMode: "chase", camSide: 48, camYawOff: 0, camPitchOff: 0, camDist: 80,
    camUp: 22, camLook: 195, camLookSide: 48, camLookY: -8,
    gatesPassed: new Set(), nextGate: 0, pouches: [], pouchesLeft: 2, mailDelivered: 0,
    score: 0, combo: 0, timeLeft: 150, windNow: 0, landed: false, headline: "", headlineSub: "", headlineUntil: 0,
    recorder: [], result: null, turnaroundOptions: [], carryFuel: 1, carryDamage: 0, timeBonus: 0,
    feats: new Set(), decision: null, windMul: 1, radio: "", plane: null, world: null, sortie: LP.DATA.sorties[0], traffic: null, paused: false, phase: "takeoff",
    fuelLoad: 0.8, extraSack: false, discipline: 1, _featsBefore: new Set(),
  };
  // effective stats for a plane (default: fitted) with the fitted refits —
  // garage preview passes its index so the bars show the real fitted result
  S.stats = (planeIdx) => {
    const e = LP.DATA.refits[S.equipped.Engine], w = LP.DATA.refits[S.equipped.Wing], f = LP.DATA.refits[S.equipped.Frame];
    const pl = LP.DATA.planes[planeIdx === undefined ? S.planeId : planeIdx];
    return { power: e.power * pl.power, burn: e.burn * pl.burn, lift: w.lift * pl.lift,
      armour: (w.armour || 0) + (f.armour || 0) + pl.armour, tank: (f.tank || 100) + pl.tank,
      rollRate: (w.name.includes("Clipped") ? 1.25 : 1.0) * pl.roll };
  };
  // v36 load planning (adapted systems pattern, own numbers): cargo kg from
  // the two mail jobs (+ optional extra sack), fuel slider fraction of tank,
  // crew 80 kg, plane empty/MTOW. Weight factor feeds takeoff accel, stall
  // speed and burn in update() — planning is a real decision, not a label.
  S.loadPlan = (sortieIdx) => {
    const s = LP.DATA.sorties[sortieIdx === undefined ? S.selectedSortie : sortieIdx];
    const pl = LP.DATA.planes[S.planeId], st = S.stats();
    const cargoKg = s.mail.reduce((a, m) => a + m.kg, 0) + (S.extraSack ? 45 : 0);
    const fuelUnits = Math.round(st.tank * S.fuelLoad);
    const fuelKg = Math.round(fuelUnits * 0.72), crewKg = 80;
    const towKg = pl.emptyKg + crewKg + cargoKg + fuelKg;
    const marginKg = pl.mtowKg - towKg, wf = towKg / pl.mtowKg;
    const burnPerMin = st.burn * (0.8 + 0.25 * wf) * 39;
    return { cargoKg, fuelUnits, fuelKg, crewKg, emptyKg: pl.emptyKg, towKg,
      mtowKg: pl.mtowKg, marginKg, wf, overweight: marginKg < 0,
      burnPerMin, enduranceSec: burnPerMin > 0 ? fuelUnits / burnPerMin * 60 : 0,
      stallKt: Math.round(44 / st.lift * Math.sqrt(wf / 0.9) * 1.55) };
  };
  S.disciplineRung = () => S.discipline >= 2.8 ? "POSTMASTER" : S.discipline >= 2.2 ? "SHARP"
    : S.discipline >= 1.5 ? "CLEAN" : "STEADY";
  // v36 damage consequences: worst surface + what it does to the flying;
  // update() applies exactly these effects.
  S.consequence = () => {
    if (!S.plane) return null;
    const p = S.plane.parts;
    const rows = [["engine", p.engine, `power -${Math.round(p.engine * 0.35)}%`],
      ["left wing", p.wingL, "rolls right"],
      ["right wing", p.wingR, "rolls left"],
      ["tail", p.tail, "pitch answers slowly"],
      ["gear", p.gear, "land slower"],
      ["fuselage", p.fuselage, "drag cut"]];
    rows.sort((a, b) => b[1] - a[1]);
    return rows[0][1] >= 12 ? { part: rows[0][0], dmg: Math.round(rows[0][1]), effect: rows[0][2] } : null;
  };
  // garage v27 luxury showcase: FRONT-QUARTER camera ~48deg off the nose
  // (front 54 / side 60), elevation ~12deg. v27a at 33deg was too
  // frontal: fuselage foreshortened, tail hidden behind the wing. v26 sat almost on the wing
  // axis (side 72 / front 48) so the near wing slab hid fuselage+canopy
  // and the shape did not read. Negative camDist = ahead of the nose.
  function enterGarage() {
    if (!S.plane || !S.world) startSortie(S.selectedSortie, false);
    S.garageSel = S.planeId; S.garageMsg = "";
    S.camMode = "chase"; S.paused = false;
    Object.assign(S.plane, { x: 0, y: LP.World.groundH(0, -360) + 8, z: -360,
      heading: 0, pitch: 0, roll: 0, speed: 0, vy: 0, throttle: 0, flaps: false });
    S.camDist = -62; S.camSide = 68; S.camUp = 19;
    S.camLook = 0; S.camLookSide = 0; S.camLookY = 1.2; S.camYawOff = 0;
    S._camPos = null; S._camTgt = null; S._cock = null;
    S.screen = "garage";
  }
  function headline(main, sub, secs) { S.headline = main; S.headlineSub = sub || ""; S.headlineUntil = S.t + (secs || 2.4); }
  S.headlineFn = headline;

  function startSortie(i, useCarry) {
    S.selectedSortie = i; S.sortie = LP.DATA.sorties[i];
    S.world = LP.World.build(S.sortie);
    S.world.mailTargets.forEach(m => { m.done = false; m.attempted = false; });
    const st = S.stats();
    S.phase = "takeoff";
    S.plane = { x: 0, y: 8, z: -360, heading: 0, pitch: 0, roll: 0, speed: 0, vy: 0,
      throttle: 0, fuel: st.tank * (useCarry ? S.carryFuel : S.fuelLoad), tank: st.tank,
      damage: useCarry ? S.carryDamage : 0, flaps: false, trim: 0,
      parts: { engine: 0, wingL: 0, wingR: 0, tail: 0, fuselage: 0, gear: 0 } };
    if (useCarry && S.carryDamage > 0) for (const k in S.plane.parts) S.plane.parts[k] = S.carryDamage * 0.7;
    S.gatesPassed = new Set(); S.nextGate = 0; S.pouches = [];
    // v63 missions: fire sorties start with an EMPTY bucket — scoop
    // the river low to fill it, drop on the fire, scoop again.
    // Passenger sorties carry a passenger (comfort 100, no drops).
    S.pouchesLeft = S.sortie.mission === "passenger" || S.sortie.mission === "fire" ? 0 : 2;
    S.passengerComfort = 100;
    S.mailDelivered = 0; S.score = 0; S.combo = 0; S.landed = false; S.paused = false;
    S.timeLeft = S.sortie.timeLimit + (useCarry ? S.timeBonus : 0); S.timeBonus = 0;
    S.decision = null; S.windMul = 1; S.radio = LP.DATA.keepers[S.sortie.wind].line;
    S.recorder = []; S._recT = 0; S._finishT = 0; S._engineOut = false;
    S.discipline = 1; S._featsBefore = new Set(S.feats); S._fuelStart = S.plane.fuel;
    S.camSide = 48; S.camYawOff = 0; S.camPitchOff = 0; S.camDist = 80; S._camRoll = 0;
    S._bankIn = 0; S._pitchIn = 0.02; S._gust = 0; S._camPos = null; S._camTgt = null; S._cock = null;
    S.camUp = 22; S.camLook = 195; S.camLookSide = 48; S.camLookY = -8; S._finished = false; S._bounceT = 0;
    S.screen = "fly";
    headline("TAKE OFF!", S.sortie.mission === "fire"
      ? `Fire Watch — scoop the river low, SPACE drops water on 2 village fires → land at ${S.sortie.to}`
      : S.sortie.mission === "passenger"
        ? `Passenger Hop — fly ${S.sortie.passenger} gently, comfort counts → land at ${S.sortie.to}`
        : `W throttle · mouse up rotate · climb/dive rings → land at ${S.sortie.to}`, 4);
  }

  function chooseDecision(kind) {
    if (!S.decision || S.decision.state !== "pending") return;
    S.decision.state = kind;
    if (kind === "push") { S.windMul = 1.65; S.score += 800; S.feats.add(4);
      S.radio = "Pushing through! Hold the ribbons — gusts will shove you sideways.";
      headline("PUSHING THROUGH!", "+800 · rough air to the strip", 2.6); }
    else { S.windMul = 0.55; S.timeLeft += 20; S.score += 300; S.feats.add(5);
      S.radio = "Diverting wide. Lanterns stay lit twenty seconds longer for you.";
      headline("DIVERTING WIDE", "+20s lantern light · calm air · +300", 2.6); }
    LP.Audio.chime(true);
  }
  function damage(amount, part) {
    const p = S.plane, cut = Math.max(0.35, 1 - S.stats().armour * 0.14);
    const d = amount * cut;
    p.damage = clamp(p.damage + d, 0, 100);
    if (part && p.parts[part] !== undefined) p.parts[part] = clamp(p.parts[part] + d * 1.7, 0, 100);
    LP.Audio.thud();
  }

  function dropMail() {
    if (S.screen !== "fly" || S.paused || S.phase !== "airborne" || S.pouchesLeft <= 0) return;
    const p = S.plane;
    S.pouchesLeft--;
    S.pouches.push({ x: p.x, y: p.y - 6, z: p.z, vx: Math.sin(p.heading) * p.speed * 0.82,
      vy: p.vy - 4, vz: Math.cos(p.heading) * p.speed * 0.82, landed: false });
    LP.Audio.drop();
    if (S.sortie.mission === "fire") headline("WATER AWAY!", "watch the bucket fall on the flames", 1.6);
    else headline("MAIL AWAY!", "watch the pouch fall into the gold ring", 1.6);
  }

  function gradeAndFinish(kind) {
    if (S._finished) return; S._finished = true;
    const p = S.plane;
    const gatePts = S.gatesPassed.size / 6;
    const mailPts = S.sortie.mission === "passenger"
      ? clamp(S.passengerComfort, 0, 100) / 100 : S.mailDelivered / 2;
    let frac = gatePts * 0.45 + mailPts * 0.3 + (S.landed ? 0.15 : 0)
      + clamp(S.timeLeft / S.sortie.timeLimit, 0, 1) * 0.05 + clamp(1 - p.damage / 100, 0, 1) * 0.05;
    if (kind === "crash") frac *= 0.55;
    if (kind === "timeout") frac *= 0.8;
    const grade = frac >= 0.92 ? "S" : frac >= 0.8 ? "A" : frac >= 0.64 ? "B" : frac >= 0.45 ? "C" : frac >= 0.25 ? "D" : "F";
    // v36 pay ledger: every stamp priced - delivery, gates, landing,
    // discipline bonus, extra sack, minus fuel burned and repairs.
    const pay = { gates: S.gatesPassed.size * 4,
      mail: S.sortie.mission === "passenger" ? Math.round(S.passengerComfort / 5) : S.mailDelivered * 10,
      landing: S.landed ? 12 : 0, discipline: Math.round((S.discipline - 1) * 10),
      sack: S.extraSack && S.landed ? 8 : 0,
      fuelCost: Math.round(Math.max(0, (S._fuelStart || p.tank) - p.fuel) * 0.12),
      repairs: Math.round(p.damage * 0.3) };
    pay.net = Math.max(0, pay.gates + pay.mail + pay.landing + pay.discipline + pay.sack
      - pay.fuelCost - pay.repairs);
    const stampsEarned = pay.net;
    S.stamps += stampsEarned;
    S.score += Math.round(frac * 2000);
    const prev = S.completed.get(S.sortie.id);
    const order = "SABCDF";
    if (!prev || order.indexOf(grade) < order.indexOf(prev)) S.completed.set(S.sortie.id, grade);
    if (!S.bestGrade || order.indexOf(grade) < order.indexOf(S.bestGrade)) S.bestGrade = grade;
    const newBest = S.score > S.scoreBySortie[S.sortie.id];
    S.scoreBySortie[S.sortie.id] = Math.max(S.scoreBySortie[S.sortie.id], S.score);
    S.carryFuel = clamp(p.fuel / p.tank, 0.25, 1); S.carryDamage = p.damage;
    S.result = { grade, score: S.score, stampsEarned, newBest, pay,
      newFeats: [...S.feats].filter(i => !S._featsBefore.has(i)),
      discipline: S.discipline,
      headline: kind === "crash" ? "DOWN IN THE PADDIES" : kind === "timeout" ? "THE LANTERNS WENT OUT"
        : S.sortie.mission === "fire" && S.mailDelivered >= 2 ? "FIRES OUT — VILLAGES SAFE"
        : S.sortie.mission === "passenger" ? `${S.sortie.passenger.split(",")[0].toUpperCase()} DELIVERED`
        : S.mailDelivered >= 2 ? "ALL MAIL HOME" : "EVERY LANTERN LIT",
      sub: kind === "crash" ? "the crew will fish her out by lantern light"
        : S.sortie.mission === "passenger"
          ? `${S.gatesPassed.size}/6 gates · comfort ${Math.round(S.passengerComfort)}% · airframe ${Math.round(100 - p.damage)}%`
          : `${S.gatesPassed.size}/6 gates · ${S.mailDelivered}/2 ${S.sortie.mission === "fire" ? "fires out" : "mail"} · airframe ${Math.round(100 - p.damage)}%`,
      touchdown: S.landed ? `${Math.round(p.speed * 1.55)} kt, gentle` : "—",
      timeUsed: S.sortie.timeLimit - Math.max(0, S.timeLeft) };
    if (kind === "landed" || kind === "complete") { makeTurnaround(); S.screen = "turnaround"; }
    else S.screen = "recorder";
  }

  function makeTurnaround() {
    const unowned = LP.DATA.refits.findIndex((r, i) => !S.ownedRefits.has(i) && r.cost <= 60);
    S.turnaroundOptions = [
      { icon: "🏮", title: "LANTERN OIL\n& FUEL", tag: "+25s next run",
        lines: ["Tanks filled to the brim,", "fresh oil in every lantern.", "", `Fuel now ${Math.round(S.plane.fuel)} → full`,
          "Next clock runs longer."] , apply() { S.carryFuel = 1; S.timeBonus = 25; } },
      { icon: "🪡", title: "CANVAS &\nSPAR REPAIR", tag: "repair 65%",
        lines: ["Village crew patches wings,", "straightens the tail spar.", "",
          `Airframe ${Math.round(100 - S.plane.damage)}% → ${Math.round(100 - S.plane.damage * 0.35)}%`,
          "Damage carried drops."],
        apply() { S.carryDamage *= 0.35; S.plane.damage *= 0.35;
          for (const k in S.plane.parts) S.plane.parts[k] *= 0.35; } },
      { icon: "🎟", title: "POSTMASTER\nREFIT", tag: unowned >= 0 ? "free refit" : "+30 stamps",
        lines: unowned >= 0 ? ["The postmaster fits one", "refit on the house:", "", LP.DATA.refits[unowned].name,
            LP.DATA.refits[unowned].note]
          : ["Bonus stamps for a", "clean mail run.", "", "+30 stamps", "spend them on refits"],
        apply() { if (unowned >= 0) { S.ownedRefits.add(unowned); S.equipped[LP.DATA.refits[unowned].group] = unowned; }
          else S.stamps += 30; } },
    ];
  }

  function update(dt) {
    // traffic mail plane circles the final strip
    const ta = S.t * 0.16;
    S.traffic = S.trafficOverride || { x: 300 + Math.cos(ta) * 210, y: 235 + Math.sin(S.t * 0.5) * 14, z: 4620 + Math.sin(ta) * 210,
      heading: Math.atan2(-Math.sin(ta), Math.cos(ta)) + Math.PI, pitch: 0, roll: 0.42, throttle: 0.6 };
    if (S.screen !== "fly" || S.paused || S.frozen) return;
    const p = S.plane, st = S.stats(), front = LP.DATA.windFronts[S.sortie.wind];
    const K = LP.Input.keys, M = LP.Input.mouse;
    // throttle
    if (K.KeyW || K.ShiftLeft) p.throttle = clamp(p.throttle + dt * 0.55, 0, 1);
    if (K.KeyS || K.ControlLeft) p.throttle = clamp(p.throttle - dt * 0.55, 0, 1);
    // steering: keys win, else mouse position
    // v56: deadzone with a soft centre curve (fine control near middle,
    // full authority at the edge), then the TARGET itself is ramped.
    // Before, a key tap / mouse flick stepped bankT 0 -> 0.78 in one
    // physics tick and the roll damper chased a square wave.
    const dz = v => { const a = Math.abs(v);
      return a < 0.09 ? 0 : Math.sign(v) * Math.pow((a - 0.09) / 0.91, 1.35); };
    let bankRaw = M.seen ? dz(clamp((M.x - 640) / 470, -1, 1)) * 0.78 : 0;
    let pitchRaw = M.seen ? dz(clamp((360 - M.y) / 430, -1, 1)) * 0.32 : 0.02;
    if (K.ArrowLeft || K.KeyA) bankRaw = -0.78;
    if (K.ArrowRight || K.KeyD) bankRaw = 0.78;
    if (K.ArrowUp) pitchRaw = 0.30;
    if (K.ArrowDown) pitchRaw = -0.28;
    pitchRaw += p.trim;
    S._bankIn = damp(S._bankIn || 0, bankRaw, 7, dt);
    S._pitchIn = damp(S._pitchIn === undefined ? 0.02 : S._pitchIn, pitchRaw, 6, dt);
    const bankT = S._bankIn, pitchT = S._pitchIn;
    if (S.phase === "takeoff") {
      const wf = S.loadPlan(S.sortie.id).wf;
      const accel = p.throttle * 34 * st.power * (1 - p.parts.engine * 0.0035)
        / (0.72 + 0.42 * wf) - p.speed * 0.16 - 2;
      p.speed = clamp(p.speed + accel * dt, 0, 92);
      p.heading = clamp(p.heading + bankT * 0.10 * dt * clamp(p.speed / 50, 0, 1), -0.16, 0.16);
      p.roll = damp(p.roll, bankT * 0.08, 3, dt);
      p.x += Math.sin(p.heading) * p.speed * dt;
      p.z += Math.cos(p.heading) * p.speed * dt;
      p.y = LP.World.groundH(p.x, p.z) + 8; p.vy = 0;
      p.pitch = damp(p.pitch, p.speed > 52 ? clamp(pitchT, 0, 0.24) : 0, 2.4, dt);
      p.fuel = Math.max(0, p.fuel - p.throttle * st.burn * 0.7 * dt);
      S.timeLeft -= dt; S.windNow = 0;
      if (S.timeLeft <= 0) { S.timeLeft = 0; gradeAndFinish("timeout"); return; }
      if (p.speed > 58 && (pitchT > 0.07 || p.speed > 74)) {
        S.phase = "airborne"; p.pitch = Math.max(p.pitch, 0.14); p.vy = 12;
        headline("AIRBORNE!", "follow the winding lantern rings · land at " + S.sortie.to, 3);
        LP.Audio.chime(true);
      } else if (p.z > 150) {
        damage(18, "gear"); headline("RAN OUT OF STRIP!", "full throttle earlier — R to retry", 3);
        gradeAndFinish("crash"); return;
      }
      return; // audio params are pushed once per rendered frame (main.js)
    }
    // gust low-passed: raw sine shoved the roll target every tick
    S._gust = damp(S._gust || 0,
      Math.sin(S.t * 1.7 + p.z * 0.004) * front.gust * 0.032, 2.5, dt);
    const rollBias = (p.parts.wingR - p.parts.wingL) * 0.0016;
    p.roll = damp(p.roll, bankT + S._gust + rollBias, 3.0 * st.rollRate, dt);
    p.pitch = damp(p.pitch, pitchT, 2.2 * (1 - p.parts.tail * 0.004), dt);
    const wf2 = S.loadPlan(S.sortie.id).wf;
    const stallSpeed = 44 / st.lift * Math.sqrt(wf2 / 0.9) * (p.flaps ? 0.82 : 1);
    const engine = p.fuel > 0 ? p.throttle : 0;
    if (p.fuel <= 0 && !S._engineOut) { S._engineOut = true; headline("ENGINE OUT — GLIDE!", "nose down, find the strip", 3); }
    const targetSpeed = engine * 116 * st.power * (1 - p.parts.engine * 0.0035)
      - p.parts.fuselage * 0.12 - (p.flaps ? 13 : 0) + 18;
    p.speed = damp(p.speed, targetSpeed, 0.32, dt) - Math.sin(p.pitch) * 26 * dt;
    p.speed = clamp(p.speed, 16, 148);
    if (p.speed < stallSpeed) p.pitch = clamp(p.pitch - dt * 0.55, -0.5, 0.45); // stall drop
    // v60 gameplay: turn authority raised (0.76 -> 1.18, speed factor
    // floor 0.55 -> 0.7). Gate 1 -> 2 alone demands a heading swing of
    // ~0.9 rad while climbing 170 in 575 of z; at the old rate the plane
    // physically could not come around in time at cruise speed, so a
    // clean run was near-impossible even steering perfectly.
    p.heading += Math.sin(p.roll) * 1.18 * dt * clamp(84 / Math.max(40, p.speed), 0.7, 1.4);
    const sink = p.speed < stallSpeed ? (stallSpeed - p.speed) * 0.55 : 0;
    // vy has inertia now: assigning it directly made climb/dive (and the
    // camera riding it) kink whenever pitch or flaps changed.
    p.vy = damp(p.vy, Math.sin(p.pitch) * p.speed * 0.74 - sink + (p.flaps ? 2.2 : 0), 3.5, dt);
    const prevZ = p.z, prevX = p.x;
    S.windNow = damp(S.windNow,
      Math.max(0, S.windMul * front.strength * (0.72 + 0.45 * Math.sin(S.t * 0.6 + p.z * 0.002))), 1.8, dt);
    p.x += (Math.sin(p.heading) * p.speed + front.dir * S.windNow * 0.5) * dt;
    p.z += Math.cos(p.heading) * p.speed * dt;
    p.y += p.vy * dt;
    p.y = Math.min(p.y, 460);
    p.fuel = Math.max(0, p.fuel - engine * st.burn * (0.8 + 0.25 * wf2) * 1.05 * dt);
    S.timeLeft -= dt;
    if (!S.decision && S.gatesPassed.size >= 3 && S.nextGate < 6) {
      S.decision = { state: "pending", until: S.t + 14 };
      S.radio = "Front is closing the valley. Divert wide or push through — your call, pilot.";
      headline("FRONT CLOSING!", "1 DIVERT wide (+20s, calm air) · 2 PUSH (+800, rough air)", 4);
    }
    if (S.decision && S.decision.state === "pending" && S.t > S.decision.until) chooseDecision("divert");
    if (S.timeLeft <= 0 && !S.landed) { S.timeLeft = 0; gradeAndFinish("timeout"); return; }
    // recorder trace
    S._recT += dt;
    if (S._recT > 0.5) { S._recT = 0; S.recorder.push({ alt: p.y, spd: p.speed, fuel: p.fuel }); }
    // gates
    if (S.nextGate < 6) {
      const g = S.world.gates[S.nextGate];
      // v60: threading is a sphere, not just the z-plane. The winding
      // course crosses rings diagonally; judging only the instant z
      // crosses the ring plane marked honest diagonal threads as misses.
      // Flying through the ring volume (3D dist < r-6) counts; the
      // z-plane crossing still judges clips and misses.
      const dist3 = Math.hypot(p.x - g.x, p.y - g.y, p.z - g.z);
      if (dist3 < g.r - 6) {
        S.gatesPassed.add(S.nextGate); S.combo++;
        const pts = Math.round((1200 + Math.round((1 - dist3 / g.r) * 800)
          + (S.combo - 1) * 150) * S.discipline);
        S.discipline = clamp(S.discipline + (dist3 < g.r * 0.38 ? 0.6 : 0.4), 1, 3);
        S.score += pts;
        if (dist3 < g.r * 0.38) S.feats.add(0); if (S.combo >= 3) S.feats.add(1); if (S.gatesPassed.size >= 6) S.feats.add(8);
        headline(dist3 < g.r * 0.38 ? "DEAD CENTRE!" : "GATE THREADED", `+${pts} · lantern ${S.gatesPassed.size}/6 lit`, 2);
        LP.Audio.ring(dist3 < g.r * 0.38); S.nextGate++;
      } else if ((prevZ - g.z) * (p.z - g.z) <= 0 && Math.abs(p.z - prevZ) > 0.01 && Math.abs(prevZ - g.z) < 60) {
        const dist = Math.hypot(p.x - g.x, p.y - g.y);
        if (dist < g.r - 4) {
          S.gatesPassed.add(S.nextGate); S.combo++;
          const pts = Math.round((1200 + Math.round((1 - dist / g.r) * 800)
            + (S.combo - 1) * 150) * S.discipline);
          S.discipline = clamp(S.discipline + (dist < g.r * 0.38 ? 0.6 : 0.4), 1, 3);
          S.score += pts;
          if (dist < g.r * 0.38) S.feats.add(0); if (S.combo >= 3) S.feats.add(1); if (S.gatesPassed.size >= 6) S.feats.add(8);
          headline(dist < g.r * 0.38 ? "DEAD CENTRE!" : "GATE THREADED", `+${pts} · lantern ${S.gatesPassed.size}/6 lit`, 2);
          LP.Audio.ring(dist < g.r * 0.38); S.nextGate++;
        } else if (dist < g.r + 15) {
          S.gatesPassed.add(S.nextGate); S.combo = 0; S.score += 500;
          S.discipline = clamp(S.discipline - 0.7, 1, 3);
          damage(13, p.x < g.x ? "wingL" : "wingR");
          headline("CLIPPED THE LANTERN!", "wing hurt — checklist still counts it", 2.4);
          LP.Audio.chime(false); S.nextGate++;
        } else {
          S.discipline = clamp(S.discipline - 0.2, 1, 3);
          headline("MISSED THE LANTERN", "loop back — the gate stays lit for you", 2.4);
          LP.Audio.chime(false);
        }
      }
    }
    // v60: drop-window callout. Without a lead marker (removed from the
    // HUD on Akmal's order) the pouch ballistic was guesswork; the radio
    // now calls the window when a pouch released NOW would land in the
    // gold ring — same ballistic model as dropMail/pouch update below.
    if (S.pouchesLeft > 0 && S.t > (S._dropHintT || 0)) {
      const mt = S.world.mailTargets.find(m => !m.done && !m.attempted);
      if (mt) {
        const hgt = Math.max(0, p.y - 6 - LP.World.groundH(mt.x, mt.z) - 2);
        const vy0 = p.vy - 4;
        const tf = (vy0 + Math.sqrt(vy0 * vy0 + 104 * hgt)) / 52;
        const dragK = (1 - Math.exp(-0.25 * tf)) / 0.25;
        const lx = p.x + Math.sin(p.heading) * p.speed * 0.82 * dragK
          + front.dir * S.windNow * 0.35 * tf * tf * 0.5;
        const lz = p.z + Math.cos(p.heading) * p.speed * 0.82 * dragK;
        if (Math.hypot(lx - mt.x, lz - mt.z) < mt.r * 0.85) {
          headline("DROP WINDOW!", S.sortie.mission === "fire"
            ? `SPACE — water bucket lands on the ${mt.village} fire`
            : `SPACE — pouch for ${mt.village} lands in the ring`, 1.4);
          S._dropHintT = S.t + 3;
        }
      }
    }
    // v62 passenger comfort: hard bank / steep pitch / bounce shakes
    // the passenger; calm flight slowly settles them again.
    if (S.sortie.mission === "passenger" && S.phase === "airborne") {
      // v64 Lentera Penumpang: sprung cabin seats halve comfort loss
      const liner = LP.DATA.planes[S.planeId].shape === "airliner" ? 0.5 : 1;
      const rough = (Math.max(0, Math.abs(p.roll) - 0.42) * 26
        + Math.max(0, Math.abs(p.pitch) - 0.34) * 18) * liner;
      S.passengerComfort = clamp(S.passengerComfort
        + (rough > 0 ? -rough * dt : 1.6 * dt), 0, 100);
    }
    // v63 river scoop (Akmal: misi madamin ngambil air sungai): skim
    // the water low with an empty bucket and it fills. The Api
    // Lentera bomber's belly scoop bites higher and its drop spreads
    // wider (pouch landing check below).
    if (S.sortie.mission === "fire" && S.phase === "airborne" && S.pouchesLeft <= 0) {
      const rv = LP.World.riverAt(p.z);
      const bomber = LP.DATA.planes[S.planeId].shape === "bomber";
      if (Math.abs(p.x - rv.x) < rv.w + 16 && p.y < (bomber ? 64 : 46) && p.speed > 38) {
        S.pouchesLeft = 1;
        headline("BUCKET FULL!", "river water aboard — SPACE drops it on the fire", 2.2);
        LP.Audio.chime(true);
      }
    }
    // pouches
    for (const pouch of S.pouches) {
      if (pouch.landed) continue;
      pouch.vy -= 52 * dt; const drag = Math.exp(-0.25 * dt); pouch.vx *= drag; pouch.vz *= drag;
      pouch.vx += front.dir * S.windNow * 0.35 * dt;
      pouch.x += pouch.vx * dt; pouch.y += pouch.vy * dt; pouch.z += pouch.vz * dt;
      const gh = LP.World.groundH(pouch.x, pouch.z);
      if (pouch.y <= gh + 2) {
        pouch.landed = true; pouch.y = gh + 2;
        const spread = S.sortie.mission === "fire"
          && LP.DATA.planes[S.planeId].shape === "bomber" ? 20 : 0;
        const mt = S.world.mailTargets.find(m => !m.done && !m.attempted &&
          Math.hypot(pouch.x - m.x, pouch.z - m.z) < m.r + spread);
        const anyMt = S.world.mailTargets.find(m => !m.attempted);
        if (mt) {
          mt.done = true; mt.attempted = true; S.mailDelivered++; S.feats.add(2);
          S.discipline = clamp(S.discipline + 0.3, 1, 3); if (S.mailDelivered >= 2) S.feats.add(3); if (S.sortie.phase === "dusk") S.feats.add(11); S.score += 1500;
          if (S.sortie.mission === "fire") headline("FIRE OUT!", `${mt.village} flames doused · +1500`, 2.6);
          else headline("MAIL DELIVERED!", `${mt.kind} for ${mt.village} · +1500`, 2.6);
          LP.Audio.chime(true);
        } else if (anyMt) {
          // fire buckets: a miss only burns the bucket, fire stays lit
          // for the spare bucket; mail pouch miss marks the job attempted.
          if (S.sortie.mission !== "fire") anyMt.attempted = true;
          headline(S.sortie.mission === "fire" ? "WATER IN THE PADDIES" : "POUCH IN THE PADDIES",
            S.sortie.mission === "fire" ? "fire still burning — scoop the river again"
              : "the village kids will fish it out", 2.4); LP.Audio.chime(false);
        }
      }
    }
    // v66 (Akmal: komponen padat gabisa ditembus): houses, trees and
    // hangars are solid — push the plane out, hurt the wing, slow it.
    if (S.phase === "airborne" && S.world.obstacles) {
      for (const ob of S.world.obstacles) {
        if (Math.abs(ob.z - p.z) > ob.r + 14 || p.y >= ob.top) continue;
        const dx = p.x - ob.x, dz = p.z - ob.z, d = Math.hypot(dx, dz);
        if (d < ob.r + 6) {
          const push = (ob.r + 7) / Math.max(d, 0.01);
          p.x = ob.x + dx * push; p.z = ob.z + dz * push;
          if (S.t > (S._solidT || 0)) { S._solidT = S.t + 1.2;
            damage(14, dx < 0 ? "wingL" : "wingR"); p.speed *= 0.72;
            headline("SOLID " + ob.kind.toUpperCase() + "!", "that component does not move — climb over it", 2.2);
            LP.Audio.thud(); }
          break;
        }
      }
    }
    // ground contact
    const gh = LP.World.groundH(p.x, p.z);
    if (p.y < gh + 8 && !S.landed) {
      const st2 = S.world.strips[1];
      const onStrip = Math.abs(p.x - st2.x) < 58 && p.z > st2.z0 && p.z < st2.z1; // v60 wider judged strip
      if (onStrip && p.speed < 88 - p.parts.gear * 0.25 && p.vy > -22 && Math.abs(p.roll) < 0.42 && Math.abs(Math.sin(p.heading)) < 0.45) {
        if (p.speed >= 66) damage(9, "gear"); // hard arrival, still landed
        S.landed = true; S.phase = "landed"; S.feats.add(6); if (p.fuel < 22) S.feats.add(7); if (S.timeLeft > 0) S.feats.add(9); if (p.damage < 5) S.feats.add(10); p.y = gh + 8; p.throttle = 0;
        headline("TOUCHDOWN!", S.gatesPassed.size >= 6 ? "every lantern lit — post delivered" : "down safe at " + S.sortie.to, 3);
        LP.Audio.chime(true); S._finishT = 1.6;
      } else if (p.speed > 90 || p.vy < -30 || Math.abs(p.roll) > 0.85) { // v60: was 78/-24/0.75 — a fast flat arrival on grass is a bounce, not a write-off
        damage(55, "fuselage"); damage(30, "gear"); p.y = gh + 8;
        gradeAndFinish("crash"); return;
      } else {
        if (S.t > (S._bounceT || 0)) { damage(11, "gear"); S._bounceT = S.t + 1.2;
          S.discipline = clamp(S.discipline - 0.5, 1, 3); } p.y = gh + 16; p.vy = Math.max(6, Math.abs(p.vy) * 0.4); p.speed *= 0.82;
        headline("BOUNCED OFF THE TERRACE!", "gear hurt — climb away or land slow", 2.2);
      }
    }
    if (S.landed) {
      p.speed = Math.max(0, p.speed - 26 * dt); p.y = LP.World.groundH(p.x, p.z) + 8;
      S._finishT -= dt;
      if (S._finishT <= 0) { gradeAndFinish("landed"); return; }
    }
    if (p.damage >= 100) { gradeAndFinish("crash"); return; }
  }

  function handleButton(id) {
    LP.Audio.ensure();
    if (id === "fly") startSortie(S.selectedSortie, false);
    else if (id === "board" || id === "board2" || id === "quit-board") { S.screen = "board"; S.paused = false; }
    else if (id === "refits") S.screen = "refits";
    else if (id === "logbook") S.screen = "logbook";
    else if (id === "fuel-down") { S.fuelLoad = clamp(Math.round((S.fuelLoad - 0.1) * 10) / 10, 0.3, 1); LP.Audio.chime(true); }
    else if (id === "fuel-up") { S.fuelLoad = clamp(Math.round((S.fuelLoad + 0.1) * 10) / 10, 0.3, 1); LP.Audio.chime(true); }
    else if (id === "sack") { S.extraSack = !S.extraSack; LP.Audio.chime(true); }
    else if (id === "garage") enterGarage();
    else if (id.startsWith("plane-")) { S.garageSel = +id.slice(6); S.garageMsg = ""; LP.Audio.chime(true); }
    else if (id === "garage-fit") {
      const pl = LP.DATA.planes[S.garageSel];
      if (!S.ownedPlanes.has(S.garageSel)) {
        if (S.stamps < pl.cost) { S.garageMsg = `Need ${pl.cost - S.stamps} more stamps for the ${pl.name}.`; return; }
        S.stamps -= pl.cost; S.ownedPlanes.add(S.garageSel);
        S.garageMsg = `${pl.name} bought for ${pl.cost} stamps — fitted for the next sortie.`;
      } else S.garageMsg = `${pl.name} fitted for the next sortie.`;
      S.planeId = S.garageSel; LP.Audio.chime(true);
    }
    else if (id === "garage-title") S.screen = "title";
    else if (id === "garage-board") S.screen = "board";
    else if (id === "help") S.screen = "help";
    else if (id === "back") S.screen = "title";
    else if (id === "back-board") S.screen = "board";
    else if (id === "decide-divert") chooseDecision("divert");
    else if (id === "decide-push") chooseDecision("push");
    else if (id === "pause") { if (S.screen === "fly") S.paused = true; }
    else if (id === "resume") S.paused = false;
    else if (id === "mute") LP.Audio.setMuted(!LP.Audio.muted);
    else if (id.startsWith("sortie-")) { S.selectedSortie = +id.slice(7); S.sortie = LP.DATA.sorties[S.selectedSortie];
      S.world = LP.World.build(S.sortie); LP.Audio.chime(true); }
    else if (id.startsWith("refit-")) {
      const i = +id.slice(6), r = LP.DATA.refits[i];
      if (!S.ownedRefits.has(i)) {
        if (S.stamps < r.cost) { headline("NOT ENOUGH STAMPS", "", 1.5); return; }
        S.stamps -= r.cost; S.ownedRefits.add(i);
      }
      S.equipped[r.group] = i; LP.Audio.chime(true);
    }
    else if (id.startsWith("turn-")) { S.turnaroundOptions[+id.slice(5)].apply(); S.screen = "recorder"; LP.Audio.chime(true); }
    else if (id === "skip-turn") S.screen = "recorder";
    else if (id === "next") startSortie((S.sortie.id + 1) % 12, true);
    else if (id === "retry") startSortie(S.sortie.id, false);
  }

  function handleKey(code) {
    LP.Audio.ensure();
    if (code === "wheelup") { if (S.plane) S.plane.throttle = clamp(S.plane.throttle + 0.07, 0, 1); return; }
    if (code === "wheeldown") { if (S.plane) S.plane.throttle = clamp(S.plane.throttle - 0.07, 0, 1); return; }
    if (code === "KeyM") LP.Audio.setMuted(!LP.Audio.muted);
    else if (code === "KeyC" && S.screen === "fly" && !S.paused) S.camMode = S.camMode === "chase" ? "cockpit" : "chase";
    else if (code === "Space") dropMail();
    else if (code === "KeyF" && S.plane && S.screen === "fly" && !S.paused) { S.plane.flaps = !S.plane.flaps; headline(S.plane.flaps ? "FLAPS DOWN" : "FLAPS UP", "", 1.1); }
    else if (code === "KeyT" && S.plane && S.screen === "fly" && !S.paused) { S.plane.trim = S.plane.trim >= 0.12 ? -0.12 : S.plane.trim + 0.06; }
    else if (code === "KeyP" || code === "Escape") {
      if (S.screen === "fly") S.paused = !S.paused;
      else if (S.screen !== "title") S.screen = "title";
    }
    else if (code === "KeyR" && S.screen === "fly" && !S.paused) startSortie(S.sortie.id, false);
    else if (code === "Enter") {
      if (S.screen === "title" || S.screen === "board") startSortie(S.selectedSortie, false);
      else if (S.screen === "recorder") startSortie((S.sortie.id + 1) % 12, true);
      else if (S.screen === "turnaround") handleButton("turn-0");
    }
    else if (code === "Digit1" && S.screen === "fly" && !S.paused) chooseDecision("divert");
    else if (code === "Digit2" && S.screen === "fly" && !S.paused) chooseDecision("push");
    else if (["Digit1", "Digit2", "Digit3"].includes(code) && S.screen === "turnaround")
      handleButton("turn-" + (code.slice(-1) - 1));
  }

  // ---- deterministic review-frame presets (?shot=cover|cockpit|bank|dusk|title|board|turnaround|recorder|refits) ----
  function applyShot(name) {
    S.frozen = true; S.t = 2.35;
    if (name === "cover" || name === "title" || name === "delta" || name === "canyon") {
      // v60: delta/canyon review presets — same cover framing on map 2
      // (sortie 5, Delta Sungai) and map 3 (sortie 9, Ngarai Lentera)
      startSortie(name === "delta" ? 4 : name === "canyon" ? 8 : 0, false);
      // v8 cover: airborne hero over valley/river/hills toward gate 1 (winner class), not runway edge
      // v49 (Akmal: posisi pesawat kurang bawah, kamera v46 tetap):
      // plane flies lower (y128->94) so it sits lower in frame and the
      // front ring reads fuller above it; camera preset below unchanged.
      Object.assign(S.plane, { x: -185, y: 94, z: 560, heading: -0.10, pitch: 0.06, roll: -0.14, speed: 92, throttle: 0.92, fuel: 94 });
      S.phase = "airborne";
      // v48 (Akmal: posisi kamera kaya cover v46 bukan v47): cover
      // camera restored exactly to the v46 preset — the v47 lower/further
      // framing (camDist130 camUp-2 camLookY12) is reverted.
      S.camSide = 30; S.camYawOff = 0; S.camDist = 124; S.camUp = 16;
      S.camLook = 340; S.camLookSide = 55; S.camLookY = 22;
      // v58 polish: windNow 0 contradicted the Dawn Katabatic front (7 kt)
      // + radio line; preset now reads the front's real strength.
      S.timeLeft = 138; S.score = 850; S.windNow = 7; S.discipline = 1.8; // takeoff done + clean climb banked
      headline(name === "delta" ? "DELTA SUNGAI" : name === "canyon" ? "NGARAI LENTERA" : "WINDING MAIL RUN", "climb/dive lantern rings → land at " + S.sortie.to, 99);
      if (name === "title") { S.screen = "title";
        S.camDist = 84; S.camSide = 58; S.camUp = 2; S.camLook = 130; S.camLookSide = 20; S.camLookY = 60; }
    } else if (name === "cockpit") {
      startSortie(0, false);
      // v51 (weakest exact-4 = cockpit: panel strong but the world centre
      // was empty sky/green with the strip tiny at 420 m): true short
      // final — strip 240 m, on glide (ideal y 73, dev +21 ft), flaps
      // down at 90 kt, so runway + approach lantern rows + PAPI + village
      // fill the windshield centre. Panel/HUD untouched. All 6 gates
      // passed: the plane is past gate 6 (z3855), so 5/6 was inconsistent.
      Object.assign(S.plane, { x: 4, y: 80, z: 4140, heading: 0.01, pitch: -0.055, roll: 0.05, speed: 58, throttle: 0.36, fuel: 58, flaps: true });
      S.phase = "airborne"; S.camMode = "cockpit"; [0,1,2,3,4,5].forEach(i => S.gatesPassed.add(i)); S.nextGate = 6;
      S.world.mailTargets[0].done = true; S.world.mailTargets[0].attempted = true; S.mailDelivered = 1;
      S.pouchesLeft = 1; // v22: consistent with delivered 1 (airframe POUCHES row)
      S.timeLeft = 48; S.score = 18900; S.windNow = 6; S.discipline = 2.6;
      S.plane.parts.wingL = 34; S.plane.damage = 14;
      headline("FINAL APPROACH", "flaps down · lanterns line the strip · land slow", 99);
    } else if (name === "fire" || name === "passenger") {
      // v62 mission presets: fire = sortie 2 (Fire Watch) approaching
      // the first burning village; passenger = sortie 3 gentle cruise.
      startSortie(name === "fire" ? 1 : 2, false);
      const mt = S.world.mailTargets[0];
      if (name === "fire") { S.planeId = 4; S.pouchesLeft = 1; } // Api Lentera, bucket scooped full
      if (name === "passenger") S.planeId = 5; // v64 Lentera Penumpang liner
      Object.assign(S.plane, { x: mt.x - (name === "fire" ? 95 : 30), y: name === "fire" ? 175 : 150, z: mt.z - (name === "fire" ? 380 : 520), heading: name === "fire" ? 0.24 : 0.05,
        pitch: 0.02, roll: name === "fire" ? -0.18 : -0.06, speed: 86, throttle: 0.78, fuel: 82 });
      S.phase = "airborne"; [0, 1].forEach(i => S.gatesPassed.add(i)); S.nextGate = 2;
      S.camSide = 34; S.camDist = 118; S.camUp = 18; S.camLook = 360; S.camLookSide = 30;
      S.camLookY = name === "fire" ? -72 : -34;
      S.timeLeft = 104; S.score = 7400; S.windNow = 8; S.discipline = 2.2;
      if (name === "passenger") S.passengerComfort = 92;
      headline(name === "fire" ? "FIRE WATCH" : "PASSENGER HOP",
        name === "fire" ? `village fire ahead — SPACE drops the water bucket`
          : `${S.sortie.passenger} aboard — gentle bank keeps comfort high`, 99);
    } else if (name === "bank") {
      startSortie(2, false); // day, cliff rotor, waterfall west
      Object.assign(S.plane, { x: -235, y: 222, z: 1360, heading: 0.04, pitch: 0.02, roll: -0.26, speed: 104, throttle: 0.8, fuel: 74 });
      S.phase = "airborne"; [0,1].forEach(i => S.gatesPassed.add(i)); S.nextGate = 2;
      S.camSide = -62; S.camYawOff = 0; S.camDist = 108; S.camUp = 16; S.camLook = 280; S.camLookSide = 70; S.camLookY = -30; S.timeLeft = 92; S.score = 9800; S.windNow = 13;
      S.decision = { state: "pending", until: 999 }; S.radio = "Front is closing the valley. Divert wide or push through — your call, pilot.";
      headline("FRONT CLOSING!", "1 DIVERT wide (+20s, calm air) · 2 PUSH (+800, rough air)", 99);
    } else if (name === "dusk") {
      startSortie(11, false);
      Object.assign(S.plane, { x: 46, y: 132, z: 4200, heading: -0.06, pitch: -0.03, roll: -0.34, speed: 78, throttle: 0.58, fuel: 41 });
      [0,1,2,3,4,5].forEach(i => S.gatesPassed.add(i)); S.nextGate = 6;
      S.phase = "airborne"; S.world.mailTargets[0].done = true; S.world.mailTargets[0].attempted = true;
      S.mailDelivered = 1; S.pouchesLeft = 1;
      S.pouches = [{ x: -30, y: 108, z: 4300, vx: -6, vy: -18, vz: 40, landed: false }];
      S.trafficOverride = { x: -80, y: 258, z: 4700, heading: 2.3, pitch: 0, roll: 0.4, throttle: 0.6 };
      S.camSide = 36; S.camDist = 112; S.camUp = 20; S.camLook = 380; S.camLookSide = 6; S.camLookY = -46; S.timeLeft = 47; S.score = 26400; S.windNow = 4; S.discipline = 2.4;
      headline("MAIL AWAY!", "last pouch over Hanggar Senja · strip ahead", 99);
    } else if (name === "board" || name === "logbook") { startSortie(0, false);
      S.screen = name; S.selectedSortie = 2; S.fuelLoad = 0.8; S.extraSack = true;
      S.completed.set(0, "S"); S.completed.set(1, "A");
      [0, 2, 3, 6, 8].forEach(i => S.feats.add(i));
      S.ownedRefits.add(1); S.equipped.Engine = 1; }
    else if (name === "refits") { startSortie(0, false); S.screen = "refits"; S.stamps = 84; }
    else if (name === "garage") { startSortie(0, false); S.stamps = 96;
      S.ownedPlanes.add(1); S.planeId = 0; enterGarage(); S.garageSel = 0;
      S.garageMsg = "The red Kestrel Post, fitted and ready for the dawn mail."; }
    else if (name === "turnaround" || name === "recorder") {
      startSortie(0, false);
      [0,1,2,3,4,5].forEach(i => S.gatesPassed.add(i)); S.nextGate = 6;
      S.world.mailTargets.forEach(m => { m.done = true; m.attempted = true; });
      S.mailDelivered = 2; S.landed = true; S.score = 24800; S.timeLeft = 38;
      Object.assign(S.plane, { fuel: 46, damage: 18, speed: 52 });
      S.plane.parts.wingL = 26; S.plane.parts.gear = 18;
      S.recorder = Array.from({ length: 60 }, (_, i) => ({
        alt: 185 + Math.sin(i / 7) * 55 + i * 0.4, spd: 88 + Math.sin(i / 5) * 22, fuel: 96 - i * 0.85 }));
      S.completed.set(0, "S"); S.completed.set(1, "A"); S.completed.set(2, "B");
      S._featsBefore = new Set([0, 2, 3, 6]); [0,1,2,3,4,6,8,9].forEach(i => S.feats.add(i));
      S.discipline = 2.4; S._fuelStart = 100; S.extraSack = true;
      S.scoreBySortie = [24800, 19200, 15400, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      gradeAndFinish("landed");
      if (name === "recorder") S.screen = "recorder";
    }
    S.frozen = true;
  }
  return { S, startSortie, update, handleButton, handleKey, applyShot, dropMail, chooseDecision };
})();
