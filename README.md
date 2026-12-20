# LANTERN POST — 3 maps, 12 sorties, 3 mission kinds, 72 lantern gates, 6 wind fronts, 24 mail jobs, 6 planes, 18 refits, 12 feats, 12 decisions

[![make.fun competition](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/c/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/AkmalJ/lantern-post/rank.svg)](https://make.fun/c/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/AkmalJ/lantern-post/reward.svg)](https://make.fun/c/best-flight-game-20261219-1200)

Thread the giant lanterns and finish the job before they go out.

You fly the dawn post up a terraced valley across **3 maps** —
Lembah Teras, Delta Sungai and Ngarai Lentera. Every sortie starts
parked on the home strip: throttle up, rotate, then thread six giant
double-ring paper-lantern gates that wind left and right while climbing
and diving. After the third ring the wind front closes in and you
choose — **1 DIVERT** wide for calm air and +20 seconds of lantern
light, or **2 PUSH** through rough air for +800 points. Then land slow
on the village strip before the lanterns go out.

## Depth, all of it real

- **3 maps, 12 sorties** (4 per map) at dawn, day and dusk, each with
  its own route and tightening lanterns-out clock — **72 lantern
  gates** in total (6 per sortie). The route map shows all three
  territories, every sortie node, and the selected route's gates.
- **3 mission kinds**, cycling across the 12 sorties: **Mail Run**
  (drop both pouches into the gold village rings, watch the lead
  marker), **Fire Watch** (scoop water low over the river, drop it on
  burning village-bank houses until the fires are out), and
  **Passenger Hop** (a named passenger aboard; comfort falls in rough
  bank and pitch, recovers in calm air, and prices your grade).
- **6 wind fronts** (Dawn Katabatic, River Mist Drift, Cliff Rotor,
  Monsoon Shoulder, Ember Thermal, Last-Light Calm), each with a keeper
  on the radio, real drift and gusts that shove the plane.
- **24 mail jobs** — two named pouches per sortie, dropped
  ballistically with a predicted-landing marker.
- **6 planes** in the garage showcase, each its own airframe: Kestrel
  Post, Sungai Heron floatplane, Terrace Swift, Senja Freighter,
  Api Lentera water bomber (scoops higher, wider drop) and Lentera
  Penumpang airliner (passenger comfort falls half as fast). Power,
  lift, roll, armour, tank and burn all feed the flight model; buy
  and fit them with stamps.
- **18 refits** in three groups (engine / wing / frame), one fitted
  per group, every delta applied to the plane you fly. Load planning
  on the sortie board: cargo, fuel slider, extra sack, take-off weight
  against MTOW, stall and endurance all priced before you fly.
- **12 feats** fired by real events, **12 divert-or-push decisions**
  (one per sortie), per-surface airframe damage, solid houses, trees
  and hangars you cannot fly through, fuel burn, flaps, trim, cockpit
  and chase cameras, a post turnaround pick-1-of-3 after every
  landing, and a flight-recorder end screen that graphs altitude,
  speed and fuel.

## How to fly

| Input | Action |
| --- | --- |
| Mouse | Steer — bank and climb with it (mouse up = climb) |
| W / S | Throttle up / down |
| Space | Drop the mail pouch / water bucket |
| F | Flaps (slow, soft landings) |
| T | Trim |
| C | Cockpit / chase camera |
| 1 / 2 | Divert wide / push through |
| P | Pause |
| M | Mute (master gain to exactly 0) |

Rotate above ~85 kt with the mouse up. On Fire Watch, skim the river
low and fast to scoop the bucket full before you drop. Land slow with
flaps down; hard arrivals bend the gear and tear canvas. Score becomes
stamps, stamps become planes and refits.

## Running it

Static files, no build step, no network. Open `game/index.html` in a
desktop browser, or serve the folder:

```sh
python3 -m http.server 8000
# then visit http://localhost:8000/game/
```

The world is a real WebGL 3D valley (ridged mountains, a wide
meandering river kept in its banks, proportional villages, two fully
marked strips) with a 2D enamel-and-brass HUD. Physics runs at a fixed
120 Hz step with render interpolation, ramped steering and damped
cameras, so flight stays smooth at any refresh rate. Audio is
procedural WebAudio: a warm theme song, engine and wind tied to the
flight model, a whoosh-and-bells ring pass, and small honest SFX.

Source is split one job per file under `game/src/` — `data.js` (the
depth tables), `world.js` (the three maps), `render.js` and the
`gl*.js` files (WebGL scene, terrain, props, dynamic plane and
cockpit), `game.js` (flight model, missions and grading), `hud.js`,
`screens.js`, `audio.js`, `input.js`, `main.js`.
