#!/usr/bin/env node
// Browser tests for the quiz site.
//   node tools/e2e/run.js                 all default suites (a few minutes)
//   node tools/e2e/run.js quiz report     only these suites (the safety self-test always runs first)
//   node tools/e2e/run.js --full          default suites + the long sweeps (suite "full")
//   node tools/e2e/run.js --headed        show the browser window
// Needs Google Chrome (env CHROME overrides the path). The report Worker is always mocked (see net.js).
const fs = require('node:fs');
const path = require('node:path');
const lib = require('./lib');
const net = require('./net');
const { start } = require('./server');

const ORDER = ['safety', 'quiz', 'progress', 'lists', 'report', 'layout', 'a11y', 'full'];
const DEFAULT_CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const TEST_TIMEOUT = 120e3;
const ACTION_TIMEOUT = 10e3;

const argv = process.argv.slice(2);
const FULL = argv.includes('--full');
const HEADED = argv.includes('--headed');
const unknownFlags = argv.filter((a) => a.startsWith('--') && !['--full', '--headed'].includes(a));
const wanted = argv.filter((a) => !a.startsWith('--'));
const bad = wanted.filter((w) => !ORDER.includes(w));
if (unknownFlags.length || bad.length) {
  console.error(`Unknown ${bad.length ? 'suite' : 'option'}: ${[...unknownFlags, ...bad].join(', ')}\nSuites: ${ORDER.join(', ')}\nOptions: --full, --headed`);
  process.exit(2);
}
// "full" runs with --full or when named; safety always runs first
const names = ORDER.filter((n) => n === 'safety' || (wanted.length ? wanted.includes(n) : n !== 'full' || FULL));

const chrome = process.env.CHROME || DEFAULT_CHROME;
if (!fs.existsSync(chrome)) {
  console.error(`Google Chrome not found at:\n  ${chrome}\nInstall Chrome, or point the CHROME environment variable at a Chrome / Chromium executable.`);
  process.exit(2);
}
let chromium;
try { ({ chromium } = require('playwright-core')); } catch (e) {
  console.error('playwright-core is not installed. Run: npm install');
  process.exit(2);
}

const ms = (t) => (t < 1000 ? `${Math.round(t)} ms` : t < 60e3 ? `${(t / 1000).toFixed(1)} s` : `${Math.floor(t / 60e3)} min ${Math.round((t % 60e3) / 1000)} s`);
const indent = (s, pad = '      ') => String(s).split('\n').map((l) => pad + l).join('\n');

// What a test receives: contexts and pages that always go through the network guard, closed after the test.
function harness(browser) {
  const contexts = [];
  const errors = [];
  const notes = [];
  const t = {
    full: FULL, base: lib.state.base, url: lib.url, note: (m) => notes.push(m),
    // opts: theme 'dark'|'light', view 'phone'|'desktop'|width|{width,height}, progress {id: record},
    //       storage 'blocked', reducedMotion ('reduce' by default: no smooth scrolling while measuring)
    async context(opts = {}) {
      const { theme = 'dark', view = 'phone', progress = {}, storage, reducedMotion = 'reduce' } = opts;
      const viewport = typeof view === 'number' ? { width: view, height: 900 } : typeof view === 'string' ? lib.VIEWS[view] : view;
      const c = await browser.newContext({ viewport, deviceScaleFactor: 1, reducedMotion, locale: 'sr-RS' });
      contexts.push(c);
      c.setDefaultTimeout(ACTION_TIMEOUT);
      // Seed theme and saved progress once per context (not per tab, so a second tab sees the first tab's answers).
      await c.addInitScript(({ theme, progress, blocked }) => {
        if (blocked) {
          Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('blocked by the test', 'SecurityError'); } });
          return;
        }
        try {
          if (location.protocol !== 'http:' || localStorage.getItem('e2e:seeded')) return;
          localStorage.setItem('e2e:seeded', '1');
          if (theme === 'light') localStorage.setItem('theme', 'light');
          for (const [id, rec] of Object.entries(progress)) localStorage.setItem('kvizovi:' + id, JSON.stringify(rec));
        } catch (e) { /* storage unavailable */ }
      }, { theme, progress, blocked: storage === 'blocked' });
      const watch = (p) => p.on('pageerror', (e) => errors.push(`${p.url()}: ${e.message}`));
      c.on('page', watch);
      return c;
    },
    async page(opts) { return (await t.context(opts)).newPage(); },
  };
  return {
    t, errors, notes,
    cleanup: () => Promise.all(contexts.map((c) => c.close().catch(() => {}))),
  };
}

