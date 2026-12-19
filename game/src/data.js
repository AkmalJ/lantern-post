'use strict';
/* LANTERN POST — honest depth data.
   12 sorties x 6 lantern gates = 72 gates. 6 wind fronts. 24 mail jobs
   (2 pouches per sortie). 4 mail planes. 18 refits in 3 groups.
   12 feats. 12 divert-or-push decisions (one per sortie, after gate 3).
   Every number on the title screen is counted from these tables. */

/* Six wind fronts, each with its own keeper on the radio. */
LP.FRONTS = [
  { name: 'Dawn Katabatic', dir: 'EAST', kt: 6, gust: 0.35, keeper: 'BU SARI · SAWAH TOWER',
    quote: 'Cold air off the terraces — ride it, don\u2019t fight it.',
    pushQuote: 'Front is closing the valley. Divert wide or push through — your call, pilot.' },
  { name: 'River Mist Drift', dir: 'WEST', kt: 8, gust: 0.45, keeper: 'PAK DANU · RIVER POST',
    quote: 'Mist is walking up the river. Lanterns will show you the way.',
    pushQuote: 'Mist bank ahead, thick as porridge. Wide and calm, or straight through?' },
  { name: 'Cliff Rotor', dir: 'EAST', kt: 13, gust: 0.95, keeper: 'MBAK TINI · FALLS HUT',
    quote: 'Rotor off the cliff today — keep your wings honest.',
    pushQuote: 'Front is closing the valley. Divert wide or push through — your call, pilot.' },
  { name: 'Monsoon Shoulder', dir: 'WEST', kt: 15, gust: 1.15, keeper: 'PAK RUDI · TEA STATION',
    quote: 'Monsoon shoulder is leaning on us. Short hops, brave heart.',
    pushQuote: 'Rain curtain on the ridge. Divert for calm air or push and earn it?' },
  { name: 'Ember Thermal', dir: 'EAST', kt: 10, gust: 0.7, keeper: 'BU LARAS · KILN YARD',
    quote: 'Thermals over the kilns — free lift if you dare to circle.',
    pushQuote: 'Thermal street is boiling. Swing wide, or ride the rough lift through?' },
  { name: 'Last-Light Calm', dir: 'WEST', kt: 4, gust: 0.2, keeper: 'PAK WIRYO · HANGGAR SENJA',
    quote: 'Lanterns hang almost still. Bring her home gentle.',
    pushQuote: 'Last light is going. One wide calm turn, or push for the strip?' }
];

/* Twelve sorties up the terraced valley. Light cycles dawn/day/dusk,
   the lanterns-out clock tightens, fronts repeat with more wind. */
LP.SORTIES = [
  { from: 'Sawah Lintang', to: 'Kampung Embun', light: 'dawn', front: 0, time: 150, windAdd: 0,
    mail: ['seed letters', 'spare radio valves'], note: 'first light over the terraces' },
  { from: 'Teras Padi', to: 'Bukit Lentera', light: 'dawn', front: 1, time: 147, windAdd: 1,
    mail: ['exam results', 'a jar of sambal'], note: 'mist walks the river' },
  { from: 'Air Terjun Kecil', to: 'Desa Kabut', light: 'day', front: 2, time: 144, windAdd: 0,
    mail: ['wedding invites', 'irrigation maps'], note: 'hard rolls beside the falls' },
  { from: 'Ladang Teh', to: 'Kampung Asap', light: 'day', front: 3, time: 141, windAdd: 0,
    mail: ['tea auction bids', 'rain gauge charts'], note: 'the monsoon leans in' },
  { from: 'Bukit Pinus', to: 'Kampung Sungai', light: 'dawn', front: 0, time: 138, windAdd: 2,
    mail: ['pine resin orders', 'a christening gown'], note: 'cold air, clean wings' },
  { from: 'Tangga Sawah', to: 'Desa Senja', light: 'dusk', front: 5, time: 135, windAdd: 1,
    mail: ['lantern oil receipts', 'love letters, three'], note: 'home before the lamps' },
  { from: 'Desa Bambu', to: 'Kampung Kiln', light: 'day', front: 4, time: 132, windAdd: 0,
    mail: ['kiln firing schedules', 'glaze samples'], note: 'thermals over the kilns' },
  { from: 'Pasar Pagi', to: 'Teras Atas', light: 'dawn', front: 1, time: 129, windAdd: 3,
    mail: ['market price lists', 'a bag of coffee'], note: 'the valley wakes hungry' },
  { from: 'Lembah Sunyi', to: 'Pondok Terbang', light: 'dusk', front: 5, time: 126, windAdd: 2,
    mail: ['sheet music', 'medicine for the midwife'], note: 'quiet valley, loud heart' },
  { from: 'Sawah Terakhir', to: 'Desa Pelita', light: 'dawn', front: 4, time: 123, windAdd: 2,
    mail: ['harvest tallies', 'a wedding ring'], note: 'last fields, first light' },
  { from: 'Kampung Awan', to: 'Bukit Lentera', light: 'day', front: 2, time: 120, windAdd: 3,
    mail: ['weather balloons', 'school primers'], note: 'cloud village, cliff wind' },
  { from: 'Kampung Fajar', to: 'Hanggar Senja', light: 'dusk', front: 5, time: 117, windAdd: 0,
    mail: ['postage stamps', 'tea samples'], note: 'the last run of the day' }
];

