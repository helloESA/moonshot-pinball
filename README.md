# MOONSHOT PINBALL — Lunar Observatory

[![Make.fun](https://make.fun/badge/best-pinball-game-20261208-1600.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)
[![Rank](https://make.fun/badge/best-pinball-game-20261208-1600/helloESA/moonshot-pinball/rank.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)
[![Reward](https://make.fun/badge/best-pinball-game-20261208-1600/helloESA/moonshot-pinball/reward.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)

An original pinball game built for the [Make the best pinball game](https://make.fun/bounty/best-pinball-game-20261208-1600) bounty on make.fun. One table, one moon, no network: it runs entirely from its own static files in a desktop browser.

## The table

Moonshot Pinball is set in a lunar observatory. Three planet bumpers (Mars, Venus, Jupiter) guard the top of the table, the M-O-O rollover lanes spell out the moon, and an orbit ramp carries the ball over the crest and drops it back near the targets.

- **Plunger lane** — hold Space (or ArrowDown) to charge, release to launch. A perfect launch is worth a +1,000 skill shot.
- **3 pop bumpers** — 100 points each, times the multiplier, with a hard kick.
- **Orbit ramp** — a fast ball through the mouth rides the track over the top: +500.
- **M-O-O rollovers** — light all three to raise the multiplier (up to x5); completing the set at x5 starts multiball.
- **Drop targets** — clear all three for +1,500. **Spinner** in the middle pays 50 a spin. **Slingshots** above the flippers pay 50 and kick.
- **3 balls**, an extra ball at 25,000 points, and a drain that ends the party.

## Controls

| Key | Action |
| --- | --- |
| ← / Z | Left flipper |
| → / / | Right flipper |
| Hold Space / ↓, release | Charge and launch the plunger |
| R | Restart |
| M | Mute |
| P | Pause |
| Mouse | Click the left or right side to flip; hold the plunger lane to charge |

All sound is synthesized with WebAudio — no audio files.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no dependencies, no network requests. The game is plain
Canvas 2D with hand-written physics (gravity, segment/circle collision,
rotating flipper segments) split into one file per job: `table.js`,
`ball.js`, `flippers.js`, `bumpers.js`, `ramps.js`, `scoring.js`,
`sound.js`, `input.js`, `render.js`, `main.js`.

## License

MIT — see [LICENSE](LICENSE).
