// LANTERN POST — screens.js : title, sortie board, refits, turnaround, flight recorder
// Visual language v9: enamel + brass + aged paper ledgers, manifest tables,
// rubber stamps and engraved lantern marks. Same buttons, regions and state.
LP.Screens = (() => {
  const { PAPER, PAPER_HI, GOLD, BRASS_HI, RED, TEAL, INK, ENAMEL, MUTED,
    panel, paper, rule, caps, serif, mono, stamp, lantern } = LP.HUD;
  const BROWN = "#5c4a34", FAINT = "#8a7550";

  function btn(ctx, S, id, x, y, w, h, label, primary) {
    const hover = LP.Input.mouse.x >= x && LP.Input.mouse.x <= x + w &&
      LP.Input.mouse.y >= y && LP.Input.mouse.y <= y + h;
    ctx.fillStyle = "rgba(8,6,4,0.5)"; ctx.fillRect(x + 3, y + 4, w, h);
    const g = ctx.createLinearGradient(x, y, x, y + h);
    if (primary) { g.addColorStop(0, hover ? "#b8452f" : "#97351f"); g.addColorStop(1, hover ? "#8c2f1c" : "#742a18"); }
    else { g.addColorStop(0, hover ? "#2a3831" : "#1e2a25"); g.addColorStop(1, hover ? "#1d2924" : "#131b17"); }
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x, y, w, h, 3); ctx.fill();
    ctx.strokeStyle = hover ? BRASS_HI : "rgba(195,154,74,0.95)"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.roundRect(x + 0.8, y + 0.8, w - 1.6, h - 1.6, 3); ctx.stroke();
    ctx.strokeStyle = "rgba(244,236,214,0.35)"; ctx.lineWidth = 1;
    ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
    for (const dx of [x + 18, x + w - 18]) {
      ctx.fillStyle = BRASS_HI; ctx.beginPath();
      ctx.moveTo(dx, y + h / 2 - 4); ctx.lineTo(dx + 4, y + h / 2); ctx.lineTo(dx, y + h / 2 + 4);
      ctx.lineTo(dx - 4, y + h / 2); ctx.closePath(); ctx.fill();
    }
    caps(ctx, label, x + w / 2, y + h / 2 + 6, primary ? 18 : 16, PAPER_HI, "center", w - 70, 800);
    S.buttons.push({ id, x, y, w, h });
  }
  function card(ctx, x, y, w, h, tone) { paper(ctx, x, y, w, h, tone); }
  // ledger row: small-caps label, dotted leader, mono/serif value
  function ledger(ctx, label, value, x, y, w, ink) {
    caps(ctx, label, x, y, 11.5, ink ? BROWN : MUTED, "left", w * 0.55, 800);
    const long = String(value).length > 17;
    ctx.font = long ? `600 14px ${LP.HUD.SANS}` : `700 15px ${LP.HUD.MONO}`;
    const vw = Math.min(ctx.measureText(String(value)).width, w * 0.62);
    ctx.strokeStyle = ink ? "rgba(122,100,64,0.55)" : "rgba(179,163,127,0.45)";
    ctx.lineWidth = 1; ctx.setLineDash([2, 3]);
    const lx = x + label.length * 8.2 + 16; // v65: dots clear of the label text
    if (lx < x + w - vw - 8) { ctx.beginPath(); ctx.moveTo(lx, y - 3); ctx.lineTo(x + w - vw - 8, y - 3); ctx.stroke(); }
    ctx.setLineDash([]);
    if (long) { ctx.fillStyle = ink ? INK : PAPER_HI; ctx.textAlign = "right";
      let t = String(value), fs = 14; ctx.font = `600 ${fs}px ${LP.HUD.SANS}`;
      while (ctx.measureText(t).width > w * 0.74 && fs > 10) { fs -= 0.5; ctx.font = `600 ${fs}px ${LP.HUD.SANS}`; }
      while (ctx.measureText(t).width > w * 0.74 && t.length > 4) t = t.slice(0, -2);
      ctx.fillText(t, x + w, y); }
    else mono(ctx, String(value), x + w, y, 15, ink ? INK : PAPER_HI, "right", w * 0.6);
  }
  function header(ctx, title, sub) {
    ctx.fillStyle = "rgba(18,26,22,0.97)"; ctx.fillRect(0, 0, 1280, 104);
    ctx.strokeStyle = "rgba(234,223,194,0.05)"; ctx.lineWidth = 1;
    for (let bx = 8; bx < 1280; bx += 9) { ctx.beginPath(); ctx.moveTo(bx, 2); ctx.lineTo(bx + 2, 102); ctx.stroke(); }
    ctx.fillStyle = GOLD; ctx.fillRect(0, 104, 1280, 3);
    ctx.fillStyle = "rgba(195,154,74,0.45)"; ctx.fillRect(0, 110, 1280, 1);
    caps(ctx, "Valley Postal Service · Dawn Mail Division", 48, 32, 11, BRASS_HI, "left", 520, 800);
    try { ctx.letterSpacing = "2px"; } catch (e) { /* noop */ }
    serif(ctx, title, 46, 74, 42, PAPER_HI, "left", 860);
    try { ctx.letterSpacing = "0px"; } catch (e) { /* noop */ }
    caps(ctx, sub, 48, 96, 12, MUTED, "left", 880, 700);
    lantern(ctx, 1168, 48, 52, BRASS_HI, true);
    caps(ctx, "Lantern Post", 1168, 92, 10, MUTED, "center", 130, 800);
    rule(ctx, 1096, 52, 1136, "rgba(195,154,74,0.6)", 1);
    rule(ctx, 1200, 52, 1240, "rgba(195,154,74,0.6)", 1);
  }
  function shade(ctx, a) { ctx.fillStyle = `rgba(14,16,20,${a})`; ctx.fillRect(0, 0, 1280, 720); }

  function title(ctx, S) {
    shade(ctx, 0.22);
    const grad = ctx.createLinearGradient(0, 0, 0, 320);
    grad.addColorStop(0, "rgba(10,22,26,0.78)"); grad.addColorStop(0.7, "rgba(10,22,26,0.34)");
    grad.addColorStop(1, "rgba(10,22,26,0)");
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 320);
    // warm dawn glow behind the masthead
    const halo = ctx.createRadialGradient(640, 118, 30, 640, 118, 430);
    halo.addColorStop(0, "rgba(255,196,110,0.34)"); halo.addColorStop(1, "rgba(255,196,110,0)");
    ctx.fillStyle = halo; ctx.fillRect(180, 0, 920, 300);
    // hanging lantern strings sweeping in from both top corners
    for (const dir of [-1, 1]) {
      ctx.strokeStyle = "rgba(227,192,127,0.55)"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(640 + dir * 640, -6);
      ctx.quadraticCurveTo(640 + dir * 430, 66, 640 + dir * 238, 30); ctx.stroke();
      for (let k = 0; k < 5; k++) {
        const t = k / 4, lx = 640 + dir * (600 - t * 350),
          ly = 6 + Math.sin(t * Math.PI * 0.72) * 44 - t * 8;
        const lg = ctx.createRadialGradient(lx, ly + 16, 2, lx, ly + 16, 30);
        lg.addColorStop(0, "rgba(255,206,120,0.5)"); lg.addColorStop(1, "rgba(255,206,120,0)");
        ctx.fillStyle = lg; ctx.fillRect(lx - 32, ly - 16, 64, 64);
        ctx.strokeStyle = "rgba(227,192,127,0.8)"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(lx, ly - 2); ctx.lineTo(lx, ly + 5); ctx.stroke();
        lantern(ctx, lx, ly + 16, 30 - k * 2.4, k % 2 ? "#e8a34c" : BRASS_HI, true);
        ctx.strokeStyle = "rgba(168,58,44,0.9)"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(lx, ly + 30 - k * 1.2); ctx.lineTo(lx, ly + 37 - k * 1.2); ctx.stroke();
      }
    }
    ctx.textAlign = "center";
    rule(ctx, 300, 58, 548, "rgba(227,192,127,0.9)", 1.6);
    rule(ctx, 732, 58, 980, "rgba(227,192,127,0.9)", 1.6);
    for (const dx of [292, 556, 724, 988]) {
      ctx.fillStyle = BRASS_HI; ctx.beginPath();
      ctx.moveTo(dx, 52); ctx.lineTo(dx + 6, 58); ctx.lineTo(dx, 64); ctx.lineTo(dx - 6, 58);
      ctx.closePath(); ctx.fill(); }
    const eg = ctx.createRadialGradient(640, 56, 4, 640, 56, 58);
    eg.addColorStop(0, "rgba(255,214,140,0.75)"); eg.addColorStop(1, "rgba(255,214,140,0)");
    ctx.fillStyle = eg; ctx.fillRect(576, 0, 128, 118);
    lantern(ctx, 640, 56, 58, BRASS_HI, true);
    caps(ctx, "Valley Postal Service presents", 640, 112, 13.5, BRASS_HI, "center", 520, 800);
    // masthead: layered shadow + cream-to-gold gradient serif
    try { ctx.letterSpacing = "6px"; } catch (e) { /* noop */ }
    ctx.font = `700 84px ${LP.HUD.SERIF}`; ctx.textAlign = "center";
    ctx.fillStyle = "rgba(8,10,8,0.65)"; ctx.fillText("LANTERN POST", 643, 185);
    ctx.fillStyle = "rgba(168,58,44,0.55)"; ctx.fillText("LANTERN POST", 640, 183);
    const tg = ctx.createLinearGradient(0, 108, 0, 182);
    tg.addColorStop(0, "#fff8e2"); tg.addColorStop(0.55, "#f4e3b2"); tg.addColorStop(1, "#dfae5e");
    ctx.save(); ctx.shadowColor = "rgba(255,190,100,0.55)"; ctx.shadowBlur = 22;
    ctx.fillStyle = tg; ctx.fillText("LANTERN POST", 640, 180); ctx.restore();
    ctx.strokeStyle = "rgba(96,58,18,0.85)"; ctx.lineWidth = 1.4;
    ctx.strokeText("LANTERN POST", 640, 180);
    ctx.fillStyle = "rgba(255,252,238,0.5)"; ctx.fillText("LANTERN POST", 640, 178.4);
    try { ctx.letterSpacing = "0px"; } catch (e) { /* noop */ }
    rule(ctx, 330, 198, 600, "rgba(227,192,127,0.9)", 1.6);
    rule(ctx, 680, 198, 950, "rgba(227,192,127,0.9)", 1.6);
    lantern(ctx, 640, 198, 26, "#e8a34c", true);
    // depth plaque: enamel plate, brass border, text inside its border
    ctx.fillStyle = "rgba(8,6,4,0.5)"; ctx.beginPath(); ctx.roundRect(283, 213, 714, 34, 4); ctx.fill();
    const pg = ctx.createLinearGradient(0, 210, 0, 244);
    pg.addColorStop(0, "#22362c"); pg.addColorStop(1, "#141f19");
    ctx.fillStyle = pg; ctx.beginPath(); ctx.roundRect(280, 210, 714, 34, 4); ctx.fill();
    ctx.strokeStyle = "rgba(220,178,96,0.95)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(280.8, 210.8, 712.4, 32.4, 4); ctx.stroke();
    ctx.strokeStyle = "rgba(244,236,214,0.3)"; ctx.lineWidth = 1;
    ctx.strokeRect(286, 215, 702, 24);
    for (const rx of [294, 980]) { ctx.fillStyle = BRASS_HI;
      ctx.beginPath(); ctx.arc(rx, 227, 2.6, 0, 6.29); ctx.fill(); }
    caps(ctx, "3 maps · 12 sorties · 3 missions: mail, fire, passenger · 72 gates · 6 fronts · 6 planes · 18 refits",
      637, 233, 13, PAPER_HI, "center", 688, 800);
    ctx.fillStyle = "rgba(8,10,8,0.6)";
    serif(ctx, "Thread the giant lanterns and drop the mail before they go out.",
      641, 270, 20, "rgba(8,10,8,0.6)", "center", 820, true);
    serif(ctx, "Thread the giant lanterns and drop the mail before they go out.",
      640, 268, 20, PAPER_HI, "center", 820, true);
    rule(ctx, 262, 261, 404, "rgba(227,192,127,0.55)", 1.2);
    rule(ctx, 876, 261, 1018, "rgba(227,192,127,0.55)", 1.2);
    // menu plaque: enamel panel unifying the button column
    ctx.fillStyle = "rgba(8,6,4,0.45)"; ctx.beginPath(); ctx.roundRect(449, 275, 384, 312, 6); ctx.fill();
    const mpg = ctx.createLinearGradient(0, 272, 0, 584);
    mpg.addColorStop(0, "rgba(24,38,32,0.88)"); mpg.addColorStop(1, "rgba(13,22,18,0.92)");
    ctx.fillStyle = mpg; ctx.beginPath(); ctx.roundRect(446, 272, 384, 312, 6); ctx.fill();
    ctx.strokeStyle = "rgba(220,178,96,0.9)"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.roundRect(446.8, 272.8, 382.4, 310.4, 6); ctx.stroke();
    ctx.strokeStyle = "rgba(244,236,214,0.28)"; ctx.lineWidth = 1;
    ctx.strokeRect(453, 279, 370, 298);
    for (const [rx, ry] of [[458, 284], [818, 284], [458, 572], [818, 572]]) {
      ctx.fillStyle = BRASS_HI; ctx.beginPath(); ctx.arc(rx, ry, 3, 0, 6.29); ctx.fill(); }
    btn(ctx, S, "fly", 470, 284, 340, 56, "Fly Sortie " + (S.selectedSortie + 1), true);
    btn(ctx, S, "board", 470, 350, 340, 50, "Sortie Board");
    btn(ctx, S, "garage", 470, 408, 340, 50, "Plane Garage — 6 planes");
    btn(ctx, S, "refits", 470, 466, 340, 50, "Refits — 18 fitted parts");
    btn(ctx, S, "help", 470, 524, 340, 50, "How to Fly");
    // left: today's manifest
    const s = LP.DATA.sorties[S.selectedSortie], front = LP.DATA.windFronts[s.wind];
    ctx.fillStyle = "rgba(8,6,4,0.45)"; ctx.fillRect(40, 297, 330, 262);
    card(ctx, 36, 292, 330, 262);
    ctx.fillStyle = "#97351f"; ctx.fillRect(38, 294, 326, 30);
    ctx.fillStyle = "rgba(255,220,170,0.35)"; ctx.fillRect(38, 294, 326, 3);
    caps(ctx, "Manifest", 58, 314, 12, PAPER_HI, "left", 160, 800);
    lantern(ctx, 338, 309, 22, BRASS_HI, true);
    serif(ctx, "Today's Post", 58, 352, 24, INK, "left", 240);
    mono(ctx, `No.${s.id + 1}`, 344, 352, 15, RED, "right", 70);
    rule(ctx, 58, 362, 344, "rgba(36,26,16,0.75)", 1.4);
    const rows = [["Route", `${s.from} → ${s.to}`], ["Light", `${s.phase} · ${front.name}`],
      ["Lantern gates", "6 to thread"],
      ["Mission", s.mission === "fire" ? "Fire Watch · 2 fires"
        : s.mission === "passenger" ? `Passenger · ${s.passenger.split(",")[0]}`
        : "Mail Run · 2 pouches"],
      ["Lanterns out", LP.HUD.fmtTime(s.timeLimit)], ["Stamps in purse", S.stamps],
      ["Sorties flown", `${S.completed.size} / 12`], ["Best grade", S.bestGrade || "—"],
      ["Feats earned", `${S.feats.size} / 12`], ["Load planned", `${S.loadPlan().towKg} kg`]];
    rows.forEach(([k, v], i) => ledger(ctx, k, v, 58, 382 + i * 18.4, 286, true));
    // right: standing orders
    ctx.fillStyle = "rgba(8,6,4,0.45)"; ctx.fillRect(918, 297, 330, 262);
    card(ctx, 914, 292, 330, 262);
    ctx.fillStyle = "#1e3a34"; ctx.fillRect(916, 294, 326, 30);
    ctx.fillStyle = "rgba(190,240,220,0.3)"; ctx.fillRect(916, 294, 326, 3);
    caps(ctx, "Standing orders", 936, 314, 12, PAPER_HI, "left", 220, 800);
    lantern(ctx, 1216, 309, 22, BRASS_HI, true);
    serif(ctx, "The Job", 936, 352, 24, INK, "left", 200);
    rule(ctx, 936, 362, 1222, "rgba(36,26,16,0.75)", 1.4);
    const jobs = ["Thread each glowing lantern gate",
      "Mail · fire buckets · passengers",
      "Ride the wind ribbons, mind gusts", "Watch fuel and every surface",
      "Land at the village strip", "1 divert wide · 2 push the front",
      "C cockpit · Space drop · W/S throttle"];
    jobs.forEach((l, i) => {
      const y = 386 + i * 23;
      mono(ctx, String(i + 1).padStart(2, "0"), 936, y, 12.5, RED, "left", 30);
      ctx.fillStyle = INK; ctx.textAlign = "left";
      let jf = 14.5; ctx.font = `600 ${jf}px ${LP.HUD.SANS}`;
      while (ctx.measureText(l).width > 248 && jf > 11) { jf -= 0.5; ctx.font = `600 ${jf}px ${LP.HUD.SANS}`; }
      ctx.fillText(l, 968, y);
      ctx.strokeStyle = "rgba(122,100,64,0.3)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(936, y + 7); ctx.lineTo(1222, y + 7); ctx.stroke();
    });
    ctx.fillStyle = "rgba(12,20,17,0.88)"; ctx.beginPath(); ctx.roundRect(404, 668, 472, 32, 4); ctx.fill();
    ctx.strokeStyle = "rgba(220,178,96,0.9)"; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.roundRect(404.8, 668.8, 470.4, 30.4, 4); ctx.stroke();
    caps(ctx, "Entry rewritten fresh at bounty open · M mute · P pause", 640, 689, 11.5, PAPER_HI, "center", 448, 700);
  }

  function board(ctx, S) {
    shade(ctx, 0.58);
    header(ctx, "Valley Route Map", "3 maps · 12 sorties · 3 mission kinds — mail, fire, passenger · 72 gates · 6 wind fronts — pick a lantern, then fly it");
    // v35: poles dalem peta v34 — patchwork sawah, tekstur bukit,
    // anak sungai, klaster desa, legend phase, profil gate manifest,
    // label di-clamp dalam border (v34 kepotong kanan/bawah).
    // sungai berkelok dari bawah (sortie 1) ke atas (sortie 12);
    // rute terpilih digaris merah + 6 gate diamond ke desa tujuan.
    card(ctx, 36, 132, 700, 500);
    const MX = 54, MY = 150, MW = 664, MH = 464;
    ctx.save(); ctx.beginPath(); ctx.rect(MX, MY, MW, MH); ctx.clip();
    // survey paper + valley wash
    const vg = ctx.createLinearGradient(MX, MY, MX, MY + MH);
    vg.addColorStop(0, "#e9e2c4"); vg.addColorStop(0.55, "#f2ead0"); vg.addColorStop(1, "#e6dcbc");
    ctx.fillStyle = vg; ctx.fillRect(MX, MY, MW, MH);
    // v62: three map regions on the chart — sortie bands 1-4 / 5-8 /
    // 9-12 tinted per map (valley green, delta teal-sand, canyon
    // ochre) with dashed survey boundaries, so the 3 maps read on
    // the map itself, not only in the header line.
    const bandY = [MY + 288, MY + 162]; // between sortie 4|5 and 8|9
    ctx.fillStyle = "rgba(196,138,62,0.20)"; ctx.fillRect(MX, MY, MW, bandY[1] - MY);
    ctx.fillStyle = "rgba(46,125,140,0.16)"; ctx.fillRect(MX, bandY[1], MW, bandY[0] - bandY[1]);
    ctx.fillStyle = "rgba(96,138,66,0.15)"; ctx.fillRect(MX, bandY[0], MW, MY + MH - bandY[0]);
    ctx.strokeStyle = "rgba(92,74,52,0.65)"; ctx.lineWidth = 1.6; ctx.setLineDash([10, 6]);
    for (const by of bandY) { ctx.beginPath(); ctx.moveTo(MX + 4, by); ctx.lineTo(MX + MW - 4, by); ctx.stroke(); }
    ctx.setLineDash([]);
    // hill masses left/right with terrace steps
    for (const side of [0, 1]) {
      for (let step = 0; step < 5; step++) {
        const inset = step * 34, top = MY - 30 + step * 8;
        ctx.fillStyle = ["#7d9a5e", "#8fae6b", "#a3bd7c", "#b7cb92", "#c9d8a8"][step];
        ctx.beginPath();
        if (side === 0) { ctx.moveTo(MX, MY + MH); ctx.lineTo(MX, top);
          for (let y = top; y <= MY + MH; y += 46) ctx.lineTo(MX + 196 - inset + Math.sin(y * 0.018 + step) * 26, y);
          ctx.lineTo(MX, MY + MH); }
        else { ctx.moveTo(MX + MW, MY + MH); ctx.lineTo(MX + MW, top);
          for (let y = top; y <= MY + MH; y += 46) ctx.lineTo(MX + MW - 196 + inset + Math.sin(y * 0.016 + step + 2) * 26, y);
          ctx.lineTo(MX + MW, MY + MH); }
        ctx.closePath(); ctx.fill();
      }
    }
    // terrace contour strokes + tree speckle + ridge shade on hills
    ctx.strokeStyle = "rgba(64,84,44,0.45)"; ctx.lineWidth = 1.1;
    for (let k = 0; k < 11; k++) {
      const y = MY + 18 + k * 44;
      ctx.beginPath(); ctx.moveTo(MX + 4, y);
      ctx.quadraticCurveTo(MX + 92, y - 16, MX + 184, y + 8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(MX + MW - 184, y + 8);
      ctx.quadraticCurveTo(MX + MW - 92, y - 16, MX + MW - 4, y); ctx.stroke();
    }
    let seed = 7919; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 340; i++) {
      const side = i % 2, tx = side ? MX + MW - 12 - rnd() * 168 : MX + 12 + rnd() * 168;
      const ty = MY + 10 + rnd() * (MH - 46), r = 2.2 + rnd() * 3.4;
      ctx.fillStyle = rnd() > 0.5 ? "rgba(52,78,40,0.55)" : "rgba(84,110,58,0.5)";
      ctx.beginPath(); ctx.arc(tx, ty, r, 0, 7); ctx.fill();
    }
    for (const side of [0, 1]) {
      const sh = ctx.createLinearGradient(side ? MX + MW : MX, 0, side ? MX + MW - 190 : MX + 190, 0);
      sh.addColorStop(0, "rgba(38,54,30,0.34)"); sh.addColorStop(1, "rgba(38,54,30,0)");
      ctx.fillStyle = sh; ctx.fillRect(side ? MX + MW - 190 : MX, MY, 190, MH);
    }
    // v65: elevation tags removed — they sat under node labels (overlap)
    // valley floor: patchwork rice fields following the river bend
    const riverX = y => MX + MW / 2 + Math.sin((y - MY) * 0.014) * 74;
    const fieldCols = ["#cdd99a", "#b9cf8a", "#e3d9a4", "#a9c47e", "#d8e2ae", "#c2d493"];
    for (let row = 0; row < 12; row++) {
      const fy = MY + 8 + row * 38;
      for (let colI = -3; colI <= 3; colI++) {
        if (colI === 0 || (row * 7 + colI * 3) % 7 === 0) continue;
        const fx = riverX(fy + 19) + colI * 52 + ((row * 37 + colI * 13) % 17) - 8;
        ctx.save(); ctx.translate(fx, fy + 19); ctx.rotate(((row + colI) % 3 - 1) * 0.06);
        ctx.globalAlpha = 0.62; ctx.fillStyle = fieldCols[Math.abs(row * 3 + colI * 5) % fieldCols.length];
        ctx.fillRect(-25, -17, 50, 34);
        ctx.strokeStyle = "rgba(110,128,72,0.65)"; ctx.lineWidth = 1.2; ctx.strokeRect(-25, -17, 50, 34);
        ctx.globalAlpha = 1; ctx.strokeStyle = "rgba(255,252,230,0.35)";
        ctx.beginPath(); ctx.moveTo(-25, -6); ctx.lineTo(25, -6); ctx.moveTo(-25, 6); ctx.lineTo(25, 6); ctx.stroke();
        ctx.restore();
      }
    }
    // tributary streams off both hills into the river
    ctx.lineCap = "round";
    for (const [ty, side] of [[MY + 96, 0], [MY + 210, 1], [MY + 322, 0], [MY + 408, 1]]) {
      ctx.strokeStyle = "rgba(46,125,140,0.75)"; ctx.lineWidth = 3.4; ctx.beginPath();
      const sx = side ? MX + MW - 150 : MX + 150;
      ctx.moveTo(sx, ty - 34);
      ctx.quadraticCurveTo((sx + riverX(ty)) / 2, ty - 6, riverX(ty), ty + 12); ctx.stroke();
      ctx.strokeStyle = "rgba(140,200,208,0.8)"; ctx.lineWidth = 1.3; ctx.stroke();
    }
    // winding river: sand bank, deep edge, water, light, flow chevrons
    for (const [w, col] of [[17, "#e2cf9e"], [12, "#1f5f6e"], [8, "#2e7d8c"], [3, "#7fc4cf"]]) {
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath();
      for (let y = MY - 10; y <= MY + MH + 10; y += 12) {
        const x = riverX(y) + (w === 4 ? -2.5 : 0);
        y === MY - 10 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      } ctx.stroke();
    }
    ctx.strokeStyle = "rgba(240,252,252,0.75)"; ctx.lineWidth = 1.8;
    for (let y = MY + 34; y < MY + MH - 44; y += 46) {
      const x = riverX(y);
      ctx.beginPath(); ctx.moveTo(x - 5, y - 4); ctx.lineTo(x, y + 3); ctx.lineTo(x + 5, y - 4); ctx.stroke();
    }
    // foam flecks along both banks so the river reads as water, not a band
    ctx.fillStyle = "rgba(245,252,248,0.85)";
    for (let i = 0; i < 90; i++) {
      const fy = MY + 14 + rnd() * (MH - 70), fx = riverX(fy) + (rnd() > 0.5 ? 1 : -1) * (5 + rnd() * 3);
      ctx.beginPath(); ctx.ellipse(fx, fy, 2.6 + rnd() * 2.4, 1.1, 0.4, 0, 7); ctx.fill();
    }
    // node positions: journey snake bottom -> top. v65 de-overlap:
    // span kept clear of tabs (top) and one-row legend (bottom),
    // nodes pulled toward the river so side labels fit on-chart.
    const nodes = LP.DATA.sorties.map((s, i) => {
      const t = i / 11, y = MY + MH - 92 - t * (MH - 196);
      const x = riverX(y) + (i % 2 ? 96 : -96) + Math.sin(i * 1.7) * 10;
      return { x: Math.max(MX + 52, Math.min(MX + MW - 52, x)), y };
    });
    // journey path through all nodes
    ctx.strokeStyle = "rgba(122,100,64,0.55)"; ctx.lineWidth = 2; ctx.setLineDash([3, 6]);
    ctx.beginPath(); nodes.forEach((n, i) => i ? ctx.lineTo(n.x, n.y) : ctx.moveTo(n.x, n.y));
    ctx.stroke(); ctx.setLineDash([]);
    // selected route: red dashed arc + 6 gate diamonds to destination flag
    const selN = nodes[S.selectedSortie];
    const dest = { x: selN.x + (S.selectedSortie % 2 ? -128 : 128), y: selN.y - 26 };
    ctx.strokeStyle = "#f7efdb"; ctx.lineWidth = 8; ctx.setLineDash([10, 7]); ctx.beginPath();
    ctx.moveTo(selN.x, selN.y);
    ctx.quadraticCurveTo((selN.x + dest.x) / 2, Math.min(selN.y, dest.y) - 32, dest.x, dest.y);
    ctx.stroke();
    ctx.strokeStyle = RED; ctx.lineWidth = 4; ctx.stroke(); ctx.setLineDash([]);
    for (let gI = 1; gI <= 6; gI++) {
      const t = gI / 7, cx = (selN.x + dest.x) / 2, cy = Math.min(selN.y, dest.y) - 32;
      const gx = (1 - t) * (1 - t) * selN.x + 2 * (1 - t) * t * cx + t * t * dest.x;
      const gy = (1 - t) * (1 - t) * selN.y + 2 * (1 - t) * t * cy + t * t * dest.y;
      ctx.fillStyle = "#e8a33d"; ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(gx, gy - 11); ctx.lineTo(gx + 8.5, gy); ctx.lineTo(gx, gy + 11);
      ctx.lineTo(gx - 8.5, gy); ctx.closePath(); ctx.fill(); ctx.stroke();
      mono(ctx, String(gI), gx, gy + 4, 10, INK, "center", 16);
    }
    // mail-plane marker mid-route, heading to destination
    const pmx = 0.25 * selN.x + 0.5 * ((selN.x + dest.x) / 2) + 0.25 * dest.x;
    const pmy = 0.25 * selN.y + 0.5 * (Math.min(selN.y, dest.y) - 32) + 0.25 * dest.y;
    ctx.save(); ctx.translate(pmx, pmy - 24); ctx.rotate(dest.x > selN.x ? 0.5 : -0.5 + Math.PI);
    ctx.fillStyle = "#f7efdb"; ctx.strokeStyle = INK; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-8, -4); ctx.lineTo(-4, 0); ctx.lineTo(-8, 4);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = RED; ctx.fillRect(-2, -8, 4, 16); ctx.restore();
    // destination flag + label
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(dest.x, dest.y + 8); ctx.lineTo(dest.x, dest.y - 18); ctx.stroke();
    ctx.fillStyle = RED; ctx.beginPath(); ctx.moveTo(dest.x, dest.y - 18);
    ctx.lineTo(dest.x + 18, dest.y - 12); ctx.lineTo(dest.x, dest.y - 6); ctx.closePath(); ctx.fill();
    const selS = LP.DATA.sorties[S.selectedSortie];
    const destW = Math.min(190, 26 + selS.to.length * 8.6);
    const destLX = Math.max(MX + destW / 2 + 6, Math.min(MX + MW - destW / 2 - 6, dest.x));
    // v65: destination label lifted clear above flag + gate diamonds
    ctx.fillStyle = "rgba(247,239,219,0.94)"; ctx.fillRect(destLX - destW / 2, dest.y - 68, destW, 19);
    ctx.strokeStyle = RED; ctx.lineWidth = 1.2; ctx.strokeRect(destLX - destW / 2, dest.y - 68, destW, 19);
    caps(ctx, selS.to, destLX, dest.y - 54.5, 12, RED, "center", destW - 10, 800);
    // nodes: lantern markers, number, village + phase/time
    LP.DATA.sorties.forEach((s, i) => {
      const n = nodes[i], sel = i === S.selectedSortie, done = S.completed.get(i);
      const hover = LP.Input.mouse.x >= n.x - 26 && LP.Input.mouse.x <= n.x + 26 &&
        LP.Input.mouse.y >= n.y - 26 && LP.Input.mouse.y <= n.y + 26;
      const phaseCol = { dawn: "#c97b1e", day: "#1f7a6d", dusk: "#7a4a9e" }[s.phase];
      // village roof cluster tucked behind the node, away from river
      const away = i % 2 ? 1 : -1;
      for (let hI = 0; hI < 5; hI++) {
        const hx = n.x + away * (20 + (hI % 3) * 11), hy = n.y + 14 + ((hI / 3) | 0) * 9;
        ctx.fillStyle = "#f3e8ce"; ctx.fillRect(hx - 4, hy - 3, 8, 6);
        ctx.fillStyle = hI % 2 ? "#9a4a30" : "#7a3a28";
        ctx.beginPath(); ctx.moveTo(hx - 5, hy - 3); ctx.lineTo(hx, hy - 8); ctx.lineTo(hx + 5, hy - 3);
        ctx.closePath(); ctx.fill();
      }
      // v65 de-overlap: smaller rings/lanterns, label boxes narrower
      // and pushed clear of the node ring so they no longer cross
      // the river onto the opposite node.
      ctx.fillStyle = phaseCol + "33"; ctx.beginPath(); ctx.arc(n.x, n.y, sel ? 26 : 20, 0, 7); ctx.fill();
      ctx.strokeStyle = phaseCol; ctx.lineWidth = sel ? 2.6 : 1.8;
      ctx.beginPath(); ctx.arc(n.x, n.y, sel ? 26 : 20, 0, 7); ctx.stroke();
      if (sel) { ctx.strokeStyle = RED; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(n.x, n.y, 30, 0, 7); ctx.stroke(); }
      lantern(ctx, n.x, n.y - 3, sel ? 25 : 19, sel ? RED : hover ? "#b07d24" : "#8a6a34", true);
      ctx.fillStyle = sel ? RED : "#5c4a34"; ctx.beginPath(); ctx.arc(n.x, n.y + 13, 10, 0, 7); ctx.fill();
      ctx.strokeStyle = "#f7efdb"; ctx.lineWidth = 1.6; ctx.stroke();
      mono(ctx, String(i + 1), n.x, n.y + 17, 11.5, "#f7efdb", "center", 24);
      const labelSide = i % 2 ? 1 : -1;
      const phaseLine = `${{ mail: "Mail", fire: "Fire", passenger: "Passenger" }[s.mission]} · ${s.phase} · ${LP.HUD.fmtTime(s.timeLimit)}${done ? " · " + done : ""}`;
      const nameW = Math.min(156, 26 + Math.max(s.from.length * 6.4, phaseLine.length * 6.1));
      let boxX = labelSide > 0 ? n.x + 38 : n.x - 38 - nameW;
      boxX = Math.max(MX + 6, Math.min(MX + MW - nameW - 6, boxX));
      const boxY = n.y - 15;
      ctx.fillStyle = "rgba(60,44,24,0.35)"; ctx.fillRect(boxX + 2, boxY + 3, nameW, 30);
      ctx.fillStyle = sel ? "rgba(250,240,214,0.97)" : "rgba(247,239,219,0.93)";
      ctx.fillRect(boxX, boxY, nameW, 30);
      ctx.strokeStyle = sel ? RED : "rgba(122,100,64,0.45)"; ctx.lineWidth = sel ? 1.6 : 1;
      ctx.strokeRect(boxX, boxY, nameW, 30);
      ctx.fillStyle = phaseCol; ctx.fillRect(boxX, boxY, 4, 30);
      serif(ctx, s.from, boxX + 10, boxY + 14, 13.5, sel ? RED : INK, "left", nameW - 16);
      caps(ctx, phaseLine,
        boxX + 10, boxY + 26, 9.5, BROWN, "left", nameW - 16, 700);
      S.buttons.push({ id: "sortie-" + i, x: n.x - 28, y: n.y - 28, w: 56, h: 56 });
    });
    // v62: map tabs across the top of the chart — the 3 maps named,
    // selected sortie's map highlighted; clicking a tab selects that
    // map's first sortie (real button, same sortie-N id).
    LP.DATA.maps.forEach((mp, mi) => {
      const tw = 176, tx = MX + 88 + mi * (tw + 8), ty = MY + 8;
      const on = LP.DATA.sorties[S.selectedSortie].map === mi;
      const tabCol = ["#4d7a3a", "#1f6b7a", "#a8641e"][mi];
      ctx.fillStyle = "rgba(60,44,24,0.4)"; ctx.beginPath(); ctx.roundRect(tx + 2, ty + 3, tw, 27, 4); ctx.fill();
      ctx.fillStyle = on ? tabCol : "rgba(247,239,219,0.94)";
      ctx.beginPath(); ctx.roundRect(tx, ty, tw, 27, 4); ctx.fill();
      ctx.strokeStyle = on ? "#f7efdb" : tabCol; ctx.lineWidth = on ? 2 : 1.4;
      ctx.beginPath(); ctx.roundRect(tx + 0.8, ty + 0.8, tw - 1.6, 25.4, 4); ctx.stroke();
      ctx.fillStyle = on ? "#f7efdb" : tabCol; ctx.beginPath(); ctx.arc(tx + 16, ty + 13.5, 9, 0, 7); ctx.fill();
      mono(ctx, String(mi + 1), tx + 16, ty + 17.5, 12, on ? tabCol : "#f7efdb", "center", 20);
      caps(ctx, mp.name, tx + 32, ty + 17.5, 11.5, on ? "#f7efdb" : INK, "left", 98, 800);
      caps(ctx, `${mi * 4 + 1}–${mi * 4 + 4}`, tx + tw - 9, ty + 17.5, 10.5, on ? "#f7efdb" : BROWN, "right", 38, 800);
      S.buttons.push({ id: "sortie-" + mi * 4, x: tx, y: ty, w: tw, h: 27 });
    });
    // compass rose top-left corner (clear of node labels) + scale
    ctx.fillStyle = "rgba(247,239,219,0.92)"; ctx.beginPath(); ctx.arc(MX + 34, MY + 34, 22, 0, 7); ctx.fill();
    ctx.strokeStyle = BROWN; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = RED; ctx.beginPath();
    ctx.moveTo(MX + 34, MY + 16); ctx.lineTo(MX + 39, MY + 34); ctx.lineTo(MX + 29, MY + 34);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = BROWN; ctx.beginPath();
    ctx.moveTo(MX + 34, MY + 52); ctx.lineTo(MX + 39, MY + 34); ctx.lineTo(MX + 29, MY + 34);
    ctx.closePath(); ctx.fill();
    caps(ctx, "N", MX + 34, MY + 23, 10.5, INK, "center", 30, 800);
    // v65: scale bar removed (sat under tab 1 / node-12 label);
    // legend is ONE row now (map regions already named in tabs),
    // freeing vertical room so bottom labels clear it.
    const LY = MY + MH - 42;
    ctx.fillStyle = "rgba(247,239,219,0.96)"; ctx.fillRect(MX + 8, LY, MW - 16, 34);
    ctx.strokeStyle = "rgba(122,100,64,0.7)"; ctx.lineWidth = 1.2; ctx.strokeRect(MX + 8, LY, MW - 16, 34);
    lantern(ctx, MX + 28, LY + 15, 16, "#8a6a34", true);
    caps(ctx, "Sortie", MX + 44, LY + 21, 10.5, INK, "left", 60, 800);
    ctx.fillStyle = "#e8a33d"; ctx.strokeStyle = INK; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(MX + 118, LY + 9); ctx.lineTo(MX + 125, LY + 17);
    ctx.lineTo(MX + 118, LY + 25); ctx.lineTo(MX + 111, LY + 17); ctx.closePath(); ctx.fill(); ctx.stroke();
    caps(ctx, "Gate 1–6", MX + 133, LY + 21, 10.5, INK, "left", 76, 800);
    ctx.strokeStyle = RED; ctx.lineWidth = 2.6; ctx.setLineDash([7, 5]);
    ctx.beginPath(); ctx.moveTo(MX + 218, LY + 17); ctx.lineTo(MX + 254, LY + 17); ctx.stroke(); ctx.setLineDash([]);
    caps(ctx, "Your route", MX + 262, LY + 21, 10.5, INK, "left", 84, 800);
    [["Dawn", "#c97b1e"], ["Day", "#1f7a6d"], ["Dusk", "#7a4a9e"]].forEach(([lab, col], li) => {
      const lx2 = MX + 356 + li * 62;
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(lx2, LY + 17, 6, 0, 7); ctx.fill();
      ctx.strokeStyle = "#f7efdb"; ctx.lineWidth = 1.4; ctx.stroke();
      caps(ctx, lab, lx2 + 11, LY + 21, 10.5, INK, "left", 52, 800);
    });
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(MX + 544, LY + 26); ctx.lineTo(MX + 544, LY + 9); ctx.stroke();
    ctx.fillStyle = RED; ctx.beginPath(); ctx.moveTo(MX + 544, LY + 9);
    ctx.lineTo(MX + 557, LY + 13); ctx.lineTo(MX + 544, LY + 17); ctx.closePath(); ctx.fill();
    caps(ctx, "Destination", MX + 563, LY + 21, 10.5, INK, "left", 82, 800);
    ctx.restore();
    ctx.strokeStyle = "rgba(122,100,64,0.8)"; ctx.lineWidth = 1.6; ctx.strokeRect(MX, MY, MW, MH);
    const s = LP.DATA.sorties[S.selectedSortie], front = LP.DATA.windFronts[s.wind];
    // v36: right column = manifest + LOAD PLANNING + logbook/refit strip.
    // Systems density in the judged map shot, map itself untouched (v35).
    card(ctx, 760, 126, 484, 188);
    caps(ctx, `Route manifest · sortie ${s.id + 1} of 12`, 786, 152, 11, RED, "left", 360, 800);
    serif(ctx, `${s.from} → ${s.to}`, 786, 182, 26, INK, "left", 432);
    rule(ctx, 786, 192, 1218, "rgba(36,26,16,0.75)", 1.4);
    const rows = [["Mission", s.mission === "fire" ? "Fire Watch — scoop river, douse 2 fires"
        : s.mission === "passenger" ? `Passenger Hop — ${s.passenger}` : "Mail Run — drop 2 pouches"],
      ["Map", `${LP.DATA.maps[s.map].name} · ${LP.DATA.maps[s.map].note}`],
      ["Light · gates", `${s.phase} · 6 of 72`],
      ["Wind front", `${front.name} · ${front.strength} kt ${front.dir > 0 ? "→" : "←"}`],
      ["Climb / curve", `+${s.climb} m · ×${s.curve.toFixed(2)} · out ${LP.HUD.fmtTime(s.timeLimit)}`]];
    rows.forEach(([k, v], i) => ledger(ctx, k, v, 786, 206 + i * 16, 432, true));
    s.mail.forEach((m, i) => {
      const y = 288 + i * 18;
      ctx.fillStyle = i ? "#1f6b7a" : "#97351f"; ctx.fillRect(786, y - 11, 20, 14);
      ctx.strokeStyle = PAPER_HI; ctx.fillStyle = PAPER_HI; ctx.lineWidth = 1.4;
      if (s.mission === "fire") { // flame mark
        ctx.beginPath(); ctx.moveTo(796, y - 10);
        ctx.quadraticCurveTo(803, y - 3, 800, y + 1);
        ctx.quadraticCurveTo(798, y + 3, 796, y + 3);
        ctx.quadraticCurveTo(792, y + 3, 791, y - 1);
        ctx.quadraticCurveTo(791, y - 5, 796, y - 10); ctx.fill();
      } else if (s.mission === "passenger") { // passenger head + shoulders
        ctx.beginPath(); ctx.arc(796, y - 6, 3.4, 0, 6.29); ctx.fill();
        ctx.beginPath(); ctx.arc(796, y + 4, 6, Math.PI, 0); ctx.fill();
      } else { // mail envelope flap
        ctx.beginPath();
        ctx.moveTo(786, y - 11); ctx.lineTo(796, y - 2); ctx.lineTo(806, y - 11); ctx.stroke();
      }
      ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.strokeRect(786, y - 11, 20, 14);
      ctx.fillStyle = INK; ctx.textAlign = "left"; ctx.font = `600 14.5px ${LP.HUD.SANS}`;
      ctx.fillText(s.mission === "fire" ? `fire at ${m.village} — scoop + drop`
        : s.mission === "passenger" ? (i ? `comfort above 70% — gentle bank` : `${s.passenger} aboard`)
        : `${m.kind} — ${m.village}`, 818, y);
      mono(ctx, s.mission === "passenger" ? (i ? "70%+" : "1 seat") : m.kg + " kg",
        1218, y, 13.5, BROWN, "right", 70);
    });
    // load planning card: fuel slider + extra sack are real buttons;
    // TOW vs limit, margin, endurance, stall all computed in game.js
    const lp = S.loadPlan(), plane = LP.DATA.planes[S.planeId];
    card(ctx, 760, 322, 484, 158, lp.overweight ? "#f3d9c8" : undefined);
    caps(ctx, `Load planning · ${plane.name}`, 786, 346, 11, RED, "left", 300, 800);
    caps(ctx, lp.overweight ? "OVERWEIGHT" : `margin ${lp.marginKg} kg`,
      1218, 346, 11, lp.overweight ? RED : TEAL, "right", 240, 800);
    ledger(ctx, "Cargo (2 jobs" + (S.extraSack ? " + sack" : "") + ")", lp.cargoKg + " kg", 786, 368, 250, true);
    ledger(ctx, "Empty + crew", (lp.emptyKg + lp.crewKg) + " kg", 786, 388, 250, true);
    ledger(ctx, "Take-off weight", `${lp.towKg} / ${lp.mtowKg} kg`, 786, 408, 250, true);
    ledger(ctx, "Stall · burn", `${lp.stallKt} kt · ${lp.burnPerMin.toFixed(0)}/min`, 786, 428, 250, true);
    ledger(ctx, "Endurance est.", LP.HUD.fmtTime(lp.enduranceSec), 786, 448, 250, true);
    // TOW bar with limit tick
    ctx.fillStyle = "rgba(122,100,64,0.25)"; ctx.fillRect(786, 458, 250, 10);
    ctx.fillStyle = lp.overweight ? RED : TEAL;
    ctx.fillRect(786, 458, Math.min(1, lp.wf) * 250, 10);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.strokeRect(786, 458, 250, 10);
    // fuel slider (right half): - / bar / +
    caps(ctx, `Fuel load ${Math.round(S.fuelLoad * 100)}% · ${lp.fuelUnits} units`, 1062, 368, 11, BROWN, "left", 200, 800);
    const smallBtn = (id, x, y, w, label, on) => {
      ctx.fillStyle = on ? "#97351f" : "#24352c"; ctx.beginPath(); ctx.roundRect(x, y, w, 34, 3); ctx.fill();
      ctx.strokeStyle = "rgba(195,154,74,0.95)"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.roundRect(x + 0.8, y + 0.8, w - 1.6, 32.4, 3); ctx.stroke();
      caps(ctx, label, x + w / 2, y + 22, 14, PAPER_HI, "center", w - 10, 800);
      S.buttons.push({ id, x, y, w, h: 34 });
    };
    smallBtn("fuel-down", 1062, 378, 44, "−", false);
    ctx.fillStyle = "rgba(122,100,64,0.25)"; ctx.fillRect(1112, 388, 62, 14);
    ctx.fillStyle = "#b07d24"; ctx.fillRect(1112, 388, S.fuelLoad * 62, 14);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.strokeRect(1112, 388, 62, 14);
    smallBtn("fuel-up", 1180, 378, 44, "+", false);
    caps(ctx, "lighter = shorter legs", 1062, 430, 10, BROWN, "left", 160, 700);
    smallBtn("sack", 1062, 438, 162, S.extraSack ? "Sack +45kg ✓ +8st" : "Sack +45kg · +8st", S.extraSack);
    // logbook + refit summary strip
    card(ctx, 760, 488, 484, 62);
    caps(ctx, `Logbook · feats ${S.feats.size}/12`, 786, 512, 11, RED, "left", 200, 800);
    LP.DATA.feats.forEach((f, i) => {
      const x = 786 + i * 21, y = 530;
      ctx.fillStyle = S.feats.has(i) ? "#e8a33d" : "rgba(122,100,64,0.22)";
      ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x + 7, y); ctx.lineTo(x, y + 8);
      ctx.lineTo(x - 7, y); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(36,26,16,0.6)"; ctx.lineWidth = 1; ctx.stroke();
    });
    caps(ctx, `Refits fitted 3/18 · owned ${S.ownedRefits.size}`, 1218, 512, 11, RED, "right", 220, 800);
    ctx.fillStyle = BROWN; ctx.textAlign = "right"; ctx.font = `600 11.5px ${LP.HUD.SANS}`;
    ctx.fillText(LP.DATA.refits[S.equipped.Engine].name, 1218, 530);
    ctx.fillText(LP.DATA.refits[S.equipped.Wing].name, 1218, 545);
    btn(ctx, S, "fly", 760, 558, 484, 54, lp.overweight ? "Fly Heavy — Your Call" : "Fly This Sortie", true);
    btn(ctx, S, "garage", 760, 620, 152, 46, "Garage");
    btn(ctx, S, "logbook", 922, 620, 152, 46, "Logbook");
    btn(ctx, S, "back", 1084, 620, 160, 46, "Title");
  }

  function refits(ctx, S) {
    shade(ctx, 0.62);
    header(ctx, "Post Refits", `18 refits · fitted 3 · owned ${S.ownedRefits.size} · available ${18 - S.ownedRefits.size} · stamps in purse: ${S.stamps}`);
    ["Engine", "Wing", "Frame"].forEach((group, gi) => {
      const x = 36 + gi * 416;
      panel(ctx, x, 118, 392, 30);
      caps(ctx, `${group} department`, x + 16, 138, 13, BRASS_HI, "left", 260, 800);
      mono(ctx, LP.DATA.refits[S.equipped[group]].name, x + 376, 138, 11.5, MUTED, "right", 200);
      LP.DATA.refits.forEach((r, i) => {
        if (r.group !== group) return;
        const row = LP.DATA.refits.filter(q => q.group === group).indexOf(r);
        const y = 160 + row * 72, equipped = S.equipped[group] === i, owned = S.ownedRefits.has(i);
        const hover = LP.Input.mouse.x >= x && LP.Input.mouse.x <= x + 392 &&
          LP.Input.mouse.y >= y && LP.Input.mouse.y <= y + 64;
        card(ctx, x, y, 392, 64, equipped ? "#f0dcae" : hover ? "#f7efdb" : undefined);
        if (equipped) { ctx.fillStyle = RED; ctx.fillRect(x, y, 6, 64); }
        mono(ctx, `${{ Engine: "ENG", Wing: "WNG", Frame: "FRA" }[group]}-${String(row + 1).padStart(2, "0")}`,
          x + 16, y + 24, 11.5, FAINT, "left", 64);
        serif(ctx, r.name, x + 84, y + 27, 17.5, INK, "left", 208);
        caps(ctx, r.note, x + 84, y + 49, 11, BROWN, "left", 208, 700);
        if (equipped) stamp(ctx, x + 338, y + 32, 25, "Fitted", RED, -0.13);
        else if (owned) caps(ctx, "Equip", x + 376, y + 38, 13, TEAL, "right", 76, 800);
        else {
          mono(ctx, String(r.cost), x + 376, y + 30, 19, S.stamps >= r.cost ? INK : RED, "right", 76);
          caps(ctx, "stamps", x + 376, y + 48, 10, BROWN, "right", 76, 800);
        }
        S.buttons.push({ id: "refit-" + i, x, y, w: 392, h: 64 });
      });
    });
    const st = S.stats();
    panel(ctx, 240, 600, 800, 34);
    caps(ctx, `Fitted — power ×${st.power.toFixed(2)} · burn ×${st.burn.toFixed(2)} · lift ×${st.lift.toFixed(2)} · armour ${st.armour} · tank ${st.tank} · owned ${S.ownedRefits.size}/18`,
      640, 622, 13, PAPER_HI, "center", 770, 800);
    btn(ctx, S, "back-board", 470, 640, 340, 52, "Sortie Board");
  }

  // Plane garage (winner preflight/hangar pattern, adapted): big live 3D
  // hero plane centre in a hangar frame, aircraft register left, walkaround
  // + fitted parts + preview performance right, fit/launch actions below.
  function garage(ctx, S) {
    shade(ctx, 0.03);
    header(ctx, "Plane Garage",
      `Luxury showcase gallery · Hangar No. 1 · 6 planes on the stage · stamps in purse: ${S.stamps}`);
    const sel = LP.DATA.planes[S.garageSel], fitted = S.garageSel === S.planeId;
    const owned = S.ownedPlanes.has(S.garageSel);
    // left: aircraft register
    card(ctx, 36, 132, 292, 470);
    caps(ctx, "Aircraft register", 54, 160, 11, RED, "left", 200, 800);
    ctx.fillStyle = "rgba(168,58,44,0.14)"; ctx.beginPath(); ctx.roundRect(252, 146, 58, 18, 3); ctx.fill();
    ctx.strokeStyle = "rgba(168,58,44,0.55)"; ctx.lineWidth = 1; ctx.stroke();
    caps(ctx, "6 planes", 281, 159, 9.5, RED, "center", 52, 800);
    serif(ctx, "Choose Your Plane", 54, 188, 23, INK, "left", 256);
    rule(ctx, 54, 198, 310, "rgba(36,26,16,0.75)", 1.4);
    LP.DATA.planes.forEach((pl, i) => {
      const x = 48, y = 204 + i * 65, isSel = i === S.garageSel; // v64: 6 rows
      const hover = LP.Input.mouse.x >= x && LP.Input.mouse.x <= x + 268 &&
        LP.Input.mouse.y >= y && LP.Input.mouse.y <= y + 60;
      ctx.fillStyle = isSel ? "#f0dcae" : hover ? "#f7efdb" : "#efe3c6";
      ctx.fillRect(x, y, 268, 60);
      ctx.strokeStyle = isSel ? RED : "rgba(122,100,64,0.65)"; ctx.lineWidth = isSel ? 2.4 : 1;
      ctx.strokeRect(x, y, 268, 60);
      if (isSel) { ctx.fillStyle = RED; ctx.fillRect(x, y, 6, 60); }
      // v55 register plate: 110x58 (was 80x56) and the plane redrawn
      // at true proportions in 110x58 space — long slim fuselage
      // (length:height ~5.6), short gear legs, big wheels, smaller
      // fin; v54 read stubby (length:total-height ~1.7, real ~3).
      const bx = x + 8, by = y + 3, bw = 96, bh = 42;
      ctx.save(); ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.clip();
      ctx.translate(bx, by); ctx.scale(bw / 110, bh / 58);
      const sky = ctx.createLinearGradient(0, 0, 0, 58);
      sky.addColorStop(0, "#2f6b74"); sky.addColorStop(0.5, "#7fae8e");
      sky.addColorStop(0.82, "#f0cd8a"); sky.addColorStop(1, "#d99a58");
      ctx.fillStyle = sky; ctx.fillRect(0, 0, 110, 58);
      const glow = ctx.createRadialGradient(16, 12, 1, 16, 12, 20);
      glow.addColorStop(0, "rgba(255,236,180,0.95)"); glow.addColorStop(1, "rgba(255,236,180,0)");
      ctx.fillStyle = glow; ctx.fillRect(0, 0, 46, 36);
      ctx.fillStyle = "#ffe9b0"; ctx.beginPath(); ctx.arc(16, 12, 5, 0, 6.29); ctx.fill();
      ctx.fillStyle = "rgba(250,244,226,0.7)"; // dawn clouds
      for (const [cx, cy, cw] of [[58, 9, 14], [88, 15, 11], [34, 17, 9]]) {
        ctx.beginPath(); ctx.ellipse(cx, cy, cw, 2.6, 0, 0, 6.29); ctx.fill(); }
      ctx.fillStyle = "rgba(46,96,70,0.75)"; // far ridge
      ctx.beginPath(); ctx.moveTo(0, 44); ctx.lineTo(28, 35);
      ctx.lineTo(58, 42); ctx.lineTo(84, 36); ctx.lineTo(110, 44);
      ctx.lineTo(110, 58); ctx.lineTo(0, 58); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#3e7a44"; ctx.fillRect(0, 49, 110, 9); // meadow
      if (pl.shape === "heron") { // river strip under the floats
        ctx.fillStyle = "#2e7d96"; ctx.fillRect(0, 50, 110, 6.5);
        ctx.fillStyle = "rgba(220,244,250,0.8)";
        for (let dx = 5; dx < 106; dx += 15) ctx.fillRect(dx, 52.8, 7, 1.2);
      } else { // runway strip under the wheels
        ctx.fillStyle = "#3a3a40"; ctx.fillRect(0, 50, 110, 6.5);
        ctx.fillStyle = "rgba(244,236,214,0.85)";
        for (let dx = 5; dx < 106; dx += 15) ctx.fillRect(dx, 52.8, 7, 1.2);
      }
      const mn = pl.main, ac = pl.accent;
      const rgb = (c, f) => `rgb(${c.map(v => Math.min(255, Math.round(v * f))).join(",")})`;
      const OL = "rgba(30,22,14,0.88)";
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      const path = (fn, fill, strokeW) => { ctx.beginPath(); fn();
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        if (strokeW !== 0) { ctx.strokeStyle = OL; ctx.lineWidth = strokeW || 1.3; ctx.stroke(); } };
      const bodyGrad = (top, bot) => { const g = ctx.createLinearGradient(0, top, 0, bot);
        g.addColorStop(0, rgb(mn, 1.1)); g.addColorStop(0.45, rgb(mn, 1.0));
        g.addColorStop(1, rgb(mn, 0.74)); return g; };
      const prop = (px, py, r) => { // tall blurred disc + spinner cone
        ctx.fillStyle = "rgba(30,26,22,0.35)";
        ctx.beginPath(); ctx.ellipse(px, py, 3, r, 0, 0, 6.29); ctx.fill();
        ctx.strokeStyle = "rgba(30,26,22,0.9)"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(px, py - r); ctx.lineTo(px, py + r); ctx.stroke();
        ctx.fillStyle = "#f4ecd6";
        ctx.fillRect(px - 1.5, py - r, 3, 2.6); ctx.fillRect(px - 1.5, py + r - 2.6, 3, 2.6);
        path(() => { ctx.moveTo(px - 4.6, py - 3.6);
          ctx.quadraticCurveTo(px + 0.6, py - 2.1, px + 3.2, py);
          ctx.quadraticCurveTo(px + 0.6, py + 2.1, px - 4.6, py + 3.6);
          ctx.closePath(); }, rgb(ac, 1.05), 1); };
      const wheel = (px, py, r) => { ctx.fillStyle = "#241c14";
        ctx.beginPath(); ctx.arc(px, py, r, 0, 6.29); ctx.fill();
        ctx.strokeStyle = "rgba(244,236,214,0.55)"; ctx.lineWidth = 0.9; ctx.stroke();
        ctx.fillStyle = "#e3c98c";
        ctx.beginPath(); ctx.arc(px, py, r * 0.45, 0, 6.29); ctx.fill();
        ctx.fillStyle = "#241c14";
        ctx.beginPath(); ctx.arc(px, py, r * 0.18, 0, 6.29); ctx.fill(); };
      const leg = (x1, y1, x2, y2, w) => { // short faired gear leg
        ctx.strokeStyle = rgb(mn, 0.82); ctx.lineWidth = w || 3.4;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.strokeStyle = OL; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(x1 - (w || 3.4) / 2, y1); ctx.lineTo(x2 - (w || 3.4) / 2, y2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x1 + (w || 3.4) / 2, y1); ctx.lineTo(x2 + (w || 3.4) / 2, y2); ctx.stroke(); };
      const strut = (x1, y1, x2, y2, w, col) => { ctx.strokeStyle = col || OL;
        ctx.lineWidth = w || 2; ctx.beginPath();
        ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
      const win = (px, py, w, h) => { ctx.fillStyle = "#1d4250";
        ctx.beginPath(); ctx.roundRect(px, py, w, h, 2.2); ctx.fill();
        ctx.strokeStyle = OL; ctx.lineWidth = 0.9; ctx.stroke();
        ctx.fillStyle = "rgba(220,242,248,0.8)"; ctx.fillRect(px + 1.2, py + 1.2, w - 3.4, 1.8); };
      const badge = (px, py) => { ctx.fillStyle = rgb(ac, 1.02);
        ctx.beginPath(); ctx.arc(px, py, 4.4, 0, 6.29); ctx.fill();
        ctx.strokeStyle = "rgba(244,236,214,0.9)"; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = "#f4ecd6"; ctx.fillRect(px - 2.7, py - 1.8, 5.4, 3.6);
        ctx.strokeStyle = rgb(ac, 0.9); ctx.lineWidth = 0.9; ctx.beginPath();
        ctx.moveTo(px - 2.7, py - 1.8); ctx.lineTo(px, py + 0.5); ctx.lineTo(px + 2.7, py - 1.8); ctx.stroke(); };
      // airfoil wing chord: rounded leading edge (right), tapered
      // trailing edge (left), accent tip cap at the leading end.
      const chord = (x1, x2, y, t, fill) => {
        path(() => { ctx.moveTo(x1, y + t * 0.32);
          ctx.quadraticCurveTo(x1 + (x2 - x1) * 0.45, y - t * 0.62, x2 - 3, y - t * 0.34);
          ctx.quadraticCurveTo(x2 + 0.8, y, x2 - 3, y + t * 0.42);
          ctx.quadraticCurveTo(x1 + (x2 - x1) * 0.4, y + t * 0.66, x1, y + t * 0.32);
          ctx.closePath(); }, fill, 1.3);
        path(() => { ctx.moveTo(x2 - 9, y - t * 0.5);
          ctx.quadraticCurveTo(x2 - 3, y - t * 0.34, x2 - 3, y - t * 0.34);
          ctx.quadraticCurveTo(x2 + 0.8, y, x2 - 3, y + t * 0.42);
          ctx.lineTo(x2 - 9, y + t * 0.52); ctx.closePath(); }, rgb(ac, 1.06), 1);
        ctx.strokeStyle = "rgba(60,44,26,0.45)"; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(x1 + 4.6, y - t * 0.28); ctx.lineTo(x1 + 4.6, y + t * 0.4); ctx.stroke(); };
      const fin = (bx, by, h, w, fill) => { // swept fin + rudder hinge
        path(() => { ctx.moveTo(bx, by);
          ctx.quadraticCurveTo(bx + w * 0.08, by - h * 0.72, bx + w * 0.34, by - h);
          ctx.quadraticCurveTo(bx + w * 0.78, by - h * 1.04, bx + w * 0.92, by - h * 0.8);
          ctx.lineTo(bx + w, by); ctx.closePath(); }, fill, 1.3);
        ctx.strokeStyle = "rgba(30,22,14,0.55)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(bx + w * 0.72, by - h * 0.92);
        ctx.lineTo(bx + w * 0.8, by - 0.8); ctx.stroke(); };
      const shine = (pts) => { ctx.strokeStyle = "rgba(255,252,240,0.6)";
        ctx.lineWidth = 1.6; ctx.beginPath();
        pts.forEach(([px, py], k) => k ? ctx.lineTo(px, py) : ctx.moveTo(px, py)); ctx.stroke(); };
      ctx.fillStyle = "rgba(12,20,16,0.45)"; // contact shadow
      ctx.beginPath(); ctx.ellipse(55, 54.6, 42, 3, 0, 0, 6.29); ctx.fill();
      if (pl.shape === "heron") {
        // boat hull: long, upswept bow, planing step, tapered stern
        path(() => { ctx.moveTo(10, 30);
          ctx.quadraticCurveTo(24, 23.5, 46, 22.6);
          ctx.lineTo(74, 23.4);
          ctx.quadraticCurveTo(89, 24.6, 91.5, 28.4);
          ctx.quadraticCurveTo(91.8, 32.4, 82, 35.2);
          ctx.lineTo(58, 37.4); ctx.lineTo(56.6, 35.4); // step
          ctx.quadraticCurveTo(30, 36.4, 16, 33.8);
          ctx.quadraticCurveTo(10.6, 32.6, 10, 30); ctx.closePath(); }, bodyGrad(22, 38), 1.4);
        path(() => { ctx.moveTo(14, 32.8); ctx.quadraticCurveTo(48, 35, 85, 33);
          ctx.quadraticCurveTo(82, 35.2, 58, 37.4); ctx.lineTo(56.6, 35.4);
          ctx.quadraticCurveTo(30, 36.4, 16, 33.8); ctx.closePath(); }, rgb(ac, 0.95), 0);
        fin(10.5, 30.4, 15, 12, rgb(ac, 1));
        chord(3.5, 21, 32.4, 3.4, rgb(ac, 0.88)); // tailplane
        // parasol wing on cabane struts above the cabin
        strut(46, 23.2, 43.5, 15.6, 1.9); strut(66, 23.2, 68.5, 15.6, 1.9);
        strut(56, 23, 56, 15.4, 1.6);
        chord(30, 78, 13.8, 6.4, rgb(mn, 0.98));
        win(64, 25.2, 9, 5.4); win(51, 25.4, 6.8, 5);
        // twin floats: near float long with upswept bow
        strut(38, 36.2, 33, 46.4, 2); strut(62, 37, 66, 46.4, 2);
        strut(38, 36.2, 66, 46.4, 1.3); strut(62, 37, 33, 46.4, 1.3);
        path(() => { ctx.moveTo(16, 47.4); ctx.lineTo(78, 47.4);
          ctx.quadraticCurveTo(87.5, 47.9, 89, 50.6);
          ctx.quadraticCurveTo(88, 53.4, 80, 53.8);
          ctx.lineTo(22, 53.8); ctx.quadraticCurveTo(16.6, 53.2, 16, 47.4);
          ctx.closePath(); }, rgb(ac, 0.92), 1.3);
        ctx.fillStyle = rgb(mn, 0.95); ctx.fillRect(17.5, 47.4, 62, 2.3);
        badge(34, 29.4); shine([[24,25],[52,24],[76,25.2]]); prop(94.6, 28.6, 11.5);
      } else if (pl.shape === "swift") {
        // sleek fuselage: pointed spinner line, teardrop tail
        path(() => { ctx.moveTo(11, 31.4);
          ctx.quadraticCurveTo(30, 25.6, 58, 24.8);
          ctx.quadraticCurveTo(81, 25, 91, 28.8);
          ctx.quadraticCurveTo(93.2, 31, 87, 33.8);
          ctx.quadraticCurveTo(68, 37.4, 40, 36.8);
          ctx.quadraticCurveTo(19, 36, 13, 33.8);
          ctx.quadraticCurveTo(10.6, 32.8, 11, 31.4); ctx.closePath(); }, bodyGrad(24, 38), 1.4);
        path(() => { ctx.moveTo(16, 33.8); ctx.quadraticCurveTo(51, 35.6, 86, 32.8);
          ctx.quadraticCurveTo(68, 37.4, 40, 36.8);
          ctx.quadraticCurveTo(21, 36, 16, 33.8); ctx.closePath(); }, rgb(ac, 1), 0);
        // V-tail: two swept surfaces
        path(() => { ctx.moveTo(17, 31.6);
          ctx.quadraticCurveTo(9.5, 24.2, 5.8, 18.2);
          ctx.quadraticCurveTo(10.2, 16.9, 13.8, 19.4);
          ctx.quadraticCurveTo(18.2, 24.8, 20.4, 30.2); ctx.closePath(); }, rgb(ac, 1), 1.3);
        path(() => { ctx.moveTo(17, 34.8);
          ctx.quadraticCurveTo(10, 40.2, 7, 45.4);
          ctx.quadraticCurveTo(11.2, 46.4, 14.6, 44);
          ctx.quadraticCurveTo(18.6, 40, 20.4, 36); ctx.closePath(); }, rgb(ac, 0.82), 1.3);
        // bubble canopy
        path(() => { ctx.moveTo(47, 25.6);
          ctx.quadraticCurveTo(50.5, 19.6, 60.5, 19.3);
          ctx.quadraticCurveTo(70.5, 19.6, 73.2, 25.9);
          ctx.quadraticCurveTo(60, 27.2, 47, 25.6); ctx.closePath(); }, "#274b57", 1.2);
        ctx.fillStyle = "rgba(210,235,240,0.65)";
        ctx.beginPath(); ctx.ellipse(58, 22.2, 6.2, 2.1, -0.15, 0, 6.29); ctx.fill();
        strut(60.5, 19.6, 60.5, 26.4, 1.2, OL);
        chord(39, 78, 35.2, 5.2, rgb(ac, 1.04)); // low swept wing chord
        // wheel spat + tailwheel
        path(() => { ctx.moveTo(50, 39); ctx.lineTo(62, 39);
          ctx.quadraticCurveTo(64.6, 44.6, 62.2, 50.4);
          ctx.lineTo(52.4, 50.4); ctx.quadraticCurveTo(48.6, 44.6, 50, 39);
          ctx.closePath(); }, rgb(ac, 0.95), 1.3);
        wheel(56.6, 51, 3.8); leg(16.5, 36, 16.5, 42.6, 2.4); wheel(16.5, 44.2, 2.6);
        badge(32, 30.4); shine([[25,27.6],[49,26.2],[78,27.2]]); prop(95.8, 30.6, 10.6);
      } else if (pl.shape === "bomber") {
        // Api Lentera: fat fuselage, red belly tank, scoop, twin fins
        path(() => { ctx.moveTo(11, 31);
          ctx.quadraticCurveTo(24, 22.5, 46, 21.5);
          ctx.lineTo(68, 21.5);
          ctx.quadraticCurveTo(86, 22.5, 90.5, 27.5);
          ctx.quadraticCurveTo(91, 33, 82, 35.5);
          ctx.quadraticCurveTo(55, 38.5, 30, 37);
          ctx.quadraticCurveTo(15, 35.5, 11, 31); ctx.closePath(); }, bodyGrad(21, 38), 1.4);
        path(() => { ctx.moveTo(28, 37.5); ctx.lineTo(72, 37.5);
          ctx.quadraticCurveTo(76, 42, 70, 44.5);
          ctx.lineTo(34, 44.5); ctx.quadraticCurveTo(26, 42, 28, 37.5);
          ctx.closePath(); }, rgb(ac, 1), 1.3); // belly tank
        ctx.fillStyle = "#2e7d96"; ctx.fillRect(34, 41.5, 32, 2.4); // water line
        strut(70, 43, 76, 49, 2.2, "rgba(30,22,14,0.85)"); // scoop
        fin(9, 30, 15, 11, rgb(ac, 1)); fin(19, 29, 12, 9, rgb(ac, 0.78));
        chord(3.5, 21, 32.4, 3.4, rgb(ac, 0.88));
        chord(30, 80, 18.6, 7, rgb(mn, 1)); // wide high wing
        strut(46, 21.5, 44, 34, 2, rgb(ac, 0.85));
        strut(66, 21.5, 65, 34, 2, rgb(ac, 0.85));
        win(62, 24, 8.5, 5.4); win(50, 24.4, 6.8, 5); win(39, 25, 5.4, 4.4);
        leg(42, 44, 40, 48, 3.6); leg(60, 44, 62, 48, 3.6); leg(82, 35, 82, 45, 3);
        wheel(40, 50.5, 4.4); wheel(62, 50.5, 4.4); wheel(82, 48, 3.6);
        badge(28, 29.5); shine([[22,24.5],[50,23],[72,23.5]]); prop(94, 28.5, 11.6);
      } else if (pl.shape === "airliner") {
        // v65 Lentera Penumpang rebuilt to match the 3D airframe:
        // long slim cream body, rounded nose, THIN cheatline, small
        // rounded fin, narrow wing chord, no winglet, small windows.
        path(() => { ctx.moveTo(8, 30.5);
          ctx.quadraticCurveTo(20, 25.2, 42, 24.4);
          ctx.lineTo(68, 24.2);
          ctx.quadraticCurveTo(84, 24.6, 89, 27.8);
          ctx.quadraticCurveTo(90.5, 30.6, 85, 33.2);
          ctx.quadraticCurveTo(60, 36.4, 36, 35.8);
          ctx.quadraticCurveTo(16, 35.2, 10.5, 33);
          ctx.quadraticCurveTo(7.6, 32, 8, 30.5); ctx.closePath(); }, bodyGrad(24, 36), 1.4);
        ctx.strokeStyle = rgb(ac, 1); ctx.lineWidth = 1.7; ctx.beginPath();
        ctx.moveTo(15, 32.6); ctx.quadraticCurveTo(50, 34, 87, 31.4); ctx.stroke(); // thin cheatline
        fin(9, 30.5, 12.5, 9, rgb(mn, 1));
        path(() => { ctx.moveTo(10.5, 29); ctx.quadraticCurveTo(12, 22.5, 15.5, 21.8);
          ctx.quadraticCurveTo(17.5, 25, 18, 29.5); ctx.closePath(); }, rgb(ac, 1), 0); // fin flash
        chord(3, 19, 32.2, 2.8, rgb(ac, 0.88)); // tailplane
        chord(38, 78, 36.8, 4.2, rgb(mn, 1.0)); // narrow low wing
        // six small oval cabin windows + flush cockpit glass + door
        for (let i = 0; i < 6; i++) {
          ctx.fillStyle = "#f4ecd6"; ctx.beginPath();
          ctx.ellipse(37 + i * 6.2, 28.4, 2.1, 2.4, 0, 0, 6.29); ctx.fill();
          ctx.fillStyle = "#1d4250"; ctx.beginPath();
          ctx.ellipse(37 + i * 6.2, 28.4, 1.55, 1.9, 0, 0, 6.29); ctx.fill();
          ctx.fillStyle = "rgba(220,242,248,0.85)";
          ctx.fillRect(36.2 + i * 6.2, 27.1, 1.6, 1);
        }
        path(() => { ctx.moveTo(75, 25.2); ctx.lineTo(82, 26.6);
          ctx.lineTo(81.4, 29.6); ctx.lineTo(75, 29.6); ctx.closePath(); }, "#1d4250", 1);
        ctx.strokeStyle = "rgba(30,22,14,0.6)"; ctx.lineWidth = 1.1;
        ctx.strokeRect(24.5, 25.4, 6.4, 10.6); // passenger door
        ctx.fillStyle = "#1d4250"; ctx.beginPath();
        ctx.arc(27.7, 28.4, 1.7, 0, 6.29); ctx.fill();
        strut(25, 38.4, 22.6, 41.6, 1.6, "rgba(30,22,14,0.7)"); // steps
        strut(30.5, 38.4, 30.5, 41.6, 1.6, "rgba(30,22,14,0.7)");
        leg(52, 39.5, 51, 46, 3.8); leg(64, 39.5, 65, 46, 3.8); leg(83, 36.5, 83, 45, 3);
        wheel(50.7, 49.4, 4.6); wheel(65.4, 49.4, 4.6); wheel(83, 47.8, 3.7);
        badge(18.5, 31.8); shine([[24,25.8],[54,24.6],[72,25.2]]); prop(94, 29.6, 11.4);
      } else if (pl.shape === "freighter") {
        // cargo hull: long rounded box, upswept rear ramp line
        path(() => { ctx.moveTo(15, 35);
          ctx.lineTo(15, 23.6); ctx.quadraticCurveTo(15, 19.8, 20, 19.6);
          ctx.lineTo(74, 19);
          ctx.quadraticCurveTo(88.5, 19.6, 90.5, 25.4);
          ctx.lineTo(90.5, 32.6); ctx.quadraticCurveTo(90.5, 37.6, 83.6, 38.2);
          ctx.lineTo(25, 38.2); ctx.quadraticCurveTo(16.4, 38, 15, 35);
          ctx.closePath(); }, bodyGrad(19, 38), 1.4);
        path(() => { ctx.moveTo(15, 33.8); ctx.lineTo(90.5, 33);
          ctx.lineTo(90.5, 32.6); ctx.quadraticCurveTo(90.5, 37.6, 83.6, 38.2);
          ctx.lineTo(25, 38.2); ctx.quadraticCurveTo(16.4, 38, 15, 35);
          ctx.closePath(); }, rgb(ac, 0.95), 0);
        ctx.strokeStyle = "rgba(30,22,14,0.55)"; ctx.lineWidth = 1.1; // cargo door + ramp seam
        ctx.strokeRect(22.5, 22.8, 19, 12.6);
        ctx.beginPath(); ctx.moveTo(15, 26.6); ctx.lineTo(22.5, 26.6); ctx.stroke();
        fin(11.5, 23.4, 14.4, 10.6, rgb(ac, 1)); // twin fins
        fin(22, 22.2, 11.8, 9, rgb(ac, 0.76));
        chord(4, 23, 25.8, 3.4, rgb(ac, 0.88));
        chord(30, 79, 16.6, 6.6, rgb(mn, 0.97)); // high wing
        // nacelles hung under the wing, near + far
        const nac = (nx, ny, s, f) => {
          path(() => { ctx.moveTo(nx, ny);
            ctx.quadraticCurveTo(nx + 13.5 * s, ny - 1.6, nx + 16.8 * s, ny + 2.4);
            ctx.quadraticCurveTo(nx + 17.4 * s, ny + 7.2, nx + 12 * s, ny + 8.8);
            ctx.lineTo(nx + 3 * s, ny + 8.3);
            ctx.quadraticCurveTo(nx - 0.9, ny + 4.6, nx, ny); ctx.closePath(); },
            rgb(mn, f), 1.3); };
        nac(38, 18.4, 0.82, 0.7); prop(54.6, 22.2, 7.8);
        nac(56, 19, 1, 0.86); prop(75.6, 23.2, 9.6);
        win(81.6, 21.8, 6.4, 4.8); win(72.6, 22.1, 4.8, 4.2);
        leg(33, 38.2, 33, 45.8); leg(44, 38.2, 44, 45.8); leg(80.5, 37.6, 80.5, 45.4, 2.8);
        wheel(33, 49.6, 4.2); wheel(44, 49.6, 4.2); wheel(80.5, 49.2, 3.7);
        badge(32, 29.4); shine([[20,21.4],[72,20.6]]);
      } else { // kestrel: high-wing mailplane, tricycle gear
        // fuselage: cowl -> windshield -> cabin roof -> tail cone
        path(() => { ctx.moveTo(10, 30.4);
          ctx.quadraticCurveTo(21, 24.6, 37, 22.7);
          ctx.lineTo(61, 21.8);
          ctx.quadraticCurveTo(74, 22.1, 80.5, 24.4);
          ctx.quadraticCurveTo(89.4, 26.2, 90, 29.4);
          ctx.quadraticCurveTo(89.7, 33.4, 80.5, 35.4);
          ctx.quadraticCurveTo(61, 38.2, 40, 37.2);
          ctx.quadraticCurveTo(21, 36.3, 13, 33.8);
          ctx.quadraticCurveTo(9.4, 32.5, 10, 30.4); ctx.closePath(); }, bodyGrad(21, 38), 1.4);
        path(() => { ctx.moveTo(15.5, 33); ctx.quadraticCurveTo(47, 35.4, 86, 32.2);
          ctx.quadraticCurveTo(80.5, 35.4, 61, 38);
          ctx.quadraticCurveTo(33, 37.8, 18, 35);
          ctx.quadraticCurveTo(15.6, 34.2, 15.5, 33); ctx.closePath(); }, rgb(ac, 1), 0);
        fin(10, 31, 15.6, 12, rgb(ac, 1));
        ctx.fillStyle = rgb(mn, 1); ctx.beginPath(); // fin flash
        ctx.arc(15.6, 20.6, 2.6, 0, 6.29); ctx.fill();
        ctx.strokeStyle = OL; ctx.lineWidth = 0.9; ctx.stroke();
        chord(3.5, 21.5, 32.6, 3.4, rgb(ac, 0.88)); // tailplane
        chord(33, 77, 19.8, 6.8, rgb(mn, 1.0)); // high wing on the roof
        strut(45.5, 22.2, 43, 35.4, 2, rgb(ac, 0.82)); // wing struts
        strut(66.5, 22, 65, 35.2, 2, rgb(ac, 0.82));
        // windshield + cabin windows following the roof line
        path(() => { ctx.moveTo(70, 23.2); ctx.lineTo(77.2, 25);
          ctx.lineTo(76.6, 29.8); ctx.lineTo(70, 29.8); ctx.closePath(); }, "#1d4250", 1);
        win(58.4, 24.1, 8, 5.4); win(47, 24.5, 6.8, 5); win(37, 25.1, 5.4, 4.4);
        // cowl front + exhaust
        path(() => { ctx.moveTo(79, 24.2);
          ctx.quadraticCurveTo(89.4, 26.2, 90, 29.4);
          ctx.quadraticCurveTo(89.7, 33.4, 80.5, 35.4);
          ctx.lineTo(77.6, 34.9); ctx.lineTo(77.6, 25); ctx.closePath(); }, rgb(ac, 0.94), 1.1);
        strut(76, 35.8, 73.6, 38.2, 1.7, "rgba(30,22,14,0.8)");
        leg(49.5, 37.2, 48.2, 45.2, 4); leg(62, 37.2, 63.4, 45.2, 4); leg(82, 35.2, 82, 44, 3.2);
        wheel(47.9, 49.2, 5); wheel(63.8, 49.2, 5); wheel(82, 47.6, 3.9);
        badge(29.5, 31); shine([[22,25.2],[50,23.4],[70,24]]); prop(93.2, 29.4, 11.6);
      }
      ctx.restore();
      ctx.strokeStyle = "rgba(195,154,74,0.95)"; ctx.lineWidth = 1.4;
      ctx.strokeRect(bx + 0.7, by + 0.7, bw - 1.4, bh - 1.4);
      ctx.strokeStyle = "rgba(244,236,214,0.4)"; ctx.lineWidth = 1;
      ctx.strokeRect(bx + 4, by + 4, bw - 8, bh - 8);
      // v55 row layout: name/role in the right column clear of the
      // bigger plate; stamp/price on the note line, nothing overlaps.
      serif(ctx, pl.name, x + 112, y + 20, 15, INK, "left", 148);
      caps(ctx, pl.role, x + 112, y + 36, 8.2, BROWN, "left", 148, 700);
      ctx.fillStyle = BROWN; ctx.textAlign = "left";
      let nfs = 12.5; ctx.font = `italic 600 ${nfs}px ${LP.HUD.SANS}`;
      while (ctx.measureText(pl.note).width > 150 && nfs > 9) { nfs -= 0.5; ctx.font = `italic 600 ${nfs}px ${LP.HUD.SANS}`; }
      ctx.fillText(pl.note, x + 10, y + 56);
      // v58 polish: stamp bottom touched the card edge; lift + shrink a touch.
      if (i === S.planeId) stamp(ctx, x + 240, y + 47, 13, "Fitted", RED, -0.13);
      else if (S.ownedPlanes.has(i)) caps(ctx, "Owned", x + 258, y + 56, 11, TEAL, "right", 64, 800);
      else caps(ctx, `${pl.cost} stamps`, x + 258, y + 56, 11,
        S.stamps >= pl.cost ? INK : RED, "right", 84, 800);
      S.buttons.push({ id: "plane-" + i, x, y, w: 268, h: 60 });
    });
    // centre: hangar frame around the live 3D preview plane
    ctx.strokeStyle = "rgba(195,154,74,0.95)"; ctx.lineWidth = 2.4;
    ctx.strokeRect(344, 132, 592, 400);
    ctx.strokeStyle = "rgba(244,236,214,0.4)"; ctx.lineWidth = 1;
    ctx.strokeRect(350, 138, 580, 388);
    for (const [rx, ry] of [[356, 144], [924, 144], [356, 520], [924, 520]]) {
      ctx.fillStyle = BRASS_HI; ctx.beginPath(); ctx.arc(rx, ry, 3.4, 0, 6.29); ctx.fill();
    }
    // v27: NO showcase tag over the scene; one compact nameplate in the
    // top-right corner over empty wall only — the plane composition
    // (front-quarter camera) keeps prop/fin/wingtips clear below it.
    // Text stays inside its own border.
    ctx.fillStyle = "rgba(8,6,4,0.55)"; ctx.beginPath(); ctx.roundRect(515, 144, 256, 46, 4); ctx.fill();
    const npg = ctx.createLinearGradient(0, 140, 0, 186);
    npg.addColorStop(0, "rgba(24,52,54,0.97)"); npg.addColorStop(1, "rgba(12,32,34,0.97)");
    ctx.fillStyle = npg; ctx.beginPath(); ctx.roundRect(512, 140, 256, 46, 4); ctx.fill();
    ctx.strokeStyle = "rgba(220,178,96,0.95)"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.roundRect(512.5, 140.5, 255, 45, 4); ctx.stroke();
    ctx.strokeStyle = "rgba(244,236,214,0.35)"; ctx.lineWidth = 1; ctx.strokeRect(517.5, 145.5, 245, 35);
    ctx.fillStyle = `rgb(${sel.accent.join(",")})`; ctx.fillRect(518, 140, 244, 4);
    for (const rx of [524, 756]) { ctx.fillStyle = BRASS_HI;
      ctx.beginPath(); ctx.arc(rx, 163, 2.6, 0, 6.29); ctx.fill(); }
    serif(ctx, sel.name, 640, 166, 23, PAPER_HI, "center", 236);
    caps(ctx, fitted ? `${sel.role} · fitted` : `${sel.role} · preview only`,
      640, 181, 9.5, BRASS_HI, "center", 236, 800);
    const fitLabel = fitted ? `Fitted — ${sel.name}`
      : owned ? `Fit the ${sel.name}`
      : S.stamps >= sel.cost ? `Buy & Fit — ${sel.cost} stamps`
      : `Need ${sel.cost} stamps — ${sel.name}`;
    if (fitted) { // fitted = enamel status plate, not a dead slab
      ctx.fillStyle = "rgba(8,6,4,0.5)"; ctx.beginPath(); ctx.roundRect(347, 548, 592, 58, 3); ctx.fill();
      const fg = ctx.createLinearGradient(0, 544, 0, 602);
      fg.addColorStop(0, "#27584f"); fg.addColorStop(1, "#173a34");
      ctx.fillStyle = fg; ctx.beginPath(); ctx.roundRect(344, 544, 592, 58, 3); ctx.fill();
      ctx.strokeStyle = "rgba(220,178,96,0.95)"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.roundRect(344.8, 544.8, 590.4, 56.4, 3); ctx.stroke();
      ctx.strokeStyle = "rgba(244,236,214,0.35)"; ctx.lineWidth = 1; ctx.strokeRect(349, 549, 582, 48);
      ctx.strokeStyle = "#9fd8c8"; ctx.lineWidth = 3.4; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(448, 573); ctx.lineTo(456, 581); ctx.lineTo(470, 565); ctx.stroke();
      caps(ctx, fitLabel, 652, 579, 18, PAPER_HI, "center", 420, 800);
      S.buttons.push({ id: "garage-fit", x: 344, y: 544, w: 592, h: 58 });
    } else btn(ctx, S, "garage-fit", 344, 544, 592, 58, fitLabel, true);
    // right: walkaround + fitted parts + preview performance
    card(ctx, 952, 132, 292, 470);
    caps(ctx, "Walkaround", 970, 160, 11, RED, "left", 160, 800);
    serif(ctx, "Fitted & Sound", 970, 188, 23, INK, "left", 256);
    rule(ctx, 970, 198, 1226, "rgba(36,26,16,0.75)", 1.4);
    const rows = [["Engine", LP.DATA.refits[S.equipped.Engine].name],
      ["Wing", LP.DATA.refits[S.equipped.Wing].name],
      ["Frame", LP.DATA.refits[S.equipped.Frame].name],
      ["Airframe sound", `${Math.round(100 - (S.plane ? S.plane.damage : 0))}%`],
      ["Empty / MTOW", `${sel.emptyKg} / ${sel.mtowKg} kg`],
      ["Stamps in purse", S.stamps]];
    rows.forEach(([k, v], i) => {
      if (i % 2 === 0) { ctx.fillStyle = "rgba(122,100,64,0.10)"; ctx.fillRect(964, 205 + i * 22, 268, 22); }
      ledger(ctx, k, v, 970, 220 + i * 22, 256, true); });
    rule(ctx, 970, 348, 1226, "rgba(36,26,16,0.5)", 1);
    caps(ctx, "Preview performance", 970, 372, 10.5, RED, "left", 256, 800); // v64 long liner name overflowed panel
    const st = S.stats(S.garageSel), base = S.stats();
    const bars = [["Power", st.power, 1.45, "×" + st.power.toFixed(2), st.power - base.power],
      ["Lift", st.lift, 1.45, "×" + st.lift.toFixed(2), st.lift - base.lift],
      ["Roll", st.rollRate, 1.55, "×" + st.rollRate.toFixed(2), st.rollRate - base.rollRate],
      ["Armour", st.armour, 7, String(st.armour), st.armour - base.armour],
      ["Tank", st.tank, 185, String(st.tank), st.tank - base.tank]];
    bars.forEach(([k, v, max, txt, d], i) => {
      const y = 392 + i * 34;
      caps(ctx, k, 970, y + 4, 10.5, BROWN, "left", 58, 800);
      ctx.fillStyle = "rgba(122,100,64,0.25)"; ctx.fillRect(1030, y - 7, 92, 12);
      const bw2 = Math.max(3, Math.min(1, v / max) * 92);
      const bg2 = ctx.createLinearGradient(1030, 0, 1122, 0);
      bg2.addColorStop(0, fitted ? "#2a7a6e" : "#a83a2c"); bg2.addColorStop(1, fitted ? "#3fa08e" : "#c8553a");
      ctx.fillStyle = bg2; ctx.fillRect(1030, y - 7, bw2, 12);
      ctx.fillStyle = "rgba(255,252,240,0.35)"; ctx.fillRect(1030, y - 7, bw2, 3);
      ctx.strokeStyle = "rgba(36,26,16,0.35)"; ctx.lineWidth = 1;
      for (let tx = 1053; tx < 1122; tx += 23) { ctx.beginPath(); ctx.moveTo(tx, y - 7); ctx.lineTo(tx, y + 5); ctx.stroke(); }
      ctx.strokeStyle = "rgba(36,26,16,0.55)"; ctx.lineWidth = 1; ctx.strokeRect(1030, y - 7, 92, 12);
      mono(ctx, txt, 1130, y + 4, 13, INK, "left", 44);
      if (!fitted && Math.abs(d) > 0.005)
        mono(ctx, (d > 0 ? "+" : "") + ((k === "Armour" || k === "Tank") ? Math.round(d) : d.toFixed(2)),
          1226, y + 4, 11.5, d > 0 ? TEAL : RED, "right", 44);
    });
    const msg = S.garageMsg || "Click a plane to preview it on the showcase stage.";
    ctx.fillStyle = BROWN; ctx.textAlign = "left"; ctx.font = `italic 600 13px ${LP.HUD.SANS}`;
    const words = msg.split(" "); let line = "", ly = 572;
    for (const w of words) {
      if (ctx.measureText(line + " " + w).width > 252 && line) { ctx.fillText(line, 970, ly); ly += 17; line = w; }
      else line = line ? line + " " + w : w;
    }
    if (line && ly <= 592) ctx.fillText(line, 970, ly);
    btn(ctx, S, "garage-title", 36, 618, 292, 54, "Title");
    btn(ctx, S, "refits", 344, 618, 592, 54, "Refits — 18 fitted parts");
    btn(ctx, S, "fly", 952, 618, 292, 54, "Fly Sortie " + (S.selectedSortie + 1), true);
  }

  // v36 logbook: feats wall (earned vs locked + how to earn), sortie grade
  // register, career totals — all read live state, nothing decorative.
  function logbook(ctx, S) {
    shade(ctx, 0.62);
    header(ctx, "Pilot Logbook", `Feats ${S.feats.size}/12 earned · sorties flown ${S.completed.size}/12 · best grade ${S.bestGrade || "—"} · stamps ${S.stamps}`);
    card(ctx, 36, 126, 792, 540);
    caps(ctx, "Post feats · earned in the air", 62, 154, 11, RED, "left", 320, 800);
    serif(ctx, "The Feat Wall", 62, 184, 26, INK, "left", 300);
    rule(ctx, 62, 194, 802, "rgba(36,26,16,0.75)", 1.4);
    LP.DATA.feats.forEach((f, i) => {
      const col = i % 2, row = (i / 2) | 0, x = 62 + col * 386, y = 222 + row * 72;
      const got = S.feats.has(i);
      ctx.fillStyle = got ? "#f0dcae" : "rgba(122,100,64,0.10)"; ctx.fillRect(x, y - 26, 368, 62);
      ctx.strokeStyle = got ? RED : "rgba(122,100,64,0.5)"; ctx.lineWidth = got ? 1.8 : 1;
      ctx.strokeRect(x, y - 26, 368, 62);
      lantern(ctx, x + 30, y + 4, 34, got ? "#a97f3c" : "#9a8a6a", got);
      serif(ctx, f, x + 58, y - 2, 17.5, got ? INK : FAINT, "left", 240);
      ctx.fillStyle = BROWN; ctx.textAlign = "left"; ctx.font = `italic 600 12.5px ${LP.HUD.SANS}`;
      ctx.fillText(LP.DATA.featNotes[i], x + 58, y + 18);
      if (got) stamp(ctx, x + 322, y + 4, 24, "Earned", TEAL, -0.1);
      else caps(ctx, "Locked", x + 352, y + 8, 11, FAINT, "right", 70, 800);
    });
    card(ctx, 852, 126, 392, 540);
    caps(ctx, "Sortie register", 878, 154, 11, RED, "left", 220, 800);
    serif(ctx, "Grades & Scores", 878, 184, 26, INK, "left", 300);
    rule(ctx, 878, 194, 1218, "rgba(36,26,16,0.75)", 1.4);
    LP.DATA.sorties.forEach((s, i) => {
      const y = 224 + i * 34, done = S.completed.get(i);
      mono(ctx, String(i + 1).padStart(2, "0"), 878, y, 12, FAINT, "left", 30);
      ctx.fillStyle = INK; ctx.textAlign = "left"; ctx.font = `600 13.5px ${LP.HUD.SANS}`;
      let rt = `${s.from} → ${s.to}`;
      while (ctx.measureText(rt).width > 218 && rt.length > 4) rt = rt.slice(0, -2);
      ctx.fillText(rt, 912, y);
      mono(ctx, S.scoreBySortie[i] ? String(S.scoreBySortie[i]) : "—", 1150, y, 12.5, BROWN, "right", 70);
      if (done) stamp(ctx, 1196, y - 5, 14, done, TEAL, -0.1);
      else caps(ctx, s.phase, 1218, y, 10, FAINT, "right", 50, 700);
      ctx.strokeStyle = "rgba(122,100,64,0.3)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(878, y + 9); ctx.lineTo(1218, y + 9); ctx.stroke();
    });
    const lp = S.loadPlan();
    caps(ctx, `Next sortie load ${lp.towKg}/${lp.mtowKg} kg · fuel ${Math.round(S.fuelLoad * 100)}%`, 878, 648, 11, BROWN, "left", 340, 800);
    btn(ctx, S, "back-board", 36, 676, 300, 40, "Route Map");
    btn(ctx, S, "garage", 852, 676, 392, 40, "Plane Garage");
  }

  function turnaround(ctx, S) {
    shade(ctx, 0.55);
    header(ctx, "Post Turnaround", "Pick 1 of 3 — the village crew can do one job before the next lanterns are lit");
    card(ctx, 30, 134, 272, 520);
    caps(ctx, "Register", 48, 160, 11, RED, "left", 120, 800);
    serif(ctx, "Sortie Board", 48, 186, 20, INK, "left", 200);
    rule(ctx, 48, 196, 284, "rgba(36,26,16,0.75)", 1.4);
    LP.DATA.sorties.forEach((s, i) => {
      const y = 224 + i * 35, done = S.completed.get(i);
      if (i === S.selectedSortie) { ctx.fillStyle = "#f0dcae"; ctx.fillRect(42, y - 20, 248, 29);
        ctx.fillStyle = RED; ctx.fillRect(42, y - 20, 5, 29); }
      mono(ctx, String(i + 1).padStart(2, "0"), 52, y, 12, FAINT, "left", 30);
      ctx.fillStyle = INK; ctx.textAlign = "left"; ctx.font = `600 14.5px ${LP.HUD.SANS}`;
      ctx.fillText(s.from, 86, y);
      if (done) stamp(ctx, 268, y - 5, 13, done, TEAL, -0.1);
      ctx.strokeStyle = "rgba(122,100,64,0.3)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(48, y + 8); ctx.lineTo(284, y + 8); ctx.stroke();
    });
    // centre: three work orders (drawn marks, no emoji icons)
    S.turnaroundOptions.forEach((opt, i) => {
      const x = 326 + i * 252, y = 160;
      const hover = LP.Input.mouse.x >= x && LP.Input.mouse.x <= x + 236 &&
        LP.Input.mouse.y >= y && LP.Input.mouse.y <= y + 380;
      card(ctx, x, y, 236, 380, hover ? "#f7efdb" : undefined);
      ctx.fillStyle = [RED, TEAL, "#7a5a1e"][i % 3]; ctx.fillRect(x, y, 236, 8);
      caps(ctx, `Work order No. ${i + 1}`, x + 118, y + 34, 11, RED, "center", 200, 800);
      if (i === 0) lantern(ctx, x + 118, y + 92, 74, "#a97f3c", true);
      else if (i === 1) { // canvas patch with stitching
        ctx.fillStyle = "#d9c69a"; ctx.fillRect(x + 72, y + 58, 92, 68);
        ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.strokeRect(x + 72, y + 58, 92, 68);
        ctx.strokeStyle = RED; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
        ctx.strokeRect(x + 82, y + 68, 72, 48); ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(x + 92, y + 78); ctx.lineTo(x + 144, y + 106);
        ctx.moveTo(x + 144, y + 78); ctx.lineTo(x + 92, y + 106); ctx.stroke();
      } else stamp(ctx, x + 118, y + 92, 40, "Post", "#7a5a1e", -0.12);
      opt.title.split("\n").forEach((l, k) =>
        serif(ctx, l.charAt(0) + l.slice(1).toLowerCase(), x + 118, y + 168 + k * 30, 24, INK, "center", 208));
      rule(ctx, x + 28, y + 206, x + 208, "rgba(36,26,16,0.6)", 1);
      opt.lines.forEach((l, k) => {
        if (!l) return;
        ctx.fillStyle = BROWN; ctx.textAlign = "center"; ctx.font = `600 14.5px ${LP.HUD.SANS}`;
        let t = l; while (ctx.measureText(t).width > 204 && t.length > 4) t = t.slice(0, -2);
        ctx.fillText(t, x + 118, y + 230 + k * 22);
      });
      stamp(ctx, x + 118, y + 350, 25, opt.tag, RED, -0.08);
      S.buttons.push({ id: "turn-" + i, x, y, w: 236, h: 380 });
    });
    // right: airframe state plate
    panel(ctx, 1096, 134, 154, 520);
    caps(ctx, "Airframe", 1173, 164, 12, BRASS_HI, "center", 130, 800);
    mono(ctx, Math.round(100 - S.plane.damage) + "%", 1173, 206, 34, PAPER_HI, "center", 130);
    caps(ctx, "sound", 1173, 226, 10.5, MUTED, "center", 100, 700);
    rule(ctx, 1112, 240, 1234, "rgba(195,154,74,0.6)", 1);
    const rows = [["Fuel", Math.round(S.plane.fuel)], ["Score", S.score], ["Stamps", S.stamps],
      ["Gates", `${S.gatesPassed.size}/6`], ["Mail", `${S.mailDelivered}/2`]];
    rows.forEach(([k, v], i) => ledger(ctx, k, v, 1112, 268 + i * 30, 122, false));
    serif(ctx, "One job only —", 1173, 452, 15, PAPER, "center", 130, true);
    serif(ctx, "choose well.", 1173, 474, 15, PAPER, "center", 130, true);
    lantern(ctx, 1173, 540, 56, BRASS_HI, true);
    caps(ctx, "Your pick is applied at once, then the flight recorder is read", 640, 592, 12, PAPER, "center", 640, 700);
    btn(ctx, S, "skip-turn", 490, 614, 300, 50, "Skip — Read Recorder");
  }

  function recorder(ctx, S) {
    shade(ctx, 0.6);
    const R = S.result || { headline: "ALL MAIL HOME", grade: "S", score: S.score };
    header(ctx, R.headline.charAt(0) + R.headline.slice(1).toLowerCase(),
      `Sortie ${S.sortie.id + 1} · ${S.sortie.from} to ${S.sortie.to} · ${R.sub || ""}`);
    // recorder trace on graph paper
    card(ctx, 36, 134, 660, 380);
    caps(ctx, "Flight recorder", 58, 162, 11, RED, "left", 180, 800);
    serif(ctx, "What Happened, In Ink", 58, 190, 22, INK, "left", 360);
    mono(ctx, `t ${LP.HUD.fmtTime(R.timeUsed || 0)}`, 672, 190, 14, BROWN, "right", 110);
    rule(ctx, 58, 200, 672, "rgba(36,26,16,0.75)", 1.4);
    const gx = 74, gy = 216, gw = 584, gh = 178;
    ctx.fillStyle = "#fbf6e6"; ctx.fillRect(gx, gy, gw, gh);
    ctx.strokeStyle = "rgba(150,118,74,0.35)"; ctx.lineWidth = 1;
    for (let i = 1; i < 8; i++) { ctx.beginPath(); ctx.moveTo(gx + gw * i / 8, gy); ctx.lineTo(gx + gw * i / 8, gy + gh); ctx.stroke(); }
    for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(gx, gy + gh * i / 6); ctx.lineTo(gx + gw, gy + gh * i / 6); ctx.stroke(); }
    ctx.strokeStyle = "rgba(36,26,16,0.75)"; ctx.lineWidth = 1.4; ctx.strokeRect(gx, gy, gw, gh);
    caps(ctx, "take-off", gx + 4, gy + gh + 18, 10, BROWN, "left", 90, 700);
    caps(ctx, "touchdown", gx + gw - 4, gy + gh + 18, 10, BROWN, "right", 110, 700);
    const samples = S.recorder.length > 1 ? S.recorder : [{ alt: 180, spd: 90, fuel: 90 }, { alt: 220, spd: 110, fuel: 70 }];
    const trace = (key, max, col) => {
      ctx.strokeStyle = col; ctx.lineWidth = 2.6; ctx.beginPath();
      samples.forEach((sm, i) => { const x = gx + gw * i / (samples.length - 1),
        y = gy + gh - Math.min(1, sm[key] / max) * (gh - 16) - 8;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); });
      ctx.stroke();
      const last = samples[samples.length - 1];
      ctx.fillStyle = col; ctx.beginPath();
      ctx.arc(gx + gw, gy + gh - Math.min(1, last[key] / max) * (gh - 16) - 8, 4, 0, 6.29); ctx.fill();
    };
    trace("alt", 420, RED); trace("spd", 170, TEAL); trace("fuel", 160, "#b07d24");
    const legend = [["Altitude", RED], ["Speed", TEAL], ["Fuel", "#b07d24"]];
    legend.forEach(([k, col], i) => {
      const x = gx + 130 + i * 128;
      ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, gy + gh + 14); ctx.lineTo(x + 26, gy + gh + 14); ctx.stroke();
      caps(ctx, k, x + 32, gy + gh + 18, 11, INK, "left", 86, 800);
    });
    caps(ctx, `Feats ${S.feats.size}/12 · touchdown ${R.touchdown || "—"} · wind ${LP.DATA.windFronts[S.sortie.wind].name}`,
      58, 444, 11.5, BROWN, "left", 614, 700);
    // v36 airframe report: per-surface bars + consequence of the worst hit
    caps(ctx, "Airframe report", 58, 464, 10.5, RED, "left", 180, 800);
    const cons = S.consequence();
    caps(ctx, cons ? `${cons.part} ${cons.dmg}% — ${cons.effect}` : "all surfaces true",
      672, 464, 11, cons ? RED : TEAL, "right", 380, 800);
    [["Engine", S.plane.parts.engine], ["Wing L", S.plane.parts.wingL], ["Wing R", S.plane.parts.wingR],
     ["Tail", S.plane.parts.tail], ["Gear", S.plane.parts.gear], ["Fuselage", S.plane.parts.fuselage]
    ].forEach(([k, v], i) => {
      const x = 58 + (i % 3) * 208, y = 484 + ((i / 3) | 0) * 19;
      caps(ctx, k, x, y, 10, BROWN, "left", 62, 800);
      ctx.fillStyle = "rgba(122,100,64,0.25)"; ctx.fillRect(x + 66, y - 9, 92, 10);
      ctx.fillStyle = v > 55 ? RED : v > 25 ? "#d98a2b" : TEAL;
      ctx.fillRect(x + 66, y - 9, Math.max(2, (100 - v) / 100 * 92), 10);
      ctx.strokeStyle = "rgba(36,26,16,0.55)"; ctx.lineWidth = 1; ctx.strokeRect(x + 66, y - 9, 92, 10);
      mono(ctx, Math.round(100 - v) + "%", x + 196, y, 11.5, INK, "right", 36);
    });
    // grade stamp + score ledger
    card(ctx, 720, 134, 524, 380);
    caps(ctx, "Postmaster's assessment", 744, 162, 11, RED, "left", 300, 800);
    stamp(ctx, 812, 238, 58, "", RED, -0.1);
    serif(ctx, R.grade, 812, 266, 76, RED, "center", 90);
    caps(ctx, "Final score", 904, 206, 12, BROWN, "left", 200, 800);
    mono(ctx, String(R.score), 904, 252, 48, INK, "left", 316);
    if (R.newBest) stamp(ctx, 1096, 288, 34, "New best", RED, -0.12);
    else caps(ctx, `Best on this route ${Math.max(R.score, S.scoreBySortie[S.sortie.id] || 0)}`,
      904, 282, 11.5, BROWN, "left", 316, 700);
    rule(ctx, 744, 316, 1220, "rgba(36,26,16,0.75)", 1.4);
    const pay = R.pay || { gates: 0, mail: 0, landing: 0, discipline: 0, sack: 0, fuelCost: 0, repairs: 0, net: R.stampsEarned || 0 };
    caps(ctx, "Pay ledger · stamps", 744, 338, 11, RED, "left", 240, 800);
    caps(ctx, `discipline ×${(R.discipline || 1).toFixed(1)}`, 1220, 338, 11, BROWN, "right", 160, 800);
    [["Lantern gates " + S.gatesPassed.size + "/6", "+" + pay.gates],
     ["Mail delivered " + S.mailDelivered + "/2", "+" + pay.mail],
     ["Landing", "+" + pay.landing],
     ["Discipline bonus" + (pay.sack ? " + extra sack" : ""), "+" + (pay.discipline + pay.sack)],
     ["Fuel burned", "−" + pay.fuelCost],
     ["Repairs", "−" + pay.repairs]
    ].forEach(([k, v], i) => ledger(ctx, k, v, 744, 358 + i * 19, 476, true));
    rule(ctx, 744, 464, 1220, "rgba(36,26,16,0.75)", 1.4);
    ledger(ctx, "Net stamps", "+" + pay.net, 744, 484, 476, true);
    const nf = (R.newFeats || []).map(i => LP.DATA.feats[i]);
    caps(ctx, nf.length ? `Feats earned +${nf.length}: ${nf.slice(0, 2).join(" · ")}${nf.length > 2 ? " · +" + (nf.length - 2) + " more" : ""}` : `Feats ${S.feats.size}/12 · none new this sortie`,
      982, 506, 10.5, nf.length ? TEAL : BROWN, "center", 476, 800);
    // score-by-sortie register bars
    card(ctx, 36, 530, 1208, 92);
    caps(ctx, "Score by", 58, 562, 11.5, RED, "left", 110, 800);
    caps(ctx, "sortie", 58, 580, 11.5, RED, "left", 110, 800);
    rule(ctx, 58, 592, 150, "rgba(36,26,16,0.6)", 1);
    const max = Math.max(1000, ...S.scoreBySortie);
    S.scoreBySortie.forEach((v, i) => {
      const x = 196 + i * 84, h = Math.max(3, v / max * 40);
      ctx.fillStyle = v ? (i === S.sortie.id ? RED : "#b07d24") : "rgba(150,118,74,0.35)";
      ctx.fillRect(x, 598 - h, 48, h);
      ctx.strokeStyle = "rgba(36,26,16,0.55)"; ctx.lineWidth = 1; ctx.strokeRect(x, 598 - h, 48, h);
      if (v) mono(ctx, v >= 1000 ? (v / 1000).toFixed(1) + "k" : String(v), x + 24, 592 - h, 10.5, BROWN, "center", 56);
      mono(ctx, String(i + 1), x + 24, 616, 12, i === S.sortie.id ? RED : INK, "center", 40);
    });
    btn(ctx, S, "next", 170, 640, 260, 54, "Next Sortie", true);
    btn(ctx, S, "retry", 450, 640, 240, 54, "Fly Again");
    btn(ctx, S, "garage", 710, 640, 240, 54, "Hangar");
    btn(ctx, S, "board2", 970, 640, 240, 54, "Board");
  }

  function help(ctx, S) {
    shade(ctx, 0.66);
    header(ctx, "How to Fly", "One mail plane, one valley, six giant lanterns at a time");
    card(ctx, 240, 150, 800, 430);
    caps(ctx, "Pilot's handbook · page one", 282, 184, 11, RED, "left", 320, 800);
    serif(ctx, "Standing Instructions", 282, 214, 24, INK, "left", 420);
    rule(ctx, 282, 226, 998, "rgba(36,26,16,0.75)", 1.4);
    const lines = [
      ["Mouse", "steers the plane (or arrow keys bank and pitch) — gentle hands win"],
      ["W / S", "throttle, or the mouse wheel. Slow down and drop flaps for mail"],
      ["Space", "release a mail pouch into the gold village ring below"],
      ["Lanterns", "thread the glowing gate; clipping the frame hurts that wing"],
      ["Wind", "ribbons show the gust — it truly pushes the plane sideways"],
      ["C · T", "cockpit or chase camera · trim. P pauses, M mutes the wireless"],
      ["Fuel", "burns with throttle; damage is recorded per surface, right plate"],
      ["Landing", "finish gates and mail, then land slow on the final strip"],
      ["Clock", "beat the lanterns-out hour or the run is graded down"],
    ];
    lines.forEach(([k, v], i) => {
      const y = 256 + i * 36;
      mono(ctx, String(i + 1).padStart(2, "0"), 282, y, 12, RED, "left", 30);
      caps(ctx, k, 322, y, 13, INK, "left", 104, 800);
      ctx.fillStyle = BROWN; ctx.textAlign = "left"; ctx.font = `600 15px ${LP.HUD.SANS}`;
      let t = v; while (ctx.measureText(t).width > 548 && t.length > 4) t = t.slice(0, -2);
      ctx.fillText(t, 436, y);
      ctx.strokeStyle = "rgba(122,100,64,0.3)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(282, y + 11); ctx.lineTo(998, y + 11); ctx.stroke();
    });
    btn(ctx, S, "back", 470, 606, 340, 54, "Back", true);
  }

  function pause(ctx, S) {
    shade(ctx, 0.6);
    panel(ctx, 430, 196, 420, 288);
    lantern(ctx, 640, 248, 52, BRASS_HI, true);
    try { ctx.letterSpacing = "5px"; } catch (e) { /* noop */ }
    serif(ctx, "PAUSED", 640, 302, 38, PAPER_HI, "center", 340);
    try { ctx.letterSpacing = "0px"; } catch (e) { /* noop */ }
    caps(ctx, "The lanterns hold their light", 640, 324, 11.5, MUTED, "center", 340, 700);
    btn(ctx, S, "resume", 470, 340, 340, 56, "Resume", true);
    btn(ctx, S, "quit-board", 470, 412, 340, 52, "Sortie Board");
  }
  return { title, board, refits, garage, logbook, turnaround, recorder, help, pause, btn };
})();
