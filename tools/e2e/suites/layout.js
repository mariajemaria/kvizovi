// Layout rules on quiz pages: answer grids, letter beside short answers, star track / counter, long questions,
// header stars on the result screen. Intended behaviour: docs/superpowers/specs/2026-12-25-ui-a11y-design.md
const assert = require('node:assert/strict');
const lib = require('../lib');

// Measure the answer tiles: rows/columns, overflow, and whether the answer text sits beside its letter.
const tiles = (page) => page.$$eval('.opts .opt', (os) => os.map((o) => {
  const b = o.getBoundingClientRect(), k = o.querySelector('.k').getBoundingClientRect();
  const s = [...o.querySelectorAll(':scope > span')].filter((x) => !x.matches('.k, .sr, .mk')).pop();
  const sb = s && s.getBoundingClientRect();
  return {
    top: Math.round(b.top), left: Math.round(b.left), hasText: !!s,
    overflow: o.scrollWidth > o.clientWidth + 1 || (sb ? sb.right > b.right - 2 || sb.left < b.left : false),
    beside: sb ? sb.left >= k.right - 1 && Math.abs((sb.top + sb.bottom) / 2 - (k.top + k.bottom) / 2) < 8 : null,
  };
}));
const grid = (ts) => ({ rows: new Set(ts.map((x) => x.top)).size, cols: new Set(ts.map((x) => x.left)).size });
// question line count at normal size (without .long), and whether it has .long
const qLines = (page) => page.$eval('h2.q', (h) => {
  const long = h.classList.contains('long');
  h.classList.remove('long');
  const lines = h.getClientRects().length;
  if (long) h.classList.add('long');
  return { long, lines };
});
// a task whose longest answer has exactly `len` characters and is not letters-only
const byLongest = (len) => lib.tasks().find((x) => x.layout !== 'letters' && Math.max(...x.q.a.map((a) => a.trim().length)) === len);

