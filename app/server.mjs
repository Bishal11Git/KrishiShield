import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { makeRouter } from './router.mjs';
import { localStore } from './lib/store.mjs';

const port = Number(process.env.PORT || 3000);
const route = makeRouter(localStore(resolve(process.env.DATA_DIR || '.local-data')));
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 8192) { res.writeHead(413, {'content-type':'application/json'}); res.end('{"error":"Request too large."}'); return; }
    chunks.push(chunk);
  }
  const result = await route({ method: req.method, path: url.pathname, query: Object.fromEntries(url.searchParams), headers: req.headers, body: Buffer.concat(chunks).toString() });
  res.writeHead(result.statusCode, result.headers);
  res.end(result.body);
});
server.listen(port, '127.0.0.1', () => console.log(`KrishiShield is running at http://localhost:${port}`));
