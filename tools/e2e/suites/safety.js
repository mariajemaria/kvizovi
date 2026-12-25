// Self-test of the network safety layer (net.js). Runs before every other suite; if it fails, nothing else runs.
const assert = require('node:assert/strict');
const net = require('../net');
const lib = require('../lib');

// fetch from inside the page, so CORS (and its preflight) works exactly as for report.js
const pageFetch = (page, url, init) => page.evaluate(async ({ url, init }) => {
  try {
    const r = await fetch(url, init);
    return { status: r.status, fake: r.headers.get('x-e2e-fake'), body: await r.text() };
  } catch (e) { return { error: String(e) }; }
}, { url, init });

module.exports = {
  name: 'safety',
  about: 'the report Worker is never reached',
  tests: [
    ['Worker address: OPTIONS and POST get the fake answer, other hosts are aborted', async (t) => {
      const c = await t.context();
      const page = await c.newPage();
      await lib.open(page, '');
      const opt = await pageFetch(page, net.ENDPOINT, { method: 'OPTIONS' });
      assert.deepEqual([opt.status, opt.fake], [204, '1'], 'OPTIONS answered by the mock: ' + JSON.stringify(opt));
      // JSON POST: the browser sends a CORS preflight first, then the POST
      const post = await pageFetch(page, net.ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"selftest":true}' });
      assert.deepEqual([post.status, post.fake, JSON.parse(post.body).fake], [200, '1', true], 'POST answered by the mock: ' + JSON.stringify(post));
      assert.deepEqual(c.worker.calls, [{ method: 'OPTIONS', body: null }, { method: 'POST', body: '{"selftest":true}' }]);
      const other = await pageFetch(page, 'https://example.com/', {});
      assert.match(other.error || '', /Failed to fetch/, 'other hosts are aborted');
      assert.deepEqual(c.worker.aborted, ['https://example.com/']);
      const st = c.__stats();
      assert.ok(st.seen >= 3 && st.seen === st.handled, 'the request watcher saw every remote request, all handled: ' + JSON.stringify(st));
    }],

    ['Worker answer can be 429 or 500 on request', async (t) => {
      const c = await t.context();
      const page = await c.newPage();
      await lib.open(page, '');
      for (const status of [429, 500]) {
        c.worker.status = status;
        const r = await pageFetch(page, net.ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
        assert.deepEqual([r.status, r.fake], [status, '1']);
      }
    }],

    ['the real report form on a quiz page posts only to the mock', async (t) => {
      const c = await t.context();
      const page = await c.newPage();
      await lib.open(page, 'mislisa-1/2022/#2', '#card .replink');
      await page.click('#card .replink');
      await page.selectOption('#repcat', 'text');
      await page.fill('#repdesc', 'Провера да пријава не одлази на прави сервер');
      await page.click('#repsend');
      await page.waitForFunction(() => /Хвала/.test(document.getElementById('repout').textContent));
      const posts = c.worker.calls.filter((x) => x.method === 'POST');
      assert.equal(posts.length, 1);
      const body = JSON.parse(posts[0].body);
      assert.equal(body.n, 2);
      assert.equal(body.category, 'text');
    }],

    ['a request that skips the route is detected, and Chrome cannot resolve other hosts', async (t) => {
      const c = await t.context();
      const own = net.isolate(c); // this context's escapes do not fail the run
      await c.unrouteAll();
      const page = await c.newPage();
      await lib.open(page, '');
      // .invalid never resolves anywhere, so this probe is harmless even without the DNS block
      const r = await pageFetch(page, 'https://e2e-probe.invalid/x', { method: 'POST', body: 'x' });
      assert.match(r.error || '', /Failed to fetch/);
      // the DNS block: a real host name does not resolve inside the test browser
      await assert.rejects(page.goto('http://example.com/'), /ERR_NAME_NOT_RESOLVED/);
      await c.close();
      assert.ok(own.some((x) => x === 'POST https://e2e-probe.invalid/x'), 'escape detected: ' + JSON.stringify(own));
      assert.ok(own.some((x) => x.includes('example.com')), 'escape detected: ' + JSON.stringify(own));
    }],

    ['there is no way to get an unguarded page', async (t) => {
      const c = await t.context();
      assert.equal(c.__guarded, true);
      await assert.rejects(c.browser().newPage(), /guarded context/);
      const again = await c.browser().newContext();
      try { assert.equal(again.__guarded, true, 'browser.newContext() is guarded too'); } finally { await again.close(); }
    }],
  ],
};