module.exports = {
  name: 'layout',
  about: 'answer grids, star counter, long questions, result header',
  tests: [
    ['short answers (all up to 4 characters) show the letter beside the answer; 5 characters do not', async (t) => {
      const four = byLongest(4), five = byLongest(5);
      assert.ok(four && five, 'fixtures: tasks with longest answer of 4 and of 5 characters');
      const page = await t.page({ view: 'desktop' });
      await lib.open(page, `${four.id}/#${four.n}`, '.opt');
      assert.equal(await page.$eval('.opts', (o) => o.className), 'opts short', `${four.id}#${four.n}: 4 characters -> short`);
      await lib.open(page, `${five.id}/#${five.n}`, '.opt');
      assert.equal(await page.$eval('.opts', (o) => o.className), 'opts', `${five.id}#${five.n}: 5 characters -> plain list`);
      assert.deepEqual(grid(await tiles(page)), { rows: 5, cols: 1 }, 'plain answers: one column even on desktop');
    }],

    ['short answers: five in one row from 760px, one column below, letter beside the answer, no overflow', async (t) => {
      for (const rel of ['mislisa-1/2019/#6', 'mislisa-1/2022/#2', 'mislisa-4/2024/#4']) {
        for (const w of [320, 390, 759, 760, 1280]) {
          const page = await t.page({ view: w });
          await lib.open(page, rel, '.opts.short');
          const ts = await tiles(page);
          const where = `${rel} at ${w}px`;
          assert.deepEqual(grid(ts), w >= 760 ? { rows: 1, cols: 5 } : { rows: 5, cols: 1 }, where);
          assert.ok(ts.every((x) => x.hasText && x.beside), `${where}: answer beside its letter ${JSON.stringify(ts)}`);
          assert.ok(ts.every((x) => !x.overflow), `${where}: no overflow`);
        }
      }
    }],

    ['letters-only grade 1 tasks: five in a row, three per row at 360px and below', async (t) => {
      for (const [w, want] of [[320, { rows: 2, cols: 3 }], [360, { rows: 2, cols: 3 }], [361, { rows: 1, cols: 5 }], [390, { rows: 1, cols: 5 }], [1280, { rows: 1, cols: 5 }]]) {
        const page = await t.page({ view: w });
        await lib.open(page, 'mislisa-1/2022/#5', '.opts.letters');
        const ts = await tiles(page);
        assert.deepEqual(grid(ts), want, `${w}px`);
        assert.ok(ts.every((x) => !x.hasText && !x.overflow), `${w}px: just the letter, no overflow`);
      }
    }],

    ['star track: 25-task quizzes show the counter "★ N / 25" up to 600px; 14/15-task quizzes and wider screens show stars', async (t) => {
      const show = (page) => page.evaluate(() => {
        const tr = document.getElementById('track'), cnt = tr.querySelector('.cnt'), stars = [...tr.querySelectorAll('i')];
        const vis = (e) => getComputedStyle(e).display !== 'none';
        return { counter: vis(cnt), stars: stars.filter(vis).length, rows: new Set(stars.filter(vis).map((i) => Math.round(i.getBoundingClientRect().top))).size,
          inside: tr.getBoundingClientRect().right <= innerWidth, text: cnt.textContent.trim(), icon: !!cnt.querySelector('svg') };
      });
      const cases = [
        ['mislisa-3/2015', 390, true], ['mislisa-3/2015', 600, true], ['mislisa-3/2015', 601, false], ['mislisa-3/2015', 1280, false],
        ['mislisa-1/2022', 320, false], ['mislisa-1/2022', 390, false], ['mislisa-2/2020', 390, false], ['mislisa-4/2024', 360, true],
      ];
      for (const [id, w, counter] of cases) {
        const page = await t.page({ view: w });
        await lib.open(page, `${id}/#1`, '.opt');
        const s = await show(page);
        const n = lib.data(id).length;
        if (counter) assert.deepEqual([s.counter, s.stars, s.text, s.icon], [true, 0, `0 / ${n}`, true], `${id} at ${w}px: counter`);
        else assert.deepEqual([s.counter, s.stars, s.rows], [false, n, 1], `${id} at ${w}px: ${n} stars in one row`);
        assert.ok(s.inside, `${id} at ${w}px: track inside the screen`);
      }
      // the counter counts right answers
      const page = await t.page({ view: 390 });
      await lib.open(page, 'mislisa-3/2015/#1', '.opt');
      await lib.answer(page, lib.rightOf(lib.data('mislisa-3/2015')[0]));
      assert.equal((await page.textContent('#track .cnt')).trim(), '1 / 25');
      assert.equal(await page.getAttribute('#track', 'aria-label'), 'Освојене звездице: 1 од 25');
    }],

    ['long questions: smaller type (.long) only above 7 lines on the current screen, re-checked on resize', async (t) => {
      const page = await t.page({ view: 390 });
      const candidates = lib.tasks().filter((x) => x.q.q.length >= 130 && x.q.q.length <= 260).sort((a, b) => a.q.q.length - b.q.q.length);
      let seven = null, eight = null, tried = 0;
      for (const x of candidates) {
        if (seven && eight) break;
        if (++tried > 400) break;
        await lib.open(page, `${x.id}/#${x.n}`, 'h2.q');
        const s = await qLines(page);
        assert.equal(s.long, s.lines > 7, `${x.id}#${x.n}: ${s.lines} lines, long=${s.long}`);
        if (s.lines === 7 && !seven) seven = x;
        if (s.lines === 8 && !eight) eight = x;
      }
      assert.ok(seven && eight, `fixtures: found questions of 7 and 8 lines at 390px (tried ${tried})`);
      t.note(`7 lines: ${seven.id}#${seven.n}, 8 lines: ${eight.id}#${eight.n} (at 390px)`);
      // the 8-line question: long on the phone, not on desktop, long again back on the phone
      await lib.open(page, `${eight.id}/#${eight.n}`, 'h2.q');
      const font = await page.$eval('h2.q', (h) => [h.classList.contains('long'), parseFloat(getComputedStyle(h).fontSize), getComputedStyle(h).fontWeight]);
      assert.equal(font[0], true);
      assert.ok(font[1] <= 22 && font[2] === '600', 'long question: smaller, lighter type ' + JSON.stringify(font));
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.waitForFunction(() => !document.querySelector('h2.q').classList.contains('long'));
      assert.ok((await qLines(page)).lines <= 7, 'on desktop the same question fits in 7 lines');
      await page.setViewportSize({ width: 390, height: 900 });
      await page.waitForFunction(() => document.querySelector('h2.q').classList.contains('long'));
      // a short question keeps the full size
      await lib.open(page, 'mislisa-1/2022/#1', 'h2.q');
      const short = await page.$eval('h2.q', (h) => [h.classList.contains('long'), parseFloat(getComputedStyle(h).fontSize)]);
      assert.deepEqual([short[0], short[1] >= 21], [false, true]);
    }],

    ['result screen hides the star track in the header; it is back on a task', async (t) => {
      const page = await t.page({ progress: { 'mislisa-1/2022': lib.full('mislisa-1/2022') } });
      await lib.open(page, 'mislisa-1/2022/', '.review');
      assert.equal(await page.isHidden('#track'), true);
      assert.equal(await page.$$eval('.res .stars i', (i) => i.length), 14, 'the stars are in the result card');
      await page.click('.review a[href="#3"]');
      await page.waitForSelector('.opt');
      assert.equal(await page.isVisible('#track'), true);
    }],
  ],
};
