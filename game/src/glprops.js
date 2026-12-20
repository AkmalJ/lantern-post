// LANTERN POST v12 — glprops.js : villages, forests, lanterns, bridges, boats.
// One static merged mesh, built once. Real 3D forms only: box walls, prism
// roofs, sphere canopies (seg 7-8), stacked-cone pines, cyl trunks/poles.
// Placement honours world.js exactly: river deflection west around both
// strips, road curves, airfield clear zone (|x|<118 + approach funnels).
LP.GLProps = (() => {
  'use strict';

  function build(H) {
    const g = H.geo();
    // v15: valley props sit on the VISUAL terrain (levee/floodplain raise
    // in glterrain), not raw groundH — otherwise houses/palms near the
    // river sink into the raised plain. Capped so slope props don't float.
    const gh = (x, z) => { const base = LP.World.groundH(x, z);
      if (!LP.GLTerrain) return base;
      // v44: slope props follow the visual terrain (relief/gullies past
      // |x|470) so pines sit in the lekukan, never buried/floating
      if (Math.abs(x) > 460) return LP.GLTerrain.terrainH(x, z);
      return Math.max(base, Math.min(LP.GLTerrain.terrainH(x, z), base + 9)); };

    // ---- deterministic RNG ----
    let seed = 0x1a2b3c4d >>> 0;
    const R = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const rr = (a, b) => a + R() * (b - a);
    const pick = arr => arr[(R() * arr.length) | 0];
    const shade = (c, f) => [Math.min(255, c[0] * f), Math.min(255, c[1] * f), Math.min(255, c[2] * f)];
    const jitter = (c, amt) => shade(c, 1 + (R() - 0.5) * amt);

    // ---- world curves (verbatim from world.js) ----
    const clamp01 = v => Math.max(0, Math.min(1, v));
    const sstep = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
    const bump = (z, a, b, c, d) => sstep(a, b, z) * (1 - sstep(c, d, z));
    const riverRaw = z => 165 * Math.sin(z / 730) + 52 * Math.sin(z / 310 + 1.7) - 55;
    const smin = (a, b, k) => { const h = clamp01(0.5 + 0.5 * (b - a) / k);
      return b + (a - b) * h - k * h * (1 - h); };
    const riverCx = z => { const raw = riverRaw(z);
      const w = Math.max(bump(z, -980, -620, 300, 860), bump(z, 3580, 4140, 5050, 5620));
      return raw + (smin(raw, -178, 85) - raw) * w; };
    const roadXOf = (side, z) => {
      let x = side * (325 + 168 * Math.sin(z / 540 + side * 1.3) + 38 * Math.sin(z / 211 + side));
      if (side < 0) x -= 42 * bump(z, -680, -460, 210, 470);
      else x += 148 * bump(z, 4280, 4580, 4960, 5320);
      return x; };
    const AIR = [{ z0: -420, z1: 120 }, { z0: 4380, z1: 4920 }];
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
      return false;
    }
    const BRIDGES = [920, 2480, 3680];
    const nearBridge = (x, z, pad) => BRIDGES.some(bz =>
      Math.abs(z - bz) < 30 + pad && Math.abs(x - riverCx(bz)) < 150);
    // generic ground-prop clearance: strips/funnels, river (halfwidth ~35),
    // both roads, bridge decks. pad ~ object radius.
    // v14 (Akmal: air masuk daerah rumah): river clearance is sampled over
    // the whole footprint depth, not just the centre point — the river
    // bends, so a house whose centre cleared the water could still have
    // its porch/annex corner standing in the bank ribbon (halfwidth 64).
    const riverClear = (x, z, pad) => {
      for (let dz = -52; dz <= 52; dz += 13)
        if (Math.abs(x - riverCx(z + dz)) < 88 + pad) return false; // v17: water halfwidth 46 + bank to ~100
      return true;
    };
    function okGround(x, z, pad, roadPad) {
      if (inClear(x, z, pad)) return false;
      if (!riverClear(x, z, pad)) return false;
      if (Math.abs(x - roadXOf(-1, z)) < roadPad) return false;
      if (Math.abs(x - roadXOf(1, z)) < roadPad) return false;
      if (nearBridge(x, z, pad)) return false;
      return true;
    }

    const stats = { houses: 0, hangars: 0, broadleaf: 0, pine: 0, palm: 0,
      lanterns: 0, bridges: 0, boats: 0, telegraph: 0, crates: 0, drums: 0, verts: 0,
      villages: [] };
    const housePts = [];   // for tree/lantern spacing
    const nearHouse = (x, z, d) => housePts.some(p => {
      const dx = p[0] - x, dz = p[1] - z; return dx * dx + dz * dz < d * d; });

    // ---- small geometry helpers on top of H.geo ----
    const loc = (x, y, z, ry) => { const c = Math.cos(ry), s = Math.sin(ry);
      return (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c]; };
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1;
      return [v[0] / l, v[1] / l, v[2] / l]; };
    // oriented box beam between two points (rails, branches, palm trunk, wires)
    function beam(a, b, w, h, col, alpha, emis) {
      const ax = norm(sub(b, a));
      let side = cross(ax, [0, 1, 0]);
      if (Math.hypot(side[0], side[1], side[2]) < 0.05) side = cross(ax, [1, 0, 0]);
      side = norm(side); const up = norm(cross(side, ax));
      const C = (p, sw, uh) => [p[0] + side[0] * sw + up[0] * uh,
        p[1] + side[1] * sw + up[1] * uh, p[2] + side[2] * sw + up[2] * uh];
      const hw = w / 2, hh = h / 2;
      const a0 = C(a, -hw, -hh), a1 = C(a, hw, -hh), a2 = C(a, hw, hh), a3 = C(a, -hw, hh);
      const b0 = C(b, -hw, -hh), b1 = C(b, hw, -hh), b2 = C(b, hw, hh), b3 = C(b, -hw, hh);
      const al = alpha === undefined ? 1 : alpha, em = emis || 0;
      g.quad(a3, a2, b2, b3, shade(col, 1.14), al, em);
      g.quad(a1, a0, b0, b1, shade(col, 0.62), al, em);
      g.quad(a2, a1, b1, b2, shade(col, 1.02), al, em);
      g.quad(a0, a3, b3, b0, shade(col, 0.8), al, em);
      g.quad(b3, b2, b1, b0, shade(col, 0.95), al, em);
      g.quad(a0, a1, a2, a3, shade(col, 0.7), al, em);
    }
    function disc(cx, cy, cz, r, col, seg, alpha) {
      for (let i = 0; i < seg; i++) { const a0 = i / seg * 6.283, a1 = (i + 1) / seg * 6.283;
        const p0 = [cx + Math.cos(a0) * r, 0, cz + Math.sin(a0) * r];
        const p1 = [cx + Math.cos(a1) * r, 0, cz + Math.sin(a1) * r];
        p0[1] = Math.max(cy, gh(p0[0], p0[2]) + 0.5);
        p1[1] = Math.max(cy, gh(p1[0], p1[2]) + 0.5);
        g.tri([cx, cy, cz], p0, p1, col, alpha === undefined ? 1 : alpha); }
    }

    // ---- palettes ----
    // v18 (Akmal: bentuk+penempatan rumah rapih): walls mostly warm cream
    // so houses read as one village family from the air; roofs brighter
    // terracotta/teal/slate (v17 roofs read as dark slabs at distance).
    // v42 (Akmal: warna rumah kurang): warm pastel walls with real hue
    // variety (cream/peach/butter/mint/rose/sky) + vivid roofs
    // (terracotta/coral/teal/slate/gold/burgundy) — harmonious village,
    // not grey slabs, not neon.
    // v57: walls deepened a step — at [250..] they blew out to white
    // boxes against the green in the cockpit village; warm plaster now.
    const WALLS = [[236, 210, 168], [240, 222, 192], [238, 198, 152], [216, 226, 182],
      [198, 220, 210], [240, 204, 172], [232, 188, 152], [224, 182, 168],
      [208, 214, 232], [234, 216, 162]];
    const ROOFS = [[224, 106, 62], [214, 88, 58], [86, 122, 156], [52, 158, 148],
      [216, 170, 92], [186, 82, 62], [88, 150, 112], [202, 120, 72],
      [156, 72, 84], [70, 140, 170]];
    const TIMBER = [96, 70, 48], DARKWOOD = [74, 54, 38], STONE = [122, 116, 106];
    const WINLIT = [255, 192, 98], WINDARK = [66, 82, 96];
    const LANT = [255, 178, 86];

    // ================= lantern pole =================
    function lanternPole(x, z, hgt, armDir) {
      const y = gh(x, z) - 1;
      g.cyl(x, y, z, 2.7, 3.2, STONE, 6);                       // stone footing
      g.cyl(x, y, z, 1.05, hgt, DARKWOOD, 6);                   // pole
      const top = y + hgt;
      let lx = x, lz = z;
      if (armDir) { // crossarm reaching toward road/lane, lantern hangs off it
        lx = x + armDir[0] * 7.5; lz = z + armDir[1] * 7.5;
        beam([x, top - 1.2, z], [lx, top - 0.4, lz], 1.5, 1.5, DARKWOOD);
        g.cyl(lx, top - 4.6, lz, 0.45, 4.2, DARKWOOD, 5);      // hanger cord
      }
      const cy = top - 7.6;
      g.cone(lx, cy + 3.4, lz, 4.6, 3.4, [128, 52, 40], 7);     // cap
      g.sphere(lx, cy, lz, 3.7, LANT, 7, 4, 1.12, 1, 1.2);      // glowing paper globe
      g.cyl(lx, cy - 5.4, lz, 0.8, 1.6, [128, 52, 40], 5);      // tassel stub
      stats.lanterns++;
    }

    // ================= house =================
    function windowQuad(L, face, u, cy, hw, hd, w, h, lit) {
      // face: 0 front(+z) 1 back(-z) 2 east(+x) 3 west(-x); u = offset along face
      const defs = [
        { o: [u, cy, hd], a: [1, 0, 0], n: [0, 0, 1] },
        { o: [u, cy, -hd], a: [-1, 0, 0], n: [0, 0, -1] },
        { o: [hw, cy, u], a: [0, 0, -1], n: [1, 0, 0] },
        { o: [-hw, cy, u], a: [0, 0, 1], n: [-1, 0, 0] }];
      const d = defs[face];
      const pt = (du, dv, off) => L(d.o[0] + d.a[0] * du + d.n[0] * off,
        d.o[1] + dv, d.o[2] + d.a[2] * du + d.n[2] * off);
      const fw = w / 2 + 0.85, fh = h / 2 + 0.85;
      g.quad(pt(-fw, -fh, 0.3), pt(fw, -fh, 0.3), pt(fw, fh, 0.3), pt(-fw, fh, 0.3), TIMBER);
      g.quad(pt(-w / 2, -h / 2, 0.62), pt(w / 2, -h / 2, 0.62),
        pt(w / 2, h / 2, 0.62), pt(-w / 2, h / 2, 0.62),
        lit ? WINLIT : WINDARK, 1, lit ? 0.9 : 0);
      g.quad(pt(-0.4, -h / 2, 0.78), pt(0.4, -h / 2, 0.78),
        pt(0.4, h / 2, 0.78), pt(-0.4, h / 2, 0.78), TIMBER);   // mullion
    }

    function house(x, z, ry, big) {
      // v18: harmonised proportions — one village family, roof pitch tied
      // to width (v17 random 26-44 x 30-48 x h16-26 read as scattered slabs)
      const w = rr(30, 38) * (big ? 1.16 : 1), d = rr(34, 42) * (big ? 1.1 : 1),
        h = rr(18, 23) * (big ? 1.12 : 1), roofH = w * rr(0.36, 0.42);
      // floor sits on the highest corner (groundH terraces in 15u steps);
      // stone foundation stretches down to the lowest corner
      const L0 = loc(x, 0, z, ry);
      let gMin = gh(x, z), gMax = gMin;
      for (const sx of [1, -1]) for (const sz of [1, -1]) {
        const p = L0(sx * w / 2, 0, sz * d / 2), gv = gh(p[0], p[2]);
        gMin = Math.min(gMin, gv); gMax = Math.max(gMax, gv);
      }
      const floorY = gMax + 0.8, base = floorY - 6;
      const wall = jitter(pick(WALLS), 0.1), roof = jitter(pick(ROOFS), 0.12);
      const L = loc(x, base, z, ry), hw = w / 2, hd = d / 2, top = 6 + h;
      // v18: yard plot pad aligned to the house — neat parcels read from
      // the air instead of houses dropped on raw terrain. Packed earth or
      // kept grass, top just under the floor, skirt down to low corner.
      const plotCol = jitter(R() < 0.7 ? [74, 186, 72] : [150, 180, 96], 0.1); // v42 yard grass/earth brighter
      g.box(x, gMin - 3.2, z, w + 24, (gMax + 0.35) - (gMin - 3.2), d + 30, plotCol, ry);
      g.box(x, gMin - 3.5, z, w + 4.5, floorY + 1.6 - (gMin - 3.5), d + 4.5,
        jitter(STONE, 0.14), ry);                                        // foundation
      g.box(x, base + 2, z, w, h + 4, d, wall, ry);                        // walls
      // eave ceiling (closes the overhang from below) + prism roof + ridge beam
      // v61 (Akmal: map 3 banyak rumah gaada atapnya): prism takes WORLD y,
      // but top is house-local — without base the whole roof prism sat at
      // y~24 absolute, buried under canyon-slope houses (only the ridge /
      // tile beams / gables, drawn via L(), showed). base + top aligns it.
      g.quad(L(-hw - 3.6, top - 0.6, hd + 3.6), L(hw + 3.6, top - 0.6, hd + 3.6),
        L(hw + 3.6, top - 0.6, -hd - 3.6), L(-hw - 3.6, top - 0.6, -hd - 3.6), shade(wall, 0.55));
      g.prism(x, base + top - 0.6, z, w + 7.2, roofH, d + 7.2, roof, ry);
      const ridge = L(0, top + roofH - 1.4, 0);
      g.box(ridge[0], ridge[1], ridge[2], 3.2, 2.4, d + 8.4, shade(roof, 0.72), ry);
      // v18: tile-course lines up both slopes + eave fascia + gable
      // bargeboards — roof form reads at flying distance, not a flat slab
      for (const s of [1, -1]) {
        for (const t of [0.28, 0.52, 0.76]) {
          const lx = s * (hw + 3.6) * (1 - t), ly = top - 0.6 + roofH * t + 0.35;
          beam(L(lx, ly, -hd - 3.4), L(lx, ly, hd + 3.4), 1.15, 0.8, shade(roof, 0.78));
        }
        beam(L(s * (hw + 3.7), top - 1.1, -hd - 3.7), L(s * (hw + 3.7), top - 1.1, hd + 3.7),
          1.5, 2.1, shade(roof, 0.66));                                   // fascia
        for (const gz of [1, -1])
          beam(L(s * (hw + 3.6), top - 0.6, gz * (hd + 3.65)),
            L(0, top + roofH - 0.4, gz * (hd + 3.65)), 1.4, 1.7, TIMBER); // bargeboard
      }
      // gable infill in wall colour, just inside the roof triangles
      for (const s of [1, -1])
        g.tri(L(-hw + 0.4, top - 0.4, s * (hd + 3.35)), L(hw - 0.4, top - 0.4, s * (hd + 3.35)),
          L(0, top + roofH - 1.6, s * (hd + 3.35)), shade(wall, s > 0 ? 0.98 : 0.78));
      // corner boards (front pair) + wall plate beam
      for (const s of [1, -1])
        g.quad(L(s * hw - s * 1.1, 6, hd + 0.35), L(s * hw + s * 1.1, 6, hd + 0.35),
          L(s * hw + s * 1.1, top, hd + 0.35), L(s * hw - s * 1.1, top, hd + 0.35), TIMBER);
      // door + step, offset from centre
      const dx = rr(-0.22, 0.22) * w, dh = Math.min(13.5, h * 0.62);
      g.quad(L(dx - 4.4, 5.4, hd + 0.3), L(dx + 4.4, 5.4, hd + 0.3),
        L(dx + 4.4, 6 + dh + 1.6, hd + 0.3), L(dx - 4.4, 6 + dh + 1.6, hd + 0.3), TIMBER);
      g.quad(L(dx - 3.5, 5.4, hd + 0.62), L(dx + 3.5, 5.4, hd + 0.62),
        L(dx + 3.5, 6 + dh, hd + 0.62), L(dx - 3.5, 6 + dh, hd + 0.62),
        pick([[116, 72, 46], [72, 104, 100], [140, 62, 44]]));
      const step = L(dx, 0, hd + 3.4), stepY = gh(step[0], step[2]) - 1;
      g.box(step[0], Math.min(stepY, base + 3.6), step[2], 11,
        Math.max(2.6, base + 6.2 - stepY), 7, STONE, ry);
      // windows: front row (skip door bay), one per side, one at back
      const wy = 6 + h * rr(0.5, 0.6), nF = w > 37 ? 3 : 2;
      for (let i = 0; i < nF; i++) {
        const u = (i - (nF - 1) / 2) * (w * 0.62 / Math.max(1, nF - 1) || 0);
        if (Math.abs(u - dx) < 8.5) continue;
        windowQuad(L, 0, u, wy, hw, hd, rr(6.4, 7.8), rr(8.4, 10.4), R() < 0.82);
      }
      windowQuad(L, 2, rr(-0.2, 0.2) * d, wy, hw, hd, 6.6, 9, R() < 0.75);
      if (R() < 0.8) windowQuad(L, 3, rr(-0.2, 0.2) * d, wy, hw, hd, 6.6, 9, R() < 0.75);
      if (R() < 0.65) windowQuad(L, 1, rr(-0.25, 0.25) * w, wy, hw, hd, 6.6, 9, R() < 0.7);
      if (h > 22) windowQuad(L, 0, dx, 6 + h * 0.82, hw, hd, 5, 6.4, R() < 0.8); // attic
      // porch: slanted roof on two posts over the door bay (70%)
      if (R() < 0.7) {
        const pw = Math.min(w * 0.72, 30), pz = hd + 10.5, py = 6 + dh + 5.2;
        g.quad(L(dx - pw / 2, py, hd - 0.5), L(dx + pw / 2, py, hd - 0.5),
          L(dx + pw / 2, py - 3.6, pz + 1.6), L(dx - pw / 2, py - 3.6, pz + 1.6),
          shade(roof, 0.94));
        g.quad(L(dx - pw / 2, py - 0.9, hd - 0.5), L(dx + pw / 2, py - 0.9, hd - 0.5),
          L(dx + pw / 2, py - 4.5, pz + 1.6), L(dx - pw / 2, py - 4.5, pz + 1.6),
          shade(wall, 0.5));
        for (const s of [1, -1]) { const p = L(dx + s * (pw / 2 - 2), 0, pz - 1.2);
          const py0 = gh(p[0], p[2]) - 1;
          g.cyl(p[0], py0, p[2], 1.05, Math.max(6, base + py - 3.4 - py0), TIMBER, 5); }
        const deck = L(dx, 0, hd + 5.6), deckY = gh(deck[0], deck[2]) - 1;
        g.box(deck[0], Math.min(deckY, base + 4.2), deck[2], pw,
          Math.max(2.2, base + 6.4 - deckY), 11.5, jitter([138, 108, 74], 0.12), ry);
      }
      // v18: stone path porch -> lane + front fence with gate gap at the
      // door + hedge blobs down both plot sides (placement reads tended)
      {
        const pA = L(dx - 4.6, 0, hd + 9), pB = L(dx + 4.6, 0, hd + 9),
          pC = L(dx + 4.6, 0, hd + 34), pD = L(dx - 4.6, 0, hd + 34);
        for (const p of [pA, pB, pC, pD]) p[1] = gh(p[0], p[2]) + 0.55;
        g.quad(pA, pB, pC, pD, jitter([172, 158, 132], 0.08));
        const fz = hd + 14.5, fx = hw + 11;
        for (const seg of [[-fx, dx - 6.5], [dx + 6.5, fx]]) {
          if (seg[1] - seg[0] < 6) continue;
          const nP = Math.max(2, Math.round((seg[1] - seg[0]) / 11));
          let prev = null;
          for (let i = 0; i <= nP; i++) {
            const px = seg[0] + (seg[1] - seg[0]) * i / nP;
            const pp = L(px, 0, fz), py = gh(pp[0], pp[2]);
            g.cyl(pp[0], py - 0.6, pp[2], 0.85, 7.6, TIMBER, 5);
            if (prev) for (const ry2 of [6.4, 3.6])
              beam([prev[0], prev[1] + ry2, prev[2]], [pp[0], py + ry2, pp[2]], 0.95, 1.25, DARKWOOD);
            prev = [pp[0], py, pp[2]];
          }
        }
        for (const s of [1, -1]) for (let i = 0; i < 3; i++) {
          const hp = L(s * (hw + 9.5), 0, -hd + 6 + i * (d - 8) / 2);
          g.sphere(hp[0], gh(hp[0], hp[2]) + 3.4, hp[2], rr(4.6, 6),
            jitter([72, 112, 62], 0.16), 6, 4, 0.78);
        }
      }
      // chimney with cap (72%)
      if (R() < 0.72) {
        const cxo = (R() < 0.5 ? -1 : 1) * w * 0.21, czo = (R() < 0.5 ? -1 : 1) * d * 0.26;
        const cp = L(cxo, top + roofH * 0.32, czo);
        g.box(cp[0], cp[1], cp[2], 5.4, roofH * 0.95 + 6, 5.4,
          jitter([150, 92, 72], 0.14), ry);
        const cap = L(cxo, top + roofH * 1.27 + 5.4, czo);
        g.box(cap[0], cap[1], cap[2], 7.4, 1.9, 7.4, STONE, ry);
      }
      // lean-to annex shed (30%)
      if (R() < 0.3) {
        const s = R() < 0.5 ? 1 : -1, aw = rr(13, 18), ad = rr(16, 24), ah = rr(9, 13);
        const ap = L(s * (hw + aw / 2 - 1), 4.6, rr(-0.18, 0.18) * d);
        const apY = Math.min(gh(ap[0], ap[2]) - 2, ap[1]);
        g.box(ap[0], apY, ap[2], aw, ah + (ap[1] - apY), ad, jitter(pick(WALLS), 0.1), ry);
        g.prism(ap[0], ap[1] + ah - 0.4, ap[2], aw + 3.4, rr(4.5, 7), ad + 3.4,
          shade(roof, 0.92), ry);
      }
      // contact shadow: soft dark ellipse offset from the sun, grounds the
      // house in the terrain (no shadow maps in this renderer)
      disc(x + 9, gh(x + 9, z + 7) + 0.55, z + 7, Math.max(w, d) * 0.58, [14, 24, 16], 12, 0.26);
      housePts.push([x, z]);
      stats.houses++;
    }

    // village well / shrine: stone ring, posts, little roof, big lantern
    function well(x, z, ry) {
      const y = gh(x, z) - 1, L = loc(x, y, z, ry);
      g.cyl(x, y, z, 7.5, 6.5, STONE, 9);
      disc(x, y + 5.4, z, 6.4, [38, 74, 86], 9);
      for (const sx of [1, -1]) for (const sz of [1, -1]) {
        const p = L(sx * 8.6, 0, sz * 8.6); g.cyl(p[0], p[1], p[2], 1.1, 24, TIMBER, 5); }
      g.prism(x, y + 23.4, z, 25, 8.5, 25, pick(ROOFS), ry);
      g.sphere(x, y + 16.5, z, 4.6, LANT, 7, 4, 1.12, 1, 1.2);
      stats.lanterns++;
    }
    // market stall: counter, posts, striped slanted canopy
    function stall(x, z, ry) {
      const y = gh(x, z) - 1, L = loc(x, y, z, ry);
      const c = L(0, 0, 0);
      g.box(c[0], c[1], c[2], 20, 8.5, 11, jitter([146, 112, 76], 0.1), ry);
      for (const sx of [1, -1]) for (const sz of [1, -1]) {
        const p = L(sx * 9.4, 0, sz * 6.4); g.cyl(p[0], p[1], p[2], 0.85, 19, TIMBER, 5); }
      const cols = [pick([[178, 84, 54], [54, 116, 112], [196, 148, 64]]), [238, 228, 204]];
      for (let i = 0; i < 5; i++) { const x0 = -11.5 + i * 4.6, x1 = x0 + 4.6;
        g.quad(L(x0, 21.5, -8.6), L(x1, 21.5, -8.6), L(x1, 17.6, 8.6), L(x0, 17.6, 8.6),
          cols[i % 2]); }
      for (let i = 0; i < 4; i++) { const p = L(rr(-7, 7), 8.5, rr(-3, 3));
        g.box(p[0], p[1], p[2], rr(3.4, 5.4), rr(2.6, 4.2), rr(3.4, 5.4),
          pick([[196, 148, 64], [150, 84, 52], [104, 146, 72], [178, 96, 60]]), ry + rr(-0.3, 0.3)); }
    }

    // ================= villages =================
    // lane runs roughly along the valley; houses face it from both rows.
    const VILLAGES = [
      [-318, -180, 0.10], [302, 430, -0.14], [-294, 985, 0.16], [288, 1490, 0.08],
      [-302, 2030, -0.12], [332, 2560, 0.14], [298, 3110, 0.06], [-338, 3520, -0.16],
      [-345, 4210, 0.12], [345, 5130, -0.08]];
    for (const [vx, vz, laneA] of VILLAGES) {
      const dir = [Math.sin(laneA), Math.cos(laneA)];        // along lane
      const side = [dir[1], -dir[0]];                        // across lane
      const n = 10 + ((R() * 7) | 0);                        // 10..16 houses
      let placed = 0;
      const slots = Math.ceil(n / 2) + 3;
      // v18: packed-earth lane ribbon down the village centre (skipped
      // where it would cross river/road/clear zone) — houses line a real
      // street instead of floating in a field
      for (let a = -(slots * 29); a < slots * 29; a += 28) {
        const cx0 = vx + dir[0] * a, cz0 = vz + dir[1] * a;
        const cx1 = vx + dir[0] * (a + 28), cz1 = vz + dir[1] * (a + 28);
        if (!okGround(cx0, cz0, 6, 16) || !okGround(cx1, cz1, 6, 16)) continue;
        const q = [[cx0 - side[0] * 13, cz0 - side[1] * 13], [cx0 + side[0] * 13, cz0 + side[1] * 13],
          [cx1 + side[0] * 13, cz1 + side[1] * 13], [cx1 - side[0] * 13, cz1 - side[1] * 13]]
          .map(p => [p[0], gh(p[0], p[1]) + 0.45, p[1]]);
        g.quad(q[0], q[1], q[2], q[3], jitter([166, 144, 108], 0.07));
      }
      for (let slot = 0; slot < slots && placed < n; slot++) {
        // v18: fixed street rhythm — even 58u lots, one frontage line per
        // row, faces exactly on the lane (v17 jitter read as scatter)
        const along = (slot - (slots - 1) / 2) * 58;
        for (const sgn of [1, -1]) {
          if (placed >= n || R() < 0.05) continue;           // rare gap lot
          const rows = R() < 0.22 ? [0, 1] : [0];            // occasional back row
          for (const row of rows) {
            if (placed >= n) break;
            const across = sgn * (44 + row * 56);
            const x = vx + dir[0] * (along + row * 29) + side[0] * across;
            const z = vz + dir[1] * (along + row * 29) + side[1] * across;
            if (Math.abs(x) < 165 || Math.abs(x) > 408) continue;
            if (!okGround(x, z, 48, 42) || nearHouse(x, z, 50)) continue;
            const ry = Math.atan2(-side[0] * sgn, -side[1] * sgn);
            house(x, z, ry, placed === 0);
            placed++;
          }
        }
      }
      // lane lanterns + well at lane centre (kept off the road/river)
      for (let i = -2; i <= 2; i++) {
        if (i === 0) continue;
        const sgn = i % 2 ? 1 : -1;
        const x = vx + dir[0] * i * 96 + side[0] * sgn * 15;
        const z = vz + dir[1] * i * 96 + side[1] * sgn * 15;
        if (okGround(x, z, 10, 20) && !nearHouse(x, z, 30))
          lanternPole(x, z, rr(27, 32), [-side[0] * sgn, -side[1] * sgn]);
      }
      stats.villages.push(placed);
      if (okGround(vx, vz, 22, 26)) well(vx, vz, laneA);
      if (R() < 0.8) { const sx = vx + side[0] * 17 + dir[0] * 42,
          sz = vz + side[1] * 17 + dir[1] * 42;
        if (okGround(sx, sz, 22, 24) && !nearHouse(sx, sz, 34)) stall(sx, sz, laneA + Math.PI / 2); }
    }

    // ================= hangars + apron clutter =================
    function crate(x, z, s, ry) {
      const y = gh(x, z) - 0.6;
      g.box(x, y, z, s, s * rr(0.72, 0.95), s, jitter(pick(
        [[152, 116, 78], [136, 102, 68], [164, 128, 88]]), 0.14), ry);
      stats.crates++;
    }
    function drum(x, z) {
      const y = gh(x, z) - 0.6, col = jitter(pick(
        [[158, 76, 50], [62, 110, 106], [104, 116, 66], [88, 96, 110]]), 0.14);
      g.cyl(x, y, z, 3.1, 8.6, col, 8);
      disc(x, y + 8.6, z, 3.1, shade(col, 1.12), 8);
      g.cyl(x, y + 2.6, z, 3.28, 1.1, shade(col, 0.78), 8);   // rolled rib
      stats.drums++;
    }
    function hangar(x, z, ry) {
      const w = rr(70, 84), d = rr(84, 100), wallH = 17, r = w / 2, rise = r * 0.66;
      // floor raised toward the uphill terrace (capped: plinth, not a tower)
      const L0 = loc(x, 0, z, ry);
      let gMin = gh(x, z), gMax = gMin;
      for (const sx of [1, -1]) for (const sz of [1, -1]) {
        const p = L0(sx * w / 2, 0, sz * d / 2), gv = gh(p[0], p[2]);
        gMin = Math.min(gMin, gv); gMax = Math.max(gMax, gv);
      }
      const floorY = Math.min(gMax, gh(x, z) + 6) + 0.8, y = floorY - 3;
      const L = loc(x, y, z, ry);
      g.box(x, gMin - 3, z, w + 8, floorY + 1.2 - (gMin - 3), d + 8,
        jitter(STONE, 0.1), ry);                                          // plinth slab
      g.box(x, y + 2, z, w, wallH, d, jitter(pick(
        [[232, 204, 168], [216, 196, 168], [196, 216, 200]]), 0.08), ry); // v42 hangar low walls warm
      // semi-cylindrical (barrel) roof shell
      const seg = 11, roofCol = jitter(pick(
        [[204, 104, 66], [104, 138, 158], [62, 162, 150]]), 0.1); // v42 hangar roof vivid
      const arc = (a, zz) => L(Math.cos(a) * (r + 2.4), 2 + wallH + Math.sin(a) * rise, zz);
      for (let i = 0; i < seg; i++) {
        const a0 = i / seg * Math.PI, a1 = (i + 1) / seg * Math.PI;
        g.quad(arc(a0, -d / 2 - 2), arc(a1, -d / 2 - 2), arc(a1, d / 2 + 2), arc(a0, d / 2 + 2),
          shade(roofCol, 0.86 + 0.3 * Math.sin((a0 + a1) / 2)));
      }
      for (const s of [1, -1]) { // gable fans closing the barrel ends
        const cTop = L(0, 2 + wallH, s * (d / 2 + 1.6));
        for (let i = 0; i < seg; i++) {
          const a0 = i / seg * Math.PI, a1 = (i + 1) / seg * Math.PI;
          g.tri(cTop, arc(a0, s * (d / 2 + 1.6)), arc(a1, s * (d / 2 + 1.6)),
            shade(roofCol, s > 0 ? 0.92 : 0.74));
        }
      }
      // big sliding door on the -z barrel END (hangars are rotated so this
      // end faces west toward the strip); rectangle fits under the arch
      const doorW = w * 0.62, doorH = wallH + rise * 0.7, dz = -d / 2 - 2.3;
      g.quad(L(-doorW / 2 - 2.2, 3.2, dz), L(doorW / 2 + 2.2, 3.2, dz),
        L(doorW / 2 + 2.2, 3.2 + doorH + 2.2, dz), L(-doorW / 2 - 2.2, 3.2 + doorH + 2.2, dz),
        TIMBER);
      for (let i = 0; i < 4; i++) { const x0 = -doorW / 2 + i * doorW / 4, x1 = x0 + doorW / 4 - 1.2;
        g.quad(L(x0, 3.2, dz - 0.45), L(x1, 3.2, dz - 0.45),
          L(x1, 3.2 + doorH, dz - 0.45), L(x0, 3.2 + doorH, dz - 0.45),
          shade(roofCol, 0.8 + i * 0.07)); }
      for (let i = 0; i < 3; i++)
        windowQuad(L, 2, (i - 1) * d * 0.3, 2 + wallH * 0.62, r, d / 2, 6.5, 7.5, R() < 0.8);
      housePts.push([x, z]);
      stats.hangars++;
    }
    // east of both strips, west edge stays >190 from centreline (clear of |x|<150)
    hangar(228, -268, Math.PI / 2 + 0.03); hangar(232, 38, Math.PI / 2 - 0.02);
    hangar(230, 4520, Math.PI / 2 + 0.02); hangar(238, 4828, Math.PI / 2 - 0.03);
    for (const [cx, cz] of [[196, -150], [188, 96], [192, 4620], [200, 4928], [206, 4388]]) {
      const nC = 3 + ((R() * 4) | 0);
      for (let i = 0; i < nC; i++)
        crate(cx + rr(-16, 16), cz + rr(-20, 20), rr(7, 12), rr(0, 3.14));
      const nD = 3 + ((R() * 4) | 0);
      for (let i = 0; i < nD; i++) drum(cx + rr(14, 30), cz + rr(-18, 18));
    }
    // beacon towers east of each strip
    for (const bz of [-392, 4908]) {
      const x = 196, y = gh(x, bz) - 1;
      g.cyl(x, y, bz, 6.5, 44, jitter([188, 168, 144], 0.08), 8);
      g.cyl(x, y + 40, bz, 7.6, 3, TIMBER, 8);
      g.sphere(x, y + 49, bz, 5.6, LANT, 8, 4, 1.1, 1, 1.2);
      g.cone(x, y + 54.4, bz, 7.2, 6.5, [128, 52, 40], 8);
      stats.lanterns++;
    }

    // ================= trees =================
    const TRUNK = [102, 74, 50];
    const BROAD = [[26, 146, 44], [40, 168, 48], [18, 132, 44], [58, 182, 54],
      [36, 160, 48], [24, 144, 62]]; // v44 canopy deeper vs light slope
    // v44 (Akmal: pohon ketutupan hijau gunung): pines deep blue-green,
    // slope lightened in glterrain — dark silhouettes, readable trees
    const PINE = [[10, 84, 44], [8, 72, 38], [16, 96, 48], [12, 88, 56]];
    const PALMG = [[48, 196, 76], [72, 212, 84], [36, 184, 68]]; // v42 palm vivid

    // v18 (Akmal: pepohonan rapih cantik): spacing registry so canopies
    // never merge into one blob clump; trees stand as individuals
    const treePts = [];
    const nearTree = (x, z, d) => treePts.some(p => {
      const dx = p[0] - x, dz = p[1] - z; return dx * dx + dz * dz < d * d; });
    function broadleaf(x, z) {
      const s = rr(0.78, 1.18), y = gh(x, z) - 1.5;
      disc(x + 5, gh(x + 5, z + 4) + 0.5, z + 4, 13.5 * s, [10, 20, 12], 9, 0.34);
      const trunkH = rr(14, 19) * s;
      g.cone(x, y, z, 3.4 * s, 5.5 * s, jitter(TRUNK, 0.14), 7);      // root flare
      g.cyl(x, y + 3 * s, z, rr(1.6, 2.1) * s, trunkH, jitter(TRUNK, 0.14), 7);
      const main = [x + rr(-2, 2), y + trunkH + rr(10, 13) * s, z + rr(-2, 2)];
      const baseCol = R() < 0.06 ? [220, 158, 66] : pick(BROAD);   // rare autumn
      // tiered canopy: wide skirt, main crown, sunlit top cap — layered
      // volume instead of one flat ball
      const tiers = [[0.82, -5.5, 0.82], [1, 0, 1], [0.62, 6.5, 1.18]];
      for (let i = 0; i < tiers.length; i++) {
        const [rf, dy, cf] = tiers[i];
        const rad = rr(12, 14.5) * s * rf;
        g.sphere(main[0] + (i === 1 ? 0 : rr(-2.5, 2.5)), main[1] + dy * s,
          main[2] + (i === 1 ? 0 : rr(-2.5, 2.5)), rad,
          jitter(shade(baseCol, cf), 0.1), 9, 5, 0.74);
      }
      for (const sgn of [1, -1])   // two side limbs into the skirt
        beam([x, y + trunkH - 2, z],
          [main[0] + sgn * rr(6, 9) * s, main[1] - 7 * s, main[2] + rr(-4, 4)],
          2 * s, 2 * s, jitter(TRUNK, 0.14));
      treePts.push([x, z]);
      stats.broadleaf++;
    }
    function pine(x, z) {
      // v18: taller trunk, four slimmer tiers, lightening toward the tip
      const s = rr(0.82, 1.34), y = gh(x, z) - 1.5; // v43 pines bigger, hills read wooded
      disc(x + 4, gh(x + 4, z + 3) + 0.5, z + 3, 10 * s, [10, 20, 12], 9, 0.34);
      g.cyl(x, y, z, 1.45 * s, 15 * s, jitter(TRUNK, 0.14), 6);
      const col = pick(PINE);
      const tiers = [[12, 17, 9], [9.6, 15.5, 18.5], [7, 14, 27.5], [4.2, 11.5, 36]];
      for (let i = 0; i < tiers.length; i++) {
        const [rad, hgt, by] = tiers[i];
        g.cone(x, y + by * s, z, rad * s, hgt * s,
          jitter(shade(col, 0.72 + i * 0.17), 0.09), 10);
      }
      treePts.push([x, z]);
      stats.pine++;
    }
    function palm(x, z) {
      const s = rr(0.8, 1.2), y = gh(x, z) - 1;
      const leanA = R() * 6.283, lean = rr(7, 15) * s, hgt = rr(30, 40) * s;
      let p = [x, y, z];
      for (let i = 1; i <= 4; i++) {           // curved leaning trunk, 4 segments
        const t = i / 4;
        const q = [x + Math.cos(leanA) * lean * t * t, y + hgt * t,
          z + Math.sin(leanA) * lean * t * t];
        beam(p, q, (3.6 - i * 0.45) * s, (3.6 - i * 0.45) * s, jitter([128, 102, 72], 0.14));
        p = q;
      }
      const col = pick(PALMG), nF = 10;
      for (let i = 0; i < nF; i++) {           // drooping fronds, two tapered quads each
        const a = i / nF * 6.283 + rr(-0.2, 0.2), len = rr(17, 23) * s;
        const dx = Math.cos(a), dz = Math.sin(a), px = -dz, pz = dx;
        const mid = [p[0] + dx * len * 0.55, p[1] + rr(3.5, 6) * s, p[2] + dz * len * 0.55];
        const tip = [p[0] + dx * len, p[1] - rr(4, 8) * s, p[2] + dz * len];
        const w0 = 1.5 * s, w1 = 2.7 * s;
        const cc = jitter(col, 0.16);
        g.quad([p[0] - px * w0, p[1], p[2] - pz * w0], [p[0] + px * w0, p[1], p[2] + pz * w0],
          [mid[0] + px * w1, mid[1], mid[2] + pz * w1], [mid[0] - px * w1, mid[1], mid[2] - pz * w1], cc);
        g.quad([mid[0] - px * w1, mid[1], mid[2] - pz * w1], [mid[0] + px * w1, mid[1], mid[2] + pz * w1],
          tip, tip, shade(cc, 0.88));
      }
      g.sphere(p[0], p[1] - 1.6, p[2], 3.1 * s, jitter([96, 116, 58], 0.14), 6, 3, 0.9);
      treePts.push([x, z]);
      stats.palm++;
    }

    // pine forest: clustered groves up both slopes, following groundH
    // v43 (Akmal: kurang pohon hijau di bukitnya): 520 pines capped at
    // gh238 left the visible hills bare. Now ~1150, climbing to gh430,
    // starting closer in (|x|285), tighter spacing, bigger crowns.
    // v45 (Akmal: nah bagus perbanyak lagi pohonnya): groves alone left
    // bare patches between clusters on the visible slopes. Groves grow
    // to ~1500 (gh500, |x|262, spacing 14), then a uniform slope-fill
    // pass plants the gaps to ~2150 pines total — forest wall, not dots.
    {
      let guard = 0;
      while (stats.pine < 1500 && guard++ < 1400) {
        const sgn = R() < 0.5 ? 1 : -1;
        const cx = sgn * rr(300, 880), cz = rr(-520, 5450);
        const n = 26 + ((R() * 30) | 0), spread = rr(70, 175);
        for (let i = 0; i < n && stats.pine < 1580; i++) {
          const x = cx + (R() + R() - 1) * spread, z = cz + (R() + R() - 1) * spread * 1.25;
          if (Math.abs(x) < 262 || Math.abs(x) > 990) continue;
          if (gh(x, z) > 500) continue;                    // bare rock near summits
          if (inClear(x, z, 16) || nearHouse(x, z, 42) || nearTree(x, z, 14)) continue;
          pine(x, z);
        }
      }
      // slope fill: even scatter so no visible hillside stays bald
      guard = 0;
      while (stats.pine < 2150 && guard++ < 26000) {
        const sgn = R() < 0.5 ? 1 : -1;
        const x = sgn * rr(262, 990), z = rr(-540, 5480);
        if (gh(x, z) > 500) continue;
        if (inClear(x, z, 16) || nearHouse(x, z, 42) || nearTree(x, z, 14)) continue;
        pine(x, z);
      }
    }
    // v43 hill broadleaf: green round crowns mixed into the lower slopes
    // so hills read lush, not pine-only spikes.
    // v45: 190 -> 360, climbing to gh320, spacing 20.
    {
      let guard = 0, hillBroad = 0;
      while (hillBroad < 360 && guard++ < 1200) {
        const sgn = R() < 0.5 ? 1 : -1;
        const cx = sgn * rr(290, 700), cz = rr(-520, 5450);
        const n = 6 + ((R() * 10) | 0);
        for (let i = 0; i < n && hillBroad < 380; i++) {
          const x = cx + (R() + R() - 1) * 90, z = cz + (R() + R() - 1) * 110;
          if (Math.abs(x) < 262 || Math.abs(x) > 780) continue;
          if (gh(x, z) > 320) continue;
          if (inClear(x, z, 16) || nearHouse(x, z, 44) || nearTree(x, z, 20)) continue;
          broadleaf(x, z); hillBroad++;
        }
      }
    }
    // broadleaf: valley groves near villages/fields + singles along the banks
    // v45: valley adds ~200 more on top of the 360 hill crowns.
    {
      let guard = 0;
      while (stats.broadleaf < 560 && guard++ < 900) {
        let cx, cz;
        if (R() < 0.55) { const v = pick(VILLAGES);
          cx = v[0] + rr(-190, 190); cz = v[1] + rr(-260, 260); }
        else { cz = rr(-480, 5400);
          cx = riverCx(cz) + (R() < 0.5 ? -1 : 1) * rr(125, 265); }
        const n = 5 + ((R() * 8) | 0);
        for (let i = 0; i < n && stats.broadleaf < 590; i++) {
          const x = cx + (R() + R() - 1) * 66, z = cz + (R() + R() - 1) * 82;
          if (Math.abs(x) > 430) continue;
          if (!okGround(x, z, 20, 30) || nearHouse(x, z, 46) || nearTree(x, z, 25)) continue;
          broadleaf(x, z);
        }
      }
    }
    // palms hugging the river banks (v45: 78 -> 112)
    {
      let guard = 0;
      while (stats.palm < 112 && guard++ < 1400) {
        const z = rr(-460, 5380);
        const x = riverCx(z) + (R() < 0.5 ? -1 : 1) * rr(108, 150); // v17: outside wider bank
        if (!okGround(x, z, 12, 26) || nearHouse(x, z, 38) || nearTree(x, z, 22)) continue;
        palm(x, z);
      }
    }

    // ================= lanterns: roads + runway edges =================
    for (const side of [-1, 1]) {
      for (let z = -360; z < 5320; z += 330) {
        const zz = z + rr(-40, 40) + (side > 0 ? 165 : 0);
        const x = roadXOf(side, zz) + side * 21;
        if (!okGround(x, zz, 6, 0) || nearHouse(x, zz, 32)) continue;
        lanternPole(x, zz, rr(28, 34), [-side, 0]);
      }
    }
    // runway edge lanterns: low, both strips (the one sanctioned |x|<150 prop)
    for (const s of AIR) {
      for (let z = s.z0 + 26; z <= s.z1 - 10; z += 92) {
        for (const sx of [-76, 76]) lanternPole(sx, z, 15.5, null);
      }
      // approach lanterns on the funnel centreline shoulders
      for (let i = 1; i <= 3; i++) {
        lanternPole(-58, s.z0 - i * 74, 13.5, null);
        lanternPole(58, s.z0 - i * 74, 13.5, null);
      }
    }

    // ================= telegraph poles, east road =================
    {
      const tops = [];
      for (let z = -300; z < 5300; z += 305) {
        const x = roadXOf(1, z) + 33;
        if (inClear(x, z, 8) || !riverClear(x, z, 8) || nearHouse(x, z, 36)) {
          tops.push(null); continue;
        }
        const y = gh(x, z) - 1, hgt = 52;
        g.cyl(x, y, z, 1.25, hgt, DARKWOOD, 6);
        for (const [ay, aw] of [[hgt - 3, 15], [hgt - 9.5, 12]]) {
          const ry = Math.atan2(roadXOf(1, z + 60) - roadXOf(1, z - 60), 120);
          const px = Math.cos(ry), pz = -Math.sin(ry);
          beam([x - px * aw / 2, y + ay, z - pz * aw / 2],
            [x + px * aw / 2, y + ay, z + pz * aw / 2], 1.5, 1.7, TIMBER);
        }
        tops.push([x, y + hgt - 3, z]);
        stats.telegraph++;
      }
      // sagging wires between consecutive poles (two lines, 3 spans each)
      for (let i = 0; i + 1 < tops.length; i++) {
        const a = tops[i], b = tops[i + 1];
        if (!a || !b) continue;
        for (const off of [-6.4, 6.4]) {
          let prev = [a[0] + off, a[1], a[2]];
          for (let k = 1; k <= 3; k++) {
            const t = k / 3, sag = Math.sin(t * Math.PI) * 7;
            const q = [a[0] + (b[0] - a[0]) * t + off,
              a[1] + (b[1] - a[1]) * t - sag, a[2] + (b[2] - a[2]) * t];
            beam(prev, q, 0.42, 0.42, [42, 40, 44], 0.9);
            prev = q;
          }
        }
      }
    }

    // ================= bridges over the river =================
    function bridge(bz) {
      const cx = riverCx(bz), half = 108, deckW = 23;
      const yEnd = Math.max(gh(cx - half, bz), gh(cx + half, bz), 4) + 7;
      const yPeak = yEnd + 25;
      const deckY = t => yEnd + (yPeak - yEnd) * (1 - Math.pow(2 * t - 1, 2));
      const N = 11;
      // stone abutments + bank steps
      for (const s of [1, -1]) {
        const ax = cx + s * (half + 7);
        g.box(ax, gh(ax, bz) - 4, bz, 26, yEnd - gh(ax, bz) + 6, deckW + 12,
          jitter(STONE, 0.1), 0);
        for (let i = 0; i < 3; i++)
          g.box(cx + s * (half + 24 + i * 9), gh(cx + s * (half + 24 + i * 9), bz) - 2,
            bz, 9.5, 3.2 + (2 - i) * 1.6, deckW - 3, jitter(STONE, 0.14), 0);
      }
      // piers standing in the water
      for (const t of [0.3, 0.7]) {
        const px = cx - half + 2 * half * t;
        g.box(px, -3, bz, 11, deckY(t) - 1, deckW - 5, jitter(STONE, 0.12), 0);
      }
      // arched plank deck + side beams + rails
      const railTops = { '-1': [], '1': [] };
      for (let i = 0; i < N; i++) {
        const t0 = i / N, t1 = (i + 1) / N;
        const x0 = cx - half + 2 * half * t0, x1 = cx - half + 2 * half * t1;
        const y0 = deckY(t0), y1 = deckY(t1);
        beam([x0, y0 - 1.6, bz], [x1, y1 - 1.6, bz], deckW, 3.4,
          jitter([146, 110, 74], 0.13));
        for (const s of [1, -1]) {
          beam([x0, y0 - 4.6, bz + s * (deckW / 2 - 1.4)],
            [x1, y1 - 4.6, bz + s * (deckW / 2 - 1.4)], 3, 5.4, DARKWOOD);
          const px = (x0 + x1) / 2, py = (y0 + y1) / 2;
          g.cyl(px, py, bz + s * (deckW / 2 - 1.6), 0.95, 11.5, TIMBER, 5);
          railTops[s].push([px, py + 11.5, bz + s * (deckW / 2 - 1.6)]);
        }
      }
      for (const s of [1, -1]) {
        const pts = railTops[s];
        for (let i = 0; i + 1 < pts.length; i++) {
          beam(pts[i], pts[i + 1], 1.7, 1.9, TIMBER);
          beam([pts[i][0], pts[i][1] - 6, pts[i][2]],
            [pts[i + 1][0], pts[i + 1][1] - 6, pts[i + 1][2]], 1.2, 1.3, TIMBER);
        }
      }
      // lanterns: four corners + pair at the crown
      for (const s of [1, -1]) for (const e of [1, -1])
        lanternPole(cx + e * (half - 4), bz + s * (deckW / 2 + 3.5), 24, null);
      for (const s of [1, -1]) {
        const px = cx, py = yPeak;
        g.cyl(px, py, bz + s * (deckW / 2 - 1.6), 0.95, 17, DARKWOOD, 5);
        g.cone(px, py + 19.6, bz + s * (deckW / 2 - 1.6), 4.4, 3.2, [128, 52, 40], 7);
        g.sphere(px, py + 16.4, bz + s * (deckW / 2 - 1.6), 3.6, LANT, 7, 4, 1.12, 1, 1.2);
        stats.lanterns++;
      }
      stats.bridges++;
    }
    for (const bz of BRIDGES) bridge(bz);

    // ================= river boats =================
    function boat(bz, off) {
      const cx = riverCx(bz) + off;
      const slope = (riverCx(bz + 30) - riverCx(bz - 30)) / 60;
      const ry = Math.atan2(slope, 1) + (R() < 0.5 ? 0 : Math.PI);
      const L = loc(cx, 0, bz, ry);
      const len = rr(52, 68), wid = rr(15, 19), hull = jitter(pick(
        [[128, 84, 54], [96, 110, 104], [142, 92, 58]]), 0.12);
      // tapered hull from 4 cross-sections (pointed bow, squared stern)
      const secs = [[-0.5, 0.62, 6.4], [-0.22, 1, 6.8], [0.24, 0.94, 7.2], [0.5, 0.14, 9.6]];
      for (let i = 0; i + 1 < secs.length; i++) {
        const [z0, w0, y0] = secs[i], [z1, w1, y1] = secs[i + 1];
        for (const s of [1, -1]) {
          g.quad(L(s * wid * w0 * 0.34, 0.4, z0 * len), L(s * wid * w1 * 0.34, 0.4, z1 * len),
            L(s * wid * w1 / 2, y1, z1 * len), L(s * wid * w0 / 2, y0, z0 * len),
            shade(hull, s > 0 ? 1.05 : 0.8));
          beam(L(s * wid * w0 / 2, y0 + 0.5, z0 * len), L(s * wid * w1 / 2, y1 + 0.5, z1 * len),
            1.7, 1.7, DARKWOOD);                                     // gunwale rail
        }
        g.quad(L(-wid * w0 * 0.34, 0.4, z0 * len), L(wid * w0 * 0.34, 0.4, z0 * len),
          L(wid * w1 * 0.34, 0.4, z1 * len), L(-wid * w1 * 0.34, 0.4, z1 * len),
          shade(hull, 0.55));                                        // bottom
        g.quad(L(-wid * w0 / 2 + 1, y0 - 1.7, z0 * len), L(wid * w0 / 2 - 1, y0 - 1.7, z0 * len),
          L(wid * w1 / 2 - 1, y1 - 1.7, z1 * len), L(-wid * w1 / 2 + 1, y1 - 1.7, z1 * len),
          jitter([150, 118, 82], 0.1));                              // deck boards
      }
      // stern transom
      g.quad(L(-wid * 0.31, 0.4, -len / 2), L(wid * 0.31, 0.4, -len / 2),
        L(wid * 0.31, 6.4, -len / 2), L(-wid * 0.31, 6.4, -len / 2), shade(hull, 0.72));
      // canopy on four posts over the stern half
      const canZ = -len * 0.16;
      for (const sx of [1, -1]) for (const sz of [1, -1]) {
        const p = L(sx * (wid / 2 - 2), 5.4, canZ + sz * len * 0.17);
        g.cyl(p[0], p[1], p[2], 0.8, 13.5, TIMBER, 5);
      }
      const cp = L(0, 18.6, canZ);
      g.prism(cp[0], cp[1], cp[2], wid + 5, 6.4, len * 0.42,
        jitter(pick([[170, 136, 78], [178, 84, 54], [84, 128, 120]]), 0.1), ry);
      // cargo + bow lantern + mast with furled sail
      for (let i = 0; i < 3; i++) { const p = L(rr(-3.5, 3.5), 5.6, len * rr(0.08, 0.3));
        g.box(p[0], p[1], p[2], rr(6, 9), rr(4.5, 7), rr(6, 9),
          jitter([152, 116, 78], 0.14), ry + rr(-0.25, 0.25)); stats.crates++; }
      const mp = L(0, 5.8, len * 0.3);
      g.cyl(mp[0], mp[1], mp[2], 0.85, 30, DARKWOOD, 5);
      beam(L(0, 33, len * 0.3), L(0, 12, -len * 0.05), 1.1, 2.6, [226, 216, 192]);
      const lp = L(0, 9.4, len * 0.44);
      g.cyl(lp[0], lp[1], lp[2], 0.7, 10, DARKWOOD, 5);
      g.sphere(lp[0], lp[1] + 12.4, lp[2], 3.3, LANT, 7, 4, 1.12, 1, 1.2);
      g.cone(lp[0], lp[1] + 15.4, lp[2], 4.1, 3, [128, 52, 40], 7);
      stats.lanterns++;
      stats.boats++;
    }
    for (const [bz, off] of [[640, 14], [1560, -16], [2140, 12],
      [3060, -14], [3980, 15], [4620, 10]]) boat(bz, off);
    // last boat moored west of the final strip where the river deflects

    stats.verts = g.pos.length / 3;
    const chunks = H.chunked(g); const mesh = { n: chunks.reduce((a,c)=>a+c.n,0) };
    return {
      stats,
      draw(env) { H.drawChunks(chunks, env); },
    };
  }

  return { build };
})();
