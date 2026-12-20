// LANTERN POST — render.js : software 3D valley, lantern gates, mail plane, cockpit shell
// v11 PAINTER + PERFORMANCE PASS (concept/ring/gameplay unchanged):
//  - big polygons (runway shoulder/edge lines/apron, ridges, mist sheets) are
//    subdivided once into small pieces, so no single centroid decides a whole
//    500-unit strip: the strip can no longer draw through the plane/houses
//  - depth key = near/far-weighted vertex-depth range (ground decals key near,
//    base terrain keys far, solids mid) minus a SMALL layer offset (bias 31
//    -> ~2 units, was 31): layering survives, geometry wins again
//  - spatial grid + frustum pre-cull (cell, then piece) before any clipping,
//    pooled draw items + vertex arena, per-piece cached shade/fill styles:
//    far fewer JS allocations and canvas fills per frame
//  - lighting: warm sun key vs cool sky-ambient shadow side, contact AO at
//    wall/trunk bases, deeper aerial haze (no pale wash), additive lanterns
//  - plane shadow = real silhouette (wing/fuselage/tail) projected along the
//    sun ray onto the terrain heightfield, penumbra grows with altitude
// Gameplay/camera APIs preserved (drawScene, basis, PAL, sprite).
LP.Render = (() => {
  const W = 1280, H = 720, F = 690;
  const PAL = {
    dawn: { sky: ["#0e2c5c", "#2c5f9c", "#c9743f", "#ffa245"], fog: [86, 102, 124], tint: [1.09, 1.0, 0.90],
      sun: [852, 248], sunC: "#ffe3ae", sunDir: [0.78, 0.30, 0.20], key: 0.98,
      cloudTop: "255,216,172", cloudMid: "216,152,128", cloudShade: "54,70,112",
      ridges: ["rgba(40,74,100,0.90)", "rgba(31,66,80,0.94)", "rgba(23,58,64,0.97)", "rgba(17,48,52,0.99)", "rgba(12,38,42,1)"] },
    day:  { sky: ["#17579f", "#3d8ac4", "#8fc6de", "#dceccf"], fog: [116, 156, 174], tint: [1.03, 1.0, 0.96],
      sun: [318, 104], sunC: "#fff0c4", sunDir: [-0.34, 0.86, 0.28], key: 0.88,
      cloudTop: "255,252,244", cloudMid: "206,222,232", cloudShade: "96,128,160",
      ridges: ["rgba(52,96,122,0.90)", "rgba(40,84,104,0.94)", "rgba(30,72,86,0.97)", "rgba(23,62,70,0.99)", "rgba(17,52,58,1)"] },
    dusk: { sky: ["#0d1438", "#38265f", "#a84836", "#ff8a3a"], fog: [78, 76, 108], tint: [1.08, 0.96, 0.94],
      sun: [296, 352], sunC: "#ffc08a", sunDir: [-0.80, 0.20, 0.16], key: 0.94,
      cloudTop: "255,190,140", cloudMid: "196,116,112", cloudShade: "52,48,92",
      ridges: ["rgba(42,52,92,0.92)", "rgba(34,50,80,0.95)", "rgba(27,46,68,0.97)", "rgba(21,42,58,0.99)", "rgba(16,36,48,1)"] },
  };
  for (const k in PAL) { const d = PAL[k].sunDir, l = Math.hypot(d[0], d[1], d[2]);
    PAL[k].sunDir = [d[0] / l, d[1] / l, d[2] / l]; }
  const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const mul = (c, f) => [Math.min(255, c[0] * f), Math.min(255, c[1] * f), Math.min(255, c[2] * f)];
  const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  // ---- lantern sprite: paper body dominates, tight glow (not an icon dot) ----
  const sprite = document.createElement("canvas"); sprite.width = sprite.height = 160;
  (() => { const g = sprite.getContext("2d");
    const gr = g.createRadialGradient(80, 80, 4, 80, 80, 80);
    gr.addColorStop(0, "rgba(255,226,170,0.55)"); gr.addColorStop(0.34, "rgba(240,176,96,0.30)");
    gr.addColorStop(0.62, "rgba(206,124,64,0.10)"); gr.addColorStop(1, "rgba(200,110,60,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 160, 160);
    const body = g.createRadialGradient(70, 66, 4, 80, 80, 40);
    body.addColorStop(0, "#fff3d2"); body.addColorStop(0.45, "#f4c88c");
    body.addColorStop(0.82, "#d98d54"); body.addColorStop(1, "#a85c36");
    g.fillStyle = body; g.beginPath(); g.ellipse(80, 80, 27, 34, 0, 0, 6.29); g.fill();
    // fine vertical paper ribs following the ellipsoid
    g.lineWidth = 1;
    for (let i = -6; i <= 6; i++) {
      const u = i / 6.6, rx = Math.max(2.5, 27 * Math.sqrt(Math.max(0.02, 1 - u * u)));
      g.strokeStyle = `rgba(150,84,44,${0.16 + Math.abs(u) * 0.30})`;
      g.beginPath(); g.ellipse(80, 80, rx, 34, 0, 0, 6.29); g.stroke();
    }
    g.strokeStyle = "rgba(150,84,44,0.22)";
    for (const dy of [-22, -12, -2, 9, 20]) {
      g.beginPath(); g.ellipse(80, 80 + dy, 26.5 - Math.abs(dy) * 0.42, 6.5, 0, 0, 6.29); g.stroke();
    }
    // warm core low in the body (flame), shaded crown
    const core = g.createRadialGradient(80, 92, 2, 80, 92, 20);
    core.addColorStop(0, "rgba(255,246,214,0.85)"); core.addColorStop(1, "rgba(255,200,120,0)");
    g.fillStyle = core; g.beginPath(); g.ellipse(80, 88, 20, 24, 0, 0, 6.29); g.fill();
    const crown = g.createLinearGradient(0, 44, 0, 74);
    crown.addColorStop(0, "rgba(96,48,30,0.42)"); crown.addColorStop(1, "rgba(96,48,30,0)");
    g.fillStyle = crown; g.beginPath(); g.ellipse(80, 80, 27, 34, 0, 0, 6.29); g.fill();
    // wooden caps + hanging loop + tassel strands
    g.fillStyle = "#6e3d26"; g.fillRect(66, 43, 28, 7); g.fillRect(66, 110, 28, 7);
    g.fillStyle = "#8a5434"; g.fillRect(66, 43, 28, 2.4); g.fillRect(66, 110, 28, 2.4);
    g.strokeStyle = "rgba(70,40,24,0.9)"; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(80, 43); g.lineTo(80, 30); g.stroke();
    g.lineWidth = 1.6;
    for (const dx of [-7, -3.5, 0, 3.5, 7]) {
      g.strokeStyle = `rgba(150,52,36,${0.75 - Math.abs(dx) * 0.04})`;
      g.beginPath(); g.moveTo(80 + dx * 0.5, 117);
      g.quadraticCurveTo(80 + dx, 132, 80 + dx * 1.25, 146); g.stroke();
    }
  })();
  // soft smoke puff sprite (exhaust)
  const smoke = document.createElement("canvas"); smoke.width = smoke.height = 96;
  (() => { const g = smoke.getContext("2d");
    for (const [x, y, r, a] of [[48, 48, 44, 0.32], [36, 42, 28, 0.30], [60, 40, 26, 0.26], [48, 60, 30, 0.24]]) {
      const gr = g.createRadialGradient(x, y, 2, x, y, r);
      gr.addColorStop(0, `rgba(196,188,178,${a})`); gr.addColorStop(1, "rgba(196,188,178,0)");
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.29); g.fill();
    } })();

  // ---- cloud banks: flattened stratified masses, dark belly, sun rim, eroded ----
  function cloudSprite(pal, seed, phase) {
    const c = document.createElement("canvas"); c.width = 512; c.height = 256;
    const g = c.getContext("2d");
    let a = seed >>> 0; const R = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const rimDx = phase === "dawn" ? 26 : phase === "dusk" ? -26 : -12;
    const puffs = [];
    for (let i = 0; i < 46; i++) {
      const u = R(), x = 46 + u * 420;
      const lift = Math.sin(u * Math.PI);
      puffs.push({ x, y: 150 - lift * 62 + (R() - 0.5) * 34,
        rx: 42 + lift * 66 + R() * 52, ry: 15 + lift * 20 + R() * 13, u });
    }
    const pass = (dy, dx, col, alpha, shrink) => {
      for (const b of puffs) {
        const gr = g.createRadialGradient(b.x + dx, b.y + dy - b.ry * 0.4, 2, b.x + dx, b.y + dy, b.rx);
        gr.addColorStop(0, `rgba(${col},${alpha})`);
        gr.addColorStop(0.62, `rgba(${col},${alpha * 0.52})`);
        gr.addColorStop(1, `rgba(${col},0)`);
        g.fillStyle = gr; g.beginPath();
        g.ellipse(b.x + dx, b.y + dy, b.rx * shrink, b.ry * shrink, 0, 0, 6.29); g.fill();
      }
    };
    pass(26, 0, pal.cloudShade, 0.62, 1.06);          // dark belly
    pass(12, rimDx * 0.3, pal.cloudShade, 0.40, 1.0); // shadow shelf
    pass(2, 0, pal.cloudMid, 0.72, 0.97);             // body
    pass(-13, rimDx * 0.55, pal.cloudTop, 0.80, 0.86);// lit tops toward sun
    pass(-24, rimDx, pal.cloudTop, 0.55, 0.62);       // bright rim caps
    // internal shadow pockets + erosion so edges never read as blobs
    g.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 90; i++) {
      const x = 30 + R() * 452, y = 66 + R() * 130, r = 6 + R() * 30;
      const gr = g.createRadialGradient(x, y, 1, x, y, r);
      gr.addColorStop(0, `rgba(0,0,0,${0.10 + R() * 0.22})`); gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r * 1.7, r * 0.55, 0, 0, 6.29); g.fill();
    }
    g.globalCompositeOperation = "source-over";
    return c;
  }
  const cloudSprites = {};
  for (const k in PAL) cloudSprites[k] = [cloudSprite(PAL[k], 1234, k), cloudSprite(PAL[k], 9871, k), cloudSprite(PAL[k], 555, k)];
  const clouds = [];
  for (let i = 0; i < 24; i++) {
    const layer = i % 4; // 0 far stratus .. 3 near valley mist sheet
    clouds.push({ x: (i * 211) % 1900 - 300,
      y: [8, 52, 104, 428][layer] + (i * 37) % (layer === 3 ? 90 : 52),
      s: [300, 430, 580, 860][layer] + (i * 53) % 130, v: 1.6 + layer * 2.6, layer, spr: i % 3,
      a: [0.20, 0.28, 0.36, 0.07][layer] });
  }

  function basis(yaw, pitch, roll) {
    const rot = v => {
      let [x, y, z] = v;
      const cr = Math.cos(roll), sr = Math.sin(roll);
      [x, y] = [x * cr + y * sr, -x * sr + y * cr];
      const cp = Math.cos(pitch), sp = Math.sin(pitch);
      [y, z] = [y * cp + z * sp, -y * sp + z * cp];
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      [x, z] = [x * cy + z * sy, -x * sy + z * cy];
      return [x, y, z];
    };
    return { R: rot([1, 0, 0]), U: rot([0, 1, 0]), F: rot([0, 0, 1]) };
  }
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  // contrast curve LUT: firm contrast, shadows stay deep, highlights clip warm
  const CURVE = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i++) { const v = i / 255;
    CURVE[i] = 255 * Math.max(0, Math.min(1, (v - 0.42) * 1.24 + 0.42)); }

  // ---- mail plane template: weathered workhorse, same dimensions as v8 ----
  const planeTemplate = (() => {
    const list = [];
    const cream = [184, 170, 146], creamD = [158, 144, 120], oxide = [124, 46, 36],
      petrol = [42, 82, 84], dark = [46, 42, 40], metal = [96, 94, 90],
      glass = [88, 128, 138], brass = [150, 120, 78], soot = [52, 44, 38];
    const add = (pts, c, a) => {
      let cx = 0, cy = 0, cz = 0;
      for (const q of pts) { cx += q[0]; cy += q[1]; cz += q[2]; }
      cx /= pts.length; cy /= pts.length; cz /= pts.length;
      let rad = 0;
      for (const q of pts) rad = Math.max(rad, Math.hypot(q[0] - cx, q[1] - cy, q[2] - cz));
      list.push({ pts, c, a, rad });
    };
    const ring = (z, r, y) => Array.from({ length: 16 }, (_, i) => { const an = i / 16 * 6.283;
      return [Math.cos(an) * r, y + Math.sin(an) * r * 0.94, z]; });
    const secs = [[-23, 0.9, 2.3], [-19, 1.9, 2.0], [-14, 2.9, 1.6], [-8, 3.6, 1.25],
                  [-2, 4.0, 1.05], [4, 4.15, 1.0], [9, 4.15, 1.0], [13, 4.0, 1.05],
                  [16.5, 3.7, 1.15], [19.5, 3.15, 1.25], [21.2, 2.45, 1.32]];
    for (let s = 0; s < secs.length - 1; s++) {
      const A = ring(...secs[s]), B = ring(...secs[s + 1]);
      for (let i = 0; i < 16; i++) { const j = (i + 1) % 16;
        const sa = Math.sin((i + 0.5) / 16 * 6.283);
        let c = sa > 0.45 ? cream : sa > -0.25 ? creamD : mul(creamD, 0.78);
        if (s >= 9) c = sa > -0.25 ? metal : mul(metal, 0.72);            // engine cowl
        else if (s === 8) c = sa > -0.25 ? mul(oxide, 0.92) : mul(oxide, 0.68); // cowl band
        c = mul(c, 0.94 + hash(s * 7, i * 3) * 0.11);                     // panel jitter
        add([A[i], A[j], B[j], B[i]], c); }
    }
    // cowl front plate + intake + cooling slots
    add(ring(21.2, 2.45, 1.32), mul(metal, 0.82));
    for (const sx of [-1, 1]) {
      add([[sx * 1.1, -0.6, 21.35], [sx * 2.3, -0.6, 21.35], [sx * 2.3, 0.5, 21.35], [sx * 1.1, 0.5, 21.35]], dark);
      for (let k = 0; k < 4; k++) { const z = 16.9 + k * 0.85;
        add([[sx * 3.78, 2.5, z], [sx * 3.78, 2.5, z + 0.42], [sx * 3.78, 3.6, z + 0.42], [sx * 3.78, 3.6, z]], mul(metal, 0.62)); }
      // exhaust stack + layered soot/oil streak trailing aft-down
      add([[sx * 3.4, -1.7, 15.5], [sx * 4.55, -2.3, 13.2], [sx * 4.55, -1.3, 13.2], [sx * 3.4, -0.7, 15.5]], mul(metal, 0.55));
      add([[sx * 4.22, -1.4, 13.4], [sx * 4.22, -1.9, 4.0], [sx * 4.22, -3.3, 0.5], [sx * 4.22, -3.1, 11.0]], soot, 0.42);
      add([[sx * 4.24, -1.7, 12.6], [sx * 4.24, -2.2, 6.5], [sx * 4.24, -3.0, 4.5], [sx * 4.24, -2.9, 10.8]], soot, 0.38);
      add([[sx * 4.2, -2.6, 9.0], [sx * 4.2, -3.0, -4.0], [sx * 4.2, -3.7, -6.0], [sx * 4.2, -3.5, 6.0]], mul(creamD, 0.66), 0.5);
    }
    for (const sx of [-1, 1]) {
      const X = sx * 4.14;
      // double cheatline (petrol over oxide) with worn breaks
      add([[sx * 3.5, 0.35, -16], [X, 0.35, 0], [X, 0.35, 13.5], [sx * 3.85, 1.75, 13.5],
           [X, 1.75, 0], [sx * 3.5, 1.75, -16]], petrol);
      add([[sx * 3.55, 1.95, -16], [sx * 4.17, 1.95, 0], [sx * 4.17, 1.95, 13.5],
           [sx * 4.17, 2.42, 13.5], [sx * 4.17, 2.42, 0], [sx * 3.55, 2.42, -16]], oxide);
      // cabin windows: framed, glass gradient faked with two tones + glint
      for (let k = 0; k < 5; k++) { const z = -6.5 + k * 4.3;
        add([[sx * 4.16, 3.0, z - 0.22], [sx * 4.16, 3.0, z + 2.72], [sx * 4.16, 4.62, z + 2.72], [sx * 4.16, 4.62, z - 0.22]], mul(dark, 0.9));
        add([[sx * 4.2, 3.14, z], [sx * 4.2, 3.14, z + 2.5], [sx * 4.2, 4.48, z + 2.5], [sx * 4.2, 4.48, z]], glass);
        add([[sx * 4.22, 3.14, z], [sx * 4.22, 3.14, z + 2.5], [sx * 4.22, 3.8, z + 2.5], [sx * 4.22, 3.8, z]], mul(glass, 0.62));
        add([[sx * 4.23, 4.48, z + 0.5], [sx * 4.23, 4.48, z + 1.15], [sx * 4.23, 3.5, z + 2.3], [sx * 4.23, 3.5, z + 1.8]], [226, 238, 236], 0.5);
      }
      // mail door outline + handle + hinges (rear fuselage)
      const dz0 = -13.5, dz1 = -8.2, dx = sx * 3.86;
      add([[dx, -0.9, dz0], [dx, -0.9, dz0 + 0.32], [dx, 3.6, dz0 + 0.32], [dx, 3.6, dz0]], mul(creamD, 0.7));
      add([[dx, -0.9, dz1 - 0.32], [dx, -0.9, dz1], [dx, 3.6, dz1], [dx, 3.6, dz1 - 0.32]], mul(creamD, 0.7));
      add([[dx, 3.3, dz0], [dx, 3.3, dz1], [dx, 3.62, dz1], [dx, 3.62, dz0]], mul(creamD, 0.74));
      add([[dx, -0.95, dz0], [dx, -0.95, dz1], [dx, -0.63, dz1], [dx, -0.63, dz0]], mul(creamD, 0.68));
      add([[sx * 3.95, 1.5, -9.0], [sx * 3.95, 1.5, -8.55], [sx * 3.95, 1.85, -8.55], [sx * 3.95, 1.85, -9.0]], dark);
      // registration blocks (abstract lettering) on rear fuselage
      for (let k = 0; k < 4; k++) { const z = -17.5 + k * 1.55, hh = 0.85 + hash(k, sx) * 0.5;
        add([[sx * 3.28, 2.6, z], [sx * 3.28, 2.6, z + 0.95], [sx * 3.28, 2.6 + hh, z + 0.95], [sx * 3.28, 2.6 + hh, z]], mul(petrol, 0.8), 0.85); }
      // panel seams + rivet rows
      for (const z of [-14, -8, -2, 4, 9, 13, 16.5])
        add([[sx * 4.19, -1.6, z], [sx * 4.19, -1.6, z + 0.3], [sx * 4.19, 4.8, z + 0.3], [sx * 4.19, 4.8, z]], mul(creamD, 0.76), 0.8);
      for (let k = 0; k < 15; k++) { const z = -15 + k * 2.0;
        for (const y of [2.62, 0.12])
          add([[sx * 4.21, y, z], [sx * 4.21, y, z + 0.34], [sx * 4.21, y + 0.34, z + 0.34], [sx * 4.21, y + 0.34, z]], mul(creamD, 0.62), 0.9); }
      // chipped paint / scuffs
      for (let k = 0; k < 9; k++) { const z = -14 + hash(k * 3, sx * 7) * 28, y = -1 + hash(k, sx) * 4.6, w = 0.7 + hash(k, 9) * 1.6;
        add([[sx * 4.2, y, z], [sx * 4.2, y + w * 0.4, z + w], [sx * 4.2, y + w * 0.75, z + w * 0.4]], mul(creamD, 0.7), 0.55); }
    }
    // ---- wing: tapered, dihedral, cambered top (2 chord strips), fabric ribs ----
    const stations = [-27, -18, -9, 0, 9, 18, 27];
    const wingPt = (x, chordU, top) => {
      const ax = Math.abs(x) / 27;
      const zLE = 10.6 - ax * 1.7, zTE = 0.6 + ax * 2.4;
      const y = 6.85 + Math.abs(x) * 0.055 + (top ? Math.sin(chordU * Math.PI) * 0.85 + 0.32 : -0.42);
      return [x, y, zLE + (zTE - zLE) * chordU];
    };
    for (let s = 0; s < stations.length - 1; s++) {
      const x0 = stations[s], x1 = stations[s + 1];
      const tip = Math.abs(x0) >= 18 || Math.abs(x1) >= 18;
      const base = tip ? oxide : cream;
      for (const [u0, u1] of [[0, 0.38], [0.38, 0.72], [0.72, 1]]) {
        add([wingPt(x0, u0, 1), wingPt(x1, u0, 1), wingPt(x1, u1, 1), wingPt(x0, u1, 1)],
            mul(base, (u0 === 0 ? 1.02 : u0 < 0.5 ? 0.96 : 0.88) * (0.95 + hash(s, u0 * 10) * 0.09)));
        add([wingPt(x0, u1, 0), wingPt(x1, u1, 0), wingPt(x1, u0, 0), wingPt(x0, u0, 0)], mul(base, 0.58));
      }
      add([wingPt(x0, 0, 1), wingPt(x0, 0, 0), wingPt(x1, 0, 0), wingPt(x1, 0, 1)], mul(base, 0.8)); // leading edge
      add([wingPt(x0, 1, 0), wingPt(x0, 1, 1), wingPt(x1, 1, 1), wingPt(x1, 1, 0)], mul(base, 0.66)); // trailing
    }
    for (const sx of [-1, 1]) {
      // rib tapes + aileron/flap hinge lines + trim tab
      for (let wx = 3; wx <= 25.5; wx += 2.6) {
        const p0 = wingPt(sx * wx, 0.06, 1), p1 = wingPt(sx * wx, 0.94, 1);
        add([[p0[0], p0[1] + 0.05, p0[2]], [p0[0] + sx * 0.42, p0[1] + 0.05, p0[2]],
             [p1[0] + sx * 0.42, p1[1] + 0.05, p1[2]], [p1[0], p1[1] + 0.05, p1[2]]],
            mul(wx > 18 ? oxide : cream, 0.82), 0.75);
      }
      const h0 = wingPt(sx * 8, 0.74, 1), h1 = wingPt(sx * 25.8, 0.74, 1);
      add([[h0[0], h0[1] + 0.06, h0[2]], [h1[0], h1[1] + 0.06, h1[2]],
           [h1[0], h1[1] + 0.06, h1[2] - 0.5], [h0[0], h0[1] + 0.06, h0[2] - 0.5]], mul(creamD, 0.6), 0.85);
      // wingtip cap + lantern housing
      add([wingPt(sx * 27, 0, 1), wingPt(sx * 27, 1, 1), wingPt(sx * 27, 1, 0), wingPt(sx * 27, 0, 0)], mul(oxide, 0.72));
      add([[sx * 26.6, 7.6, 5.2], [sx * 27.6, 7.6, 5.2], [sx * 27.6, 8.9, 5.2], [sx * 26.6, 8.9, 5.2]], dark);
      // struts with fairings (front + rear) + jury strut
      add([[sx * 3.1, -0.4, 8.8], [sx * 15.5, 7.3, 8.2], [sx * 15.5, 7.3, 6.9], [sx * 3.1, -0.4, 7.5]], petrol);
      add([[sx * 3.1, -0.4, 3.6], [sx * 15.5, 7.3, 4.0], [sx * 15.5, 7.3, 2.8], [sx * 3.1, -0.4, 2.4]], mul(petrol, 0.84));
      add([[sx * 9.3, 3.5, 7.6], [sx * 9.3, 3.5, 3.2], [sx * 9.3, 2.9, 3.2], [sx * 9.3, 2.9, 7.6]], mul(petrol, 0.7));
      // gear: legs, axle, wheel pant, hub, step
      add([[sx * 2.2, -2.6, 8.6], [sx * 5.9, -7.6, 8.9], [sx * 5.9, -7.6, 7.3], [sx * 2.2, -2.6, 7.0]], mul(petrol, 0.9));
      add([[sx * 2.2, -2.6, 4.6], [sx * 5.9, -7.6, 7.6], [sx * 5.9, -7.6, 6.4], [sx * 2.2, -2.6, 3.4]], mul(petrol, 0.76));
      add([[sx * 4.9, -10.9, 10.4], [sx * 7.0, -10.9, 10.4], [sx * 7.0, -5.2, 10.4], [sx * 4.9, -5.2, 10.4]], mul(oxide, 0.88));
      add([[sx * 4.9, -10.9, 5.6], [sx * 4.9, -10.9, 10.4], [sx * 4.9, -5.2, 10.4], [sx * 4.9, -5.2, 5.6]], mul(oxide, 0.7));
      add([[sx * 7.02, -9.6, 9.5], [sx * 7.02, -9.6, 6.5], [sx * 7.02, -6.6, 6.5], [sx * 7.02, -6.6, 9.5]], dark);
      add([[sx * 7.05, -8.7, 8.7], [sx * 7.05, -8.7, 7.3], [sx * 7.05, -7.4, 7.3], [sx * 7.05, -7.4, 8.7]], brass);
      add([[sx * 4.3, -3.9, 1.8], [sx * 5.6, -3.9, 1.8], [sx * 5.6, -3.9, 0.6], [sx * 4.3, -3.9, 0.6]], dark);
      // mail sacks lashed under wing root
      add([[sx * 4.4, -2.2, 5.2], [sx * 6.4, -2.2, 5.2], [sx * 6.4, -5.6, 5.2], [sx * 4.4, -5.6, 5.2]], brass);
      add([[sx * 6.4, -2.2, 5.2], [sx * 6.4, -2.2, 9.2], [sx * 6.4, -5.6, 9.2], [sx * 6.4, -5.6, 5.2]], mul(brass, 0.8));
      add([[sx * 6.42, -3.6, 5.2], [sx * 6.42, -3.6, 9.2], [sx * 6.42, -4.1, 9.2], [sx * 6.42, -4.1, 5.2]], mul(dark, 0.85));
    }
    // tailplane + elevator line, fin + rudder + trim tab
    for (const sx of [-1, 1]) {
      add([[0, 3.3, -18.4], [sx * 10.5, 3.7, -19.6], [sx * 10.5, 3.7, -23.2], [0, 3.3, -23.6]], sx > 0 ? cream : mul(cream, 0.9));
      add([[0, 2.75, -23.6], [sx * 10.5, 3.15, -23.2], [sx * 10.5, 3.15, -19.6], [0, 2.75, -18.4]], mul(cream, 0.6));
      add([[sx * 7.6, 3.72, -19.4], [sx * 10.5, 3.72, -19.6], [sx * 10.5, 3.72, -23.2], [sx * 7.6, 3.72, -23.3]], oxide);
      add([[sx * 1.2, 3.36, -21.9], [sx * 10.2, 3.76, -22.1], [sx * 10.2, 3.76, -22.55], [sx * 1.2, 3.36, -22.35]], mul(creamD, 0.62), 0.85);
    }
    const fin = [[0, 2.6, -23.6], [0, 7.6, -23.2], [0, 9.6, -20.4], [0, 8.8, -16.8], [0, 4.2, -15.4]];
    add(fin.map(p => [0.55, p[1], p[2]]), oxide);
    add(fin.map(p => [-0.55, p[1], p[2]]).reverse(), mul(oxide, 0.76));
    add([[0.58, 6.9, -21.8], [0.58, 6.9, -17.8], [0.58, 8.7, -17.8], [0.58, 8.7, -21.8]], cream);
    add([[-0.58, 6.9, -17.8], [-0.58, 6.9, -21.8], [-0.58, 8.7, -21.8], [-0.58, 8.7, -17.8]], mul(cream, 0.84));
    for (const sx of [-1, 1]) {
      add([[sx * 0.6, 3.2, -22.6], [sx * 0.6, 3.2, -22.15], [sx * 0.6, 8.9, -21.2], [sx * 0.6, 8.9, -21.65]], mul(oxide, 0.6), 0.9); // rudder hinge
      add([[sx * 0.6, 4.4, -23.3], [sx * 0.6, 4.4, -22.7], [sx * 0.6, 5.8, -22.7], [sx * 0.6, 5.8, -23.3]], mul(creamD, 0.8)); // trim tab
    }
    add([[-0.9, -1.6, -20.5], [0.9, -1.6, -20.5], [0.9, 1.0, -20.5], [-0.9, 1.0, -20.5]], dark); // tailwheel fairing
    // canopy: pilot silhouette, framed glass, glint
    add([[-1.5, 4.4, 6.2], [1.5, 4.4, 6.2], [1.3, 6.1, 6.2], [-1.3, 6.1, 6.2]], [38, 32, 30]);
    add([[-0.85, 6.0, 6.25], [0.85, 6.0, 6.25], [0.7, 7.15, 6.25], [-0.7, 7.15, 6.25]], [52, 40, 34]);
    add([[-2.7, 4.55, 4.4], [2.7, 4.55, 4.4], [2.25, 7.0, 8.8], [-2.25, 7.0, 8.8]], glass, 0.82);
    add([[2.7, 4.55, 4.4], [2.7, 4.55, 9.8], [2.25, 7.0, 8.8]], mul(glass, 0.74), 0.85);
    add([[-2.7, 4.55, 9.8], [-2.7, 4.55, 4.4], [-2.25, 7.0, 8.8]], mul(glass, 0.88), 0.85);
    add([[-1.7, 4.7, 5.2], [-0.5, 4.7, 5.2], [0.7, 6.9, 8.4], [-0.2, 6.9, 8.4]], [232, 242, 238], 0.34); // glint
    add([[-0.34, 7.05, 8.8], [0.34, 7.05, 8.8], [0.34, 6.35, 4.5], [-0.34, 6.35, 4.5]], dark);
    add([[-2.75, 4.5, 4.35], [2.75, 4.5, 4.35], [2.75, 4.95, 4.35], [-2.75, 4.95, 4.35]], dark);
    add([[-2.3, 6.92, 8.85], [2.3, 6.92, 8.85], [2.3, 7.3, 8.85], [-2.3, 7.3, 8.85]], dark);
    // antenna mast + wire to fin, pitot under left wing
    add([[-0.16, 5.2, 1.5], [0.16, 5.2, 1.5], [0.1, 8.6, 1.2], [-0.1, 8.6, 1.2]], dark);
    add([[0, 8.55, 1.2], [0.14, 8.55, 1.2], [0.14, 9.3, -19.8], [0, 9.3, -19.8]], dark, 0.75);
    add([[-13.5, 6.6, 8.6], [-13.5, 6.6, 11.6], [-13.5, 6.25, 11.6], [-13.5, 6.25, 8.6]], metal);
    return list;
  })();

  // ---- baked backdrop: stratified sky, sun haze, 5 textured ridge layers ----
  const backdrops = {};
  function makeBackdrop(phase) {
    const pal = PAL[phase], BW = 1664, BH = 800;
    const c = document.createElement("canvas"); c.width = BW; c.height = BH;
    const g = c.getContext("2d"), OX = 192, OY = 40;
    let seed = phase.length * 7919 + 13;
    const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    const gr = g.createLinearGradient(0, 0, 0, BH);
    [0, 0.42, 0.74, 1].forEach((stop, i) => gr.addColorStop(stop, pal.sky[i]));
    g.fillStyle = gr; g.fillRect(0, 0, BW, BH);
    // high cirrus streaks (long, thin, wind-sheared)
    for (let i = 0; i < 70; i++) {
      const y = 12 + rnd() * 240, w = 180 + rnd() * 520, x = rnd() * BW;
      g.fillStyle = rnd() < 0.55 ? `rgba(240,220,200,${0.03 + rnd() * 0.06})` : `rgba(30,38,70,${0.04 + rnd() * 0.06})`;
      g.beginPath(); g.ellipse(x, y, w, 2.5 + rnd() * 6, (rnd() - 0.5) * 0.05, 0, 6.29); g.fill();
    }
    if (phase !== "day") { // faint early stars up top
      for (let i = 0; i < 130; i++) {
        g.fillStyle = `rgba(255,250,238,${0.14 + rnd() * 0.5})`;
        g.fillRect(rnd() * BW, rnd() * (phase === "dusk" ? 300 : 170), 1.7, 1.7);
      } }
    const sunX = pal.sun[0] + OX, sunY = pal.sun[1] + OY;
    // sun: layered glow, horizontal haze flare, small hot core
    for (const [rr, a] of [[430, 0.20], [280, 0.34], [160, 0.52], [82, 0.66]]) {
      const sg = g.createRadialGradient(sunX, sunY, 4, sunX, sunY, rr);
      sg.addColorStop(0, `rgba(255,222,164,${a})`); sg.addColorStop(1, "rgba(255,186,108,0)");
      g.fillStyle = sg; g.beginPath(); g.arc(sunX, sunY, rr, 0, 6.29); g.fill();
    }
    const flare = g.createRadialGradient(sunX, sunY, 2, sunX, sunY, 520);
    flare.addColorStop(0, "rgba(255,230,180,0.34)"); flare.addColorStop(1, "rgba(255,210,150,0)");
    g.save(); g.translate(sunX, sunY); g.scale(1, 0.16); g.translate(-sunX, -sunY);
    g.fillStyle = flare; g.beginPath(); g.arc(sunX, sunY, 520, 0, 6.29); g.fill(); g.restore();
    g.fillStyle = pal.sunC; g.beginPath(); g.arc(sunX, sunY, phase === "day" ? 24 : 30, 0, 6.29); g.fill();
    g.fillStyle = "rgba(255,252,240,0.9)"; g.beginPath(); g.arc(sunX, sunY, 15, 0, 6.29); g.fill();
    // stratified stratus banks across the sky (dark bellies under lit tops)
    const sprs = cloudSprites[phase];
    for (let i = 0; i < 9; i++) {
      g.globalAlpha = 0.07 + (i % 3) * 0.03;
      const w = 420 + (i * 137) % 380;
      g.drawImage(sprs[i % 3], (i * 311) % 1450 - 160, 6 + (i * 53) % 150, w, w * 0.5);
    }
    g.globalAlpha = 1;
    // horizon haze band the ridges rise out of
    const hz = g.createLinearGradient(0, 300, 0, 560);
    hz.addColorStop(0, `rgba(${pal.fog[0]},${pal.fog[1]},${pal.fog[2]},0)`);
    hz.addColorStop(0.55, `rgba(${pal.fog[0]},${pal.fog[1]},${pal.fog[2]},0.13)`);
    hz.addColorStop(1, `rgba(${pal.fog[0]},${pal.fog[1]},${pal.fog[2]},0.04)`);
    g.fillStyle = hz; g.fillRect(0, 300, BW, 260);
    const layers = [
      { base: 392, amp: 168, seed: 1.7 }, { base: 436, amp: 142, seed: 4.1 },
      { base: 482, amp: 116, seed: 7.9 }, { base: 528, amp: 90, seed: 2.6 },
      { base: 576, amp: 64, seed: 9.3 },
    ];
    const crestY = (L, x) => L.base + OY
      - Math.abs(Math.sin(x / 230 + L.seed)) * L.amp
      - Math.abs(Math.sin(x / 74 + L.seed * 2.7)) * L.amp * 0.30
      - Math.abs(Math.sin(x / 27 + L.seed * 5.1)) * L.amp * 0.10;
    layers.forEach((L, li) => {
      const pts = [];
      for (let x = -60; x <= BW + 60; x += 23) pts.push([x, crestY(L, x)]);
      const path = () => { g.beginPath(); g.moveTo(-60, BH);
        for (const q of pts) g.lineTo(q[0], q[1]);
        g.lineTo(BW + 60, BH); g.closePath(); };
      g.fillStyle = pal.ridges[li]; path(); g.fill();
      g.save(); path(); g.clip();
      // slope shading: sun-facing facets warm, away facets deep
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
        const facing = (y1 - y0) * (phase === "dawn" ? 1 : -1);
        g.fillStyle = facing > 0 ? "rgba(255,196,130,0.27)" : "rgba(4,14,28,0.36)";
        g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1);
        g.lineTo(x1, BH); g.lineTo(x0, BH); g.closePath(); g.fill();
      }
      // texture: diagonal rock/forest hatching + speckle, denser near crest
      seed = 4242 + li * 131;
      for (let i = 0; i < 1250; i++) {
        const x = rnd() * BW, top = crestY(L, x), y = top + 4 + Math.pow(rnd(), 1.6) * 210;
        const len = 7 + rnd() * 26, ang = 0.5 + rnd() * 0.7;
        g.strokeStyle = rnd() < 0.6 ? `rgba(6,22,26,${0.18 + rnd() * 0.28})`
                                    : `rgba(255,205,150,${0.09 + rnd() * 0.16})`;
        g.lineWidth = 1 + rnd() * 2.2;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); g.stroke();
      }
      for (let i = 0; i < 460; i++) { // tree-cluster speckle
        const x = rnd() * BW, top = crestY(L, x), y = top + 10 + rnd() * 170;
        g.fillStyle = `rgba(8,34,30,${0.20 + rnd() * 0.30})`;
        g.beginPath(); g.ellipse(x, y, 5 + rnd() * 17, 2.5 + rnd() * 5, (rnd() - 0.5) * 0.4, 0, 6.29); g.fill();
      }
      // broken rock strata bands so the mass reads as terrain, not silhouette
      for (let i = 0; i < 210; i++) {
        const x = rnd() * BW, top = crestY(L, x), y = top + 16 + rnd() * 190;
        const len = 26 + rnd() * 90;
        g.strokeStyle = rnd() < 0.55 ? `rgba(5,18,24,${0.14 + rnd() * 0.20})`
                                     : `rgba(255,210,160,${0.06 + rnd() * 0.10})`;
        g.lineWidth = 1 + rnd() * 2.6;
        g.beginPath(); g.moveTo(x, y);
        g.quadraticCurveTo(x + len * 0.5, y + 3 + rnd() * 7, x + len, y + (rnd() - 0.5) * 6);
        g.stroke();
      }
      g.restore();
      // crest rim light, broken (only where slope catches the sun)
      g.lineWidth = 2;
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
        if ((y1 - y0) * (phase === "dawn" ? 1 : -1) <= 0) continue;
        g.strokeStyle = `rgba(255,214,160,${0.58 - li * 0.07})`;
        g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      }
      // mist sheet pooled against this ridge before the next rises
      if (li < 4) {
        const my = L.base + OY - 26;
        const mg = g.createLinearGradient(0, my - 34, 0, my + 44);
        mg.addColorStop(0, `rgba(${pal.fog[0]},${pal.fog[1]},${pal.fog[2]},0)`);
        mg.addColorStop(0.5, `rgba(${pal.fog[0]},${pal.fog[1]},${pal.fog[2]},${0.12 - li * 0.02})`);
        mg.addColorStop(1, `rgba(${pal.fog[0]},${pal.fog[1]},${pal.fog[2]},0)`);
        g.fillStyle = mg; g.fillRect(0, my - 34, BW, 78);
        g.globalAlpha = 0.08 - li * 0.015;
        g.drawImage(sprs[li % 3], -160, my - 58, 1980, 130);
        g.globalAlpha = 1;
      }
    });
    return c;
  }
  function drawClouds(ctx, S, layer) {
    const p = S.plane, t = S.t;
    const sprs = cloudSprites[S.sortie.phase];
    for (const c of clouds) {
      if (c.layer !== layer) continue;
      const par = [70, 140, 240, 380][layer], span = 2100;
      const x = ((c.x + t * c.v - p.heading * par) % span + span) % span - 460;
      const y = c.y + p.pitch * (40 + layer * 26) + Math.sin(t * 0.24 + c.x) * 3;
      ctx.globalAlpha = c.a * (S.sortie.phase === "dusk" ? 0.88 : 1);
      ctx.drawImage(sprs[c.spr], x, y, c.s, c.s * 0.5);
    }
    ctx.globalAlpha = 1;
  }


  // ---- v11 painter core: subdivided static geometry + spatial grid ----
  // Layer offset is deliberately tiny: it only separates coplanar layers
  // (terrain < shoulder < asphalt < markings < shadow < plane). Real depth
  // differences bigger than ~2.6 units always win, so nothing "tembus".
  const PHASE_IDX = { dawn: 0, day: 1, dusk: 2 };
  const layerOff = bias => bias <= 0 ? bias * 0.05 : Math.min(2.6, 0.25 + bias * 0.055);
  // Depth-key weight inside the polygon's own vertex-depth range: flat ground
  // decals (bias>=10) key near their near edge so they stay on top of the
  // terrain under them; base terrain keys far so decals/objects cover it;
  // solids key mid-range. This replaces the old single-centroid key.
  const keyWeight = (bias, nyAbs) => nyAbs > 0.62 ? (bias >= 10 ? 0.15 : 0.85) : 0.38;
  const shadeOut = [1, 0], normOut = [0, 1, 0];
  function faceNormal(pts) {
    const e1x = pts[1][0] - pts[0][0], e1y = pts[1][1] - pts[0][1], e1z = pts[1][2] - pts[0][2];
    const e2x = pts[2][0] - pts[0][0], e2y = pts[2][1] - pts[0][1], e2z = pts[2][2] - pts[0][2];
    let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) { normOut[0] = 0; normOut[1] = 1; normOut[2] = 0; }
    else { normOut[0] = nx / l; normOut[1] = ny / l; normOut[2] = nz / l; }
    return normOut;
  }
  // Sun key + hemisphere ambient; warm = +1 sunlit (orange) .. -1 shadow side
  // (cool sky fill). Alpha washes stay unshaded, as before.
  function shadeCalc(pal, nx, ny, nz, sgn, a, ao) {
    if (a !== undefined && a < 0.55) { shadeOut[0] = 1; shadeOut[1] = 0; return shadeOut; }
    const x = nx * sgn, y = ny * sgn, z = nz * sgn, sun = pal.sunDir;
    const diff = Math.max(0, x * sun[0] + y * sun[1] + z * sun[2]);
    const hemi = 0.5 + 0.5 * y;
    let sh = 0.20 + 0.13 * hemi + (pal.key + 0.30) * diff * (1.10 - 0.10 * diff);
    if (ao) sh *= ao;
    let warm = diff * 1.15 - (1 - hemi) * 0.55 - 0.18;
    if (a !== undefined && a < 1) { sh = 1 + (sh - 1) * a; warm *= a; }
    shadeOut[0] = sh; shadeOut[1] = Math.max(-1, Math.min(1, warm));
    return shadeOut;
  }
  // Split a polygon along its longest AABB axis until every piece is small
  // enough that one depth key can honestly represent it. Layered ground
  // decals get the finest pieces; soft alpha washes stay coarse.
  function splitPoly(pts, limit, out, depth) {
    let mnx = 1e9, mny = 1e9, mnz = 1e9, mxx = -1e9, mxy = -1e9, mxz = -1e9;
    for (const q of pts) {
      if (q[0] < mnx) mnx = q[0]; if (q[0] > mxx) mxx = q[0];
      if (q[1] < mny) mny = q[1]; if (q[1] > mxy) mxy = q[1];
      if (q[2] < mnz) mnz = q[2]; if (q[2] > mxz) mxz = q[2];
    }
    const ex = mxx - mnx, ey = mxy - mny, ez = mxz - mnz;
    const axis = ex >= ey && ex >= ez ? 0 : ey >= ez ? 1 : 2;
    const ext = axis === 0 ? ex : axis === 1 ? ey : ez;
    if (ext <= limit || depth >= 7) { out.push(pts); return; }
    const mid = ((axis === 0 ? mnx : axis === 1 ? mny : mnz) +
                 (axis === 0 ? mxx : axis === 1 ? mxy : mxz)) / 2;
    const lo = [], hi = [];
    const clipHalf = (keepLo, dst) => {
      for (let i = 0; i < pts.length; i++) {
        const cur = pts[i], prv = pts[(i + pts.length - 1) % pts.length];
        const curIn = keepLo ? cur[axis] <= mid : cur[axis] >= mid;
        const prvIn = keepLo ? prv[axis] <= mid : prv[axis] >= mid;
        if (curIn !== prvIn) {
          const tt = (mid - prv[axis]) / (cur[axis] - prv[axis]);
          dst.push([prv[0] + (cur[0] - prv[0]) * tt,
                    prv[1] + (cur[1] - prv[1]) * tt,
                    prv[2] + (cur[2] - prv[2]) * tt]);
        }
        if (curIn) dst.push(cur);
      }
    };
    clipHalf(true, lo); clipHalf(false, hi);
    if (lo.length < 3 || hi.length < 3) { out.push(pts); return; }
    splitPoly(lo, limit, out, depth + 1);
    splitPoly(hi, limit, out, depth + 1);
  }
  const splitLimit = (bias, a) => a < 0.2 ? 190 : bias >= 17 ? 52 :
    bias >= 10 ? 76 : bias >= 1 ? 110 : 150;
  // One-entry index cache: worlds are cached per sortie by world.js, but only
  // the active world's pieces are kept so memory stays bounded.
  let indexWorld = null, indexCache = null;
  function getIndex(world) {
    if (indexWorld === world) return indexCache;
    const CELL = 256, cellMap = new Map();
    const addPoly = poly => {
      const bias = poly.bias || 0, a = poly.a === undefined ? 1 : poly.a;
      const subs = [];
      splitPoly(poly.pts, splitLimit(bias, a), subs, 0);
      for (const pts of subs) {
        let cx = 0, cy = 0, cz = 0;
        for (const q of pts) { cx += q[0]; cy += q[1]; cz += q[2]; }
        const n = pts.length; cx /= n; cy /= n; cz /= n;
        let rad2 = 0;
        for (const q of pts) {
          const dx = q[0] - cx, dy = q[1] - cy, dz = q[2] - cz;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 > rad2) rad2 = d2;
        }
        const nrm = faceNormal(pts);
        const nx = nrm[0], ny = nrm[1], nz = nrm[2];
        // contact AO: upright faces darken toward their base so houses,
        // trunks and cliffs sit on the ground instead of floating on it
        let ao = 1;
        if (Math.abs(ny) <= 0.62) {
          const h = cy - LP.World.groundH(cx, cz);
          if (h < 26) ao = 0.80 + 0.20 * Math.max(0, h) / 26;
        }
        const piece = { pts, c: poly.c, a, o: poly.o, cx, cy, cz,
          rad: Math.sqrt(rad2), nx, ny, nz, ao,
          w: keyWeight(bias, Math.abs(ny)), off: layerOff(bias),
          _sh: [null, null, null], _fs: null };
        const key = (Math.floor(cx / CELL) + 32) * 128 + (Math.floor(cz / CELL) + 32);
        let cell = cellMap.get(key);
        if (!cell) {
          cell = { list: [], mnx: cx, mxx: cx, mny: cy, mxy: cy, mnz: cz, mxz: cz, maxRad: 0 };
          cellMap.set(key, cell);
        }
        cell.list.push(piece);
        if (cx < cell.mnx) cell.mnx = cx; if (cx > cell.mxx) cell.mxx = cx;
        if (cy < cell.mny) cell.mny = cy; if (cy > cell.mxy) cell.mxy = cy;
        if (cz < cell.mnz) cell.mnz = cz; if (cz > cell.mxz) cell.mxz = cz;
        if (piece.rad > cell.maxRad) cell.maxRad = piece.rad;
      }
    };
    for (const poly of world.polys) addPoly(poly);
    for (const poly of world.trees) addPoly(poly);
    const cells = [...cellMap.values()];
    for (const cell of cells) {
      cell.cx = (cell.mnx + cell.mxx) / 2;
      cell.cy = (cell.mny + cell.mxy) / 2;
      cell.cz = (cell.mnz + cell.mxz) / 2;
      cell.rad = 0.5 * Math.hypot(cell.mxx - cell.mnx, cell.mxy - cell.mny,
                                   cell.mxz - cell.mnz) + cell.maxRad;
    }
    indexWorld = world;
    indexCache = { cells };
    return indexCache;
  }
  // Pooled draw items + screen-vertex arena: a frame allocates ~nothing.
  const drawList = [], drawPool = [];
  let arena = new Float32Array(1 << 17), arenaLen = 0;
  const scratchA = new Float32Array(3 * 192), scratchB = new Float32Array(3 * 192);
  const projOut = { off: 0, len: 0, dMin: 0, dMax: 0, mnx: 0, mxx: 0, mny: 0, mxy: 0 };
  const dynFsCache = new Map();
  function nextItem() {
    let it = drawPool[drawList.length];
    if (!it) it = drawPool[drawList.length] = {};
    drawList.push(it);
    return it;
  }
  // Real plane shadow: wing/fuselage/tail silhouette projected along the sun
  // ray onto the terrain, vertex by vertex, so it drapes over slopes and
  // terraces and points where the sun actually puts it. Penumbra widens and
  // alpha thins with altitude; offset length is capped so the shadow stays
  // a usable altitude cue at dawn instead of landing in the next village.
  function drawPlaneShadow(push, p, pal) {
    const ghC = LP.World.groundH(p.x, p.z), alt = p.y - ghC;
    if (alt > 430) return;
    const b = basis(p.heading, p.pitch, p.roll), sun = pal.sunDir;
    const sunY = Math.max(sun[1], 0.52);
    let dx = -sun[0] / sunY, dz = -sun[2] / sunY;
    const offLen = Math.hypot(dx, dz) * Math.max(alt, 0);
    if (offLen > 300) { const k = 300 / offLen; dx *= k; dz *= k; }
    const projPt = q => {
      const wx = p.x + b.R[0] * q[0] + b.U[0] * q[1] + b.F[0] * q[2];
      const wy = p.y + b.R[1] * q[0] + b.U[1] * q[1] + b.F[1] * q[2];
      const wz = p.z + b.R[2] * q[0] + b.U[2] * q[1] + b.F[2] * q[2];
      let gx = wx + dx * Math.max(0, wy - ghC), gz = wz + dz * Math.max(0, wy - ghC);
      for (let i = 0; i < 2; i++) {
        const gh = LP.World.groundH(gx, gz);
        gx = wx + dx * Math.max(0, wy - gh); gz = wz + dz * Math.max(0, wy - gh);
      }
      return [gx, LP.World.groundH(gx, gz) + 1.35, gz];
    };
    const alpha = Math.max(0.05, Math.min(0.40, 0.42 - Math.max(0, alt) * 0.00085));
    const grow = 1 + Math.max(0, alt) * 0.0016;
    const strip = (stations, expand, aMul) => {
      const proj = stations.map(([A, B]) => {
        const mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2, mz = (A[2] + B[2]) / 2;
        const ex = q => [mx + (q[0] - mx) * expand, my + (q[1] - my) * expand,
                         mz + (q[2] - mz) * expand];
        return [projPt(ex(A)), projPt(ex(B))];
      });
      for (let i = 0; i < proj.length - 1; i++)
        push([proj[i][0], proj[i][1], proj[i + 1][1], proj[i + 1][0]],
             [16, 28, 24], alpha * aMul, 34);
    };
    const wing = [], fuse = [], tail = [];
    for (let i = 0; i <= 8; i++) {
      const x = -27 + i * 6.75, ax = Math.abs(x) / 27, y = 7.1 + Math.abs(x) * 0.055;
      wing.push([[x, y, 10.4 - ax * 1.7], [x, y, 0.9 + ax * 2.4]]);
    }
    for (let i = 0; i <= 9; i++) {
      const z = -23 + i * 4.9;
      const w = 1.1 + 2.7 * Math.sin(Math.min(1, (z + 23) / 44) * Math.PI * 0.82);
      fuse.push([[-w, 1.1, z], [w, 1.1, z]]);
    }
    for (let i = 0; i <= 4; i++) {
      const x = -10.5 + i * 5.25;
      tail.push([[x, 3.4, -18.8], [x, 3.4, -23.4]]);
    }
    strip(wing, grow * 1.55, 0.38); strip(fuse, grow * 1.7, 0.38); strip(tail, grow * 1.55, 0.38);
    strip(wing, grow, 1); strip(fuse, grow, 1); strip(tail, grow, 1);
  }
  function drawScene(ctx, S) {
    const pal = PAL[S.sortie.phase], p = S.plane, t = S.t;
    if (!backdrops[S.sortie.phase]) backdrops[S.sortie.phase] = makeBackdrop(S.sortie.phase);
    const bx = Math.max(-384, Math.min(0, -192 - Math.sin(p.heading) * 55 - (S.camYawOff || 0) * 200));
    const by = Math.max(-80, Math.min(0, -40 + p.pitch * 55));
    ctx.drawImage(backdrops[S.sortie.phase], -bx, -by, W, H, 0, 0, W, H);
    drawClouds(ctx, S, 1);
    drawClouds(ctx, S, 2);
    const cockpit = S.camMode === "cockpit";
    const pb = basis(p.heading, p.pitch, p.roll);
    let cam, camB;
    if (cockpit) {
      cam = [p.x + pb.F[0] * 6 + pb.U[0] * 5, p.y + pb.F[1] * 6 + pb.U[1] * 5, p.z + pb.F[2] * 6 + pb.U[2] * 5];
      camB = basis(p.heading + (S.camYawOff || 0), p.pitch * 0.55 - 0.02, p.roll * 0.34);
    } else {
      const back = S.camDist || 64, side = S.camSide || 0, up = S.camUp === undefined ? 14 : S.camUp;
      cam = [p.x - pb.F[0] * back + pb.R[0] * side,
             p.y - pb.F[1] * back + up + pb.R[1] * side,
             p.z - pb.F[2] * back + pb.R[2] * side];
      const look = S.camLook === undefined ? 205 : S.camLook;
      const tgt = [p.x + pb.F[0] * look + pb.R[0] * (S.camLookSide || 0),
                   p.y + pb.F[1] * look + (S.camLookY === undefined ? -24 : S.camLookY),
                   p.z + pb.F[2] * look + pb.R[2] * (S.camLookSide || 0)];
      let Fv = norm([tgt[0] - cam[0], tgt[1] - cam[1], tgt[2] - cam[2]]);
      let Rv = norm(cross([0, 1, 0], Fv));
      let Uv = cross(Fv, Rv);
      const yaw = S.camYawOff || 0;
      if (yaw) { const cy = Math.cos(yaw), sy = Math.sin(yaw);
        const F2 = [Fv[0] * cy + Rv[0] * sy, Fv[1] * cy + Rv[1] * sy, Fv[2] * cy + Rv[2] * sy];
        Rv = [Rv[0] * cy - Fv[0] * sy, Rv[1] * cy - Fv[1] * sy, Rv[2] * cy - Fv[2] * sy];
        Fv = F2; Uv = cross(Fv, Rv); }
      const fdt = Math.min(0.05, S._frameDt || 1 / 60);
      S._camRoll = S.frozen ? p.roll * 0.13
        : (S._camRoll || 0) + (p.roll * 0.13 - (S._camRoll || 0)) * (1 - Math.exp(-4.5 * fdt));
      const ra = S._camRoll + (S.camPitchOff || 0), cr = Math.cos(ra), sr = Math.sin(ra);
      const R2 = [Rv[0] * cr + Uv[0] * sr, Rv[1] * cr + Uv[1] * sr, Rv[2] * cr + Uv[2] * sr];
      const U2 = [Uv[0] * cr - Rv[0] * sr, Uv[1] * cr - Rv[1] * sr, Uv[2] * cr - Rv[2] * sr];
      camB = { R: R2, U: U2, F: Fv };
    }
    const proj = pt => {
      const rel = [pt[0] - cam[0], pt[1] - cam[1], pt[2] - cam[2]];
      const d = dot(rel, camB.F);
      if (d < 6) return null;
      return [W / 2 + F * dot(rel, camB.R) / d, H / 2 - F * dot(rel, camB.U) / d, d];
    };
    cam[1] = Math.max(cam[1], LP.World.groundH(cam[0], cam[2]) + 20);
    const cR = camB.R, cU = camB.U, cF = camB.F, sun = pal.sunDir;
    const phaseIdx = PHASE_IDX[S.sortie.phase];
    drawList.length = 0; arenaLen = 0;
    const draw = drawList;
    // Transform + near-clip + project into the arena. projOut carries the
    // screen bbox and the vertex-depth range the painter key is built from.
    const projectPoly = pts => {
      const n = pts.length;
      if (n > 170) return false;
      for (let i = 0; i < n; i++) {
        const q = pts[i];
        const rx = q[0] - cam[0], ry = q[1] - cam[1], rz = q[2] - cam[2];
        scratchA[i * 3] = rx * cR[0] + ry * cR[1] + rz * cR[2];
        scratchA[i * 3 + 1] = rx * cU[0] + ry * cU[1] + rz * cU[2];
        scratchA[i * 3 + 2] = rx * cF[0] + ry * cF[1] + rz * cF[2];
      }
      const NEAR = 8;
      let m = 0;
      for (let i = 0; i < n; i++) {
        const ci = i * 3, pi = ((i + n - 1) % n) * 3;
        const curIn = scratchA[ci + 2] >= NEAR, prvIn = scratchA[pi + 2] >= NEAR;
        if (curIn !== prvIn) {
          const tt = (NEAR - scratchA[pi + 2]) / (scratchA[ci + 2] - scratchA[pi + 2]);
          scratchB[m * 3] = scratchA[pi] + (scratchA[ci] - scratchA[pi]) * tt;
          scratchB[m * 3 + 1] = scratchA[pi + 1] + (scratchA[ci + 1] - scratchA[pi + 1]) * tt;
          scratchB[m * 3 + 2] = NEAR;
          m++;
        }
        if (curIn) {
          scratchB[m * 3] = scratchA[ci];
          scratchB[m * 3 + 1] = scratchA[ci + 1];
          scratchB[m * 3 + 2] = scratchA[ci + 2];
          m++;
        }
      }
      if (m < 3) return false;
      if (arenaLen + m * 2 > arena.length) {
        const bigger = new Float32Array(arena.length * 2);
        bigger.set(arena); arena = bigger;
      }
      const off = arenaLen;
      let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9, dMin = 1e9, dMax = -1e9;
      for (let i = 0; i < m; i++) {
        const d = scratchB[i * 3 + 2];
        const sx = 640 + F * scratchB[i * 3] / d;
        const sy = 360 - F * scratchB[i * 3 + 1] / d;
        arena[arenaLen++] = sx; arena[arenaLen++] = sy;
        if (sx < mnx) mnx = sx; if (sx > mxx) mxx = sx;
        if (sy < mny) mny = sy; if (sy > mxy) mxy = sy;
        if (d < dMin) dMin = d; if (d > dMax) dMax = d;
      }
      projOut.off = off; projOut.len = m;
      projOut.dMin = dMin; projOut.dMax = dMax;
      projOut.mnx = mnx; projOut.mxx = mxx; projOut.mny = mny; projOut.mxy = mxy;
      return true;
    };
    // Dynamic geometry (gates, plane, ribbons, pouches, shadow): same key
    // rules as static pieces, shade computed per frame.
    const push = (pts, c, a, bias, outline) => {
      let cx = 0, cy = 0, cz = 0;
      for (const q of pts) { cx += q[0]; cy += q[1]; cz += q[2]; }
      const n = pts.length; cx /= n; cy /= n; cz /= n;
      const rx = cx - cam[0], ry = cy - cam[1], rz = cz - cam[2];
      const z = rx * cF[0] + ry * cF[1] + rz * cF[2];
      if (z > 3600) return;
      let rad2 = 0;
      for (const q of pts) {
        const dx = q[0] - cx, dy = q[1] - cy, dz = q[2] - cz;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > rad2) rad2 = d2;
      }
      const rad = Math.sqrt(rad2);
      if (z + rad < 8) return;
      const zz = z > 0 ? z : 0;
      const x = rx * cR[0] + ry * cR[1] + rz * cR[2];
      if (x - rad > zz + 60 || x + rad < -zz - 60) return;
      const y = rx * cU[0] + ry * cU[1] + rz * cU[2];
      if (y - rad > 0.60 * zz + 60 || y + rad < -0.60 * zz - 60) return;
      if (!projectPoly(pts)) return;
      if (projOut.mxx < -12 || projOut.mnx > W + 12 ||
          projOut.mxy < -12 || projOut.mny > H + 12) { arenaLen = projOut.off; return; }
      const nrm = faceNormal(pts);
      const sgn = (nrm[0] * -rx + nrm[1] * -ry + nrm[2] * -rz) < 0 ? -1 : 1;
      shadeCalc(pal, nrm[0], nrm[1], nrm[2], sgn, a, 1);
      const it = nextItem();
      it.off = projOut.off; it.len = projOut.len; it.fd = z;
      it.c = c; it.a = a === undefined ? 1 : a; it.o = outline; it.src = null;
      it.sh = shadeOut[0]; it.warm = shadeOut[1];
      const ext = Math.min(projOut.dMax - projOut.dMin, 220);
      it.d = projOut.dMin + keyWeight(bias || 0, Math.abs(nrm[1])) * ext - layerOff(bias || 0);
    };
    // Static piece: frustum pre-cull on centroid+radius BEFORE clipping,
    // screen-size LOD, shade cached per phase (both face orientations).
    const pushPiece = pc => {
      const rx = pc.cx - cam[0], ry = pc.cy - cam[1], rz = pc.cz - cam[2];
      const z = rx * cF[0] + ry * cF[1] + rz * cF[2];
      if (z + pc.rad < 8 || z - pc.rad > 1580) return;
      const zz = z > 0 ? z : 0;
      const x = rx * cR[0] + ry * cR[1] + rz * cR[2];
      if (x - pc.rad > zz + 34 || x + pc.rad < -zz - 34) return;
      const y = rx * cU[0] + ry * cU[1] + rz * cU[2];
      if (y - pc.rad > 0.60 * zz + 34 || y + pc.rad < -0.60 * zz - 34) return;
      if (!projectPoly(pc.pts)) return;
      const bw = projOut.mxx - projOut.mnx, bh = projOut.mxy - projOut.mny;
      const minPx = z > 1050 ? 13 : z > 680 ? 8 : 4;
      // far detail LOD: small pieces (windows, rivets, canopy tiers, crop
      // rows) drop out where they would be a few pixels; runway markings
      // and edge lights (off>=1.57) are exempt so the strip stays readable
      const radLOD = pc.off >= 1.57 ? 0 : z > 1150 ? 20 : z > 850 ? 11 : z > 600 ? 7 : 0;
      if (pc.rad < radLOD ||
          projOut.mxx < -10 || projOut.mnx > W + 10 ||
          projOut.mxy < -10 || projOut.mny > H + 10 ||
          (bw < minPx && bh < minPx) ||
          (bw * bh < (z > 900 ? 70 : z > 650 ? 36 : z > 450 ? 18 : 6) && bw < 34 && bh < 34)) {
        arenaLen = projOut.off; return;
      }
      let shs = pc._sh[phaseIdx];
      if (!shs) {
        shadeCalc(pal, pc.nx, pc.ny, pc.nz, 1, pc.a, pc.ao);
        const sp0 = shadeOut[0], sp1 = shadeOut[1];
        shadeCalc(pal, pc.nx, pc.ny, pc.nz, -1, pc.a, pc.ao);
        shs = pc._sh[phaseIdx] = [sp0, sp1, shadeOut[0], shadeOut[1]];
      }
      const si = (pc.nx * -rx + pc.ny * -ry + pc.nz * -rz) < 0 ? 2 : 0;
      const it = nextItem();
      it.off = projOut.off; it.len = projOut.len; it.fd = z;
      it.c = pc.c; it.a = pc.a; it.o = pc.o; it.src = pc;
      it.sh = shs[si]; it.warm = shs[si + 1];
      const ext = Math.min(projOut.dMax - projOut.dMin, 220);
      it.d = projOut.dMin + pc.w * ext - pc.off;
    };
    const world = S.world;
    const idx = getIndex(world);
    for (const cell of idx.cells) {
      const rx = cell.cx - cam[0], ry = cell.cy - cam[1], rz = cell.cz - cam[2];
      const z = rx * cF[0] + ry * cF[1] + rz * cF[2];
      if (z + cell.rad < 0 || z - cell.rad > 1750) continue;
      const zz = z > 0 ? z : 0;
      const x = rx * cR[0] + ry * cR[1] + rz * cR[2];
      if (x - cell.rad > zz + 80 || x + cell.rad < -zz - 80) continue;
      const y = rx * cU[0] + ry * cU[1] + rz * cU[2];
      if (y - cell.rad > 0.62 * zz + 80 || y + cell.rad < -0.62 * zz - 80) continue;
      for (const pc of cell.list) pushPiece(pc);
    }
    world.mailTargets.forEach(mt => {
      if ((mt.x - cam[0]) ** 2 + (mt.z - cam[2]) ** 2 > 1900 * 1900) return;
      const active = !mt.done && !mt.attempted;
      const isFire = world.sortie && world.sortie.mission === "fire";
      const col = mt.done ? [80, 190, 130] : active ? (isFire ? [70, 160, 220] : [240, 178, 66]) : [140, 140, 140];
      // v64 fire (fallback painter twin of gldyn): many bent tongues
      // per charred house — outer orange, inner bright cores, layered
      // dark smoke — not v63's two flat triangles.
      if (isFire && active) {
        const spots = [[-34, -40, 34, 24, 30], [32, -16, 38, 27, 34],
                       [-14, 30, 32, 22, 28], [40, 44, 30, 20, 26]];
        const hsh = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
          return s - Math.floor(s); };
        spots.forEach(([ox, oz, hh, hw, hd], f) => {
          const fx = mt.x + ox, fz = mt.z + oz;
          const gy = LP.World.groundH(fx, fz) + hh - 6;
          for (let i = 0; i < 13; i++) {
            const px = fx + (hsh(f * 31 + i, 7) - 0.5) * hw * 0.92;
            const pz = fz + (hsh(i, f * 17 + 3) - 0.5) * hd * 0.92;
            const fh = (24 + hsh(i * 3, f) * 20)
                     * (1 + 0.13 * Math.sin(t * 9 + i * 2.3 + f * 4));
            const lean = -6 - hsh(i, f + 9) * 5
                       + Math.sin(t * 7.3 + i * 1.71) * 2;
            const w = 4.6 + hsh(f, i * 5) * 3.4;
            push([[px - w, gy, pz], [px + w, gy, pz],
                  [px + lean * 0.4 + w * 0.55, gy + fh * 0.55, pz],
                  [px + lean * 0.4 - w * 0.55, gy + fh * 0.55, pz]],
              [242, 92, 28], 0.94, 19);
            push([[px + lean * 0.4 - w * 0.55, gy + fh * 0.55, pz],
                  [px + lean * 0.4 + w * 0.55, gy + fh * 0.55, pz],
                  [px + lean, gy + fh, pz]], [198, 46, 20], 0.92, 19);
          }
          for (let i = 0; i < 7; i++) {
            const px = fx + (hsh(i * 7 + 2, f) - 0.5) * hw * 0.55;
            const pz = fz + (hsh(f, i * 11 + 1) - 0.5) * hd * 0.8;
            const fh = (15 + hsh(i, f * 3) * 13)
                     * (1 + 0.16 * Math.sin(t * 12 + i * 3.1 + f));
            const w = 2.6 + hsh(i + 8, f) * 1.8;
            push([[px - w, gy + 1, pz], [px + w, gy + 1, pz],
                  [px - 3.5, gy + 1 + fh, pz]], [255, 202, 92], 0.96, 19);
          }
          for (let e = 0; e < 4; e++) {
            const ph = (t * 0.16 + e * 0.25 + f * 0.13) % 1;
            const sx = fx - 6 - ph * 58, sy = gy + 36 + ph * 92, sr = 10 + ph * 19;
            push([[sx - sr, sy, fz], [sx + sr, sy, fz],
                  [sx + sr * 0.8, sy + sr * 1.1, fz],
                  [sx - sr * 0.8, sy + sr * 1.1, fz]],
              [58, 56, 64], 0.5 - ph * 0.28, 18);
          }
        });
      }
      for (let k = 0; k < 24; k++) { const a0 = k / 24 * 6.283, a1 = (k + 1) / 24 * 6.283;
        push([[mt.x + Math.cos(a0) * mt.r, 5, mt.z + Math.sin(a0) * mt.r],
              [mt.x + Math.cos(a1) * mt.r, 5, mt.z + Math.sin(a1) * mt.r],
              [mt.x + Math.cos(a1) * (mt.r - 9), 5, mt.z + Math.sin(a1) * (mt.r - 9)],
              [mt.x + Math.cos(a0) * (mt.r - 9), 5, mt.z + Math.sin(a0) * (mt.r - 9)]], col, 0.85, 18); }
      if (active) push([[mt.x - 7, 4, mt.z], [mt.x + 7, 4, mt.z], [mt.x + 7, 210, mt.z], [mt.x - 7, 210, mt.z]], [255, 210, 110], 0.13, 18);
    });
    // ---- lantern gates: structural double bamboo ring, cables, swaying lanterns ----
    world.gates.forEach((g, gi) => {
      const passed = S.gatesPassed.has(gi), next = gi === S.nextGate;
      const pulse = next ? 1 + Math.sin(t * 5) * 0.02 : 1, R = g.r * pulse;
      const gDist = Math.hypot(g.x - cam[0], g.y - cam[1], g.z - cam[2]);
      const dim = passed ? 0.72 : 1;
      g._lanterns = [];
      if (gDist > 2350) return;
      const bamboo = [152, 114, 72], bambooD = [110, 80, 50], woodD = [84, 58, 38];
      const disc = [];
      for (let k = 0; k < 32; k++) { const an = k / 32 * 6.283; disc.push([g.x + Math.cos(an) * R, g.y + Math.sin(an) * R, g.z]); }
      if (gDist < 2150) push(disc, next ? [255, 196, 104] : [240, 180, 110], next ? 0.08 : 0.035);
      const SEG = gDist < 700 ? 30 : gDist < 1200 ? 22 : 14;
      const ringSeg = (r, hw, zoff, colFn, alpha, bias) => {
        for (let k = 0; k < SEG; k++) {
          const a0 = k / SEG * 6.283, a1 = (k + 1) / SEG * 6.283;
          push([[g.x + Math.cos(a0) * (r - hw), g.y + Math.sin(a0) * (r - hw), g.z + zoff],
                [g.x + Math.cos(a1) * (r - hw), g.y + Math.sin(a1) * (r - hw), g.z + zoff],
                [g.x + Math.cos(a1) * (r + hw), g.y + Math.sin(a1) * (r + hw), g.z + zoff],
                [g.x + Math.cos(a0) * (r + hw), g.y + Math.sin(a0) * (r + hw), g.z + zoff]],
               colFn(k, (a0 + a1) / 2), alpha, bias);
        }
      };
      if (gDist < 2100) {
        // back ring (in shade), connectors giving the ring real depth, front ring
        ringSeg(R, 2.7, -8, k => mul(bambooD, dim * (0.9 + hash(gi, k) * 0.2)), 0.96, 2);
        if (gDist < 1500) for (let k = 0; k < SEG; k += (gDist < 900 ? 2 : 3)) {
          const an = k / SEG * 6.283, ca = Math.cos(an), sa = Math.sin(an);
          push([[g.x + ca * (R - 2.4), g.y + sa * (R - 2.4), g.z - 8],
                [g.x + ca * (R + 2.4), g.y + sa * (R + 2.4), g.z - 8],
                [g.x + ca * (R + 2.4), g.y + sa * (R + 2.4), g.z + 3],
                [g.x + ca * (R - 2.4), g.y + sa * (R - 2.4), g.z + 3]],
               mul(woodD, dim), 0.95, 3);
        }
        ringSeg(R, 4.1, 3, (k, an) => {
          let c = mul(bamboo, dim * (0.88 + hash(k * 3, gi * 7) * 0.24));
          if (k % 6 === 0) c = mul(bambooD, dim * 1.05); // bamboo node band
          if (next) { const rim = Math.max(0, Math.cos(an) * sun[0] + Math.sin(an) * sun[1]);
            c = mixc(c, [255, 190, 100], rim * 0.38); }
          return c;
        }, 1, 8);
        ringSeg(R - 12, 2.3, 1, k => mul(k % 6 === 0 ? bambooD : bamboo, dim * 0.92), 0.97, 6);
        // radial wooden spokes between rings (8, tapered look via two widths)
        for (let k = 0; k < 8; k++) { const an = k / 8 * 6.283 + 0.39, ca = Math.cos(an), sa = Math.sin(an);
          push([[g.x + ca * (R - 13.5) - sa * 2.0, g.y + sa * (R - 13.5) + ca * 2.0, g.z + 1],
                [g.x + ca * (R - 13.5) + sa * 2.0, g.y + sa * (R - 13.5) - ca * 2.0, g.z + 1],
                [g.x + ca * (R + 2.5) + sa * 1.3, g.y + sa * (R + 2.5) - ca * 1.3, g.z + 1],
                [g.x + ca * (R + 2.5) - sa * 1.3, g.y + sa * (R + 2.5) + ca * 1.3, g.z + 1]],
               mul(woodD, dim * 1.08), 0.96, 5); }
        // guy cables to ground anchors + anchor posts (dramatic scale)
        if (gDist < 1650) for (const sx of [-1, 1]) {
          const ax = g.x + sx * (R + 165), az = g.z + sx * 26;
          const ay = LP.World.groundH(ax, az);
          const cable = (x0, y0, z0, x1, y1, z1, w) => push(
            [[x0, y0 - w, z0], [x1, y1 - w, z1], [x1, y1 + w, z1], [x0, y0 + w, z0]],
            [52, 44, 38], 0.62, 1);
          cable(g.x + sx * R * 0.92, g.y + R * 0.38, g.z, ax, ay + 16, az, 0.85);
          cable(g.x + sx * R * 0.98, g.y - R * 0.18, g.z, ax, ay + 16, az, 0.7);
          push([[ax - 3, ay, az], [ax + 3, ay, az], [ax + 2, ay + 20, az], [ax - 2, ay + 20, az]], mul(woodD, dim), 1, 2);
        }
      }
      if (next) push([[g.x - 9, g.y - R, g.z], [g.x + 9, g.y - R, g.z], [g.x + 9, 4, g.z], [g.x - 9, 4, g.z]], [255, 200, 90], 0.10);
      // lanterns: varied sizes, hung on cords, gentle sway — never uniform dots
      g._lanterns = [];
      const NL = 14;
      for (let k = 0; k < NL; k++) {
        const an = k / NL * 6.283 + 0.22, ca = Math.cos(an), sa = Math.sin(an);
        const hang = 7 + hash(k, gi) * 9;
        const sway = Math.sin(t * 1.15 + k * 1.7 + gi * 2.3) * 2.6;
        const lx = g.x + ca * (R + 4) + sway, ly = g.y + sa * (R + 4) - hang;
        if (gDist < 1150) push([[g.x + ca * (R + 2), g.y + sa * (R + 2), g.z + 3],
          [g.x + ca * (R + 2) + 1.1, g.y + sa * (R + 2), g.z + 3],
          [lx + 0.55, ly + 13, g.z + 3], [lx - 0.55, ly + 13, g.z + 3]], [60, 46, 34], 0.85, 7);
        g._lanterns.push({ x: lx, y: ly, z: g.z + 3,
          s: (next ? 32 : 26) * (0.78 + hash(gi * 5, k * 3) * 0.5),
          warm: passed ? 0.42 : next ? 1.12 : 0.95 });
      }
      // hanging cluster under the bottom arc
      for (let k = 0; k < 5; k++) {
        const dx = (k - 2) * 21, drop = 30 + Math.abs(k - 2) * -6 + hash(k, gi) * 12;
        const sway = Math.sin(t * 1.3 + k * 2.1 + gi) * 3.4;
        const lx = g.x + dx + sway, ly = g.y - R + 8 - drop;
        if (gDist < 1150) push([[g.x + dx - 0.6, g.y - R + 6, g.z + 2], [g.x + dx + 0.6, g.y - R + 6, g.z + 2],
          [lx + 0.6, ly + 12, g.z + 2], [lx - 0.6, ly + 12, g.z + 2]], [60, 46, 34], 0.85, 7);
        g._lanterns.push({ x: lx, y: ly, z: g.z + 2, s: (next ? 29 : 23) * (0.85 + hash(k, gi * 3) * 0.4),
          warm: passed ? 0.42 : 1 });
      }
      g._lanterns.push({ x: g.x + Math.sin(t * 1.05 + gi) * 2.2, y: g.y + R + 24, z: g.z + 3,
        s: next ? 40 : 33, warm: passed ? 0.45 : 1.1 });
      // segmented waving banner cloth across the crown
      if (gDist < 1700) {
        const COLS = gDist < 900 ? 10 : 7;
        for (let k = 0; k < COLS; k++) {
          const u0 = k / COLS, u1 = (k + 1) / COLS;
          const bx0 = g.x - 34 + u0 * 68, bx1 = g.x - 34 + u1 * 68;
          const w0 = Math.sin(t * 2.6 + u0 * 7 + gi) * 3.2, w1 = Math.sin(t * 2.6 + u1 * 7 + gi) * 3.2;
          const topY = g.y + R + 7, botY = g.y + R - 15;
          const shadeB = 0.82 + 0.3 * Math.abs(Math.sin(t * 2.6 + u0 * 7 + gi));
          push([[bx0, topY + w0 * 0.4, g.z + 2 + w0], [bx1, topY + w1 * 0.4, g.z + 2 + w1],
                [bx1, botY + w1, g.z + 2 + w1 * 1.4], [bx0, botY + w0, g.z + 2 + w0 * 1.4]],
               mul([158, 48, 36], dim * shadeB), 0.97, 10);
          push([[bx0, topY + w0 * 0.4, g.z + 2.4 + w0], [bx1, topY + w1 * 0.4, g.z + 2.4 + w1],
                [bx1, topY - 4.5 + w1 * 0.5, g.z + 2.4 + w1], [bx0, topY - 4.5 + w0 * 0.5, g.z + 2.4 + w0]],
               mul([238, 226, 200], dim * shadeB), 0.97, 11);
        }
        push([[g.x - 7, g.y + R - 1, g.z + 4.5], [g.x + 7, g.y + R - 1, g.z + 4.5],
              [g.x + 5, g.y + R - 12, g.z + 4.5], [g.x - 5, g.y + R - 12, g.z + 4.5]],
             mul([238, 226, 200], dim), 0.95, 12);
        // tassel ribbons, segmented wave
        for (const dx of [-38, -19, 0, 19, 38]) {
          let px = g.x + dx, py = g.y - R - 4;
          for (let sgm = 0; sgm < 3; sgm++) {
            const nx = g.x + dx + Math.sin(t * 3 + sgm * 1.3 + dx) * (2 + sgm * 2.4);
            const ny = py - 13;
            push([[px - 3.2 + sgm * 0.7, py, g.z + 1], [px + 3.2 - sgm * 0.7, py, g.z + 1],
                  [nx + 2.5 - sgm * 0.7, ny, g.z + 1], [nx - 2.5 + sgm * 0.7, ny, g.z + 1]],
                 mul([158, 48, 36], dim * (0.9 - sgm * 0.12)), 0.95, 6);
            px = nx; py = ny;
          }
        }
      }
    });
    const front = LP.DATA.windFronts[S.sortie.wind];
    for (const rb of world.ribbons) {
      if ((rb.x - cam[0]) ** 2 + (rb.z - cam[2]) ** 2 > 1250 * 1250) continue;
      const flow = ((t * (26 + front.strength * 3) + rb.ph * 40) % 220);
      let prev = null;
      for (let k = 0; k <= 9; k++) {
        const x = rb.x + front.dir * (k * 30 - 135 + flow - 110), y = rb.y + Math.sin(k * 0.9 - t * 3.2 + rb.ph) * 11, z = rb.z + Math.cos(k * 0.6 + rb.ph) * 14;
        const cur = [x, y, z];
        if (prev) push([[prev[0], prev[1] - 2.6, prev[2]], [cur[0], cur[1] - 2.6, cur[2]],
                        [cur[0], cur[1] + 2.6, cur[2]], [prev[0], prev[1] + 2.6, prev[2]]],
                       k % 2 ? [140, 222, 214] : [244, 238, 214], 0.30);
        prev = cur;
      }
    }
    for (const pouch of S.pouches) if (!pouch.landed) {
      push([[pouch.x - 5, pouch.y, pouch.z], [pouch.x + 5, pouch.y, pouch.z], [pouch.x + 5, pouch.y + 8, pouch.z], [pouch.x - 5, pouch.y + 8, pouch.z]], [186, 150, 96]);
      push([[pouch.x - 15, pouch.y + 17, pouch.z], [pouch.x + 15, pouch.y + 17, pouch.z], [pouch.x, pouch.y + 25, pouch.z]], [172, 56, 40]);
      push([[pouch.x - 15, pouch.y + 17, pouch.z], [pouch.x, pouch.y + 25, pouch.z], [pouch.x, pouch.y + 8, pouch.z]], [236, 226, 200], 0.9);
    }
    if (S.traffic) {
      const td = Math.hypot(S.traffic.x - cam[0], S.traffic.y - cam[1], S.traffic.z - cam[2]);
      drawPlane(push, S.traffic, 0.8, t, false, null, td > 500 ? 4.5 : 0);
    }
    const heroGlows = [];
    if (!cockpit) drawPlane(push, p, 1, t, true, heroGlows);
    drawPlaneShadow(push, p, pal);
    S._drawCount = draw.length;
    draw.sort((a, b) => b.d - a.d);
    for (const q of draw) {
      const step = Math.min(20, Math.max(0, (q.fd / 110) | 0));
      const bucket = Math.max(0, Math.min(15, Math.round((q.sh - 0.35) * 11)));
      const wBucket = Math.max(0, Math.min(3, Math.round((q.warm + 1) * 1.5)));
      let fs = null, cacheKey = 0;
      if (q.src) {
        cacheKey = ((phaseIdx * 21 + step) * 16 + bucket) * 4 + wBucket;
        fs = q.src._fs && q.src._fs[cacheKey];
      } else {
        const r0 = Math.max(0, Math.min(255, Math.round(q.c[0])));
        const g0 = Math.max(0, Math.min(255, Math.round(q.c[1])));
        const b0 = Math.max(0, Math.min(255, Math.round(q.c[2])));
        cacheKey = (((((r0 * 256 + g0) * 256 + b0) * 21 + step) * 64 +
          bucket * 4 + wBucket) * 21 + Math.round(q.a * 20)) * 3 + phaseIdx;
        fs = dynFsCache.get(cacheKey);
      }
      if (!fs) {
        // aerial haze into deep ridge colour; saturation mostly survives
        const fogF = 1 - Math.exp(-(step * 110 + 55) / 4300);
        const lum = q.c[0] * 0.34 + q.c[1] * 0.5 + q.c[2] * 0.16;
        const sat = 0.27 - fogF * 0.30;
        const warm = q.warm;
        const chan = (v, tint, fog) => {
          let x = (v + (v - lum) * sat) * q.sh * tint;
          x = CURVE[Math.max(0, Math.min(255, Math.round(x)))];
          return Math.round(x * (1 - fogF) + fog * fogF);
        };
        const r = chan(q.c[0], pal.tint[0] * (1 + warm * 0.09), pal.fog[0]);
        const gcol = chan(q.c[1], pal.tint[1] * (1 + warm * 0.015), pal.fog[1]);
        const b = chan(q.c[2], pal.tint[2] * (1 - warm * 0.11), pal.fog[2]);
        fs = q.a >= 1 ? `rgb(${r},${gcol},${b})` : `rgba(${r},${gcol},${b},${q.a})`;
        if (q.src) { if (!q.src._fs) q.src._fs = []; q.src._fs[cacheKey] = fs; }
        else { if (dynFsCache.size > 8000) dynFsCache.clear(); dynFsCache.set(cacheKey, fs); }
      }
      ctx.fillStyle = fs;
      ctx.beginPath();
      ctx.moveTo(arena[q.off], arena[q.off + 1]);
      for (let i = 1; i < q.len; i++) ctx.lineTo(arena[q.off + i * 2], arena[q.off + i * 2 + 1]);
      ctx.closePath(); ctx.fill();
      if (q.o) { ctx.strokeStyle = "rgba(24,18,14,0.28)"; // whisper edge, not cartoon ink
        ctx.lineWidth = Math.max(0.6, Math.min(1.4, 90 / Math.max(40, q.fd)));
        ctx.stroke(); }
    }
    // valley mist sheets over the terrain (atmospheric depth in front of ground)
    drawClouds(ctx, S, 3);
    const glows = [];
    for (const l of world.lanterns) {
      const dx = l.x - cam[0], dz = l.z - cam[2], d2 = dx * dx + dz * dz;
      if (d2 < 2150 * 2150) { l._d2 = d2; glows.push(l); }
    }
    for (const g of world.gates) if (g._lanterns) for (const l of g._lanterns) {
      const dx = l.x - cam[0], dz = l.z - cam[2];
      l._d2 = dx * dx + dz * dz; glows.push(l);
    }
    for (const l of heroGlows) {
      const dx = l.x - cam[0], dz = l.z - cam[2];
      l._d2 = dx * dx + dz * dz; glows.push(l);
    }
    glows.sort((a, b) => b._d2 - a._d2);
    const dayPhase = S.sortie.phase === "day";
    // smoke first (normal blend), then lanterns additive at dawn/dusk so the
    // paper bodies actually emit light against the dark valley
    for (const pass of [0, 1]) {
      if (pass === 1 && !dayPhase) ctx.globalCompositeOperation = "lighter";
      for (const l of glows) {
        if ((pass === 0) !== !!l.smoke) continue;
        const rx = l.x - cam[0], ry = l.y - cam[1], rz = l.z - cam[2];
        const d = rx * cF[0] + ry * cF[1] + rz * cF[2];
        if (d < 6 || d > 2150) continue;
        const size = Math.min(l.smoke ? 130 : 128, F * l.s * 1.62 / d);
        if (size < 6) continue;
        const sx = 640 + F * (rx * cR[0] + ry * cR[1] + rz * cR[2]) / d;
        const sy = 360 - F * (rx * cU[0] + ry * cU[1] + rz * cU[2]) / d;
        if (sx < -size || sx > W + size || sy < -size || sy > H + size) continue;
        ctx.globalAlpha = Math.min(1, l.warm) * (dayPhase && !l.smoke ? 0.8 : 0.9) *
          Math.min(1, d / 130);
        ctx.drawImage(l.smoke ? smoke : sprite, sx - size / 2, sy - size / 2, size, size);
      }
      if (pass === 1) ctx.globalCompositeOperation = "source-over";
    }
    ctx.globalAlpha = 1;
    // ---- post (cached per phase): light vignette + faint sun glow + trace grain ----
    if (!drawScene._grade) drawScene._grade = {};
    if (!drawScene._grade[S.sortie.phase]) {
      const gc = document.createElement("canvas"); gc.width = 640; gc.height = 360;
      const g = gc.getContext("2d"); g.scale(0.5, 0.5);
      const warm = g.createRadialGradient(pal.sun[0], pal.sun[1], 40, pal.sun[0], pal.sun[1], 760);
      warm.addColorStop(0, "rgba(255,206,150,0.06)"); warm.addColorStop(1, "rgba(255,206,150,0)");
      g.fillStyle = warm; g.fillRect(0, 0, 1280, 720);
      const vg = g.createRadialGradient(640, 345, 360, 640, 360, 880);
      vg.addColorStop(0, "rgba(18,14,18,0)"); vg.addColorStop(0.72, "rgba(18,14,18,0.05)");
      vg.addColorStop(1, "rgba(18,14,18,0.20)");
      g.fillStyle = vg; g.fillRect(0, 0, 1280, 720);
      let seed = 987654321;
      const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
      for (let i = 0; i < 3000; i++) {
        g.fillStyle = rnd() < 0.5 ? "rgba(30,24,20,0.022)" : "rgba(255,244,220,0.018)";
        g.fillRect(rnd() * 1280, rnd() * 720, 1.15, 1.15);
      }
      drawScene._grade[S.sortie.phase] = gc;
    }
    ctx.drawImage(drawScene._grade[S.sortie.phase], 0, 0, W, H);
    S._proj = proj; S._cam = cam;
    if (cockpit) drawCockpitShell(ctx, S);
  }
  const xfPool = Array.from({ length: 24 }, () => [0, 0, 0]);
  const xfRefs = [];
  function drawPlane(push, p, scale, t, hero, glows, minRad) {
    const b = basis(p.heading, p.pitch, p.roll);
    const xf = q => [p.x + (b.R[0] * q[0] + b.U[0] * q[1] + b.F[0] * q[2]) * scale,
                     p.y + (b.R[1] * q[0] + b.U[1] * q[1] + b.F[1] * q[2]) * scale,
                     p.z + (b.R[2] * q[0] + b.U[2] * q[1] + b.F[2] * q[2]) * scale];
    for (const poly of planeTemplate) {
      if (minRad && poly.rad < minRad) continue;
      // push() consumes points synchronously, so a scratch pool is safe
      xfRefs.length = poly.pts.length;
      for (let i = 0; i < poly.pts.length; i++) {
        const w = xf(poly.pts[i]), dst = xfPool[i];
        dst[0] = w[0]; dst[1] = w[1]; dst[2] = w[2];
        xfRefs[i] = dst;
      }
      push(xfRefs, hero ? poly.c : mul(poly.c, 0.9), poly.a === undefined ? 1 : poly.a, hero ? 40 : 0, false);
    }
    // spinner + prop blur: layered annulus, blade ghosts, tip arc
    push([xf([-1.7, 0.1, 21]), xf([1.7, 0.1, 21]), xf([0, 1.32, 24.8])], [128, 48, 36], 1, 42);
    push([xf([1.7, 2.55, 21]), xf([-1.7, 2.55, 21]), xf([0, 1.32, 24.8])], [102, 38, 28], 1, 42);
    push([xf([-0.5, 2.2, 22.6]), xf([0.5, 2.2, 22.6]), xf([0, 1.32, 24.8])], [226, 200, 170], 0.8, 43);
    for (const [r0, r1, aa] of [[3.2, 8.5, 0.10], [8.5, 12.6, 0.13], [12.6, 14.6, 0.20]]) {
      for (let k = 0; k < 18; k++) {
        const a0 = k / 18 * 6.283, a1 = (k + 1) / 18 * 6.283;
        push([xf([Math.cos(a0) * r0, 1.32 + Math.sin(a0) * r0, 22.7]),
              xf([Math.cos(a1) * r0, 1.32 + Math.sin(a1) * r0, 22.7]),
              xf([Math.cos(a1) * r1, 1.32 + Math.sin(a1) * r1, 22.7]),
              xf([Math.cos(a0) * r1, 1.32 + Math.sin(a0) * r1, 22.7])],
             [64, 52, 44], aa * (0.75 + 0.25 * Math.sin(a0 * 2 - t * 9)), 44);
      }
    }
    const ba = t * (16 + (p.throttle || 0.6) * 44);
    for (const off of [0, Math.PI]) {
      push([xf([Math.cos(ba + off) * 2.2, 1.32 + Math.sin(ba + off) * 2.2, 22.95]),
            xf([Math.cos(ba + off) * 14.4, 1.32 + Math.sin(ba + off) * 14.4, 22.95]),
            xf([Math.cos(ba + off + 0.13) * 14.4, 1.32 + Math.sin(ba + off + 0.13) * 14.4, 22.95]),
            xf([Math.cos(ba + off + 0.2) * 2.2, 1.32 + Math.sin(ba + off + 0.2) * 2.2, 22.95])],
           [58, 40, 28], 0.5, 45);
      push([xf([Math.cos(ba + off) * 12.4, 1.32 + Math.sin(ba + off) * 12.4, 22.98]),
            xf([Math.cos(ba + off) * 14.4, 1.32 + Math.sin(ba + off) * 14.4, 22.98]),
            xf([Math.cos(ba + off + 0.13) * 14.4, 1.32 + Math.sin(ba + off + 0.13) * 14.4, 22.98])],
           [214, 188, 140], 0.55, 45);
    }
    if (hero && glows) {
      for (const q of [[-27, 8.2, 5.2], [27, 8.2, 5.2], [0, 10.6, -19.5]]) {
        const w = xf(q); glows.push({ x: w[0], y: w[1], z: w[2], s: 6.4, warm: 0.9 });
      }
      // exhaust smoke trailing aft, growing + fading
      const thr = p.throttle || 0.6;
      for (const sx of [-1, 1]) for (let k = 0; k < 5; k++) {
        const w = xf([sx * (4.6 + k * 0.5), -1.9 - k * 0.55 + Math.sin(t * 7 + k * 1.9 + sx) * 0.5, 12.5 - k * 8.5]);
        glows.push({ x: w[0], y: w[1], z: w[2], s: 5 + k * 4.6, warm: 0.20 * thr * (1 - k / 6), smoke: true });
      }
      // wingtip vortex streaks in a bank
      if (Math.abs(p.roll) > 0.28) for (const sx of [-1, 1]) {
        const a = xf([sx * 26.8, 8.3, 3.4]), bb = xf([sx * 26.8, 8.9, -34]);
        push([[a[0], a[1] - 0.8, a[2]], [bb[0], bb[1] - 2.4, bb[2]],
              [bb[0], bb[1] + 2.4, bb[2]], [a[0], a[1] + 0.8, a[2]]], [238, 242, 240], 0.13, 38);
      }
    }
  }
  function drawCockpitShell(ctx, S) {
    const panel = ctx.createLinearGradient(0, 500, 0, 720);
    panel.addColorStop(0, "#3a2c1e"); panel.addColorStop(0.25, "#2b2016"); panel.addColorStop(1, "#171008");
    ctx.fillStyle = panel;
    ctx.beginPath(); ctx.moveTo(0, 720); ctx.lineTo(0, 560); ctx.quadraticCurveTo(180, 500, 420, 522);
    ctx.lineTo(860, 522); ctx.quadraticCurveTo(1100, 500, 1280, 560); ctx.lineTo(1280, 720); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#5a4630"; ctx.fillRect(0, 548, 1280, 7);
    ctx.fillStyle = "rgba(255,226,180,0.16)"; ctx.fillRect(0, 548, 1280, 2);
    for (let i = 0; i < 26; i++) { // panel rivets
      ctx.fillStyle = "rgba(220,190,140,0.5)";
      ctx.beginPath(); ctx.arc(26 + i * 49, 566, 2.4, 0, 6.29); ctx.fill();
    }
    const frame = ctx.createLinearGradient(0, 0, 150, 0);
    frame.addColorStop(0, "#120d08"); frame.addColorStop(1, "#2e2115");
    ctx.fillStyle = frame;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(118, 0); ctx.lineTo(58, 580); ctx.lineTo(0, 640); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(1280, 0); ctx.lineTo(1162, 0); ctx.lineTo(1222, 580); ctx.lineTo(1280, 640); ctx.closePath(); ctx.fill();
    ctx.fillRect(0, 0, 1280, 24);
    ctx.fillStyle = "rgba(255,226,180,0.13)"; ctx.fillRect(0, 24, 1280, 2);
    // windscreen glare streak
    ctx.fillStyle = "rgba(240,246,244,0.055)";
    ctx.beginPath(); ctx.moveTo(300, 0); ctx.lineTo(520, 0); ctx.lineTo(300, 520); ctx.lineTo(150, 520);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#caa868"; ctx.beginPath(); ctx.roundRect(44, 600, 92, 84, 12); ctx.fill();
    ctx.fillStyle = "#8a6a38"; ctx.fillRect(44, 600, 92, 20);
    ctx.fillStyle = "#3a2a16"; ctx.font = "800 16px system-ui"; ctx.fillText("MAIL", 90, 652);
    ctx.font = "700 14px system-ui"; ctx.fillText("× " + S.pouchesLeft, 90, 672);
  }
  return { drawScene, basis, PAL, sprite };
})();
