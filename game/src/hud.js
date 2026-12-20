// LANTERN POST — hud.js : instrument panel, checklist ledger, airframe plate, valley chart
// Visual language v9: dark enamel + brass + aged paper. Sharp corners, engraved
// gauges, small-caps editorial hierarchy, logbook rules. No cartoon panels.
LP.HUD = (() => {
  const INK = "#241a10", PAPER = "#eadfc2", PAPER_HI = "#f4ecd6", GOLD = "#c39a4a",
    BRASS_HI = "#e3c07f", RED = "#a83a2c", TEAL = "#3f7d74", ENAMEL = "#141c19",
    ENAMEL_HI = "#1e2a25", MUTED = "#b3a37f";
  const SERIF = 'Georgia, "Times New Roman", serif';
  const SANS = 'system-ui, "Segoe UI", sans-serif';
  const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

  function ls(ctx, px) { try { ctx.letterSpacing = px + "px"; } catch (e) { /* older canvas */ } }
  // small-caps label; shrinks to fit maxW so text never leaves its border
  function caps(ctx, text, x, y, size, color, align, maxW, weight) {
    text = String(text).toUpperCase();
    let s = size;
    ctx.textAlign = align || "left"; ctx.fillStyle = color || PAPER;
    ls(ctx, Math.max(1, s * 0.14));
    ctx.font = `${weight || 700} ${s}px ${SANS}`;
    if (maxW) { while (ctx.measureText(text).width > maxW && s > 6) { s -= 0.5; ctx.font = `${weight || 700} ${s}px ${SANS}`; } }
    ctx.fillText(text, x, y); ls(ctx, 0);
    return s;
  }
  function serif(ctx, text, x, y, size, color, align, maxW, italic) {
    let s = size;
    ctx.textAlign = align || "left"; ctx.fillStyle = color || PAPER_HI;
    ctx.font = `${italic ? "italic " : ""}700 ${s}px ${SERIF}`;
    if (maxW) { while (ctx.measureText(text).width > maxW && s > 10) { s -= 1; ctx.font = `${italic ? "italic " : ""}700 ${s}px ${SERIF}`; } }
    ctx.fillText(text, x, y);
    return s;
  }
  function mono(ctx, text, x, y, size, color, align, maxW) {
    let s = size;
    ctx.textAlign = align || "left"; ctx.fillStyle = color || PAPER_HI;
    ctx.font = `700 ${s}px ${MONO}`;
    if (maxW) { while (ctx.measureText(text).width > maxW && s > 6.5) { s -= 0.5; ctx.font = `700 ${s}px ${MONO}`; } }
    ctx.fillText(text, x, y);
    return s;
  }
  function rivet(ctx, x, y) {
    ctx.fillStyle = "#0c100e"; ctx.beginPath(); ctx.arc(x, y, 3.4, 0, 6.29); ctx.fill();
    ctx.strokeStyle = "rgba(227,192,127,0.75)"; ctx.lineWidth = 1; ctx.stroke();
    ctx.strokeStyle = "rgba(227,192,127,0.55)";
    ctx.beginPath(); ctx.moveTo(x - 2.2, y + 1.4); ctx.lineTo(x + 2.2, y - 1.4); ctx.stroke();
  }
  // enamel instrument plate: near-square corners, double brass rule, corner screws,
  // faint vertical brushing. Signature kept from v8 (fill optional).
  function panel(ctx, x, y, w, h, fill) {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, fill || ENAMEL_HI); g.addColorStop(0.12, fill || "#1a2621");
    g.addColorStop(1, fill || ENAMEL);
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x, y, w, h, 3); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, 3); ctx.clip();
    ctx.strokeStyle = "rgba(234,223,194,0.045)"; ctx.lineWidth = 1;
    for (let bx = x + 7; bx < x + w - 4; bx += 9) { ctx.beginPath(); ctx.moveTo(bx, y + 2); ctx.lineTo(bx + 2, y + h - 2); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = "rgba(195,154,74,0.95)"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.roundRect(x + 0.8, y + 0.8, w - 1.6, h - 1.6, 3); ctx.stroke();
    ctx.strokeStyle = "rgba(195,154,74,0.38)"; ctx.lineWidth = 1;
    ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
    if (w > 90 && h > 44) { rivet(ctx, x + 11, y + 11); rivet(ctx, x + w - 11, y + 11); rivet(ctx, x + 11, y + h - 11); rivet(ctx, x + w - 11, y + h - 11); }
  }
  // aged paper sheet: fibre flecks, double ink rule, deckled inner frame
  function paper(ctx, x, y, w, h, tone) {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, tone || PAPER_HI); g.addColorStop(0.55, tone || PAPER); g.addColorStop(1, tone || "#e0d0a9");
    ctx.fillStyle = "rgba(10,8,5,0.45)"; ctx.fillRect(x + 4, y + 5, w, h);
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x, y, w, h, 2); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, 2); ctx.clip();
    ctx.fillStyle = "rgba(120,92,52,0.16)";
    for (let i = 0; i < w * h / 2600; i++) {
      const fx = x + ((i * 173.3 + w) % w), fy = y + ((i * 97.7 + h) % h);
      ctx.fillRect(fx, fy, 2.4, 1);
    }
    ctx.restore();
    ctx.strokeStyle = "rgba(36,26,16,0.9)"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.roundRect(x + 0.8, y + 0.8, w - 1.6, h - 1.6, 2); ctx.stroke();
    ctx.strokeStyle = "rgba(36,26,16,0.35)"; ctx.lineWidth = 1;
    ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
  }
  function rule(ctx, x1, y, x2, color, thick) {
    ctx.strokeStyle = color || "rgba(195,154,74,0.7)"; ctx.lineWidth = thick || 1;
    ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke();
    ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x1, y + 3); ctx.lineTo(x2, y + 3); ctx.stroke();
  }
  // rubber-stamp ring with rotated small-caps text
  function stamp(ctx, x, y, r, text, color, angle) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle || -0.14);
    ctx.strokeStyle = color || RED; ctx.globalAlpha = 0.85;
    ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.29); ctx.stroke();
    ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, r - 4, 0, 6.29); ctx.stroke();
    ctx.globalAlpha = 1; ctx.restore();
    caps(ctx, text, x, y + r * 0.16, text.length <= 2 ? r * 0.95 : Math.min(14, r * 0.5), color || RED, "center", r * 1.55, 800);
  }
  // engraved lantern glyph (the concept mark — drawn, never an emoji)
  function lantern(ctx, cx, cy, s, color, lit) {
    ctx.save(); ctx.translate(cx, cy);
    ctx.strokeStyle = color || BRASS_HI; ctx.lineWidth = Math.max(1.2, s * 0.07);
    ctx.beginPath(); ctx.moveTo(0, -s * 0.72); ctx.lineTo(0, -s * 0.52); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-s * 0.34, -s * 0.52); ctx.lineTo(s * 0.34, -s * 0.52);
    ctx.lineTo(s * 0.26, -s * 0.38); ctx.lineTo(-s * 0.26, -s * 0.38); ctx.closePath();
    ctx.fillStyle = color || BRASS_HI; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-s * 0.26, -s * 0.38); ctx.quadraticCurveTo(-s * 0.52, 0, -s * 0.26, s * 0.38);
    ctx.lineTo(s * 0.26, s * 0.38); ctx.quadraticCurveTo(s * 0.52, 0, s * 0.26, -s * 0.38); ctx.closePath();
    if (lit) { ctx.fillStyle = "rgba(255,190,92,0.9)"; ctx.fill(); }
    ctx.stroke();
    ctx.lineWidth = Math.max(0.8, s * 0.045);
    for (const q of [-0.16, 0, 0.16]) { ctx.beginPath(); ctx.moveTo(q * s, -s * 0.38);
      ctx.quadraticCurveTo(q * s * 1.9, 0, q * s, s * 0.38); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-s * 0.3, s * 0.46); ctx.lineTo(s * 0.3, s * 0.46); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, s * 0.46); ctx.lineTo(0, s * 0.68); ctx.stroke();
    ctx.restore();
  }

  // engraved gauge: brass bezel + screws, enamel face, 50 minor ticks, numerals,
  // red arc, tapered needle with counterweight, value window plate.
  function gauge(ctx, cx, cy, r, label, value, min, max, fmt, redFrom, numerals) {
    const bez = ctx.createRadialGradient(cx - r * 0.4, cy - r * 0.5, r * 0.2, cx, cy, r + 4);
    bez.addColorStop(0, "#e8cc8d"); bez.addColorStop(0.55, "#a97f3c"); bez.addColorStop(1, "#6d5023");
    ctx.fillStyle = bez; ctx.beginPath(); ctx.arc(cx, cy, r + 3, 0, 6.29); ctx.fill();
    const face = ctx.createRadialGradient(cx, cy - r * 0.35, r * 0.15, cx, cy, r);
    face.addColorStop(0, "#232d28"); face.addColorStop(1, "#0e1411");
    ctx.fillStyle = face; ctx.beginPath(); ctx.arc(cx, cy, r - 2, 0, 6.29); ctx.fill();
    ctx.strokeStyle = "rgba(227,192,127,0.5)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, r - 5.5, 0, 6.29); ctx.stroke();
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.78;
      rivet(ctx, cx + Math.cos(a) * (r + 0.5), cy + Math.sin(a) * (r + 0.5)); }
    const a0 = Math.PI * 0.78, a1 = Math.PI * 2.22, span = a1 - a0;
    if (redFrom !== undefined) {
      ctx.strokeStyle = "rgba(200,72,52,0.9)"; ctx.lineWidth = 3.4; ctx.beginPath();
      ctx.arc(cx, cy, r - 9, a0 + span * (redFrom - min) / (max - min), a1); ctx.stroke();
    }
    // v20 (Akmal: cockpit bagus yg ada angkanya kaya v17): dial numerals BACK,
    // but spaced wider than v17 so they never collide — v17 put a 3-digit
    // numeral every 1/5 of the sweep (480/720, 144/216 read as one blob at
    // r44); v19 removed them and the dials read empty. Now each gauge carries
    // only its quarter/third marks (300/600/900, 50/100/150/200, 90/180/270…)
    // at >=59 degrees apart, 9.5px bright mono with a dark halo, extremes
    // omitted (the nameplate owns the lower arc). Value window stays precise.
    for (let i = 0; i <= 25; i++) {
      const a = a0 + span * i / 25, major = i % 5 === 0;
      const v = min + (max - min) * i / 25;
      ctx.strokeStyle = redFrom !== undefined && v >= redFrom ? "#d96a55" : major ? PAPER_HI : "rgba(234,223,194,0.5)";
      ctx.lineWidth = major ? 2.2 : 1;
      const rIn = r - (major ? 15 : 10.5);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
      ctx.lineTo(cx + Math.cos(a) * (r - 7), cy + Math.sin(a) * (r - 7)); ctx.stroke();
    }
    if (numerals) for (const [frac] of numerals) {
      const a = a0 + span * frac;
      // long major tick behind each numeral
      ctx.strokeStyle = PAPER_HI; ctx.lineWidth = 2.4; ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r - 16), cy + Math.sin(a) * (r - 16));
      ctx.lineTo(cx + Math.cos(a) * (r - 7), cy + Math.sin(a) * (r - 7)); ctx.stroke();
    }
    // v47 glass: one soft diagonal sheen clipped to the dial, under the
    // needle and numerals so nothing legible is washed out
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r - 3, 0, 6.29); ctx.clip();
    ctx.translate(cx, cy); ctx.rotate(-0.62);
    ctx.fillStyle = "rgba(255,248,230,0.075)";
    ctx.beginPath(); ctx.ellipse(-r * 0.34, -r * 0.52, r * 0.72, r * 0.3, 0, 0, 6.29); ctx.fill();
    ctx.restore();
    const f = Math.max(0, Math.min(1, (value - min) / (max - min))), na = a0 + span * f;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(na);
    ctx.fillStyle = "#f0b84e"; ctx.beginPath();
    ctx.moveTo(-11, -2.6); ctx.lineTo(r - 13, 0); ctx.lineTo(-11, 2.6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#6d5023"; ctx.beginPath(); ctx.arc(-12, 0, 3.4, 0, 6.29); ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#0c100e"; ctx.beginPath(); ctx.arc(cx, cy, 5.4, 0, 6.29); ctx.fill();
    ctx.strokeStyle = BRASS_HI; ctx.lineWidth = 1.4; ctx.stroke();
    // numerals last (over needle + counterweight, under nameplate): a digit is
    // never half-covered — v20 first pass had the counterweight eating the
    // "2" of HEADING 270 and the plate eating SPEED 200 (200 dropped: its
    // slot sits under the nameplate, the red arc already marks that end)
    // v21: dial r44 -> r48 and numerals 9.5 -> 11px so the numbers Akmal
    // asked back in v20 stay readable at 640px review width; value window
    // 54x17 -> 62x19, value 14.5 -> 16px. Numerals still inside the dial.
    if (numerals) for (const [frac, text] of numerals) {
      const a = a0 + span * frac;
      const nx = cx + Math.cos(a) * (r * 0.54), ny = cy + Math.sin(a) * (r * 0.54) + 4;
      ctx.font = `700 ${11 * r / 48}px ${MONO}`; ctx.textAlign = "center";
      ctx.strokeStyle = "rgba(8,11,9,0.92)"; ctx.lineWidth = 3.4; ctx.strokeText(text, nx, ny);
      ctx.fillStyle = PAPER_HI; ctx.fillText(text, nx, ny);
    }
    // engraved nameplate over the needle sweep — label always legible
    ctx.font = `800 ${11 * r / 48}px ${SANS}`; ls(ctx, 1.4);
    const lw = Math.min(r * 1.6, ctx.measureText(label.toUpperCase()).width + 14); ls(ctx, 0);
    ctx.fillStyle = "rgba(10,14,12,0.9)"; ctx.fillRect(cx - lw / 2, cy + 5 * r / 48, lw, 15 * r / 48);
    ctx.strokeStyle = "rgba(195,154,74,0.65)"; ctx.lineWidth = 1; ctx.strokeRect(cx - lw / 2, cy + 5 * r / 48, lw, 15 * r / 48);
    caps(ctx, label, cx, cy + 16.5 * r / 48, 11 * r / 48, BRASS_HI, "center", r * 1.6, 800);
    // value window
    const vw = 62 * r / 48, vh = 19 * r / 48;
    ctx.fillStyle = "rgba(8,11,9,0.92)"; ctx.fillRect(cx - vw / 2, cy + r * 0.47, vw, vh);
    ctx.strokeStyle = "rgba(195,154,74,0.8)"; ctx.lineWidth = 1; ctx.strokeRect(cx - vw / 2, cy + r * 0.47, vw, vh);
    mono(ctx, fmt, cx, cy + r * 0.47 + 14.5 * r / 48, 16 * r / 48, "#ffd98a", "center", vw - 4);
  }
  function fmtTime(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }

  function drawHUD(ctx, S) {
    const p = S.plane, sortie = S.sortie;
    const cockpit = S.camMode === "cockpit";
    // screen frame — HUD plates sit inside it with a clear gap
    ctx.strokeStyle = "rgba(16,12,8,0.9)"; ctx.lineWidth = 10; ctx.strokeRect(5, 5, 1270, 710);
    ctx.strokeStyle = "rgba(195,154,74,0.85)"; ctx.lineWidth = 1.6; ctx.strokeRect(12, 12, 1256, 696);
    ctx.strokeStyle = "rgba(195,154,74,0.35)"; ctx.lineWidth = 1; ctx.strokeRect(16, 16, 1248, 688);

    // ---- top plate: masthead | lanterns-out clock | score ledger | buttons ----
    // v21 (Akmal: HUD dibenerin, terutama kokpit): masthead 66 -> 58 tall,
    // compass 34 -> 28, headline slimmer below — the top stack gives sky back
    // instead of eating it. Every plate keeps a clear gap inside the frame.
    panel(ctx, 22, 22, 1236, 58);
    for (const dx of [452, 828, 1092]) { ctx.strokeStyle = "rgba(195,154,74,0.45)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(dx, 29); ctx.lineTo(dx, 73); ctx.stroke(); }
    lantern(ctx, 52, 51, 30, BRASS_HI, true);
    ls(ctx, 3); serif(ctx, "LANTERN POST", 78, 49, 24, PAPER_HI, "left", 360); ls(ctx, 0);
    caps(ctx, `Sortie ${sortie.id + 1} of 12 · ${sortie.from} to ${sortie.to} · ${sortie.phase}`,
      79, 69, 11.5, MUTED, "left", 364, 700);
    const urgent = S.timeLeft < 30;
    caps(ctx, "Lanterns go out in", 640, 37, 11, MUTED, "center", 300, 800);
    mono(ctx, fmtTime(S.timeLeft), 640, 71, 34,
      urgent && Math.sin(S.t * 8) > 0 ? "#ff7a5f" : "#ffd98a", "center", 200);
    caps(ctx, "Score", 1078, 35, 11, MUTED, "right", 120, 800);
    mono(ctx, String(S.score).padStart(6, "0"), 1078, 59, 25, PAPER_HI, "right", 230);
    // v22 (Akmal: duplicate fuel): fuel lived in THREE places — masthead,
    // airframe bar, bottom gauge. The bottom FUEL gauge is the one keeper;
    // masthead ledger drops fuel too, so Mail/Gates/Stamps fit at full size.
    caps(ctx, `${sortie.mission === "fire" ? `Fires out ${S.mailDelivered}/2`
        : sortie.mission === "passenger" ? `Comfort ${Math.round(S.passengerComfort)}%`
        : `Mail ${S.mailDelivered}/2`} · Gates ${S.gatesPassed.size}/6 · Stamps ${S.stamps}`,
      1078, 73, 11.5, BRASS_HI, "right", 248, 700);
    for (const [id, x] of [["pause", 1100], ["mute", 1168]]) {
      ctx.fillStyle = "rgba(234,223,194,0.07)"; ctx.fillRect(x, 29, 56, 44);
      ctx.strokeStyle = "rgba(195,154,74,0.9)"; ctx.lineWidth = 1.4; ctx.strokeRect(x, 29, 56, 44);
      ctx.strokeStyle = "rgba(195,154,74,0.35)"; ctx.strokeRect(x + 3, 32, 50, 38);
      ctx.fillStyle = PAPER; ctx.strokeStyle = PAPER;
      if (id === "pause") { ctx.fillRect(x + 20, 40, 5, 16); ctx.fillRect(x + 31, 40, 5, 16); }
      else {
        ctx.beginPath(); ctx.moveTo(x + 16, 46); ctx.lineTo(x + 22, 46); ctx.lineTo(x + 30, 40);
        ctx.lineTo(x + 30, 58); ctx.lineTo(x + 22, 52); ctx.lineTo(x + 16, 52); ctx.closePath(); ctx.fill();
        ctx.lineWidth = 2;
        if (LP.Audio.muted) { ctx.strokeStyle = "#ff7a5f";
          ctx.beginPath(); ctx.moveTo(x + 35, 44); ctx.lineTo(x + 43, 55);
          ctx.moveTo(x + 43, 44); ctx.lineTo(x + 35, 55); ctx.stroke(); }
        else for (const rr of [6, 10]) { ctx.beginPath(); ctx.arc(x + 31, 49, rr, -0.8, 0.8); ctx.stroke(); }
      }
      caps(ctx, id, x + 28, 69, 9, MUTED, "center", 50, 800);
      S.buttons.push({ id, x, y: 29, w: 56, h: 44 });
    }

    // ---- compass strip: engraved tape with lubber line (v21 slimmer) ----
    const hdg = ((p.heading * 180 / Math.PI) % 360 + 360) % 360;
    panel(ctx, 490, 88, 300, 28);
    ctx.save(); ctx.beginPath(); ctx.rect(496, 91, 288, 22); ctx.clip();
    for (let d = -50; d <= 50; d += 5) {
      const hd = Math.round((hdg + d) / 5) * 5, x = 640 + (hd - hdg) * 2.6;
      const norm = ((hd % 360) + 360) % 360, card = { 0: "N", 90: "E", 180: "S", 270: "W" }[norm];
      ctx.strokeStyle = "rgba(234,223,194,0.6)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, 113); ctx.lineTo(x, norm % 15 === 0 ? 107 : 110); ctx.stroke();
      if (norm % 15 === 0) mono(ctx, card || String(norm), x, 105, card ? 13 : 11,
        card ? "#ffd98a" : PAPER, "center");
    }
    ctx.restore();
    ctx.fillStyle = RED; ctx.beginPath(); ctx.moveTo(634, 89); ctx.lineTo(646, 89); ctx.lineTo(640, 99); ctx.fill();
    ctx.strokeStyle = "rgba(255,122,95,0.8)"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(640, 99); ctx.lineTo(640, 114); ctx.stroke();

    // ---- left: post checklist ledger (paper, ruled, red margin) ----
    // v21 cockpit: checklist 302x242 -> 232x196 condensed (all 6 rows kept,
    // 19px pitch, 12.5px text) so the windshield centre opens 694 -> 800px.
    // Chase keeps the full ledger — the cover shot is judged on density.
    // v38 (Akmal: HUD mode kokpit ganggu): the chase columns (checklist /
    // airframe / valley chart / radio / approach) no longer stack inside the
    // cockpit on top of the parchment plates — that duplication walled off
    // both sides of the windshield. Cockpit keeps masthead + compass + one
    // objective pill + two compact corner plates + the gauge dash; every
    // number the columns carried (checklist count, pouches, airframe %,
    // feats, wind, strip distance, glide dev) lives on those plates.
    if (!cockpit) {
    const ck = { x: 22, y: 96, w: 302, h: 242, row: 27, font: 14.5, title: 20, trunc: 24, head: 72 };
    paper(ctx, ck.x, ck.y, ck.w, ck.h);
    ctx.strokeStyle = "rgba(168,58,44,0.55)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(ck.x + 36, ck.y + 8); ctx.lineTo(ck.x + 36, ck.y + ck.h - 32); ctx.stroke();
    serif(ctx, "Post Checklist", ck.x + 16, ck.y + 28, ck.title, INK, "left", ck.w - 92);
    caps(ctx, `No. ${String(sortie.id + 1).padStart(2, "0")}/12`, ck.x + ck.w - 16, ck.y + 20, 11, RED, "right", 70, 800);
    // cockpit ledger uses short forms that FIT the 232 column whole —
    // truncating the chase wording read as "Sawah Linta…" / "lanterns 5…"
    const goals = [
      [`Take off — ${sortie.from}`, S.phase !== "takeoff", ""],
      [`Thread lanterns ${S.gatesPassed.size}/6`, S.gatesPassed.size >= 6, "1200 ea"],
      ...(sortie.mission === "passenger"
        ? [[`Carry ${sortie.passenger.split(",")[0]} gently`, S.passengerComfort >= 70, `${Math.round(S.passengerComfort)}%`],
           [`Comfort above 70%`, S.passengerComfort >= 70, "grade"]]
        : S.world.mailTargets.map(mt => [sortie.mission === "fire"
            ? `Douse fire — ${mt.village}` : `Drop ${mt.kind}`, mt.done, "1500"])),
      [`Land at ${sortie.to}`, S.landed, "+12 st"],
      [`Beat lanterns-out clock`, S.timeLeft > 0 && (S.landed || S.gatesPassed.size >= 6), "grade"],
    ];
    const doneCount = goals.filter(g => g[1]).length;
    caps(ctx, `${doneCount} of ${goals.length} done`, ck.x + ck.w - 16, ck.y + 37, 10.5, "#7a6440", "right", 140, 700);
    rule(ctx, ck.x + 16, ck.y + 44, ck.x + ck.w - 16, "rgba(36,26,16,0.75)", 1.4);
    goals.forEach(([txt, done, pts], i) => {
      const y = ck.y + ck.head + i * ck.row;
      ctx.strokeStyle = "rgba(122,100,64,0.35)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(ck.x + 12, y + 6); ctx.lineTo(ck.x + ck.w - 12, y + 6); ctx.stroke();
      ctx.strokeStyle = done ? TEAL : "rgba(36,26,16,0.8)"; ctx.lineWidth = 1.6;
      ctx.strokeRect(ck.x + 16, y - 11, 13, 13);
      if (done) { ctx.strokeStyle = TEAL; ctx.lineWidth = 2.6; ctx.beginPath();
        ctx.moveTo(ck.x + 18, y - 5); ctx.lineTo(ck.x + 22, y); ctx.lineTo(ck.x + 31, y - 12); ctx.stroke(); }
      ctx.fillStyle = done ? "#4c6b5e" : INK; ctx.textAlign = "left";
      let lf = ck.font; ctx.font = `${done ? 600 : 700} ${lf}px ${SANS}`;
      const avail = ck.w - 42 - (pts ? 62 : 18);
      while (ctx.measureText(txt).width > avail && lf > 11) { lf -= 0.5; ctx.font = `${done ? 600 : 700} ${lf}px ${SANS}`; }
      ctx.fillText(txt, ck.x + 42, y);
      if (pts) mono(ctx, pts, ck.x + ck.w - 14, y, 11.5, done ? TEAL : "#8a6a34", "right", 56);
      // v22: no strikethrough on done rows — tick + teal already say done,
      // and the strike line through the text hurt readability at 640px.
    });
    const front = LP.DATA.windFronts[sortie.wind];
    ctx.fillStyle = ENAMEL; ctx.fillRect(ck.x + 8, ck.y + ck.h - 30, ck.w - 16, 22);
    ctx.strokeStyle = "rgba(195,154,74,0.8)"; ctx.lineWidth = 1; ctx.strokeRect(ck.x + 8, ck.y + ck.h - 30, ck.w - 16, 22);
    const lpH = S.loadPlan(S.sortie.id);
    caps(ctx, S.phase === "takeoff" ? `W throttle · rotate · load ${lpH.towKg} kg`
      : `Stall ${lpH.stallKt} kt · load ${lpH.towKg} kg · fuel ~${LP.HUD.fmtTime(lpH.enduranceSec)}`,
      ck.x + ck.w / 2, ck.y + ck.h - 15, 10.5, "#a8d8ce", "center", ck.w - 24, 800);
    } // end chase checklist

    // ---- right: airframe plate — technical diagram + damage table ----
    // v21 cockpit: 240x212 -> 204x186, blueprint scaled 0.78, damage rows
    // kept but compact; the rows of 0s no longer squeeze the windshield.
    if (!cockpit) {
    const af = { x: 1018, y: 96, w: 240, h: 224, bh: 96, s: 0.94 };
    panel(ctx, af.x, af.y, af.w, af.h);
    caps(ctx, "Airframe", af.x + 16, af.y + 22, 13, BRASS_HI, "left", 110, 800);
    mono(ctx, Math.round(100 - p.damage) + "%", af.x + af.w - 16, af.y + 24, 19,
      p.damage > 55 ? "#ff7a5f" : PAPER_HI, "right", 80);
    caps(ctx, `sound · feats ${S.feats.size}/12`, af.x + af.w - 16, af.y + 37, 10, MUTED, "right", 150, 700);
    // blueprint field
    const bx = af.x + 12, by = af.y + 42, bw2 = af.w - 24;
    ctx.fillStyle = "#16211d"; ctx.fillRect(bx, by, bw2, af.bh);
    ctx.strokeStyle = "rgba(127,180,168,0.16)"; ctx.lineWidth = 1;
    for (let gx = bx + 12; gx < bx + bw2; gx += 12) { ctx.beginPath(); ctx.moveTo(gx, by); ctx.lineTo(gx, by + af.bh); ctx.stroke(); }
    for (let gy = by + 12; gy < by + af.bh; gy += 12) { ctx.beginPath(); ctx.moveTo(bx, gy); ctx.lineTo(bx + bw2, gy); ctx.stroke(); }
    ctx.strokeStyle = "rgba(195,154,74,0.55)"; ctx.strokeRect(bx, by, bw2, af.bh);
    const cx = af.x + af.w / 2, cy = by + af.bh / 2, as = af.s;
    const partFill = v => v > 55 ? "rgba(200,80,60,0.75)" : v > 25 ? "rgba(216,160,90,0.65)" : "rgba(234,223,194,0.20)";
    const poly = (pts, fill) => { ctx.fillStyle = fill; ctx.beginPath();
      pts.forEach((q, i) => i ? ctx.lineTo(cx + q[0] * as, cy + q[1] * as) : ctx.moveTo(cx + q[0] * as, cy + q[1] * as));
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(244,236,214,0.9)"; ctx.lineWidth = 1.3; ctx.stroke(); };
    poly([[-8, -12], [-88, -3], [-88, 5], [-8, 10]], partFill(p.parts.wingL));
    poly([[8, -12], [88, -3], [88, 5], [8, 10]], partFill(p.parts.wingR));
    ctx.strokeStyle = "rgba(244,236,214,0.4)"; ctx.lineWidth = 1;
    for (const sx of [-1, 1]) for (const wx of [26, 44, 62, 78]) {
      ctx.beginPath(); ctx.moveTo(cx + sx * wx * as, cy + (-10 + wx * 0.09) * as); ctx.lineTo(cx + sx * wx * as, cy + (9 - wx * 0.05) * as); ctx.stroke(); }
    poly([[-6, 34], [-38, 41], [-38, 49], [-6, 46]], partFill(p.parts.tail));
    poly([[6, 34], [38, 41], [38, 49], [6, 46]], partFill(p.parts.tail));
    ctx.fillStyle = partFill(p.parts.fuselage);
    ctx.beginPath(); ctx.ellipse(cx, cy + 3 * as, 12 * as, 47 * as, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = "rgba(244,236,214,0.9)"; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.strokeStyle = "rgba(244,236,214,0.35)";
    for (const fy of [-26, -12, 12, 26]) { ctx.beginPath(); ctx.moveTo(cx - 10 * as, cy + fy * as); ctx.lineTo(cx + 10 * as, cy + fy * as); ctx.stroke(); }
    ctx.fillStyle = "rgba(127,180,200,0.75)"; ctx.beginPath(); ctx.ellipse(cx, cy - 16 * as, 7 * as, 13 * as, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = "rgba(244,236,214,0.9)"; ctx.stroke();
    ctx.fillStyle = partFill(p.parts.engine); ctx.beginPath(); ctx.arc(cx, cy - 42 * as, 11 * as, 0, 6.29); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "rgba(244,236,214,0.85)"; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(cx - 24 * as, cy - 50 * as); ctx.lineTo(cx + 24 * as, cy - 50 * as); ctx.stroke();
    poly([[-22, 10], [-12, 10], [-12, 26], [-22, 26]], partFill(p.parts.gear));
    poly([[12, 10], [22, 10], [22, 26], [12, 26]], partFill(p.parts.gear));
    ctx.fillStyle = "rgba(10,12,10,0.9)";
    ctx.beginPath(); ctx.arc(cx - 17 * as, cy + 18 * as, 4 * as, 0, 6.29); ctx.arc(cx + 17 * as, cy + 18 * as, 4 * as, 0, 6.29); ctx.fill();
    // v57 blueprint dressing: red wingtips + cheatline + span dimension
    // line — the plain outline read as a wireframe doodle next to the
    // dense plates around it; livery marks tie it to the hero plane.
    poly([[-88, -3], [-76, -4.6], [-76, 6.2], [-88, 5]], "rgba(200,80,60,0.8)");
    poly([[88, -3], [76, -4.6], [76, 6.2], [88, 5]], "rgba(200,80,60,0.8)");
    ctx.strokeStyle = "rgba(216,120,90,0.85)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx - 9 * as, cy - 30 * as); ctx.lineTo(cx - 9 * as, cy + 34 * as);
    ctx.moveTo(cx + 9 * as, cy - 30 * as); ctx.lineTo(cx + 9 * as, cy + 34 * as); ctx.stroke();
    ctx.strokeStyle = "rgba(195,154,74,0.6)"; ctx.lineWidth = 1;
    const dimY = by + af.bh - 7;
    ctx.beginPath(); ctx.moveTo(cx - 88 * as, dimY); ctx.lineTo(cx + 88 * as, dimY);
    for (const dx of [-88, 0, 88]) { ctx.moveTo(cx + dx * as, dimY - 3); ctx.lineTo(cx + dx * as, dimY + 3); }
    ctx.stroke();
    // damage table, two columns of ruled rows with wear bars
    const rows = [["ENG", p.parts.engine], ["WING L", p.parts.wingL], ["WING R", p.parts.wingR],
      ["TAIL", p.parts.tail], ["GEAR", p.parts.gear], ["FUSE", p.parts.fuselage]];
    const colW = (af.w - 32) / 2;
    rows.forEach(([k, v], i) => {
      const x = af.x + 16 + (i % 2) * colW, y = by + af.bh + 16 + ((i / 2) | 0) * 14;
      caps(ctx, k, x, y, 9.5, MUTED, "left", 40, 800);
      ctx.fillStyle = "rgba(234,223,194,0.14)"; ctx.fillRect(x + 42, y - 8, 26, 6);
      ctx.fillStyle = v > 55 ? "#d96a55" : v > 25 ? "#e0aa5e" : TEAL;
      ctx.fillRect(x + 42, y - 8, 26 * Math.min(1, v / 100), 6);
      // v22: damage number pulled 6px left — it sat 4px from the next
      // column's label (ENG 0WING L); now the gap reads at 640px and the
      // right margin matches the 16px left margin.
      mono(ctx, String(Math.round(v)), x + colW - 10, y, 11, PAPER, "right", 22);
    });
    // v22 (Akmal approved): airframe FUEL bar removed — the bottom gauge
    // row already carries FUEL with dial + value window. Replaced with
    // POUCHES aboard: live drop inventory (S.pouchesLeft, decremented by
    // dropMail) shown nowhere else as aboard count — masthead/checklist
    // show mail DELIVERED, which cannot tell you if a drop is still
    // possible. Two envelope slots, filled = still aboard.
    const consH = S.consequence();
    caps(ctx, consH ? `${consH.part} ${consH.dmg}% — ${consH.effect}` : "all surfaces true",
      af.x + af.w / 2, af.y + af.h - 28, 9.5, consH ? "#ff9a7a" : MUTED, "center", af.w - 20, 800);
    const pouchY = af.y + af.h - 12;
    caps(ctx, sortie.mission === "fire" ? "Water" : sortie.mission === "passenger" ? "Comfort" : "Pouches",
      af.x + 16, pouchY, 10.5, MUTED, "left", 62, 800);
    const envW = sortie.mission === "fire" ? 21 : 28, envX = af.x + 92;
    if (sortie.mission === "passenger") { // comfort bar instead of envelopes
      ctx.fillStyle = "rgba(234,223,194,0.12)"; ctx.fillRect(envX, pouchY - 10, 86, 11);
      ctx.fillStyle = S.passengerComfort >= 70 ? "#7fc48a" : "#ff9a5f";
      ctx.fillRect(envX, pouchY - 10, 86 * S.passengerComfort / 100, 11);
      ctx.strokeStyle = "rgba(195,154,74,0.8)"; ctx.lineWidth = 1;
      ctx.strokeRect(envX, pouchY - 10, 86, 11);
    }
    for (let i = 0; i < (sortie.mission === "fire" ? 1 : sortie.mission === "passenger" ? 0 : 2); i++) {
      const aboard = i < S.pouchesLeft, ex = envX + i * (envW + 5), ey = pouchY - 11;
      ctx.fillStyle = aboard ? (sortie.mission === "fire" ? "#3d9bc4" : "#e8d9ae") : "rgba(234,223,194,0.10)";
      ctx.fillRect(ex, ey, envW, 13);
      ctx.strokeStyle = aboard ? "#8a6a34" : "rgba(179,163,127,0.55)"; ctx.lineWidth = 1.1;
      ctx.strokeRect(ex, ey, envW, 13);
      ctx.strokeStyle = aboard ? "rgba(122,74,44,0.85)" : "rgba(179,163,127,0.45)";
      ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + envW / 2, ey + 7.5); ctx.lineTo(ex + envW, ey); ctx.stroke();
      if (aboard) { ctx.fillStyle = RED; ctx.fillRect(ex + envW - 6, ey + 2, 4, 4.5); }
    }
    mono(ctx, sortie.mission === "passenger" ? `${Math.round(S.passengerComfort)}%`
      : sortie.mission === "fire" ? (S.pouchesLeft > 0 ? "FULL" : "SCOOP RIVER")
      : `${S.pouchesLeft} ABOARD`,
      af.x + af.w - 16, pouchY, 11.5,
      sortie.mission === "passenger" ? (S.passengerComfort >= 70 ? PAPER_HI : "#ff7a5f")
        : S.pouchesLeft > 0 ? PAPER_HI : "#ff7a5f", "right", 64);
    } // end chase airframe

    // ---- valley chart: clean survey sheet (v33 rebuild) ----
    // v32 diagnosis (Akmal: "map jelek"): contour ellipses + ridge hachures +
    // horizontal terrace bands + tree dots + dense graticule all stacked in a
    // 174x118 panel = scribble; river/route thin and lost, labels tiny.
    // v33: ONE terrain idea — two smooth hill masses with terrace lines
    // parallel to their edges, pale valley floor between; thick teal river,
    // haloed red dashed route DEP->gates->ARR, big numbered gate diamonds,
    // backed DEP/ARR + wind plates. Same outer paper rect/position, so the
    // cover composition Akmal approved does not move; only the map improves.
    if (!cockpit) { ctx.save();
    ctx.translate(0, -46); // v46: room for the taller complete TPP bar
    paper(ctx, 22, 412, 190, 182);
    caps(ctx, "Valley Chart", 34, 434, 13, INK, "left", 118, 800);
    mono(ctx, `S.${sortie.id + 1}`, 200, 434, 12, RED, "right", 44);
    rule(ctx, 34, 440, 200, "rgba(36,26,16,0.7)", 1.2);
    const MX0 = 30, MY0 = 446, MW = 174, MH = 118;
    const mx = x => 117 + x * 0.16, mz = z => 578 - (z + 400) * 0.026;
    // late sorties curve wider than the panel: clamp markers/route to the
    // chart inset so gates stay whole inside the border (cover unaffected)
    const cxm = x => Math.max(43, Math.min(191, mx(x)));
    ctx.save(); ctx.beginPath(); ctx.rect(MX0, MY0, MW, MH); ctx.clip();
    // valley floor: pale survey wash
    const vg2 = ctx.createLinearGradient(MX0, MY0, MX0 + MW, MY0);
    vg2.addColorStop(0, "#d8dcb4"); vg2.addColorStop(0.5, "#efe6c4"); vg2.addColorStop(1, "#d8dcb4");
    ctx.fillStyle = vg2; ctx.fillRect(MX0, MY0, MW, MH);
    // faint graticule only (3+3) — reference, not texture
    ctx.strokeStyle = "rgba(122,100,64,0.20)"; ctx.lineWidth = 1;
    for (const gx of [73.5, 117, 160.5]) { ctx.beginPath(); ctx.moveTo(gx, MY0); ctx.lineTo(gx, MY0 + MH); ctx.stroke(); }
    for (const gy of [475.5, 505, 534.5]) { ctx.beginPath(); ctx.moveTo(MX0, gy); ctx.lineTo(MX0 + MW, gy); ctx.stroke(); }
    // hill masses: smooth edge curve per side; stepped terrace bands parallel
    // to the edge (offset copies), ridge line clean — no hachures/contours/dots
    const hillEdge = (sd, z) => 117 + sd * (58 + 13 * Math.sin(z / 620 + sd * 1.2) + 5 * Math.sin(z / 260));
    for (const sd of [-1, 1]) {
      for (const [off, col] of [[0, "rgba(126,148,96,0.55)"], [13, "rgba(104,128,78,0.55)"], [26, "rgba(84,108,64,0.60)"]]) {
        ctx.fillStyle = col; ctx.beginPath();
        ctx.moveTo(sd < 0 ? MX0 : MX0 + MW, MY0);
        for (let z = 5100; z >= -400; z -= 160) ctx.lineTo(hillEdge(sd, z) + sd * off, mz(z));
        ctx.lineTo(sd < 0 ? MX0 : MX0 + MW, MY0 + MH); ctx.closePath(); ctx.fill();
      }
      // terrace lines following the edge
      ctx.strokeStyle = "rgba(240,230,196,0.55)"; ctx.lineWidth = 1.3;
      for (const off of [13, 26]) { ctx.beginPath();
        for (let z = -400; z <= 5100; z += 160) { const x = hillEdge(sd, z) + sd * off, y = mz(z);
          z === -400 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
        ctx.stroke(); }
      // clean ridge line
      ctx.strokeStyle = "rgba(92,74,48,0.85)"; ctx.lineWidth = 2; ctx.lineJoin = "round"; ctx.beginPath();
      for (let z = -400; z <= 5100; z += 160) { const x = hillEdge(sd, z), y = mz(z);
        z === -400 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
      ctx.stroke();
    }
    // river: cream bank halo, thick teal channel, pale centre highlight
    const riverX = z => mx(165 * Math.sin(z / 730) + 52 * Math.sin(z / 310 + 1.7) - 55);
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    for (const [w2, col] of [[8.5, "rgba(244,236,214,0.85)"], [5.2, "rgba(38,116,128,0.95)"], [1.7, "rgba(168,216,214,0.85)"]]) {
      ctx.strokeStyle = col; ctx.lineWidth = w2; ctx.beginPath();
      for (let z = -400; z <= 5100; z += 110) { const x = riverX(z), y = mz(z);
        z === -400 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
      ctx.stroke();
    }
    // strips: dark runway slab, white centreline dashes, threshold bars
    for (const [zTop, zBot] of [[4920, 4380], [120, -420]]) {
      const yT = mz(zTop), yB = mz(zBot);
      ctx.fillStyle = "rgba(244,236,214,0.9)"; ctx.fillRect(mx(0) - 6, yT - 1.5, 12, yB - yT + 3);
      ctx.fillStyle = "#4c4234"; ctx.fillRect(mx(0) - 4.5, yT, 9, yB - yT);
      ctx.strokeStyle = PAPER_HI; ctx.lineWidth = 1.6; ctx.setLineDash([3.5, 3]);
      ctx.beginPath(); ctx.moveTo(mx(0), yT + 1); ctx.lineTo(mx(0), yB - 1); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = PAPER_HI;
      ctx.fillRect(mx(0) - 4.5, yT, 9, 2.2); ctx.fillRect(mx(0) - 4.5, yB - 2.2, 9, 2.2);
    }
    // plotted route: wide paper halo under a bold red dash, DEP -> gates -> ARR
    for (const [w2, col] of [[6, "rgba(250,244,224,0.92)"], [3, "rgba(176,44,32,0.96)"]]) {
      ctx.strokeStyle = col; ctx.lineWidth = w2; ctx.setLineDash([6.5, 4.5]); ctx.beginPath();
      ctx.moveTo(mx(0), mz(-300));
      S.world.gates.forEach(g => ctx.lineTo(cxm(g.x), mz(g.z)));
      ctx.lineTo(mx(0), mz(4650)); ctx.stroke(); ctx.setLineDash([]);
    }
    // mail drops: purple envelope, white border (drawn under gates)
    S.world.mailTargets.forEach(mt => {
      const ex = cxm(mt.x), ey = mz(mt.z);
      ctx.fillStyle = "rgba(250,244,224,0.95)"; ctx.fillRect(ex - 9, ey - 6.5, 18, 13);
      ctx.fillStyle = mt.done ? TEAL : "#7a4a9e"; ctx.fillRect(ex - 7.5, ey - 5, 15, 10);
      ctx.strokeStyle = PAPER_HI; ctx.lineWidth = 1.4; ctx.beginPath();
      ctx.moveTo(ex - 7.5, ey - 5); ctx.lineTo(ex, ey + 1.2); ctx.lineTo(ex + 7.5, ey - 5); ctx.stroke();
    });
    // lantern gates: big numbered diamonds, sequence readable at panel size;
    // passed = teal, next = red with survey ring, ahead = amber
    S.world.gates.forEach((g, i) => {
      const gx = cxm(g.x), gy = mz(g.z), r = i === S.nextGate ? 9.5 : 8.5;
      if (i === S.nextGate) { ctx.strokeStyle = "rgba(176,44,32,0.9)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(gx, gy, 13.5 + Math.sin(S.t * 4) * 1.6, 0, 6.29); ctx.stroke(); }
      ctx.fillStyle = S.gatesPassed.has(i) ? "#2e7d6b" : i === S.nextGate ? "#c03a2a" : "#e8a83e";
      ctx.beginPath(); ctx.moveTo(gx, gy - r); ctx.lineTo(gx + r * 0.78, gy); ctx.lineTo(gx, gy + r); ctx.lineTo(gx - r * 0.78, gy);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(250,244,224,0.95)"; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.stroke();
      ctx.font = `800 11.5px ${MONO}`; ctx.textAlign = "center";
      ctx.strokeStyle = "rgba(20,14,8,0.65)"; ctx.lineWidth = 2.6; ctx.strokeText(String(i + 1), gx, gy + 4);
      ctx.fillStyle = "#fff8ea"; ctx.fillText(String(i + 1), gx, gy + 4);
    });
    // DEP / ARR designators: backed plates fully inside the chart border
    for (const [txt, ly] of [["ARR 36", 484], ["DEP 18", 556]]) {
      ctx.fillStyle = "rgba(250,244,224,0.96)"; ctx.fillRect(mx(0) + 8, ly - 11, 56, 16);
      ctx.strokeStyle = "rgba(92,74,52,0.85)"; ctx.lineWidth = 1; ctx.strokeRect(mx(0) + 8, ly - 11, 56, 16);
      caps(ctx, txt, mx(0) + 36, ly + 1, 11, "#4c3a24", "center", 52, 800);
    }
    // wind plate top-right inside chart: bold arrow + kt, clear of ARR label
    { const front = LP.DATA.windFronts[sortie.wind], wx = 174, wy = 452;
      ctx.fillStyle = "rgba(250,244,224,0.96)"; ctx.fillRect(146, 443, 56, 27);
      ctx.strokeStyle = "rgba(92,74,52,0.85)"; ctx.lineWidth = 1; ctx.strokeRect(146, 443, 56, 27);
      ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.lineCap = "round"; ctx.beginPath();
      ctx.moveTo(wx - front.dir * 10, wy); ctx.lineTo(wx + front.dir * 8, wy); ctx.stroke();
      ctx.fillStyle = INK; ctx.beginPath();
      ctx.moveTo(wx + front.dir * 14, wy); ctx.lineTo(wx + front.dir * 6, wy - 4.2);
      ctx.lineTo(wx + front.dir * 6, wy + 4.2); ctx.closePath(); ctx.fill();
      // v58 polish: bare "0 KT" read as airspeed; label it WIND.
      mono(ctx, "WIND " + Math.round(S.windNow) + " KT", wx, wy + 13.5, 9, "#4c3a24", "center"); }
    // plane marker: white halo disc + red arrow + heading tick
    { const px2 = cxm(p.x), py2 = mz(p.z);
      ctx.fillStyle = "rgba(250,244,224,0.92)"; ctx.beginPath(); ctx.arc(px2, py2, 12.5, 0, 6.29); ctx.fill();
      ctx.strokeStyle = "rgba(176,44,32,0.9)"; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.save(); ctx.translate(px2, py2); ctx.rotate(p.heading);
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(0, -11); ctx.stroke();
      ctx.fillStyle = "#c03a2a"; ctx.beginPath(); ctx.moveTo(0, -10.5); ctx.lineTo(6.8, 7.5); ctx.lineTo(0, 3.6); ctx.lineTo(-6.8, 7.5);
      ctx.closePath(); ctx.fill(); ctx.strokeStyle = PAPER_HI; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.restore(); }
    ctx.restore();
    ctx.strokeStyle = "rgba(36,26,16,0.75)"; ctx.lineWidth = 1.2; ctx.strokeRect(MX0, MY0, MW, MH);
    // footer: north arrow + scale bar, labels anchored under their own ticks
    ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(42, 569); ctx.lineTo(47.5, 581); ctx.lineTo(36.5, 581); ctx.closePath(); ctx.fill();
    mono(ctx, "N", 42, 593, 11, INK, "center");
    for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? PAPER_HI : INK; ctx.fillRect(92 + i * 23, 574, 23, 5.5); }
    ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.strokeRect(92, 574, 92, 5.5);
    caps(ctx, "0", 92, 593, 10, "#5c4a34", "center", 20, 700);
    caps(ctx, "1 km", 138, 593, 10, "#5c4a34", "center", 46, 700);
    caps(ctx, "2", 184, 593, 10, "#5c4a34", "center", 20, 700);
    ctx.restore(); } // end chase valley chart

    // ---- next-objective reticle: corner brackets + order plate ----
    const target = S.nextGate < 6 ? S.world.gates[S.nextGate]
      : (S.world.mailTargets.find(m => !m.done && !m.attempted) || { x: 0, y: 20, z: 4650 });
    if (S._proj && S.screen === "fly") {
      const s = S._proj([target.x, target.y || 20, target.z]);
      // metres at the same 0.55 scale as the directive pill (the reticle
      // label used raw world units before — two different distances)
      const dist = Math.round(Math.hypot(target.x - p.x, target.z - p.z) * 0.55);
      // v63 (Akmal: tanda gate cuma muncul di gate): the marker is
      // drawn only where the gate actually is. No clamping into the
      // frame — a gate off-screen or behind gets no floating sign
      // (the objective pill still carries distance/climb).
      if (s && s[0] > 24 && s[0] < 1256 && s[1] > 96 && s[1] < 560) {
        const x = s[0], y = s[1];
        ctx.strokeStyle = "#ffd98a"; ctx.lineWidth = 2.6;
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          ctx.beginPath();
          ctx.moveTo(x + sx * 30, y + sy * 18); ctx.lineTo(x + sx * 30, y + sy * 30); ctx.lineTo(x + sx * 18, y + sy * 30);
          ctx.stroke();
        }
        lantern(ctx, x, y, 30, "#ffd98a", S.nextGate < 6);
        // v47: the old reticle label plate duplicated the directive pill
        // (gate/climb/metres) and peeked out from behind the radio log —
        // removed; brackets + lantern + distance sign carry the gate.
        // v47 (Akmal: gate tanda jarak meter): a distance sign hung off
        // the gate reticle — big metres, gate number, leader line back to
        // the ring centre. Offset right-down so the plane threading the
        // ring never covers it; clamped inside the frame.
        // v63 (Akmal: tanda gate muncul jarak beberapa ratus meter):
        // the distance tag only appears inside 450 m of the gate.
        if (S.nextGate < 6 && dist <= 450) {
          // v49 (Akmal: info gate masih jelek): the 92x38 dark chip read
          // as a stray box over the ring. Now a hung paper post-tag —
          // cream stock, red string from the reticle, lantern seal,
          // GATE n/6 over big metres — same material family as the
          // checklist ledger, clear of the radio log (bottom <= 488).
          const tw = 152, th = 54;
          // anchored to the gate: right-down of the ring, flipping
          // side only so the tag itself stays whole inside the frame
          const sx49 = x + 134 + tw / 2 > 1256 ? x - 134 : x + 134;
          let sy49 = y + 66 + th / 2 > 540 ? y - 66 : y + 66;
          // v66: tag bottom merged into radio log top border (494);
          // keep an 8px gap when the tag sits over the radio strip
          if (!cockpit && sx49 + tw / 2 > 362 && sx49 - tw / 2 < 918)
            sy49 = Math.min(sy49, 486 - th / 2);
          const tx = sx49 - tw / 2, ty = sy49 - th / 2;
          ctx.strokeStyle = "rgba(168,58,44,0.95)"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(x + 22, y + 22);
          ctx.quadraticCurveTo((x + 22 + tx + 16) / 2, Math.min(y + 22, ty) - 14, tx + 16, ty + 2);
          ctx.stroke();
          ctx.fillStyle = "#ffd98a"; ctx.beginPath(); ctx.arc(x + 22, y + 22, 3.2, 0, 6.29); ctx.fill();
          paper(ctx, tx, ty, tw, th);
          ctx.fillStyle = RED; ctx.fillRect(tx + 5, ty + 5, tw - 10, 3);
          lantern(ctx, tx + 24, ty + th / 2 + 3, 30, RED, true);
          ctx.strokeStyle = "rgba(36,26,16,0.35)"; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(tx + 44, ty + 12); ctx.lineTo(tx + 44, ty + th - 8); ctx.stroke();
          caps(ctx, `Gate ${S.nextGate + 1}/6 · jarak`, tx + 99, ty + 21, 10.5, "#7a4a22", "center", 94, 800);
          mono(ctx, dist + " M", tx + 99, ty + 44, 23, INK, "center", 94);
        }
      }
    }
    // v49 (Akmal: info pouch lead ilangin): mail-drop lead marker removed.

    // ---- headline: editorial order band, not a cartoon shout ----
    if (S.headline && S.t < S.headlineUntil) {
      // v21: headline h52 -> h44 at y122 (compass now ends 116), 22px —
      // compass + headline no longer stack into a slab eating the sky.
      ctx.font = `700 22px ${SERIF}`; ls(ctx, 3);
      let hw = ctx.measureText(S.headline).width; ls(ctx, 0);
      // band must fit the sub-line too (bank frame: sub overflowed both ends)
      let sw = 0;
      if (S.headlineSub) { ctx.font = `800 10.5px ${SANS}`; ls(ctx, 1.47);
        sw = ctx.measureText(S.headlineSub.toUpperCase()).width; ls(ctx, 0); }
      // v59 (Akmal: naikin lagi biar ga nutupin bar kokpit): cockpit band
      // 148 -> 124, bottom 168 — clear of the canopy arch bar + medallion
      // below, still 8px clear of compass (ends 116), ~aligned chase 122.
      const bw = Math.min(760, Math.max(hw + 96, sw + 72)), bx = 640 - bw / 2, bh = S.headlineSub ? 44 : 34, hy = cockpit ? 124 : 122;
      ctx.fillStyle = "rgba(16,22,19,0.84)"; ctx.fillRect(bx, hy, bw, bh);
      ctx.strokeStyle = "rgba(195,154,74,0.9)"; ctx.lineWidth = 1.6; ctx.strokeRect(bx, hy, bw, bh);
      ctx.strokeStyle = "rgba(195,154,74,0.4)"; ctx.lineWidth = 1;
      ctx.strokeRect(bx + 4, hy + 4, bw - 8, bh - 8);
      lantern(ctx, bx + 23, hy + bh / 2, 20, BRASS_HI, true);
      lantern(ctx, bx + bw - 23, hy + bh / 2, 20, BRASS_HI, true);
      ls(ctx, 3); serif(ctx, S.headline, 640, hy + (S.headlineSub ? 22 : 24), 22, "#ffd98a", "center", bw - 96); ls(ctx, 0);
      if (S.headlineSub) caps(ctx, S.headlineSub, 640, hy + 37, 10.5, PAPER, "center", bw - 72, 700);
    }

    // ---- v36 objective pill: next-gate directive + discipline ladder ----
    // v38: in cockpit the headline band and the pill said the same thing
    // stacked — pill yields while a headline is up, returns when it fades.
    if (!(cockpit && S.headline && S.t < S.headlineUntil)) {
      const g = S.world && S.nextGate < 6 ? S.world.gates[S.nextGate] : null;
      let directive;
      if (S.phase === "takeoff") directive = "TAKE OFF · ROTATE AT SPEED";
      else if (g) {
        const distM = Math.max(0, Math.round(Math.hypot(g.x - p.x, g.z - p.z) * 0.55));
        const dFt = Math.round((g.y - p.y) * 3.1);
        directive = `GATE ${S.nextGate + 1}/6 · ${distM} M · ${dFt > 25 ? "CLIMB +" + dFt + " FT" : dFt < -25 ? "DESCEND " + dFt + " FT" : "LEVEL — THREAD IT"}`;
      } else directive = `LAND AT ${sortie.to.toUpperCase()} · SLOW · FLAPS`;
      const txt = `${directive}   ·   DISCIPLINE ×${S.discipline.toFixed(1)} ${S.disciplineRung()}`;
      ctx.font = `800 12px ${SANS}`;
      const pw = Math.min(640, ctx.measureText(txt).width + 120), px = 640 - pw / 2, py = 172;
      ctx.fillStyle = "rgba(16,22,19,0.82)"; ctx.fillRect(px, py, pw, 28);
      ctx.strokeStyle = "rgba(195,154,74,0.85)"; ctx.lineWidth = 1.3; ctx.strokeRect(px, py, pw, 28);
      caps(ctx, txt, 640, py + 18, 12, "#ffd98a", "center", pw - 24, 800);
      // discipline meter under the pill text edge
      ctx.fillStyle = "rgba(234,223,194,0.18)"; ctx.fillRect(px + 10, py + 23, pw - 20, 3);
      ctx.fillStyle = "#e8a33d"; ctx.fillRect(px + 10, py + 23, (pw - 20) * (S.discipline - 1) / 2, 3);
    }

    // ---- radio log strip ----
    // v38: radio log is chase-only; in cockpit the keeper line would wall
    // the left windshield — the corner plate carries wind/front instead.
    if (!cockpit) {
      panel(ctx, 362, 494, 556, 46); // v46: lifted clear of taller TPP bar
      caps(ctx, "Radio log", 378, 514, 11, BRASS_HI, "left", 110, 800);
      for (let i = 0; i < 4; i++) { ctx.fillStyle = i < 3 ? "#6fe0a0" : "rgba(234,223,194,0.25)";
        ctx.fillRect(378 + i * 8, 532 - i * 3.4, 5, 4 + i * 3.4); }
      caps(ctx, LP.DATA.keepers[sortie.wind].name, 486, 514, 12, PAPER_HI, "left", 414, 800);
      serif(ctx, "“" + (S.radio || "") + "”", 486, 534, 14.5, PAPER, "left", 418, true);
    }

    // ---- divert-or-push: two stamped work orders ----
    if (S.decision && S.decision.state === "pending") {
      const orders = [["decide-divert", 352, "1", "Divert Wide", TEAL,
          ["+20 s light · calm air", "+300 pts · discipline safe"]],
        ["decide-push", 652, "2", "Push Through", RED,
          ["+800 pts · rough air", "Gusts shove · discipline at risk"]]];
      for (const [id, x, num, title, accent, lines] of orders) {
        const oy = cockpit ? 424 : 414; paper(ctx, x, oy, 276, 70);
        ctx.fillStyle = accent; ctx.fillRect(x, oy, 276, 7);
        stamp(ctx, x + 38, oy + 36, 20, num, accent, -0.1);
        serif(ctx, title, x + 72, oy + 34, 20, INK, "left", 192);
        lines.forEach((l, i) => caps(ctx, l, x + 73, oy + 51 + i * 14, 10.5, "#5c4a34", "left", 194, 700));
        S.buttons.push({ id, x, y: oy, w: 276, h: 70 });
      }
    }

    // ---- approach profile: graph-paper glide plot ----
    // v21: was a mostly-empty box. Now a real instrument: shaded glide
    // corridor, altitude ticks (ft), distance ticks (m), deviation in ft,
    // sink rate — every number live from the flight model.
    if (!cockpit && S.nextGate >= 6) {
      const ap = { x: 1018, y: 316, w: 240, h: 158 };
      panel(ctx, ap.x, ap.y, ap.w, ap.h);
      caps(ctx, "Approach Profile", ap.x + 16, ap.y + 23, 12.5, BRASS_HI, "left", ap.w - 32, 800);
      const px = ap.x + 34, py = ap.y + 32, pw = ap.w - 50, ph = ap.h - 98;
      ctx.fillStyle = "#101713"; ctx.fillRect(px, py, pw, ph);
      ctx.strokeStyle = "rgba(127,180,168,0.18)"; ctx.lineWidth = 1;
      for (let gx = px + pw / 4; gx < px + pw; gx += pw / 4) { ctx.beginPath(); ctx.moveTo(gx, py); ctx.lineTo(gx, py + ph); ctx.stroke(); }
      for (let gy = py + ph / 3; gy < py + ph; gy += ph / 3) { ctx.beginPath(); ctx.moveTo(px, gy); ctx.lineTo(px + pw, gy); ctx.stroke(); }
      const strip = S.world.strips[1], dist = Math.max(0, strip.z0 - p.z);
      // glide geometry: x = distance to strip (1400m..0), y = altitude ft
      const gxOf = d => px + pw - 14 - Math.min(1, d / 1400) * (pw - 24);
      const gyOf = ft => py + ph - 8 - Math.min(1, Math.max(0, ft) / 420) * (ph - 20);
      const idealFt = d => (60 + d * 0.055) * 3.1 - 186; // glide path above strip datum
      // corridor band ±45 ft around the glide path
      ctx.fillStyle = "rgba(111,224,160,0.20)"; ctx.beginPath();
      ctx.moveTo(gxOf(1400), gyOf(idealFt(1400) + 45)); ctx.lineTo(gxOf(0), gyOf(idealFt(0) + 45));
      ctx.lineTo(gxOf(0), gyOf(Math.max(0, idealFt(0) - 45))); ctx.lineTo(gxOf(1400), gyOf(idealFt(1400) - 45));
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#7fd6a8"; ctx.lineWidth = 2; ctx.setLineDash([6, 4]); ctx.beginPath();
      ctx.moveTo(gxOf(1400), gyOf(idealFt(1400))); ctx.lineTo(gxOf(0), gyOf(Math.max(0, idealFt(0))));
      ctx.stroke(); ctx.setLineDash([]);
      // altitude tick labels (ft) inside the left margin of the plot
      for (const ft of [0, 150, 300]) mono(ctx, String(ft), px - 4, gyOf(ft) + 3.5, 9.5, MUTED, "right");
      caps(ctx, "ft", px - 4, py + 9, 9, MUTED, "right", 24, 700);
      // distance tick labels under the plot
      for (const d of [1400, 700, 0]) mono(ctx, d === 0 ? "STRIP" : String(d), gxOf(d), py + ph + 13, 9.5, MUTED, "center");
      // strip block at the touchdown end
      ctx.fillStyle = "#6e5a3c"; ctx.fillRect(gxOf(0) - 4, gyOf(0) - 3, 16, 7);
      ctx.fillStyle = PAPER_HI; ctx.fillRect(gxOf(0), gyOf(0) - 1, 9, 2);
      // plane dot + deviation stem to the glide path
      const devFt = Math.round((p.y - (60 + dist * 0.055)) * 3.1);
      const fx = gxOf(dist), fy = gyOf(Math.max(0, idealFt(dist) + devFt));
      ctx.strokeStyle = "rgba(255,217,138,0.85)"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(fx, gyOf(Math.max(0, idealFt(dist)))); ctx.lineTo(fx, fy); ctx.stroke();
      ctx.fillStyle = Math.abs(devFt) < 45 ? "#6fe0a0" : "#ffb03c";
      ctx.beginPath(); ctx.arc(fx, fy, 6, 0, 6.29); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.strokeStyle = "rgba(195,154,74,0.55)"; ctx.lineWidth = 1; ctx.strokeRect(px, py, pw, ph);
      // readout row: distance · deviation · status (all inside the border)
      const ry = ap.y + ap.h - 30;
      mono(ctx, `${Math.round(dist)} m`, ap.x + 16, ry, 14, PAPER_HI, "left", 76);
      mono(ctx, `DEV ${devFt >= 0 ? "+" : ""}${devFt} FT`, ap.x + ap.w - 16, ry, 12.5,
        Math.abs(devFt) < 45 ? "#6fe0a0" : "#ffb03c", "right", 96);
      caps(ctx, Math.abs(devFt) < 45 ? "On glide — land slow" : devFt > 0 ? "High — ease down" : "Low — add power",
        ap.x + ap.w / 2, ap.y + ap.h - 11, 11, Math.abs(devFt) < 45 ? "#6fe0a0" : "#ffb03c", "center", ap.w - 28, 800);
    }

    // ---- bottom instrument panel ----
    // v39 (Akmal: bar kokpit ga proporsional kaya referensi, masih jelek,
    // gauge ga harus sebanyak itu, gauge penting dibutuhkan saja): the v38
    // bar was a thin strip with eight r48 dials squeezed edge to edge,
    // placards crushed under the bezels and a cramped controls column.
    // Reference proportions instead: a TALL panel (sides y556, crest y526,
    // ~180px at centre = 25% of frame height like the ref), only the four
    // essential dials BIG (r58: SPEED + ALT left, FUEL + VSI right), a small
    // horizon over a foreground ram-horn yoke at centre, throttle as a
    // quadrant lever with % readout. Heading already lives on the top
    // compass, wind on the left plate, throttle on the lever — no gauge is
    // repeated. Chase bar below is untouched (cover locked).
    const spdKt = Math.round(p.speed * 1.55), altFt = Math.round(p.y * 3.1);
    if (cockpit) {
      // v41 (Akmal: arah v40 benar, setir+panel poles lebih jauh, masih ada
      // tumpang tindih, HUD misi kokpit aneh cari gaya/penempatan lain):
      // mission HUD is no longer two strips floating over the windshield
      // corners. It is a recessed annunciator RAIL built into the panel
      // face itself (same enamel/brass, brass dividers aligned with the
      // masthead): left bay wind+check, centre bay warning lamps, right
      // bay landing+glide. Windshield above the glareshield is fully clear.
      // Whole cockpit grid re-measured so nothing overlaps by construction:
      // dash 24..1256 / bottom 698 (clear gap inside the 16..1264 frame),
      // rail 540..580, subpanels/readout/throttle 586..694 with gaps
      // between every plate, yoke caps clear of readout+throttle plates,
      // horizon on a crest bracket clear of the lamps, pedestal+nameplate
      // inside the dash border. Chase bar below untouched (cover locked).
      const dashPath = inset => { ctx.beginPath();
        ctx.moveTo(24 + inset, 698 - inset);
        ctx.lineTo(24 + inset, 532 + inset);
        ctx.quadraticCurveTo(640, 472 + inset * 1.6, 1256 - inset, 532 + inset);
        ctx.lineTo(1256 - inset, 698 - inset); ctx.closePath(); };
      // v44 (Akmal: panel kokpit masih jelek): material depth pass in the
      // same measured grid — bevelled raised plates, brass placards,
      // leather-seamed glareshield, dial shadows/glare, wood inlay behind
      // the yoke. No layout moves, no new fake instruments.
      const dg = ctx.createLinearGradient(0, 500, 0, 698);
      dg.addColorStop(0, "#3d2c1c"); dg.addColorStop(0.2, "#26332b"); dg.addColorStop(0.62, ENAMEL_HI); dg.addColorStop(1, "#101713");
      ctx.fillStyle = dg; dashPath(0); ctx.fill();
      const dvg = ctx.createRadialGradient(640, 600, 240, 640, 620, 760);
      dvg.addColorStop(0, "rgba(255,226,180,0.07)"); dvg.addColorStop(0.7, "rgba(0,0,0,0)"); dvg.addColorStop(1, "rgba(0,0,0,0.34)");
      ctx.fillStyle = dvg; dashPath(0); ctx.fill();
      ctx.strokeStyle = "rgba(232,204,141,0.95)"; ctx.lineWidth = 2; dashPath(0.8); ctx.stroke();
      ctx.strokeStyle = "rgba(195,154,74,0.42)"; ctx.lineWidth = 1; dashPath(6); ctx.stroke();
      ctx.strokeStyle = "rgba(0,0,0,0.5)"; ctx.lineWidth = 1; dashPath(9); ctx.stroke();
      // raised bevel plate: drop shadow, lit top edge, dark foot, brass rim
      const plate44 = (x, y, w, h, r) => {
        ctx.fillStyle = "rgba(0,0,0,0.42)"; ctx.beginPath(); ctx.roundRect(x + 2, y + 3, w, h, r); ctx.fill();
        const pg = ctx.createLinearGradient(0, y, 0, y + h);
        pg.addColorStop(0, "#2e3b33"); pg.addColorStop(0.45, "#1d2822"); pg.addColorStop(1, "#121a16");
        ctx.fillStyle = pg; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
        ctx.strokeStyle = "rgba(232,204,141,0.34)"; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(x + r, y + 1); ctx.lineTo(x + w - r, y + 1); ctx.stroke();
        ctx.strokeStyle = "rgba(0,0,0,0.65)";
        ctx.beginPath(); ctx.moveTo(x + r, y + h - 1); ctx.lineTo(x + w - r, y + h - 1); ctx.stroke();
        ctx.strokeStyle = "rgba(195,154,74,0.72)"; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.stroke();
        ctx.strokeStyle = "rgba(195,154,74,0.20)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.roundRect(x + 4, y + 4, w - 8, h - 8, Math.max(3, r - 3)); ctx.stroke();
      };
      const placard44 = (cx, y, w, txt) => {
        const bg = ctx.createLinearGradient(0, y, 0, y + 15);
        bg.addColorStop(0, "#e8cc8d"); bg.addColorStop(0.5, "#b98f47"); bg.addColorStop(1, "#7d5f2c");
        ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.beginPath(); ctx.roundRect(cx - w / 2 + 1, y + 2, w, 15, 3); ctx.fill();
        ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(cx - w / 2, y, w, 15, 3); ctx.fill();
        ctx.strokeStyle = "rgba(36,26,16,0.9)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.roundRect(cx - w / 2, y, w, 15, 3); ctx.stroke();
        caps(ctx, txt, cx, y + 11.5, 9.5, "#2c2012", "center", w - 8, 800);
      };
      // panel material: walnut grain under enamel + fine vertical brushing
      ctx.save(); dashPath(7); ctx.clip();
      for (let i = 0; i < 52; i++) {
        const gy3 = 522 + (i * 37.7) % 172, gx3 = (i * 211.3) % 1280;
        ctx.strokeStyle = i % 3 ? "rgba(122,86,54,0.11)" : "rgba(255,226,180,0.05)";
        ctx.lineWidth = 1 + (i % 4) * 0.7; ctx.beginPath();
        ctx.moveTo(gx3 - 95, gy3); ctx.quadraticCurveTo(gx3, gy3 + 3, gx3 + 95, gy3 - 2); ctx.stroke();
      }
      ctx.strokeStyle = "rgba(234,223,194,0.035)"; ctx.lineWidth = 1;
      for (let bx = 34; bx < 1250; bx += 9) { ctx.beginPath(); ctx.moveTo(bx, 512); ctx.lineTo(bx + 2, 696); ctx.stroke(); }
      ctx.restore();
      // glareshield roll: padded leather crest, highlight, red pinstripe, stitching
      ctx.lineCap = "round";
      const crest = (dy, col, w, dash) => { ctx.strokeStyle = col; ctx.lineWidth = w;
        if (dash) ctx.setLineDash(dash);
        ctx.beginPath(); ctx.moveTo(36, 526 + dy); ctx.quadraticCurveTo(640, 466 + dy, 1244, 526 + dy); ctx.stroke();
        ctx.setLineDash([]); };
      crest(0, "#241a12", 14);
      crest(-5, "rgba(255,226,180,0.20)", 4.5);
      crest(8, "rgba(200,72,52,0.85)", 2.2);
      crest(5.5, "rgba(227,192,127,0.65)", 1.4, [7, 5]);
      // v44 leather panel seams + brass studs along the glareshield roll
      for (let i = 1; i < 8; i++) { const t = i / 8, mt = 1 - t;
        const sx = mt * mt * 36 + 2 * mt * t * 640 + t * t * 1244;
        const sy = mt * mt * 526 + 2 * mt * t * 466 + t * t * 526;
        ctx.strokeStyle = "rgba(0,0,0,0.55)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(sx, sy - 6); ctx.lineTo(sx, sy + 7); ctx.stroke();
        ctx.strokeStyle = "rgba(255,226,180,0.18)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(sx + 2, sy - 6); ctx.lineTo(sx + 2, sy + 7); ctx.stroke();
        if (i % 2 === 0) rivet(ctx, sx, sy + 1);
      }
      // ---- mission annunciator rail, recessed into the panel face ----
      const front = LP.DATA.windFronts[sortie.wind];
      const stripD = Math.max(0, Math.round(S.world.strips[1].z0 - p.z));
      const devFt = Math.round((p.y - (60 + stripD * 0.055)) * 3.1);
      const goalsDone = (S.phase !== "takeoff" ? 1 : 0) + (S.gatesPassed.size >= 6 ? 1 : 0)
        + S.world.mailTargets.filter(mt => mt.done).length + (S.landed ? 1 : 0)
        + (S.timeLeft > 0 && (S.landed || S.gatesPassed.size >= 6) ? 1 : 0);
      const railG = ctx.createLinearGradient(0, 540, 0, 580);
      railG.addColorStop(0, "rgba(0,0,0,0.42)"); railG.addColorStop(0.18, "rgba(16,24,21,0.92)"); railG.addColorStop(1, "rgba(10,15,13,0.96)");
      ctx.fillStyle = railG; ctx.beginPath(); ctx.roundRect(40, 540, 1200, 40, 7); ctx.fill();
      ctx.strokeStyle = "rgba(195,154,74,0.8)"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.roundRect(40, 540, 1200, 40, 7); ctx.stroke();
      ctx.strokeStyle = "rgba(255,240,210,0.14)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(48, 541.5); ctx.lineTo(1232, 541.5); ctx.stroke();
      for (const dx of [452, 828]) { ctx.strokeStyle = "rgba(195,154,74,0.55)"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(dx, 545); ctx.lineTo(dx, 575); ctx.stroke(); rivet(ctx, dx, 548); }
      rivet(ctx, 49, 560); rivet(ctx, 1231, 560);
      // left bay: wind + checklist state (live)
      caps(ctx, `Crosswind ${Math.round(S.windNow)} kt ${front.dir > 0 ? "→" : "←"} · ${front.name.split(" ").pop()}`,
        60, 557, 12, p.damage > 55 ? "#ff9a7a" : "#ffd98a", "left", 378, 800);
      caps(ctx, `Check ${goalsDone}/6 · pouch ${S.pouchesLeft} · frame ${Math.round(100 - p.damage)}%`,
        60, 573, 10.5, PAPER_HI, "left", 378, 700);
      // right bay: landing state (live) + glide progress hairline in-rail
      caps(ctx, `Landing · ${sortie.to}`, 844, 557, 12,
        Math.abs(devFt) < 45 ? "#6fe0a0" : "#ffb03c", "left", 378, 800);
      caps(ctx, `Strip ${stripD}m · gates ${S.gatesPassed.size}/6 · ${devFt >= 0 ? "+" : ""}${devFt}ft · ${Math.abs(devFt) < 45 ? "on glide" : devFt > 0 ? "high" : "low"}`,
        844, 572, 10.5, PAPER_HI, "left", 378, 700);
      ctx.fillStyle = "rgba(234,223,194,0.16)"; ctx.fillRect(844, 576, 378, 2.5);
      ctx.fillStyle = TEAL; ctx.fillRect(844, 576, 378 * Math.max(0, Math.min(1, 1 - stripD / 2400)), 2.5);
      // centre bay: warning lamps, one built unit inside the rail
      const lamps = [["STALL", spdKt < S.loadPlan(sortie.id).stallKt + 6 && S.phase !== "takeoff", "#ff7a5f"],
        ["FUEL", p.fuel < p.tank * 0.25, "#ffb03c"],
        ["DMG", p.damage > 25, "#ff9a7a"],
        ["MAIL", S.pouchesLeft > 0, "#ffd98a"]];
      lamps.forEach(([txt, on, col], i) => {
        const lx = 490 + i * 78;
        // v44 lamp in a dark bezel socket with glow when lit
        ctx.fillStyle = "#0a0f0d"; ctx.beginPath(); ctx.roundRect(lx - 2, 546, 70, 28, 4); ctx.fill();
        ctx.strokeStyle = "rgba(195,154,74,0.6)"; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.roundRect(lx - 2, 546, 70, 28, 4); ctx.stroke();
        if (on) { ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 12; }
        ctx.fillStyle = on ? col : "rgba(234,223,194,0.10)";
        ctx.beginPath(); ctx.roundRect(lx, 548, 66, 24, 3); ctx.fill();
        if (on) ctx.restore();
        ctx.fillStyle = on ? "rgba(255,255,255,0.34)" : "rgba(255,248,230,0.07)";
        ctx.beginPath(); ctx.roundRect(lx + 3, 550, 60, 6, 3); ctx.fill();
        ctx.strokeStyle = on ? "rgba(20,14,8,0.8)" : "rgba(195,154,74,0.55)"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.roundRect(lx, 548, 66, 24, 3); ctx.stroke();
        caps(ctx, txt, lx + 33, 564, 10.5, on ? "#241a10" : MUTED, "center", 58, 800);
      });
      // ---- gauge subpanels: inset plates, screws, placards in the clear
      // gap between bezels (circle narrows at placard height, no touch) ----
      for (const [px, pw, label] of [[36, 344, "Flight"], [900, 344, "Fuel · Climb"]]) {
        plate44(px, 586, pw, 108, 10);
        for (const [sx, sy] of [[px + 12, 598], [px + pw - 12, 598], [px + 12, 682], [px + pw - 12, 682]]) rivet(ctx, sx, sy);
        placard44(px + pw / 2, 591, label.length > 7 ? 104 : 76, label);
      }
      // v44 dial drop shadows so bezels sit ON the plate, not printed
      for (const gx of [128, 292, 988, 1152]) {
        ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.beginPath();
        ctx.ellipse(gx + 3, 645, 52, 50, 0, 0, 6.29); ctx.fill();
      }
      // four essential dials only, numbered (heading on compass, wind in rail)
      const gy2 = 641, gr2 = 48;
      gauge(ctx, 128, gy2, gr2, "Speed kt", spdKt, 0, 220, String(spdKt), 190,
        [[50 / 220, "50"], [100 / 220, "100"], [150 / 220, "150"]]);
      gauge(ctx, 292, gy2, gr2, "Alt ft", altFt, 0, 1200, String(altFt), undefined,
        [[0.25, "300"], [0.5, "600"], [0.75, "900"]]);
      gauge(ctx, 988, gy2, gr2, "Fuel", p.fuel, 0, p.tank, String(Math.round(p.fuel)), undefined,
        [[0.25, String(Math.round(p.tank / 4))], [0.5, String(Math.round(p.tank / 2))], [0.75, String(Math.round(p.tank * 3 / 4))]]);
      gauge(ctx, 1152, gy2, gr2, "VSI", p.vy * 3.1, -60, 60, (p.vy >= 0 ? "+" : "") + Math.round(p.vy * 3.1), undefined,
        [[0.25, "-30"], [0.5, "0"], [0.75, "30"]]);
      for (const gx of [128, 292, 988, 1152]) {
        ctx.save(); ctx.beginPath(); ctx.arc(gx, gy2, gr2 - 3, 0, 6.29); ctx.clip();
        ctx.translate(gx, gy2); ctx.rotate(-0.6);
        const gg = ctx.createLinearGradient(0, -gr2, 0, 8);
        gg.addColorStop(0, "rgba(255,248,230,0.18)"); gg.addColorStop(1, "rgba(255,248,230,0)");
        ctx.fillStyle = gg; ctx.fillRect(-gr2, -gr2, gr2 * 2, gr2 + 8);
        ctx.restore();
      }
      // readout plate (flaps/trim/view): own inset plate, clear of subpanel
      // (380) and of the yoke cap (516) on both sides
      plate44(388, 586, 112, 108, 8);
      const reads2 = [["Flaps", p.flaps ? "DOWN" : "UP", "F"],
        ["Trim", (p.trim > 0 ? "+" : "") + Math.round(p.trim * 100), "T"],
        ["View", "COCKPIT", "C"]];
      reads2.forEach(([k, v, key], i) => {
        const y = 586 + i * 36;
        if (i) { ctx.strokeStyle = "rgba(195,154,74,0.22)"; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(396, y); ctx.lineTo(492, y); ctx.stroke(); }
        caps(ctx, k, 398, y + 14, 9.5, MUTED, "left", 60, 800);
        mono(ctx, v, 398, y + 31, 14, PAPER_HI, "left", 62);
        ctx.fillStyle = "rgba(234,223,194,0.08)"; ctx.fillRect(466, y + 8, 26, 20);
        ctx.strokeStyle = "rgba(195,154,74,0.85)"; ctx.lineWidth = 1.2; ctx.strokeRect(466, y + 8, 26, 20);
        caps(ctx, key, 479, y + 22, 11, BRASS_HI, "center", 22, 800);
      });
      // throttle quadrant: own inset plate, clear of yoke cap (764) and
      // subpanel (900); labels inside the plate, % clear of the knob travel
      const qx = 836;
      plate44(780, 586, 112, 108, 8);
      placard44(qx, 591, 84, "Throttle");
      ctx.strokeStyle = "rgba(234,223,194,0.35)"; ctx.lineWidth = 5; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(qx, 616); ctx.lineTo(qx, 662); ctx.stroke();
      for (const f of [0, 0.25, 0.5, 0.75, 1]) { ctx.strokeStyle = "rgba(227,192,127,0.8)"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(qx - 13, 662 - f * 46); ctx.lineTo(qx - 7, 662 - f * 46); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(qx + 7, 662 - f * 46); ctx.lineTo(qx + 13, 662 - f * 46); ctx.stroke(); }
      caps(ctx, "Full", qx - 17, 620, 8.5, MUTED, "right", 32, 800);
      caps(ctx, "Idle", qx - 17, 666, 8.5, MUTED, "right", 32, 800);
      const knobY = 662 - p.throttle * 46;
      ctx.strokeStyle = "#3a2c1c"; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(qx, 668); ctx.lineTo(qx, knobY); ctx.stroke();
      const kg = ctx.createRadialGradient(qx - 4, knobY - 5, 2, qx, knobY, 12);
      kg.addColorStop(0, "#e0684e"); kg.addColorStop(1, "#8e2f1e");
      ctx.fillStyle = kg; ctx.beginPath(); ctx.arc(qx, knobY, 11, 0, 6.29); ctx.fill();
      ctx.strokeStyle = "rgba(20,14,8,0.8)"; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.beginPath(); ctx.arc(qx - 4, knobY - 4, 3, 0, 6.29); ctx.fill();
      mono(ctx, Math.round(p.throttle * 100) + "%", qx, 688, 15, "#ffd98a", "center", 60);
      // horizon on a cast crest bracket, clear of rail lamps (bottom 544,
      // lamps top 548) — one built unit with the glareshield, not floating
      const hx = 640, hy = 506, hr = 30;
      ctx.fillStyle = "#1c150e"; ctx.beginPath();
      ctx.moveTo(hx - 30, 540); ctx.lineTo(hx - 15, hy + 6); ctx.lineTo(hx + 15, hy + 6); ctx.lineTo(hx + 30, 540); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(195,154,74,0.6)"; ctx.lineWidth = 1.3; ctx.stroke();
      rivet(ctx, hx - 42, 502); rivet(ctx, hx + 42, 502);
      const hbez = ctx.createRadialGradient(hx - 12, hy - 15, 5, hx, hy, hr + 4);
      hbez.addColorStop(0, "#e8cc8d"); hbez.addColorStop(0.55, "#a97f3c"); hbez.addColorStop(1, "#6d5023");
      ctx.fillStyle = hbez; ctx.beginPath(); ctx.arc(hx, hy, hr + 3, 0, 6.29); ctx.fill();
      ctx.strokeStyle = "rgba(20,14,8,0.85)"; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.arc(hx, hy, hr - 2, 0, 6.29); ctx.clip();
      ctx.translate(hx, hy); ctx.rotate(-p.roll);
      ctx.fillStyle = "#46697e"; ctx.fillRect(-42, -42 + p.pitch * 62, 84, 42);
      ctx.fillStyle = "#5e4a2e"; ctx.fillRect(-42, p.pitch * 62, 84, 42);
      ctx.strokeStyle = "rgba(244,236,214,0.8)"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-42, p.pitch * 62); ctx.lineTo(42, p.pitch * 62); ctx.stroke();
      ctx.lineWidth = 1; ctx.strokeStyle = "rgba(244,236,214,0.45)";
      for (const dy of [-16, -8, 8, 16]) { const w2 = dy % 16 === 0 ? 13 : 8;
        ctx.beginPath(); ctx.moveTo(-w2, p.pitch * 62 + dy); ctx.lineTo(w2, p.pitch * 62 + dy); ctx.stroke(); }
      ctx.restore();
      ctx.strokeStyle = "#ffd98a"; ctx.lineWidth = 3; ctx.beginPath();
      ctx.moveTo(hx - 21, hy); ctx.lineTo(hx - 7, hy); ctx.lineTo(hx, hy + 5); ctx.lineTo(hx + 7, hy); ctx.lineTo(hx + 21, hy); ctx.stroke();
      ctx.fillStyle = "#0c100e"; ctx.beginPath(); ctx.arc(hx, hy, 3.4, 0, 6.29); ctx.fill();
      // ---- yoke: sculpted walnut ram horns + leather grips + brass caps,
      // pedestal growing out of the panel, nameplate clear of the hub.
      // Foreground unit; caps clear readout (500) / throttle (780) plates
      // even at full bank (roll 0.78 -> yoke 0.43 rad, cap edge ~516). ----
      // v44 walnut inlay panel behind the yoke (centre was empty slab):
      // book-matched grain, brass frame, maker placard clear of the horns
      plate44(512, 586, 256, 108, 10);
      ctx.save(); ctx.beginPath(); ctx.roundRect(516, 590, 248, 100, 8); ctx.clip();
      for (let i = 0; i < 26; i++) { const wy = 592 + i * 4.1;
        ctx.strokeStyle = i % 3 ? "rgba(146,102,62,0.20)" : "rgba(52,34,20,0.34)";
        ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(516, wy);
        ctx.bezierCurveTo(590, wy + 3, 690, wy - 3, 764, wy + 1); ctx.stroke(); }
      const wg = ctx.createLinearGradient(512, 0, 768, 0);
      wg.addColorStop(0, "rgba(0,0,0,0.34)"); wg.addColorStop(0.5, "rgba(255,226,180,0.06)"); wg.addColorStop(1, "rgba(0,0,0,0.34)");
      ctx.fillStyle = wg; ctx.fillRect(512, 586, 256, 108);
      ctx.restore();
      placard44(640, 591, 150, "Lantern Post · No. 1");
      for (const [sx, sy] of [[524, 598], [756, 598], [524, 682], [756, 682]]) rivet(ctx, sx, sy);
      ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.beginPath(); ctx.ellipse(640, 695, 72, 4, 0, 0, 6.29); ctx.fill();
      const pedG = ctx.createLinearGradient(596, 0, 684, 0);
      pedG.addColorStop(0, "#140f0a"); pedG.addColorStop(0.38, "#3a2a1a"); pedG.addColorStop(0.55, "#241a12"); pedG.addColorStop(1, "#100b07");
      ctx.fillStyle = pedG; ctx.beginPath();
      ctx.moveTo(590, 694); ctx.lineTo(606, 638); ctx.lineTo(674, 638); ctx.lineTo(690, 694); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(195,154,74,0.7)"; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.strokeStyle = "rgba(200,72,52,0.7)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(600, 688); ctx.lineTo(614, 644); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(680, 688); ctx.lineTo(666, 644); ctx.stroke();
      // column walnut with highlight, hub to pedestal one unit
      ctx.strokeStyle = "#2c1f14"; ctx.lineWidth = 13; ctx.lineCap = "round"; ctx.beginPath();
      ctx.moveTo(640, 640); ctx.lineTo(640, 686); ctx.stroke();
      ctx.strokeStyle = "rgba(255,226,180,0.22)"; ctx.lineWidth = 3.4; ctx.beginPath();
      ctx.moveTo(635.5, 644); ctx.lineTo(635.5, 682); ctx.stroke();
      ctx.save(); ctx.translate(640, 652); ctx.rotate(-p.roll * 0.55);
      for (const s of [-1, 1]) {
        const seg = (x0, y0, cx, cy, x1, y1, w, col) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(s * x0, y0); ctx.quadraticCurveTo(s * cx, cy, s * x1, y1); ctx.stroke(); };
        seg(4, 6, 34, -16, 62, -26, 33, "rgba(12,8,5,0.85)");       // underside shadow
        seg(4, 1, 34, -20, 62, -30, 29, "#5e3f24");                  // walnut root, thick
        seg(58, -30, 86, -34, 103, -26, 23, "#6e4a2c");              // taper to grip
        seg(10, -6, 36, -25, 60, -35, 6, "rgba(255,226,180,0.40)");  // top light
        seg(16, 3, 40, -12, 60, -20, 2, "rgba(36,22,12,0.55)");      // wood grain
        seg(24, -7, 46, -23, 66, -29, 1.6, "rgba(36,22,12,0.45)");
        seg(72, -33, 90, -32, 103, -26, 24, "#38261a");              // leather grip
        seg(72, -38, 90, -37, 102, -31, 4.5, "rgba(255,226,180,0.28)");
        for (const gx of [80, 89, 98]) {                              // wrap bands + stitch
          const gy4 = -32 + (gx - 80) * 0.22;
          ctx.strokeStyle = "rgba(16,10,6,0.9)"; ctx.lineWidth = 3.2; ctx.beginPath();
          ctx.moveTo(s * gx, gy4 - 11); ctx.lineTo(s * (gx + 3.5), gy4 + 11); ctx.stroke();
          ctx.strokeStyle = "rgba(227,192,127,0.55)"; ctx.lineWidth = 1.1; ctx.setLineDash([2.4, 2.4]);
          ctx.beginPath(); ctx.moveTo(s * (gx + 2.2), gy4 - 11); ctx.lineTo(s * (gx + 5.7), gy4 + 11); ctx.stroke();
          ctx.setLineDash([]);
        }
        // brass ferrule ring, then domed end cap with red enamel inset
        ctx.strokeStyle = "#c39a4a"; ctx.lineWidth = 4.4; ctx.beginPath();
        ctx.moveTo(s * 104, -38); ctx.lineTo(s * 108, -15); ctx.stroke();
        const capG = ctx.createRadialGradient(s * 114 - 4, -33, 2, s * 114, -25, 16);
        capG.addColorStop(0, "#f0d69c"); capG.addColorStop(0.6, "#a97f3c"); capG.addColorStop(1, "#6d5023");
        ctx.fillStyle = capG; ctx.beginPath(); ctx.arc(s * 114, -25, 14, 0, 6.29); ctx.fill();
        ctx.strokeStyle = "rgba(20,14,8,0.9)"; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = "#8e2f1e"; ctx.beginPath(); ctx.arc(s * 114, -25, 7.4, 0, 6.29); ctx.fill();
        ctx.strokeStyle = "rgba(240,214,156,0.9)"; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.fillStyle = "#f0d69c"; ctx.beginPath(); ctx.arc(s * 114, -25, 2.2, 0, 6.29); ctx.fill();
      }
      // hub: layered brass bezel, enamel face, red ring, bolts, lantern mark
      const hubG = ctx.createRadialGradient(-9, -12, 3, 0, 0, 32);
      hubG.addColorStop(0, "#f0d69c"); hubG.addColorStop(0.55, "#a97f3c"); hubG.addColorStop(1, "#5e451f");
      ctx.fillStyle = hubG; ctx.beginPath(); ctx.arc(0, 0, 32, 0, 6.29); ctx.fill();
      ctx.strokeStyle = "rgba(20,14,8,0.9)"; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = "#18241f"; ctx.beginPath(); ctx.arc(0, 0, 25.5, 0, 6.29); ctx.fill();
      ctx.strokeStyle = "#a83a2c"; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.arc(0, 0, 25.5, 0, 6.29); ctx.stroke();
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.5;
        ctx.fillStyle = "#e8cc8d"; ctx.beginPath(); ctx.arc(Math.cos(a) * 28.8, Math.sin(a) * 28.8, 2, 0, 6.29); ctx.fill(); }
      lantern(ctx, 0, 1, 31, "#ffd98a", true);
      ctx.restore();
      // brass nameplate on the pedestal, clear of hub (bottom 681)
      ctx.fillStyle = "rgba(20,14,8,0.88)"; ctx.beginPath(); ctx.roundRect(608, 686, 64, 11, 2); ctx.fill();
      ctx.strokeStyle = "rgba(195,154,74,0.85)"; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.roundRect(608, 686, 64, 11, 2); ctx.stroke();
      caps(ctx, "Kestrel", 640, 694.5, 8.5, BRASS_HI, "center", 58, 800);
    } else {
    // v47 (Akmal: bar v46 bagus cuman masih ga rapih): same complete
    // layered TPP bar, rebuilt on ONE measured grid. Diagnosis v46:
    // lamp centres sat 17px left of gauge centres, gauge margins inside
    // each subpanel were 68 left / 36 right, FLIGHT/ENGINE placards
    // floated in random gauge gaps, toggle plates were 52px stubs on the
    // bottom border, and the power block rows ignored the gauge rows
    // with the hint line glued to the border. Grid v47: 8 columns,
    // centres 96/203/309/416 + 544/651/757/864 (pitch 106.7, group gap
    // 128), subpanels 36..476 + 484..924 (60px gauge margins both
    // sides), rows rail 564..588 / subpanel 593..677 (gauge cy635 r38,
    // bezel 594..676 inside) / toggle 681..699, power block rows locked
    // to the same three bands. Placards centred on each group in the
    // notch between the middle gauges. Hint line dropped (key chips
    // carry F/C/T). Every lamp/switch/bar still live state.
    panel(ctx, 22, 556, 1236, 150);
    const col47 = i => (i < 4 ? 96 + i * 106.667 : 544 + (i - 4) * 106.667);
    // material pass: stitched leather glareshield roll along the top edge,
    // recessed trays behind the lamp rail and toggle strip so the three
    // bands read as built panel, not stickers on a slab
    const roll47 = ctx.createLinearGradient(0, 556, 0, 564);
    roll47.addColorStop(0, "#6e4a2c"); roll47.addColorStop(0.55, "#4a3018"); roll47.addColorStop(1, "#2e1d0e");
    ctx.fillStyle = roll47; ctx.beginPath(); ctx.roundRect(24, 557, 1232, 7, 3); ctx.fill();
    ctx.strokeStyle = "rgba(227,192,127,0.65)"; ctx.lineWidth = 1.1; ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.moveTo(34, 560.5); ctx.lineTo(1246, 560.5); ctx.stroke(); ctx.setLineDash([]);
    for (const [ty, th] of [[561, 30], [679, 23]]) {
      ctx.fillStyle = "rgba(0,0,0,0.30)"; ctx.beginPath(); ctx.roundRect(36, ty, 888, th, 5); ctx.fill();
      ctx.strokeStyle = "rgba(195,154,74,0.32)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(36, ty, 888, th, 5); ctx.stroke();
      ctx.strokeStyle = "rgba(255,248,230,0.10)";
      ctx.beginPath(); ctx.moveTo(42, ty + 1.5); ctx.lineTo(918, ty + 1.5); ctx.stroke();
    }
    // ---- annunciator rail: 8 live lamps ----
    const stallKt46 = S.loadPlan(sortie.id).stallKt;
    const lamps46 = [["GEAR DOWN", true, "#6fe0a0"],
      ["FLAPS", p.flaps, "#ffb03c"],
      ["STALL", spdKt < stallKt46 + 6 && S.phase !== "takeoff", "#ff7a5f"],
      ["LOW FUEL", p.fuel < p.tank * 0.25, "#ffb03c"],
      ["DMG", p.damage > 25, "#ff9a7a"],
      ["MAIL", S.pouchesLeft > 0, "#ffd98a"],
      ["WIND", S.windNow >= 12, "#ffb03c"],
      ["DISC ×" + S.discipline.toFixed(1), S.discipline >= 1.5, "#6fe0a0"]];
    lamps46.forEach(([txt, on, col], i) => {
      const lx = col47(i) - 49;
      ctx.fillStyle = "#0a0f0d"; ctx.beginPath(); ctx.roundRect(lx, 564, 98, 24, 4); ctx.fill();
      ctx.strokeStyle = "rgba(195,154,74,0.55)"; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.roundRect(lx, 564, 98, 24, 4); ctx.stroke();
      if (on) { ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 9; }
      ctx.fillStyle = on ? col : "rgba(234,223,194,0.10)";
      ctx.beginPath(); ctx.roundRect(lx + 2, 566, 94, 20, 3); ctx.fill();
      if (on) ctx.restore();
      ctx.fillStyle = on ? "rgba(255,255,255,0.32)" : "rgba(255,248,230,0.07)";
      ctx.beginPath(); ctx.roundRect(lx + 5, 568, 88, 5, 2.5); ctx.fill();
      caps(ctx, txt, col47(i), 580, 10.5, on ? "#241a10" : MUTED, "center", 90, 800);
    });
    // ---- gauge subpanel plates ----
    for (const px46 of [36, 484]) {
      ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.beginPath(); ctx.roundRect(px46 + 2, 596, 440, 84, 9); ctx.fill();
      const pg46 = ctx.createLinearGradient(0, 593, 0, 677);
      pg46.addColorStop(0, "#2a372f"); pg46.addColorStop(1, "#121a16");
      ctx.fillStyle = pg46; ctx.beginPath(); ctx.roundRect(px46, 593, 440, 84, 9); ctx.fill();
      ctx.strokeStyle = "rgba(195,154,74,0.4)"; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.roundRect(px46, 593, 440, 84, 9); ctx.stroke();
      // bevel: top light line + bottom shade inside the plate edge
      ctx.strokeStyle = "rgba(255,248,230,0.13)"; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(px46 + 9, 595); ctx.lineTo(px46 + 431, 595); ctx.stroke();
      ctx.strokeStyle = "rgba(0,0,0,0.45)";
      ctx.beginPath(); ctx.moveTo(px46 + 9, 675); ctx.lineTo(px46 + 431, 675); ctx.stroke();
      rivet(ctx, px46 + 10, 603); rivet(ctx, px46 + 430, 603);
      rivet(ctx, px46 + 10, 667); rivet(ctx, px46 + 430, 667);
    }
    // v48 (Akmal: tulisan ENGINE sama FLIGHT ketutupan, masih tumpang
    // tindih): v47 placards were 62px plates drawn BEFORE the gauges in
    // the notch between the middle bezels — bezel circles (r41 at cy635)
    // painted over both plate ends (speed bezel reaches x244, heading
    // starts x268, plate spanned 225..287). Fix is measured clear space,
    // not draw order alone: gauges r38->34, cy635->639 (bezel r37,
    // 602..676 inside the subpanel), placard narrowed to 54px in the
    // header band 594..608 above the bezel tops. Nearest placard corner
    // (229,608) sits 40.5px from the speed centre (203,639) — 3.5px
    // clear of the r37 bezel circle, same mirrored on heading/engine.
    // Placards also draw AFTER the gauges (below) so the text can never
    // be covered. Cover camera restored to v46 preset (game.js).
    const gy = 635, gr = 38; // v49: panel/gauge size restored (Akmal)
    gauge(ctx, col47(0), gy, gr, "Alt ft", altFt, 0, 1200, String(altFt), undefined,
      [[0.25, "300"], [0.5, "600"], [0.75, "900"]]);
    gauge(ctx, col47(1), gy, gr, "Speed kt", spdKt, 0, 220, String(spdKt), 190,
      [[50 / 220, "50"], [100 / 220, "100"], [150 / 220, "150"]]);
    gauge(ctx, col47(2), gy, gr, "Heading", hdg, 0, 360, String(Math.round(hdg)).padStart(3, "0") + "°", undefined,
      [[0.25, "90"], [0.5, "180"], [0.75, "270"]]);
    // artificial horizon in a matching bezel
    const hx47 = col47(3);
    const bez = ctx.createRadialGradient(hx47 - 15, gy - 17, 8, hx47, gy, gr + 4);
    bez.addColorStop(0, "#e8cc8d"); bez.addColorStop(0.55, "#a97f3c"); bez.addColorStop(1, "#6d5023");
    ctx.fillStyle = bez; ctx.beginPath(); ctx.arc(hx47, gy, gr + 3, 0, 6.29); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(hx47, gy, gr - 2, 0, 6.29); ctx.clip();
    ctx.translate(hx47, gy); ctx.rotate(-p.roll);
    ctx.fillStyle = "#46697e"; ctx.fillRect(-54, -54 + p.pitch * 80, 108, 54);
    ctx.fillStyle = "#5e4a2e"; ctx.fillRect(-54, p.pitch * 80, 108, 54);
    ctx.strokeStyle = "rgba(244,236,214,0.75)"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-54, p.pitch * 80); ctx.lineTo(54, p.pitch * 80); ctx.stroke();
    ctx.lineWidth = 1; ctx.strokeStyle = "rgba(244,236,214,0.45)";
    for (const dy of [-20, -10, 10, 20]) { const w2 = dy % 20 === 0 ? 17 : 10;
      ctx.beginPath(); ctx.moveTo(-w2, p.pitch * 80 + dy); ctx.lineTo(w2, p.pitch * 80 + dy); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = "#ffd98a"; ctx.lineWidth = 3.2; ctx.beginPath();
    ctx.moveTo(hx47 - 25, gy); ctx.lineTo(hx47 - 9, gy); ctx.lineTo(hx47, gy + 6);
    ctx.lineTo(hx47 + 9, gy); ctx.lineTo(hx47 + 25, gy); ctx.stroke();
    ctx.fillStyle = "#0c100e"; ctx.beginPath(); ctx.arc(hx47, gy, 3.6, 0, 6.29); ctx.fill();
    // horizon nameplate on the same row as the other value windows
    ctx.fillStyle = "rgba(8,11,9,0.92)"; ctx.fillRect(hx47 - 27, gy + 18, 54, 15);
    ctx.strokeStyle = "rgba(195,154,74,0.8)"; ctx.lineWidth = 1; ctx.strokeRect(hx47 - 27, gy + 18, 54, 15);
    caps(ctx, "Horizon", hx47, gy + 29.5, 9.5, BRASS_HI, "center", 50, 800);
    gauge(ctx, col47(4), gy, gr, "VSI", p.vy * 3.1, -60, 60, (p.vy >= 0 ? "+" : "") + Math.round(p.vy * 3.1), undefined,
      [[0.25, "-30"], [0.5, "0"], [0.75, "30"]]);
    gauge(ctx, col47(5), gy, gr, "Fuel", p.fuel, 0, p.tank, String(Math.round(p.fuel)), undefined,
      [[0.25, String(Math.round(p.tank / 4))], [0.5, String(Math.round(p.tank / 2))], [0.75, String(Math.round(p.tank * 3 / 4))]]);
    gauge(ctx, col47(6), gy, gr, "Throttle", p.throttle * 100, 0, 100, Math.round(p.throttle * 100) + "%", undefined,
      [[0.25, "25"], [0.5, "50"], [0.75, "75"]]);
    gauge(ctx, col47(7), gy, gr, "Wind kt", S.windNow, 0, 30, String(Math.round(S.windNow)), undefined,
      [[1 / 3, "10"], [2 / 3, "20"]]);
    // group placards last, in the clear header band (see v48 note above)
    for (const [txt48, cx48] of [["Flight", 256], ["Engine", 704]]) {
      const pg48 = ctx.createLinearGradient(0, 594, 0, 608);
      pg48.addColorStop(0, "#8a6a34"); pg48.addColorStop(0.5, "#5e451f"); pg48.addColorStop(1, "#3d2c12");
      // v49: placard shifted inside the subpanel header (46x12 at
      // y594), symmetric FLIGHT/ENGINE; corner (233,606) is 41.9px
      // from the speed centre — clear of the restored r41 bezel.
      ctx.fillStyle = "rgba(0,0,0,0.4)"; ctx.beginPath(); ctx.roundRect(cx48 - 22, 595, 46, 12, 2); ctx.fill();
      ctx.fillStyle = pg48; ctx.beginPath(); ctx.roundRect(cx48 - 23, 594, 46, 12, 2); ctx.fill();
      ctx.strokeStyle = "rgba(240,214,156,0.75)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(cx48 - 23, 594, 46, 12, 2); ctx.stroke();
      caps(ctx, txt48, cx48, 603.5, 9, "#f0d69c", "center", 42, 800);
    }
    // ---- toggle switch strip under the gauges (winner layer 3) ----
    const dusk46 = sortie.phase === "dusk";
    const switches46 = [["MASTER", true], ["MAGS", true], ["NAV LT", dusk46],
      ["LAND LT", S.nextGate >= 6], ["PITOT", true], ["PANEL LT", dusk46],
      ["FUEL PUMP", p.fuel < p.tank * 0.4], ["BEACON", true]];
    switches46.forEach(([txt, on], i) => {
      const sx = col47(i);
      ctx.fillStyle = "#0a0f0d"; ctx.beginPath(); ctx.roundRect(sx - 46, 681, 92, 18, 3); ctx.fill();
      ctx.strokeStyle = "rgba(195,154,74,0.45)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(sx - 46, 681, 92, 18, 3); ctx.stroke();
      // toggle bat in its own slot at the plate's left: up = on, down = off
      ctx.fillStyle = "rgba(234,223,194,0.08)"; ctx.fillRect(sx - 42, 684, 16, 12);
      ctx.strokeStyle = "#d8c9a3"; ctx.lineWidth = 3; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(sx - 34, 690);
      ctx.lineTo(sx - 34 + (on ? 4.5 : -4.5), on ? 685.5 : 694.5); ctx.stroke();
      ctx.fillStyle = on ? "#ffd98a" : "#8a7a5c";
      ctx.beginPath(); ctx.arc(sx - 34 + (on ? 4.5 : -4.5), on ? 685.5 : 694.5, 2.6, 0, 6.29); ctx.fill();
      caps(ctx, txt, sx + 11, 693.5, 9, on ? PAPER_HI : MUTED, "center", 62, 800);
    });
    // ---- power & config block: rows locked to the bar bands ----
    // header in the rail band, 4 bar rows across the subpanel band,
    // flaps/camera cells in the toggle band. Columns: label 950,
    // track 1032..1172, value right-aligned 1244.
    // inset plate for the whole block, same material as the subpanels
    ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.beginPath(); ctx.roundRect(946, 564, 306, 141, 9); ctx.fill();
    const pw47 = ctx.createLinearGradient(0, 561, 0, 702);
    pw47.addColorStop(0, "#2a372f"); pw47.addColorStop(1, "#121a16");
    ctx.fillStyle = pw47; ctx.beginPath(); ctx.roundRect(944, 561, 306, 141, 9); ctx.fill();
    ctx.strokeStyle = "rgba(195,154,74,0.4)"; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.roundRect(944, 561, 306, 141, 9); ctx.stroke();
    ctx.strokeStyle = "rgba(255,248,230,0.13)"; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(953, 563); ctx.lineTo(1241, 563); ctx.stroke();
    rivet(ctx, 954, 571); rivet(ctx, 1240, 571);
    caps(ctx, "Power · Config", 1097, 580, 12, BRASS_HI, "center", 280, 800);
    ctx.strokeStyle = "rgba(195,154,74,0.35)";
    ctx.beginPath(); ctx.moveTo(950, 588); ctx.lineTo(1244, 588); ctx.stroke();
    const bar46 = (y, label, frac, val, col) => {
      caps(ctx, label, 950, y, 10.5, MUTED, "left", 76, 800);
      ctx.fillStyle = "rgba(234,223,194,0.14)"; ctx.fillRect(1032, y - 8, 140, 9);
      ctx.fillStyle = col; ctx.fillRect(1032, y - 8, 140 * Math.max(0, Math.min(1, frac)), 9);
      ctx.strokeStyle = "rgba(195,154,74,0.5)"; ctx.lineWidth = 1; ctx.strokeRect(1032, y - 8, 140, 9);
      mono(ctx, val, 1244, y, 12, PAPER_HI, "right", 64);
    };
    bar46(607, "Throttle", p.throttle, Math.round(p.throttle * 100) + "%", "#e8a33d");
    bar46(627, "Fuel", p.fuel / p.tank, String(Math.round(p.fuel)), p.fuel < p.tank * 0.25 ? "#ff7a5f" : "#7fd6a8");
    bar46(647, "Airframe", 1 - p.damage / 100, Math.round(100 - p.damage) + "%", p.damage > 25 ? "#ff9a7a" : "#7fd6a8");
    // trim centre-zero indicator on the same columns
    caps(ctx, "Trim · T", 950, 667, 10.5, MUTED, "left", 76, 800);
    ctx.fillStyle = "rgba(234,223,194,0.14)"; ctx.fillRect(1032, 659, 140, 9);
    ctx.strokeStyle = "rgba(195,154,74,0.5)"; ctx.strokeRect(1032, 659, 140, 9);
    ctx.fillStyle = "rgba(244,236,214,0.6)"; ctx.fillRect(1101, 657, 2, 13);
    ctx.fillStyle = "#ffd98a"; ctx.fillRect(1100 + Math.max(-66, Math.min(66, p.trim * 132)), 658, 4, 11);
    mono(ctx, (p.trim > 0 ? "+" : "") + Math.round(p.trim * 100), 1244, 667, 12, PAPER_HI, "right", 64);
    const reads = [["Flaps", p.flaps ? "DOWN" : "UP", "F"], ["Camera", "CHASE", "C"]];
    reads.forEach(([k, v, key], i) => {
      const x0 = 950 + i * 152;
      ctx.fillStyle = "#0a0f0d"; ctx.beginPath(); ctx.roundRect(x0, 681, 142, 18, 3); ctx.fill();
      ctx.strokeStyle = "rgba(195,154,74,0.45)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(x0, 681, 142, 18, 3); ctx.stroke();
      caps(ctx, k, x0 + 10, 693.5, 10, MUTED, "left", 52, 800);
      mono(ctx, v, x0 + 104, 694, 12, PAPER_HI, "right", 44);
      ctx.fillStyle = "rgba(234,223,194,0.08)"; ctx.fillRect(x0 + 112, 684, 24, 12);
      ctx.strokeStyle = "rgba(195,154,74,0.85)"; ctx.lineWidth = 1.1; ctx.strokeRect(x0 + 112, 684, 24, 12);
      caps(ctx, key, x0 + 124, 693.5, 10, BRASS_HI, "center", 20, 800);
    });
    }
    // faint paper grain + vignette over the whole frame
    ctx.fillStyle = "rgba(255,240,210,0.05)";
    for (let i = 0; i < 420; i++) { const gx = (i * 197.3) % 1280, gy2 = (i * 131.7) % 720; ctx.fillRect(gx, gy2, 2, 1.2); }
    const vg = ctx.createRadialGradient(640, 360, 440, 640, 360, 830);
    vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(18,12,7,0.26)");
    ctx.fillStyle = vg; ctx.fillRect(0, 0, 1280, 720);
  }
  return { drawHUD, gauge, panel, paper, rule, caps, serif, mono, stamp, lantern, rivet,
    fmtTime, INK, PAPER, PAPER_HI, GOLD, BRASS_HI, RED, TEAL, ENAMEL, MUTED, SERIF, SANS, MONO };
})();
