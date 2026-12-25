// Tiny static server for the browser tests: serves the repo root under /kvizovi/, like GitHub Pages.
// No dependencies; listens on 127.0.0.1 on a random free port.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PREFIX = '/kvizovi/';
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8',
};

// start(root) -> { base, port, missing, close() }. `missing` lists paths under /kvizovi/ that were not found.
function start(root) {
  root = path.resolve(root);
  const missing = [];
  const server = http.createServer((req, res) => {
    let p;
    try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { res.writeHead(400).end(); return; }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
    if (p + '/' === PREFIX) { res.writeHead(301, { Location: PREFIX }).end(); return; }
    if (!p.startsWith(PREFIX)) { res.writeHead(404).end(); return; }
    const file = path.join(root, p.slice(PREFIX.length));
    if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    fs.stat(file, (err, st) => {
      if (!err && st.isDirectory()) {
        // like GitHub Pages: /dir -> /dir/, /dir/ -> /dir/index.html
        if (!p.endsWith('/')) { res.writeHead(301, { Location: p + '/' }).end(); return; }
        return send(path.join(file, 'index.html'), p);
      }
      send(file, p);
    });
    function send(f, p) {
      fs.readFile(f, (err, body) => {
        if (err) { missing.push(p); res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found'); return; }
        // no "no-store": that would keep pages out of the back/forward cache, which the list pages rely on (pageshow)
        res.writeHead(200, { 'Content-Type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
        res.end(req.method === 'HEAD' ? undefined : body);
      });
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        port, missing, base: `http://127.0.0.1:${port}${PREFIX}`,
        close: () => new Promise((r) => { server.closeAllConnections?.(); server.close(() => r()); }),
      });
    });
  });
}

module.exports = { start, PREFIX };
