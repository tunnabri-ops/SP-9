'use strict';
/* MCP stdio server: newline-delimited JSON-RPC 2.0. Read/generate only —
 * it never writes files, so an agent can forge sprites safely anywhere. */
const core = require('./core');

const TOOLS = [
  {
    name: 'forge_character',
    description: 'Forge a 2D game character spec from a plain-words request or a seed. Returns name, kind, palette, parts, stats and colours.',
    inputSchema: { type: 'object', properties: {
      request: { type: 'string', description: 'e.g. "a fox mage with a staff in violet"' },
      seed: { type: 'string' }, kind: { type: 'string' }, palette: { type: 'string' },
      weapon: { type: 'string' }, headgear: { type: 'string' }, name: { type: 'string' },
    } },
  },
  {
    name: 'animation_frames',
    description: 'Pixel grids (24x24, one palette letter per pixel) for one animation: idle, walk, attack, jump, hurt or cast.',
    inputSchema: { type: 'object', properties: {
      request: { type: 'string' }, seed: { type: 'string' }, kind: { type: 'string' },
      palette: { type: 'string' }, animation: { type: 'string' },
    }, required: ['animation'] },
  },
  {
    name: 'sprite_sheet_svg',
    description: 'The full animation sprite sheet as an SVG string, with the atlas JSON beside it.',
    inputSchema: { type: 'object', properties: {
      request: { type: 'string' }, seed: { type: 'string' }, kind: { type: 'string' }, palette: { type: 'string' },
    } },
  },
  {
    name: 'generate_map',
    description: 'A seeded tile map with a guaranteed spawn-to-goal route, plus tile counts.',
    inputSchema: { type: 'object', properties: {
      seed: { type: 'string' }, width: { type: 'number' }, height: { type: 'number' },
    } },
  },
  {
    name: 'validate_character',
    description: 'QA-check a forged character: frame sizes, pixel counts, palette contrast, animation variety. Returns a 0-100 score.',
    inputSchema: { type: 'object', properties: {
      request: { type: 'string' }, seed: { type: 'string' }, kind: { type: 'string' }, palette: { type: 'string' },
    } },
  },
];

function callTool(name, args) {
  const a = args || {};
  switch (name) {
    case 'forge_character':
      return core.forge(a);
    case 'animation_frames': {
      const spec = core.forge(a);
      return { name: spec.name, colors: spec.colors, animation: a.animation,
        frames: core.animationFrames(spec, a.animation) };
    }
    case 'sprite_sheet_svg': {
      const spec = core.forge(a);
      return { name: spec.name, atlas: core.atlas(spec), svg: core.sheetSvg(spec) };
    }
    case 'generate_map':
      return core.generateMap(a);
    case 'validate_character': {
      const spec = core.forge(a);
      return Object.assign({ name: spec.name, kind: spec.kind }, core.validate(spec));
    }
    default:
      throw new Error('unknown tool: ' + name);
  }
}

function handle(message) {
  if (!message || message.jsonrpc !== '2.0') return null;
  const { id, method, params } = message;
  const reply = (result) => (id == null ? null : { jsonrpc: '2.0', id, result });
  const fail = (code, text) => (id == null ? null : { jsonrpc: '2.0', id, error: { code, message: text } });
  try {
    if (method === 'initialize') {
      return reply({ protocolVersion: '2024-11-05', capabilities: { tools: {} },
        serverInfo: { name: 'sp-9', version: '1.0.0' } });
    }
    if (method === 'notifications/initialized' || method === 'ping') return reply({});
    if (method === 'tools/list') return reply({ tools: TOOLS });
    if (method === 'tools/call') {
      const result = callTool(params && params.name, params && params.arguments);
      return reply({ content: [{ type: 'text', text: JSON.stringify(result) }] });
    }
    return fail(-32601, 'method not found: ' + method);
  } catch (err) {
    return fail(-32000, String(err && err.message || err));
  }
}

function runMcp(input, output) {
  const stdin = input || process.stdin;
  const stdout = output || process.stdout;
  let buffer = '';
  stdin.setEncoding('utf8');
  stdin.on('data', (chunk) => {
    buffer += chunk;
    let index;
    while ((index = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, index).trim();
      buffer = buffer.slice(index + 1);
      if (!line) continue;
      let message;
      try { message = JSON.parse(line); } catch { continue; }
      const response = handle(message);
      if (response) stdout.write(JSON.stringify(response) + '\n');
    }
  });
}

module.exports = { TOOLS, callTool, handle, runMcp };
