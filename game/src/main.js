// LANTERN POST — main.js : boot, fixed-step loop, draw dispatch, click routing
// v56 smooth gameplay: physics stays fixed 120 Hz, but the rendered frame
// interpolates between the previous and current physics states. Without
// this, any display that is not an exact multiple of 120 Hz (60 is fine,
// 75/90/144/165 are not) shows alternating 1-step/2-step motion = judder.
// Sim time advances only inside physics steps, so gust/traffic/headline
// clocks can never jump ahead of the plane after a lag spike.
(() => {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d"); // transparent: HUD layer over GL
  const glCanvas = document.getElementById("gl");
  const S = LP.Game.S;
  LP.Input.attach(canvas);
  LP.Game.startSortie(0, false);
  S.screen = "title";
  const shot = new URLSearchParams(location.search).get("shot");
  if (shot) LP.Game.applyShot(shot);
  LP.Input.onClick((x, y) => {
    LP.Audio.ensure();
    const b = [...S.buttons].reverse().find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (b) LP.Game.handleButton(b.id);
  });
  LP.Input.onKey(code => LP.Game.handleKey(code));

  const STEP = 1 / 120;
  const FIELDS = ["x", "y", "z", "heading", "pitch", "roll", "speed", "vy", "throttle", "fuel"];
  const snapPlane = () => {
    if (!S.plane) return null;
    const o = { ref: S.plane };
    for (const f of FIELDS) o[f] = S.plane[f];
    o.pouches = S.pouches.map(p => ({ x: p.x, y: p.y, z: p.z }));
    o.traffic = S.traffic ? { x: S.traffic.x, y: S.traffic.y, z: S.traffic.z,
      heading: S.traffic.heading, pitch: S.traffic.pitch, roll: S.traffic.roll } : null;
    o.t = S.t; o.screen = S.screen;
    return o;
  };
  let prev = snapPlane();
  const lerp = (a, b, k) => a + (b - a) * k;
  const lerpAngle = (a, b, k) => {
    let d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2;
    return a + d * k;
  };

  let last = performance.now(), acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = Math.min(0.10, Math.max(0, (now - last) / 1000)); last = now;
    S._frameDt = dt;
    const flying = S.screen === "fly" && !S.paused && !S.frozen;
    if (flying) {
      acc += dt;
      let n = 0;
      while (acc >= STEP && n < 12) {
        prev = snapPlane();
        S.t += STEP;
        LP.Game.update(STEP);
        acc -= STEP; n++;
        if (S.screen !== "fly") { acc = 0; break; }
      }
      if (acc >= STEP) acc = 0;
    } else {
      acc = 0;
      if (!S.frozen && S.screen !== "fly") S.t += dt;
      prev = snapPlane();
    }
    const alpha = flying ? Math.min(1, acc / STEP) : 1;
    S._alpha = alpha;

    const p = S.plane;
    let restore = null;
    const canInterp = flying && prev && p && prev.ref === p && alpha < 1 &&
      Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z) < 40;
    if (canInterp) {
      restore = { t: S.t, plane: {}, traffic: S.traffic,
        pouches: S.pouches.map(q => ({ x: q.x, y: q.y, z: q.z })) };
      for (const f of FIELDS) restore.plane[f] = p[f];
      for (const f of FIELDS)
        p[f] = f === "heading" ? lerpAngle(prev[f], p[f], alpha) : lerp(prev[f], p[f], alpha);
      if (prev.traffic && S.traffic) {
        S.traffic = { ...S.traffic,
          x: lerp(prev.traffic.x, S.traffic.x, alpha),
          y: lerp(prev.traffic.y, S.traffic.y, alpha),
          z: lerp(prev.traffic.z, S.traffic.z, alpha),
          heading: lerpAngle(prev.traffic.heading, S.traffic.heading, alpha),
          pitch: lerp(prev.traffic.pitch || 0, S.traffic.pitch || 0, alpha),
          roll: lerp(prev.traffic.roll || 0, S.traffic.roll || 0, alpha) };
      }
      if (prev.pouches.length === S.pouches.length)
        S.pouches.forEach((q, i) => { q.x = lerp(prev.pouches[i].x, q.x, alpha);
          q.y = lerp(prev.pouches[i].y, q.y, alpha); q.z = lerp(prev.pouches[i].z, q.z, alpha); });
      S.t = lerp(prev.t, S.t, alpha);
    }

    S.buttons = [];
    const glOk = LP.GL && LP.GL.drawScene(glCanvas, S);
    if (glOk) ctx.clearRect(0, 0, 1280, 720); else LP.Render.drawScene(ctx, S);
    if (S.screen === "fly" || S.paused) LP.HUD.drawHUD(ctx, S);
    if (S.screen === "title") LP.Screens.title(ctx, S);
    else if (S.screen === "board") LP.Screens.board(ctx, S);
    else if (S.screen === "refits") LP.Screens.refits(ctx, S);
    else if (S.screen === "garage") LP.Screens.garage(ctx, S);
    else if (S.screen === "logbook") LP.Screens.logbook(ctx, S);
    else if (S.screen === "turnaround") LP.Screens.turnaround(ctx, S);
    else if (S.screen === "recorder") LP.Screens.recorder(ctx, S);
    else if (S.screen === "help") LP.Screens.help(ctx, S);
    if (S.paused && S.screen === "fly") LP.Screens.pause(ctx, S);

    if (restore) {
      S.t = restore.t; S.traffic = restore.traffic;
      for (const f of FIELDS) p[f] = restore.plane[f];
      S.pouches.forEach((q, i) => { if (restore.pouches[i]) Object.assign(q, restore.pouches[i]); });
    }
    if (S.screen === "fly" && !S.paused && p)
      LP.Audio.update(S.phase === "takeoff" ? p.throttle : (p.fuel > 0 ? p.throttle : 0), p.speed, true);
    else if (S.screen !== "fly") LP.Audio.update(0.25, 30, false);
  }
  requestAnimationFrame(frame);
  window.__LP = { state: S, audio: LP.Audio, game: LP.Game, data: LP.DATA, world: LP.World };
})();
