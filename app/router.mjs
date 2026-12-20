import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Problem, places, crops, observations, items, prioritize } from './lib/domain.mjs';
import { validWorkspace } from './lib/store.mjs';
import { getWeather } from './lib/weather.mjs';

const publicDir = fileURLToPath(new URL('./public/', import.meta.url));
const staticFiles = { '/': 'index.html', '/index.html': 'index.html', '/style.css': 'style.css', '/app.js': 'app.js' };
const types = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', svg: 'image/svg+xml' };
const securityHeaders = {
  'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY',
  'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
  'cache-control': 'no-store'
};
const reply = (statusCode, body, type = 'application/json; charset=utf-8') => ({ statusCode, headers: { ...securityHeaders, 'content-type': type }, body: type.startsWith('application/json') ? JSON.stringify(body) : body });

const snapshot = (state, store) => ({ ...state, requests: prioritize(state.requests), storage: store.mode });

export function makeRouter(store, weatherFn = getWeather) {
  return async function route(request) {
    try {
      const { method, path, query = {}, headers = {}, body = '' } = request;
      if (method === 'GET' && staticFiles[path]) {
        const filename = staticFiles[path];
        return reply(200, await readFile(`${publicDir}${filename}`, 'utf8'), types[filename.split('.').pop()]);
      }
      if (method === 'GET' && path === '/api/health') return reply(200, { status: 'ok', storage: store.mode, version: '1.0.0' });
      if (!path.startsWith('/api/')) throw new Problem(404, 'Page not found.');
      const workspace = headers['x-workspace-id'];
      if (!validWorkspace(workspace)) throw new Problem(400, 'A valid demo workspace ID is required.');
      if (method === 'GET' && path === '/api/state') return reply(200, snapshot(await store.get(workspace), store));
      if (method === 'GET' && path === '/api/options') return reply(200, { places, crops, observations, items });
      if (method === 'GET' && path === '/api/weather') {
        const location = query.location || 'alipurduar';
        const mode = query.mode || 'live';
        if (!['live','scenario'].includes(mode)) throw new Problem(400, 'Unknown weather mode.');
        const crop = query.crop || 'all';
        if (crop !== 'all' && !crops.includes(crop)) throw new Problem(400, 'Unknown crop.');
        const state = await store.get(workspace);
        return reply(200, await weatherFn(location, mode, state.reports.filter(r => r.place === location && (crop === 'all' || r.crop === crop))));
      }
      if (method === 'POST' && ['/api/report','/api/request','/api/allocate','/api/reset'].includes(path)) {
        if (Buffer.byteLength(body) > 8192) throw new Problem(413, 'Request too large.');
        let payload;
        try { payload = JSON.parse(body || '{}'); } catch { throw new Problem(400, 'Invalid JSON.'); }
        if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Problem(400, 'Expected a JSON object.');
        const state = await store.mutate(workspace, path.split('/').pop(), payload);
        return reply(200, snapshot(state, store));
      }
      throw new Problem(404, 'API endpoint not found.');
    } catch (error) {
      if (!(error instanceof Problem)) console.error('Request failed:', error.message);
      return reply(error.status || 500, { error: error.status ? error.message : 'Something went wrong. Please retry.' });
    }
  };
}
