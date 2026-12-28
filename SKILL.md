---
name: sp-9
description: Forge 2D game characters, animation sprite sheets, tile maps and a playable one-file HTML game from a plain-words request or a seed, deterministically and offline. Use when a user or agent needs game sprites, a character with idle/walk/attack/jump/hurt/cast animations, a tile map, or a tiny playable browser game without an image model or API key.
---

# SP-9

SP-9 draws 24×24 pixel characters by code. Same seed, same character, every
time — so assets are reproducible in scripts and CI.

## Fastest routes

```bash
node bin/sp-9.js forge --request "a fox mage with a staff in violet and a cape"
node bin/sp-9.js demo                       # spec + sheet + atlas + map + game.html
node bin/sp-9.js game --seed hero-1 --out game.html
node bin/sp-9.js serve                      # web studio on 127.0.0.1:4179
```

## MCP

`node bin/sp-9.js mcp` — stdio, read/generate only, never writes files.
Tools: `forge_character`, `animation_frames`, `sprite_sheet_svg`,
`generate_map`, `validate_character`.

## Library

```js
const sp9 = require('./src/core');
const hero = sp9.forge({ request: 'a cat rogue in mint' });
const frames = sp9.allAnimations(hero);      // idle/walk/attack/jump/hurt/cast
const sheet = sp9.sheetSvg(hero);            // SVG sprite sheet
const atlas = sp9.atlas(hero);               // frame rects + durations + anchor
const map = sp9.generateMap({ seed: hero.seed });
const game = sp9.gameHtml(hero, map);        // playable one-file HTML
const qa = sp9.validate(hero);               // 0-100, problems, warnings
```

## Rules of thumb

- Kinds: knight, mage, archer, rogue, robot, slime, cat, fox. Animal plus
  class ("fox mage") combines body and gear.
- Palettes: ember, forest, ocean, violet, sand, rose, slate, mint.
- Always run `validate` (or the MCP tool) before shipping a sheet; a score
  below 100 names the exact problem.
- Front-facing 24×24 only, SVG/PPM out (no PNG). Say so instead of promising
  painted art or eight-direction views.
