# LANTERN POST — 12 dawn-mail sorties, 72 lantern gates, 6 wind fronts, 24 mail jobs, 4 mail planes, 18 refits, 12 feats, 12 decisions

[![make.fun competition](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/c/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/AkmalJ/lantern-post/rank.svg)](https://make.fun/c/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/AkmalJ/lantern-post/reward.svg)](https://make.fun/c/best-flight-game-20261219-1200)

Thread the giant lanterns and drop the mail before they go out.

You fly the dawn mail up a terraced valley. Every sortie starts parked on
the home strip (18): throttle up, rotate, then thread six giant
double-ring paper-lantern gates that wind left and right while climbing
and diving across the valley. After the third ring the wind front
closes in and you choose — **1 DIVERT** wide for calm air and +20 seconds
of lantern light, or **2 PUSH** through rough air for +800 points. Drop
both mail pouches into the gold rings on the village greens (watch the
lead marker), then land slow on the village strip (36) before the
lanterns go out.

## Depth, all of it real

- **12 sorties** up the valley at dawn, day and dusk, each with its own
  route, mail and tightening lanterns-out clock — **72 lantern gates**
  in total (6 per sortie).
- **6 wind fronts** (Dawn Katabatic, River Mist Drift, Cliff Rotor,
  Monsoon Shoulder, Ember Thermal, Last-Light Calm), each with a keeper
  on the radio, real drift and gusts that shove the plane.
- **24 mail jobs** — two named pouches per sortie, dropped ballistically
  with a predicted-landing marker.
- **4 mail planes** in the garage showcase (Kestrel Post, Sungai Heron,
  Terrace Swift, Senja Freighter). Power, lift, roll, armour, tank and
  burn all feed the flight model; buy and fit them with stamps.
- **18 refits** in three groups (engine / wing / frame), one fitted per
  group, every delta applied to the plane you fly.
- **12 feats** fired by real events, **12 divert-or-push decisions**
  (one per sortie), per-surface airframe damage (ENG / WING L / WING R /
  TAIL / GEAR / FUSE), fuel burn, flaps, trim, cockpit and chase
  cameras, a post turnaround pick-1-of-3 after every landing, and a
  flight-recorder end screen that graphs altitude, speed and fuel.

## How to fly

| Input | Action |
| --- | --- |
| Mouse | Steer — bank and climb with it (mouse up = climb) |
| W / S | Throttle up / down |
| Space | Drop the mail pouch |
| F | Flaps (slow, soft landings) |
| T | Trim |
| C | Cockpit / chase camera |
| 1 / 2 | Divert wide / push through |
| P | Pause |
| M | Mute (master gain to exactly 0) |

Rotate above ~85 kt with the mouse up. Land slow with flaps down;
hard arrivals bend the gear and tear canvas. Score becomes stamps,
stamps become planes and refits.

## Running it

Static files, no build step, no network. Open `game/index.html` in a
desktop browser, or serve the folder:

```sh
python3 -m http.server 8000
# then visit http://localhost:8000/game/
```

The world is a real WebGL 3D valley (ridged mountains, a wide
meandering river kept in its banks, proportional villages, two fully
marked strips) with a 2D enamel-and-brass HUD. Audio is procedural
WebAudio: pentatonic pluck backsound, engine and wind tied to the
flight model, and small honest SFX.

Source is split one job per file under `game/src/` — `data.js` (the
depth tables), `world.js` (the valley), `models.js` (plane, gates,
showroom), `flight.js` (flight model and rules), `hud.js`,
`screens.js`, `audio.js`, `glcore.js`, `state.js`, `main.js`.

Screenshot states used for the entry frames are reachable with
`?shot=1..4` and menu screens with `?screen=garage|board|title|refits|turnaround|recorder`;
they only park the plane in front of the camera — everything shown is
the real game rendering itself.
