// LANTERN POST v12 — gldyn.js : dynamic WebGL geometry (plane, cockpit,
// lantern gates, mail targets, pouches, shadows, wind ribbons).
// Rebuilt every frame into reused dynamic meshes (H.update). Two passes:
// opaque first, translucent last (glcore keeps depthMask on, so transparent
// fragments must never write depth before opaque geometry behind them).
//
// ORIENTATION SIGNS (verified against glcore basis() + mat definitions):
//   heading 0 = +z, forward = (sin h, 0, cos h); pitch up positive;
//   roll positive = right-hand wing rises in basis() terms.
//   rotY(h)      : local +z -> (sin h,0,cos h), local +x -> (cos h,0,-sin h)
//   rotX(-pitch) : local +z -> (0,sin p,cos p)  (rotX(+a) pitches nose DOWN,
//                  because its +z column is (0,-sin a,cos a))
//   rotZ(roll)   : local +x -> (cos r,sin r,0), local +y -> (-sin r,cos r,0),
//                  identical to basis() R2/U2 roll mixing.
//   model = compose(tr(x,y,z), rotY(heading), rotX(-pitch), rotZ(roll))
//   reproduces basis(heading,pitch,roll) columns exactly (R,U,F).
// Plane local: nose +z, wingspan x -27..27, fuselage z -23..23, y up,
// wheels bottom at y=-8 (game parks plane origin at groundH+8).
// Cockpit local: x = env.R (screen right), y = env.U, z = env.F (forward),
// origin at env.cam; model matrix columns are literally R,U,F,cam.
// NOTE: shader treats emis > 1.5 as WATER — every emissive here stays <= 1.45.
LP.GLDyn = (() => {
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, f) => a + (b - a) * f;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const scl = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const shade = (c, f) => [Math.min(255, c[0] * f), Math.min(255, c[1] * f), Math.min(255, c[2] * f)];
  const groundH = (x, z) => (LP.World && LP.World.groundH) ? LP.World.groundH(x, z) : 0;

  // palette
  const CREAM = [246, 233, 204], CREAM_D = [222, 204, 168], RED = [178, 38, 34],
    RED_B = [208, 54, 40], DARK = [40, 38, 44], INK = [26, 24, 30],
    GLASS = [30, 50, 70], GLASS_L = [86, 128, 158], TEAL = [30, 118, 128],
    BAMBOO = [198, 160, 94], BAMBOO_D = [150, 112, 62], BAMBOO_DIM = [128, 108, 82],
    LANTERN = [255, 168, 66], LANTERN_R = [255, 96, 52], GOLD = [255, 198, 66],
    SACK = [196, 164, 110], WHITE = [250, 248, 240];

  // ---------- generic builders on top of H.geo ----------
  // oriented box: centre c, orthonormal axes u/v/w, half-extents hx/hy/hz
  function obox(g, c, u, v, w, hx, hy, hz, col, alpha = 1, emis = 0) {
    const P = (sx, sy, sz) => [c[0] + u[0] * sx * hx + v[0] * sy * hy + w[0] * sz * hz,
                               c[1] + u[1] * sx * hx + v[1] * sy * hy + w[1] * sz * hz,
                               c[2] + u[2] * sx * hx + v[2] * sy * hy + w[2] * sz * hz];
    const a = P(-1,-1,-1), b = P(1,-1,-1), d = P(1,1,-1), e = P(-1,1,-1);
    const f = P(-1,-1,1), h = P(1,-1,1), i = P(1,1,1), j = P(-1,1,1);
    g.quad(f, h, i, j, shade(col, 1.0), alpha, emis);    // +w
    g.quad(b, a, e, d, shade(col, 0.74), alpha, emis);   // -w
    g.quad(h, b, d, i, shade(col, 1.06), alpha, emis);   // +u
    g.quad(a, f, j, e, shade(col, 0.85), alpha, emis);   // -u
    g.quad(j, i, d, e, shade(col, 1.15), alpha, emis);   // +v (top)
    g.quad(a, b, h, f, shade(col, 0.62), alpha, emis);   // -v (bottom)
  }
  const X = [1,0,0], Y = [0,1,0], Z = [0,0,1];
  // axis-aligned box from centre + full size (g.box takes bottom-y; this doesn't)
  function cbox(g, cx, cy, cz, w, h, d, col, alpha = 1, emis = 0) {
    obox(g, [cx, cy, cz], X, Y, Z, w / 2, h / 2, d / 2, col, alpha, emis);
  }
  // square-section beam between two points (struts, spokes, posts, legs)
  function beam(g, a, b, thick, col, alpha = 1, emis = 0, thickY) {
    const w = norm(sub(b, a)), len = Math.hypot(b[0]-a[0], b[1]-a[1], b[2]-a[2]);
    const ref = Math.abs(w[1]) > 0.9 ? X : Y;
    const u = norm(cross(ref, w)), v = cross(w, u);
    obox(g, scl(add(a, b), 0.5), u, v, w, thick / 2, (thickY || thick) / 2, len / 2, col, alpha, emis);
  }
  // tapered tube along +z through stations {z,rx,ry,cy}; optional side
  // cheatline band (accent) painted on the near-horizontal side faces
  function tube(g, st, col, seg = 12, alpha = 1, emis = 0, accent = null) {
    const ring = s => { const pts = [];
      for (let i = 0; i < seg; i++) { const a = i / seg * TAU;
        pts.push([Math.cos(a) * s.rx, s.cy + Math.sin(a) * s.ry, s.z]); } return pts; };
    const rings = st.map(ring);
    for (let k = 0; k < st.length - 1; k++)
      for (let i = 0; i < seg; i++) {
        const j = (i + 1) % seg, am = (i + 0.5) / seg * TAU;
        let c = col;
        if (accent && Math.abs(Math.cos(am)) > 0.72 && Math.sin(am) > -0.08 && Math.sin(am) < 0.52) c = accent;
        else if (Math.sin(am) < -0.55) c = shade(col, 0.8);       // belly
        else if (Math.sin(am) > 0.72) c = shade(col, 1.07);       // spine
        g.quad(rings[k][i], rings[k][j], rings[k+1][j], rings[k+1][i], c, alpha, emis);
      }
    // end caps (fans)
    const cap = (s, pts, flip) => { const c = [0, s.cy, s.z];
      for (let i = 0; i < seg; i++) { const j = (i + 1) % seg;
        if (flip) g.tri(c, pts[j], pts[i], shade(col, 0.9), alpha, emis);
        else g.tri(c, pts[i], pts[j], shade(col, 0.9), alpha, emis); } };
    cap(st[0], rings[0], true); cap(st[st.length - 1], rings[rings.length - 1], false);
  }
  // flat disc / ellipse: centre + two radius vectors
  function disc(g, c, u, v, col, alpha = 1, emis = 0, seg = 20) {
    for (let i = 0; i < seg; i++) { const a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU;
      g.tri(c, add(c, add(scl(u, Math.cos(a0)), scl(v, Math.sin(a0)))),
               add(c, add(scl(u, Math.cos(a1)), scl(v, Math.sin(a1)))), col, alpha, emis); }
  }
  // flat annulus in the u/v plane
  function annulus(g, c, u, v, r0, r1, col, alpha = 1, emis = 0, seg = 28) {
    for (let i = 0; i < seg; i++) { const a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU;
      const P = (r, a) => add(c, add(scl(u, Math.cos(a) * r), scl(v, Math.sin(a) * r)));
      g.quad(P(r0, a0), P(r1, a0), P(r1, a1), P(r0, a1), col, alpha, emis); }
  }
  // wheel: tread + side discs + hub, axle along x
  function wheel(g, cx, cy, cz, r, wdt, hubCol) {
    const seg = 14;
    for (let i = 0; i < seg; i++) { const a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU;
      g.quad([cx - wdt/2, cy + Math.sin(a0) * r, cz + Math.cos(a0) * r],
             [cx + wdt/2, cy + Math.sin(a0) * r, cz + Math.cos(a0) * r],
             [cx + wdt/2, cy + Math.sin(a1) * r, cz + Math.cos(a1) * r],
             [cx - wdt/2, cy + Math.sin(a1) * r, cz + Math.cos(a1) * r], INK); }
    disc(g, [cx - wdt/2 - 0.05, cy, cz], [0, r, 0], [0, 0, r], DARK, 1, 0, seg);
    disc(g, [cx + wdt/2 + 0.05, cy, cz], [0, r, 0], [0, 0, r], DARK, 1, 0, seg);
    disc(g, [cx - wdt/2 - 0.18, cy, cz], [0, r * 0.42, 0], [0, 0, r * 0.42], hubCol, 1, 0, 10);
    disc(g, [cx + wdt/2 + 0.18, cy, cz], [0, r * 0.42, 0], [0, 0, r * 0.42], hubCol, 1, 0, 10);
  }
  // extruded side profile (fin / canopy): pts = [[z,y],...], thickness along x
  function profile(g, pts, halfW, col, alpha = 1, emis = 0) {
    const L = pts.map(p => [-halfW, p[1], p[0]]), R = pts.map(p => [halfW, p[1], p[0]]);
    for (let i = 1; i < pts.length - 1; i++) {
      g.tri(L[0], L[i], L[i+1], shade(col, 0.88), alpha, emis);
      g.tri(R[0], R[i+1], R[i], shade(col, 1.05), alpha, emis); }
    for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length;
      g.quad(L[i], R[i], R[j], L[j], shade(col, 0.96), alpha, emis); }
  }

  // ---------- the mail plane (local coords, nose +z) ----------
  function buildPlane(g, gt, o) {
    if (o.shape && o.shape !== "kestrel") return buildPlaneShape(g, gt, o, false);
    const main = o.main, acc = o.accent, thr = o.throttle || 0;
    // fuselage: tapered octagonal-ish tube, cream + accent cheatline
    tube(g, [
      { z: -23, rx: 0.9, ry: 1.5, cy: 2.1 }, { z: -19, rx: 2.5, ry: 3.1, cy: 1.5 },
      { z: -12, rx: 4.1, ry: 4.5, cy: 0.9 }, { z: -4, rx: 5.3, ry: 5.5, cy: 0.5 },
      { z: 6, rx: 5.6, ry: 5.8, cy: 0.5 }, { z: 14, rx: 5.0, ry: 5.2, cy: 0.3 },
      { z: 20, rx: 3.6, ry: 4.0, cy: 0.2 }, { z: 23, rx: 1.4, ry: 1.9, cy: 0.3 },
    ], main, 12, 1, 0, acc);
    // engine cowl overlay (accent) + intake + cowl seam ring
    tube(g, [
      { z: 13.6, rx: 5.15, ry: 5.35, cy: 0.3 }, { z: 18, rx: 4.35, ry: 4.7, cy: 0.25 },
      { z: 21.5, rx: 3.1, ry: 3.5, cy: 0.3 }, { z: 23.1, rx: 1.55, ry: 2.05, cy: 0.3 },
    ], acc, 12);
    cbox(g, 0, -3.1, 20.5, 4.6, 2.2, 3.4, INK);                       // intake mouth
    annulus(g, [0, 0.3, 13.55], [5.3, 0, 0], [0, 5.5, 0], 0.94, 1.0, INK, 1, 0, 24); // panel seam
    annulus(g, [0, 0.5, -4.05], [5.45, 0, 0], [0, 5.65, 0], 0.96, 1.0, shade(main, 0.72), 1, 0, 24);
    // exhaust stacks + soot streaks
    for (const s of [-1, 1]) {
      beam(g, [s * 3.9, -2.6, 17.5], [s * 4.7, -3.6, 13.5], 1.15, [74, 62, 54]);
      cbox(g, s * 5.05, -2.2, 9.5, 0.35, 1.7, 8.5, [88, 76, 66]);
    }
    // canopy: dark glasshouse with sloped windshield + cream frame posts
    profile(g, [[13.2, 3.6], [10.2, 7.9], [2.6, 8.3], [-0.6, 4.6], [-0.6, 3.4], [13.2, 3.0]], 3.35, GLASS);
    for (const s of [-1, 1]) {
      cbox(g, s * 3.42, 6.1, 6.4, 0.28, 3.1, 6.4, GLASS_L);          // side windows
      beam(g, [s * 3.4, 3.7, 13.0], [s * 3.4, 7.9, 10.3], 0.62, main); // windshield posts
      beam(g, [s * 3.4, 8.25, 2.7], [s * 3.4, 4.7, -0.5], 0.62, main); // rear posts
      cbox(g, s * 5.62, 0.4, 5.2, 0.3, 6.4, 0.5, shade(main, 0.66));   // door outline
      cbox(g, s * 5.62, 0.4, 10.6, 0.3, 6.4, 0.5, shade(main, 0.66));
      cbox(g, s * 5.62, 3.55, 7.9, 0.3, 0.5, 5.9, shade(main, 0.66));
      cbox(g, s * 5.75, 1.2, 6.0, 0.35, 0.55, 1.7, DARK);             // door handle
    }
    cbox(g, 0, 8.32, 6.4, 6.9, 0.5, 7.6, main);                       // cabin roof
    // high wing: centre section + dihedral outer panels, accent tips
    cbox(g, 0, 8.85, 5.6, 17, 1.15, 9.6, main);
    cbox(g, 0, 9.48, 5.6, 17.2, 0.28, 3.2, acc);                      // centre stripe
    for (const s of [-1, 1]) {
      const dih = 0.055, u = [s * Math.cos(dih), Math.sin(dih), 0], v = [-s * Math.sin(dih), Math.cos(dih), 0];
      const ctr = [s * 17.6, 9.35, 5.6];
      obox(g, ctr, u, v, Z, 9.4, 0.55, 4.55, main);                    // outer panel x 8.2..27
      obox(g, [s * 24.6, 9.74, 5.6], u, v, Z, 2.5, 0.62, 4.62, acc);   // red tip
      // rib lines + aileron hinge line on top
      for (let i = 0; i < 4; i++)
        obox(g, [s * (11 + i * 4.4), 9.28 + i * 0.24, 5.6], u, v, Z, 0.22, 0.6, 4.4, shade(main, 0.8));
      obox(g, [s * 19.5, 9.62, 2.6], u, v, Z, 7.4, 0.6, 0.35, shade(main, 0.62));
      // flap (inner trailing edge), deflects down when deployed
      const fd = o.flaps ? 0.52 : 0.04;
      const fu = [s, 0, 0], fv = [0, Math.cos(fd), -Math.sin(fd)], fw = [0, Math.sin(fd), Math.cos(fd)];
      obox(g, [s * 5.6, 8.7 - Math.sin(fd) * 1.7, 0.8 - Math.cos(fd) * 1.7], fu, fv, fw, 3.1, 0.42, 1.7, shade(main, 0.94));
      // V-struts fuselage -> wing underside
      beam(g, [s * 4.6, -2.4, 8.6], [s * 16.5, 8.55, 8.2], 0.85, shade(main, 0.9));
      beam(g, [s * 4.6, -2.4, 3.4], [s * 16.5, 8.55, 3.2], 0.85, shade(main, 0.9));
      beam(g, [s * 2.8, 6.4, 9.8], [s * 8.2, 8.6, 9.6], 0.6, shade(main, 0.9)); // cabane
      // nav light: port(-x) red, starboard(+x) green
      g.sphere(s * 27.1, 9.85, 5.6, 0.85, s < 0 ? [255, 60, 50] : [60, 255, 120], 7, 4, 0.9, 1, 1.15);
    }
    beam(g, [-13, 8.2, 1.4], [-13, 6.9, 1.4], 0.4, DARK);              // pitot
    // tail: tailplane + fin/rudder, accent with cream flash
    cbox(g, 0, 3.1, -20.2, 20, 0.9, 6.2, main);
    for (const s of [-1, 1]) {
      cbox(g, s * 8.6, 3.12, -20.2, 3.0, 0.98, 6.3, acc);
      cbox(g, s * 5.2, 3.62, -18.4, 9.6, 0.3, 0.4, shade(main, 0.62)); // elevator hinge
      beam(g, [s * 2.2, 0.6, -19.5], [s * 7.6, 2.8, -20.2], 0.55, shade(main, 0.88));
    }
    profile(g, [[-13.5, 3.2], [-17.6, 10.6], [-20.6, 11.4], [-23.2, 10.8], [-23.2, 3.0]], 0.55, acc);
    profile(g, [[-20.9, 10.9], [-23.2, 10.8], [-23.2, 3.2], [-21.4, 3.4]], 0.68, main); // rudder
    cbox(g, 0, 7.4, -21.15, 1.45, 7.4, 0.4, shade(acc, 0.66));         // rudder hinge line
    const beacon = 0.55 + 0.65 * Math.max(0, Math.sin(o.t * 4.2));
    g.sphere(0, 11.75, -20.4, 0.8, [255, 70, 55], 7, 4, 0.9, 1, beacon);
    g.sphere(0, 3.1, -23.5, 0.62, WHITE, 7, 4, 0.9, 1, 0.9);           // tail light
    beam(g, [0, 8.6, 3.4], [0, 10.6, 2.6], 0.34, DARK);                // antenna mast
    beam(g, [0, 10.55, 2.65], [0, 11.2, -19.8], 0.13, INK);            // aerial wire
    // tricycle gear: mains + nose wheel, bottoms at y=-8
    for (const s of [-1, 1]) {
      beam(g, [s * 3.9, -3.2, 5.2], [s * 7.4, -5.4, 5.0], 1.05, shade(main, 0.92));
      beam(g, [s * 3.9, -3.2, 2.6], [s * 7.4, -5.4, 5.0], 0.8, DARK);
      cbox(g, s * 6.1, -4.5, 5.05, 2.6, 2.5, 1.5, acc);                // leg fairing
      wheel(g, s * 7.6, -5.4, 5.0, 2.6, 1.7, acc);
    }
    beam(g, [0, -3.6, 16.2], [0, -6.1, 16.6], 0.95, DARK);
    beam(g, [-0.95, -5.2, 16.6], [-0.95, -6.5, 16.6], 0.5, DARK);
    beam(g, [0.95, -5.2, 16.6], [0.95, -6.5, 16.6], 0.5, DARK);
    wheel(g, 0, -6.2, 16.6, 1.8, 1.25, acc);
    cbox(g, 0, -5.3, 8.8, 3.4, 1.3, 5.5, shade(main, 0.86));           // belly cargo pod
    cbox(g, 0, -5.95, 8.8, 3.5, 0.35, 5.6, acc);
    // propeller: spinner + blades (opaque) and blur disc (translucent)
    tube(g, [{ z: 23.0, rx: 1.5, ry: 1.5, cy: 0.3 }, { z: 24.6, rx: 1.05, ry: 1.05, cy: 0.3 },
             { z: 25.7, rx: 0.18, ry: 0.18, cy: 0.3 }], acc, 10);
    const pa = o.propA || 0, bladeA = 1 - clamp(thr * 1.6, 0, 0.82);
    for (let i = 0; i < 2; i++) {
      const a = pa + i * Math.PI, dir = [Math.cos(a), Math.sin(a), 0], perp = [-Math.sin(a), Math.cos(a), 0];
      obox(g, [dir[0] * 5.9, 0.3 + dir[1] * 5.9, 24.15], dir, perp, Z, 4.6, 0.95, 0.3, INK, bladeA);
      obox(g, [dir[0] * 9.9, 0.3 + dir[1] * 9.9, 24.15], dir, perp, Z, 0.85, 0.98, 0.32, GOLD, bladeA);
    }
    const discA = 0.07 + 0.18 * clamp(thr, 0, 1);                      // ~0.25 at full power
    disc(gt, [0, 0.3, 24.05], [10.9, 0, 0], [0, 10.9, 0], [210, 200, 185], discA, 0.06, 26);
    annulus(gt, [0, 0.3, 24.05], [1, 0, 0], [0, 1, 0], 10.45, 10.95, [235, 225, 205], discA + 0.1, 0.08, 26);
  }

  // ---------- cockpit shell (camera-local: x right, y up, z forward) ----------
  function gauge(g, c, u, v, w, r, frac, face, needleCol, arcCol) {
    disc(g, add(c, scl(w, 0.02)), scl(u, r), scl(v, r), face, 1, 0.05, 22);
    annulus(g, c, u, v, r * 0.94, r * 1.12, [52, 50, 56], 1, 0.04, 22);
    const flat = (ctr, perp, dir, hw, hl, col, emis) => {              // tick/needle quad
      const P = (sp, sd) => add(add(ctr, scl(perp, sp * hw)), scl(dir, sd * hl));
      g.quad(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), col, 1, emis); };
    for (let i = 0; i <= 8; i++) {                                     // emissive ticks
      const a = lerp(-2.35, 2.35, i / 8), dir = add(scl(u, Math.sin(a)), scl(v, Math.cos(a)));
      const perp = add(scl(u, Math.cos(a)), scl(v, -Math.sin(a)));
      flat(add(add(c, scl(dir, r * 0.8)), scl(w, -0.07)), perp, dir,
           r * 0.045, r * (i % 4 === 0 ? 0.16 : 0.1), [255, 226, 170], 0.85);
    }
    if (arcCol) for (let i = 0; i < 5; i++) {                         // coloured arc
      const a = lerp(1.15, 2.3, i / 4), dir = add(scl(u, Math.sin(a)), scl(v, Math.cos(a)));
      const perp = add(scl(u, Math.cos(a)), scl(v, -Math.sin(a)));
      flat(add(add(c, scl(dir, r * 0.62)), scl(w, -0.06)), perp, dir,
           r * 0.09, r * 0.05, arcCol, 0.7);
    }
    const a = lerp(-2.35, 2.35, clamp(frac, 0, 1));
    const dir = add(scl(u, Math.sin(a)), scl(v, Math.cos(a)));
    const perp = add(scl(u, Math.cos(a)), scl(v, -Math.sin(a)));
    flat(add(add(c, scl(dir, r * 0.36)), scl(w, -0.14)), perp, dir,
         r * 0.05, r * 0.42, needleCol, 0.55);
    disc(g, add(c, scl(w, -0.16)), scl(u, r * 0.14), scl(v, r * 0.14), DARK, 1, 0.1, 10);
  }
  function buildCockpit(g, gt, S, t, propA) {
    const p = S.plane, thr = p.throttle || 0;
    const panel = [86, 72, 62], panelD = [54, 46, 42];
    // dashboard: tilted panel, face toward camera (-w side)
    // v19: lowered (dc y -7.6 -> -9.4) so only the glare shield peeks above
    // the solid 2D instrument plate; the HUD gauges are the dashboard now,
    // no duplicate dial row fighting them through a transparent backing.
    const u = X, v = [0, 0.94, 0.34], w = [0, -0.34, 0.94], dc = [0, -9.4, 17.5];
    obox(g, dc, u, v, w, 15, 4.6, 1.1, panel);
    // v37 (Akmal ref cockpit, adapted to Kestrel): curved glare shield —
    // segmented arc top edge bulging toward the pilot at centre, walnut
    // segments with a red livery pinstripe along the crest.
    for (let i = 0; i < 12; i++) {
      const fx = -15 + (i + 0.5) * 2.5, bulge = (1 - (fx / 15) * (fx / 15)) * 1.5;
      const c = add(add(add(dc, scl(u, fx)), scl(v, 4.75 + bulge * 0.35)), scl(w, -0.5 - bulge));
      obox(g, c, u, v, w, 1.32, 0.55, 2.1, panelD);
      obox(g, add(add(c, scl(v, 0.62)), scl(w, -1.2)), u, v, w, 1.32, 0.14, 0.5, RED, 1, 0.25);
    }
    obox(g, add(add(dc, scl(v, -4.9)), scl(w, 0.4)), u, v, w, 15, 0.7, 1.6, panelD);     // lower lip
    const onDash = (x, y, lift) => add(add(add(dc, scl(u, x)), scl(v, y)), scl(w, -1.18 - (lift || 0)));
    // one readable row: rpm / airspeed / attitude / altimeter / fuel
    gauge(g, onDash(-11.6, 1.6), u, v, w, 1.5, thr, [28, 24, 22], [255, 190, 90], [255, 90, 60]);
    gauge(g, onDash(-7.0, 1.75), u, v, w, 2.45, (p.speed || 0) / 150, [24, 26, 32], WHITE, [90, 220, 120]);
    { // attitude ball: sky/ground split, rolled + pitch-shifted, fixed symbol
      const c = onDash(0, 1.75), r = 2.45, roll = -(p.roll || 0), hor = clamp((p.pitch || 0) * 6.5, -1.6, 1.6);
      const seg = 24;
      for (let i = 0; i < seg; i++) {
        const a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU;
        const P = a => { const lx = Math.cos(a) * r, ly = Math.sin(a) * r;
          return add(add(c, scl(u, lx * Math.cos(roll) - ly * Math.sin(roll))),
                     add(scl(v, lx * Math.sin(roll) + ly * Math.cos(roll)), scl(w, 0.02))); };
        const midY = Math.sin((a0 + a1) / 2) * r;
        g.tri(add(c, scl(w, 0.02)), P(a0), P(a1), midY > hor ? [86, 150, 205] : [150, 104, 62], 1, 0.18);
      }
      annulus(g, c, u, v, r * 0.94, r * 1.12, [52, 50, 56], 1, 0.04, 22);
      const hc = add(add(c, scl(v, hor)), scl(w, -0.08));
      const hu = add(scl(u, Math.cos(roll)), scl(v, Math.sin(roll)));
      const hv = add(scl(u, -Math.sin(roll)), scl(v, Math.cos(roll)));
      obox(g, hc, hu, hv, w, r * 0.92, 0.09, 0.05, WHITE, 1, 0.7);     // horizon bar
      obox(g, add(c, scl(w, -0.16)), u, v, w, 1.55, 0.13, 0.06, GOLD, 1, 0.8); // fixed wings
      disc(g, add(c, scl(w, -0.17)), scl(u, 0.3), scl(v, 0.3), GOLD, 1, 0.8, 10);
    }
    gauge(g, onDash(7.0, 1.75), u, v, w, 2.45, clamp(p.y / 460, 0, 1), [24, 26, 32], WHITE, null);
    gauge(g, onDash(11.6, 1.6), u, v, w, 1.5,
          p.tank ? clamp(p.fuel / p.tank, 0, 1) : 0.5, [24, 28, 26], WHITE, [255, 90, 60]);
    // compass + vertical-speed mini dials flanking the lamp row
    gauge(g, onDash(-8.6, -1.5), u, v, w, 1.25,
          ((p.heading % TAU) + TAU) % TAU / TAU, [22, 26, 34], [140, 220, 255], null);
    gauge(g, onDash(8.6, -1.5), u, v, w, 1.25,
          0.5 + clamp((p.vy || 0) / 60, -0.5, 0.5), [24, 26, 32], WHITE, null);
    // warning lamps row + placard strip
    for (let i = 0; i < 5; i++) {
      const on = (i === 0 && thr > 0.85) || (i === 2 && p.flaps) || (i === 4 && (p.damage || 0) > 25);
      obox(g, onDash(-4.4 + i * 2.2, -1.35), u, v, w, 0.75, 0.32, 0.16,
           on ? [255, 176, 64] : [70, 62, 54], 1, on ? 1.1 : 0.08);
    }
    obox(g, onDash(0, -2.55), u, v, w, 4.5, 0.42, 0.16, GOLD, 1, 0.35);
    // v39: 3D yoke/quadrant removed — hud.js draws the foreground ram-horn
    // yoke + throttle quadrant in panel proportions (3D arch read as a
    // brown lump over the dash in the v38 crop Akmal flagged).
    // compass on glare shield (lowered with the dash)
    cbox(g, 0, -2.3, 15.9, 1.5, 1.35, 1.5, INK);
    g.sphere(0, -2.22, 15.2, 0.6, [140, 220, 255], 8, 5, 0.9, 1, 0.55);
    // v37 frame (Akmal ref: arched canopy bow, adapted to our high-wing
    // Kestrel): one big elliptical bow in dark walnut with brass rivets and
    // a red livery pinstripe inside it, a slimmer rear bow for depth, cream
    // wing roots + red tips in the top corners (high-wing identity), struts
    // landing on the bow sides. No centre post (runway centreline stays clear).
    const bow = (rx, ry, cy, z, thick, col, rivets) => {
      const seg = 26;
      for (let i = 0; i < seg; i++) {
        const a0 = i / seg * Math.PI, a1 = (i + 1) / seg * Math.PI;
        const P = a => [Math.cos(a) * rx, cy + Math.sin(a) * ry, z];
        beam(g, P(a0), P(a1), thick, col);
        if (rivets && i % 2 === 0) {
          const rp = P(a0);
          g.sphere(rp[0], rp[1], z - thick * 0.62, 0.3, GOLD, 7, 5, 0.8, 1, 0.45);
        }
      }
    };
    bow(18.7, 13.7, -4.6, 12.6, 0.34, shade(panelD, 0.82), false);      // rear bow
    bow(17.6, 12.8, -4.6, 17.2, 0.42, [150, 114, 78], true);                    // main bow + rivets
    bow(16.9, 12.15, -4.6, 16.8, 0.14, RED_B, false);                 // red pinstripe
    // small brass lantern medallion hanging just under the bow crown
    // (v57: it sat above the crown, half-clipped by the compass strip and
    // read as a stuck half-sun; now it hangs inside the arch on a link)
    beam(g, [0, 8.15, 16.9], [0, 6.85, 16.7], 0.14, GOLD);
    g.sphere(0, 6.35, 16.6, 0.45, GOLD, 9, 6, 1.1, 1, 0.8);
    annulus(g, [0, 6.35, 16.35], X, Y, 0.53, 0.68, RED_B, 1, 0.3, 16);
    for (const s of [-1, 1]) {
      beam(g, [s * 18.2, -5.8, 12.8], [s * 17.6, -4.6, 16.1], 1.05, panel); // bow foot to sill
      cbox(g, s * 18.6, -8.6, 13.2, 1.9, 4.4, 7.5, panel);             // door / side wall, lower+out
      cbox(g, s * 18.6, -6.15, 13.2, 2.0, 0.6, 7.6, RED);              // sill trim
      // high wing underside in the top corners: cream + red tip (Kestrel)
      cbox(g, s * 23, 8.9, 12.5, 19, 0.8, 9.5, CREAM);
      cbox(g, s * 30, 8.9, 12.5, 5, 0.88, 9.6, RED);
      cbox(g, s * 15.5, 8.75, 12.5, 4.5, 0.95, 9.6, CREAM_D);          // wing root fairing
      beam(g, [s * 16.9, -3.4, 15.6], [s * 22.5, 8.5, 14.8], 0.5, shade(CREAM, 0.9)); // strut to bow
    }
    cbox(g, 0, 9.6, 12.8, 24, 0.9, 4.2, CREAM);                        // roof brow, out of the sightline
    // nose cowl ahead: v21 narrower + lower again (rx 4.7 -> 3.6, cy -4.7
    // -> -5.3, red spine stripe 0.5 -> 0.32 wide) — the red wedge no longer
    // intrudes centre-bottom over the strip threshold in the cockpit frame.
    tube(g, [
      { z: 15, rx: 3.6, ry: 2.2, cy: -5.3 }, { z: 22, rx: 3.0, ry: 2.0, cy: -5.0 },
      { z: 30, rx: 2.3, ry: 1.8, cy: -5.1 }, { z: 35.5, rx: 1.2, ry: 1.5, cy: -5.2 },
    ], CREAM, 12, 1, 0, RED);
    obox(g, [0, -2.85, 25], X, [0, 0.998, 0.06], [0, -0.06, 0.998], 0.32, 0.16, 10.5, RED);
    for (const s of [-1, 1]) cbox(g, s * 2.5, -4.1, 21, 1.1, 0.9, 4.2, INK); // cowl vents
    // prop blur disc + spinner peeking over the nose
    disc(gt, [0, -5.2, 36.4], [8.6, 0, 0], [0, 8.6, 0], [215, 205, 190], 0.05 + 0.11 * thr, 0.05, 26);
    annulus(gt, [0, -5.2, 36.4], [1, 0, 0], [0, 1, 0], 8.1, 8.6, [240, 232, 212], 0.1 + 0.12 * thr, 0.06, 26);
    g.sphere(0, -5.2, 36.2, 1.0, RED_B, 9, 6, 0.9);
    // faint windshield sheen (last, very low alpha), widened to the new pillars
    g.quad([-13.4, -1.6, 16.15], [13.4, -1.6, 16.15], [13.4, 7.1, 16.25], [-13.4, 7.1, 16.25],
           [190, 220, 240], 0.035, 0.12);
  }

  // ---------- world-space dynamic dressing ----------
  // v47 (Akmal crop: garis vertikal di atas ring): the old pillar was two
  // crossed flat quads at constant alpha — hard vertical edges and a flat
  // top read as a glass slab standing on the ring. Now a soft shaft:
  // 9 stacked bands tapering to 35% width, alpha fading to zero at the
  // top, 4 planes at 45-degree steps at lower alpha each, so no single
  // edge or top cap survives — it reads as light, not geometry.
  function lightPillar(gt, x, y0, y1, z, halfW, col, alpha, emis) {
    const bands = 9;
    for (let b = 0; b < bands; b++) {
      const f0 = b / bands, f1 = (b + 1) / bands;
      const ya = y0 + (y1 - y0) * f0, yb = y0 + (y1 - y0) * f1;
      const wa = halfW * (1 - 0.65 * f0), wb = halfW * (1 - 0.65 * f1);
      const a = alpha * Math.pow(1 - (f0 + f1) / 2, 1.6) * 0.62;
      if (a < 0.004) continue;
      for (let k = 0; k < 4; k++) {
        const th = k * Math.PI / 4, ux = Math.cos(th), uz = Math.sin(th);
        gt.quad([x - ux * wa, ya, z - uz * wa], [x + ux * wa, ya, z + uz * wa],
                [x + ux * wb, yb, z + uz * wb], [x - ux * wb, yb, z - uz * wb],
                col, a, emis);
      }
    }
  }
  function buildGate(g, gt, gate, idx, S, t, cam, emisMul) {
    const dx = gate.x - cam[0], dy = gate.y - cam[1], dz = gate.z - cam[2];
    const dist = Math.hypot(dx, dy, dz);
    if (dist > 5400) return;
    const passed = S.gatesPassed && (S.gatesPassed.has ? S.gatesPassed.has(idx)
                                                        : S.gatesPassed.includes(idx));
    const isNext = idx === S.nextGate;
    const detail = dist < 2200;
    // v37 (Akmal: ring bentuk bagus kurang keliatan menarik): next ring
    // reads from far — thicker tube, brighter emissive, gold bead ring,
    // bigger hanging lanterns, stronger inner glow + beacon.
    const r = gate.r || 64, seg = detail ? 36 : 20, tubeR = isNext ? 6.6 : 4.8; // v43 ring thicker, reads solid
    const bamboo = passed ? BAMBOO_DIM : BAMBOO;
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.1);
    for (const zz of [gate.z - 7, gate.z + 7]) {                       // double bamboo ring
      for (let i = 0; i < seg; i++) {
        const a = (i + 0.5) / seg * TAU;
        const c = [gate.x + Math.cos(a) * r, gate.y + Math.sin(a) * r, zz];
        const tang = [-Math.sin(a), Math.cos(a), 0], rad = [Math.cos(a), Math.sin(a), 0];
        // v43 banded ring: cream / bamboo / vermilion wrap rhythm so the
        // tube itself is the ornament (no yellow glow lines around it)
        let col = (i % 6 === 5) ? RED_B : (i % 6 === 2) ? [240, 226, 196]
          : (i % 2 ? bamboo : shade(bamboo, 1.12));
        if (!isNext && i % 6 === 5) col = BAMBOO_D;
        if (passed && i % 4 === 3) col = [96, 128, 96];
        obox(g, c, tang, rad, Z, Math.PI * r / seg + 0.7, tubeR / 2, tubeR / 2, col,
             1, isNext ? 0.34 + 0.2 * pulse : 0.05);
      }
    }
    if (!detail) return;
    for (let i = 0; i < 8; i++) {                                      // ring connectors + spokes
      const a = i / 8 * TAU + 0.2, ca = Math.cos(a), sa = Math.sin(a);
      beam(g, [gate.x + ca * r, gate.y + sa * r, gate.z - 7],
              [gate.x + ca * r, gate.y + sa * r, gate.z + 7], 2.1, BAMBOO_D);
      beam(g, [gate.x + ca * (r - 1), gate.y + sa * (r - 1), gate.z],
              [gate.x + ca * (r - 10), gate.y + sa * (r - 10), gate.z], 1.7, bamboo);
    }
    // hanging lanterns, swaying
    const nL = isNext ? 12 : 10, emis = (isNext ? 1.45 : passed ? 0.38 : 1.0) * emisMul;
    for (let i = 0; i < nL; i++) {
      const a = i / nL * TAU + 0.31, ca = Math.cos(a), sa = Math.sin(a);
      const anchor = [gate.x + ca * (r - 4), gate.y + sa * (r - 4), gate.z];
      const sway = Math.sin(t * 1.35 + idx * 1.7 + i * 2.39) * 1.9;
      const swayZ = Math.cos(t * 1.12 + i * 1.83) * 1.3;
      const lp = [anchor[0] + sway, anchor[1] - 7.2, anchor[2] + swayZ];
      beam(g, anchor, [lp[0], lp[1] + 3.4, lp[2]], 0.42, INK);
      const col = passed ? [150, 190, 130] : (i % 3 === 1 ? LANTERN_R : LANTERN);
      const rr = (isNext ? 5.6 : 4.2) * (1 + (isNext ? 0.09 * pulse : 0));
      g.sphere(lp[0], lp[1], lp[2], rr, col, 7, 4, 1.12, 1, Math.min(1.45, emis));
      g.cyl(lp[0], lp[1] + rr * 1.12 - 0.4, lp[2], 1.5, 1.1, INK, 6);  // caps
      g.cyl(lp[0], lp[1] - rr * 1.12 - 0.7, lp[2], 1.3, 1.0, INK, 6);
      beam(g, [lp[0], lp[1] - rr * 1.12 - 0.7, lp[2]],
              [lp[0] + sway * 0.4, lp[1] - rr * 1.12 - 4.4, lp[2]], 0.5, RED_B, 1, 0.3); // tassel
    }
    if (isNext) {
      // v43 gold annulus/bead removed; v47 (Akmal crop: garis vertikal di
      // atas ring, ilangin): beacon pillar REMOVED entirely — no vertical
      // line above the ring. Next ring reads by its thicker banded tube,
      // brighter lanterns, warm centre haze, reticle + directive pill.
      disc(gt, [gate.x, gate.y, gate.z], [r - 8, 0, 0], [0, r - 8, 0],
           [255, 214, 130], 0.04, 0.65, 24);
    }
  }
  // v64 (Akmal: bentuk api diperbagus, diperbanyak, biar real): one
  // flame tongue = bent teardrop of stacked rings, radius bulging low
  // then tapering to a point, centre drifting with wind + flicker sway,
  // vertex-colour gradient bright at the base to deep red at the tip.
  // Replaces v63's five flat solid cones per house (party-hat triangles).
  const hsh = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s); };
  function flameTongue(g, cx, baseY, cz, radius, height, leanX, leanZ,
                       phase, t, cols, alpha, emis) {
    const SEG = 7;
    const FR = [0, 0.16, 0.36, 0.56, 0.76, 0.9, 1];
    const RP = [0.62, 1, 0.94, 0.7, 0.44, 0.2, 0.03];
    const ringPts = [], ringCol = [];
    for (let k = 0; k < FR.length; k++) {
      const fr = FR[k];
      const sway = Math.sin(t * 7.3 + phase + fr * 4.2) * 1.9 * fr
                 + Math.sin(t * 13.7 + phase * 2.1 + fr * 6) * 0.8 * fr;
      const ccx = cx + leanX * fr * fr + sway;
      const ccz = cz + leanZ * fr * fr + Math.cos(t * 5.9 + phase + fr * 3.4) * 1.2 * fr;
      const rr = radius * RP[k] * (1 + 0.1 * Math.sin(t * 11 + phase + fr * 5));
      const pts = [];
      for (let i = 0; i < SEG; i++) {
        const a = i / SEG * TAU + phase;
        pts.push([ccx + Math.cos(a) * rr, baseY + height * fr,
                  ccz + Math.sin(a) * rr * 0.82]);
      }
      ringPts.push(pts);
      const c0 = cols[0], c1 = cols[1], c2 = cols[2];
      const mix = (u, v, f) => [u[0] + (v[0] - u[0]) * f,
                                u[1] + (v[1] - u[1]) * f,
                                u[2] + (v[2] - u[2]) * f];
      ringCol.push(fr < 0.5 ? mix(c0, c1, fr * 2) : mix(c1, c2, (fr - 0.5) * 2));
    }
    for (let k = 0; k < FR.length - 1; k++)
      for (let i = 0; i < SEG; i++) {
        const j = (i + 1) % SEG;
        g.quadC(ringPts[k][i], ringPts[k][j], ringPts[k + 1][j], ringPts[k + 1][i],
                ringCol[k], ringCol[k], ringCol[k + 1], ringCol[k + 1], alpha, emis);
      }
  }
  function buildMailTarget(g, gt, m, t, cam, emisMul) {
    if (Math.hypot(m.x - cam[0], m.z - cam[2]) > 4600) return;
    const r = m.r || 78, seg = 36, pulse = 0.5 + 0.5 * Math.sin(t * 2.6);
    const isFire = m.kind === "village fire";
    const col = m.done ? [110, 205, 130] : m.attempted ? [150, 120, 105]
      : isFire ? [80, 175, 235] : GOLD; // water-blue ring on fire sorties
    const emis = (m.done ? 0.4 : m.attempted ? 0.12 : 0.75) * emisMul;
    for (let i = 0; i < seg; i++) {                                    // gold ring hugging terrain
      const a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU;
      const P = (rr, a) => { const x = m.x + Math.cos(a) * rr, z = m.z + Math.sin(a) * rr;
        return [x, groundH(x, z) + 1.7, z]; };
      g.quad(P(r - 4.5, a0), P(r + 4.5, a0), P(r + 4.5, a1), P(r - 4.5, a1), col, 1, emis);
      if (i % 3 === 0) g.quad(P(r * 0.45, a0), P(r * 0.45 + 3, a0), P(r * 0.45 + 3, a1), P(r * 0.45, a1),
                              col, 1, emis * 0.8);                     // inner dashed ring
    }
    const cy = groundH(m.x, m.z);
    disc(gt, [m.x, cy + 1.5, m.z], [r - 5, 0, 0], [0, 0, r - 5], col,
         m.done || m.attempted ? 0.05 : 0.1 + 0.04 * pulse, 0.5, 26);
    if (!m.done && !m.attempted)
      lightPillar(gt, m.x, cy + 2, cy + 250, m.z, 11, isFire ? [120, 190, 240] : GOLD, 0.07 + 0.04 * pulse, 0.85);
    // v63 fire placement (bank village, never the river) + v64 flame
    // rebuild (Akmal: bentuk api diperbagus dan diperbanyak biar real):
    // each charred house now burns with ~20 bent gradient tongues spread
    // across its whole roof — tall orange outer tongues, shorter bright
    // yellow-white cores, glowing coals along the ridge, small tongues
    // licking the eaves — plus denser embers and a thick dark smoke
    // column. v63 was 5 flat cones per house.
    if (isFire && !m.done) {
      // [ox, oz, houseH, houseW, houseD] — same spots world.js builds
      const spots = [[-34, -40, 34, 24, 30], [32, -16, 38, 27, 34],
                     [-14, 30, 32, 22, 28], [40, 44, 30, 20, 26]];
      disc(gt, [m.x, cy + 2.2, m.z], [62, 0, 0], [0, 0, 62], [255, 120, 40],
           0.15 + 0.05 * pulse, 0.7, 26); // fire glow pool
      const OUTER = [[252, 146, 42], [242, 92, 28], [198, 46, 20]];
      const INNER = [[255, 242, 196], [255, 202, 92], [250, 140, 40]];
      spots.forEach(([ox, oz, hh, hw, hd], f) => {
        const fx = m.x + ox, fz = m.z + oz, gy = groundH(fx, fz);
        const roofY = gy + hh - 6; // bases buried in the charred roof
        // glowing coals along the ridge line
        for (let e = 0; e < 6; e++) {
          const cz2 = fz + (e / 5 - 0.5) * hd * 0.8;
          const glow = 0.75 + 0.45 * Math.sin(t * 6 + e * 1.9 + f * 3);
          g.sphere(fx + (hsh(f, e) - 0.5) * 5, roofY + 3.5, cz2,
                   3.6 + hsh(e, f) * 2.2, [255, 110 + glow * 60, 34],
                   7, 4, 0.55, 1, 1.25);
        }
        // outer tongues across the whole roof footprint
        for (let i = 0; i < 13; i++) {
          const px = fx + (hsh(f * 31 + i, 7) - 0.5) * hw * 0.92;
          const pz = fz + (hsh(i, f * 17 + 3) - 0.5) * hd * 0.92;
          const centre = 1 - Math.min(1, Math.hypot(px - fx, pz - fz) / (hw * 0.75));
          const fh = (24 + hsh(i * 3, f) * 20) * (0.72 + centre * 0.55)
                   * (1 + 0.13 * Math.sin(t * 9 + i * 2.3 + f * 4));
          flameTongue(g, px, roofY, pz, 4.6 + hsh(f, i * 5) * 3.4, fh,
                      -6 - hsh(i, f + 9) * 5, (hsh(f + 4, i) - 0.5) * 6,
                      i * 1.71 + f * 2.39, t, OUTER, 0.96, 1.12);
        }
        // bright inner cores, shorter, clustered near the ridge
        for (let i = 0; i < 7; i++) {
          const px = fx + (hsh(i * 7 + 2, f) - 0.5) * hw * 0.55;
          const pz = fz + (hsh(f, i * 11 + 1) - 0.5) * hd * 0.8;
          const fh = (15 + hsh(i, f * 3) * 13)
                   * (1 + 0.16 * Math.sin(t * 12 + i * 3.1 + f));
          flameTongue(g, px, roofY + 1, pz, 2.6 + hsh(i + 8, f) * 1.8, fh,
                      -3.5, (hsh(i, f + 6) - 0.5) * 4,
                      i * 2.63 + f * 1.37, t, INNER, 0.98, 1.32);
        }
        // small tongues licking up the eaves / walls
        for (let i = 0; i < 4; i++) {
          const side = i % 2 ? 1 : -1;
          flameTongue(g, fx + side * hw * 0.52, gy + hh * 0.42,
                      fz + (hsh(i * 13, f) - 0.5) * hd * 0.7,
                      2.8, 13 + hsh(f, i * 7) * 8, side * 2.5, 0,
                      i * 3.7 + f, t, OUTER, 0.95, 1.1);
        }
        // embers: denser, rising and drifting west with the dawn air
        for (let e = 0; e < 10; e++) {
          const ph = (t * (0.4 + hsh(e, f) * 0.35) + e * 0.173 + f * 0.19) % 1;
          gt.sphere(fx + (hsh(e * 3, f) - 0.5) * hw - ph * 34
                      + Math.sin(t * 3 + e * 2) * 3.5,
                    gy + hh + 6 + ph * 78,
                    fz + (hsh(f, e * 5) - 0.5) * hd + Math.cos(t * 2.2 + e) * 4,
                    1.9 - ph * 1.1, [255, 176, 72], 6, 4, 1, 0.95 - ph * 0.6, 1.35);
        }
        // thick dark smoke column above each roof
        for (let e = 0; e < 6; e++) {
          const ph = (t * 0.16 + e * 0.167 + f * 0.13) % 1;
          gt.sphere(fx - 6 - ph * 58 + Math.sin(t * 1.4 + e * 2.2) * 4,
                    gy + hh + 30 + ph * 92, fz + (hsh(e, f + 2) - 0.5) * 14,
                    10 + ph * 19, [58, 56, 64], 8, 5, 0.82, 0.52 - ph * 0.3, 0);
        }
      });
    }
    for (let i = 0; i < 6; i++) {                                      // lantern posts round the ring
      const a = i / 6 * TAU + 0.5, x = m.x + Math.cos(a) * (r + 9), z = m.z + Math.sin(a) * (r + 9);
      const gy = groundH(x, z);
      beam(g, [x, gy, z], [x, gy + 13, z], 1.15, BAMBOO_D);
      g.sphere(x, gy + 15.2, z, 2.7, m.done ? [150, 220, 160] : LANTERN, 7, 4, 1.1, 1,
               Math.min(1.45, (m.done ? 0.5 : 1.15) * emisMul));
      g.cone(x, gy + 17.6, z, 3.4, 2.6, RED, 6);
    }
  }
  function buildPouch(g, gt, pouch, t) {
    const spin = t * 2.2 + pouch.x * 0.05;
    const gy = groundH(pouch.x, pouch.z);
    disc(gt, [pouch.x, gy + 1.3, pouch.z], [4.6, 0, 0], [0, 0, 4.6], [18, 20, 26], 0.3, 0, 14);
    g.sphere(pouch.x, pouch.y, pouch.z, 2.9, SACK, 8, 5, 1.08);
    g.sphere(pouch.x, pouch.y + 0.4, pouch.z, 2.95, shade(SACK, 0.92), 8, 3, 0.45); // belly band mass
    const u = [Math.cos(spin), 0, Math.sin(spin)], w = [-Math.sin(spin), 0, Math.cos(spin)];
    obox(g, [pouch.x, pouch.y - 0.2, pouch.z], u, Y, w, 3.0, 0.75, 3.0, RED_B);     // mail stripe
    g.cone(pouch.x, pouch.y + 2.7, pouch.z, 1.55, 2.3, shade(SACK, 0.82), 8);       // tied neck
    beam(g, [pouch.x, pouch.y + 4.6, pouch.z],
            [pouch.x + Math.sin(spin) * 2.4, pouch.y + 6.6, pouch.z + Math.cos(spin) * 2.4],
         0.42, RED_B, 1, 0.35);                                                     // ribbon tag
    disc(g, [pouch.x + u[0] * 2.92, pouch.y + 0.9, pouch.z + u[2] * 2.92],
         scl(w, 1.25), [0, 1.25, 0], WHITE, 1, 0.25, 10);                           // address label
  }
  // soft ground shadow: nested ellipses, offset away from the sun
  function buildShadow(gt, x, y, z, heading, pal, scale = 1, alphaMul = 1) {
    const gy = groundH(x, z), alt = Math.max(0, y - gy);
    const sd = pal.sunDir || [0.5, 0.8, 0.2];
    let ox = -sd[0] / Math.max(0.22, sd[1]) * alt * 0.5;
    let oz = -sd[2] / Math.max(0.22, sd[1]) * alt * 0.5;
    const ol = Math.hypot(ox, oz); if (ol > 110) { ox *= 110 / ol; oz *= 110 / ol; }
    const grow = (1 + clamp(alt / 380, 0, 0.85)) * scale;
    const a = 0.35 * clamp(1 - alt / 520, 0.3, 1) * alphaMul;
    const u = [Math.cos(heading) * 27 * grow, 0, -Math.sin(heading) * 27 * grow];
    const v = [Math.sin(heading) * 15.5 * grow, 0, Math.cos(heading) * 15.5 * grow];
    disc(gt, [x + ox, gy + 1.2, z + oz], u, v, [16, 18, 26], a, 0, 24);
    disc(gt, [x + ox, gy + 1.35, z + oz], scl(u, 0.62), scl(v, 0.62), [12, 14, 22], a * 0.55, 0, 20);
  }
  // wind ribbons streaming past + wingtip vortices in a bank
  function buildRibbons(gt, p, basis, t, phase) {
    const speed = p.speed || 0;
    if (speed < 26) return;
    const aBase = clamp((speed - 26) / 90, 0, 1) * 0.17;
    const { R, U, F } = basis, origin = [p.x, p.y, p.z];
    for (let i = 0; i < 26; i++) {
      const seed = i * 0.61803 % 1, seed2 = (i * 0.38197 + 0.17) % 1;
      const along = ((seed * 300 + phase * (0.85 + seed2 * 0.4)) % 300) - 165;
      const ang = seed2 * TAU + Math.sin(t * 0.7 + i) * 0.12;
      const rad = 36 + seed * 58;
      const off = add(add(scl(R, Math.cos(ang) * rad), scl(U, Math.sin(ang) * rad * 0.72)),
                      scl(F, along));
      const c = add(origin, off);
      const len = 15 + speed * 0.16, wid = 0.85 + seed2 * 0.8;
      const side = norm(cross(F, add(scl(R, Math.cos(ang)), scl(U, Math.sin(ang)))));
      const fade = Math.sin(clamp((along + 165) / 300, 0, 1) * Math.PI);
      gt.quad(add(add(c, scl(F, -len / 2)), scl(side, -wid)),
              add(add(c, scl(F, -len / 2)), scl(side, wid)),
              add(add(c, scl(F, len / 2)), scl(side, wid)),
              add(add(c, scl(F, len / 2)), scl(side, -wid)),
              [225, 242, 248], aBase * fade, 0.3);
    }
    const vortex = clamp((Math.abs(p.roll || 0) - 0.24) * 0.55, 0, 0.3);
    if (vortex > 0.02) for (const s of [-1, 1]) {
      const tip = add(add(origin, scl(R, s * 26.5)), scl(U, 9.6));
      for (let k = 0; k < 5; k++) {
        const c0 = add(add(tip, scl(F, -k * 17)), scl(U, -k * k * 0.55));
        const c1 = add(add(tip, scl(F, -(k + 1) * 17)), scl(U, -(k + 1) * (k + 1) * 0.55));
        const wdt = 1.1 + k * 0.85;
        gt.quad(add(c0, scl(U, -wdt)), add(c0, scl(U, wdt)),
                add(c1, scl(U, wdt * 1.3)), add(c1, scl(U, -wdt * 1.3)),
                [240, 246, 248], vortex * (1 - k / 5.5), 0.25);
      }
    }
  }
  // plane basis, identical maths to glcore basis()
  function planeBasis(yaw, pitch, roll) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch),
          cr = Math.cos(roll), sr = Math.sin(roll);
    const F = [sy * cp, sp, cy * cp];
    const R0 = [cy, 0, -sy], U0 = [-sy * sp, cp, -cy * sp];
    return { F,
      R: [R0[0] * cr + U0[0] * sr, R0[1] * cr + U0[1] * sr, R0[2] * cr + U0[2] * sr],
      U: [U0[0] * cr - R0[0] * sr, U0[1] * cr - R0[1] * sr, U0[2] * cr - R0[2] * sr] };
  }

  // ---- v30 DISTINCT AIRFRAMES (Akmal: 4 pesawat sama cuma beda warna).
  // Heron / Swift / Freighter get their own geometry in showcase AND
  // flight (Kestrel keeps the v27 hero / v12 flight mesh untouched, so
  // the exact-4 default frames cannot regress):
  //   heron     twin-float parasol-wing river plane, boat hull, no wheels
  //   swift     slim low-wing clipped courier, bubble canopy, V-tail,
  //             taildragger spats
  //   freighter boxy cargo hull, shoulder wing, TWIN nacelle engines,
  //             twin fins, rear ramp, bogie gear
  // Local coords as buildPlane: nose +z, bottom of gear/floats y=-8.
  function profileX(g, pts, cx, halfW, col, alpha = 1, emis = 0) {
    const L = pts.map(p => [cx - halfW, p[1], p[0]]), R = pts.map(p => [cx + halfW, p[1], p[0]]);
    for (let i = 1; i < pts.length - 1; i++) {
      g.tri(L[0], L[i], L[i + 1], shade(col, 0.88), alpha, emis);
      g.tri(R[0], R[i + 1], R[i], shade(col, 1.05), alpha, emis);
    }
    for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length;
      g.quad(L[i], R[i], R[j], L[j], shade(col, 0.96), alpha, emis); }
  }
  function buildPlaneShape(g, gt, o, hero) {
    const main = o.main, acc = o.accent, shape = o.shape, thr = o.throttle || 0;
    const WALNUT = [66, 44, 28], BRASS_H = [216, 172, 84];
    const emis = hero ? 0.06 : 0;
    // tapered wing half: root->tip prisms, accent tip segment
    const wing = (rootX, tipX, yR, yT, rLE, rTE, tLE, tTE, th, tipFrom) => {
      for (const s of [-1, 1]) {
        const P = (x, y, z) => [s * x, y, z];
        const at = x => { const f = (x - rootX) / (tipX - rootX);
          return { y: yR + (yT - yR) * f, le: rLE + (tLE - rLE) * f, te: rTE + (tTE - rTE) * f }; };
        const seg = (x0, x1, col) => { const a = at(x0), b = at(x1);
          prism(g, [P(x0, a.y + th / 2, a.le), P(x0, a.y + th / 2, a.te),
                    P(x1, b.y + th / 2, b.te), P(x1, b.y + th / 2, b.le),
                    P(x0, a.y - th / 2, a.le), P(x0, a.y - th / 2, a.te),
                    P(x1, b.y - th / 2, b.te), P(x1, b.y - th / 2, b.le)], col); };
        seg(rootX, tipFrom, main); seg(tipFrom, tipX, acc);
        const tip = at(tipX);
        g.sphere(s * (tipX + 0.2), tip.y, (tip.le + tip.te) / 2, 0.55,
                 s < 0 ? [255, 60, 50] : [60, 255, 120], 8, 5, 0.9, 1, 1.15);
        if (o.flaps) { // inner trailing flap, deflected when deployed
          const fd = 0.5, a = at(rootX + 3);
          obox(g, [s * (rootX + 3.4), a.y - Math.sin(fd) * 1.5, a.te - Math.cos(fd) * 1.5],
               [s, 0, 0], [0, Math.cos(fd), -Math.sin(fd)], [0, Math.sin(fd), Math.cos(fd)],
               3.2, 0.4, 1.6, shade(main, 0.94));
        }
      }
    };
    const canopy = (pts, halfW) => {
      profile(g, pts, halfW, GLASS);
      for (const s of [-1, 1]) {
        cbox(g, s * (halfW + 0.06), 6.1, (pts[1][0] + pts[2][0]) / 2, 0.26, 3.0,
             Math.abs(pts[1][0] - pts[2][0]) + 1.5, GLASS_L);
        if (hero) cbox(g, s * (halfW + 0.1), 7.3, (pts[1][0] + pts[2][0]) / 2, 0.18, 0.65,
                       Math.abs(pts[1][0] - pts[2][0]) + 1.2, [205, 232, 244]);
      }
    };
    const propAt = (cx, cy, cz, r, blades) => {
      // spinner + hub
      g.sphere(cx, cy, cz + 0.7, r * 0.16, acc, 12, 7, 1.5, 1, emis);
      disc(g, [cx, cy, cz - 0.25], [r * 0.23, 0, 0], [0, r * 0.23, 0], INK, 1, 0.05, 18);
      if (hero) annulus(g, [cx, cy, cz - 0.18], [1, 0, 0], [0, 1, 0],
                        r * 0.2, r * 0.23, BRASS_H, 1, 0.3, 18);
      const pa = hero ? 0.5 + Math.sin(o.t * 0.5) * 0.03 : (o.propA || 0);
      const bladeA = hero ? 1 : 1 - clamp(thr * 1.6, 0, 0.82);
      for (let i = 0; i < blades; i++) {
        const a = pa + i * TAU / blades, dir = [Math.cos(a), Math.sin(a), 0],
              perp = [-Math.sin(a), Math.cos(a), 0];
        const B = (rr, w, z) => [cx + dir[0] * rr + perp[0] * w,
                                 cy + dir[1] * rr + perp[1] * w, cz + z];
        const bw = r * 0.115;
        prism(g, [B(r * 0.1, bw, 0.35), B(r * 0.1, -bw, 0.35), B(r, -bw * 0.58, 0.35), B(r, bw * 0.58, 0.35),
                  B(r * 0.1, bw, -0.35), B(r * 0.1, -bw, -0.35), B(r, -bw * 0.58, -0.35), B(r, bw * 0.58, -0.35)],
              hero ? WALNUT : INK);
        prism(g, [B(r * 0.82, bw * 0.66, 0.42), B(r * 0.82, -bw * 0.66, 0.42), B(r, -bw * 0.58, 0.42), B(r, bw * 0.58, 0.42),
                  B(r * 0.82, bw * 0.66, -0.42), B(r * 0.82, -bw * 0.66, -0.42), B(r, -bw * 0.58, -0.42), B(r, bw * 0.58, -0.42)],
              GOLD);
        if (!hero && bladeA < 1) { /* alpha baked via disc below */ }
      }
      if (!hero) {
        const discA = 0.07 + 0.18 * clamp(thr, 0, 1);
        disc(gt, [cx, cy, cz - 0.35], [r, 0, 0], [0, r, 0], [210, 200, 185], discA, 0.06, 26);
        annulus(gt, [cx, cy, cz - 0.35], [1, 0, 0], [0, 1, 0], r * 0.96, r, [235, 225, 205], discA + 0.1, 0.08, 26);
      }
    };
    const roundel = (x, y, z, r) => { if (!hero) return;
      const s = Math.sign(x) || 1;
      disc(g, [x, y, z], [0, r, 0], [0, 0, r], acc, 1, 0.05, 18);
      disc(g, [x + s * 0.1, y, z], [0, r * 0.67, 0], [0, 0, r * 0.67], WHITE, 1, 0.05, 16);
      disc(g, [x + s * 0.2, y, z], [0, r * 0.34, 0], [0, 0, r * 0.34], acc, 1, 0.05, 12);
    };
    const beacon = 0.55 + 0.65 * Math.max(0, Math.sin(o.t * 4.2));

    // v31: rounded tube offset from centreline (nacelles) — v30 boxy
    // nacelle/float blocks read as slabs; tapered round bodies read as
    // real airframe parts from the showcase front-quarter.
    const tubeAt = (cx, st, col, seg = 16) => {
      const ring = s => { const pts = [];
        for (let i = 0; i < seg; i++) { const a = i / seg * TAU;
          pts.push([cx + Math.cos(a) * s.rx, s.cy + Math.sin(a) * s.ry, s.z]); } return pts; };
      const rings = st.map(ring);
      for (let k = 0; k < st.length - 1; k++)
        for (let i = 0; i < seg; i++) { const j = (i + 1) % seg, am = (i + 0.5) / seg * TAU;
          let c = col;
          if (Math.sin(am) < -0.55) c = shade(col, 0.8);
          else if (Math.sin(am) > 0.72) c = shade(col, 1.07);
          g.quad(rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i], c, 1, emis); }
      const cap = (s, pts, flip) => { const c = [cx, s.cy, s.z];
        for (let i = 0; i < seg; i++) { const j = (i + 1) % seg;
          if (flip) g.tri(c, pts[j], pts[i], shade(col, 0.9), 1, emis);
          else g.tri(c, pts[i], pts[j], shade(col, 0.9), 1, emis); } };
      cap(st[0], rings[0], true); cap(st[st.length - 1], rings[rings.length - 1], false);
    };
    if (shape === "heron") {
      // v31: longer slimmer hull (v30 stubby rx5.2/z-25 read toy-chunky),
      // sleek low canopy, thinner parasol wing with real dihedral,
      // profile-shaped floats with upswept bow, smaller rounded fin.
      tube(g, [
        { z: -28, rx: 0.7, ry: 1.2, cy: 3.2 }, { z: -23, rx: 2.2, ry: 3.0, cy: 2.4 },
        { z: -16, rx: 3.6, ry: 4.3, cy: 1.4 }, { z: -8, rx: 4.3, ry: 5.0, cy: 0.8 },
        { z: 2, rx: 4.5, ry: 5.2, cy: 0.7 }, { z: 11, rx: 4.3, ry: 5.0, cy: 0.7 },
        { z: 18, rx: 3.6, ry: 4.3, cy: 0.8 }, { z: 23, rx: 2.3, ry: 3.0, cy: 1.0 },
        { z: 25.5, rx: 0.9, ry: 1.4, cy: 1.1 },
      ], main, 20, 1, emis, acc);
      cbox(g, 0, -4.55, 3, 2.6, 1.1, 17, acc);                   // hull keel / step
      tube(g, [{ z: 17, rx: 3.7, ry: 4.4, cy: 0.8 }, { z: 22, rx: 2.7, ry: 3.4, cy: 0.95 },
               { z: 25.6, rx: 1.0, ry: 1.5, cy: 1.1 }], acc, 20);
      cbox(g, 0, -2.2, 21.5, 3.2, 1.5, 2.6, INK);
      for (const s of [-1, 1]) {
        beam(g, [s * 3.1, -2.0, 18.5], [s * 3.9, -3.0, 14.5], 0.85, [84, 70, 58]);
        roundel(s * 3.85, 1.5, -15, 1.7);
      }
      canopy([[16.5, 3.0], [13.5, 7.4], [6.0, 7.8], [2.0, 4.8], [2.0, 3.0], [16.5, 2.7]], 2.85);
      cbox(g, 0, 7.95, 9.4, 4.0, 0.36, 5.0, main, 1, 0.15);
      // PARASOL wing: span +-32, chord 8.0 -> 5.2, thin, dihedral
      wing(0, 32, 10.0, 12.1, 7.4, -0.6, 5.9, 0.7, 0.62, 26);
      cbox(g, 0, 10.35, 3.4, 11, 0.2, 2.0, acc);
      for (const s of [-1, 1]) {
        beam(g, [s * 2.3, 4.8, 7.0], [s * 6.0, 9.8, 6.2], 0.55, shade(main, 0.9));
        beam(g, [s * 2.3, 4.8, 1.2], [s * 6.0, 9.8, 1.8], 0.55, shade(main, 0.9));
        beam(g, [s * 3.9, -1.2, 5.6], [s * 18.5, 10.9, 4.8], 0.6, [74, 60, 44]);
        beam(g, [s * 3.9, -1.2, 1.4], [s * 18.5, 10.9, 2.0], 0.6, [74, 60, 44]);
      }
      // tail: smaller tailplane + rounded fin (not the v30 block)
      wing(0, 11, 4.9, 5.3, -22.2, -27.4, -23.0, -27.2, 0.55, 8.4);
      profile(g, [[-17.5, 4.2], [-20.5, 9.5], [-22.8, 11.8], [-25.4, 12.4],
                  [-27.6, 11.2], [-27.6, 4.0]], 0.46, acc);
      profile(g, [[-24.8, 12.2], [-27.6, 11.2], [-27.6, 4.2], [-25.6, 4.4]], 0.6, main);
      g.sphere(0, 12.9, -24.6, 0.7, [255, 70, 55], 8, 5, 0.9, 1, beacon);
      // TWIN FLOATS: side-profile pontoons, upswept bow, step, rudders
      for (const s of [-1, 1]) {
        const cx = s * 9.6;
        profileX(g, [[19.5, -4.7], [18.2, -6.0], [13.5, -7.85], [-7.5, -8.0],
                     [-12.5, -7.4], [-15.0, -5.6], [-11.0, -4.75], [14.0, -4.75]], cx, 1.5, main);
        cbox(g, cx, -4.62, 0.5, 3.15, 0.34, 27, acc);            // deck stripe
        cbox(g, cx, -6.9, -2.0, 3.05, 0.45, 1.1, INK);           // step notch
        profileX(g, [[-13.0, -5.8], [-16.2, -7.7], [-13.4, -8.0]], cx, 0.28, acc);
        beam(g, [s * 3.2, -3.0, 11.5], [cx, -4.8, 13.0], 0.7, shade(main, 0.92));
        beam(g, [s * 3.2, -3.0, 2.0], [cx, -4.8, 2.5], 0.7, DARK);
        beam(g, [s * 2.8, -2.0, -7.0], [cx, -4.8, -8.5], 0.62, shade(main, 0.9));
        beam(g, [s * 4.6, 8.4, 3.6], [cx, -4.8, 6.5], 0.45, [74, 60, 44]);
      }
      beam(g, [-9.6, -5.3, 13.0], [9.6, -5.3, 13.0], 0.6, DARK);
      beam(g, [-9.6, -5.3, -8.5], [9.6, -5.3, -8.5], 0.6, DARK);
      propAt(0, 1.0, 26.6, 11.5, 3);
    } else if (shape === "swift") {
      // v31: real racer proportions (v30 giant cone nose + buried wing):
      // short cowl, big bubble canopy, visible low-mid swept wing with
      // dihedral, elegant small V-tail, teardrop spats.
      tube(g, [
        { z: -28, rx: 0.55, ry: 0.95, cy: 2.9 }, { z: -23, rx: 1.5, ry: 2.0, cy: 2.1 },
        { z: -16, rx: 2.6, ry: 3.4, cy: 1.3 }, { z: -8, rx: 3.5, ry: 4.3, cy: 0.7 },
        { z: 1, rx: 3.9, ry: 4.7, cy: 0.6 }, { z: 9, rx: 3.9, ry: 4.7, cy: 0.6 },
        { z: 16, rx: 3.5, ry: 4.2, cy: 0.6 }, { z: 21, rx: 2.8, ry: 3.4, cy: 0.6 },
        { z: 24.5, rx: 1.5, ry: 2.0, cy: 0.6 },
      ], main, 20, 1, emis, acc);
      tube(g, [{ z: 18.5, rx: 3.25, ry: 3.9, cy: 0.6 }, { z: 22.5, rx: 2.4, ry: 3.0, cy: 0.6 },
               { z: 24.6, rx: 1.55, ry: 2.05, cy: 0.6 }], acc, 20);
      cbox(g, 0, -2.7, 20.5, 2.9, 1.4, 2.6, INK);
      for (const s of [-1, 1]) {
        beam(g, [s * 2.9, -2.2, 17.5], [s * 3.7, -3.1, 13.5], 0.8, [84, 70, 58]);
        roundel(s * 2.95, 1.3, -15, 1.5);
      }
      canopy([[15.5, 3.2], [12.5, 8.8], [4.0, 9.4], [-0.5, 5.2], [-0.5, 3.2], [15.5, 2.8]], 2.9);
      beam(g, [0, 5.2, -14], [0, 7.6, -0.5], 0.7, acc);          // dorsal spine
      // LOW-MID clipped swept wing, span +-25, chord 10 -> 5.6, dihedral
      wing(2.2, 25, -0.9, 1.9, 9.2, -0.8, 3.4, -2.2, 0.66, 19);
      cbox(g, 0, -0.75, 4.0, 7.6, 1.2, 8.2, shade(main, 0.95));   // root fairing
      for (const s of [-1, 1])
        beam(g, [s * 4.5, -0.35, 8.4], [s * 24.7, 2.3, 3.1], 0.5, acc); // LE stripe
      // V-TAIL: smaller elegant ruddervators
      for (const s of [-1, 1]) {
        const slab = (x0, y0, x1, y1, col) => prism(g, [
          [s * x0, y0 + 0.32, -21.8], [s * x0, y0 + 0.32, -27.2],
          [s * x1, y1 + 0.32, -27.6], [s * x1, y1 + 0.32, -24.2],
          [s * x0, y0 - 0.32, -21.8], [s * x0, y0 - 0.32, -27.2],
          [s * x1, y1 - 0.32, -27.6], [s * x1, y1 - 0.32, -24.2]], col);
        slab(0.7, 2.7, 6.2, 6.6, main); slab(6.2, 6.6, 9.2, 8.9, acc);
      }
      g.sphere(0, 3.5, -27.6, 0.58, WHITE, 8, 5, 0.9, 1, 0.9);
      // taildragger: teardrop spats + tailwheel, bottoms y=-8
      for (const s of [-1, 1]) {
        beam(g, [s * 4.2, -2.2, 6.4], [s * 6.8, -5.2, 5.6], 0.85, shade(main, 0.92));
        beam(g, [s * 4.2, -2.2, 2.6], [s * 6.8, -5.2, 5.6], 0.72, DARK);
        wheel(g, s * 6.8, -5.8, 5.6, 2.2, 1.45, acc);
        profileX(g, [[10.2, -3.4], [8.6, -6.3], [2.2, -6.6], [0.2, -5.0],
                     [2.6, -3.2], [7.6, -3.0]], s * 6.8, 0.92, acc);
      }
      beam(g, [0, 0.6, -24.2], [0, -6.3, -24.6], 0.72, DARK);
      wheel(g, 0, -7.0, -24.6, 1.0, 0.85, acc);
      cbox(g, 0, -4.35, 6.8, 2.6, 1.05, 4.8, shade(main, 0.88));  // slim mail pod
      propAt(0, 0.6, 25.6, 11, 3);
    } else if (shape === "bomber") {
      // v63 Api Lentera water bomber: fat belly tank with drop doors,
      // river scoop probe, wide high wing, twin tail fins clear of
      // the spray, red-orange fire livery.
      tube(g, [
        { z: -26, rx: 1.0, ry: 1.8, cy: 3.0 }, { z: -20, rx: 3.4, ry: 4.4, cy: 1.8 },
        { z: -12, rx: 5.2, ry: 6.0, cy: 0.9 }, { z: -2, rx: 5.8, ry: 6.6, cy: 0.7 },
        { z: 8, rx: 5.7, ry: 6.5, cy: 0.7 }, { z: 16, rx: 5.0, ry: 5.8, cy: 0.9 },
        { z: 22, rx: 3.6, ry: 4.4, cy: 1.1 }, { z: 25, rx: 1.6, ry: 2.4, cy: 1.3 },
      ], main, 18, 1, emis, acc);
      // belly water tank + drop doors + scoop probe
      tube(g, [
        { z: -13, rx: 2.6, ry: 2.0, cy: -5.2 }, { z: -6, rx: 4.4, ry: 2.8, cy: -5.4 },
        { z: 4, rx: 4.7, ry: 3.0, cy: -5.4 }, { z: 12, rx: 4.2, ry: 2.7, cy: -5.2 },
        { z: 17, rx: 2.6, ry: 1.9, cy: -4.8 },
      ], acc, 16);
      cbox(g, 0, -8.15, 1, 5.6, 0.5, 15, INK);                    // drop doors
      cbox(g, 0, -8.0, 1, 0.7, 0.7, 15, [255, 210, 120]);         // door seam
      beam(g, [0, -6.4, 15], [0, -9.6, 19.5], 1.1, [70, 90, 100]); // scoop probe
      cbox(g, 0, -9.7, 20.2, 3.4, 0.7, 2.6, [90, 140, 160]);      // scoop mouth
      for (const s of [-1, 1]) {
        cbox(g, s * 5.75, -1.4, 1, 0.26, 2.2, 24, acc, 1, 0.08);  // fire band
        for (let i = 0; i < 3; i++)
          disc(g, [s * 5.5, 3.1, 9 - i * 5], [0, 1.05, 0], [0, 0, 1.05], GLASS_L, 1, 0.25, 14);
        roundel(s * 5.35, 1.2, -14, 1.8);
        beam(g, [s * 4.6, -3.4, 5], [s * 17, 8.2, 4], 0.65, [74, 60, 44]); // wing struts
        beam(g, [s * 5.0, -3.2, 9.5], [s * 8.6, -5.6, 9.5], 0.95, shade(main, 0.92));
        wheel(g, s * 8.6, -6.0, 9.5, 2.0, 1.5, acc);
        profileX(g, [[-18, 5.2], [-20.5, 10.6], [-23, 12.8], [-25.6, 12.2],
                     [-26.4, 5.2]], s * 10.5, 0.46, acc);          // twin fins
      }
      canopy([[21.5, 2.6], [18.5, 7.2], [11.5, 7.8], [8, 4.9], [8, 2.9], [21.5, 2.3]], 3.9);
      wing(3.5, 34, 8.0, 9.6, 8.8, -1.6, 6.0, -0.4, 0.85, 27);   // wide high wing
      cbox(g, 0, 8.65, 3.6, 14, 0.22, 2.4, acc);
      wing(0, 13, 5.4, 5.9, -20.5, -26, -21.4, -25.8, 0.62, 10);
      beam(g, [0, -3.8, -22], [0, -6.2, -23], 0.8, DARK);
      wheel(g, 0, -6.9, -23.2, 1.1, 0.9, acc);
      g.sphere(0, 13.2, -23.5, 0.65, [255, 70, 55], 8, 5, 0.9, 1, beacon);
      propAt(0, 1.3, 26.4, 12, 3);
    } else if (shape === "airliner") {
      // v65 Lentera Penumpang REBUILT (Akmal v64: bentuknya aneh —
      // frame diagnosis: short fat fuselage, huge teal glass hump +
      // teal cowl/cheatline covering the top half read as a shark,
      // triangular slab wing chord 11, oversized fin + winglets).
      // Now a classic 1930s airliner in own livery: LONG slim cream
      // fuselage (z -33..27.5, dia ~9.4), rounded nose, flush small
      // cockpit glazing (no hump), thin teal cheatline only, narrow
      // tapered low wing, small rounded fin, no winglets.
      tube(g, [
        { z: -33, rx: 0.5, ry: 0.9, cy: 3.6 }, { z: -29, rx: 1.6, ry: 2.3, cy: 2.9 },
        { z: -23, rx: 2.9, ry: 3.8, cy: 2.0 }, { z: -15, rx: 3.9, ry: 4.6, cy: 1.3 },
        { z: -6, rx: 4.4, ry: 5.0, cy: 0.9 }, { z: 3, rx: 4.6, ry: 5.1, cy: 0.8 },
        { z: 11, rx: 4.5, ry: 5.0, cy: 0.8 }, { z: 18, rx: 4.1, ry: 4.6, cy: 0.9 },
        { z: 23, rx: 3.3, ry: 3.8, cy: 1.0 }, { z: 26, rx: 2.2, ry: 2.7, cy: 1.1 },
        { z: 27.5, rx: 1.1, ry: 1.5, cy: 1.15 },
      ], main, 24, 1, emis);
      // small accent ring behind the spinner only (no teal cowl)
      tube(g, [{ z: 25.2, rx: 2.62, ry: 3.12, cy: 1.08 }, { z: 26.6, rx: 1.85, ry: 2.3, cy: 1.12 },
               { z: 27.55, rx: 1.12, ry: 1.52, cy: 1.15 }], acc, 24);
      cbox(g, 0, -2.5, 24.5, 2.6, 1.1, 2.2, INK);               // intake
      for (const s of [-1, 1]) {
        // THIN cheatline under the windows, following the taper in 3 runs
        cbox(g, s * 4.42, 0.55, 7, 0.2, 0.72, 17, acc, 1, 0.1);
        cbox(g, s * 4.18, 0.75, -6.5, 0.2, 0.72, 11, acc, 1, 0.1);
        cbox(g, s * 3.55, 1.15, -16, 0.2, 0.66, 9, acc, 1, 0.1);
        // six small oval cabin windows, even row, dark glass pale rim
        for (let i = 0; i < 6; i++) {
          const wz = 12.5 - i * 4.6;
          disc(g, [s * 4.38, 2.75, wz], [0, 1.02, 0], [0, 0, 0.82], WHITE, 1, 0.12, 16);
          disc(g, [s * 4.46, 2.75, wz], [0, 0.84, 0], [0, 0, 0.66], GLASS_L, 1, 0.3, 16);
        }
        // passenger door outline aft + window + boarding steps
        cbox(g, s * 3.78, 0.5, -18.6, 0.2, 5.6, 0.36, shade(main, 0.58));
        cbox(g, s * 3.42, 0.7, -22.0, 0.2, 5.2, 0.36, shade(main, 0.58));
        cbox(g, s * 3.62, 3.25, -20.3, 0.2, 0.36, 3.8, shade(main, 0.58));
        disc(g, [s * 3.66, 2.15, -20.3], [0, 0.72, 0], [0, 0, 0.58], GLASS_L, 1, 0.3, 14);
        cbox(g, s * 4.15, -3.1, -20.3, 1.6, 0.38, 3.2, shade(main, 0.8));
        cbox(g, s * 4.75, -4.6, -20.3, 1.6, 0.38, 3.2, shade(main, 0.72));
        roundel(s * 3.15, 1.7, -25.5, 1.35);
        beam(g, [s * 2.9, -2.2, 20.5], [s * 3.7, -3.1, 16.5], 0.75, [84, 70, 58]); // exhaust
        // flush cockpit glazing: two small panes a side, on the nose slope
        cbox(g, s * 3.55, 3.9, 19.6, 0.2, 1.7, 3.4, GLASS_L, 1, 0.3);
        cbox(g, s * 3.05, 4.25, 22.6, 0.2, 1.45, 2.6, GLASS_L, 1, 0.3);
      }
      // LOW wing, span +-30, NARROW chord 8.6 -> 4.4, gentle sweep,
      // dihedral, accent tips, rounded read (no winglets)
      wing(2.6, 30, -2.9, -1.1, 7.4, -1.2, 3.4, -1.0, 0.62, 25);
      cbox(g, 0, -3.35, 3.0, 8.6, 1.35, 8.6, shade(main, 0.94)); // root fairing
      for (const s of [-1, 1]) {
        beam(g, [s * 4.6, -2.55, 7.0], [s * 29.6, -0.8, 3.2], 0.42, acc); // LE stripe
        // main gear: visible leg + brace + bigger wheel, slim spat
        beam(g, [s * 6.8, -3.3, 3.6], [s * 8.6, -5.7, 3.4], 0.9, shade(main, 0.92));
        beam(g, [s * 4.4, -3.6, 0.4], [s * 8.6, -5.7, 3.4], 0.6, DARK);
        wheel(g, s * 8.6, -6.15, 3.4, 1.85, 1.35, acc);
        profileX(g, [[6.6, -3.9], [5.4, -6.3], [1.2, -6.55], [0.2, -5.2],
                     [1.6, -3.8], [5.2, -3.7]], s * 8.6, 0.85, acc); // spat
      }
      // slim luggage belly fairing
      tube(g, [{ z: -10, rx: 1.9, ry: 1.25, cy: -4.55 }, { z: -2, rx: 3.1, ry: 1.75, cy: -4.75 },
               { z: 6, rx: 3.2, ry: 1.75, cy: -4.75 }, { z: 12, rx: 2.2, ry: 1.35, cy: -4.45 }],
           shade(main, 0.9), 16);
      // tail: SMALL rounded fin (cream, teal flash) + smaller tailplane
      profile(g, [[-23.5, 4.4], [-26.5, 9.2], [-28.8, 11.0], [-31.2, 10.6],
                  [-32.4, 8.6], [-32.8, 4.4]], 0.44, main);
      profile(g, [[-28.9, 10.9], [-31.2, 10.6], [-32.4, 8.6], [-32.8, 4.8],
                  [-30.4, 5.0], [-29.6, 8.8]], 0.58, acc);
      wing(0, 11, 5.0, 5.45, -26.5, -31.2, -27.4, -31.0, 0.52, 8.4);
      g.sphere(0, 11.5, -30.2, 0.6, [255, 70, 55], 8, 5, 0.9, 1, beacon);
      // nose gear + prop (rounded spinner on the blunt nose)
      beam(g, [0, -3.2, 20.5], [0, -6.0, 20.9], 0.82, shade(main, 0.9));
      beam(g, [0, -3.4, 17.8], [0, -6.0, 20.9], 0.55, DARK);
      wheel(g, 0, -6.65, 21.0, 1.3, 0.95, acc);
      propAt(0, 1.15, 28.6, 10.8, 3);
    } else if (shape === "freighter") {
      // v31: rounded cargo hull (v30 slab sides + boxy nacelles read as
      // toy blocks): 16-seg hull, no slab walls, round tube nacelles,
      // thinner shoulder wing, smaller twin fins, sleeker glazed nose.
      tube(g, [
        { z: -25, rx: 3.0, ry: 3.7, cy: 2.7 }, { z: -19, rx: 5.2, ry: 5.5, cy: 1.3 },
        { z: -11, rx: 6.0, ry: 6.3, cy: 0.7 }, { z: 0, rx: 6.2, ry: 6.5, cy: 0.6 },
        { z: 10, rx: 6.0, ry: 6.3, cy: 0.6 }, { z: 17, rx: 5.2, ry: 5.6, cy: 0.7 },
        { z: 21.5, rx: 3.7, ry: 4.3, cy: 0.9 }, { z: 23.8, rx: 1.7, ry: 2.3, cy: 1.1 },
      ], main, 16, 1, emis, acc);
      for (const s of [-1, 1]) {
        cbox(g, s * 6.18, -0.6, -1, 0.26, 1.7, 23, acc, 1, 0.08); // cargo band
        for (let i = 0; i < 4; i++)
          disc(g, [s * 6.02, 2.9, 7 - i * 4.6], [0, 1.0, 0], [0, 0, 1.0], GLASS_L, 1, 0.25, 14);
        cbox(g, s * 5.95, 0.1, -11.5, 0.26, 6.8, 0.42, shade(main, 0.62));
        cbox(g, s * 5.55, 0.3, -18.2, 0.26, 6.2, 0.42, shade(main, 0.62));
        cbox(g, s * 5.85, 3.5, -14.9, 0.26, 0.42, 6.8, shade(main, 0.62));
        roundel(s * 5.55, 1.0, 13.5, 1.55);
      }
      obox(g, [0, -2.2, -22.3], X, [0, 0.8, -0.6], [0, 0.6, 0.8], 4.2, 0.6, 4.2, acc); // rear ramp
      canopy([[21.8, 2.4], [18.8, 6.8], [12.0, 7.4], [8.6, 4.7], [8.6, 2.8], [21.8, 2.1]], 4.0);
      g.sphere(0, 1.0, 23.9, 1.45, acc, 12, 7, 1.25, 1, emis);   // mail nose
      // SHOULDER wing span +-31, chord 10.5 -> 6.8, thin, dihedral
      wing(3.5, 31, 7.6, 9.0, 8.6, -1.9, 6.2, -0.6, 0.85, 25.5);
      cbox(g, 0, 8.25, 3.4, 13, 0.22, 2.2, acc);
      for (const s of [-1, 1]) {
        const nx = s * 16.5;
        tubeAt(nx, [
          { z: -7, rx: 1.5, ry: 1.9, cy: 5.4 }, { z: -2, rx: 2.5, ry: 2.9, cy: 5.1 },
          { z: 6, rx: 2.8, ry: 3.2, cy: 5.0 }, { z: 13, rx: 2.7, ry: 3.1, cy: 5.0 },
          { z: 16.5, rx: 2.2, ry: 2.6, cy: 5.0 },
        ], main, 16);
        tubeAt(nx, [
          { z: 13.5, rx: 2.75, ry: 3.15, cy: 5.0 }, { z: 16.5, rx: 2.25, ry: 2.65, cy: 5.0 },
          { z: 17.8, rx: 1.5, ry: 1.9, cy: 5.0 },
        ], acc, 16);
        disc(g, [nx, 5.0, 17.85], [1.55, 0, 0], [0, 1.55, 0], INK, 1, 0.05, 18);
        cbox(g, nx, 2.35, 13.8, 3.2, 1.25, 3.0, INK);             // intake
        beam(g, [nx + s * 2.4, 3.7, 11.5], [nx + s * 3.2, 2.8, 6.5], 0.85, [84, 70, 58]);
        propAt(nx, 5.0, 18.7, 9.4, 3);
        beam(g, [s * 5.3, -2.4, 3.8], [s * 18.5, 7.9, 3.4], 0.68, [74, 60, 44]);
      }
      // tail: wide tailplane + smaller rounded twin fins
      wing(0, 13.5, 5.2, 5.7, -20.0, -25.8, -20.9, -25.6, 0.65, 10.5);
      for (const s of [-1, 1]) {
        profileX(g, [[-17.5, 5.3], [-20.0, 10.2], [-22.4, 12.2], [-24.8, 12.6],
                     [-25.9, 11.4], [-25.9, 5.3]], s * 10.8, 0.44, acc);
        profileX(g, [[-23.8, 12.5], [-25.9, 11.4], [-25.9, 5.5], [-24.5, 5.7]], s * 10.8, 0.58, main);
        g.sphere(s * 10.8, 13.1, -23.4, 0.65, [255, 70, 55], 8, 5, 0.9, 1, beacon);
      }
      // bogie gear, bottoms y=-8
      for (const s of [-1, 1]) {
        beam(g, [s * 1.6, -3.4, 15.8], [s * 1.6, -5.9, 16.0], 0.78, DARK);
        wheel(g, s * 1.6, -6.2, 16.0, 1.8, 1.1, acc);
        beam(g, [s * 5.1, -3.2, 0.6], [s * 7.3, -5.0, 0.3], 1.0, shade(main, 0.92));
        cbox(g, s * 7.3, -4.5, 0.3, 1.9, 1.3, 7.8, acc);          // bogie housing
        wheel(g, s * 7.3, -5.7, 3.0, 2.3, 1.7, acc);
        wheel(g, s * 7.3, -5.7, -2.6, 2.3, 1.7, acc);
      }
      cbox(g, 0, -5.95, 3.5, 4.2, 1.3, 8.4, shade(main, 0.86));   // belly cargo pod
      cbox(g, 0, -6.65, 3.5, 4.3, 0.36, 8.5, acc);
    }

  }

  // ---- v27 HERO plane (garage showcase only; flight plane untouched so
  // cover/cockpit/bank/dusk cannot regress). Diagnosis v26 frame (Akmal:
  // bentuk pesawat showcase ga jelas): camera sat almost on the wing axis
  // (side 72 / front 48) so the near wing became a huge cream slab hiding
  // fuselage + canopy, chord 10.2 vs stubby fuselage, prop a thin dark
  // line lost on the dingy wall, tail small behind the wing, wheels tiny.
  // v27 proportions: longer slimmer fuselage (z -26..24.5, rx max 4.7),
  // wing chord 7.6 root -> 4.2 tip moved BACK so the glasshouse sits
  // ahead of the leading edge and reads, big walnut prop blades parked
  // diagonal, tall fin + wide tailplane clear of the wing, big wheels
  // with pale hubs. Camera (game.js) is a front-quarter at ~33deg off
  // the nose so fuselage, wing, prop disc and tail all read at once.
  function prism(g, c, col) { // 8 corners: rootLEt rootTEt tipTEt tipLEt / rootLEb rootTEb tipTEb tipLEb
    g.quad(c[0], c[1], c[2], c[3], shade(col, 1.13));       // top
    g.quad(c[4], c[7], c[6], c[5], shade(col, 0.62));       // bottom
    g.quad(c[0], c[3], c[7], c[4], shade(col, 1.04));       // leading edge
    g.quad(c[1], c[5], c[6], c[2], shade(col, 0.78));       // trailing edge
    g.quad(c[3], c[2], c[6], c[7], shade(col, 0.94));       // tip
    g.quad(c[0], c[4], c[5], c[1], shade(col, 0.88));       // root
  }
  function buildPlaneHero(g, gt, o) {
    if (o.shape && o.shape !== "kestrel") return buildPlaneShape(g, gt, o, true);
    const main = o.main, acc = o.accent, BRASS_HERO = [216, 172, 84];
    const WALNUT = [66, 44, 28];
    // long slim fuselage, 24-seg, accent cheatline, upswept tail cone
    tube(g, [
      { z: -26, rx: 0.7, ry: 1.2, cy: 2.6 }, { z: -22, rx: 1.8, ry: 2.4, cy: 2.1 },
      { z: -17, rx: 2.9, ry: 3.5, cy: 1.5 }, { z: -11, rx: 3.8, ry: 4.3, cy: 1.0 },
      { z: -4, rx: 4.4, ry: 4.8, cy: 0.6 }, { z: 3, rx: 4.7, ry: 5.0, cy: 0.5 },
      { z: 9, rx: 4.6, ry: 4.9, cy: 0.45 }, { z: 14, rx: 4.2, ry: 4.6, cy: 0.4 },
      { z: 18.5, rx: 3.5, ry: 4.0, cy: 0.35 }, { z: 21.5, rx: 2.5, ry: 3.0, cy: 0.3 },
      { z: 24, rx: 1.2, ry: 1.6, cy: 0.3 },
    ], main, 24, 1, 0.06);
    // slim accent cheatline segments following the taper (cream body
    // stays cream; the wide tube band turned the whole fuselage orange)
    for (const s of [-1, 1])
      for (const [cz, cx, len] of [[-12, 3.72, 11], [-2, 4.48, 11], [8, 4.62, 11]])
        cbox(g, s * cx, 1.15, cz, 0.3, 1.15, len, acc, 1, 0.08);
    // accent cowl + seam + intake + exhausts (clean, no soot streaks)
    tube(g, [
      { z: 14.5, rx: 4.32, ry: 4.72, cy: 0.38 }, { z: 18.5, rx: 3.62, ry: 4.12, cy: 0.33 },
      { z: 21.5, rx: 2.62, ry: 3.12, cy: 0.3 }, { z: 24.05, rx: 1.32, ry: 1.72, cy: 0.3 },
    ], acc, 24);
    annulus(g, [0, 0.4, 14.45], [4.45, 0, 0], [0, 4.85, 0], 0.95, 1.0, INK, 1, 0, 28);
    cbox(g, 0, -3.0, 20.8, 3.9, 1.9, 3.2, INK);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++)
        cbox(g, s * 3.95, 1.6 - i * 0.12, 16.4 + i * 1.3, 0.35, 0.5, 0.95, INK); // cowl slots
      beam(g, [s * 3.3, -2.4, 17.6], [s * 4.2, -3.5, 13.6], 1.05, [84, 70, 58]); // exhaust
      // roundel on rear fuselage: accent ring + cream core + accent dot
      disc(g, [s * 3.42, 1.5, -13.5], [0, 2.05, 0], [0, 0, 2.05], acc, 1, 0.05, 20);
      disc(g, [s * 3.52, 1.5, -13.5], [0, 1.38, 0], [0, 0, 1.38], WHITE, 1, 0.05, 18);
      disc(g, [s * 3.62, 1.5, -13.5], [0, 0.7, 0], [0, 0, 0.7], acc, 1, 0.05, 14);
    }
    // glasshouse AHEAD of the wing leading edge (z 6.8..16.5, wing LE
    // z 6.2) so the cockpit bump reads in profile, never under the slab
    profile(g, [[16.8, 3.0], [14.8, 8.0], [9.6, 8.6], [6.8, 5.5], [6.8, 3.2], [16.8, 2.7]], 3.1, GLASS);
    for (const s of [-1, 1]) {
      cbox(g, s * 3.17, 6.25, 11.7, 0.26, 3.3, 5.9, GLASS_L);
      cbox(g, s * 3.21, 7.4, 11.7, 0.18, 0.7, 5.5, [205, 232, 244]); // glass highlight
      beam(g, [s * 3.13, 3.4, 16.5], [s * 3.13, 8.0, 14.9], 0.6, main); // windshield post
      beam(g, [s * 3.13, 8.55, 9.7], [s * 3.13, 5.6, 7.0], 0.6, main);  // rear post
      beam(g, [s * 3.2, 4.9, 11.7], [s * 3.2, 8.3, 11.7], 0.55, main); // window pillar
      cbox(g, s * 4.72, 0.2, 8.2, 0.26, 5.8, 0.45, shade(main, 0.62));  // door outline
      cbox(g, s * 4.66, 0.2, 13.2, 0.26, 5.8, 0.45, shade(main, 0.62));
      cbox(g, s * 4.78, 1.0, 9.2, 0.3, 0.5, 1.6, DARK);                 // handle
      cbox(g, s * 4.95, -3.3, 10.6, 1.5, 0.38, 2.3, DARK);              // boarding step
    }
    cbox(g, 0, 8.68, 11.9, 4.7, 0.42, 5.4, main, 1, 0.2);                       // cabin roof
    // shoulder wing BEHIND the canopy: chord 7.6 root -> 4.2 tip, span
    // +-27.5, swept tips, dihedral, accent tips + leading-edge stripe
    prism(g, [[-7.2, 7.55, 6.2], [-7.2, 7.55, -1.4], [7.2, 7.55, -1.4], [7.2, 7.55, 6.2],
              [-7.2, 6.75, 6.2], [-7.2, 6.75, -1.4], [7.2, 6.75, -1.4], [7.2, 6.75, 6.2]], main);
    cbox(g, 0, 7.66, 2.4, 14.6, 0.22, 2.4, acc);                        // centre stripe
    for (const s of [-1, 1]) {
      const P = (x, y, z) => [s * x, y, z];
      prism(g, [P(7.2, 7.55, 6.2), P(7.2, 7.55, -1.4), P(22.5, 8.6, 0.9), P(22.5, 8.6, 5.3),
                P(7.2, 6.75, 6.2), P(7.2, 6.75, -1.4), P(22.5, 8.08, 0.9), P(22.5, 8.08, 5.3)], main);
      prism(g, [P(22.5, 8.6, 5.3), P(22.5, 8.6, 0.9), P(27.5, 8.95, 1.5), P(27.5, 8.95, 4.9),
                P(22.5, 8.08, 5.3), P(22.5, 8.08, 0.9), P(27.5, 8.55, 1.5), P(27.5, 8.55, 4.9)], acc);
      beam(g, [s * 7.4, 7.62, 6.05], [s * 27.2, 9.0, 4.75], 0.5, acc);  // LE stripe
      for (let i = 0; i < 4; i++) {                                     // rib lines
        const x = 10.5 + i * 3.6, f = (x - 7.2) / 15.3;
        beam(g, [s * x, 7.6 + f * 1.05, 5.7 - f * 0.85], [s * x, 7.6 + f * 1.05, -0.9 + f * 2.2],
             0.3, shade(main, 0.8));
      }
      beam(g, [s * 10, 7.85, 0.4], [s * 21.8, 8.68, 1.9], 0.36, shade(main, 0.62)); // aileron hinge
      disc(g, [s * 17.8, 8.42, 3.1], [2.6, 0.18, 0], [0, 0, 2.6], acc, 1, 0.04, 20);
      disc(g, [s * 17.8, 8.48, 3.1], [1.65, 0.12, 0], [0, 0, 1.65], WHITE, 1, 0.04, 18);
      // single streamlined strut pair + nav light (no cage clutter)
      beam(g, [s * 3.6, -2.8, 4.9], [s * 15.2, 7.15, 4.4], 0.75, [74, 60, 44]);
      beam(g, [s * 3.6, -2.8, 0.7], [s * 15.2, 7.15, 1.3], 0.75, [74, 60, 44]);
      g.sphere(s * 27.6, 8.8, 3.2, 0.55, s < 0 ? [255, 60, 50] : [60, 255, 120], 8, 5, 0.9, 1, 1.2);
    }
    beam(g, [-13.5, 7.2, 1.2], [-13.5, 5.9, 1.2], 0.38, DARK);          // pitot
    // tail well clear of the wing: wide tapered tailplane + tall fin
    for (const s of [-1, 1]) {
      const P = (x, y, z) => [s * x, y, z];
      prism(g, [P(0.5, 3.85, -20.3), P(0.5, 3.85, -26.1), P(9.4, 4.1, -21.4), P(9.4, 4.1, -25.9),
                P(0.5, 3.15, -20.3), P(0.5, 3.15, -26.1), P(9.4, 3.55, -21.4), P(9.4, 3.55, -25.9)], main);
      prism(g, [P(9.4, 4.1, -21.4), P(9.4, 4.1, -25.9), P(13.2, 4.3, -22.2), P(13.2, 4.3, -25.7),
                P(9.4, 3.55, -21.4), P(9.4, 3.55, -25.9), P(13.2, 3.8, -22.2), P(13.2, 3.8, -25.7)], acc);
      beam(g, [s * 1.9, 0.9, -21.5], [s * 7.4, 3.3, -22.6], 0.5, shade(main, 0.88));
    }
    profile(g, [[-15.2, 3.6], [-19.2, 11.8], [-22.2, 13.3], [-25.9, 12.3], [-25.9, 3.4]], 0.52, acc);
    profile(g, [[-22.9, 12.9], [-25.9, 12.3], [-25.9, 3.6], [-23.6, 3.8]], 0.66, main); // rudder
    profile(g, [[-18.6, 10.2], [-21.2, 11.4], [-21.8, 8.8], [-19.4, 8.0]], 0.6, WHITE); // fin flash
    cbox(g, 0, 7.9, -23.5, 1.4, 8.2, 0.4, shade(acc, 0.62));
    const beacon = 0.55 + 0.65 * Math.max(0, Math.sin(o.t * 4.2));
    g.sphere(0, 13.75, -22.4, 0.82, [255, 70, 55], 8, 5, 0.9, 1, beacon);
    g.sphere(0, 3.6, -26.4, 0.64, WHITE, 8, 5, 0.9, 1, 0.95);
    // gear: big distinct wheels (dark tyre, pale ring, accent hub),
    // splayed legs, bottoms exactly at y=-8 on the plinth
    for (const s of [-1, 1]) {
      beam(g, [s * 3.4, -3.0, 5.2], [s * 7.2, -4.7, 3.2], 1.0, shade(main, 0.92));
      beam(g, [s * 3.4, -3.0, 1.2], [s * 7.2, -4.7, 3.2], 0.85, DARK);
      cbox(g, s * 5.7, -4.0, 3.25, 2.5, 2.4, 1.5, main, 1, 0.08);                 // leg fairing
      wheel(g, s * 7.2, -4.7, 3.2, 3.3, 2.0, acc);
      disc(g, [s * 8.32, -4.7, 3.2], [0, 2.25, 0], [0, 0, 2.25], WHITE, 1, 0.05, 18);
      disc(g, [s * 8.42, -4.7, 3.2], [0, 1.35, 0], [0, 0, 1.35], acc, 1, 0.05, 14);
    }
    beam(g, [0, -3.4, 16.8], [0, -5.9, 17.5], 0.95, DARK);
    beam(g, [-1.05, -4.9, 17.5], [-1.05, -6.3, 17.5], 0.5, DARK);
    beam(g, [1.05, -4.9, 17.5], [1.05, -6.3, 17.5], 0.5, DARK);
    wheel(g, 0, -5.9, 17.5, 2.1, 1.45, acc);
    disc(g, [0.85, -5.9, 17.5], [0, 1.4, 0], [0, 0, 1.4], WHITE, 1, 0.05, 16);
    disc(g, [0.95, -5.9, 17.5], [0, 0.82, 0], [0, 0, 0.82], acc, 1, 0.05, 12);
    for (const s of [-1, 1]) { // streamlined wheel spats (accent, tapered)
      prism(g, [[s * 5.9, -2.2, 7.6], [s * 5.9, -2.2, -1.2], [s * 8.6, -2.2, -1.2], [s * 8.6, -2.2, 7.6],
                [s * 6.3, -6.4, 6.2], [s * 6.3, -6.4, 0.2], [s * 8.2, -6.4, 0.2], [s * 8.2, -6.4, 6.2]], acc);
      cbox(g, s * 7.25, -2.05, 3.2, 2.9, 0.4, 8.2, shade(acc, 1.12));
    }
    // fuselage panel rings + dorsal spine stripe (clean tailored shape)
    annulus(g, [0, 0.55, -4], [4.55, 0, 0], [0, 4.95, 0], 0.965, 1.0, shade(main, 0.7), 1, 0, 26);
    annulus(g, [0, 0.45, 8.5], [4.75, 0, 0], [0, 5.05, 0], 0.965, 1.0, shade(main, 0.7), 1, 0, 26);
    beam(g, [0, 5.6, -14], [0, 6.4, 2], 0.85, acc);
    beam(g, [0, 6.4, 2], [0, 8.55, 7.2], 0.85, acc);
    cbox(g, 0, -5.15, 7.6, 3.3, 1.25, 5.6, shade(main, 0.88));          // belly mail pod
    cbox(g, 0, -5.85, 7.6, 3.4, 0.34, 5.7, acc);
    // prop: big spinner + broad walnut blades with brass tips, parked
    // at a fixed readable diagonal (engine off on the plinth, no blur
    // disc muddying the silhouette)
    tube(g, [{ z: 24.0, rx: 1.55, ry: 1.55, cy: 0.3 }, { z: 25.9, rx: 1.15, ry: 1.15, cy: 0.3 },
             { z: 27.2, rx: 0.18, ry: 0.18, cy: 0.3 }], acc, 16);
    disc(g, [0, 0.3, 24.15], [2.55, 0, 0], [0, 2.55, 0], INK, 1, 0.05, 20);
    annulus(g, [0, 0.3, 24.2], [1, 0, 0], [0, 1, 0], 2.3, 2.58, BRASS_HERO, 1, 0.3, 20);
    const pa = 0.5 + Math.sin(o.t * 0.5) * 0.03;
    for (let i = 0; i < 3; i++) {
      const a = pa + i * TAU / 3, dir = [Math.cos(a), Math.sin(a), 0],
            perp = [-Math.sin(a), Math.cos(a), 0];
      const B = (r, w, z) => [dir[0] * r + perp[0] * w, 0.3 + dir[1] * r + perp[1] * w, z];
      prism(g, [B(1.1, 1.35, 25.15), B(1.1, -1.35, 25.15), B(11.8, -0.8, 25.15), B(11.8, 0.8, 25.15),
                B(1.1, 1.35, 24.45), B(1.1, -1.35, 24.45), B(11.8, -0.8, 24.45), B(11.8, 0.8, 24.45)], WALNUT);
      prism(g, [B(9.7, 0.92, 25.22), B(9.7, -0.92, 25.22), B(11.8, -0.8, 25.22), B(11.8, 0.8, 25.22),
                B(9.7, 0.92, 24.38), B(9.7, -0.92, 24.38), B(11.8, -0.8, 24.38), B(11.8, 0.8, 24.38)], GOLD);
    }
  }

  // ---- v29 luxury showcase gallery, MEASURED SYMMETRY (Akmal: v28 ga
  // mewah ga rapih biasa penempatan asal + bentuk pesawat perbagus).
  // Root cause v28: camera sits front-quarter diagonal, but the room was
  // built axis-aligned to the plane, so every wall/floor/plinth line ran
  // diagonal across the frame, windows cropped asymmetrically, carpet
  // and rope arc landed wherever. v29 builds the WHOLE room in a
  // camera-aligned local frame: A = screen-right, B = away from camera.
  // Back wall is parallel to the screen, floor grid converges on the
  // centre vanishing point, and every element is placed on a symmetric
  // measured grid around lx=0 (triptych windows, paired columns,
  // pendant row, rectangular stepped stage, straight rope line, paired
  // lantern stands + plaques). Luxury palette: emerald + ivory marble
  // checker floor + brass + burgundy carpet. No clutter, no diagonals.
  function buildShowroom(g, gt, p, t, accent) {
    const fx = p.x, fy = p.y - 8, fz = p.z; // stage top (wheels rest here)
    const A = [-0.674, 0, 0.739], B = [-0.739, 0, -0.674]; // screen-right / away
    const P = (lx, ly, lz) => [fx + A[0] * lx + B[0] * lz, fy + ly, fz + A[2] * lx + B[2] * lz];
    const box = (lx, ly, lz, w, h, d, col, alpha = 1, emis = 0) =>
      obox(g, P(lx, ly, lz), A, Y, B, w / 2, h / 2, d / 2, col, alpha, emis);
    const boxT = (lx, ly, lz, w, h, d, col, alpha = 1, emis = 0) =>
      obox(gt, P(lx, ly, lz), A, Y, B, w / 2, h / 2, d / 2, col, alpha, emis);
    const discF = (lx, ly, lz, rx, rz, col, alpha = 1, emis = 0, seg = 36) =>
      disc(g, P(lx, ly, lz), scl(A, rx), scl(B, rz), col, alpha, emis, seg);
    const discFT = (lx, ly, lz, rx, rz, col, alpha = 1, emis = 0, seg = 36) =>
      disc(gt, P(lx, ly, lz), scl(A, rx), scl(B, rz), col, alpha, emis, seg);
    const beamL = (a, b, thick, col, alpha = 1, emis = 0) =>
      beam(g, P(a[0], a[1], a[2]), P(b[0], b[1], b[2]), thick, col, alpha, emis);
    const sph = (lx, ly, lz, r, col, emis = 0) => {
      const c = P(lx, ly, lz); g.sphere(c[0], c[1], c[2], r, col, 12, 7, 1.12, 1, emis); };
    const cyl = (lx, ly, lz, r, h, col, emis = 0) => {
      const c = P(lx, ly, lz); g.cyl(c[0], c[1], c[2], r, h, col, 14, 1, emis); };
    const BRASS = [220, 178, 96], BRASS_D = [168, 130, 70], BRONZE = [92, 72, 48];
    const EMERALD = [18, 52, 52], EMERALD_L = [26, 68, 66], EMERALD_D = [12, 38, 40];
    const IVORY = [238, 230, 212], MARBLE = [232, 224, 202], WOOD = [70, 48, 30];
    const BURGUNDY = [128, 30, 38], BURGUNDY_L = [152, 40, 46];

    // ---- checker marble floor on the measured grid (tiles 24u,
    // brass grout gaps), converging symmetrically to centre ----
    for (let ix = -5; ix <= 5; ix++) for (let iz = -3; iz <= 3; iz++) {
      const dark = ((ix + iz) & 1) === 0;
      box(ix * 24, -3.85, iz * 24 + 12, 23.1, 0.7, 23.1,
          dark ? [24, 42, 44] : MARBLE, 1, dark ? 0.05 : 0.13);
    }
    box(0, -4.3, 12, 280, 0.5, 190, [16, 28, 30], 1, 0.03); // under-slab
    // warm light pool centred under the stage + two reflection streaks
    discFT(0, -3.42, -6, 78, 58, [255, 216, 164], 0.13, 0.7, 44);
    discFT(0, -3.38, -6, 54, 40, [255, 232, 190], 0.14, 0.8, 44);
    for (const sx of [-1, 1])
      gt.quad(P(sx * 20 - 3.5, -3.34, -34), P(sx * 20 + 3.5, -3.34, -34),
              P(sx * 13 + 2, -3.34, -68), P(sx * 13 - 2, -3.34, -68),
              [255, 228, 184], 0.12, 0.65);

    // ---- rectangular stepped stage, centred, brass-trimmed ----
    box(0, -2.75, 0, 108, 1.7, 66, [28, 40, 42], 1, 0.08);
    box(0, -1.55, 0, 100, 1.5, 59, [52, 62, 62], 1, 0.12);
    box(0, -0.42, 0, 94, 0.85, 53, IVORY, 1, 0.24); // pale marble top, y=0
    for (const sz of [-1, 1]) {
      box(0, -0.06, sz * 25.6, 94, 0.28, 1.1, BRASS, 1, 0.45);
      box(0, -1.0, sz * 29.2, 100, 0.35, 0.9, BRASS_D, 1, 0.35);
    }
    for (const sx of [-1, 1]) {
      box(sx * 46.4, -0.06, 0, 1.1, 0.28, 53, BRASS, 1, 0.45);
      box(sx * 49.2, -1.0, 0, 0.9, 0.35, 59, BRASS_D, 1, 0.35);
    }
    // accent inlay rectangle on the stage top, centred on the plane
    for (const sz of [-1, 1]) box(0, 0.05, sz * 19, 76, 0.14, 0.9, accent, 1, 0.55);
    for (const sx of [-1, 1]) box(sx * 38, 0.05, 0, 0.9, 0.14, 38, accent, 1, 0.55);
    // flush uplights in two straight rows flanking the stage
    for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) {
      const lz = -24 + i * 12;
      discF(sx * 58, -3.44, lz, 2.5, 2.5, BRASS_D, 1, 0.3, 14);
      discFT(sx * 58, -3.38, lz, 1.8, 1.8, [255, 228, 172], 0.95, 1.4, 12);
    }
    // tight contact shadow centred under the plane
    discFT(0, 0.1, 0, 34, 23, [28, 30, 32], 0.3, 0, 40);
    discFT(0, 0.13, 0, 24, 16, [22, 24, 26], 0.28, 0, 36);

    // ---- burgundy carpet runner, dead centre, brass borders ----
    box(0, -3.42, -56, 36, 0.28, 44, BURGUNDY, 1, 0.05);
    box(0, -3.34, -56, 30, 0.28, 44, BURGUNDY_L, 1, 0.06);
    for (const sx of [-1, 1]) box(sx * 16.6, -3.3, -56, 1.2, 0.3, 44, BRASS, 1, 0.35);

    // ---- straight brass rope barrier across the front (4 posts,
    // symmetric spans), paired lantern stands + plaques ----
    const posts = [-45, -15, 15, 45];
    for (const px of posts) {
      cyl(px, -3.4, -40, 1.05, 11, BRASS, 0.35);
      sph(px, 8.3, -40, 1.8, BRASS, 0.45);
      discF(px, -3.4, -40, 3.3, 3.3, BRASS_D, 1, 0.25, 16);
    }
    for (let i = 0; i < posts.length - 1; i++)
      for (let k = 0; k < 6; k++) {
        const f0 = k / 6, f1 = (k + 1) / 6;
        const sag = f => 7.5 - Math.sin(f * Math.PI) * 2.4;
        beamL([posts[i] + (posts[i + 1] - posts[i]) * f0, sag(f0), -40],
              [posts[i] + (posts[i + 1] - posts[i]) * f1, sag(f1), -40],
              0.85, BURGUNDY_L, 1, 0.08);
      }
    for (const sx of [-1, 1]) {
      // lantern stand at each front stage corner
      cyl(sx * 47, -3.4, -26, 0.95, 17, BRONZE, 0.15);
      discF(sx * 47, -3.4, -26, 3.6, 3.6, BRASS_D, 1, 0.25, 16);
      box(sx * 47, 15.2, -26, 5.4, 1.1, 5.4, BRONZE, 1, 0.15);
      sph(sx * 47, 11.8, -26, 3.4, LANTERN, 1.25);
      box(sx * 47, 8.2, -26, 3.8, 1, 3.8, BRONZE, 1, 0.15);
      disc(gt, P(sx * 47, 11.8, -29.5), scl(A, 8), [0, 8, 0],
           [255, 198, 112], 0.14, 0.9, 20);
      // lectern plaque, mirrored pair
      beamL([sx * 30, -3.4, -36], [sx * 30, 5.6, -36], 1.5, BRONZE);
      discF(sx * 30, -3.4, -36, 4, 4, BRASS_D, 1, 0.25, 16);
      const vT = norm(add(scl(B, 0.52), [0, 0.86, 0]));
      const wT = norm(add(scl(B, -0.86), [0, 0.52, 0]));
      obox(g, P(sx * 30, 7.2, -36), A, vT, wT, 7, 4.6, 0.55, BRASS, 1, 0.35);
      obox(g, P(sx * 30, 7.45, -36.35), A, vT, wT, 6, 3.7, 0.4, [246, 238, 220], 1, 0.22);
    }

    // ---- back + side walls, parallel to screen, horizontal bands ----
    box(0, 48, 88, 280, 106, 4, EMERALD, 1, 0.06);
    for (const sx of [-1, 1]) box(sx * 122, 48, 8, 4, 106, 180, EMERALD_D, 1, 0.05);
    box(0, 6, 85.6, 280, 17, 1.4, WOOD, 1, 0.07);            // wainscot
    box(0, 15.2, 85.4, 280, 1.3, 1.8, BRASS, 1, 0.42);       // brass rail
    box(0, 93, 85.4, 280, 5, 1.8, EMERALD_D, 1, 0.05);       // cornice
    box(0, 90.2, 85.4, 280, 1.2, 1.8, BRASS, 1, 0.45);
    // panel mouldings in the far wings, mirrored pairs
    for (const sx of [-1, 1]) for (const px of [84, 106]) {
      box(sx * px, 52, 85.7, 17, 60, 0.8, EMERALD_L, 1, 0.07);
      box(sx * px, 82.4, 85.4, 17, 0.9, 0.8, BRASS_D, 1, 0.3);
      box(sx * px, 21.6, 85.4, 17, 0.9, 0.8, BRASS_D, 1, 0.3);
      box(sx * (px - 8.5), 52, 85.4, 0.9, 60, 0.8, BRASS_D, 1, 0.3);
      box(sx * (px + 8.5), 52, 85.4, 0.9, 60, 0.8, BRASS_D, 1, 0.3);
    }
    // ivory columns, mirrored pair flanking the central arch
    for (const sx of [-1, 1]) {
      box(sx * 41, 48, 84.6, 7.5, 88, 3.6, IVORY, 1, 0.16);
      box(sx * 41, 90, 84.4, 10.5, 3.8, 4.4, BRASS, 1, 0.45);
      box(sx * 41, 6.8, 84.4, 10.5, 3.8, 4.4, BRASS_D, 1, 0.35);
      box(sx * 41, 48, 82.6, 1, 76, 0.8, BRASS_D, 1, 0.3);
      beamL([sx * 41, 68, 82.8], [sx * 41, 68, 78.8], 0.7, BRONZE);
      sph(sx * 41, 65.4, 78.5, 2.9, LANTERN, 1.2);
      box(sx * 41, 69, 78.5, 3.6, 0.9, 3.6, BRONZE, 1, 0.15);
      disc(gt, P(sx * 41, 65.4, 77.8), scl(A, 7), [0, 7, 0],
           [255, 198, 112], 0.14, 0.9, 18);
    }
    // ---- triptych arched windows: one grand centre, two identical
    // flankers, all on the same sill line, clean sunset bands ----
    const bay = (cx, w, h, cy, grand) => {
      const wz = 85.9;
      box(cx, cy, wz, w + 5, h + 5, 1.4, BRONZE, 1, 0.12);              // frame
      box(cx, cy + h * 0.31, wz - 0.7, w, h * 0.38, 0.8, [44, 82, 126], 1, 0.34);
      box(cx, cy + h * 0.08, wz - 0.7, w, h * 0.1, 0.8, [168, 124, 140], 1, 0.38);
      box(cx, cy - h * 0.07, wz - 0.7, w, h * 0.2, 0.8, [248, 152, 78], 1, 0.58);
      box(cx, cy - h * 0.33, wz - 0.7, w, h * 0.34, 0.8, [104, 66, 70], 1, 0.3);
      if (grand) {
        // centred sun disc + symmetric hill ridge
        disc(g, P(cx, cy - h * 0.1, wz - 1.2), scl(A, 7.5), [0, 7.5, 0],
             [255, 218, 156], 1, 1.15, 26);
        const ridge = [[-0.5, -0.2], [-0.28, -0.3], [-0.1, -0.22], [0, -0.27],
                       [0.1, -0.22], [0.28, -0.3], [0.5, -0.2]];
        for (let i = 0; i < ridge.length - 1; i++)
          g.quad(P(cx + ridge[i][0] * w, cy + ridge[i][1] * h, wz - 1.3),
                 P(cx + ridge[i + 1][0] * w, cy + ridge[i + 1][1] * h, wz - 1.3),
                 P(cx + ridge[i + 1][0] * w, cy - h * 0.5, wz - 1.3),
                 P(cx + ridge[i][0] * w, cy - h * 0.5, wz - 1.3),
                 [28, 44, 52], 1, 0.08);
        // lantern string, symmetric sag, 9 lanterns
        for (let i = 0; i < 9; i++) {
          const f = i / 8, lx = cx + (f - 0.5) * w * 0.9;
          const ly = cy + h * (0.36 - Math.sin(f * Math.PI) * 0.07);
          sph(lx, ly, wz - 1.6, 1.5, LANTERN, 1.25);
          if (i > 0) {
            const pf = (i - 1) / 8;
            beamL([cx + (pf - 0.5) * w * 0.9,
                   cy + h * (0.36 - Math.sin(pf * Math.PI) * 0.07) + 1.4, wz - 1.5],
                  [lx, ly + 1.4, wz - 1.5], 0.32, BRONZE);
          }
        }
      } else {
        sph(cx, cy + h * 0.18, wz - 1.6, 1.7, LANTERN, 1.25);
        disc(g, P(cx, cy - h * 0.12, wz - 1.2), scl(A, 3.2), [0, 3.2, 0],
             [255, 218, 156], 1, 1.05, 20);
      }
      // stepped arch head, centred; mullions; sill + lintel on grid
      box(cx, cy + h / 2 + 2.6, wz - 0.2, w * 0.72, 5.2, 1.3, BRONZE, 1, 0.12);
      box(cx, cy + h / 2 + 2.6, wz - 0.7, w * 0.6, 4, 0.8, [44, 82, 126], 1, 0.32);
      box(cx, cy + h / 2 + 6, wz - 0.4, w * 0.4, 2.6, 1.2, BRONZE, 1, 0.12);
      const mull = grand ? [-w / 4, 0, w / 4] : [0];
      for (const mx of mull) box(cx + mx, cy, wz - 1.5, 1.2, h, 0.7, BRONZE, 1, 0.14);
      for (const my of [-h / 6, h / 6]) box(cx, cy + my, wz - 1.5, w, 1.2, 0.7, BRONZE, 1, 0.14);
      box(cx, cy - h / 2 - 3, wz - 0.9, w + 10, 2.4, 3, IVORY, 1, 0.16);
      box(cx, cy + h / 2 + 8.4, wz - 0.9, w + 10, 1.9, 2.4, BRASS, 1, 0.45);
    };
    bay(0, 64, 68, 54, true);
    bay(-58, 16, 52, 48, false);
    bay(58, 16, 52, 48, false);

    // ---- coffered ceiling: beams across on a regular rhythm,
    // pendant lantern row symmetric about centre ----
    box(0, 101, 8, 280, 3, 190, [14, 34, 38], 1, 0.04);
    for (const bz of [-56, -24, 8, 40, 72]) box(0, 98.4, bz, 280, 3.4, 5, WOOD, 1, 0.06);
    for (const bx of [-72, -36, 0, 36, 72]) box(bx, 98.4, 8, 5, 3.4, 190, WOOD, 1, 0.06);
    for (const lx of [-36, 0, 36]) {
      beamL([lx, 99.5, 24], [lx, 90.5, 24], 0.55, BRONZE);
      box(lx, 90.2, 24, 5.2, 1.1, 5.2, BRONZE, 1, 0.15);
      sph(lx, 85.6, 24, 4.4, LANTERN, 1.3);
      box(lx, 80.6, 24, 3.2, 1, 3.2, BRONZE, 1, 0.15);
      disc(gt, P(lx, 85.6, 19.8), scl(A, 9.5), [0, 9.5, 0],
           [255, 200, 114], 0.12, 0.9, 22);
    }
    // faint warm spotlight cones centred on the hero plane
    const c0 = P(0, 6, 0); gt.cone(c0[0], c0[1], c0[2], 42, 90, [255, 222, 170], 22, 0.02, 0.4);
    const c1 = P(-30, 4, -18); gt.cone(c1[0], c1[1], c1[2], 26, 92, [255, 228, 184], 18, 0.015, 0.38);
    const c2 = P(30, 4, -18); gt.cone(c2[0], c2[1], c2[2], 26, 92, [255, 228, 184], 18, 0.015, 0.38);
  }

  function build(H) {
    const M = H.mat;
    // reused geometry pools + dynamic meshes
    const mk = () => { const g = H.geo(); return { g, mesh: H.mesh(g, true) }; };
    const worldOp = mk(), worldTr = mk(), planeOp = mk(), planeTr = mk(),
          trafOp = mk(), trafTr = mk(), cockOp = mk(), cockTr = mk();
    const reset = slot => { const g = slot.g;
      g.pos.length = 0; g.col.length = 0; g.nor.length = 0; g.alp.length = 0; g.emi.length = 0; };
    let lastT = null, propA = 0, trafPropA = 0, ribbonPhase = 0;

    function draw(env) {
      const S = env.S, t = env.t, p = S.plane;
      if (!p) return;
      const dt = lastT === null ? 0 : clamp(t - lastT, 0, 0.05); lastT = t;
      propA += dt * (3 + (p.throttle || 0) * 47);
      ribbonPhase += dt * (p.speed || 0) * 1.12;
      const emisMul = env.phase === "day" ? 0.82 : 1.08;
      const cockpit = env.cockpit || S.camMode === "cockpit";

      // ---- world-space dressing ----
      reset(worldOp); reset(worldTr);
      const garage = S.screen === "garage";
      if (garage) {
        const lv = LP.DATA.planes[S.garageSel || 0];
        buildShowroom(worldOp.g, worldTr.g, p, t, lv.accent);
        H.update(worldOp.mesh, worldOp.g); H.draw(worldOp.mesh, env);
        reset(planeOp); reset(planeTr);
        buildPlaneHero(planeOp.g, planeTr.g, { main: lv.main, accent: lv.accent, shape: lv.shape, t, propA });
        // v27: hero scale + gentle turntable sway; front-quarter camera
        // (game.js) keeps prop, canopy, wing and tail all readable with
        // breathing room from both side panels and the nameplate.
        // v51: hero ~13% larger on the stage (shot 4 read small against
        // the register/walkaround panels, empty floor in front); wing
        // tips still clear both panels, checked on the captured frame.
        const ps = [1.31, 1.16, 1.40, 1.13, 1.16, 1.18][S.garageSel || 0], sway = Math.sin(t * 0.22) * 0.03; // v64 +liner scale
        const model = M.compose(M.tr(p.x, p.y + (ps - 1) * 8, p.z),
                                M.rotY(p.heading - 0.38 + sway), M.sc(ps, ps, ps));
        H.update(planeOp.mesh, planeOp.g); H.draw(planeOp.mesh, env, model);
        H.update(worldTr.mesh, worldTr.g); H.draw(worldTr.mesh, env);
        H.update(planeTr.mesh, planeTr.g); H.draw(planeTr.mesh, env, model);
        return;
      }
      const gates = (S.world && S.world.gates) || [];
      gates.forEach((gate, i) => buildGate(worldOp.g, worldTr.g, gate, i, S, t, env.cam, emisMul));
      ((S.world && S.world.mailTargets) || []).forEach(m =>
        buildMailTarget(worldOp.g, worldTr.g, m, t, env.cam, emisMul));
      (S.pouches || []).forEach(pouch => buildPouch(worldOp.g, worldTr.g, pouch, t));
      buildShadow(worldTr.g, p.x, p.y, p.z, p.heading, env.pal);
      const traf = S.traffic;
      const trafNear = traf && Math.hypot(traf.x - env.cam[0], traf.y - env.cam[1],
                                          traf.z - env.cam[2]) < 4600;
      if (trafNear) buildShadow(worldTr.g, traf.x, traf.y, traf.z, traf.heading, env.pal, 0.92, 0.8);
      buildRibbons(worldTr.g, p, planeBasis(p.heading, p.pitch, p.roll), t, ribbonPhase);
      H.update(worldOp.mesh, worldOp.g); H.draw(worldOp.mesh, env);

      // ---- player plane (skipped in cockpit) / cockpit shell ----
      // translucent sub-meshes deferred until after the world translucent
      // pass, so pillars/shadows behind a prop disc or windshield survive
      const deferred = [];
      if (cockpit) {
        reset(cockOp); reset(cockTr);
        buildCockpit(cockOp.g, cockTr.g, S, t, propA);
        // model columns = camera basis R,U,F + cam position
        const R = env.R, U = env.U, F = env.F, cam = env.cam;
        const cs = 0.64; // shell scaled down: dash in lower third, strip visible
        const model = [R[0]*cs, R[1]*cs, R[2]*cs, 0, U[0]*cs, U[1]*cs, U[2]*cs, 0,
                       F[0]*cs, F[1]*cs, F[2]*cs, 0,
                       cam[0]-U[0]*2.6, cam[1]-U[1]*2.6, cam[2]-U[2]*2.6, 1];
        H.update(cockOp.mesh, cockOp.g); H.draw(cockOp.mesh, env, model);
        deferred.push([cockTr, model]);
      } else {
        reset(planeOp); reset(planeTr);
        // garage preview shows the selected plane's livery; in flight the fitted one
        const livery = LP.DATA.planes[S.screen === "garage" ? (S.garageSel || 0) : (S.planeId || 0)];
        buildPlane(planeOp.g, planeTr.g, { main: livery.main, accent: livery.accent, shape: livery.shape, throttle: p.throttle,
                                           flaps: p.flaps, t, propA });
        const model = M.compose(M.tr(p.x, p.y, p.z), M.rotY(p.heading),
                                M.rotX(-p.pitch), M.rotZ(p.roll));
        H.update(planeOp.mesh, planeOp.g); H.draw(planeOp.mesh, env, model);
        deferred.push([planeTr, model]);
      }

      // ---- traffic mail plane (teal livery) ----
      if (trafNear) {
        trafPropA += dt * (3 + (traf.throttle || 0.6) * 47);
        reset(trafOp); reset(trafTr);
        buildPlane(trafOp.g, trafTr.g, { main: CREAM, accent: TEAL, throttle: traf.throttle,
                                         flaps: false, t: t + 2.7, propA: trafPropA });
        const model = M.compose(M.tr(traf.x, traf.y, traf.z),
                                M.rotY(traf.heading), M.rotX(-(traf.pitch || 0)),
                                M.rotZ(traf.roll || 0), M.sc(0.92, 0.92, 0.92));
        H.update(trafOp.mesh, trafOp.g); H.draw(trafOp.mesh, env, model);
        deferred.push([trafTr, model]);
      }

      // ---- translucent passes last: world (pillars/shadows/ribbons),
      //      then prop discs / windshield nearest the camera ----
      H.update(worldTr.mesh, worldTr.g); H.draw(worldTr.mesh, env);
      for (const [slot, model] of deferred) {
        H.update(slot.mesh, slot.g); H.draw(slot.mesh, env, model);
      }
    }
    return { draw };
  }
  return { build };
})();