async function runTest(browser, name, fn, opts = {}) {
  const h = harness(browser);
  const t0 = Date.now();
  let error = null;
  let timer;
  try {
    const limit = opts.timeout || TEST_TIMEOUT;
    await Promise.race([fn(h.t), new Promise((_, rej) => { timer = setTimeout(() => rej(new Error(`test timed out after ${ms(limit)}`)), limit); })]);
    if (h.errors.length) throw new Error('JavaScript errors on the page:\n' + h.errors.join('\n'));
  } catch (e) {
    error = e;
  } finally {
    clearTimeout(timer);
    await h.cleanup();
  }
  const took = Date.now() - t0;
  if (!error) {
    console.log(`  ok    ${name} (${ms(took)})`);
    h.notes.forEach((n) => console.log(indent(n, '        ')));
  } else {
    console.log(`  FAIL  ${name} (${ms(took)})`);
    const where = (error.stack || '').split('\n').find((l) => l.includes(`${path.sep}suites${path.sep}`));
    const msg = (error.message || String(error)).split('\n').slice(0, 25).join('\n');
    console.log(indent(msg + (where ? '\n' + where.trim() : '')));
  }
  return !error;
}

(async () => {
  const t0 = Date.now();
  const server = await start(lib.ROOT);
  lib.state.base = server.base;
  let browser;
  const stop = async () => { await browser?.close().catch(() => {}); await server.close(); };
  process.on('SIGINT', async () => { await stop(); process.exit(130); });

  browser = net.lockBrowser(await chromium.launch({
    executablePath: chrome, headless: !HEADED, args: net.launchArgs(),
    // the list pages refresh their rows on "pageshow" from the back/forward cache, which Playwright turns off by default
    ignoreDefaultArgs: ['--disable-back-forward-cache'],
  }));
  console.log(`Chrome ${browser.version()} · site at ${server.base} · Worker ${net.WORKER_HOST} mocked`);

  let passed = 0, failed = 0;
  const times = [];
  for (const name of names) {
    const suite = require(`./suites/${name}.js`);
    console.log(`\n${suite.name} · ${suite.about} (${suite.tests.length})`);
    const s0 = Date.now();
    let suiteFailed = 0;
    for (const [testName, fn, opts] of suite.tests) {
      if (await runTest(browser, testName, fn, opts)) passed++; else { failed++; suiteFailed++; }
    }
    times.push(`${name} ${ms(Date.now() - s0)}`);
    if (name === 'safety' && suiteFailed) {
      console.log('\nThe network safety self-test failed: not running any other suite (the report Worker might be reachable).');
      break;
    }
  }

  await browser.close();
  const escaped = net.escaped();
  const missing = [...new Set(server.missing)];
  await server.close();

  console.log(`\nTimes: ${times.join(' · ')}`);
  if (escaped.length) console.log(`\nRequests to other hosts that were NOT intercepted (${escaped.length}):\n${indent(escaped.join('\n'), '  ')}`);
  if (missing.length) console.log(`\nFiles requested by the pages but missing from the repo (${missing.length}):\n${indent(missing.join('\n'), '  ')}`);
  const okAll = !failed && !escaped.length && !missing.length;
  console.log(`\n${okAll ? 'PASS' : 'FAIL'}: ${passed} passed, ${failed} failed · ${escaped.length} escaped requests · ${missing.length} missing files · ${ms(Date.now() - t0)}`);
  process.exit(okAll ? 0 : 1);
})().catch((e) => { console.error('Test runner crashed:', e); process.exit(1); });
