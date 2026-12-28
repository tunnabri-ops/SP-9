# SP-9

**Describe a character in plain words. Get a sprite set, a map, and a playable game — drawn entirely by code.**

SP-9 is a zero-dependency Node.js tool that turns a request like
*"a fox mage with a staff in violet and a cape"* into a complete 2D game
character: a 24×24 pixel sprite with six animations, an SVG sprite sheet with
an atlas, a seeded tile map with a guaranteed route, and a one-file HTML game
you can open and play. No image model, no API key, no network — the same seed
always forges the same character, so an AI agent, a script, or a person can
regenerate any asset exactly.

Inspired by [0x0funky/agent-sprite-forge](https://github.com/0x0funky/agent-sprite-forge),
which showed how much people want "say it, get game art". SP-9 takes the
opposite route to the same idea: instead of an image model painting each
frame, a deterministic procedural artist draws every pixel from parts, poses
and palettes — instant, offline, and reproducible.

## Quick start

Requires Node.js 18 or newer. There is nothing to install.

```bash
git clone https://github.com/tunnabri-ops/SP-9.git
cd SP-9

# Forge a character from a request
node bin/sp-9.js forge --request "a fox mage with a staff in violet and a cape"

# Everything at once: spec, sheet, atlas, map and a playable game
node bin/sp-9.js demo          # writes ./sp9-demo/ — open game.html

# The web studio
node bin/sp-9.js serve         # http://127.0.0.1:4179/
```

## What it makes

| Output | Command | Notes |
| --- | --- | --- |
| Character spec | `forge` | Name, kind, palette, parts, stats, colours as JSON |
| Sprite sheet | `sheet` | SVG, all six animations, crisp pixel rects |
| Atlas | `atlas` | Frame rectangles, durations and feet anchor as JSON |
| Raster sheet | `ppm` | ASCII PPM (P3); transparency is magenta for colour-keying |
| Tile map | `map` | Text grid, `--svg` picture, or `--tiled` Tiled-compatible JSON |
| Playable game | `game` | One HTML file: move, attack, collect coins, reach the goal |
| QA report | `validate` | 0–100 score across every frame; exits non-zero on problems |

## Characters

Eight kinds — **knight, mage, archer, rogue, robot, slime, cat, fox** — each
with its own body plan (the slime squashes, the robot is boxy with an antenna,
the fox has ears and a tail), eight palettes (ember, forest, ocean, violet,
sand, rose, slate, mint), seven weapons (sword, staff, bow, dagger, hammer,
axe, wand), headgear (helmet, wizard hat, hood, cap, crown, antenna), shields,
capes, emblems and generated names and stats.

Requests are parsed for kind, palette, weapon, cape, shield and crown words.
Animal-plus-class requests combine: *"a cat rogue in mint"* gets the cat body
with the rogue's daggers and hood. Anything the request does not mention is
chosen from the seed.

## Animations

Every character gets the same six animations, posed by code so the feet stay
planted on the anchor:

- **idle** (4 frames) — breathing bob
- **walk** (6 frames) — leg and arm swing
- **attack** (5 frames) — wind-up, slash arc, follow-through
- **jump** (4 frames) — squash, rise, fall
- **hurt** (3 frames) — flash and lean back
- **cast** (5 frames) — raised weapon and a glowing orb

## Maps

`generateMap` scatters meadow, flowers, a pond, trees, rocks and a house on a
seeded grid (10×10 to 64×64), then carves an L-shaped path from spawn to goal
so a route always exists — verified by breadth-first search and reported as
`reachable`. Tiles carry names, colours and solidity, and export to SVG or to
Tiled's JSON map format.

## The game

`game` writes a single self-contained HTML file. Your character walks the
generated map with WASD or arrow keys (on-screen buttons on touch devices),
attacks slimes with Space, collects eight coins, and wins by reaching the
golden marker. Health, slime chasing, attack cooldowns, hurt flashing and
restart (`R`) are all in there. No external assets — the sprite frames are
embedded as data.

## For AI agents

- **MCP server:** `node bin/sp-9.js mcp` speaks MCP over stdio with five
  read/generate-only tools: `forge_character`, `animation_frames`,
  `sprite_sheet_svg`, `generate_map`, `validate_character`. It never writes
  files.
- **Skill file:** [SKILL.md](SKILL.md) tells an agent when and how to use SP-9.
- **Library:** `const sp9 = require('./src/core')` — `forge`, `allAnimations`,
  `sheetSvg`, `atlas`, `generateMap`, `gameHtml`, `validate`. The same
  `core.js` runs in the browser studio.

## Web studio

`node bin/sp-9.js serve` binds 127.0.0.1 only. Type a request, watch the
animations, read the QA score, and download the sheet, atlas or game. The
studio runs the identical core in your browser; a small JSON API
(`/api/forge`, `/api/sheet.svg`, `/api/atlas`, `/api/map`, `/api/game`,
`/api/validate`) exists for scripts.

## Honest limits

- This is a procedural artist, not an image model. Characters are charming
  24×24 chibi sprites from a fixed set of body plans and parts; SP-9 cannot
  draw an arbitrary described scene, a specific person's likeness, or
  hand-painted HD art.
- Front-facing only. There are no side or eight-direction views; the game
  flips the sprite horizontally for leftward movement.
- SVG and PPM are the raster story — no PNG encoder is bundled. Convert the
  SVG or PPM with any image tool if your engine needs PNG.
- The Tiled export references a tileset by name and tile count; you supply the
  tileset image in Tiled.
- The game is a small collect-and-reach-the-goal loop, not an engine.

## Development

```bash
npm test    # node --test — core, server and MCP suites
```

Zero dependencies, Node ≥ 18, MIT licensed. See [CHANGELOG.md](CHANGELOG.md).
