// LANTERN POST — world.js : cached terraced-valley geometry, gates, villages (built once per sortie)
// v11 runway anti-tembus (Akmal: v10 kurang real, landasan tembus-tembus): diagnosis —
// painter sort is centroid-depth minus bias (cap 36); v10 shoulder/edge-line/apron were
// single 532-644-long polys (centroid error ~320), river centreline crossed the departure
// strip (cx~0 at z~0) and ate the final strip's west edge, field/overlay/trees/houses/
// village lane/road/cloud-shadow had no corridor exclusion. Fix: strip surfaces tiled
// <=28x27, markings segmented, tight bias stack, river+roads deflected around both
// strips, inClear() funnel/apron/hangar exclusion for all ambient scatter, embankment
// skirt + pavement edge faces, aggregate/wheel-track wear, standard 36/18 markings,
// props rescaled to the airframe. Concept, groundH, gates, strips API unchanged.
// v10 painterly-real pass (Akmal: world like a painting, houses/mountains/runway ugly,
// rings liked, lantern concept kept): deep saturated terrain+river, dark forested/rocky
// ridges with facets, bigger high-contrast tile-roof houses + strong shadows, dark asphalt
// with clear white markings + edge lights, alpha wash/mist/cloud-shadow cut hard.
// v9 big visual rebuild (Akmal: v8 still cartoon — huge leap, not thin polish):
// jittered terrain mesh coloured by continuous noise (no checkerboard cells),
// irregular field parcels, forested slope mounds, rock/gully detail, hazy
// layered ridges closing the horizon; river with wobbling banks, wet mud,
// sandbars with speckle, reed beds, oxbow ponds, boats, broken dawn
// reflection; houses in 4 roof archetypes (gable-z / gable-x / hip / gambrel)
// + lean-to, thatch or tile, plank/plaster/brick walls, framed shuttered
// windows, porches on posts, stilts, chimneys with smoke, yard fences,
// gardens, clotheslines; broadleaf/pine/palm trees with jittered canopies and
// dawn shadows; winding hill roads with ruts, cut banks, retaining stones,
// telegraph poles + sagging wires; weathered runway — patched slabs, tar
// seams, worn broken markings, faded numbers, rubber, puddles (no zebra toy).
// Gameplay preserved exactly: groundH, gates, mail targets, strips, API.
LP.World = (() => {
  const cache = {};
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  // ---- 3 maps (v60, Akmal: 1 + 2 = 3 map) ----
  // Map 0 Lembah Teras: the original terraced valley (params reproduce
  // the v59 heightfield exactly). Map 1 Delta Sungai: flat floor twice
  // as wide, low banks, broad river. Map 2 Ngarai Lentera: narrow
  // canyon, steep high walls, thin river, tighter gate swing.
  const MAPS = [
    { flat: 240, wall: 88, hScale: 1, cap: 285, riverAmp: 165, riverOff: -55, riverW: 36, swing: 1 },
    { flat: 360, wall: 140, hScale: 0.5, cap: 150, riverAmp: 235, riverOff: -15, riverW: 58, swing: 1.05 },
    { flat: 175, wall: 60, hScale: 1.32, cap: 345, riverAmp: 95, riverOff: -35, riverW: 23, swing: 0.8 },
  ];
  let currentMap = 0;
  // ---- collision / gameplay heightfield (game.js + render.js) ----
  function groundH(x, z) {
    const M = MAPS[currentMap], ax = Math.abs(x);
    if (ax < M.flat) return Math.max(0, (ax - (M.flat - 90)) * 0.035);
    const spur = Math.sin(z / 460 + (x > 0 ? 1.2 : 3.9)) * 44 + Math.sin(z / 173 + ax / 240) * 16;
    const n = Math.sin(z / 211 + ax / 137) * 14 + Math.sin(z / 67 - ax / 89) * 7
            + Math.sin((z + ax) / 331) * 18 - Math.abs(Math.sin(z / 290 + (x > 0 ? 0.4 : 2.1))) * 16;
    let h = Math.pow((ax - M.flat) / M.wall, 1.38) * 27 * M.hScale
      + (spur + n) * Math.min(1, (ax - M.flat) / 320) * (0.55 + 0.45 * M.hScale);
    const terr = Math.floor(h / 15) * 15;
    const blend = Math.min(1, Math.max(0, (ax - (M.flat + 190)) / 260));
    return Math.min(M.cap, Math.max(0, terr * (1 - blend) + h * blend));
  }
  const P = (pts, c, a, bias) => {
    let cx = 0, cy = 0, cz = 0;
    for (const q of pts) { cx += q[0]; cy += q[1]; cz += q[2]; }
    const n = pts.length;
    return { pts, c, a: a === undefined ? 1 : a, bias: bias || 0, cx: cx / n, cy: cy / n, cz: cz / n };
  };
  function shade(c, f) { return [Math.min(255, c[0] * f), Math.min(255, c[1] * f), Math.min(255, c[2] * f)]; }
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  // value noise + fbm: continuous fields so colour patches flow, never checker
  function vnoise(x, z) {
    const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
    const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
    return hash(xi, zi) * (1 - u) * (1 - v) + hash(xi + 1, zi) * u * (1 - v)
         + hash(xi, zi + 1) * (1 - u) * v + hash(xi + 1, zi + 1) * u * v;
  }
  const fbm = (x, z) => vnoise(x, z) * 0.55 + vnoise(x * 2.13 + 7.3, z * 2.13 + 3.1) * 0.3
                      + vnoise(x * 4.7 + 13.7, z * 4.7 + 9.2) * 0.15;
  const clamp01 = v => Math.max(0, Math.min(1, v));
  // v63 river scoop: same centreline the build draws (raw course +
  // airfield deflection), exported so game.js can fill the bucket
  // when the plane skims the water.
  function riverAt(z) {
    const MP = MAPS[currentMap];
    const raw = MP.riverAmp * Math.sin(z / 730) + 52 * Math.sin(z / 310 + 1.7) + MP.riverOff;
    const sstep = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
    const bump = (zz, a, b, c, d) => sstep(a, b, zz) * (1 - sstep(c, d, zz));
    const smin = (a, b, k) => { const h = clamp01(0.5 + 0.5 * (b - a) / k); return b + (a - b) * h - k * h * (1 - h); };
    const w = Math.max(bump(z, -980, -620, 300, 860), bump(z, 3580, 4140, 5050, 5620));
    return { x: raw + (smin(raw, -178, 85) - raw) * w, w: MP.riverW };
  }

  // ================= houses: archetypes, not slabs =================
  // style: 0 gable ridge-z, 1 gable ridge-x, 2 hip, 3 gambrel, 4 lean-to slab
  function box(list, x, y, z, w, h, d, wall, roof, ry, windows, opt) {
    opt = opt || {};
    const c = Math.cos(ry || 0), s = Math.sin(ry || 0);
    const L = (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c];
    const hw = w / 2, hd = d / 2, seed = x * 1.37 + z * 2.91;
    const style = opt.style !== undefined ? opt.style : (hash(seed, 4.2) * 4) | 0;
    const thatch = opt.thatch !== undefined ? opt.thatch : hash(seed, 8.8) < 0.09;
    const wallKind = (hash(seed, 6.1) * 3) | 0; // 0 plaster 1 plank 2 brick bands
    const stilt = opt.stilts ? 7 + hash(seed, 2.2) * 5 : 0;
    const tint = 0.92 + hash(seed, 1.1) * 0.16;
    wall = shade(wall, tint); roof = shade(roof, 0.9 + hash(seed, 3.3) * 0.2);
    if (thatch) roof = mix(roof, [122, 96, 56], 0.62);
    const y0 = stilt;
    if (stilt) { // posts + dark undercroft, house floats like a river stilt house
      list.push(P([L(-hw, 0, hd), L(hw, 0, hd), L(hw, stilt, hd), L(-hw, stilt, hd)], shade(wall, 0.42)));
      for (const px of [-hw + 2, 0, hw - 2]) for (const pz of [hd - 1, -hd + 3])
        list.push(P([L(px - 1.6, 0, pz), L(px + 1.6, 0, pz), L(px + 1.6, stilt + 2, pz), L(px - 1.6, stilt + 2, pz)], [84, 62, 44], 1, 3));
    }
    // walls — dawn sun from +x: east lit, west in shade, front mid, back dark
    list.push(P([L(-hw, y0, hd), L(hw, y0, hd), L(hw, y0 + h, hd), L(-hw, y0 + h, hd)], shade(wall, 1.03)));
    list.push(P([L(hw, y0, -hd), L(-hw, y0, -hd), L(-hw, y0 + h, -hd), L(hw, y0 + h, -hd)], shade(wall, 0.52)));
    list.push(P([L(hw, y0, hd), L(hw, y0, -hd), L(hw, y0 + h, -hd), L(hw, y0 + h, hd)], shade(wall, 1.18)));
    list.push(P([L(-hw, y0, -hd), L(-hw, y0, hd), L(-hw, y0 + h, hd), L(-hw, y0 + h, -hd)], shade(wall, 0.62)));
    // irregular stone foundation (front + lit side), varied blocks
    if (!stilt) for (let i = 0; i < 3; i++) {
      const fx0 = -hw + (w / 3) * i, fh = 3 + hash(seed + i, 5) * 2.2;
      list.push(P([L(fx0, 0, hd + 0.7), L(fx0 + w / 3, 0, hd + 0.7), L(fx0 + w / 3, fh, hd + 0.7), L(fx0, fh, hd + 0.7)],
                  shade([104, 98, 90], 0.82 + hash(seed, i) * 0.36), 1, 6));
      list.push(P([L(hw + 0.7, 0, -hd + (d / 3) * i), L(hw + 0.7, 0, -hd + (d / 3) * (i + 1)),
                   L(hw + 0.7, fh, -hd + (d / 3) * (i + 1)), L(hw + 0.7, fh, -hd + (d / 3) * i)],
                  shade([96, 90, 84], 0.8 + hash(seed, i + 9) * 0.34), 1, 6));
    }
    // wall surface: plank courses / vertical battens / brick bands / plaster stains
    if (wallKind === 1) for (let fy = 0.16; fy < 0.95; fy += 0.2) {
      list.push(P([L(-hw, y0 + h * fy, hd + 0.35), L(hw, y0 + h * fy, hd + 0.35),
                   L(hw, y0 + h * fy + 0.8, hd + 0.35), L(-hw, y0 + h * fy + 0.8, hd + 0.35)], shade(wall, 0.8), 0.55, 6));
      list.push(P([L(hw + 0.35, y0 + h * fy, hd), L(hw + 0.35, y0 + h * fy, -hd),
                   L(hw + 0.35, y0 + h * fy + 0.8, -hd), L(hw + 0.35, y0 + h * fy + 0.8, hd)], shade(wall, 0.9), 0.55, 6));
    } else if (wallKind === 2) for (let fy = 0.2; fy < 0.95; fy += 0.19) {
      list.push(P([L(-hw, y0 + h * fy, hd + 0.35), L(hw, y0 + h * fy, hd + 0.35),
                   L(hw, y0 + h * fy + 1.6, hd + 0.35), L(-hw, y0 + h * fy + 1.6, hd + 0.35)],
                  mix(wall, [146, 96, 78], 0.55), 0.5, 6));
    } else {
      for (let i = 0; i < 2; i++) { // plaster patch + rain stain under eave
        const px = (hash(seed, i + 20) - 0.5) * w * 0.6, pw = w * (0.2 + hash(seed, i + 30) * 0.25);
        list.push(P([L(px - pw / 2, y0 + h * 0.15, hd + 0.35), L(px + pw / 2, y0 + h * 0.2, hd + 0.35),
                     L(px + pw * 0.4, y0 + h * 0.62, hd + 0.35), L(px - pw * 0.42, y0 + h * 0.58, hd + 0.35)],
                    shade(wall, i ? 0.88 : 1.07), 0.4, 6));
      }
      list.push(P([L(-hw * 0.7, y0 + h * 0.55, hd + 0.4), L(-hw * 0.55, y0 + h * 0.55, hd + 0.4),
                   L(-hw * 0.58, y0 + h, hd + 0.4), L(-hw * 0.72, y0 + h, hd + 0.4)], shade(wall, 0.72), 0.45, 6));
    }
    for (const cxp of [-hw, hw]) // corner posts
      list.push(P([L(cxp - 1.1, y0, hd + 0.45), L(cxp + 1.1, y0, hd + 0.45),
                   L(cxp + 1.1, y0 + h, hd + 0.45), L(cxp - 1.1, y0 + h, hd + 0.45)], [92, 68, 48], 1, 7));
    // eave shadow band
    list.push(P([L(-hw, y0 + h - 2.4, hd + 0.45), L(hw, y0 + h - 2.4, hd + 0.45),
                 L(hw, y0 + h + 0.2, hd + 0.45), L(-hw, y0 + h + 0.2, hd + 0.45)], shade(wall, 0.42), 0.95, 7));
    // ---- roof ----
    const rh = h * (style === 4 ? 0.16 : 0.52 + hash(seed, 7.7) * 0.22), ov = thatch ? 5.5 : 4;
    const yt = y0 + h, yr = yt + rh;
    const tileRows = (slopeFn, n, colF) => { // courses down a slope, broken alpha
      if (thatch) return;
      for (let i = 1; i <= n; i++) { const t = i / (n + 0.6);
        list.push(P(slopeFn(t), shade(roof, colF), 0.9, 7)); }
    };
    if (style === 4) { // lean-to slab, high at back
      list.push(P([L(-hw - ov, yt, hd + ov), L(hw + ov, yt, hd + ov), L(hw + ov, yr, -hd - 1), L(-hw - ov, yr, -hd - 1)], shade(roof, 1.05)));
      list.push(P([L(-hw - ov, yt - 2.6, hd + ov), L(hw + ov, yt - 2.6, hd + ov), L(hw + ov, yt, hd + ov), L(-hw - ov, yt, hd + ov)], shade(roof, 0.66), 1, 6));
    } else if (style === 1) { // gable, ridge along x, big front slope
      list.push(P([L(-hw - ov, yt, hd + ov), L(hw + ov, yt, hd + ov), L(hw + ov, yr, 0), L(-hw - ov, yr, 0)], shade(roof, 1.02)));
      list.push(P([L(hw + ov, yt, -hd - ov), L(-hw - ov, yt, -hd - ov), L(-hw - ov, yr, 0), L(hw + ov, yr, 0)], shade(roof, 0.72)));
      list.push(P([L(hw, yt, hd), L(hw, yt, -hd), L(hw, yr - 1, 0)], shade(wall, 1.06)));   // east gable
      list.push(P([L(-hw, yt, -hd), L(-hw, yt, hd), L(-hw, yr - 1, 0)], shade(wall, 0.74))); // west gable
      tileRows(t => [L(-hw - ov, yt + rh * t, (hd + ov) * (1 - t) + 0.4), L(hw + ov, yt + rh * t, (hd + ov) * (1 - t) + 0.4),
                     L(hw + ov, yt + rh * t + 1.1, (hd + ov) * (1 - t) - 0.6), L(-hw - ov, yt + rh * t + 1.1, (hd + ov) * (1 - t) - 0.6)], 5, 0.74);
      list.push(P([L(-hw - ov, yr + 0.5, -1.8), L(hw + ov, yr + 0.5, -1.8), L(hw + ov, yr + 0.5, 1.8), L(-hw - ov, yr + 0.5, 1.8)], shade(roof, 1.24), 1, 6));
    } else if (style === 2) { // hip, short ridge along z
      const rz = hd * 0.42;
      list.push(P([L(-hw - ov, yt, hd + ov), L(hw + ov, yt, hd + ov), L(0, yr, rz)], shade(roof, 0.94)));
      list.push(P([L(hw + ov, yt, -hd - ov), L(-hw - ov, yt, -hd - ov), L(0, yr, -rz)], shade(roof, 0.7)));
      list.push(P([L(hw + ov, yt, hd + ov), L(hw + ov, yt, -hd - ov), L(0, yr, -rz), L(0, yr, rz)], shade(roof, 1.14)));
      list.push(P([L(-hw - ov, yt, -hd - ov), L(-hw - ov, yt, hd + ov), L(0, yr, rz), L(0, yr, -rz)], shade(roof, 0.8)));
      tileRows(t => { const rx = (hw + ov) * (1 - t) + 0.4;
        return [L(rx, yt + rh * t, hd + ov - (hd + ov - rz) * t), L(rx, yt + rh * t, -hd - ov + (hd + ov - rz) * t),
                L(rx - 1.6, yt + rh * t + 1, -hd - ov + (hd + ov - rz) * t), L(rx - 1.6, yt + rh * t + 1, hd + ov - (hd + ov - rz) * t)]; }, 3, 0.9);
      list.push(P([L(-1.8, yr + 0.5, rz), L(1.8, yr + 0.5, rz), L(1.8, yr + 0.5, -rz), L(-1.8, yr + 0.5, -rz)], shade(roof, 1.24), 1, 6));
    } else { // gable ridge-z (0) or gambrel (3): slopes east/west
      const kink = style === 3 ? 0.52 : 1; // gambrel: steep lower, shallow upper
      const kx = style === 3 ? hw * 0.55 : 0, ky = yt + rh * kink;
      for (const sd of [1, -1]) {
        const f = sd > 0 ? 1.14 : 0.78;
        if (style === 3) {
          list.push(P([L(sd * (hw + ov), yt, hd + ov), L(sd * (hw + ov), yt, -hd - ov), L(sd * kx, ky, -hd - ov), L(sd * kx, ky, hd + ov)], shade(roof, f)));
          list.push(P([L(sd * kx, ky, hd + ov), L(sd * kx, ky, -hd - ov), L(0, yr, -hd - ov), L(0, yr, hd + ov)], shade(roof, f * 0.94)));
        } else list.push(P([L(sd * (hw + ov), yt, hd + ov), L(sd * (hw + ov), yt, -hd - ov), L(0, yr, -hd - ov), L(0, yr, hd + ov)], shade(roof, f)));
      }
      // gable end walls with vent diamond
      list.push(P([L(-hw, yt, hd), L(hw, yt, hd), L(kx, ky, hd), L(0, yr - 1, hd), L(-kx, ky, hd)], shade(wall, 0.95)));
      list.push(P([L(hw, yt, -hd), L(-hw, yt, -hd), L(-kx, ky, -hd), L(0, yr - 1, -hd), L(kx, ky, -hd)], shade(wall, 0.66)));
      const vy = yt + rh * 0.42;
      list.push(P([L(-2.6, vy, hd + 0.5), L(0, vy + 3.4, hd + 0.5), L(2.6, vy, hd + 0.5), L(0, vy - 3.4, hd + 0.5)], [70, 56, 44], 1, 8));
      tileRows(t => { const rx = (hw + ov) * (1 - t) + 0.4;
        return [L(rx, yt + rh * t, hd + ov), L(rx, yt + rh * t, -hd - ov),
                L(rx - 1.7, yt + rh * t + 1, -hd - ov), L(rx - 1.7, yt + rh * t + 1, hd + ov)]; }, 4, 0.92);
      list.push(P([L(-1.8, yr + 0.5, hd + ov), L(1.8, yr + 0.5, hd + ov), L(1.8, yr + 0.5, -hd - ov), L(-1.8, yr + 0.5, -hd - ov)], shade(roof, 1.24), 1, 6));
    }
    if (thatch && style !== 4) { // thick thatch eave edge + straw streaks on lit slope
      list.push(P([L(hw + ov, yt - 3.2, hd + ov), L(hw + ov, yt - 3.2, -hd - ov), L(hw + ov, yt + 0.6, -hd - ov), L(hw + ov, yt + 0.6, hd + ov)], shade(roof, 0.62), 1, 6));
      for (let i = 0; i < 4; i++) { const zz = -hd + (d / 4) * i + hash(seed, i) * 6;
        list.push(P([L(hw + ov - 1, yt + 1, zz), L(hw * 0.4, yt + rh * 0.62, zz + 2), L(hw * 0.4, yt + rh * 0.62, zz + 4.4), L(hw + ov - 1, yt + 1, zz + 2.4)],
                    shade(roof, 1.16), 0.4, 7)); }
    }
    // weathered / moss patch on roof, never a clean slab
    if (hash(seed, 12) < 0.65) {
      const px = hw * (0.15 + hash(seed, 13) * 0.45), pz = (hash(seed, 14) - 0.5) * d * 0.6;
      list.push(P([L(px, yt + rh * (1 - px / (hw + ov)) + 0.7, pz - d * 0.16), L(px + w * 0.2, yt + rh * (1 - (px + w * 0.2) / (hw + ov)) + 0.7, pz - d * 0.1),
                   L(px + w * 0.2, yt + rh * (1 - (px + w * 0.2) / (hw + ov)) + 0.7, pz + d * 0.18), L(px, yt + rh * (1 - px / (hw + ov)) + 0.7, pz + d * 0.2)],
                  hash(seed, 15) < 0.45 ? [96, 108, 74] : shade(roof, 0.78), 0.42, 7));
    }
    if (!windows) return;
    // framed windows with mullions + shutters, door with step
    const lit = [255, 204, 104], darkW = [30, 52, 70], frame = [50, 34, 24];
    const win = (fx, fy, side) => {
      const ww = Math.min(8.2, w * 0.19), wh = Math.min(10.5, h * 0.28), wy = y0 + h * fy;
      const col = hash(seed + fx * 37, fy * 71) < 0.7 ? lit : darkW;
      if (side === 0) { const wx = fx * w;
        list.push(P([L(wx - ww / 2 - 1.2, wy - 1.2, hd + 0.55), L(wx + ww / 2 + 1.2, wy - 1.2, hd + 0.55),
                     L(wx + ww / 2 + 1.2, wy + wh + 1.2, hd + 0.55), L(wx - ww / 2 - 1.2, wy + wh + 1.2, hd + 0.55)], frame, 1, 8));
        list.push(P([L(wx - ww / 2, wy, hd + 0.8), L(wx + ww / 2, wy, hd + 0.8), L(wx + ww / 2, wy + wh, hd + 0.8), L(wx - ww / 2, wy + wh, hd + 0.8)], col, 1, 9));
        list.push(P([L(wx - 0.55, wy, hd + 1), L(wx + 0.55, wy, hd + 1), L(wx + 0.55, wy + wh, hd + 1), L(wx - 0.55, wy + wh, hd + 1)], frame, 1, 10));
        list.push(P([L(wx - ww / 2, wy + wh / 2 - 0.55, hd + 1), L(wx + ww / 2, wy + wh / 2 - 0.55, hd + 1),
                     L(wx + ww / 2, wy + wh / 2 + 0.55, hd + 1), L(wx - ww / 2, wy + wh / 2 + 0.55, hd + 1)], frame, 1, 10));
        if (hash(seed + fx, 21) < 0.55) for (const sd of [-1, 1]) // shutters
          list.push(P([L(wx + sd * (ww / 2 + 1.4), wy - 0.6, hd + 0.6), L(wx + sd * (ww / 2 + 4.6), wy - 0.6, hd + 0.6),
                       L(wx + sd * (ww / 2 + 4.6), wy + wh + 0.6, hd + 0.6), L(wx + sd * (ww / 2 + 1.4), wy + wh + 0.6, hd + 0.6)],
                      shade([92, 116, 108], sd > 0 ? 1 : 0.82), 1, 8));
      } else { const wz = fx * d;
        list.push(P([L(hw + 0.55, wy - 1.2, wz - ww / 2 - 1.2), L(hw + 0.55, wy - 1.2, wz + ww / 2 + 1.2),
                     L(hw + 0.55, wy + wh + 1.2, wz + ww / 2 + 1.2), L(hw + 0.55, wy + wh + 1.2, wz - ww / 2 - 1.2)], frame, 1, 8));
        list.push(P([L(hw + 0.8, wy, wz - ww / 2), L(hw + 0.8, wy, wz + ww / 2), L(hw + 0.8, wy + wh, wz + ww / 2), L(hw + 0.8, wy + wh, wz - ww / 2)], shade(col, 0.94), 1, 9));
        list.push(P([L(hw + 1, wy, wz - 0.55), L(hw + 1, wy, wz + 0.55), L(hw + 1, wy + wh, wz + 0.55), L(hw + 1, wy + wh, wz - 0.55)], frame, 1, 10));
      }
    };
    const nWin = w > 38 ? 3 : 2;
    for (let i = 0; i < nWin; i++) { const fx = -0.3 + i * (0.6 / Math.max(1, nWin - 1));
      if (hash(seed + i, 31) > 0.16) win(fx, h > 30 ? 0.58 : 0.46, 0); }
    if (h > 30) win(0.05, 0.2, 0);
    win(-0.24, 0.46, 1); if (d > 34) win(0.26, 0.46, 1);
    const dx = (hash(seed, 41) - 0.5) * w * 0.4, dh = Math.min(14, h * 0.58);
    list.push(P([L(dx - 4.2, y0, hd + 0.55), L(dx + 4.2, y0, hd + 0.55), L(dx + 4.2, y0 + dh + 1.4, hd + 0.55), L(dx - 4.2, y0 + dh + 1.4, hd + 0.55)], frame, 1, 8));
    list.push(P([L(dx - 3.3, y0, hd + 0.8), L(dx + 3.3, y0, hd + 0.8), L(dx + 3.3, y0 + dh, hd + 0.8), L(dx - 3.3, y0 + dh, hd + 0.8)],
                hash(seed, 43) < 0.5 ? [116, 70, 44] : [74, 102, 98], 1, 9));
    list.push(P([L(dx - 5, y0 - 0.2, hd + 0.8), L(dx + 5, y0 - 0.2, hd + 0.8), L(dx + 6.4, y0 - 2.2, hd + 6), L(dx - 6.4, y0 - 2.2, hd + 6)], [128, 120, 108], 1, 7));
  }

  function build(sortie) {
    currentMap = sortie.map || 0;
    if (cache[sortie.id]) return cache[sortie.id];
    const MP = MAPS[currentMap];
    const R = rng(sortie.seed), polys = [], lanterns = [], trees = [], obstacles = []; // v66 solid components
    // ---- airfield corridor: single source for strip z-ranges + exclusion ----
    const AIR = [{ z0: -420, z1: 120 }, { z0: 4380, z1: 4920 }];
    const sstep = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
    const bump = (z, a, b, c, d) => sstep(a, b, z) * (1 - sstep(c, d, z));
    // clear = graded half-width 118, approach/departure funnel widening past the
    // ends, east apron+equipment pad, final east hangar. pad = object radius.
    function inClear(x, z, pad) {
      pad = pad || 0;
      for (const s of AIR) {
        if (z > s.z0 - 190 - pad && z < s.z1 + 190 + pad) {
          const beyond = Math.max(s.z0 - z, z - s.z1, 0);
          if (Math.abs(x) < 118 + pad + beyond * 0.30) return true;
        }
        const apZ0 = s.z0 + (s.z1 - s.z0) * 0.52, apZ1 = s.z1 - 16;
        if (x > 52 - pad && x < 218 + pad && z > apZ0 - 110 - pad && z < apZ1 + 46 + pad) return true;
      }
      if (x > 192 - pad && x < 292 + pad && z > 4540 - pad && z < 4862 + pad) return true; // both east hangars
      return false;
    }
    // river: raw course crossed the departure strip and clipped the final one.
    // Smooth-min deflection bends it west around both airfields, rejoining the
    // raw course well past the strip ends (crossing z~730 / z~5350, off-strip).
    const riverRaw = z => MP.riverAmp * Math.sin(z / 730) + 52 * Math.sin(z / 310 + 1.7) + MP.riverOff;
    const smin = (a, b, k) => { const h = clamp01(0.5 + 0.5 * (b - a) / k); return b + (a - b) * h - k * h * (1 - h); };
    const riverCx = z => {
      const raw = riverRaw(z);
      const w = Math.max(bump(z, -980, -620, 300, 860), bump(z, 3580, 4140, 5050, 5620));
      return raw + (smin(raw, -178, 85) - raw) * w;
    };
    // roads: west road skirted the departure fence (x~-119), east road ran
    // across the final apron/hangar. Deflect both around the airfields.
    const roadXOf = (side, z) => {
      let x = side * (325 + 168 * Math.sin(z / 540 + side * 1.3) + 38 * Math.sin(z / 211 + side));
      if (side < 0) x -= 42 * bump(z, -680, -460, 210, 470);
      else x += 148 * bump(z, 4280, 4580, 4960, 5320);
      return x;
    };

    // ================= terrain: jittered mesh, noise colour =================
    const STEP = 62.5, X0 = -1000, NX = 32, Z0 = -500, NZ = 96;
    const VX = (xi, zi) => X0 + xi * STEP + (xi > 0 && xi < NX ? (hash(xi * 3.1, zi * 7.7) - 0.5) * 27 : 0);
    const VZ = (xi, zi) => Z0 + zi * STEP + (zi > 0 && zi < NZ ? (hash(xi * 5.3, zi * 2.9) - 0.5) * 27 : 0);
    const PAL = [
      { deepF: [16, 66, 36], olive: [48, 102, 36], sage: [84, 126, 52], dry: [172, 128, 58],
        rockC: [88, 80, 72], earth: [116, 82, 48], haze: [64, 96, 88],
        crop: [[54, 138, 44], [34, 116, 42], [88, 152, 48], [196, 150, 56], [26, 104, 52], [150, 116, 52]] },
      { deepF: [14, 78, 52], olive: [36, 116, 62], sage: [92, 150, 84], dry: [196, 168, 96],
        rockC: [96, 92, 78], earth: [128, 104, 64], haze: [70, 110, 104],
        crop: [[44, 150, 70], [30, 128, 66], [110, 168, 80], [210, 180, 92], [24, 116, 74], [160, 170, 90]] },
      { deepF: [24, 58, 30], olive: [62, 92, 34], sage: [104, 118, 54], dry: [188, 128, 62],
        rockC: [122, 82, 62], earth: [140, 92, 54], haze: [88, 92, 78],
        crop: [[66, 124, 40], [48, 106, 36], [120, 140, 52], [204, 146, 58], [40, 98, 46], [166, 124, 56]] },
    ][currentMap];
    const deepF = PAL.deepF, olive = PAL.olive, sage = PAL.sage, dry = PAL.dry,
          rockC = PAL.rockC, earth = PAL.earth, haze = PAL.haze;
    const cropCols = PAL.crop;
    for (let zi = 0; zi < NZ; zi++) for (let xi = 0; xi < NX; xi++) {
      const x0 = X0 + xi * STEP, z0 = Z0 + zi * STEP, cx = x0 + STEP / 2, cz = z0 + STEP / 2, ax = Math.abs(cx);
      const hC = groundH(cx, cz);
      const gx = (groundH(cx + 30, cz) - groundH(cx - 30, cz)) / 60;
      const gz = (groundH(cx, cz + 30) - groundH(cx, cz - 30)) / 60;
      const slope = Math.min(1, Math.hypot(gx, gz) * 1.15);
      const n1 = fbm(cx * 0.0038 + 3, cz * 0.0038), n2 = fbm(cx * 0.017 + 21, cz * 0.017 + 5);
      let col = mix(deepF, olive, clamp01(n1 * 1.5 - 0.18));
      col = mix(col, sage, clamp01(n2 * 1.3 - 0.42) * 0.55);
      if (n2 > 0.62) col = mix(col, dry, (n2 - 0.62) * 1.5);              // dry scrub tongues
      if (ax < 300) col = mix(col, [52, 118, 44], 0.6);                  // valley floor base
      // terrace band tint with wobbling boundary (noise-perturbed height)
      if (ax > 250 && ax < 760) { const band = Math.floor((hC + (n1 - 0.5) * 22) / 15);
        if (band % 2) col = mix(col, sage, 0.22); else col = mix(col, olive, 0.18); }
      col = mix(col, slope > 0.62 ? rockC : earth, clamp01((slope - 0.38) * 1.6) * 0.62); // steep = rock/earth
      col = mix(col, haze, clamp01((hC - 165) / 190) * 0.1);             // altitude haze
      const f = (0.78 + Math.max(-0.34, Math.min(0.46, gx * 0.95 - gz * 0.26))) * (0.9 + n2 * 0.2);
      col = shade(col, f);
      const v00 = [VX(xi, zi), 0, VZ(xi, zi)], v10 = [VX(xi + 1, zi), 0, VZ(xi + 1, zi)],
            v11 = [VX(xi + 1, zi + 1), 0, VZ(xi + 1, zi + 1)], v01 = [VX(xi, zi + 1), 0, VZ(xi, zi + 1)];
      for (const v of [v00, v10, v11, v01]) v[1] = groundH(v[0], v[2]);
      if (hash(xi, zi * 3) < 0.5) {
        polys.push(P([v00, v10, v11], shade(col, 1.05)));
        polys.push(P([v00, v11, v01], shade(col, 0.9)));
      } else {
        polys.push(P([v00, v10, v01], shade(col, 0.94)));
        polys.push(P([v10, v11, v01], shade(col, 1.03)));
      }
      // irregular overlay patch: forest scrub / dry / rock tongue inside cell
      if (hash(xi * 7 + 1, zi * 5) < 0.42) {
        const px = cx + (hash(xi, zi) - 0.5) * 26, pz = cz + (hash(zi, xi) - 0.5) * 26;
        const pr = 17 + hash(xi * 3, zi) * 24, pts = [];
        if (!inClear(px, pz, pr * 1.25)) {
        for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283 + hash(xi, zi + k) * 0.7;
          const rr = pr * (0.55 + hash(xi + k, zi) * 0.65);
          const qx = px + Math.cos(a) * rr * 1.25, qz = pz + Math.sin(a) * rr * 0.8;
          pts.push([qx, groundH(qx, qz) + 1.2, qz]); }
        const kind = hash(xi * 11, zi * 7);
        const pc = ax > 330 ? (kind < 0.5 ? shade(deepF, 0.9 + n2 * 0.35) : kind < 0.78 ? dry : rockC)
                            : (kind < 0.55 ? shade(olive, 1.12) : dry);
        polys.push(P(pts, shade(pc, 0.86 + n1 * 0.3), 0.82, 12));
        }
      }
      // gully streak running down-slope toward the river
      if (ax > 360 && hash(xi * 13, zi * 3) < 0.2) {
        const sx = cx + (hash(xi, zi * 9) - 0.5) * 30, dir = -Math.sign(cx), gl = 46 + hash(zi, xi) * 40;
        polys.push(P([[sx, groundH(sx, cz) + 1.4, cz - 4], [sx, groundH(sx, cz) + 1.4, cz + 5],
                      [sx + dir * gl, groundH(sx + dir * gl, cz + 8) + 1.4, cz + 11],
                      [sx + dir * gl, groundH(sx + dir * gl, cz + 2) + 1.4, cz + 3]],
                     mix(earth, deepF, 0.35), 0.72, 13));
      }
      // terrace riser: earth wall + pale lip where ground steps down to river
      if (ax > 250 && ax < 840) {
        const innerX = cx > 0 ? x0 : x0 + STEP;
        const hIn = groundH(innerX, cz), hOut = groundH(cx + Math.sign(cx) * STEP * 0.5, cz);
        if (hOut - hIn >= 12) {
          const riser = mix(earth, rockC, hash(xi, zi) * 0.6);
          const zz0 = z0 + hash(xi, zi * 2) * 10, zz1 = z0 + STEP - hash(zi, xi * 2) * 10;
          polys.push(P([[innerX, hIn + 1, zz0], [innerX, hIn + 1, zz1], [innerX, hIn - 14, zz1], [innerX, hIn - 14, zz0]],
                       shade(riser, 0.82 + hash(zi, xi) * 0.25), 1, 5));
          polys.push(P([[innerX - Math.sign(cx) * 5.5, hIn + 1.7, zz0], [innerX, hIn + 1.7, zz0],
                        [innerX, hIn + 1.7, zz1], [innerX - Math.sign(cx) * 5.5, hIn + 1.7, zz1]],
                       [196, 168, 112], 0.9, 13));
          if (hash(xi * 3, zi) < 0.5) // stone speckle on riser
            polys.push(P([[innerX - Math.sign(cx) * 0.8, hIn - 6, zz0 + 14], [innerX - Math.sign(cx) * 0.8, hIn - 6, zz0 + 30],
                          [innerX - Math.sign(cx) * 0.8, hIn - 11, zz0 + 30], [innerX - Math.sign(cx) * 0.8, hIn - 11, zz0 + 14]],
                         shade(rockC, 1.1), 0.8, 7));
        }
      }
      // valley field parcel: jittered inset, crop / gold / flooded mirror / fallow
      if (ax < 325 && Math.abs(cx - riverCx(cz)) > 88 && !inClear(cx, cz, 50) && hash(xi * 5, zi * 11) < 0.82) {
        const ins = 4 + hash(xi, zi * 4) * 7;
        const j = k => (hash(xi + k * 3, zi + k) - 0.5) * 13;
        const fp = [[x0 + ins + j(1), z0 + ins + j(2)], [x0 + STEP - ins + j(3), z0 + ins + j(4)],
                    [x0 + STEP - ins + j(5), z0 + STEP - ins + j(6)], [x0 + ins + j(7), z0 + STEP - ins + j(8)]]
                   .map(q => [q[0], groundH(q[0], q[1]) + 1.5, q[1]]);
        const kind = hash(xi * 17, zi * 13);
        let fc = cropCols[(kind * cropCols.length) | 0];
        const flooded = kind > 0.93 && Math.abs(cx - riverCx(cz)) > 150; // v15 contained
        if (flooded) fc = [36, 128, 122];
        polys.push(P(fp, shade(fc, 0.88 + n2 * 0.26), 1, 12));
        if (flooded) { // dawn reflection streak on mirror paddy
          polys.push(P([[cx - 16, 2.6, cz - 20], [cx - 6, 2.6, cz - 20], [cx + 2, 2.6, cz + 22], [cx - 9, 2.6, cz + 22]],
                       [226, 178, 116], 0.2, 16));
        } else if (kind < 0.72) { // crop rows, direction varies per parcel
          const alongZ = hash(xi, zi * 19) < 0.5;
          for (let rI = 0; rI < 2; rI++) { const t = 0.3 + rI * 0.38;
            if (alongZ) { const rx = x0 + STEP * t;
              polys.push(P([[rx - 2, groundH(rx, z0 + 8) + 2.1, z0 + 8], [rx + 2, groundH(rx, z0 + 8) + 2.1, z0 + 8],
                            [rx + 2, groundH(rx, z0 + STEP - 8) + 2.1, z0 + STEP - 8], [rx - 2, groundH(rx, z0 + STEP - 8) + 2.1, z0 + STEP - 8]],
                           shade(fc, 1.24), 0.66, 15));
            } else { const rz2 = z0 + STEP * t;
              polys.push(P([[x0 + 8, groundH(x0 + 8, rz2) + 2.1, rz2 - 2], [x0 + STEP - 8, groundH(x0 + STEP - 8, rz2) + 2.1, rz2 - 2],
                            [x0 + STEP - 8, groundH(x0 + STEP - 8, rz2) + 2.1, rz2 + 2], [x0 + 8, groundH(x0 + 8, rz2) + 2.1, rz2 + 2]],
                           shade(fc, 0.74), 0.66, 15));
            } }
        }
        if (hash(xi * 23, zi) < 0.42) // hedgerow along one parcel edge, jagged
          polys.push(P([[x0 + 3, groundH(x0 + 3, z0 + 3) + 3.4, z0 + 3], [x0 + STEP * 0.5, groundH(cx, z0) + 5.4, z0 + 1],
                        [x0 + STEP - 3, groundH(x0 + STEP - 3, z0 + 3) + 3.4, z0 + 4],
                        [x0 + STEP - 3, groundH(x0 + STEP - 3, z0 + 3) + 1.6, z0 + 7], [x0 + 3, groundH(x0 + 3, z0 + 3) + 1.6, z0 + 7]],
                       [18, 74, 34], 1, 17));
      }
    }
    // forested slope mounds: canopy bumps clustered by noise — hills stop being flat
    for (let mz = -460; mz < 5480; mz += 63) for (const side of [-1, 1])
      for (let mx = 330; mx < 985; mx += 63) {
        const x = side * (mx + (hash(mx, mz) - 0.5) * 34), z = mz + (hash(mz, mx) - 0.5) * 34;
        const dens = fbm(x * 0.0028 + 31, z * 0.0028 + 8);
        if (hash(mx * 1.7, mz * 2.3) > dens * 1.5 - 0.04) continue;
        const y = groundH(x, z), r = 24 + hash(mx, mz * 3) * 22, pts = [];
        for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283 + hash(mx + k, mz) * 0.6;
          const rr = r * (0.6 + hash(mx, mz + k) * 0.62);
          const qx = x + Math.cos(a) * rr * 1.2, qz = z + Math.sin(a) * rr * 0.82;
          pts.push([qx, groundH(qx, qz) + 3.2, qz]); }
        const base = mix(deepF, olive, hash(mx * 3, mz) * 0.7);
        polys.push(P(pts, shade(base, 0.8 + hash(mz, mx) * 0.36), 1, 11));
        const tp = pts.map(q => [x + (q[0] - x) * 0.55 + r * 0.22, q[1] + 5.5, z + (q[2] - z) * 0.55]);
        if (hash(mx * 5, mz) < 0.78) polys.push(P(tp, shade(base, 1.22), 1, 13)); // dawn-lit canopy top
      }
    // rock outcrops with strata
    for (let i = 0; i < 108; i++) {
      const side = R() < 0.5 ? -1 : 1, x = side * (380 + R() * 560), z = -420 + R() * 5800;
      const y = groundH(x, z), rw = 15 + R() * 30, rh2 = 7 + R() * 16;
      polys.push(P([[x - rw, y + 1, z], [x - rw * 0.35, y + rh2, z - 9], [x + rw * 0.45, y + rh2 * 0.72, z + 7], [x + rw, y + 1, z + 11]],
                   shade(rockC, 0.85 + R() * 0.3), 0.96, 14));
      polys.push(P([[x - rw * 0.35, y + rh2, z - 9], [x + rw * 0.18, y + rh2 * 1.22, z + 2], [x + rw * 0.45, y + rh2 * 0.72, z + 7]],
                   shade(rockC, 1.14), 0.96, 15));
      polys.push(P([[x - rw * 0.6, y + rh2 * 0.45, z + 3], [x + rw * 0.6, y + rh2 * 0.38, z + 9],
                    [x + rw * 0.6, y + rh2 * 0.3, z + 10], [x - rw * 0.6, y + rh2 * 0.36, z + 4]],
                   shade(earth, 0.82), 0.9, 16));
    }
    // layered hazy ridges beyond the terrain edge + closing the north horizon
    function ridge(side, baseX, hMin, hMax, col, alpha, bias, seedOff) {
      let prev = null;
      for (let z = -700; z <= 5800; z += 185) {
        const peak = hMin + fbm(z * 0.0016 + seedOff, side * 3.7) * (hMax - hMin);
        const px = side * (baseX + (fbm(z * 0.004 + seedOff, 1.2) - 0.5) * 130);
        const cur = { z, peak, px };
        if (prev) {
          polys.push(P([[side * (baseX - 60), -30, prev.z], [prev.px, prev.peak, prev.z],
                        [cur.px, cur.peak, cur.z], [side * (baseX - 60), -30, cur.z]], col, alpha, bias));
          polys.push(P([[prev.px, prev.peak, prev.z], [side * (baseX - 60), -30, prev.z],
                        [(prev.px + cur.px) / 2, Math.min(prev.peak, cur.peak) * 0.55, (prev.z + cur.z) / 2]],
                       shade(col, side > 0 ? 1.1 : 0.86), alpha * 0.85, bias + 1));
          // textured face: solid forest/rock facet bands + dark gullies + pale rock near crest
          const bx0 = side * (baseX - 60);
          const lp = (q, t) => [q.px + (bx0 - q.px) * t, q.peak + (-30 - q.peak) * t, q.z];
          for (let k = 0; k < 3; k++) {
            const t0 = 0.16 + k * 0.27, t1 = t0 + 0.24, hh = hash(prev.z * 0.37 + k * 13, side * 7 + seedOff);
            const fc2 = hh < 0.62 ? mix(col, [14, 54, 34], 0.55) : hh < 0.85 ? mix(col, [74, 66, 58], 0.6) : shade(col, 1.22);
            polys.push(P([lp(prev, t0), lp(cur, t0 + (hh - 0.5) * 0.08), lp(cur, t1), lp(prev, t1 - (hh - 0.5) * 0.06)],
                         fc2, Math.min(1, alpha + 0.04), bias + 2 + k));
          }
          for (let k = 0; k < 2; k++) { // gully streaks running off the crest
            const u = 0.25 + hash(prev.z, k * 31 + seedOff) * 0.55;
            const gx3 = prev.px + (cur.px - prev.px) * u, gy3 = prev.peak + (cur.peak - prev.peak) * u, gz3 = prev.z + (cur.z - prev.z) * u;
            const ex = gx3 + (bx0 - gx3) * 0.55, ey = gy3 + (-30 - gy3) * 0.55;
            polys.push(P([[gx3 - 7, gy3, gz3], [gx3 + 7, gy3, gz3], [ex + 20, ey, gz3 + 26], [ex - 20, ey, gz3 - 26]],
                         mix(col, [10, 38, 30], 0.65), 0.92, bias + 6));
            if (hash(prev.z, k * 47 + seedOff) < 0.6) // exposed rock patch under crest
              polys.push(P([[gx3 - 26, gy3 - 14, gz3 - 30], [gx3 + 8, gy3 - 4, gz3 + 6], [gx3 + 30, gy3 - 42, gz3 + 38], [gx3 - 6, gy3 - 62, gz3 + 2]],
                           [128, 120, 106], 0.9, bias + 7));
          }
        }
        prev = cur;
      }
    }
    ridge(-1, 1420, 400, 660, [36,72,78], 0.98, -46, 40);
    ridge(1, 1420, 400, 660, [42,78,80], 0.98, -46, 71);
    ridge(-1, 1060, 250, 450, [30, 72, 56], 1, -32, 12);
    ridge(1, 1060, 250, 450, [38, 82, 60], 1, -32, 53);
    for (const [rz, seedOff] of [[5720, 91], [-780, 97]]) { // transverse end ridges
      let prev = null;
      for (let x = -1500; x <= 1500; x += 200) {
        const peak = 300 + fbm(x * 0.0018 + seedOff, rz * 0.01) * 320;
        if (prev) polys.push(P([[prev.x, -30, rz], [prev.x, prev.peak, rz], [x, peak, rz], [x, -30, rz]],
                               [34,68,70], 0.98, -44));
        prev = { x, peak };
      }
    }

    // ================= river: wobbling banks, bars, reeds, reflection =================
    const riverW = z => MP.riverW + Math.sin(z / 380) * 9 + Math.sin(z / 127) * 4 + (fbm(z * 0.01, 4.4) - 0.5) * 14; // v17 wide like v14
    for (let z = -500; z < 5700; z += 40) {
      const a = riverCx(z), b = riverCx(z + 40), wa = riverW(z), wb = riverW(z + 40);
      const jA = (hash(z, 61) - 0.5) * 9, jB = (hash(z + 40, 61) - 0.5) * 9;
      // outer grass bank, irregular edge; wet mud band; then water gradient strips
      for (const sd of [-1, 1]) {
        polys.push(P([[a + sd * (wa + 3), 2.2, z], [a + sd * (wa + 21 + jA), 2.2, z],
                      [b + sd * (wb + 21 + jB), 2.2, z + 40], [b + sd * (wb + 3), 2.2, z + 40]],
                     mix([26, 92, 40], dry, hash(z, sd * 3) * 0.3), 1, 17));
        polys.push(P([[a + sd * (wa - 5), 2.7, z], [a + sd * (wa + 5), 2.7, z],
                      [b + sd * (wb + 5), 2.7, z + 40], [b + sd * (wb - 5), 2.7, z + 40]],
                     mix([96, 76, 52], [70, 60, 44], hash(z, sd)), 1, 19)); // wet mud
      }
      const stripsR = [[-1, -0.58, [20, 96, 88]], [-0.58, -0.16, [10, 78, 96]],
                       [-0.16, 0.26, [6, 64, 92]], [0.26, 0.66, [12, 88, 100]], [0.66, 1, [28, 108, 96]]];
      for (const [f0, f1, rc] of stripsR) {
        const wob = (hash(z, f0 * 13) - 0.5) * 5;
        polys.push(P([[a + f0 * wa + wob, 3.2, z], [a + f1 * wa + wob, 3.2, z],
                      [b + f1 * wb - wob, 3.2, z + 40], [b + f0 * wb - wob, 3.2, z + 40]],
                     shade(rc, 0.92 + hash(z, f0 * 10) * 0.16), 1, 21));
      }
      // broken dawn reflection: warm dashes clustered east-of-centre, never a line
      if (hash(z, 37) < 0.55) for (let k = 0; k < 2; k++) {
        const off = wa * (0.05 + hash(z, 39 + k) * 0.5), zz = z + hash(z, 41 + k) * 22, ln = 9 + hash(z, 43 + k) * 15;
        polys.push(P([[a + off - 3.2, 4.5, zz], [a + off + 3.2, 4.5, zz], [a + off + 2.4, 4.5, zz + ln], [a + off - 2.4, 4.5, zz + ln]],
                     [232, 178, 110], 0.22, 27));
      }
      if (hash(z, 9) < 0.5) { // foam / current stroke, offset random
        const off = (hash(z, 5) - 0.5) * wa * 1.15;
        polys.push(P([[a + off - 6, 4.2, z + 5], [a + off + 6, 4.2, z + 5], [b + off + 4, 4.2, z + 30], [b + off - 4, 4.2, z + 30]],
                     [170, 204, 196], 0.12, 26));
      }
      if (hash(z, 31) < 0.3) { // elongated sandbar with gravel speckle + grass tuft
        const sd2 = hash(z, 33) < 0.5 ? -1 : 1, sx = a + sd2 * wa * 0.48, sl = 30 + hash(z, 35) * 34;
        polys.push(P([[sx - 13, 4.3, z + 2], [sx + 7, 4.3, z + 8], [sx + 12, 4.3, z + sl * 0.6],
                      [sx + 3, 4.3, z + sl], [sx - 9, 4.3, z + sl * 0.72]],
                     mix([158, 132, 92], dry, hash(z, 36) * 0.35), 1, 25));
        for (let k = 0; k < 3; k++) { const gx2 = sx + (hash(z, 50 + k) - 0.5) * 14, gz2 = z + 8 + hash(z, 55 + k) * sl * 0.7;
          polys.push(P([[gx2 - 2.6, 4.8, gz2], [gx2 + 2.6, 4.8, gz2], [gx2, 4.8, gz2 + 4.4]], shade(rockC, 0.9 + k * 0.12), 0.9, 28)); }
        polys.push(P([[sx - 6, 4.6, z + sl * 0.4], [sx, 13, z + sl * 0.44], [sx + 6, 4.6, z + sl * 0.4]], [40, 104, 44], 1, 28));
      }
      if (hash(z, 41) < 0.26) { // mid-stream rocks with foam collar
        const rx = a + (hash(z, 43) - 0.5) * wa, rs = 5 + hash(z, 47) * 8;
        polys.push(P([[rx - rs - 4, 4.0, z + 14], [rx + rs + 4, 4.0, z + 14], [rx + rs, 4.0, z + 30], [rx - rs, 4.0, z + 30]],
                     [188, 206, 200], 0.35, 24));
        polys.push(P([[rx - rs, 4.2, z + 18], [rx - rs * 0.2, 4.2 + rs * 0.85, z + 21], [rx + rs * 0.5, 4.2 + rs * 0.55, z + 24], [rx + rs, 4.2, z + 27]],
                     shade(rockC, 0.95), 1, 29));
      }
      if (hash(z, 71) < 0.52) { // reed bed at one bank: thin leaning blades
        const sd3 = hash(z, 73) < 0.5 ? -1 : 1;
        for (let k = 0; k < 3; k++) { const rx = a + sd3 * (wa - 2 + hash(z, 75 + k) * 7), rz2 = z + hash(z, 80 + k) * 36;
          const rh3 = 13 + hash(z, 85 + k) * 12, lean = (hash(z, 90 + k) - 0.5) * 7;
          polys.push(P([[rx - 1.5, 2.6, rz2], [rx + 1.5, 2.6, rz2], [rx + lean, 2.6 + rh3, rz2 + 2]],
                       k % 2 ? [44, 116, 48] : [70, 134, 56], 1, 28)); }
      }
      if (hash(z, 95) < 0.16) { // fallen log across the shallows
        const lx = a + (hash(z, 97) - 0.5) * wa * 0.6;
        polys.push(P([[lx - 26, 5, z + 16], [lx + 24, 5, z + 26], [lx + 24, 8.4, z + 26], [lx - 26, 8.4, z + 16]], [96, 72, 50], 1, 29));
        polys.push(P([[lx + 24, 5, z + 26], [lx + 28, 6.6, z + 27], [lx + 24, 8.4, z + 26]], [168, 140, 104], 1, 30));
      }
    }
    // oxbow ponds beside the river: still mirror water, reed ring
    for (const [pz, sd] of [[640, -1], [1760, -1], [2920, 1], [3640, -1], [3320, 1]]) { // oxbows kept off both strips
      const px = riverCx(pz) + sd * (150 + hash(pz, 3) * 40), pr = 34 + hash(pz, 5) * 16, pts = []; // v15 contained
      for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283;
        const rr = pr * (0.72 + hash(pz + k, 7) * 0.45);
        pts.push([px + Math.cos(a) * rr * 1.3, 2.9, pz + Math.sin(a) * rr * 0.72]); }
      polys.push(P(pts, [22, 98, 102], 1, 20));
      polys.push(P(pts.map(q => [px + (q[0] - px) * 0.62 + 9, 3.6, pz + (q[2] - pz) * 0.62]),
                   [96, 152, 146], 0.35, 24));
      polys.push(P([[px - 8, 4.1, pz - pr * 0.4], [px + 3, 4.1, pz - pr * 0.4], [px + 12, 4.1, pz + pr * 0.42], [px + 1, 4.1, pz + pr * 0.42]],
                   [228, 176, 110], 0.18, 26));
      for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283 + hash(pz, k);
        const rx = px + Math.cos(a) * pr * 1.24, rz2 = pz + Math.sin(a) * pr * 0.7;
        polys.push(P([[rx - 2, 2.6, rz2], [rx + 2, 2.6, rz2], [rx + 3, 17 + hash(pz, k + 9) * 8, rz2 + 2]],
                     [44, 116, 52], 1, 27)); }
    }
    // moored river boats: hull, canopy, lantern
    for (const bz of [1180, 2680, 4180]) {
      const bx = riverCx(bz) + riverW(bz) * 0.55, by = 3.4;
      polys.push(P([[bx - 9, by, bz - 34], [bx + 9, by, bz - 34], [bx + 7, by + 8, bz + 26], [bx, by + 11, bz + 40], [bx - 7, by + 8, bz + 26]],
                   [110, 74, 50], 1, 29));
      polys.push(P([[bx - 8, by + 8, bz - 30], [bx + 8, by + 8, bz - 30], [bx + 6, by + 9.5, bz + 24], [bx - 6, by + 9.5, bz + 24]],
                   [150, 112, 74], 1, 30));
      polys.push(P([[bx - 8, by + 9, bz - 22], [bx, by + 21, bz - 22], [bx, by + 21, bz + 12], [bx - 8, by + 9, bz + 12]], [168, 128, 84], 1, 30));
      polys.push(P([[bx + 8, by + 9, bz - 22], [bx + 8, by + 9, bz + 12], [bx, by + 21, bz + 12], [bx, by + 21, bz - 22]], [140, 104, 68], 1, 30));
      lanterns.push({ x: bx, y: by + 26, z: bz + 30, s: 10, warm: 0.95 });
    }
    // arched footbridges: stone abutments, plank deck, rails both sides, lanterns
    for (const bz of [920, 2480, 3680]) { // 3680: clear of final approach funnel
      const bx = riverCx(bz);
      for (const sd of [-1, 1])
        box(polys, bx + sd * 102, 0, bz, 26, 15, 34, [128, 120, 108], [104, 98, 90], 0, false, { style: 4, thatch: false });
      for (let k = 0; k < 9; k++) {
        const u0 = k / 9, u1 = (k + 1) / 9;
        const xA = bx - 98 + u0 * 196, xB = bx - 98 + u1 * 196;
        const yA = 9 + Math.sin(u0 * Math.PI) * 21, yB = 9 + Math.sin(u1 * Math.PI) * 21;
        polys.push(P([[xA, yA, bz - 13], [xB, yB, bz - 13], [xB, yB, bz + 13], [xA, yA, bz + 13]],
                     shade([148, 108, 70], 0.88 + hash(bz, k) * 0.26), 1, 30));
        for (const sd of [-1, 1]) {
          polys.push(P([[xA, yA + 10, bz + sd * 13], [xB, yB + 10, bz + sd * 13],
                        [xB, yB + 12.6, bz + sd * 13], [xA, yA + 12.6, bz + sd * 13]], [104, 72, 46], 1, 31));
          polys.push(P([[xA, yA + 5, bz + sd * 13], [xB, yB + 5, bz + sd * 13],
                        [xB, yB + 6.4, bz + sd * 13], [xA, yA + 6.4, bz + sd * 13]], [120, 86, 54], 1, 31));
        }
        if (k % 2 === 0) for (const sd of [-1, 1])
          polys.push(P([[xA - 1.8, yA, bz + sd * 13], [xA + 1.8, yA, bz + sd * 13],
                        [xA + 1.8, yA + 12, bz + sd * 13], [xA - 1.8, yA + 12, bz + sd * 13]], [92, 64, 42], 1, 31));
      }
      for (const sx of [-70, 0, 70]) {
        const y = 9 + Math.sin((sx + 98) / 196 * Math.PI) * 21;
        polys.push(P([[bx + sx - 2, y, bz - 15], [bx + sx + 2, y, bz - 15],
                      [bx + sx + 2, y + 17, bz - 15], [bx + sx - 2, y + 17, bz - 15]], [80, 56, 38]));
        lanterns.push({ x: bx + sx, y: y + 22, z: bz - 15, s: 11, warm: 1 });
      }
      for (let k = 0; k < 5; k++) { // stepping stones below the bridge
        const sx = bx - 44 + k * 22 + (hash(bz, k) - 0.5) * 8, sz = bz + 42 + (hash(k, bz) - 0.5) * 10;
        polys.push(P([[sx - 8, 4.4, sz], [sx, 4.4, sz - 6], [sx + 8, 4.4, sz], [sx + 2, 4.4, sz + 6]],
                     shade(rockC, 0.95 + hash(k, bz) * 0.2), 1, 28));
      }
    }
    // ================= winding hill roads =================
    for (const side of [-1, 1]) {
      const roadX = z => roadXOf(side, z);
      for (let z = -420; z < 5400; z += 46) {
        const a = roadX(z), b = roadX(z + 46);
        if (inClear((a + b) / 2, z + 23, 20)) continue;
        const wa = 13.5 + Math.sin(z / 300 + side) * 2.6, wb = 13.5 + Math.sin((z + 46) / 300 + side) * 2.6;
        const yA = groundH(a, z), yB = groundH(b, z + 46);
        polys.push(P([[a - wa, groundH(a - wa, z) + 3, z], [a + wa, groundH(a + wa, z) + 3, z],
                      [b + wb, groundH(b + wb, z + 46) + 3, z + 46], [b - wb, groundH(b - wb, z + 46) + 3, z + 46]],
                     shade(mix([144, 120, 84], dry, hash(z, side) * 0.45), 0.92 + hash(z, side * 7) * 0.16), 0.97, 18));
        for (const rt of [-0.42, 0.42]) // twin wheel ruts following the curve
          polys.push(P([[a + rt * wa - 2.4, yA + 3.9, z], [a + rt * wa + 2.4, yA + 3.9, z],
                        [b + rt * wb + 2.4, yB + 3.9, z + 46], [b + rt * wb - 2.4, yB + 3.9, z + 46]],
                       [112, 94, 68], 0.55, 20));
        if (hash(z, side * 11) < 0.4) // grass strip down the middle of a little-used stretch
          polys.push(P([[a - 3, yA + 4.1, z], [a + 3, yA + 4.1, z], [b + 3, yB + 4.1, z + 46], [b - 3, yB + 4.1, z + 46]],
                       [92, 114, 70], 0.6, 21));
        // cut bank uphill, retaining wall + stones downhill
        polys.push(P([[a + side * wa, groundH(a + side * wa, z) + 3.2, z], [a + side * (wa + 13), groundH(a + side * (wa + 13), z) + 12, z],
                      [b + side * (wb + 13), groundH(b + side * (wb + 13), z + 46) + 12, z + 46], [b + side * wb, groundH(b + side * wb, z + 46) + 3.2, z + 46]],
                     mix(earth, olive, 0.35), 0.95, 16));
        polys.push(P([[a - side * wa, groundH(a - side * wa, z) + 3.2, z], [a - side * (wa + 5), groundH(a - side * (wa + 5), z) - 8, z],
                      [b - side * (wb + 5), groundH(b - side * (wb + 5), z + 46) - 8, z + 46], [b - side * wb, groundH(b - side * wb, z + 46) + 3.2, z + 46]],
                     shade(rockC, 0.86), 1, 16));
        if (hash(z, side * 13) < 0.55) { const sx = a - side * (wa + 2), sy = groundH(sx, z + 20);
          polys.push(P([[sx - 4, sy - 4, z + 12], [sx + 4, sy - 4, z + 12], [sx + 4, sy + 3, z + 12], [sx - 4, sy + 3, z + 12]],
                       shade(rockC, 1.05), 1, 19)); }
        if (hash(z, side * 17) < 0.3) { // dust / gravel spill across the surface
          const dx = a + (hash(z, 19) - 0.5) * wa;
          polys.push(P([[dx - 12, yA + 4, z + 8], [dx + 13, yA + 4, z + 14], [dx + 9, yB + 4, z + 36], [dx - 14, yB + 4, z + 30]],
                       [172, 152, 114], 0.45, 20));
        }
      }
      for (let z = -200; z < 5300; z += 185) { // lantern poles along the road
        const x = roadX(z) + side * 24, y = groundH(x, z);
        if (inClear(x, z, 14)) continue;
        polys.push(P([[x - 2.2, y, z], [x + 2.2, y, z], [x + 1.6, y + 30, z], [x - 1.6, y + 30, z]], [84, 60, 40]));
        polys.push(P([[x - 7, y + 27, z], [x + 7, y + 27, z], [x + 7, y + 29.4, z], [x - 7, y + 29.4, z]], [96, 70, 46]));
        lanterns.push({ x, y: y + 36, z, s: 13, warm: 1 });
      }
      for (let z = -320; z < 5350; z += 138) { // guard posts on the outer (downhill) edge
        const x = roadX(z) - side * 19, y = groundH(x, z);
        if (inClear(x, z, 14)) continue;
        polys.push(P([[x - 2, y, z], [x + 2, y, z], [x + 2, y + 13, z], [x - 2, y + 13, z]],
                     hash(z, side) < 0.5 ? [210, 202, 188] : [178, 84, 64], 1, 22));
      }
    }
    // telegraph line along the east road: poles, crossarms, sagging wires
    (() => {
      const roadX = z => roadXOf(1, z);
      let prev = null;
      for (let z = -300; z < 5350; z += 235) {
        const x = roadX(z) + 34, y = groundH(x, z), top = y + 54;
        if (inClear(x, z, 12)) { prev = null; continue; }
        polys.push(P([[x - 2.4, y, z], [x + 2.4, y, z], [x + 1.7, top, z], [x - 1.7, top, z]], [78, 58, 40]));
        polys.push(P([[x - 13, top - 6, z], [x + 13, top - 6, z], [x + 13, top - 3.4, z], [x - 13, top - 3.4, z]], [92, 68, 46]));
        if (prev) for (const off of [-11, 11]) for (let k = 0; k < 4; k++) {
          const t0 = k / 4, t1 = (k + 1) / 4;
          const sag = t => Math.sin(t * Math.PI) * 9;
          const p0 = [prev.x + off + (x - prev.x) * t0, prev.top - 4.6 + (top - prev.top) * t0 - sag(t0), prev.z + (z - prev.z) * t0];
          const p1 = [prev.x + off + (x - prev.x) * t1, prev.top - 4.6 + (top - prev.top) * t1 - sag(t1), prev.z + (z - prev.z) * t1];
          polys.push(P([[p0[0], p0[1] - 0.8, p0[2]], [p1[0], p1[1] - 0.8, p1[2]], [p1[0], p1[1] + 0.8, p1[2]], [p0[0], p0[1] + 0.8, p0[2]]],
                       [52, 50, 52], 0.85, 4));
        }
        prev = { x, top, z };
      }
    })();
    // cloud shadows + valley mist (irregular edges)
    for (let i = 0; i < 7; i++) {
      const x = (R() - 0.5) * 1300, z = -200 + R() * 5400, r = 130 + R() * 170, pts = [];
      if (inClear(x, z, r * 1.1)) continue; // huge alpha poly: centroid sort would wash the strip
      for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283, rr = r * (0.7 + hash(i, k) * 0.55);
        const px = x + Math.cos(a) * rr * 1.5, pz = z + Math.sin(a) * rr * 0.6;
        pts.push([px, groundH(px, pz) + 5, pz]); }
      polys.push(P(pts, [24, 46, 38], 0.06, 14));
    }
    for (let i = 0; i < 6; i++) {
      const mz = 200 + i * 860, my = 55 + (i % 4) * 26;
      for (let k = 0; k < 4; k++) { const x0 = -720 + k * 360;
        if (x0 < 150 && x0 + 360 > -150 && AIR.some(s => mz > s.z0 - 120 && mz < s.z1 + 120)) continue;
        polys.push(P([[x0, my + hash(i, k) * 12, mz], [x0 + 360, my + hash(i, k + 4) * 12, mz + 18],
                      [x0 + 360, my + 24 + hash(i, k + 8) * 10, mz + 92], [x0, my + 20, mz + 80]],
                     [234, 216, 198], 0.035, 8)); }
    }

    // ---- gates: 6 giant lantern rings ----
    // v60 gameplay fix (Akmal: gameplay harus bener-bener jalan): the raw
    // curve scale buried rings inside the valley walls on half the
    // sorties — sortie 3/7/11 gate 3 sat at x-674 y125-146 while the
    // terrain there is 285 high, gate 1 at y105 vs ground 126; sorties
    // 2/6/10 gate 3 y125-146 vs ground 216. Threading those rings meant
    // flying into the mountain. Gates now stay inside the flyable valley
    // (|x| <= 380) and always hang at least 118 above the terrain under
    // them (ring radius 72, so the whole ring clears the slope).
    // Sortie 0 (curve 0.7) coordinates are unchanged.
    const gates = [];
    for (let i = 0; i < 6; i++) {
      // lateral swing softened above the sortie-0 curve: raw curve 1.4+
      // demanded ~760 of sideways travel in 575 of z between rings,
      // a heading the plane cannot hold and still climb/dive.
      const swing = sortie.curve <= 0.72 ? Math.max(0.72, sortie.curve)
        : 0.72 + (sortie.curve - 0.72) * 0.38;
      const gx = Math.max(-380, Math.min(380,
        [-305, 345, -385, 305, -185, 0][i] * swing * MP.swing));
      const gz = 980 + i * 575;
      const ghG = groundH(gx, gz);
      const gy = Math.max([110, 270, 155, 310, 150, 95][i] + sortie.climb * (i / 5),
        ghG > 20 ? ghG + 118 : 0);
      gates.push({ x: gx, y: gy, z: gz, r: 72, idx: i });
    }
    const mailTargets = sortie.mail.map((m, k) => {
      const g = gates[m.afterGate];
      const side = k === 0 ? 1 : -1;
      const tz = g.z + 330;
      // v60: mail rings sit near the valley axis the route actually
      // flies, so the DROP WINDOW callout can really trigger.
      let tx = side * (60 + (sortie.id % 3) * 20);
      // v63 (Akmal: api jelek ada tengah sungai): a village fire cannot
      // burn in the river. Fire targets move onto the village bank —
      // at least 128 from the river centreline (houses are excluded
      // inside 106), |x| near 185 so the burning houses sit on the
      // flat village ground, not up the slope. The water ring grows
      // to r86 around the village so the bucket drop stays fair.
      if (sortie.mission === "fire") {
        const rc = riverCx(tz);
        let best = null, bestScore = 1e9;
        for (const sd of [-1, 1]) for (let off = 128; off <= 228; off += 10) {
          const x = rc + sd * off;
          const score = Math.abs(Math.abs(x) - 185) + (sd !== side ? 18 : 0)
            + Math.max(0, groundH(x, tz) - 8) * 2
            + Math.max(0, 130 - Math.abs(x)) * 3
            + Math.max(0, Math.abs(x) - 260) * 2;
          if (score < bestScore) { bestScore = score; best = x; }
        }
        tx = best;
      }
      return { ...m, kind: sortie.mission === "fire" ? "village fire" : m.kind,
        x: tx, z: tz, r: sortie.mission === "fire" ? 86 : 78, done: false, attempted: false };
    });
    // ================= strips: tiled pavement on a graded embankment =================
    // v11 anti-tembus: renderer painter-sorts by polygon CENTROID depth minus
    // bias (capped 36). v10 shoulder was one 160x644 poly, edge lines 532 long,
    // apron 120x243 — centroid error up to ~320 depth units, so nearer terrain/
    // river/field polys painted straight across the near end of the strip.
    // Fix: every strip surface is tiled <=28x27 (centroid error <=14), markings
    // segmented <=18, and bias is a tight layer stack, not a sledgehammer:
    // graded 14 < shoulder 16 < apron 18 < taxi/blast 19 < runway 20 <
    // seams/speckle 22-23 < rubber 25 < paint 28 < digits 29 < lights 30.
    const strips = AIR.map((s, i) => ({ x: 0, z0: s.z0, z1: s.z1, name: i ? sortie.to : sortie.from }));
    const digitSegs = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
    // axis-aligned rect split into <=step tiles (centroid stays local)
    const seg = (x0, z0, x1, z1, y, col, a, bias, step) => {
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0)) / (step || 18)));
      for (let i = 0; i < n; i++) {
        const xa = x0 + (x1 - x0) * i / n, xb = x0 + (x1 - x0) * (i + 1) / n;
        const za = z0 + (z1 - z0) * i / n, zb = z0 + (z1 - z0) * (i + 1) / n;
        polys.push(P([[xa, y, za], [xb, y, za], [xb, y, zb], [xa, y, zb]],
                     typeof col === 'function' ? col((xa + xb) / 2, (za + zb) / 2, i) : col, a, bias));
      }
    };
    const tile = (x0, x1, z0, z1, y, col, a, bias, mx, mz) => {
      const nx = Math.max(1, Math.ceil((x1 - x0) / (mx || 28))), nz = Math.max(1, Math.ceil((z1 - z0) / (mz || 27)));
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const xa = x0 + (x1 - x0) * i / nx, xb = x0 + (x1 - x0) * (i + 1) / nx;
        const za = z0 + (z1 - z0) * j / nz, zb = z0 + (z1 - z0) * (j + 1) / nz;
        polys.push(P([[xa, y, za], [xb, y, za], [xb, y, zb], [xa, y, zb]],
                     typeof col === 'function' ? col((xa + xb) / 2, (za + zb) / 2, i, j) : col, a, bias));
      }
    };
    function runwayDigit(dgt, cx, cz, flip) { // painted number, each stroke tiled
      const W = 23, H = 42, T = 6, segs = digitSegs[dgt];
      const rect = (x0, z0, x1, z1) => {
        const xa = cx + flip * x0, xb = cx + flip * x1, za = cz + flip * z0, zb = cz + flip * z1;
        seg(Math.min(xa, xb), Math.min(za, zb), Math.max(xa, xb), Math.max(za, zb),
            6.8, [240, 238, 228], 0.92, 29, 16);
      };
      if (segs.includes('a')) rect(-W / 2, H / 2 - T, W / 2, H / 2);
      if (segs.includes('g')) rect(-W / 2, -T / 2, W / 2, T / 2);
      if (segs.includes('d')) rect(-W / 2, -H / 2, W / 2, -H / 2 + T);
      if (segs.includes('f')) rect(-W / 2, 0, -W / 2 + T, H / 2);
      if (segs.includes('b')) rect(W / 2 - T, 0, W / 2, H / 2);
      if (segs.includes('e')) rect(-W / 2, -H / 2, -W / 2 + T, 0);
      if (segs.includes('c')) rect(W / 2 - T, -H / 2, W / 2, 0);
    }
    for (const st of strips) {
      const L = st.z1 - st.z0, gz0 = st.z0 - 64, gz1 = st.z1 + 64; // graded area ends
      const apX0 = 84, apX1 = 204, apZ0 = st.z0 + L * 0.52, apZ1 = st.z1 - 16;
      const taxiZ = st.z0 + L * 0.60;
      // ---- graded grass: mown longitudinal stripes, tiled, covers terrain cells ----
      const mown = (cx, cz) => {
        const stripe = Math.floor((cx + 92) / 18) % 2;
        let c = mix([46, 112, 42], [72, 132, 50], stripe ? 0.72 : 0.18);
        c = mix(c, [128, 118, 70], clamp01(fbm(cx * 0.02 + 9, cz * 0.02) - 0.58) * 0.8); // dry wear
        return shade(c, 0.92 + hash(Math.round(cx), Math.round(cz)) * 0.14);
      };
      tile(-92, -42, gz0, gz1, 3.2, mown, 1, 14);
      tile(42, 92, gz0, gz1, 3.2, mown, 1, 14);
      tile(-42, 42, gz0, st.z0, 3.2, mown, 1, 14);
      tile(-42, 42, st.z1, gz1, 3.2, mown, 1, 14);
      // ---- embankment skirt: graded platform slopes down to valley floor ----
      for (let z = gz0; z < gz1; z += 27) for (const sd of [-1, 1]) {
        const zb = Math.min(z + 27, gz1);
        polys.push(P([[sd * 92, 3.2, z], [sd * 114, 0.3, z], [sd * 114, 0.3, zb], [sd * 92, 3.2, zb]],
                     shade(mix([96, 84, 56], olive, hash(z, sd * 7) * 0.55), 0.88 + hash(z, sd) * 0.2), 1, 13));
      }
      for (const [ez, dir] of [[gz0, -1], [gz1, 1]])
        for (let x = -92; x < 92; x += 28) {
          const xb = Math.min(x + 28, 92);
          polys.push(P([[x, 3.2, ez], [xb, 3.2, ez], [xb, 0.3, ez + dir * 22], [x, 0.3, ez + dir * 22]],
                       shade(mix([96, 84, 56], olive, hash(x, ez) * 0.55), 0.88 + hash(ez, x) * 0.2), 1, 13));
        }
      // drainage ditch lines inside the fence, segmented
      for (const sd of [-1, 1])
        seg(sd * 86 - 1.6, gz0 + 8, sd * 86 + 1.6, gz1 - 8, 3.55, [52, 66, 44], 0.6, 17, 27);
      // ---- gravel shoulder strip against the pavement edge ----
      for (const sd of [-1, 1]) {
        tile(Math.min(sd * 42, sd * 60), Math.max(sd * 42, sd * 60), st.z0 - 8, st.z1 + 8, 3.7,
             (cx, cz) => shade(mix([124, 108, 82], [102, 94, 78], hash(Math.round(cx), Math.round(cz))),
                               0.9 + hash(Math.round(cz), Math.round(cx)) * 0.18), 1, 16, 18, 27);
        for (let z = st.z0; z < st.z1; z += 27) // worn dirt / grass patches on shoulder
          if (hash(z, sd * 3) < 0.5) {
            const px = sd * (64 + hash(z, sd) * 20);
            seg(px - 9, z + 3, px + 9, z + 21, 3.6,
                mix(olive, dry, hash(z, sd * 5) * 0.55), 0.5, 17, 18);
          }
      }
      // ---- blast pads beyond both thresholds, chevrons pointing at runway ----
      for (const [bz0, bz1, dir] of [[st.z0 - 56, st.z0, 1], [st.z1, st.z1 + 56, -1]]) {
        tile(-42, 42, bz0, bz1, 4.6, (cx, cz) => {
          const t = 44 + hash(Math.round(cx), Math.round(cz)) * 9;
          return [t, t - 1, t + 4];
        }, 1, 19, 21, 28);
        for (let k = 0; k < 3; k++) {
          const cxk = -28 + k * 28, za = dir > 0 ? bz0 + 10 : bz1 - 10, zb = za + dir * 30;
          polys.push(P([[cxk - 9, 5.1, za], [cxk, 5.1, zb], [cxk + 3.4, 5.1, zb], [cxk - 5.6, 5.1, za]], [216, 172, 70], 0.7, 24));
          polys.push(P([[cxk + 9, 5.1, za], [cxk + 5.6, 5.1, za], [cxk - 3.4, 5.1, zb], [cxk, 5.1, zb]], [216, 172, 70], 0.7, 24));
        }
      }
      // ---- apron + equipment pad + taxiway connector, slab-tiled ----
      tile(apX0, apX1, apZ0, apZ1, 4.0, (cx, cz, i, j) => {
        const t = 94 + hash(i * 7, j * 13 + st.z0) * 15 + ((i + j) % 2) * 4;
        return [t, t - 2, t - 7];
      }, 1, 18, 30, 30);
      tile(104, apX1, apZ0 - 64, apZ0, 4.0, (cx, cz, i, j) => {
        const t = 90 + hash(i * 11, j * 7 + st.z0) * 13;
        return [t, t - 2, t - 7];
      }, 1, 18, 30, 32);
      tile(42, apX0 + 6, taxiZ - 22, taxiZ + 22, 4.4, (cx, cz) => {
        const t = 50 + hash(Math.round(cx), Math.round(cz)) * 9;
        return [t, t - 1, t + 4];
      }, 1, 19, 24, 22);
      seg(44, taxiZ - 1.7, apX1 - 24, taxiZ + 1.7, 4.9, [214, 176, 76], 0.8, 26, 16); // taxiway centreline
      for (let z = apZ0 + 30; z < apZ1; z += 30) // apron slab seams, segmented
        seg(apX0, z - 0.9, apX1, z + 0.9, 4.55, [70, 68, 64], 0.65, 21, 30);
      for (let x = apX0 + 30; x < apX1; x += 30)
        seg(x - 0.9, apZ0, x + 0.9, apZ1, 4.55, [70, 68, 64], 0.65, 21, 30);
      seg(112, apZ1 - 36, 192, apZ1 - 32.6, 4.8, [214, 176, 76], 0.55, 24, 20); // parking T
      seg(150.3, apZ1 - 36, 153.7, apZ1 - 12, 4.8, [214, 176, 76], 0.55, 24, 18);
      for (let i = 0; i < 6; i++) { // oil stains, small
        const cx2 = apX0 + 24 + hash(i * 3, st.z0) * 92, cz2 = apZ0 + 26 + hash(st.z0, i * 5) * (apZ1 - apZ0 - 52);
        const r = 6 + hash(i, 11) * 8;
        polys.push(P([[cx2 - r, 4.7, cz2], [cx2, 4.7, cz2 - r * 0.6], [cx2 + r, 4.7, cz2], [cx2, 4.7, cz2 + r * 0.62]],
                     [44, 43, 46], 0.42, 23));
      }
      polys.push(P([[apX0 + 40, 4.75, apZ0 + 66], [apX0 + 62, 4.75, apZ0 + 70], [apX0 + 58, 4.75, apZ0 + 88], [apX0 + 38, 4.75, apZ0 + 84]],
                   [126, 154, 152], 0.5, 24)); // apron puddle, split in two
      polys.push(P([[apX0 + 62, 4.75, apZ0 + 70], [apX0 + 80, 4.75, apZ0 + 76], [apX0 + 74, 4.75, apZ0 + 94], [apX0 + 58, 4.75, apZ0 + 88]],
                   [118, 146, 146], 0.5, 24));
      seg(apX0 + 50, apZ0 + 70, apX0 + 56, apZ0 + 90, 5.0, [226, 186, 136], 0.3, 25, 12);
      // ---- runway pavement: 14-wide lanes, aggregate tone, wheel-track polish ----
      tile(-42, 42, st.z0, st.z1, 5, (cx, cz) => {
        let t = 54 + fbm(cx * 0.03 + 4, cz * 0.03) * 15 + hash(Math.round(cx * 2), Math.round(cz)) * 5;
        const track = Math.exp(-Math.pow((Math.abs(cx) - 10) / 7.5, 2));
        t *= 1 - track * 0.24;                                   // polished wheel tracks
        t *= 1 + Math.exp(-Math.pow(cx / 6, 2)) * 0.07;          // oxidised centre
        let c = [t, t - 1.5, t + 4];
        if (Math.abs(cx) > 34) c = mix(c, [70, 76, 54], 0.28);   // mossy/dirty edges
        return c;
      }, 1, 20, 14, 27);
      // pavement edge faces: the strip has thickness on its embankment
      for (let z = st.z0; z < st.z1; z += 27) {
        const zb = Math.min(z + 27, st.z1);
        for (const sd of [-1, 1])
          polys.push(P([[sd * 42, 3.7, z], [sd * 42, 3.7, zb], [sd * 42, 5, zb], [sd * 42, 5, z]],
                       [46, 45, 48], 1, 21));
      }
      // exposed aggregate speckle, per tile, light + dark stone
      for (let z = st.z0; z < st.z1; z += 27) for (let lx = -42; lx < 42; lx += 14)
        for (let k = 0; k < 2; k++) {
          const px = lx + 2 + hash(lx + k * 31, z) * 9, pz = z + 2 + hash(z + k * 17, lx) * 21;
          const s = 1.8 + hash(px, pz) * 2.6;
          seg(px, pz, px + s, pz + s * 1.5, 5.6,
              hash(pz, px) < 0.5 ? [128, 124, 116] : [38, 37, 40], 0.5, 22, 8);
        }
      // slab joints: transverse every 45, longitudinal at lane thirds, segmented
      for (let z = st.z0 + 45; z < st.z1; z += 45)
        seg(-42, z - 0.9, 42, z + 0.9, 5.55, [40, 39, 42], 0.7, 23, 21);
      for (const sx of [-14, 14])
        seg(sx - 0.9, st.z0, sx + 0.9, st.z1, 5.55, [40, 39, 42], 0.55, 23, 27);
      // repair patches aligned to slabs, tar-sealed borders
      for (let i = 0; i < 9; i++) {
        const lane = [-35, -21, -7, 7, 21, 35][(hash(i * 7, st.z0) * 6) | 0];
        const pz = st.z0 + 24 + hash(st.z0, i * 13) * (L - 90);
        seg(lane - 7, pz, lane + 7, pz + 27, 5.65,
            hash(i, 4) < 0.5 ? [66, 60, 50] : [44, 44, 48], 0.55, 22, 14);
        seg(lane - 7, pz - 1.1, lane + 7, pz + 1.1, 5.75, [34, 33, 36], 0.75, 24, 14);
        seg(lane - 7, pz + 25.9, lane + 7, pz + 28.1, 5.75, [34, 33, 36], 0.75, 24, 14);
      }
      for (let i = 0; i < 7; i++) { // tar snakes, short zigzags
        const px = (hash(i * 3, st.z1) - 0.5) * 62, pz = st.z0 + hash(st.z1, i * 5) * (L - 60) + 20;
        polys.push(P([[px, 5.8, pz], [px + 11, 5.8, pz + 9], [px + 13, 5.8, pz + 10.6], [px + 2, 5.8, pz + 1.6]], [36, 35, 38], 0.8, 24));
        polys.push(P([[px + 11, 5.8, pz + 9], [px + 4, 5.8, pz + 20], [px + 6, 5.8, pz + 21.4], [px + 13, 5.8, pz + 10.6]], [36, 35, 38], 0.8, 24));
      }
      // grass/dirt encroachment nibbling the pavement edge, small bites only
      for (const sx of [-42, 42]) for (let z = st.z0; z < st.z1; z += 27)
        if (hash(z, sx) < 0.3)
          polys.push(P([[sx, 5.7, z + 2], [sx - Math.sign(sx) * (5 + hash(z, 2) * 7), 5.7, z + 12], [sx, 5.7, z + 24]],
                       mix(olive, dry, hash(z, 6) * 0.6), 0.55, 24));
      // ---- markings: standard layout, segmented, paint worn by chips ----
      const paint = [240, 238, 228];
      const worn = (x0, z0, x1, z1, a) => seg(x0, z0, x1, z1, 6.6, paint, a, 28, 18);
      for (const sx of [-38.2, 38.2]) worn(sx - 1.3, st.z0 + 4, sx + 1.3, st.z1 - 4, 0.9); // edge lines
      for (let z = st.z0 + 118; z + 36 < st.z1 - 104; z += 60) // centreline 36 dash / 24 gap
        worn(-1.9, z, 1.9, z + 36, 0.92);
      for (const tz of [st.z0 + 14, st.z1 - 50]) for (let k = 0; k < 8; k++) { // threshold stripes
        const kx = -35 + k * 10;
        worn(kx - 2.8, tz, kx + 2.8, tz + 36, 0.9);
      }
      for (const az of [st.z0 + 158, st.z1 - 194]) for (const sx of [-17, 17]) // aiming point
        worn(sx - 3.5, az, sx + 3.5, az + 36, 0.9);
      for (const off of [232, 282]) for (const dz of [st.z0 + off, st.z1 - off - 22])
        for (const sx of [-17, 17]) worn(sx - 2.2, dz, sx + 2.2, dz + 22, 0.85); // touchdown pairs
      runwayDigit(3, -15, st.z0 + 86, 1); runwayDigit(6, 15, st.z0 + 86, 1);   // 36, reads on +z approach
      runwayDigit(1, 15, st.z1 - 86, -1); runwayDigit(8, -15, st.z1 - 86, -1); // reciprocal 18
      for (let i = 0; i < 30; i++) { // paint chips: asphalt showing through markings
        const onEdge = hash(i, st.z0) < 0.55;
        const px = onEdge ? (hash(i, 3) < 0.5 ? -38.2 : 38.2) + (hash(i, 5) - 0.5) * 2
                          : (hash(i, 7) - 0.5) * 30;
        const pz = st.z0 + 16 + hash(st.z0, i * 11) * (L - 32);
        seg(px - 1.6, pz, px + 1.6, pz + 3 + hash(i, 9) * 5, 6.9, [58, 57, 60], 0.85, 29, 8);
      }
      // rubber deposits in both touchdown zones, wandering twin streaks, segmented
      for (const [rz0, rz1] of [[st.z0 + 140, st.z0 + 330], [st.z1 - 330, st.z1 - 140]])
        for (const sx of [-10, 10]) for (let z = rz0; z < rz1; z += 19) {
          const wob = Math.sin(z / 85 + sx) * 2.6;
          seg(sx + wob - 2.6, z, sx + wob + 2.6, Math.min(z + 19, rz1), 6.15,
              [34, 32, 36], 0.3 + hash(z, sx) * 0.26, 25, 19);
        }
      for (let i = 0; i < 16; i++) { // cracks, short, a few with grass
        const cx2 = (hash(i, st.z0) - 0.5) * 68, cz2 = st.z0 + 20 + hash(st.z0, i) * (L - 40);
        const dx = 9 + hash(i, 7) * 11;
        polys.push(P([[cx2, 6.3, cz2], [cx2 + dx, 6.3, cz2 + 5], [cx2 + dx + 1.4, 6.3, cz2 + 6.8], [cx2 + 1.4, 6.3, cz2 + 1.8]],
                     [40, 39, 42], 0.75, 26));
        if (hash(i, 21) < 0.4)
          polys.push(P([[cx2 + 4, 6.3, cz2 + 3], [cx2 + 7, 11 + hash(i, 23) * 4, cz2 + 4], [cx2 + 10, 6.3, cz2 + 3]],
                       [84, 112, 66], 0.95, 27));
      }
      // ---- edge lights + lantern poles, PAPI, approach lanterns, windsock ----
      for (let z = st.z0 + 12; z <= st.z1; z += 54) for (const sx of [-47, 47]) {
        polys.push(P([[sx - 2.6, 3.7, z], [sx + 2.6, 3.7, z], [sx + 2.6, 6.4, z], [sx - 2.6, 6.4, z]], [42, 42, 46], 1, 30));
        polys.push(P([[sx - 2.2, 6.4, z], [sx + 2.2, 6.4, z], [sx + 1.7, 9.6, z], [sx - 1.7, 9.6, z]], [255, 216, 118], 1, 31));
      }
      for (let z = st.z0 + 39; z <= st.z1; z += 68) for (const sx of [-58, 58]) {
        polys.push(P([[sx - 1.6, 3.2, z], [sx + 1.6, 3.2, z], [sx + 1.2, 21, z], [sx - 1.2, 21, z]], [70, 48, 34]));
        lanterns.push({ x: sx, y: 25, z, s: 12, warm: 1 });
      }
      for (const pz of [st.z0 + 176, st.z1 - 176]) for (let i = 0; i < 4; i++) { // PAPI beside aiming point
        const px = -54 - i * 12;
        polys.push(P([[px - 3.6, 3.4, pz], [px + 3.6, 3.4, pz], [px + 3.6, 9.4, pz], [px - 3.6, 9.4, pz]],
                     i < 2 ? [224, 224, 216] : [186, 62, 50], 1, 30));
        polys.push(P([[px - 3.6, 3.4, pz], [px + 3.6, 3.4, pz], [px + 3.6, 5.6, pz], [px - 3.6, 5.6, pz]], [60, 58, 60], 1, 31));
      }
      for (let i = 1; i <= 5; i++) { // low frangible approach lanterns on centreline
        const az = st.z0 - i * 52;
        polys.push(P([[-1.5, 2.6, az], [1.5, 2.6, az], [1.2, 8.5, az], [-1.2, 8.5, az]], [80, 62, 44]));
        lanterns.push({ x: 0, y: 11.5, z: az, s: 10, warm: 1 });
      }
      (() => { // windsock, scaled to the airframe (pole 34, cone 27)
        const wx = 104, wz = st.z0 + L * 0.42;
        polys.push(P([[wx - 1.5, 3.2, wz], [wx + 1.5, 3.2, wz], [wx + 1.1, 37, wz], [wx - 1.1, 37, wz]], [206, 202, 194]));
        polys.push(P([[wx, 37, wz], [wx + 27, 31.5, wz + 5], [wx + 27, 27.5, wz + 5], [wx, 30.5, wz]], [212, 110, 52], 1, 30));
        polys.push(P([[wx + 9, 35.2, wz + 1.7], [wx + 16, 33.8, wz + 3], [wx + 16, 29.6, wz + 3], [wx + 9, 30.4, wz + 1.7]], [236, 230, 218], 1, 31));
        polys.push(P([[wx + 20, 32.8, wz + 3.9], [wx + 25, 32, wz + 4.7], [wx + 25, 28.4, wz + 4.7], [wx + 20, 29.2, wz + 3.9]], [236, 230, 218], 1, 31));
      })();
      // ---- apron props, scaled to plane/house (drum 13 tall, not 22) ----
      for (let i = 0; i < 6; i++) { // drums east of taxiway, clear of its centreline
        const dx = 166 + (i % 3) * 14, dz = taxiZ + 52 + ((i / 3) | 0) * 15;
        const dc = i % 2 ? [146, 74, 54] : [84, 102, 100];
        polys.push(P([[dx - 3.6, 4, dz], [dx + 3.6, 4, dz], [dx + 3.6, 17, dz], [dx - 3.6, 17, dz]], dc, 1, 28));
        polys.push(P([[dx - 3.6, 9.5, dz + 0.4], [dx + 3.6, 9.5, dz + 0.4], [dx + 3.6, 11.6, dz + 0.4], [dx - 3.6, 11.6, dz + 0.4]], shade(dc, 0.72), 1, 29));
        polys.push(P([[dx - 3.6, 17, dz], [dx + 3.6, 17, dz], [dx + 2, 19, dz + 3], [dx - 2, 19, dz + 3]], [122, 120, 114], 1, 30));
      }
      for (let i = 0; i < 5; i++) { // crates near parking T
        const dx = 118 + (i % 2) * 17, dz = apZ1 - 64 + ((i / 2) | 0) * 16, s = 12 - (i % 2) * 3;
        polys.push(P([[dx - s / 2, 4, dz], [dx + s / 2, 4, dz], [dx + s / 2, 4 + s, dz], [dx - s / 2, 4 + s, dz]], [162, 130, 88], 1, 28));
        polys.push(P([[dx - s / 2, 4, dz + 0.5], [dx + s / 2, 4 + s, dz + 0.5], [dx + s / 2 - 1.8, 4 + s, dz + 0.5], [dx - s / 2 + 1.8, 4, dz + 0.5]], [128, 98, 64], 1, 29));
        polys.push(P([[dx - s / 2, 4 + s, dz], [dx + s / 2, 4 + s, dz], [dx + s / 2 - 3, 4 + s + 3.6, dz + 6], [dx - s / 2 + 3, 4 + s + 3.6, dz + 6]], [182, 150, 104], 1, 30));
      }
      for (let i = 0; i < 3; i++) { // tyre stack on apron west edge
        const tx = 96, tz = apZ0 + 34, ty = 4 + i * 4.6;
        polys.push(P([[tx - 7.5, ty, tz], [tx + 7.5, ty, tz], [tx + 7, ty + 4.2, tz], [tx - 7, ty + 4.2, tz]], shade([44, 44, 48], 0.9 + i * 0.1), 1, 28));
        polys.push(P([[tx - 3.4, ty + 1.2, tz + 0.5], [tx + 3.4, ty + 1.2, tz + 0.5], [tx + 3.4, ty + 3.2, tz + 0.5], [tx - 3.4, ty + 3.2, tz + 0.5]], [24, 24, 28], 1, 29));
      }
      for (const cz2 of [apZ0 + 16, taxiZ - 30, taxiZ + 30, apZ1 - 16]) { // cones, clear of taxiway mouth
        const cx2 = 90;
        polys.push(P([[cx2 - 3.6, 4, cz2], [cx2, 12.5, cz2], [cx2 + 3.6, 4, cz2]], [206, 104, 52], 1, 29));
        polys.push(P([[cx2 - 2.1, 7.4, cz2 + 0.4], [cx2 + 2.1, 7.4, cz2 + 0.4], [cx2 + 1.5, 9.4, cz2 + 0.4], [cx2 - 1.5, 9.4, cz2 + 0.4]], [236, 230, 218], 1, 30));
      }
      for (let i = 0; i < 4; i++) { // mail sacks by the parking T
        const sx = 168 + (i % 2) * 11, sz = apZ1 - 58 + ((i / 2) | 0) * 10;
        polys.push(P([[sx - 5, 4, sz], [sx - 3.2, 10.5, sz], [sx + 3.2, 11.2, sz], [sx + 5, 4, sz]], shade([176, 152, 112], 0.9 + i * 0.07), 1, 28));
      }
      // ---- boundary fence: posts + wires, opening where apron/taxiway exits east ----
      for (let z = gz0 + 6; z < gz1 - 6; z += 46) for (const sx of [-92, 92]) {
        if (sx > 0 && z > apZ0 - 52 && z < apZ1 + 6) continue; // apron gate opening
        const zb = Math.min(z + 46, gz1 - 6);
        polys.push(P([[sx - 1.2, 3.2, z], [sx + 1.2, 3.2, z], [sx + 1.2, 12.5, z], [sx - 1.2, 12.5, z]], [102, 80, 56]));
        polys.push(P([[sx, 11.2, z], [sx, 11.2, zb], [sx, 12, zb], [sx, 12, z]], [70, 68, 66], 0.8, 24));
        polys.push(P([[sx, 7.2, z], [sx, 7.2, zb], [sx, 7.9, zb], [sx, 7.9, z]], [70, 68, 66], 0.7, 24));
        if (hash(z, sx) < 0.6) {
          const gx2 = sx * 0.9 + (hash(z, 3) - 0.5) * 10;
          polys.push(P([[gx2 - 5, 3.4, z + 16], [gx2 - 1, 10 + hash(z, 5) * 5, z + 18], [gx2 + 2, 3.4, z + 16]], [76, 106, 64], 0.95, 26));
          polys.push(P([[gx2 + 1, 3.4, z + 16], [gx2 + 4.5, 9 + hash(z, 9) * 5, z + 19], [gx2 + 7, 3.4, z + 16]], [88, 116, 70], 0.95, 26));
        }
      }
    }

    // ================= villages =================
    const roofCols = [[152, 52, 34], [128, 38, 32], [26, 94, 92], [164, 86, 40], [122, 46, 62], [50, 72, 112], [100, 90, 42], [146, 70, 42]];
    const wallCols = [[236, 210, 166], [228, 186, 140], [242, 222, 182], [222, 178, 132], [234, 198, 152], [216, 202, 168], [230, 176, 128]];
    function village(cx, cz, n, spread) {
      // dirt lane wandering through the village, spurs to houses
      let lx = cx - spread * 0.55;
      for (let k = 0; k < 6; k++) {
        const zA = cz - spread * 0.72 + k * spread * 0.24, zB = zA + spread * 0.24;
        const xA = lx + Math.sin(k * 1.7 + cx) * 26, xB = lx + Math.sin((k + 1) * 1.7 + cx) * 26;
        if (inClear((xA + xB) / 2, (zA + zB) / 2, 30)) continue; // lane never crosses a strip
        polys.push(P([[xA - 11, groundH(xA - 11, zA) + 2.6, zA], [xA + 11, groundH(xA + 11, zA) + 2.6, zA],
                      [xB + 11, groundH(xB + 11, zB) + 2.6, zB], [xB - 11, groundH(xB - 11, zB) + 2.6, zB]],
                     shade([150, 128, 94], 0.9 + hash(cx, k) * 0.18), 0.92, 17));
        polys.push(P([[xA - 4, groundH(xA, zA) + 3.3, zA], [xA + 4, groundH(xA, zA) + 3.3, zA],
                      [xB + 4, groundH(xB, zB) + 3.3, zB], [xB - 4, groundH(xB, zB) + 3.3, zB]],
                     [168, 148, 110], 0.5, 18));
      }
      for (let i = 0; i < n; i++) {
        const x = cx + (R() - 0.5) * spread, z = cz + (R() - 0.5) * spread * 1.5;
        const w = 28 + R() * 20, h = 18 + R() * (R() < 0.3 ? 24 : 13), d = 25 + R() * 18;
        // whole plot (yard, annex, stall, shadow) stays out of corridor/apron/hangar/river
        if (Math.abs(x) < 92 || inClear(x, z, Math.max(w, d) * 0.8 + 24)) continue;
        if (Math.abs(x - riverCx(z)) < 106) continue; // v17 wider river
        const y = groundH(x, z);
        const wall = wallCols[(R() * wallCols.length) | 0], roof = roofCols[(R() * roofCols.length) | 0];
        const ry = (R() - 0.5) * 0.95;
        // long dawn shadow thrown west + worn dirt yard with garden rows
        const shL = h * 1.55 + 20;
        polys.push(P([[x - w * 0.5 - shL, y + 1.6, z - d * 0.34], [x + w * 0.55, y + 1.6, z - d * 0.5],
                      [x + w * 0.62, y + 1.6, z + d * 0.55], [x - w * 0.5 - shL * 0.82, y + 1.6, z + d * 0.42]],
                     [22, 40, 32], 0.44, 15));
        polys.push(P([[x - w * 0.88, y + 1.3, z - d * 0.72], [x + w * 0.98, y + 1.3, z - d * 0.55],
                      [x + w * 0.84, y + 1.3, z + d * 0.88], [x - w * 0.72, y + 1.3, z + d * 0.72]],
                     mix([122, 100, 68], olive, R() * 0.35), 0.62, 14));
        if (R() < 0.4) for (let rI = 0; rI < 3; rI++) { // kitchen garden rows beside house
          const gz = z + d * 0.62 + rI * 7;
          polys.push(P([[x - w * 0.5, y + 2, gz], [x + w * 0.55, y + 2, gz + 2],
                        [x + w * 0.55, y + 2, gz + 5], [x - w * 0.5, y + 2, gz + 3]],
                       rI % 2 ? [82, 116, 66] : [104, 128, 74], 0.85, 16));
        }
        box(polys, x, y, z, w, h, d, wall, roof, ry, true, { stilts: R() < 0.14 });
        obstacles.push({ x, z, r: Math.max(w, d) * 0.62, top: y + h * 1.55, kind: "house" });
        if (R() < 0.46) // lean-to annex, lower + offset, own roof pitch
          box(polys, x + w * 0.64, y, z + (R() - 0.5) * d * 0.42, w * 0.52, h * 0.56, d * 0.66,
              shade(wall, 0.9), shade(roof, 0.86), ry, R() < 0.5, { style: R() < 0.6 ? 4 : undefined });
        if (R() < 0.52) { // chimney with cap + drifting smoke puffs
          const chx = x + (R() - 0.5) * w * 0.5, chy = y + h + h * 0.48;
          polys.push(P([[chx - 3, chy, z], [chx + 3, chy, z], [chx + 2.6, chy + 13, z], [chx - 2.6, chy + 13, z]], [118, 94, 82]));
          polys.push(P([[chx - 4.6, chy + 13, z], [chx + 4.6, chy + 13, z], [chx + 4.6, chy + 16, z], [chx - 4.6, chy + 16, z]], [86, 70, 62]));
          for (let k = 0; k < 3; k++) { const sr = 4.5 + k * 3.4, sx = chx - k * 9, sy = chy + 20 + k * 11, pts = [];
            for (let m = 0; m < 7; m++) { const a = m / 7 * 6.283;
              pts.push([sx + Math.cos(a) * sr * (0.75 + hash(x, k + m) * 0.5), sy + Math.sin(a) * sr * 0.62, z]); }
            polys.push(P(pts, [216, 206, 196], 0.2 - k * 0.05, 6)); }
        }
        if (R() < 0.44) { // porch: posts + sloped awning + step, south face
          const c = Math.cos(ry), s = Math.sin(ry);
          const L = (lx2, ly, lz) => [x + lx2 * c + lz * s, y + ly, z - lx2 * s + lz * c];
          const pw = w * 0.36, pz = d / 2 + 11, ph = h * 0.52;
          for (const px of [-pw, pw])
            polys.push(P([L(px - 1.5, 0, pz), L(px + 1.5, 0, pz), L(px + 1.5, ph, pz), L(px - 1.5, ph, pz)], [92, 66, 44], 1, 8));
          polys.push(P([L(-pw - 4, ph, pz + 3), L(pw + 4, ph, pz + 3), L(pw + 4, ph + 6.5, d / 2 - 1), L(-pw - 4, ph + 6.5, d / 2 - 1)],
                       shade(roof, 1.06), 1, 8));
          polys.push(P([L(-pw - 4, ph - 2.4, pz + 3), L(pw + 4, ph - 2.4, pz + 3), L(pw + 4, ph, pz + 3), L(-pw - 4, ph, pz + 3)],
                       shade(roof, 0.64), 1, 9));
          lanterns.push({ x: x + Math.sin(ry) * pz, y: y + ph - 3, z: z + Math.cos(ry) * pz, s: 8.5, warm: 0.95 });
        }
        if (R() < 0.36) { // yard fence run with posts
          const fz = z + d * 0.95, fx0 = x - w * 0.75, fx1 = x + w * 0.8;
          for (let fx = fx0; fx < fx1; fx += 13)
            polys.push(P([[fx - 1.3, groundH(fx, fz), fz], [fx + 1.3, groundH(fx, fz), fz],
                          [fx + 1.3, groundH(fx, fz) + 11, fz], [fx - 1.3, groundH(fx, fz) + 11, fz]], [104, 82, 58], 1, 20));
          polys.push(P([[fx0, groundH(fx0, fz) + 8.6, fz], [fx1, groundH(fx1, fz) + 8.6, fz],
                        [fx1, groundH(fx1, fz) + 10.4, fz], [fx0, groundH(fx0, fz) + 10.4, fz]], [116, 92, 64], 1, 20));
        }
        if (R() < 0.3) { // woodpile against the wall
          const wx = x - w * 0.62, wz = z + d * 0.2;
          for (let rI = 0; rI < 3; rI++)
            polys.push(P([[wx, y + rI * 4.4, wz - 11 + rI * 2], [wx, y + rI * 4.4, wz + 11 - rI * 2],
                          [wx, y + rI * 4.4 + 4, wz + 11 - rI * 2], [wx, y + rI * 4.4 + 4, wz - 11 + rI * 2]],
                         shade([128, 96, 64], 0.85 + rI * 0.12), 1, 20));
        }
        if (R() < 0.26) { // clothesline: posts, line, muted cloth
          const cx2 = x + w * 0.7, cz2 = z - d * 0.7;
          for (const off of [-16, 16])
            polys.push(P([[cx2 + off - 1.3, y, cz2], [cx2 + off + 1.3, y, cz2], [cx2 + off + 1.3, y + 17, cz2], [cx2 + off - 1.3, y + 17, cz2]], [96, 74, 52], 1, 20));
          polys.push(P([[cx2 - 16, y + 16.4, cz2], [cx2 + 16, y + 16.4, cz2], [cx2 + 16, y + 17.4, cz2], [cx2 - 16, y + 17.4, cz2]], [70, 68, 66], 0.9, 20));
          const cloth = [[196, 188, 172], [150, 96, 84], [104, 130, 138], [178, 158, 104]];
          for (let k = 0; k < 3; k++) { const px = cx2 - 12 + k * 10;
            polys.push(P([[px, y + 16.4, cz2 + 0.4], [px + 7.5, y + 16.4, cz2 + 0.4],
                          [px + 8.4, y + 7.5 + hash(x, k) * 2, cz2 + 0.4], [px - 0.9, y + 8.4, cz2 + 0.4]],
                         cloth[(R() * cloth.length) | 0], 0.96, 21)); }
        }
        if (R() < 0.8) lanterns.push({ x: x + w * 0.42, y: y + h + 7, z, s: 9 + R() * 6, warm: 0.92 });
        if (R() < 0.22) { // market stall, striped awning, crates
          const sx = x + (R() - 0.5) * 32, sz = z - d * 0.88, sy = groundH(sx, sz);
          box(polys, sx, sy, sz, 20, 10, 14, [206, 182, 146], [150, 96, 72], (R() - 0.5) * 0.4, false, { style: 4 });
          const awn = R() < 0.5 ? [156, 74, 58] : [58, 104, 100];
          for (let k = 0; k < 4; k++)
            polys.push(P([[sx - 13 + k * 6.5, sy + 16.5, sz + 11], [sx - 6.5 + k * 6.5, sy + 16.5, sz + 11],
                          [sx - 6.5 + k * 6.5, sy + 21, sz - 8], [sx - 13 + k * 6.5, sy + 21, sz - 8]],
                         k % 2 ? [226, 216, 196] : awn, 1, 22));
          lanterns.push({ x: sx, y: sy + 19, z: sz, s: 8, warm: 0.9 });
        }
      }
      // village well / shrine: little roof on posts + big lantern
      if (!inClear(cx, cz, 34)) {
      const wy = groundH(cx, cz);
      for (const [ox, oz] of [[-9, -9], [9, -9], [-9, 9], [9, 9]])
        polys.push(P([[cx + ox - 1.6, wy, cz + oz], [cx + ox + 1.6, wy, cz + oz],
                      [cx + ox + 1.6, wy + 24, cz + oz], [cx + ox - 1.6, wy + 24, cz + oz]], [92, 66, 44], 1, 22));
      box(polys, cx, wy + 24, cz, 26, 3, 26, [150, 96, 72], [168, 72, 52], 0.2, false, { style: 2 });
      polys.push(P([[cx - 8, wy, cz], [cx + 8, wy, cz], [cx + 7, wy + 9, cz], [cx - 7, wy + 9, cz]], [124, 116, 104], 1, 22));
      lanterns.push({ x: cx, y: wy + 40, z: cz, s: 17, warm: 1 });
      }
    }
    mailTargets.forEach(t => village(
      sortie.mission === "fire" ? t.x : t.x + Math.sign(t.x) * 80, t.z, 20, 300));
    // v63: guaranteed burning houses at each fire target — charred
    // roofs on the village bank, flames (gldyn/render) anchor on these
    // exact spots, never on the river. Offsets keep every house at
    // least ~90 from the river centreline.
    if (sortie.mission === "fire") for (const t of mailTargets) {
      const spots = [[-34, -40, 34, 24, 30], [32, -16, 38, 27, 34],
                     [-14, 30, 32, 22, 28], [40, 44, 30, 20, 26]];
      spots.forEach(([ox, oz, w, h, d], i) => {
        const hx = t.x + ox, hz = t.z + oz;
        obstacles.push({ x: hx, z: hz, r: Math.max(w, d) * 0.62, top: groundH(hx, hz) + h * 1.55, kind: "house" });
        box(polys, hx, groundH(hx, hz), hz, w, h, d,
          wallCols[(i + t.z) % wallCols.length | 0], [52, 38, 34],
          (hash(hx, hz) - 0.5) * 0.7, true, { style: i % 3 });
      });
    }
    village(-310, 60, 15, 260); village(330, 4620, 22, 340); // set back across river / east of hangars // final village east of apron/hangar
    village(-245, 2500, 14, 270);
    village(265, 3300, 13, 250); village(-275, 1300, 12, 250); village(245, 700, 13, 240);
    village(-255, 560, 12, 240); village(285, 1650, 11, 240); village(-300, 3900, 12, 260);
    village(240, 1050, 10, 220); village(-235, 3050, 10, 230);
    // hangars at final strip: panelled doors, vents, sign band
    box(polys, 242, 3, 4600, 95, 42, 105, [178, 112, 76], [108, 66, 50], 0, true, { style: 1, thatch: false }); // south-east hangar (west site is river now)
    box(polys, 242, 3, 4780, 80, 36, 105, [92, 124, 122], [60, 92, 94], 0, true, { style: 1, thatch: false }); // east of apron, was sitting on it
    obstacles.push({ x: 242, z: 4600, r: 62, top: 72, kind: "hangar" }, { x: 242, z: 4780, r: 58, top: 62, kind: "hangar" });
    for (let k = 0; k < 5; k++) { // hangar door panels (south face)
      const dx = 242 - 36 + k * 18;
      polys.push(P([[dx, 4, 4654], [dx + 16.4, 4, 4654], [dx + 16.4, 36, 4654], [dx, 36, 4654]],
                   shade([150, 96, 66], 0.9 + (k % 2) * 0.16), 1, 24));
    }
    polys.push(P([[196, 38, 4654], [288, 38, 4654], [288, 44, 4654], [196, 44, 4654]], [232, 220, 196], 1, 25));
    for (let k = 0; k < 4; k++) { const dx = 242 - 28 + k * 19;
      polys.push(P([[dx, 4, 4834], [dx + 17, 4, 4834], [dx + 17, 31, 4834], [dx, 31, 4834]],
                   shade([76, 108, 106], 0.9 + (k % 2) * 0.16), 1, 24)); }
    lanterns.push({ x: 242, y: 64, z: 4600, s: 22, warm: 1 }, { x: 242, y: 56, z: 4780, s: 19, warm: 1 });
    // beacon tower + fuel farm at final strip
    (() => {
      const bx = 228, bz = 4480; // beacon east of strip, clear of river + graded area
      for (const [ox, oz] of [[-10, -10], [10, -10], [-10, 10], [10, 10]])
        polys.push(P([[bx + ox - 1.8, 3, bz + oz], [bx + ox + 1.8, 3, bz + oz],
                      [bx + ox * 0.45 + 1.4, 62, bz + oz * 0.45], [bx + ox * 0.45 - 1.4, 62, bz + oz * 0.45]], [96, 78, 62], 1, 24));
      for (const hy of [22, 42])
        polys.push(P([[bx - 12 + hy * 0.12, hy, bz], [bx + 12 - hy * 0.12, hy, bz],
                      [bx + 12 - hy * 0.12, hy + 3, bz], [bx - 12 + hy * 0.12, hy + 3, bz]], [110, 90, 70], 1, 24));
      box(polys, bx, 62, bz, 24, 15, 24, [222, 210, 188], [168, 72, 52], 0.1, true, { style: 2, thatch: false });
      lanterns.push({ x: bx, y: 92, z: bz, s: 20, warm: 1 });
      for (let i = 0; i < 2; i++) { // horizontal fuel tanks on saddles
        const tx = 142 + i * 42, tz = 4628; // fuel farm on equipment pad south of apron
        polys.push(P([[tx - 17, 12, tz], [tx + 17, 12, tz], [tx + 17, 30, tz], [tx - 17, 30, tz]],
                     i ? [150, 96, 70] : [116, 128, 126], 1, 24));
        polys.push(P([[tx - 17, 20, tz + 0.5], [tx + 17, 20, tz + 0.5], [tx + 17, 24, tz + 0.5], [tx - 17, 24, tz + 0.5]],
                     shade(i ? [150, 96, 70] : [116, 128, 126], 0.74), 1, 25));
        polys.push(P([[tx - 17, 30, tz], [tx + 17, 30, tz], [tx + 12, 35, tz + 6], [tx - 12, 35, tz + 6]], [168, 164, 156], 1, 25));
        for (const ox of [-11, 11])
          polys.push(P([[tx + ox - 3, 3, tz], [tx + ox + 3, 3, tz], [tx + ox + 3, 13, tz], [tx + ox - 3, 13, tz]], [92, 88, 82], 1, 24));
      }
    })();
    // tiered post-office tower with big lantern (landmark, position preserved)
    (() => {
      const x = 195, z = 1900, y0 = groundH(x, z);
      box(polys, x, y0, z, 40, 46, 40, [240, 226, 194], [196, 70, 50], 0.15, true, { style: 2, thatch: false });
      box(polys, x, y0 + 46, z, 30, 34, 30, [246, 236, 214], [172, 58, 48], 0.15, true, { style: 2, thatch: false });
      box(polys, x, y0 + 80, z, 20, 26, 20, [240, 226, 194], [142, 64, 84], 0.15, true, { style: 2, thatch: false });
      polys.push(P([[x - 24, y0 + 44, z + 20], [x + 24, y0 + 44, z + 20], [x + 24, y0 + 48, z + 20], [x - 24, y0 + 48, z + 20]],
                   [150, 62, 46], 1, 24)); // balcony band
      lanterns.push({ x, y: y0 + 126, z, s: 34, warm: 1 });
    })();
    // scattered rural props: haystacks, brick kilns with smoke, drying racks
    for (let i = 0; i < 16; i++) {
      const side = R() < 0.5 ? -1 : 1, x = side * (150 + R() * 190), z = -260 + R() * 5400;
      if (inClear(x, z, 36)) continue;
      const y = groundH(x, z), kind = R();
      if (kind < 0.45) { // haystack: layered cone
        polys.push(P([[x - 17, y, z], [x + 17, y, z], [x + 9, y + 20, z], [x - 9, y + 20, z]], [170, 148, 92], 1, 22));
        polys.push(P([[x - 10, y + 19, z], [x + 10, y + 19, z], [x + 2, y + 34, z], [x - 3, y + 34, z]], [186, 164, 104], 1, 23));
        polys.push(P([[x, y, z - 15], [x, y, z + 15], [x, y + 22, z + 7], [x, y + 22, z - 7]], shade([170, 148, 92], 0.86), 1, 21));
      } else if (kind < 0.75) { // kiln: dome + chimney + smoke
        polys.push(P([[x - 19, y, z], [x + 19, y, z], [x + 12, y + 19, z], [x - 12, y + 19, z]], [148, 96, 72], 1, 22));
        polys.push(P([[x - 12, y + 19, z], [x + 12, y + 19, z], [x + 5, y + 27, z], [x - 5, y + 27, z]], [162, 108, 80], 1, 23));
        polys.push(P([[x + 9, y + 16, z], [x + 15, y + 16, z], [x + 14, y + 42, z], [x + 10, y + 42, z]], [128, 84, 64], 1, 23));
        for (let k = 0; k < 3; k++) { const sr = 5 + k * 4, sx = x + 12 - k * 11, sy = y + 48 + k * 13, pts = [];
          for (let m = 0; m < 7; m++) { const a = m / 7 * 6.283;
            pts.push([sx + Math.cos(a) * sr, sy + Math.sin(a) * sr * 0.6, z]); }
          polys.push(P(pts, [212, 202, 192], 0.19 - k * 0.05, 6)); }
      } else { // rice drying rack
        for (const off of [-20, 20])
          polys.push(P([[x + off - 1.6, y, z], [x + off + 1.6, y, z], [x + off + 1.6, y + 19, z], [x + off - 1.6, y + 19, z]], [104, 82, 56], 1, 22));
        polys.push(P([[x - 22, y + 17.6, z], [x + 22, y + 17.6, z], [x + 22, y + 19.4, z], [x - 22, y + 19.4, z]], [116, 92, 64], 1, 22));
        polys.push(P([[x - 19, y + 17.6, z + 0.4], [x + 19, y + 17.6, z + 0.4], [x + 17, y + 6, z + 0.4], [x - 17, y + 6, z + 0.4]],
                     [196, 174, 112], 0.92, 23));
      }
    }

    // ================= trees: broadleaf / pine / palm, jittered canopies =================
    function blob(list, bx, by, bz, r, col, seed, cross) {
      const pts = [];
      for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283;
        const rr = r * (0.68 + hash(seed, k * 1.7) * 0.52);
        pts.push([bx + Math.cos(a) * rr, by + Math.sin(a) * rr * (Math.sin(a) < 0 ? 0.52 : 0.8), bz]); }
      list.push(P(pts, col, 1, 3));
      if (cross) { const pts2 = [];
        for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283;
          const rr = r * 0.82 * (0.68 + hash(seed + 5, k * 1.7) * 0.52);
          pts2.push([bx, by + Math.sin(a) * rr * (Math.sin(a) < 0 ? 0.52 : 0.8), bz + Math.cos(a) * rr]); }
        list.push(P(pts2, shade(col, 0.84), 1, 2)); }
    }
    function tree(x, z, s, kind) {
      // keep the burning village clear so flames read on houses, not trees
      if (sortie.mission === "fire" && mailTargets.some(t =>
        Math.abs(x - t.x) < 95 && Math.abs(z - t.z) < 95)) return;
      const y = groundH(x, z), seed = x * 0.71 + z * 1.93;
      obstacles.push({ x, z, r: 10 * s, top: y + 56 * s, kind: "tree" });
      kind = kind !== undefined ? kind : (hash(seed, 3) < 0.62 ? 0 : hash(seed, 3) < 0.88 ? 1 : 2);
      // dawn shadow west
      const shR = 15 * s;
      trees.push(P([[x - shR * 2.1, y + 1.7, z - shR * 0.5], [x + shR * 0.6, y + 1.7, z - shR * 0.62],
                    [x + shR * 0.7, y + 1.7, z + shR * 0.6], [x - shR * 1.8, y + 1.7, z + shR * 0.55]],
                   [20, 42, 30], 0.38, 14));
      if (kind === 1) { // pine: tiered jagged skirts
        const h = (38 + R() * 26) * s, w = (12 + R() * 6) * s;
        trees.push(P([[x - 2.2 * s, y, z], [x + 2.2 * s, y, z], [x + 1.3 * s, y + h * 0.5, z], [x - 1.3 * s, y + h * 0.5, z]], [88, 60, 40], 1, 3));
        const greens = [[24, 76, 42], [32, 90, 46], [18, 66, 38]];
        const base = greens[(R() * greens.length) | 0];
        for (let t = 0; t < 4; t++) {
          const ty = y + h * (0.34 + t * 0.17), tw = w * (1.25 - t * 0.24), lean = (hash(seed, t) - 0.5) * 5 * s;
          const skirt = (plane) => { const pts = [];
            for (let k = 0; k <= 6; k++) { const u = k / 6, px = (u - 0.5) * 2 * tw;
              const py = ty + Math.abs(u - 0.5) * -h * 0.13 + (k % 2 ? -3.4 * s : 1.6 * s);
              pts.push(plane ? [x + lean, py, z + px * 0.82] : [x + lean + px, py, z]); }
            pts.push(plane ? [x + lean, ty + h * 0.2, z] : [x + lean, ty + h * 0.2, z]);
            return pts; };
          trees.push(P(skirt(false), shade(base, 0.9 + t * 0.11), 1, 3));
          trees.push(P(skirt(true), shade(base, 0.76 + t * 0.1), 1, 2));
        }
        trees.push(P([[x - 2.4 * s, y + h * 0.94, z], [x + 2.4 * s, y + h * 0.94, z], [x, y + h * 1.12, z]], shade(base, 1.24), 1, 4));
      } else if (kind === 2) { // palm: leaning segmented trunk, drooping fronds
        const h = (34 + R() * 20) * s, lean = (R() - 0.5) * 17 * s;
        let px = x, py = y;
        for (let k = 0; k < 3; k++) {
          const nx = x + lean * (k + 1) / 3, ny = y + h * (k + 1) / 3, tw = (2.6 - k * 0.55) * s;
          trees.push(P([[px - tw, py, z], [px + tw, py, z], [nx + tw * 0.8, ny, z], [nx - tw * 0.8, ny, z]],
                       shade([122, 96, 68], 0.9 + k * 0.1), 1, 3));
          px = nx; py = ny;
        }
        for (let k = 0; k < 7; k++) {
          const a = k / 7 * 6.283 + hash(seed, k), fl = (19 + hash(seed, k + 9) * 9) * s;
          const ex = px + Math.cos(a) * fl, ez = z + Math.sin(a) * fl * 0.8, ey = py + 4 * s - fl * 0.34;
          const mx = px + Math.cos(a) * fl * 0.55, mz = z + Math.sin(a) * fl * 0.44, my = py + 8.5 * s;
          trees.push(P([[px, py, z], [mx, my, mz], [ex, ey, ez]], k % 2 ? [36, 112, 52] : [56, 134, 60], 1, 4));
        }
        blob(trees, px, py + 2, z, 4.6 * s, [96, 84, 54], seed + 2, false);
      } else { // broadleaf: bent trunk, branches, asymmetric layered canopy
        const h = (27 + R() * 25) * s, w = (14 + R() * 9) * s, bend = (R() - 0.5) * 8 * s;
        const greens = [[26, 96, 44], [38, 112, 48], [20, 84, 40], [48, 124, 52], [66, 122, 44]];
        const base = greens[(R() * greens.length) | 0];
        trees.push(P([[x - 2.8 * s, y, z], [x + 2.8 * s, y, z], [x + bend + 1.7 * s, y + h * 0.44, z], [x + bend - 1.7 * s, y + h * 0.44, z]],
                     [92, 64, 42], 1, 3));
        for (const sd of [-1, 1])
          trees.push(P([[x + bend, y + h * 0.4, z], [x + bend + sd * w * 0.62, y + h * 0.66, z + sd * 3],
                        [x + bend + sd * w * 0.62 + 2, y + h * 0.7, z + sd * 3], [x + bend + 2, y + h * 0.46, z]],
                       [84, 58, 38], 1, 3));
        const cx2 = x + bend;
        blob(trees, cx2, y + h * 0.74, z, w, base, seed, true);
        blob(trees, cx2 - w * (0.5 + R() * 0.3), y + h * 0.56, z + w * 0.22, w * 0.66, shade(base, 0.86), seed + 11, false);
        blob(trees, cx2 + w * (0.42 + R() * 0.3), y + h * 0.94, z - w * 0.16, w * 0.6, shade(base, 1.16), seed + 23, false);
        blob(trees, cx2 - w * 0.16, y + h * 0.6, z - w * 0.3, w * 0.54, shade(base, 0.7), seed + 37, false); // dark underside
        blob(trees, cx2 + w * 0.3, y + h * 0.86, z + w * 0.34, w * 0.44, shade(base, 1.26), seed + 49, false); // dawn highlight
        if (R() < 0.3) blob(trees, cx2 + w * 0.1, y + h * 1.04, z, w * 0.4, shade(base, 0.96), seed + 61, false);
      }
    }
    for (let i = 0; i < 228; i++) { // slope forest, clustered by the same density field as mounds
      const side = R() < 0.5 ? -1 : 1;
      const x = side * (255 + Math.pow(R(), 1.35) * 660), z = -430 + R() * 5920;
      if (R() > fbm(x * 0.0028 + 31, z * 0.0028 + 8) * 1.5 - 0.08) continue;
      tree(x, z, 0.85 + R() * 0.75, Math.abs(x) > 560 && R() < 0.55 ? 1 : undefined);
    }
    for (let i = 0; i < 84; i++) { // valley groves near villages / roads / fields
      const side = R() < 0.5 ? -1 : 1;
      const x = side * (118 + R() * 185), z = -320 + R() * 5680;
      if (Math.abs(x) < 98 || inClear(x, z, 54)) continue; // canopy + dawn shadow clear
      tree(x, z, 0.72 + R() * 0.6, R() < 0.3 ? 2 : 0);
    }
    for (let i = 0; i < 30; i++) { // palms along the river banks
      const z = -320 + R() * 5680, x = riverCx(z) + (R() < 0.5 ? -1 : 1) * (82 + R() * 46);
      if (inClear(x, z, 50)) continue;
      tree(x, z, 0.8 + R() * 0.5, 2);
    }
    // bamboo groves along the river: leaning culms with leaf sprays
    for (let i = 0; i < 34; i++) {
      const z = -300 + R() * 5600, x = riverCx(z) + (R() < 0.5 ? -1 : 1) * (60 + R() * 42);
      if (inClear(x, z, 50)) continue;
      const y = groundH(x, z);
      for (let k = 0; k < 4; k++) {
        const bx = x + (R() - 0.5) * 24, bz = z + (R() - 0.5) * 24, bh = 34 + R() * 27, lean = (R() - 0.5) * 13;
        trees.push(P([[bx - 1.7, y, bz], [bx + 1.7, y, bz], [bx + lean + 1.1, y + bh, bz], [bx + lean - 1.1, y + bh, bz]],
                     k % 2 ? [72, 128, 84] : [86, 144, 94], 1, 3));
        trees.push(P([[bx + lean - 11, y + bh * 0.8, bz], [bx + lean + 12, y + bh * 0.94, bz], [bx + lean + 2, y + bh + 9, bz]],
                     [62, 118, 78], 1, 4));
        trees.push(P([[bx + lean - 8, y + bh * 0.62, bz], [bx + lean + 9, y + bh * 0.72, bz], [bx + lean, y + bh * 0.86, bz]],
                     shade([72, 130, 84], 0.88), 1, 4));
      }
    }
    // ================= waterfall cliff (west wall, gate 3 neighbourhood) =================
    for (let i = 0; i < 7; i++) {
      const z = 1820 + i * 62, topA = 252 - Math.abs(i - 3) * 23, topB = 252 - Math.abs(i - 2) * 23;
      polys.push(P([[-522, 0, z], [-522, topA, z], [-522, topB, z + 62], [-522, 0, z + 62]],
                   shade(mix([98, 106, 112], rockC, hash(i, 3) * 0.5), 0.9 + hash(i, 5) * 0.2)));
      polys.push(P([[-516, 0, z], [-516, 122 - Math.abs(i - 3) * 12, z], [-516, 122 - Math.abs(i - 2) * 12, z + 62], [-516, 0, z + 62]],
                   shade([80, 90, 98], 0.92 + hash(i, 7) * 0.16), 1, 6));
      for (let bI = 0; bI < 3; bI++) { // strata bands
        const by = 52 + bI * 62 + hash(i, bI) * 16;
        polys.push(P([[-514, by, z + 3], [-514, by + 4, z + 3], [-514, by + 6, z + 59], [-514, by + 2, z + 59]],
                     shade(earth, 0.85 + bI * 0.1), 0.65, 8));
      }
      if (hash(i, 11) < 0.7) // vegetation clinging to ledges
        blob(polys, -508, 90 + hash(i, 13) * 110, z + 30, 15 + hash(i, 15) * 10, shade(deepF, 1.05), i * 3.1, false);
    }
    polys.push(P([[-452, 240, 1972], [-452, 240, 2118], [-446, 4, 2148], [-446, 4, 1952]],
                 [66, 84, 92], 0.92, 9)); // wet dark rock behind the falls
    for (let i = 0; i < 6; i++) {
      const fz = 1978 + i * 21, fw = 7 + hash(i, 21) * 6;
      polys.push(P([[-444, 238 - i * 3, fz], [-444, 238 - i * 3, fz + fw], [-438, 6, fz + fw + 9], [-438, 6, fz + 9]],
                   i % 2 ? [230, 248, 252] : [184, 230, 242], 0.78 + hash(i, 23) * 0.18, 12));
    }
    polys.push(P([[-512, 4, 1946], [-376, 4, 1946], [-376, 4, 2156], [-512, 4, 2156]], [112, 198, 208], 1, 20));
    polys.push(P([[-470, 5.2, 1990], [-404, 5.2, 2004], [-398, 5.2, 2108], [-462, 5.2, 2118]], [168, 226, 230], 0.55, 23));
    for (let i = 0; i < 5; i++) { // mist puffs at the plunge pool
      const mx = -436 + hash(i, 31) * 44, my = 16 + hash(i, 33) * 26, mz = 1986 + i * 32, mr = 17 + hash(i, 35) * 13, pts = [];
      for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283;
        pts.push([mx + Math.cos(a) * mr, my + Math.sin(a) * mr * 0.55, mz]); }
      polys.push(P(pts, [236, 242, 240], 0.16, 14));
    }
    for (let i = 0; i < 6; i++)
      lanterns.push({ x: -428 + R() * 58, y: 16 + R() * 20, z: 1962 + R() * 168, s: 10, warm: 0.8 });
    // wind ribbon anchors (animated in render, positions cached)
    const ribbons = [];
    for (let i = 0; i < 16; i++) ribbons.push({ x: (R() - 0.5) * 700, y: 120 + R() * 190, z: 200 + i * 330 + R() * 160, ph: R() * 6.28 });
    const world = { polys, trees, lanterns, gates, mailTargets, strips, ribbons, obstacles, sortie, map: currentMap };
    cache[sortie.id] = world;
    return world;
  }
  return { build, groundH, riverAt, shade, get map() { return currentMap; }, MAPS };
})();
