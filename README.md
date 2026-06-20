# 🌙 Night Arcade — 15 Two-Player Platformers

Fifteen original local **two-player** games, each a **single self-contained `index.html`** with
**zero dependencies** — all graphics hand-drawn on `<canvas>`, all sound generated procedurally
with the WebAudio API. No build step, no install, no internet required. Just open and play.

**▶ Open [`index.html`](index.html)** for the cover gallery, or open any game folder directly.

## The games

| Game | Type | Hook |
|------|------|------|
| ⚡ [Neon Vex](neon-vex/index.html) | Race | Neon wall-jump parkour gauntlet — first to the flag wins |
| 🍄 [Sprout Bros](sprout-bros/index.html) | Co-op | Mario-style: stomp, smash blocks, power-ups, reach the flag |
| 🔥 [Ember & Tide](ember-tide/index.html) | Co-op puzzle | Fire & water spirits; each survives only their element (3 levels) |
| 💥 [Clash Arena](clash-arena/index.html) | Versus | Smash-style damage-% knockback brawl with stocks |
| 🥷 [Shadow Dojo](shadow-dojo/index.html) | Versus | Shuriken duel in a vertical wall-jump dojo + smoke-bomb dash |
| 🌙 [Lunar Drift](lunar-drift/index.html) | Co-op | Low-gravity moon trek with limited jetpack fuel |
| ❄️ [Frostbite Peak](frostbite-peak/index.html) | Versus | Slippery-ice snowball fight with arcing throws |
| ⚙️ [Gear Works](gear-works/index.html) | Co-op puzzle | Two robots escape a factory via crushers, conveyors & switches |
| 🐒 [Jungle Rumble](jungle-rumble/index.html) | Co-op | Pendulum vine-swinging + roll attacks through the jungle |
| ⚔️ [Crypt Knights](crypt-knights/index.html) | Co-op | Sword-&-shield dungeon brawler with a boss fight |
| 🏴‍☠️ [Pirate's Plunder](pirates-plunder/index.html) | Co-op | Cannon-launch across the sea, beat the rising tide |
| 🦖 [Dino Valley](dino-valley/index.html) | Co-op | Mount dinos for unique abilities to cross lava |
| 🏙️ [Cyber Dash](cyber-dash/index.html) | Race | Grapple-hook + air-dash race through a neon city |
| 🟢 [Slime Time](slime-time/index.html) | Co-op puzzle | Cling to ceilings; grow/shrink to fit the gaps |
| 🪁 [Storm Chasers](storm-chasers/index.html) | Co-op | Glide and ride wind gusts up the sky, dodging lightning |

## Controls

Both players share one keyboard. Each game shows its exact controls on the start screen.

- **Player 1** — `W A S D` + game-specific action keys
- **Player 2** — `Arrow keys` + game-specific action keys
- **M** mute · **R** restart · **P** pause (where supported)

## Quality

Every game features hand-drawn **animated** sprites (idle / run / jump / fall + action frames),
tight delta-time platformer physics (variable jump height, coyote time, jump buffering),
parallax backgrounds, particle systems, screen shake, and procedural audio.

Each game is verified with [`smoke.mjs`](smoke.mjs) — a headless Node harness that runs the game
under a canvas/DOM/WebAudio shim, pumps ~190 animation frames, and fires both players' control
keys to catch runtime errors. Run it with:

```bash
node smoke.mjs neon-vex/index.html
```

---
Built overnight — 15 distinct mechanics, no two alike. 🎮
