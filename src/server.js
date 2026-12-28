'use strict';
/* Local studio server. Binds 127.0.0.1 only; the studio page runs the same
 * core.js in the browser, the API below exists for scripts and tests. */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const core = require('./core');

const ROOT = path.join(__dirname, '..');
const BODY_CAP = 64 * 1024;

function send(res, status, body, type) {
  res.writeHead(status, { 'Content-Type': type || 'application/json; charset=utf-8',
    'Cache-Control': 'no-store' });
  res.end(body);
}

function specFromUrl(url) {
  return core.forge({
    request: url.searchParams.get('request') || undefined,
    seed: url.searchParams.get('seed') || undefined,
    kind: url.searchParams.get('kind') || undefined,
    palette: url.searchParams.get('palette') || undefined,
    weapon: url.searchParams.get('weapon') || undefined,
    headgear: url.searchParams.get('headgear') || undefined,
  });
}

function mapFromUrl(url, spec) {
  return core.generateMap({
    seed: url.searchParams.get('seed') || spec.seed,
    width: Number(url.searchParams.get('width')) || undefined,
    height: Number(url.searchParams.get('height')) || undefined,
  });
}

function createServer() {
  return http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    try {
      if (req.method === 'GET' && url.pathname === '/') {
        return send(res, 200, fs.readFileSync(path.join(ROOT, 'public', 'index.html')), 'text/html; charset=utf-8');
      }
      if (req.method === 'GET' && url.pathname === '/core.js') {
        return send(res, 200, fs.readFileSync(path.join(ROOT, 'src', 'core.js')), 'text/javascript; charset=utf-8');
      }
      if (req.method === 'GET' && url.pathname === '/api/forge') {
        return send(res, 200, JSON.stringify(specFromUrl(url)));
      }
      if (req.method === 'GET' && url.pathname === '/api/validate') {
        const spec = specFromUrl(url);
        return send(res, 200, JSON.stringify(Object.assign({ name: spec.name }, core.validate(spec))));
      }
      if (req.method === 'GET' && url.pathname === '/api/sheet.svg') {
        return send(res, 200, core.sheetSvg(specFromUrl(url)), 'image/svg+xml; charset=utf-8');
      }
      if (req.method === 'GET' && url.pathname === '/api/atlas') {
        return send(res, 200, JSON.stringify(core.atlas(specFromUrl(url))));
      }
      if (req.method === 'GET' && url.pathname === '/api/map') {
        return send(res, 200, JSON.stringify(mapFromUrl(url, specFromUrl(url))));
      }
      if (req.method === 'GET' && url.pathname === '/api/map.svg') {
        return send(res, 200, core.mapSvg(mapFromUrl(url, specFromUrl(url))), 'image/svg+xml; charset=utf-8');
      }
      if (req.method === 'GET' && url.pathname === '/api/game') {
        const spec = specFromUrl(url);
        return send(res, 200, core.gameHtml(spec, mapFromUrl(url, spec)), 'text/html; charset=utf-8');
      }
      if (req.method === 'POST' && url.pathname === '/api/forge') {
        let body = '';
        req.on('data', (chunk) => {
          body += chunk;
          if (body.length > BODY_CAP) req.destroy();
        });
        req.on('end', () => {
          try {
            const options = body ? JSON.parse(body) : {};
            send(res, 200, JSON.stringify(core.forge(options)));
          } catch (err) {
            send(res, 400, JSON.stringify({ error: String(err.message || err) }));
          }
        });
        return;
      }
      return send(res, 404, JSON.stringify({ error: 'not found: ' + url.pathname }));
    } catch (err) {
      return send(res, 400, JSON.stringify({ error: String(err.message || err) }));
    }
  });
}

module.exports = { createServer };
