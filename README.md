# best-flight-game-20261219-1200

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/0xfari/best-flight-game-20261219-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/0xfari/best-flight-game-20261219-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**Kitepost — Courier of the Ember Coast.** A complete flight game in plain
canvas JavaScript: you fly the mail plane Skimmer (KP-07) through a working
day of five sorties over an island coast — thread the sky rings, drop the
mail on the harbour, skim the lighthouse lamp, haul medicine over the snow
peak, then land her home on runway 36 as dusk falls.

- Chase, cockpit and tower cameras; lit gauges, compass/speed/altitude
  tapes, artificial horizon, minimap and target marker on the HUD.
- A flight model with trade-offs: throttle feeds speed, climbing bleeds it,
  banking turns, thin air and an empty tank both bite; fuel and hull turn
  every sortie into decisions.
- A living coast: shaded heightfield islands, sea glitter, clouds, pine
  forest, a harbour town with lit windows, wind turbines, fishing boats, a
  sweeping lighthouse beam, approach lights and PAPI lamps.
- Every sound synthesised live with WebAudio — engine, wind, ring chimes.
- Keyboard + mouse, no build step, no network: static files under `game/`.

Controls: W/S pitch, A/D bank, mouse steers, SHIFT/CTRL throttle, SPACE
brake, Q/E rudder, G gear, V flaps, X drop mail, C camera, L lights, M mute.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Hand in locally with `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

---
<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