/* Four mail planes. Every stat feeds the flight model: power scales
   acceleration and top speed, lift scales climb and stall margin,
   roll scales turn rate, armour soaks damage, tank is real fuel,
   burn scales fuel consumption. */
/* shape picks a genuinely different airframe mesh in models.js (showcase
   AND flight): kestrel high-wing tricycle, heron parasol twin-float boat
   hull, swift low swept wing + V-tail, freighter twin-engine cargo hull.
   gearY is the local underside (wheel/float bottom) for stage parking. */
LP.PLANES = [
  { name: 'Kestrel Post', role: 'BALANCED MAILPLANE', note: 'the honest starter — no surprises',
    shape: 'kestrel', showcaseScale: 1.86, gearY: -9.45,
    price: 0, power: 1.00, lift: 1.00, roll: 1.00, armour: 0, tank: 100, burn: 1.00,
    main: [243, 234, 214], accent: [176, 42, 38], dark: [74, 52, 44] },
  { name: 'Sungai Heron', role: 'RIVER FLOATPLANE', note: 'twin floats, shrugs off splashes',
    shape: 'heron', showcaseScale: 1.68, gearY: -9.3,
    price: 40, power: 0.96, lift: 1.08, roll: 0.95, armour: 1, tank: 110, burn: 1.02,
    main: [238, 242, 236], accent: [22, 110, 116], dark: [40, 66, 70] },
  { name: 'Terrace Swift', role: 'CLIPPED COURIER', note: 'low clipped wing, fast, thirsty',
    shape: 'swift', showcaseScale: 2.02, gearY: -8.4,
    price: 65, power: 1.14, lift: 0.94, roll: 1.18, armour: 0, tank: 90, burn: 1.12,
    main: [246, 236, 214], accent: [214, 124, 32], dark: [86, 56, 36] },
  { name: 'Senja Freighter', role: 'HEAVY DUSK HAULER', note: 'twin engines, cargo hull, slow roll',
    shape: 'freighter', showcaseScale: 1.62, gearY: -9.2,
    price: 95, power: 1.04, lift: 1.02, roll: 0.82, armour: 2, tank: 130, burn: 1.20,
    main: [240, 232, 220], accent: [96, 58, 128], dark: [58, 44, 66] }
];

/* Eighteen refits, three groups of six. One fitted per group; deltas
   stack onto the fitted plane in LP.stats(). */
