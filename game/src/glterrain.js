// LANTERN POST v12 — glterrain.js : TRUE 3D terrain / mountains / river /
// runways / hill roads (big leap). One static mesh, built once, one draw.
// Height = LP.World.groundH (gameplay truth) in the valley, smooth-maxed
// into ridged-noise mountain ranges beyond |x|>650 and end ranges N/S, so
// the horizon closes with real ranges, not silhouettes. Vertex colours by
// height/slope/noise: parcel patchwork valley, terraced contour bands,
// forest slopes, rock on the steep, snow on the crests. River + roads are
// perpendicular ribbons; runways are layered slabs with painted markings
// (depth buffer => no painter clipping, no zebra). Deterministic noise.
LP.GLTerrain = (() => {
  const clamp01 = v => Math.max(0, Math.min(1, v));
  const sstep = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  const mixC = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  const shade = (c, f) => [Math.min(255, c[0] * f), Math.min(255, c[1] * f), Math.min(255, c[2] * f)];
  const bump = (z, a, b, c, d) => sstep(a, b, z) * (1 - sstep(c, d, z));
  const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  function vnoise(x, z) {
    const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
    const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
    return hash(xi, zi) * (1 - u) * (1 - v) + hash(xi + 1, zi) * u * (1 - v)
         + hash(xi, zi + 1) * (1 - u) * v + hash(xi + 1, zi + 1) * u * v;
  }
  const fbm = (x, z) => vnoise(x, z) * 0.55 + vnoise(x * 2.13 + 7.3, z * 2.13 + 3.1) * 0.3
                      + vnoise(x * 4.7 + 13.7, z * 4.7 + 9.2) * 0.15;
  // ridged multifractal: crests where the noise crosses 0.5 => real ranges
  function ridged(x, z) {
    // v18 (Akmal: gunung percantik, siluet rapih): high octaves decay
    // faster so crests read as clean sweeping ridge lines, not jagged
    // noise teeth; crest sharpened with a gentle power curve
    let r = 0, amp = 0.58, f = 1;
    for (let o = 0; o < 4; o++) {
      const n = 1 - Math.abs(2 * vnoise(x * f + o * 17.3, z * f + o * 9.1) - 1);
      r += amp * n * n; amp *= 0.4; f *= 1.92;
    }
    return clamp01(Math.pow(r / 0.9, 1.18));
  }
  const smin = (a, b, k) => { const h = clamp01(0.5 + 0.5 * (b - a) / k); return b + (a - b) * h - k * h * (1 - h); };
  const smax = (a, b, k) => -smin(-a, -b, k);

  // ---- river centreline: exact copy of world.js (deflected west of strips)
  const riverRaw = z => 165 * Math.sin(z / 730) + 52 * Math.sin(z / 310 + 1.7) - 55;
  const riverCx = z => {
    const raw = riverRaw(z);
    const w = Math.max(bump(z, -980, -620, 300, 860), bump(z, 3580, 4140, 5050, 5620));
    return raw + (smin(raw, -178, 85) - raw) * w;
  };
  // ---- hill roads: world.js course + extra west deflection so the west
  // road passes WEST of the river at the departure strip (raw course ran
  // in the river at z~25), plus a generic push-away from the riverbanks.
  function roadX(side, z) {
    let x = side * (325 + 168 * Math.sin(z / 540 + side * 1.3) + 38 * Math.sin(z / 211 + side));
    if (side < 0) x = mix(x, -270, bump(z, -700, -470, 230, 500) * 0.94);
    else x += 148 * bump(z, 4280, 4580, 4960, 5320);
    const rc = riverCx(z), d = x - rc;
    if (Math.abs(d) < 96) x += Math.sign(d || side) * (96 - Math.abs(d)) * 0.82;
    return x;
  }

  const AIR = [{ z0: -420, z1: 120 }, { z0: 4380, z1: 4920 }];

  // v44 (Akmal: bentuk lekukan gunung jelek): ridges were straight
  // triangular facets — unwarped ridged noise on a coarse mesh. Domain
  // warp bends every crest line, a pow curve makes slopes concave
  // (steep crest, easing foot — real mountain lekukan), and carved
  // gullies break each face into spur-and-ravine rhythm.
  const warp = (x, z, amt, seed) => [
    x + amt * (fbm(x * 0.00042 + seed, z * 0.00042 + seed * 1.7) - 0.5) * 2,
    z + amt * (fbm(x * 0.00042 + seed * 2.3, z * 0.00042 + seed) - 0.5) * 2];
  function rangeShape(x, z, seed) {
    const [wx, wz] = warp(x, z, 440, seed);
    const main = ridged(wx * 0.00115 + seed, wz * 0.00115 + seed * 0.6);
    const spur = ridged(wx * 0.00052 + seed * 1.9, wz * 0.00185 + seed * 0.8);
    const crest = ridged(wx * 0.0029 + seed * 2.7, wz * 0.0029 + seed * 1.3);
    let r = clamp01(0.60 * main + 0.40 * spur + 0.22 * crest);
    r = Math.pow(r, 1.18); // concave face: crests keep height, mid-slope falls away
    // gullies: drainage channels carved down the face
    const gul = Math.pow(1 - ridged(wx * 0.0026 + seed * 3.1, wz * 0.0011 + seed), 3);
    return clamp01(r - 0.38 * gul * r);
  }

  // ---- visual height: groundH valley + ridged ranges + flattening ----
  function terrainH(x, z) {
    const ax = Math.abs(x);
    let h = LP.World.groundH(x, z);
    // v44 slope relief: near hills were smooth domes (groundH pow curve).
    // Visual-only spur/gully relief past the village band so the lekukan
    // reads on the hills the camera actually flies beside. Props follow
    // terrainH there (glprops gh), gameplay groundH untouched.
    if (ax > 470) {
      const [wx, wz] = warp(x, z, 190, 7.9);
      const relief = (fbm(wx * 0.0016 + 4.4, wz * 0.0016 + 9.2) - 0.5) * 74
        + (ridged(wx * 0.0011 + 21.5, wz * 0.0024 + 6.1) - 0.42) * 56;
      h += sstep(470, 760, ax) * (1 - sstep(1500, 2250, ax)) * relief;
    }
    // rolling foothills past the groundH 285 cap, so no flat mesa shelf
    // sits between the valley hills and the main ranges
    if (ax > 950) h += sstep(950, 1700, ax) * (1 - sstep(1700, 2400, ax))
                     * (140 + 200 * fbm(x * 0.0016 + 8.2, z * 0.0016 + 2.6));
    // side ranges: profile opens beyond the foothills, crests 700-1100
    const prof = Math.pow(sstep(600, 2350, ax), 1.3);
    if (prof > 0.001) {
      const ridge = rangeShape(x, z, 13.7);
      const peakVar = 0.86 + 0.30 * fbm(z * 0.0003 + (x > 0 ? 17 : 3), x > 0 ? 5 : 29);
      h = smax(h, Math.min(1120, prof * (200 + 940 * ridge) * peakVar), 70);
      // v18: nearer shoulder ridge in front of the main range — two
      // layered silhouettes with a misty saddle between, not one cone wall
      const prof2 = Math.pow(sstep(680, 1500, ax), 1.25) * (1 - sstep(1500, 2150, ax) * 0.55);
      const ridge2 = rangeShape(x, z, 51.7);
      h = smax(h, prof2 * (120 + 480 * ridge2) * peakVar, 55);
    }
    // end ranges N/S with a lower river pass at the valley mouth
    const endT = Math.max(sstep(5450, 6350, z), sstep(-820, -1380, z));
    if (endT > 0.001) {
      const notch = 0.30 + 0.70 * sstep(140, 780, ax);
      const endH = Math.pow(endT, 1.25) * (210 + 850 * rangeShape(x, z, 47.3)) * notch;
      h = smax(h, endH, 70);
    }
    // river channel + containment. v15 fixed the leak (water y=3.2 over a
    // sunken floodplain) with a levee crest at 48u, but v16 frame vs v14
    // (Akmal, measured on his crops): the crest wall at 48u / bank top 6.5
    // occluded both water edges from the chase camera, so the SAME 64u
    // ribbon read narrow, pinched and segmented — a ditch, not the wide
    // smooth river of v14. v17: water halfwidth 32->46 (92u wide), banks
    // a gentle ramp (3.35 at the edge -> 5.35 at 82u, was 6.5 at 48u),
    // and containment as a low wide rise: terrain floor 3.6 just outside
    // the water rising to 5.2 at 110u, always above water level 3.2, no
    // trench wall. Higher natural ground always wins.
    const dR = Math.abs(x - riverCx(z));
    if (dR < 48) h = mix(0.4, h, sstep(38, 48, dR) * 0.25);
    else if (dR < 210) {
      const floor = (3.6 + 1.6 * sstep(48, 110, dR)) * (1 - 0.25 * sstep(150, 210, dR));
      h = Math.max(h, floor * (1 - sstep(180, 210, dR)) + h * sstep(180, 210, dR));
    }
    // graded airfield pads win over everything nearby
    for (const s of AIR) {
      const dx = Math.max(ax - 124, 0), dz = Math.max(s.z0 - 70 - z, z - (s.z1 + 70), 0);
      const d = Math.hypot(dx, dz);
      if (d < 130) h = mix(2.0, h, sstep(0, 120, d));
    }
    return h;
  }

  // ---- vertex colour by height / slope / noise ----
  const TERR = [[44, 176, 50], [72, 198, 54], [168, 202, 64], [28, 160, 84], [120, 210, 72], [24, 166, 50]]; // v43 terrace greens deeper (kurang hijau)
  function colAt(x, z, h, slope) {
    const ax = Math.abs(x);
    const n1 = fbm(x * 0.004 + 3, z * 0.004), n2 = fbm(x * 0.02 + 21, z * 0.02 + 5);
    let col = mixC([34, 160, 46], [66, 202, 56], n1);                     // v42 valley meadow: fresh warm green, not olive-dull
    col = mixC(col, [150, 196, 74], sstep(0.62, 0.82, n2) * 0.18 * (1 - sstep(14, 40, h))); // v42 dry patches: golden, lighter touch
    if (ax < 278 && h < 14) col = mixC(col, [22, 132, 40], 0.55);            // v42 hedgerow under parcel gaps
    // v37 mountain colour (Akmal: warna gunung benerin): was slate blue-grey
    // slabs against a warm dawn sky. Now vivid warm forest green low ->
    // sunlit yellow-green high, golden scrub patches, so ridges sit in the
    // same warm light as the village instead of reading cold/dull.
    const forestT = sstep(38, 110, h) * (1 - sstep(720, 960, h)); // v42 forest climbs higher
    // v44 (Akmal: pohon ketutupan hijau gunung, kontras benerin): slope
    // forest was the same emerald as the pines, so trees vanished into
    // it. Slope goes lighter yellow-green meadow-forest with strong
    // light/dark patch rhythm; pines go deep blue-green (glprops) and
    // read as dark silhouettes against it.
    let slopeCol = mixC(mixC([44, 142, 54], [74, 186, 64], n2),
      [104, 208, 76], sstep(240, 560, h));
    slopeCol = shade(slopeCol, 0.82 + 0.36 * fbm(x * 0.0013 + 31, z * 0.0013 + 17));
    col = mixC(col, slopeCol, forestT * 0.98);
    col = mixC(col, [140, 196, 78], sstep(0.58, 0.88, n1) * 0.12 * sstep(200, 340, h) * (1 - sstep(440, 580, h))); // v42 golden scrub, accent only
    // terraced fields: contour bands on the lower slopes (tread colour by
    // band, earth bank on the steep riser between treads)
    if (h > 9 && h < 220 && ax < 700) {
      const band = Math.floor(h / 15), seg = Math.floor(z / 260);
      const tc = TERR[Math.floor(hash(band * 3.7 + (x > 0 ? 7 : 3), seg * 1.31) * TERR.length) % TERR.length];
      const t = sstep(9, 26, h) * (1 - sstep(150, 220, h)) * (1 - sstep(0.7, 1.0, slope));
      col = mixC(col, shade(tc, 0.9 + 0.2 * n2), 0.78 * t);
      col = mixC(col, [96, 128, 58], sstep(0.42, 0.9, slope) * 0.45 * sstep(9, 26, h) * (1 - sstep(190, 260, h))); // v42 warm earth bank
    }
    // pale high ground, then rock on the steep (strata-banded), then snow
    // v18: warmer rock + clearer strata + snowline a touch lower so crests
    // catch light and the silhouette reads pretty, not a dark cone
    col = mixC(col, [140, 210, 116], sstep(560, 820, h) * 0.42);          // v42 green-sage high ground
    const rockT = Math.max(sstep(0.88, 1.38, slope), sstep(780, 980, h) * 0.4); // v42 rock only steep/crest, forest owns slopes
    const strata = 0.84 + 0.26 * Math.sin(h * 0.09 + n1 * 4);
    col = mixC(col, shade(mixC([142, 132, 96], [192, 178, 132], n2), strata), rockT * 0.72); // v42 bright terracotta rock
    const snowT = sstep(700, 940, h) * (1 - sstep(0.8, 1.3, slope));
    col = mixC(col, [252, 244, 228], snowT * 0.94);                        // warm snow
    // sandy river margin under / beside the bank ribbons
    const dR = Math.abs(x - riverCx(z));
    if (dR < 106 && h < 16) col = mixC(col, [110, 164, 84], sstep(106, 60, dR) * 0.5); // v42 warm sand margin
    return shade(col, 0.96 + 0.14 * n2); // v42 lift
  }

  let cached = null;
  function build(H) {
    if (cached) return cached;
    const g = H.geo();
    // flat rect helpers (winding => normal up); colours per corner for quadC
    const flatC = (x0, x1, z0, z1, y, ca, cb, cc, cd, alpha = 1, emis = 0) =>
      g.quadC([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], ca, cb, cc, cd, alpha, emis);
    const flat = (x0, x1, z0, z1, y, col, alpha = 1, emis = 0) =>
      flatC(Math.min(x0, x1), Math.max(x0, x1), Math.min(z0, z1), Math.max(z0, z1), y, col, col, col, col, alpha, emis);
    // ribbon strip between two offset profiles along a centreline fn
    function ribbon(zA, zB, step, cxFn, profile, yFn, colFn, emis) {
      // profile: [offset,...]; yFn(off,z,x) ; colFn(off,z) -> colour
      let prev = null;
      for (let z = zA; z <= zB + 0.1; z += step) {
        const cx = cxFn(z), dcx = (cxFn(z + 6) - cxFn(z - 6)) / 12;
        const il = 1 / Math.hypot(1, dcx), nx = il, nz = -dcx * il; // perpendicular
        const row = profile.map(off => {
          const px = cx + off * nx, pz = z + off * nz;
          return { p: [px, yFn(off, z, px, pz), pz], c: colFn(off, z) };
        });
        if (prev) for (let i = 0; i < row.length - 1; i++)
          g.quadC(prev[i].p, row[i].p, row[i + 1].p, prev[i + 1].p,
                  prev[i].c, row[i].c, row[i + 1].c, prev[i + 1].c, 1, emis);
        prev = row;
      }
    }

    // ============ 1. heightfield: dense valley, dense ranges (v44) ======
    // v44: far steps were 60..420u — huge straight triangles = the ugly
    // lekukan. Range mesh now 55..110u steps + smooth per-vertex normals
    // from the height gradient, so crests curve instead of faceting.
    const far = [700, 755, 815, 880, 950, 1030, 1115, 1210, 1315, 1430, 1560, 1700, 1860, 2040, 2260, 2600];
    const xs = [...far].reverse().map(v => -v);
    for (let x = -665; x <= 665; x += 35) xs.push(x);
    xs.push(...far);
    const zs = [-1400, -1240, -1100, -980, -880, -800, -720, -640];
    for (let z = -560; z <= 5480; z += 34) zs.push(z);
    zs.push(5560, 5660, 5780, 5920, 6100, 6400);
    const NX = xs.length, NZ = zs.length, hs = new Float32Array(NX * NZ);
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) hs[j * NX + i] = terrainH(xs[i], zs[j]);
    const cols = new Array(NX * NZ), nors = new Array(NX * NZ);
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const iL = Math.max(0, i - 1), iR = Math.min(NX - 1, i + 1);
      const jD = Math.max(0, j - 1), jU = Math.min(NZ - 1, j + 1);
      const gx = (hs[j * NX + iR] - hs[j * NX + iL]) / (xs[iR] - xs[iL]);
      const gz = (hs[jU * NX + i] - hs[jD * NX + i]) / (zs[jU] - zs[jD]);
      cols[j * NX + i] = colAt(xs[i], zs[j], hs[j * NX + i], Math.min(1.6, Math.hypot(gx, gz)));
      const il = 1 / Math.hypot(gx, 1, gz);
      nors[j * NX + i] = [-gx * il, il, -gz * il];
    }
    for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) {
      const a = j * NX + i, b = (j + 1) * NX + i, c = (j + 1) * NX + i + 1, d = j * NX + i + 1;
      g.quadCN([xs[i], hs[a], zs[j]], [xs[i], hs[b], zs[j + 1]],
              [xs[i + 1], hs[c], zs[j + 1]], [xs[i + 1], hs[d], zs[j]],
              cols[a], cols[b], cols[c], cols[d],
              nors[a], nors[b], nors[c], nors[d]);
    }

    // ============ valley parcel patchwork: level paddies/fields, hedgerow gaps
    const PARCEL = [[40, 180, 50], [22, 158, 50], [76, 202, 56], [160, 204, 66],
                    [20, 150, 70], [128, 190, 64], [56, 190, 70]]; // v42 vivid paddy patchwork
    const colBounds = [-262, -178, -96, -18, 64, 150, 262];
    for (let row = 0, z0 = -640; z0 < 5480; row++) {
      const z1 = z0 + 96 + hash(row, 4.7) * 56;
      for (let ci = 0; ci < colBounds.length - 1; ci++) {
        const x0 = colBounds[ci], x1 = colBounds[ci + 1], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
        const nearStrip = AIR.some(s => Math.abs(cx) < 140 && cz > s.z0 - 80 && cz < s.z1 + 80);
        const dR = Math.abs(cx - riverCx(cz));
        // v14 (Akmal: air masuk daerah rumah): a parcel is a RECT, not its
        // centre — flooded paddies used to be painted straight through the
        // village rows (parcels reach |x|262, houses start |x|165) and a
        // parcel whose centre cleared the river could still dip its corner
        // into the bank. Skip parcels intersecting a village zone, and
        // measure river distance at the rect edges, not the centre.
        const VIL = [[-318,-180],[302,430],[-294,985],[288,1490],[-302,2030],
          [332,2560],[298,3110],[-338,3520],[-345,4210],[345,5130]];
        const inVillage = VIL.some(([vx, vz]) =>
          x1 > vx - 205 && x0 < vx + 205 && z1 > vz - 300 && z0 < vz + 300);
        let dRect = 1e9;
        for (const px of [x0, cx, x1]) for (const pz of [z0, cz, z1])
          dRect = Math.min(dRect, Math.abs(px - riverCx(pz)));
        if (nearStrip || inVillage || dRect < 96 || hash(ci * 9.1, row * 3.3) < 0.08) continue; // v17: clear of the wider bank (to 96u)
        const cornerH = [terrainH(x0, z0), terrainH(x0, z1), terrainH(x1, z1), terrainH(x1, z0)];
        const hMax = Math.max(...cornerH);
        if (hMax - Math.min(...cornerH) > 5.5 || hMax > 16) continue;
        const y = hMax + 0.7, inset = 3.5;
        const pick = hash(ci * 5.3 + 1, row * 7.9);
        // v15: flooded paddies were the other "leak" — pale mirror rects
        // hard against village edges. Flood only far from the river AND
        // outside an expanded village halo, and rim them with a bund.
        const nearVillage = VIL.some(([vx, vz]) =>
          x1 > vx - 310 && x0 < vx + 310 && z1 > vz - 430 && z0 < vz + 430);
        const flooded = dRect > 155 && !nearVillage && pick > 0.90;
        const ploughed = !flooded && pick < 0.1;
        const base = flooded ? [22, 84, 94] : ploughed ? [146, 108, 66] // v42 warm ploughed earth
          : PARCEL[Math.floor(hash(ci * 2.9, row * 6.1) * PARCEL.length) % PARCEL.length];
        const tint = 0.9 + hash(ci, row * 1.7) * 0.2;
        const cA = shade(base, tint), cB = shade(base, tint * 1.06);
        flatC(x0 + inset, x1 - inset, z0 + inset, z1 - inset, y, cA, cB, cA, cB, 1, flooded ? 2 : 0);
        if (flooded) { // raised earth bund rim: paddy water is enclosed
          const rim = [96, 76, 48], ry2 = y + 1.5, rw = 3.2;
          flat(x0 + inset, x1 - inset, z0 + inset, z0 + inset + rw, ry2, rim);
          flat(x0 + inset, x1 - inset, z1 - inset - rw, z1 - inset, ry2, rim);
          flat(x0 + inset, x0 + inset + rw, z0 + inset, z1 - inset, ry2, rim);
          flat(x1 - inset - rw, x1 - inset, z0 + inset, z1 - inset, ry2, rim);
        }
        const bund = shade(base, 0.62), yb = y - 4.2; // bund skirt: level parcel never floats
        g.quad([x0 + inset, yb, z0 + inset], [x0 + inset, y, z0 + inset], [x1 - inset, y, z0 + inset], [x1 - inset, yb, z0 + inset], bund);
        g.quad([x1 - inset, yb, z1 - inset], [x1 - inset, y, z1 - inset], [x0 + inset, y, z1 - inset], [x0 + inset, yb, z1 - inset], bund);
        g.quad([x0 + inset, yb, z1 - inset], [x0 + inset, y, z1 - inset], [x0 + inset, y, z0 + inset], [x0 + inset, yb, z0 + inset], bund);
        g.quad([x1 - inset, yb, z0 + inset], [x1 - inset, y, z0 + inset], [x1 - inset, y, z1 - inset], [x1 - inset, yb, z1 - inset], bund);
      }
      z0 = z1;
    }

    // ============ 2. river: WIDE water ribbon (emis 2) + gentle banks ====
    // v17 (Akmal v14-vs-v16 crops): v14 read wide/smooth/continuous, v16
    // narrow/pinched/segmented. Ribbon 64u -> 92u, finer step (40->26)
    // so bends stay smooth, banks a low ramp instead of a levee wall.
    // v37: colour varies along the course too (deep pools / pale shallows),
    // not one flat blue carpet strip; shader adds flow streaks on top.
    const waterCol = (off, z) => {
      // v57: deeper centre + pale foam lip at both edges — the flat cyan
      // strip read as a carpet in the cockpit frame; depth gradient and
      // a foam edge give the water a near/far read at any altitude.
      const pool = fbm(z * 0.0016 + 9, off * 0.02);
      const ao = Math.abs(off);
      const base = ao < 1 ? [7, 50, 70] : ao < 12 ? [9, 68, 86] : ao < 30 ? [14, 90, 98]
        : ao < 42 ? [34, 122, 108] : [158, 196, 178];
      return shade(base, 0.8 + pool * 0.5);
    };
    ribbon(-1280, 6280, 26, riverCx, [-46, -42, -30, -12, 0, 12, 30, 42, 46], () => 3.2, waterCol, 2);
    // v43 (Akmal: tanah tengah sungai benerin): mid-river sandbars removed —
    // pale spits read as land sitting in the middle of the river.
    for (const s of [-1, 1]) {
      const prof = [46, 54, 66, 82, 100].map(v => s * v);
      if (s < 0) prof.reverse();
      ribbon(-1280, 6280, 26, riverCx, prof,
        (off, z, px, pz) => Math.abs(off) < 50 ? 3.35 : Math.abs(off) < 60 ? 4.15
          : Math.abs(off) < 74 ? 4.75 : Math.abs(off) < 91 ? 5.35
          : Math.max(terrainH(px, pz) + 0.35, 5.5),
        off => Math.abs(off) < 50 ? [88, 138, 70] : Math.abs(off) < 60 ? [126, 168, 88]
          : Math.abs(off) < 74 ? [52, 164, 60] : Math.abs(off) < 91 ? [40, 156, 54]
          : [30, 146, 50], 0); // v43 bank green to the water edge
    }

    // ============ 4. winding hill roads both sides (tan, wheel tracks) =====
    for (const side of [-1, 1]) {
      const cxFn = z => roadX(side, z);
      const roadY = (off, z, px, pz) => {
        let y = Math.max(terrainH(px, pz), (terrainH(px, pz - 20) + terrainH(px, pz + 20)) / 2) + 1.05;
        if (Math.abs(off) < 1) y += 0.35; // crown
        const dR = Math.abs(px - riverCx(pz));
        if (dR < 96) y = Math.max(y, 3.2 + 5.0 * sstep(94, 48, dR)); // causeway / bridge deck (v17 wider river)
        return y;
      };
      ribbon(-820, 5720, 34, cxFn, [-11, -5.5, 0, 5.5, 11], roadY,
        off => Math.abs(off) > 8 ? [148, 120, 84] : Math.abs(off) > 2 ? [126, 100, 68] : [166, 138, 98], 0);
      for (const s of [-1, 1]) // earth skirt so the ribbon never floats on a riser
        ribbon(-820, 5720, 34, cxFn, s < 0 ? [-11, -11.01] : [11, 11.01],
          (off, z, px, pz) => roadY(s * 11, z, px, pz) - (Math.abs(off) > 11 ? 4.6 : 0),
          () => [104, 82, 54], 0);
    }

    // ============ 3. runways: pad, shoulder, slab, markings, apron, lights =
    const WHITE = [238, 240, 236], YELLOW = [216, 172, 70];
    const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc',
                  5: 'afgcd', 6: 'afgecd', 7: 'abc', 8: 'abcdefg', 9: 'abcfgd' };
    function digit(cx, cz, d, dir) { // seven-segment runway number, dir=+1 reads from south
      const W = 16, Hgt = 28, t = 0.24;
      const rects = { a: [-.5, .5 - t, .5, .5], g: [-.5, -t / 2, .5, t / 2], d: [-.5, -.5, .5, -.5 + t],
        f: [-.5, 0, -.5 + t, .5], b: [.5 - t, 0, .5, .5], e: [-.5, -.5, -.5 + t, 0], c: [.5 - t, -.5, .5, 0] };
      for (const s of SEG[d]) { const r = rects[s];
        flat(cx + dir * r[0] * W, cx + dir * r[2] * W, cz + dir * r[1] * Hgt, cz + dir * r[3] * Hgt, 4.85, WHITE); }
    }
    for (const st of AIR) {
      const len = st.z1 - st.z0, mid = (st.z0 + st.z1) / 2;
      // graded grass pad, mown longitudinal stripes, skirted edge
      for (let bx = -118; bx < 118; bx += 16.86) {
        const stripe = Math.round((bx + 118) / 16.86) % 2;
        for (let z = st.z0 - 44; z < st.z1 + 44; z += 54) {
          const c = shade(mixC([64, 152, 58], [98, 182, 70], stripe ? 0.75 : 0.15), // v42 airfield grass stripes
                          0.94 + hash(bx, z * 0.1) * 0.12);
          flat(bx, Math.min(118, bx + 16.86), z, Math.min(st.z1 + 44, z + 54), 2.6, c);
        }
      }
      for (const s of [-1, 1])
        g.quad([s * 118, 1.4, st.z0 - 44], [s * 118, 2.6, st.z0 - 44],
               [s * 118, 2.6, st.z1 + 44], [s * 118, 1.4, st.z1 + 44], [56, 132, 52]); // v42 grass skirt
      // gravel shoulder + dark edge strip
      for (const s of [-1, 1]) {
        flat(Math.min(s * 46, s * 60), Math.max(s * 46, s * 60), st.z0 - 10, st.z1 + 10, 3.7, [142, 128, 104]);
        flat(Math.min(s * 57, s * 60), Math.max(s * 57, s * 60), st.z0 - 10, st.z1 + 10, 3.78, [96, 86, 68]);
      }
      flat(-60, 60, st.z0 - 10, st.z0, 3.7, [142, 128, 104]);
      flat(-60, 60, st.z1, st.z1 + 10, 3.7, [142, 128, 104]);
      // blast pads with yellow chevrons
      for (const e of [0, 1]) {
        const zA = e ? st.z1 + 4 : st.z0 - 42, zB = e ? st.z1 + 42 : st.z0 - 4, dir = e ? 1 : -1;
        g.box(0, 2.6, (zA + zB) / 2, 72, 1.65, 38, [52, 54, 58]);
        for (let k = 0; k < 3; k++) {
          const zc = (zA + zB) / 2 + dir * (k - 1) * 11;
          g.quad([-26, 4.32, zc - 2], [0, 4.32, zc + dir * 13 - 2], [0, 4.32, zc + dir * 13 + 2], [-26, 4.32, zc + 2], YELLOW);
          g.quad([26, 4.32, zc - 2], [26, 4.32, zc + 2], [0, 4.32, zc + dir * 13 + 2], [0, 4.32, zc + dir * 13 - 2], YELLOW);
        }
      }
      // asphalt slab (top y=4.6, width 92) + seams + rubber + worn patches
      g.box(0, 2.6, mid, 92, 2.0, len, [40, 42, 47]);
      for (let z = st.z0 + 54; z < st.z1 - 20; z += 54) flat(-46, 46, z - 0.8, z + 0.8, 4.66, [30, 31, 35], 0.8);
      for (const sx of [-23, 23]) flat(sx - 0.8, sx + 0.8, st.z0 + 6, st.z1 - 6, 4.66, [30, 31, 35], 0.55);
      for (const e of [0, 1]) for (const sx of [-9, 9]) // touchdown rubber
        flat(sx - 3.6, sx + 3.6, e ? st.z1 - 235 : st.z0 + 105, e ? st.z1 - 105 : st.z0 + 235, 4.63, [22, 22, 25], 0.5);
      for (let i = 0; i < 14; i++) { // patched slabs
        const px = (hash(i, st.z0) - 0.5) * 70, pz = st.z0 + 30 + hash(i * 3, st.z0) * (len - 60);
        flat(px - 9, px + 9, pz, pz + 24, 4.64, hash(i, 9) < 0.5 ? [52, 54, 58] : [46, 47, 51], 0.55);
      }
      // painted markings y=4.85: edges, centreline dashes, thresholds,
      // aiming points, touchdown pairs, numbers 36 / 18
      for (const s of [-1, 1]) flat(s * 42.5 - 1.1, s * 42.5 + 1.1, st.z0 + 4, st.z1 - 4, 4.85, WHITE);
      for (let z = st.z0 + 96; z + 30 < st.z1 - 96; z += 54) flat(-1.3, 1.3, z, z + 30, 4.85, WHITE);
      for (const e of [0, 1]) {
        const dir = e ? -1 : 1, zT = e ? st.z1 - 12 : st.z0 + 12;
        for (let k = 0; k < 8; k++) { const bx = -36.75 + k * 10.5;
          flat(bx - 2.6, bx + 2.6, Math.min(zT, zT + dir * 34), Math.max(zT, zT + dir * 34), 4.85, WHITE); }
        for (const s of [-1, 1]) { // aiming point + touchdown pairs
          flat(s * 17 - 3.5, s * 17 + 3.5, Math.min(zT + dir * 138, zT + dir * 180), Math.max(zT + dir * 138, zT + dir * 180), 4.85, WHITE);
          for (const dz of [196, 232])
            flat(s * 17 - 2.6, s * 17 + 2.6, Math.min(zT + dir * dz, zT + dir * (dz + 24)), Math.max(zT + dir * dz, zT + dir * (dz + 24)), 4.85, WHITE);
        }
        const num = e ? [1, 8] : [3, 6], zN = zT + dir * 72;
        digit(-11 * dir, zN, num[0], dir); digit(11 * dir, zN, num[1], dir);
      }
      // apron east + taxiway connector + equipment pad
      const apZ0 = st.z0 + len * 0.52, apZ1 = st.z1 - 16, taxiZ = (apZ0 + apZ1) / 2;
      g.box(134, 2.6, (apZ0 + apZ1) / 2, 140, 1.75, apZ1 - apZ0, [118, 118, 112]); // top 4.35
      g.box(58, 2.6, taxiZ, 28, 1.85, 48, [104, 104, 100]);                          // taxiway top 4.45
      g.box(154, 2.6, apZ0 - 32, 100, 1.4, 64, [126, 120, 106]);                     // equipment pad top 4.0
      for (let z = apZ0 + 34; z < apZ1 - 8; z += 34) flat(66, 202, z - 0.8, z + 0.8, 4.52, [82, 82, 78], 0.7);
      for (let x = 98; x < 202; x += 34) flat(x - 0.8, x + 0.8, apZ0 + 4, apZ1 - 4, 4.52, [82, 82, 78], 0.7);
      flat(46, 170, taxiZ - 1.6, taxiZ + 1.6, 4.62, YELLOW);                        // taxi line + turn
      flat(168.4, 171.6, taxiZ, apZ1 - 34, 4.52, YELLOW);
      flat(120, 196, apZ1 - 36, apZ1 - 32.6, 4.52, YELLOW, 0.85);                   // parking T
      flat(156.4, 159.6, apZ1 - 36, apZ1 - 14, 4.52, YELLOW, 0.85);
      // v15: apron puddle removed — read as leaked water on the strip
      // edge lights + threshold/end light rows
      for (let z = st.z0; z <= st.z1; z += 60) for (const s of [-1, 1]) {
        g.box(s * 50, 3.7, z, 1.8, 1.2, 1.8, [44, 46, 50]);
        g.box(s * 50, 4.9, z, 2.6, 1.7, 2.6, [255, 196, 96], 0, 1, 1.5);
      }
      for (let x = -40; x <= 40; x += 10) {
        g.box(x, 3.7, st.z0 - 6, 2.4, 1.6, 2.4, [90, 255, 150], 0, 1, 1.6);
        g.box(x, 3.7, st.z1 + 6, 2.4, 1.6, 2.4, [255, 80, 70], 0, 1, 1.6);
      }
    }
    // hangar pad east of the final strip (props sit on this)
    g.box(251, 2.6, 4701, 90, 1.3, 322, [122, 118, 108]);
    flat(208, 294, 4546, 4856, 3.97, [132, 128, 118], 0.5);

    const chunks = H.chunked(g); const mesh = { n: chunks.reduce((a,c)=>a+c.n,0) };
    cached = { verts: mesh.n, draw(env) { H.drawChunks(chunks, env); } };
    return cached;
  }
  return { build, terrainH, riverCx, roadX };
})();
