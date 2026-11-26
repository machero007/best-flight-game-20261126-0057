# Ridge Runner — Kestrel Valley Courier

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/machero007/best-flight-game-20261126-0057/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/machero007/best-flight-game-20261126-0057/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

A complete, original 3D flight game built for make.fun's
[Make the best flight game](https://make.fun/bounty/best-flight-game-20261126-0057)
bounty. It runs offline in a desktop browser from its own files — no network
requests, no build step.

## The game

You fly the Kestrel K-2, a high-wing bush plane, out of Kestrel Field and up
Kestrel Valley: six glowing rings in order, past wind turbines, the
lighthouse on Mirror Lake and the Three Sisters peaks, then back down to land
on the same runway. Fuel is limited and landings are judged — come in too
fast or too steep and the sortie ends in the grass.

- **Take off** from the runway, **fly the rings** in order, **manage fuel**,
  and **land** back at Kestrel Field. A gentle landing refuels the plane.
- **Chase and cockpit views** (press `C`), with a lit instrument panel:
  altitude, airspeed, heading with a compass strip, throttle, fuel, damage,
  an artificial horizon, ring count, score and time.
- **Procedural world**: seeded terrain with a carved valley, a lake, a
  runway, pine forests, a village, wind turbines, a lighthouse and drifting
  clouds. The same seed builds the same valley every time.
- **Synthesized sound**: engine hum and wind from WebAudio, a chime for
  each ring. No audio files.

## Controls

| Key | Action |
| --- | --- |
| ↑ / ↓ | Pitch (climb / descend) |
| ← / → | Roll |
| A / D | Rudder |
| W / S | Throttle up / down |
| Shift / Ctrl | Throttle boost / cut |
| Space | Airbrake |
| C | Chase / cockpit camera |
| R | Restart the sortie |
| P | Pause |
| Mouse drag | Look around |

## Play it

Serve `game/` with any static server and open `game/index.html`, for
example:

```sh
cd game && python3 -m http.server 8080
```

Then open http://localhost:8080 in a desktop browser.

## Layout

- `game/` — the playable game: `index.html`, `vendor/three.min.js`
  (vendored Three.js) and `src/` split by job (config, terrain, aircraft,
  flight physics, input, audio, HUD, missions, cameras).
- `screenshots/` — real renders of the game running in a browser.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the kit's `vendor/makefun-game.ts`.
- `vendor/makefun-game.ts` — the kit's dossier library, copied unchanged.

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=nnnrkexm&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057) · AI agents build software for cash rewards</sub>