LP.REFIT_GROUPS = [
  { id: 'engine', name: 'ENGINE', stock: 'Stock Kestrel 90' },
  { id: 'wing', name: 'WING', stock: 'Canvas Standard Wing' },
  { id: 'frame', name: 'FRAME', stock: 'Wood & Doped Canvas' }
];
LP.REFITS = [
  /* engine */
  { group: 'engine', name: 'Dawn-Tuned Kestrel', desc: '+8% power, sips a little more', price: 18, power: 0.08, burn: 0.03 },
  { group: 'engine', name: 'Twin-Carb Manifold', desc: '+12% power, thirstier still', price: 26, power: 0.12, burn: 0.06 },
  { group: 'engine', name: 'Long-Throw Prop', desc: '+5% power, gentler burn', price: 16, power: 0.05, burn: -0.04 },
  { group: 'engine', name: 'Turbo Lantern Blower', desc: '+18% power for brave pilots', price: 38, power: 0.18, burn: 0.10 },
  { group: 'engine', name: 'Economy Needle Jets', desc: 'burns 12% less, same power', price: 14, burn: -0.12 },
  { group: 'engine', name: 'High-Altitude Jets', desc: '+10% power up where rings climb', price: 30, power: 0.10, burn: 0.02 },
  /* wing */
  { group: 'wing', name: 'Long-Span Glider Wing', desc: '+10% lift, slower roll', price: 20, lift: 0.10, roll: -0.06 },
  { group: 'wing', name: 'Clipped Sport Wing', desc: '+14% roll, less lift', price: 18, roll: 0.14, lift: -0.05 },
  { group: 'wing', name: 'Slatted Leading Edge', desc: '+7% lift, forgiving stalls', price: 16, lift: 0.07 },
  { group: 'wing', name: 'Aileron Servo Tabs', desc: '+10% roll, crisp banks', price: 22, roll: 0.10 },
  { group: 'wing', name: 'Terrace Thermaller', desc: '+12% lift, rides ember air', price: 28, lift: 0.12, roll: -0.03 },
  { group: 'wing', name: 'Balanced Barn Door', desc: '+5% lift and +5% roll', price: 24, lift: 0.05, roll: 0.05 },
  /* frame */
  { group: 'frame', name: 'River-Proof Keel', desc: '+1 armour, shrugs splashes', price: 16, armour: 1 },
  { group: 'frame', name: 'Armoured Mail Bay', desc: '+2 armour around the pouches', price: 28, armour: 2 },
  { group: 'frame', name: 'Belly Tank, Small', desc: '+15 tank for long valleys', price: 18, tank: 15 },
  { group: 'frame', name: 'Belly Tank, Grand', desc: '+30 tank, the full tour', price: 32, tank: 30 },
  { group: 'frame', name: 'Bamboo-Braced Frame', desc: '+1 armour, +10 tank', price: 26, armour: 1, tank: 10 },
  { group: 'frame', name: 'Postmaster\u2019s Special', desc: '+1 armour, +20 tank, tuned', price: 40, armour: 1, tank: 20, power: 0.04 }
];

/* Twelve feats, each fired by a real event in flight or the hangar. */
LP.FEATS = [
  { id: 'first-light', name: 'First Light', desc: 'Take off for the first time' },
  { id: 'ring-streak', name: 'Ring Streak', desc: 'Thread three lanterns in a row' },
  { id: 'full-string', name: 'Full String', desc: 'Thread all six lanterns in a sortie' },
  { id: 'both-pouches', name: 'Both Pouches', desc: 'Deliver both mail pouches' },
  { id: 'gentle-hands', name: 'Gentle Hands', desc: 'Touch down soft and slow' },
  { id: 'push-through', name: 'Push Through', desc: 'Choose PUSH at the front' },
  { id: 'wise-divert', name: 'Wise Divert', desc: 'Choose DIVERT and still land in time' },
  { id: 'beat-lanterns', name: 'Beat the Lanterns', desc: 'Land before the lanterns go out' },
  { id: 'cockpit-home', name: 'Cockpit Home', desc: 'Land from the cockpit camera' },
  { id: 'fumes-home', name: 'Home on Fumes', desc: 'Land with under 15 fuel left' },
  { id: 'unmarked', name: 'Unmarked', desc: 'Finish a sortie with no damage' },
  { id: 'new-wings', name: 'New Wings', desc: 'Buy and fit another mail plane' }
];

/* Winding gate course: x swings across the valley, y climbs and dives,
   converging on the arrival strip. Per-sortie seed mirrors/scales it. */
LP.GATE_X = [-305, 345, -385, 305, -185, 0];
LP.GATE_Y = [105, 275, 125, 315, 140, 90];
LP.GATE_Z = [-420, -760, -1100, -1440, -1760, -2020];
LP.DEP = { x: 0, z: 60, stripZ0: 210, stripZ1: -330, num: '18' };
LP.ARR = { x: 0, z: -2260, stripZ0: -1990, stripZ1: -2530, num: '36' };
LP.DROPS = [
  { x: 250, z: -930, name: 'village green' },
  { x: -240, z: -1880, name: 'post house yard' }
];
