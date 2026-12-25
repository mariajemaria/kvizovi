// Network safety layer for the browser tests. Every browser context goes through guard().
//
// report.js posts to a REAL Cloudflare Worker that opens GitHub issues, so no test may ever reach it.
// Three layers:
//   1. guard(context): one context.route with a PREDICATE (not a glob: in playwright-core 1.49.1 the glob
//      '**kvizovi-prijava**' did not match and a CORS preflight reached the real Worker). Every request to a
//      host other than 127.0.0.1 / localhost is caught: the Worker host gets a fake answer (OPTIONS -> 204,
//      POST -> 200 / 429 / 500 as the test asks), everything else is aborted.
//      CORS preflights are answered by Playwright itself (204) whenever a route is active, so they never leave
//      the browser either.
//   2. Every request to a non-local host is also recorded from 'request' events; one that the route did not
//      handle counts as escaped and fails the whole run (escaped()). WebSockets to non-local hosts count too.
//   3. lockBrowser() makes browser.newContext() always apply guard() and forbids browser.newPage() (which
//      would create an unguarded context); launchArgs() makes Chrome unable to resolve any non-local host
//      name, so even a request that slipped past layers 1 and 2 could not reach the Worker.
const fs = require('node:fs');
const path = require('node:path');

// The Worker address is read from report.js, so the mock always covers the address the site really uses.
const ENDPOINT = (() => {
  const src = fs.readFileSync(path.join(__dirname, '..', '..', 'report.js'), 'utf8');
  const m = src.match(/const ENDPOINT\s*=\s*'([^']*)'/);
  if (!m || !m[1]) throw new Error('net.js: could not read ENDPOINT from report.js');
  return m[1];
})();
const WORKER_HOST = new URL(ENDPOINT).hostname;

const isLocal = (u) => u.hostname === '127.0.0.1' || u.hostname === 'localhost';
const isRemote = (raw) => {
  let u;
  try { u = new URL(raw); } catch (e) { return false; }
  return /^(https?|wss?):$/.test(u.protocol) && !isLocal(u);
};

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
  'access-control-expose-headers': 'x-e2e-fake',
};

const escapedList = [];
const contexts = new Set();

// Applies the route and the request watcher to a context.
// context.worker: { status, hold, calls } — tests set status (200 / 429 / 500) and may set `hold` to a promise
// that delays the POST answer; calls lists every Worker request seen ({ method, body }).
async function guard(context) {
  if (context.__guarded) return context;
  context.__guarded = true;
  const handled = new WeakSet();
  const seen = [];
  context.worker = { status: 200, hold: null, calls: [], aborted: [] };
  await context.route((url) => !isLocal(url), async (route) => {
    const req = route.request();
    handled.add(req);
    const u = new URL(req.url());
    if (u.hostname !== WORKER_HOST) {
      context.worker.aborted.push(req.url());
      return route.abort('blockedbyclient');
    }
    const method = req.method();
    context.worker.calls.push({ method, body: req.postData() });
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: { ...CORS, 'x-e2e-fake': '1' } });
    if (method !== 'POST') return route.fulfill({ status: 405, headers: { ...CORS, 'x-e2e-fake': '1' } });
    await context.worker.hold;
    const status = context.worker.status;
    return route.fulfill({ status, contentType: 'application/json', headers: { ...CORS, 'x-e2e-fake': '1' }, body: JSON.stringify({ ok: status === 200, fake: true }) });
  });
  context.on('request', (req) => { if (isRemote(req.url())) seen.push(req); });
  // where escapes are recorded: the run's list, or a private one for the self-test (isolate())
  context.__ledger = escapedList;
  const watchPage = (p) => p.on('websocket', (ws) => { if (isRemote(ws.url())) context.__ledger.push('websocket ' + ws.url()); });
  context.pages().forEach(watchPage);
  context.on('page', watchPage);
  // Called when the context closes (and once more at the end of the run): anything seen but not handled escaped.
  context.__checkEscapes = () => {
    for (const r of seen.splice(0)) if (!handled.has(r)) context.__ledger.push(`${r.method()} ${r.url()}`);
  };
  context.__stats = () => ({ seen: seen.length, handled: seen.filter((r) => handled.has(r)).length });
  contexts.add(context);
  context.on('close', () => { context.__checkEscapes(); contexts.delete(context); });
  return context;
}

// browser.newContext() always returns a guarded context; browser.newPage() is not allowed.
function lockBrowser(browser) {
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async (opts) => guard(await newContext(opts));
  browser.newPage = async () => { throw new Error('use a guarded context (t.context()), not browser.newPage()'); };
  return browser;
}

// Self-test only: escapes of this context go to the returned list instead of failing the run.
function isolate(context) {
  const own = [];
  context.__ledger = own;
  return own;
}

// Chrome flags: no host name except 127.0.0.1 / localhost resolves.
const launchArgs = () => ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'];

// Requests to non-local hosts that no route handled. Must be empty at the end of the run.
function escaped() {
  for (const c of contexts) c.__checkEscapes();
  return escapedList.slice();
}

module.exports = { ENDPOINT, WORKER_HOST, guard, lockBrowser, launchArgs, escaped, isolate, isRemote };
