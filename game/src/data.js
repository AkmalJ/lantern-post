// LANTERN POST — data.js : sorties, wind fronts, mail jobs, refits (one job: content tables)
window.LP = window.LP || {};
LP.DATA = (() => {
  const windFronts = [
    { name: "Dawn Katabatic", dir: 1, strength: 7, gust: 0.5, note: "cold air slides off the terraces" },
    { name: "River Mist Drift", dir: -1, strength: 5, gust: 0.35, note: "slow push along the water" },
    { name: "Cliff Rotor", dir: 1, strength: 12, gust: 1.0, note: "hard rolls beside the falls" },
    { name: "Monsoon Shoulder", dir: -1, strength: 15, gust: 1.2, note: "the valley breathes sideways" },
    { name: "Ember Thermal", dir: 1, strength: 9, gust: 0.8, note: "warm lift over the kilns" },
    { name: "Last-Light Calm", dir: -1, strength: 3, gust: 0.2, note: "lanterns hang almost still" },
  ];
  // 12 sorties x 6 gates = 72 lantern gates; 12 x 2 mail jobs = 24.
  const villages = [
    ["Sawah Lintang", "Kampung Embun"], ["Teras Padi", "Bukit Lentera"],
    ["Air Terjun Kecil", "Desa Kabut"], ["Sungai Kuning", "Pondok Pos"],
    ["Ladang Teh", "Kampung Asap"], ["Tangga Sawah", "Desa Senja"],
    ["Bukit Pinus", "Kampung Sungai"], ["Pasar Pagi", "Teras Atas"],
    ["Desa Bambu", "Kampung Kiln"], ["Lembah Sunyi", "Pondok Terbang"],
    ["Sawah Terakhir", "Desa Pelita"], ["Kampung Fajar", "Hanggar Senja"],
  ];
  const phases = ["dawn", "dawn", "day", "day", "dawn", "dusk", "day", "dawn", "day", "dusk", "dawn", "dusk"];
  const mailKinds = ["seed letters", "medicine parcel", "wedding invites", "exam results", "tea samples", "spare radio valves",
    "birthday cakes (boxed)", "irrigation maps", "school books", "fertiliser chits", "love letters", "postage stamps"];
  // v60 (Akmal: map ini 1 tambah 2 jadi 3 map): three real maps,
  // 4 sorties each — terraced valley, wide river delta, narrow canyon.
  // Terrain/river/palette/gate-swing differ per map in world.js.
  const maps = [
    { name: "Lembah Teras", note: "terraced valley · winding river" },
    { name: "Delta Sungai", note: "wide delta · broad water, low banks" },
    { name: "Ngarai Lentera", note: "narrow canyon · steep walls, thin river" },
  ];
  // v62 (Akmal: tambah misi jangan ring doang — madamin api, nganter
  // penumpang): 3 mission kinds cycle through the 12 sorties, 4 each.
  // Mail = pouch drops, fire = water drops on village fires,
  // passenger = carry a passenger gently (comfort meter in game.js).
  const passengers = ["Bu Sari, midwife", "Pak Haji Umar", "Nia, schoolteacher", "Dr. Laras"];
  const sorties = villages.map((v, i) => ({
    id: i, map: Math.floor(i / 4),
    mission: ["mail", "fire", "passenger"][i % 3],
    missionName: ["Mail Run", "Fire Watch", "Passenger Hop"][i % 3],
    passenger: passengers[Math.floor(i / 3) % 4],
    name: `Sortie ${i + 1} — ${v[0]}`,
    from: v[0], to: v[1],
    phase: phases[i],
    wind: i % 6,
    gates: 6,
    timeLimit: 150 - i * 3,           // lanterns go out
    seed: 1234 + i * 7919,
    curve: 0.7 + (i % 4) * 0.35,       // how far gates wander off the valley axis
    climb: (i % 3) * 26,
    mail: [0, 1].map(k => ({
      id: i * 2 + k,
      village: k === 0 ? v[0] : v[1],
      kind: mailKinds[(i + k * 5) % mailKinds.length],
      afterGate: k === 0 ? 1 : 4,      // drop zone sits past this gate index
      kg: 35 + ((i * 2 + k) * 13) % 40, // real cargo weight for load planning
    })),
  }));
  // 18 refits: 3 groups x 6. One equipped per group; every stat is real in game.js.
  const refits = [
    // engine group: power / fuel burn
    { group: "Engine", name: "Stock Kestrel 90", cost: 0, power: 1.0, burn: 1.0, lift: 0, armour: 0, note: "honest, thirsty" },
    { group: "Engine", name: "Dawn-Tuned Kestrel", cost: 18, power: 1.08, burn: 0.95, lift: 0, armour: 0, note: "+8% power" },
    { group: "Engine", name: "Tea-Clipper Radial", cost: 34, power: 1.16, burn: 1.12, lift: 0, armour: 0, note: "fast, drinks fuel" },
    { group: "Engine", name: "Sipper Carburettor", cost: 26, power: 0.97, burn: 0.72, lift: 0, armour: 0, note: "28% less burn" },
    { group: "Engine", name: "Monsoon Supercharger", cost: 52, power: 1.24, burn: 1.25, lift: 0, armour: 0, note: "climbs through gusts" },
    { group: "Engine", name: "Lantern-Keeper Special", cost: 70, power: 1.18, burn: 0.85, lift: 0, armour: 0, note: "power and economy" },
    // wing group: lift / stall
    { group: "Wing", name: "Canvas Standard Wing", cost: 0, power: 0, burn: 0, lift: 1.0, armour: 0, note: "as delivered" },
    { group: "Wing", name: "Terrace Slats", cost: 16, power: 0, burn: 0, lift: 1.1, armour: 0, note: "slower stall" },
    { group: "Wing", name: "Long Mailplane Wing", cost: 32, power: 0, burn: 0, lift: 1.18, armour: 0, note: "floats at drop speed" },
    { group: "Wing", name: "Clipped Courier Wing", cost: 30, power: 0, burn: 0, lift: 0.94, armour: 0, note: "rolls quicker" },
    { group: "Wing", name: "Bamboo Rib Wing", cost: 44, power: 0, burn: 0, lift: 1.12, armour: 1, note: "light and forgiving" },
    { group: "Wing", name: "Festival Lantern Wing", cost: 64, power: 0, burn: 0, lift: 1.22, armour: 1, note: "lit tips, huge lift" },
    // frame group: armour / tank
    { group: "Frame", name: "Wood & Doped Canvas", cost: 0, power: 0, burn: 0, lift: 0, armour: 0, tank: 100, note: "light, fragile" },
    { group: "Frame", name: "Mail-Sack Padding", cost: 14, power: 0, burn: 0, lift: 0, armour: 1, tank: 100, note: "softer knocks" },
    { group: "Frame", name: "Long-Range Tank", cost: 28, power: 0, burn: 0, lift: 0, armour: 0, tank: 140, note: "+40 fuel" },
    { group: "Frame", name: "River-Float Kit", cost: 36, power: 0, burn: 0, lift: 0, armour: 2, tank: 105, note: "survives a splash" },
    { group: "Frame", name: "Hardwood Spar Frame", cost: 48, power: 0, burn: 0, lift: 0, armour: 3, tank: 110, note: "takes gate clips" },
    { group: "Frame", name: "Postmaster's Pride", cost: 72, power: 0, burn: 0, lift: 0, armour: 4, tank: 150, note: "armour and range" },
  ];
  // 6 planes in the garage: each has its OWN airframe shape (v30:
  // high-wing Kestrel / twin-float Heron / low-wing Swift / twin-engine
  // Freighter; v63 Api Lentera water bomber for Fire Watch; v64
  // Lentera Penumpang passenger liner) drawn in
  // showcase AND flight, and every
  // stat multiplies/adds into S.stats() in game.js (real flight model).
  const planes = [
    { name: "Kestrel Post", shape: "kestrel", role: "balanced mailplane", cost: 0, emptyKg: 420, mtowKg: 720,
      main: [246, 233, 204], accent: [178, 38, 34],
      power: 1.0, burn: 1.0, lift: 1.0, armour: 0, tank: 0, roll: 1.0,
      note: "the honest starter — no surprises" },
    { name: "Sungai Heron", shape: "heron", role: "river floatplane", cost: 40, emptyKg: 460, mtowKg: 790,
      main: [232, 240, 226], accent: [24, 118, 128],
      power: 0.96, burn: 1.05, lift: 1.08, armour: 1, tank: 10, roll: 0.95,
      note: "twin floats, shrugs off splashes" },
    { name: "Terrace Swift", shape: "swift", role: "clipped courier", cost: 65, emptyKg: 390, mtowKg: 680,
      main: [250, 224, 178], accent: [214, 116, 28],
      power: 1.14, burn: 1.15, lift: 0.94, armour: 0, tank: -10, roll: 1.18,
      note: "low clipped wing, fast, thirsty" },
    { name: "Senja Freighter", shape: "freighter", role: "heavy dusk hauler", cost: 95, emptyKg: 620, mtowKg: 1040,
      main: [238, 220, 196], accent: [106, 58, 122],
      power: 1.06, burn: 1.2, lift: 1.04, armour: 2, tank: 30, roll: 0.9,
      note: "twin engines, cargo hull, slow roll" },
    { name: "Api Lentera", shape: "bomber", role: "water bomber · fire watch", cost: 80, emptyKg: 560, mtowKg: 980,
      main: [250, 226, 170], accent: [204, 62, 28],
      power: 1.10, burn: 1.18, lift: 1.12, armour: 2, tank: 20, roll: 0.92,
      note: "belly tank scoops the river" },
    { name: "Lentera Penumpang", shape: "airliner", role: "passenger liner · comfort", cost: 70, emptyKg: 520, mtowKg: 920,
      main: [248, 240, 222], accent: [18, 110, 118],
      power: 1.04, burn: 1.08, lift: 1.06, armour: 1, tank: 15, roll: 0.98,
      note: "six cabin windows, soft ride" },
  ];
  // 12 post feats: every one is earned by a real event in game.js.
  const feats = ["Dead-centre lantern", "Three-gate ribbon", "Pouch in the ring", "Both pouches home",
    "Push through the front", "Wise divert", "Greased touchdown", "Home on fumes",
    "All six lanterns", "Beat the lanterns-out", "Clean airframe", "Dusk delivery"];
  // Lantern keepers radio the pilot; one per wind front.
  const keepers = [
    { name: "Bu Sari · Sawah tower", line: "Cold air off the terraces — ride it, don't fight it." },
    { name: "Pak Rudi · River post", line: "Mist is drifting along the water. Gates stay lit for you." },
    { name: "Mbak Tini · Falls hut", line: "Rotor beside the falls will roll you. Ribbons show the way." },
    { name: "Pak Darma · Kiln yard", line: "Valley is breathing sideways. Call divert or push early." },
    { name: "Bu Lastri · Tea shed", line: "Warm lift over the kilns — free climb if you take it." },
    { name: "Pak Wiryo · Hanggar Senja", line: "Lanterns hang almost still. Bring her home gentle." },
  ];
  const featNotes = ["thread a gate through its heart", "three lanterns in a row, no clip",
    "a pouch lands inside the gold ring", "both pouches delivered in one sortie",
    "choose PUSH at the closing front", "choose DIVERT at the closing front",
    "touch down on the strip and roll out", "land with under 22 fuel left",
    "thread all six lanterns", "land before the lanterns go out",
    "land with under 5% airframe damage", "deliver mail on a dusk sortie"];
  return { windFronts, maps, sorties, refits, planes, feats, featNotes, keepers,
    totals: { sorties: sorties.length, gates: sorties.reduce((a, s) => a + s.gates, 0),
      windFronts: windFronts.length, mailJobs: sorties.reduce((a, s) => a + s.mail.length, 0),
      refits: refits.length, planes: planes.length, feats: feats.length, decisions: sorties.length, maps: maps.length, missions: 3 } };
})();
