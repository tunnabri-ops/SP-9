'use strict';
const test = require('node:test');
const assert = require('node:assert');
const core = require('../src/core');

test('same seed forges the same character', () => {
  assert.deepStrictEqual(core.forge({ seed: 'aria' }), core.forge({ seed: 'aria' }));
});

test('different seeds usually differ', () => {
  const names = new Set(['a', 'b', 'c', 'd', 'e', 'f'].map((s) => core.forge({ seed: s }).name));
  assert.ok(names.size > 1);
});

test('request parsing finds kind, palette, weapon and cape', () => {
  const spec = core.forge({ request: 'a knight with a sword in ember colours and a cape' });
  assert.strictEqual(spec.kind, 'knight');
  assert.strictEqual(spec.palette, 'ember');
  assert.strictEqual(spec.parts.weapon, 'sword');
  assert.strictEqual(spec.parts.cape, true);
});

test('animal plus class keeps the animal body and class gear', () => {
  const spec = core.forge({ request: 'a fox mage in violet' });
  assert.strictEqual(spec.kind, 'fox');
  assert.strictEqual(spec.parts.weapon, 'staff');
  assert.strictEqual(spec.parts.headgear, 'wizard');
  assert.strictEqual(spec.palette, 'violet');
});

test('every kind forges and passes QA at 100', () => {
  for (const kind of Object.keys(core.KINDS)) {
    const result = core.validate(core.forge({ seed: 'qa', kind }));
    assert.strictEqual(result.ok, true, kind + ': ' + result.problems.join(', '));
    assert.strictEqual(result.score, 100, kind + ' warnings: ' + result.warnings.join(', '));
  }
});

test('every palette passes QA', () => {
  for (const palette of Object.keys(core.PALETTES)) {
    const result = core.validate(core.forge({ seed: 'qa', kind: 'mage', palette }));
    assert.strictEqual(result.ok, true, palette);
  }
});

test('animations have the documented frame counts and sizes', () => {
  const spec = core.forge({ seed: 'anim', kind: 'knight' });
  const expected = { idle: 4, walk: 6, attack: 5, jump: 4, hurt: 3, cast: 5 };
  for (const [name, count] of Object.entries(expected)) {
    const frames = core.animationFrames(spec, name);
    assert.strictEqual(frames.length, count, name);
    for (const frame of frames) {
      assert.strictEqual(frame.length, 24);
      assert.ok(frame.every((row) => row.length === 24));
    }
  }
});

test('animation frames actually change', () => {
  const spec = core.forge({ seed: 'anim', kind: 'archer' });
  for (const name of Object.keys(core.ANIMATIONS)) {
    const frames = core.animationFrames(spec, name).map((f) => f.join('\n'));
    assert.ok(new Set(frames).size > 1, name + ' is static');
  }
});

test('unknown animation is an error, not a silent empty set', () => {
  assert.throws(() => core.animationFrames(core.forge({}), 'dance'), /unknown animation/);
});

test('sheet layout and atlas agree', () => {
  const spec = core.forge({ seed: 'sheet', kind: 'robot' });
  const atlas = core.atlas(spec);
  assert.strictEqual(atlas.width, 6 * 24);
  assert.strictEqual(atlas.height, 6 * 24);
  assert.strictEqual(Object.keys(atlas.frames).length, 4 + 6 + 5 + 4 + 3 + 5);
  assert.strictEqual(atlas.frames.walk_5.x, 5 * 24);
  assert.strictEqual(atlas.frames.cast_0.y, 5 * 24);
  assert.ok(atlas.frames.idle_0.durationMs > 0);
});

test('sheet SVG is well-formed and uses palette colours', () => {
  const spec = core.forge({ seed: 'svg', kind: 'cat', palette: 'rose' });
  const svg = core.sheetSvg(spec);
  assert.ok(svg.startsWith('<svg'));
  assert.ok(svg.trimEnd().endsWith('</svg>'));
  assert.ok(svg.includes(spec.colors.A));
  assert.ok((svg.match(/<rect/g) || []).length > 500);
});

test('frame SVG renders a single frame', () => {
  const svg = core.frameSvg(core.forge({ seed: 'one', kind: 'slime' }), 'idle', 0);
  assert.ok(svg.includes('width="288"'));
});

test('PPM sheet has the right header and pixel count', () => {
  const ppm = core.sheetPpm(core.forge({ seed: 'ppm', kind: 'rogue' }));
  const lines = ppm.trimEnd().split('\n');
  assert.strictEqual(lines[0], 'P3');
  assert.strictEqual(lines[1], '144 144');
  assert.strictEqual(lines.length, 3 + 144);
  assert.strictEqual(lines[3].trim().split(/\s+/).length, 144 * 3);
});

test('maps are deterministic and always reachable', () => {
  for (const seed of ['one', 'two', 'three', 'four', 'five']) {
    const map = core.generateMap({ seed });
    assert.deepStrictEqual(map, core.generateMap({ seed }));
    assert.strictEqual(map.reachable, true, seed);
    assert.strictEqual(map.rows.length, 16);
    assert.ok(map.rows.every((r) => r.length === 24));
  }
});

test('map size is clamped to 10-64', () => {
  assert.strictEqual(core.generateMap({ width: 2, height: 500 }).width, 10);
  assert.strictEqual(core.generateMap({ width: 2, height: 500 }).height, 64);
});

test('map SVG and Tiled export describe the same map', () => {
  const map = core.generateMap({ seed: 'tiled' });
  assert.ok(core.mapSvg(map).startsWith('<svg'));
  const tiled = core.mapTiled(map);
  assert.strictEqual(tiled.orientation, 'orthogonal');
  assert.strictEqual(tiled.layers[0].data.length, map.width * map.height);
  assert.ok(tiled.layers[0].data.every((gid) => gid >= 1 && gid <= Object.keys(core.TILES).length));
});

test('validate catches a broken spec', () => {
  const spec = core.forge({ seed: 'bad', kind: 'knight' });
  spec.colors.A = 'not-a-colour';
  const result = core.validate(spec);
  assert.strictEqual(result.ok, false);
  assert.ok(result.score < 100);
});

test('contrast is symmetric and sane', () => {
  assert.ok(Math.abs(core.contrast('#000000', '#ffffff') - 21) < 0.1);
  assert.strictEqual(core.contrast('#123456', '#abcdef'), core.contrast('#abcdef', '#123456'));
});

test('game HTML embeds hero, enemy, map and controls', () => {
  const spec = core.forge({ request: 'a cat rogue in mint' });
  const html = core.gameHtml(spec, core.generateMap({ seed: spec.seed }));
  assert.ok(html.includes(spec.name));
  assert.ok(html.includes('id="game"'));
  assert.ok(html.includes('ArrowLeft'));
  assert.ok(html.includes('Coins left'));
  assert.ok(!html.includes('undefined'));
});

test('game HTML escapes a hostile character name', () => {
  const spec = core.forge({ seed: 'xss', name: '<script>alert(1)</script>' });
  const html = core.gameHtml(spec, core.generateMap({ seed: 'x' }));
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('&lt;script&gt;'));
});

test('stats stay in a playable range for many seeds', () => {
  for (let i = 0; i < 50; i++) {
    const { stats } = core.forge({ seed: 'seed-' + i });
    assert.ok(stats.hp >= 10 && stats.attack >= 1 && stats.speed >= 1);
  }
});
