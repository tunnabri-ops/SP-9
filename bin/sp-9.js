#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const core = require('../src/core');
const { createServer } = require('../src/server');
const { runMcp } = require('../src/mcp');

const HELP = `SP-9 — describe a character, get a sprite set, a map, and a playable game.
Everything is drawn by deterministic code. No image model, no network.

Usage:
  sp-9 forge [options]        Print the character spec as JSON
  sp-9 sheet [options]        Write an SVG sprite sheet (all animations)
  sp-9 atlas [options]        Print the atlas JSON for the sheet
  sp-9 ppm [options]          Write the sheet as an ASCII PPM image
  sp-9 map [options]          Print a tile map (add --svg or --tiled)
  sp-9 game [options]         Write a playable one-file HTML game
  sp-9 validate [options]     QA-check the character (exit 1 on problems)
  sp-9 demo                   Forge a hero, a map and a game into ./sp9-demo/
  sp-9 serve [--port 4179]    Local web studio on 127.0.0.1
  sp-9 mcp                    MCP stdio server for AI agents

Options:
  --request "a fox mage with a staff in violet"   plain-words request
  --seed TEXT        any text; same seed = same character
  --kind NAME        knight mage archer rogue robot slime cat fox
  --palette NAME     ember forest ocean violet sand rose slate mint
  --weapon NAME      sword staff bow dagger hammer axe wand none
  --headgear NAME    helmet wizard hood cap crown antenna none
  --name TEXT        character name
  --out FILE         output file for sheet/ppm/game/map --svg
  --width N --height N   map size (10-64)
  --scale N          SVG pixel scale
`;

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (next == null || next.startsWith('--')) args[key] = true;
      else { args[key] = next; i++; }
    } else args._.push(arg);
  }
  return args;
}

function specFrom(args) {
  return core.forge({
    request: args.request, seed: args.seed, kind: args.kind,
    palette: args.palette, weapon: args.weapon, headgear: args.headgear,
    name: args.name,
  });
}

function mapFrom(args, spec) {
  return core.generateMap({
    seed: args.seed || (spec && spec.seed) || 'sp-9-map',
    width: Number(args.width) || undefined,
    height: Number(args.height) || undefined,
  });
}

function writeOut(args, fallback, content) {
  const file = typeof args.out === 'string' ? args.out : fallback;
  fs.writeFileSync(file, content);
  console.log('wrote ' + file + ' (' + content.length + ' bytes)');
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const command = args._[0] || 'help';
  const spec = specFrom(args);

  switch (command) {
    case 'forge':
      console.log(JSON.stringify(spec, null, 2));
      break;
    case 'sheet':
      writeOut(args, 'sheet.svg', core.sheetSvg(spec, Number(args.scale) || 4));
      break;
    case 'atlas':
      console.log(JSON.stringify(core.atlas(spec), null, 2));
      break;
    case 'ppm':
      writeOut(args, 'sheet.ppm', core.sheetPpm(spec));
      break;
    case 'map': {
      const map = mapFrom(args, spec);
      if (args.svg) writeOut(args, 'map.svg', core.mapSvg(map));
      else if (args.tiled) console.log(JSON.stringify(core.mapTiled(map), null, 2));
      else {
        console.log(map.rows.join('\n'));
        console.log('spawn ' + JSON.stringify(map.spawn) + '  goal ' + JSON.stringify(map.goal) +
          '  reachable: ' + map.reachable);
      }
      break;
    }
    case 'game':
      writeOut(args, 'game.html', core.gameHtml(spec, mapFrom(args, spec)));
      break;
    case 'validate': {
      const result = core.validate(spec);
      console.log(spec.name + ' the ' + spec.kindLabel + ' — QA ' + result.score + '/100, ' +
        result.framesChecked + ' frames, ' + result.minPixels + '-' + result.maxPixels + ' px per frame');
      result.problems.forEach((p) => console.log('  problem: ' + p));
      result.warnings.forEach((w) => console.log('  warning: ' + w));
      if (!result.ok) process.exitCode = 1;
      break;
    }
    case 'demo': {
      fs.mkdirSync('sp9-demo', { recursive: true });
      const hero = core.forge({ request: 'a fox mage with a staff in violet and a cape' });
      const map = core.generateMap({ seed: hero.seed });
      fs.writeFileSync('sp9-demo/character.json', JSON.stringify(hero, null, 2));
      fs.writeFileSync('sp9-demo/sheet.svg', core.sheetSvg(hero));
      fs.writeFileSync('sp9-demo/atlas.json', JSON.stringify(core.atlas(hero), null, 2));
      fs.writeFileSync('sp9-demo/map.svg', core.mapSvg(map));
      fs.writeFileSync('sp9-demo/game.html', core.gameHtml(hero, map));
      console.log(hero.name + ' the ' + hero.kindLabel + ' forged into ./sp9-demo/');
      console.log('Open sp9-demo/game.html in a browser to play.');
      break;
    }
    case 'serve': {
      const port = Number(args.port) || 4179;
      createServer().listen(port, '127.0.0.1', () => {
        console.log('SP-9 studio at http://127.0.0.1:' + port + '/');
      });
      break;
    }
    case 'mcp':
      runMcp();
      break;
    default:
      console.log(HELP);
  }
}

main();
