# VELOCITY RUSH RACING

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/hazel-lark-61-2012/velocity-rush-racing/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/hazel-lark-61-2012/velocity-rush-racing/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

**VELOCITY RUSH RACING** is an original top-down 2D circuit racer built
for make.fun's *best-racing-game-20261202-2000* bounty. Four cars line up
on the grid of a twisty original circuit — a fast bottom straight, a
climbing right-hand side, a dipping S through the middle, and a tight
hairpin down the left. Three laps. Brake early, drift the hairpin, hit
the glowing blue boost pads, and beat Nova, Comet and Orbit to the
checkered line.

## How to play

- **Drive:** W A S D or arrow keys (Up accelerates, Down/Space brakes)
- **Steer:** Left / Right — the car drifts when you turn hard at speed
- **Start / restart:** click START RACE, or press Enter; R restarts any time
- **Pause:** P or Esc — **Mute:** M
- **Boost pads:** glowing blue chevrons on the straights give a speed burst
- **Off track:** the grass drags hard and caps your speed — stay on the asphalt

## The race

| Feature | Detail |
| --- | --- |
| Track | One original closed circuit, red/white curbs, checkered start line |
| Rivals | 3 AI cars with different top speeds, skill and racing lines |
| Laps | 3, with lap times, best lap and live positions (P1–P4) |
| HUD | Lap counter, race time, best lap, position, speed in km/h, track minimap |
| Countdown | 3–2–1–GO with beeps; the cars hold on the grid until GO |
| Sound | Synthesised engine hum, beeps and fanfare (WebAudio, no files) |
| Finish | Results table with every car's time and best lap |

Positions are decided by distance along the track while racing, and by
finish time once cars cross the line. Your best race time is saved in the
browser.

## Run it

No build step, no network. Serve `game/` with any static server and open
`index.html` in a desktop browser:

```sh
node serve.ts
# then open http://localhost:8080
```

## Layout

- `game/` — the playable game, plain static files (HTML + ES modules)
- `game/src/` — one file per job: track spline, race logic, AI, input, audio, rendering, staged screenshots
- `screenshots/` — 4 real renders of the game in a browser
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Entry

Built for [make.fun — best racing game](https://make.fun/c/best-racing-game-20261202-2000).
License: MIT.
