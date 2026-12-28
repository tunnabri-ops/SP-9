# Changelog

## 1.0.0 — 2026-12-29

First release.

- Plain-words request parsing (kind, palette, weapon, cape, shield, crown),
  including animal-plus-class combinations like "a fox mage".
- Eight character kinds (knight, mage, archer, rogue, robot, slime, cat, fox)
  drawn procedurally on a 24×24 grid, eight palettes, seven weapons,
  headgear, shields, capes, emblems, generated names and stats.
- Six animations per character: idle, walk, attack, jump, hurt, cast.
- Exports: SVG sprite sheet, atlas JSON with durations and feet anchor,
  ASCII PPM sheet, tile maps as text/SVG/Tiled JSON.
- Seeded tile maps with a carved, BFS-verified spawn-to-goal route.
- Playable one-file HTML game: movement, slime enemies, coins, goal, HUD,
  keyboard and touch controls.
- QA validator scoring every frame 0–100.
- CLI (`forge`, `sheet`, `atlas`, `ppm`, `map`, `game`, `validate`, `demo`,
  `serve`, `mcp`), a 127.0.0.1 web studio, and an MCP stdio server with five
  read/generate-only tools.
- Zero dependencies; Node.js 18 or newer.
