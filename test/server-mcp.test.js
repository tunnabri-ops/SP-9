'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { createServer } = require('../src/server');
const mcp = require('../src/mcp');

async function withServer(fn) {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  try { await fn(base); } finally { server.close(); }
}

test('studio page and core.js are served', async () => {
  await withServer(async (base) => {
    const page = await (await fetch(base + '/')).text();
    assert.ok(page.includes('SP-9 studio'));
    const coreJs = await (await fetch(base + '/core.js')).text();
    assert.ok(coreJs.includes('window.SP9'));
  });
});

test('forge API honours a plain-words request', async () => {
  await withServer(async (base) => {
    const spec = await (await fetch(base + '/api/forge?request=' +
      encodeURIComponent('a robot with a hammer in slate'))).json();
    assert.strictEqual(spec.kind, 'robot');
    assert.strictEqual(spec.parts.weapon, 'hammer');
    assert.strictEqual(spec.palette, 'slate');
  });
});

test('sheet, atlas, map and game endpoints respond', async () => {
  await withServer(async (base) => {
    const svg = await (await fetch(base + '/api/sheet.svg?seed=api&kind=mage')).text();
    assert.ok(svg.startsWith('<svg'));
    const atlas = await (await fetch(base + '/api/atlas?seed=api&kind=mage')).json();
    assert.strictEqual(atlas.frameSize, 24);
    const map = await (await fetch(base + '/api/map?seed=api')).json();
    assert.strictEqual(map.reachable, true);
    const game = await (await fetch(base + '/api/game?seed=api&kind=knight')).text();
    assert.ok(game.includes('id="game"'));
  });
});

test('POST /api/forge accepts JSON options and rejects bad JSON', async () => {
  await withServer(async (base) => {
    const ok = await fetch(base + '/api/forge', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'slime', palette: 'mint', seed: 'post' }),
    });
    assert.strictEqual((await ok.json()).kind, 'slime');
    const bad = await fetch(base + '/api/forge', { method: 'POST', body: '{nope' });
    assert.strictEqual(bad.status, 400);
  });
});

test('unknown routes are a JSON 404', async () => {
  await withServer(async (base) => {
    const res = await fetch(base + '/api/nope');
    assert.strictEqual(res.status, 404);
    assert.ok((await res.json()).error.includes('not found'));
  });
});

test('MCP initialize and tools/list', () => {
  const init = mcp.handle({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
  assert.strictEqual(init.result.serverInfo.name, 'sp-9');
  const list = mcp.handle({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  assert.deepStrictEqual(list.result.tools.map((t) => t.name),
    ['forge_character', 'animation_frames', 'sprite_sheet_svg', 'generate_map', 'validate_character']);
});

test('MCP tools/call forges and validates', () => {
  const forged = mcp.handle({ jsonrpc: '2.0', id: 3, method: 'tools/call',
    params: { name: 'forge_character', arguments: { request: 'an archer in forest green' } } });
  const spec = JSON.parse(forged.result.content[0].text);
  assert.strictEqual(spec.kind, 'archer');
  assert.strictEqual(spec.palette, 'forest');
  const checked = mcp.handle({ jsonrpc: '2.0', id: 4, method: 'tools/call',
    params: { name: 'validate_character', arguments: { seed: 'mcp', kind: 'fox' } } });
  assert.strictEqual(JSON.parse(checked.result.content[0].text).ok, true);
});

test('MCP unknown tool and method return JSON-RPC errors', () => {
  const tool = mcp.handle({ jsonrpc: '2.0', id: 5, method: 'tools/call',
    params: { name: 'delete_everything', arguments: {} } });
  assert.ok(tool.error.message.includes('unknown tool'));
  const method = mcp.handle({ jsonrpc: '2.0', id: 6, method: 'nope' });
  assert.strictEqual(method.error.code, -32601);
});
