// List pages (home, grade pages): status rows filled by progress.js, line breaking, card layout, refresh after Back.
const assert = require('node:assert/strict');
const lib = require('../lib');

const G1 = 'mislisa-1/2022'; // 14 tasks
// grade 2 (17 tests): one started (5 of 15 done) and one finished with 43 of 60 points (the list shows saved points)
const PROGRESS = {
  [G1]: lib.partial(G1, 5),
  'mislisa-2/2015': lib.partial('mislisa-2/2015', 5),
  'mislisa-2/2014': { n: 15, picks: Array(15).fill(0), ok: 8, pts: 43, max: 60 },
};
const WIDTHS = [320, 360, 390, 768];

module.exports = {
  name: 'lists',
  about: 'status rows on cards, line breaks, card layout, refresh after Back',
  tests: [
    ['my results refresh on Back and reset in another tab, including empty totals', async (t) => {
      const c = await t.context({ progress: { [G1]: lib.partial(G1, 13) } });
      await c.addInitScript(() => addEventListener('pageshow', e => { window.__restored = e.persisted; }));
      const p = await c.newPage();
      const row = `[data-id="${G1}"]`;
      await lib.open(p, 'napredak/', '.pg');
      await p.click('.pg summary');
      await p.click(row);
      await p.waitForSelector('#check');
      await lib.answerAndNext(p, lib.rightOf(lib.data(G1)[13]));
      const rec = await lib.stored(p, G1);
      const pct = Math.round(rec.pts / rec.max * 100) + '%';
      await p.goBack({ waitUntil: 'commit' });
      await p.waitForFunction(() => window.__restored);
      assert.equal(await p.textContent('#tpct'), pct);
      assert.equal(await p.textContent('[data-g="1"] .pct'), pct);
      assert.equal(await p.textContent(row + ' .v'), pct + rec.pts + ' од 55 бодова');
      const other = await c.newPage();
      await lib.open(other, G1 + '/', '#again');
      await other.click('#again');
      await other.click('#cfyes');
      await p.waitForSelector(row + '.todo', { state: 'attached' });
      assert.equal(await p.textContent(row + ' .v'), 'Уради →');
      assert.equal(await p.textContent('[data-g="1"] .pct.none'), '—');
      assert.equal(await p.textContent('#tpct'), '—');
      assert.equal(await p.textContent('#tsub'), 'Још нема завршених тестова.');
      await lib.answer(other, 3);
      await p.waitForFunction(r => document.querySelector(r + ' .s').textContent === 'урађено 1 од 14', row);
    }],
    ['status rows: "Настави" + done count, "✓ Завршен" + points, home "Започето … · завршено …"', async (t) => {
      const page = await t.page({ progress: PROGRESS });
      await lib.open(page, 'mislisa-1/', '.list');
      assert.equal(await page.textContent('a[href="2022/"] .prog'), 'Настави урађено 5 од 14 задатака');
      assert.equal(await page.textContent('a[href="2022/"] .prog .tag'), 'Настави');
      assert.equal(await page.$$eval('.prog', (p) => p.length), 1, 'cards of untouched tests have no row');
      await lib.open(page, 'mislisa-2/', '.list');
      assert.equal(await page.textContent('a[href="2015/"] .prog'), 'Настави урађено 5 од 15 задатака');
      assert.equal(await page.textContent('a[href="2014/"] .prog'), '✓ Завршен 43 од 60 бодова');
      assert.equal(await page.$eval('a[href="2014/"] .prog .tag', (e) => e.classList.contains('done')), true);
      assert.equal(await page.getAttribute('a[href="2014/"] .prog .tag span', 'aria-hidden'), 'true', 'the ✓ is decoration');
      await lib.open(page, '', '.list');
      assert.equal(await page.textContent('a[href="mislisa-2/"] .prog'), 'Започето 2 од 17 тестова · завршено 1');
      assert.equal(await page.textContent('a[href="mislisa-1/"] .prog'), 'Започето 1 од 6 тестова', 'no "· завршено" when none is finished');
      assert.equal(await page.$('a[href="mislisa-3/"] .prog'), null, 'no row for a grade without started tests');
      await lib.open(page, 'napomene/', '.notes');
      assert.equal(await page.$$eval('.prog', (p) => p.length), 0, 'no progress on the notes page');
    }],

    ['my results page: percent of points over finished tests, per grade and per test; started tests say "Настави"; footer links', async (t) => {
      const page = await t.page({ progress: PROGRESS });
      await lib.open(page, '', '.list');
      assert.equal(await page.getAttribute('.src.mine a', 'href'), 'napredak/');
      await lib.open(page, 'mislisa-2/', '.list');
      assert.equal(await page.getAttribute('.src.mine a', 'href'), '../napredak/');
      await lib.open(page, 'napredak/', '.list');
      assert.equal(await page.textContent('#tpct'), '72%');
      assert.match(await page.textContent('#tsub'), /^завршено 1 од \d+ тестова · 43 од 60 бодова$/);
      assert.equal(await page.textContent('[data-g="2"] .pct'), '72%');
      assert.equal(await page.textContent('[data-g="2"] .gs'), 'завршено 1 од 17 тестова');
      assert.equal(await page.textContent('[data-g="1"] .pct'), '—', 'only a started test: no percent');
      assert.equal(await page.textContent('[data-id="mislisa-2/2014"] .v'), '72%43 од 60 бодова');
      assert.equal(await page.textContent('[data-id="mislisa-2/2015"] .v'), 'Настави →');
      assert.equal(await page.textContent('[data-id="mislisa-2/2013"] .v'), 'Уради →');
      assert.equal(await page.getAttribute('[data-id="mislisa-2/2014"]', 'href'), '../mislisa-2/2014/');
      assert.equal(await page.$$eval('.prog', (p) => p.length), 0, 'progress.js adds no status rows here');
      const empty = await t.page();
      await lib.open(empty, 'napredak/', '.list');
      assert.equal(await empty.textContent('#tsub'), 'Још нема завршених тестова.');
    }],

    ['the status row is a full-width row under the title; badge, title and arrow stay on one row', async (t) => {
      const problems = [];
      for (const w of WIDTHS) {
        const page = await t.page({ view: w, progress: PROGRESS });
        for (const rel of ['', 'mislisa-1/', 'mislisa-2/']) {
          await lib.open(page, rel, '.list');
          const cards = await page.$$eval('a.t', (as) => as.map((a) => {
            const r = (e) => e && e.getBoundingClientRect();
            const ic = r(a.querySelector(':scope > .ic')), div = r(a.querySelector(':scope > div')), go = r(a.querySelector(':scope > .go'));
            const card = a.getBoundingClientRect();
            const h2 = a.querySelector(':scope > div > h2'), prog = a.querySelector('.prog');
            const cs = getComputedStyle(a);
            const inner = a.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth);
            return {
              name: a.getAttribute('href'),
              oneRow: ic.top < div.bottom && go.top < div.bottom && ic.right <= div.left + 1 && go.left >= div.right - 1,
              title: h2.getBoundingClientRect().top < div.bottom,
              prog: prog && { direct: prog.parentElement === a && prog.matches('p.prog'), width: prog.getBoundingClientRect().width, inner, below: prog.getBoundingClientRect().top >= Math.max(div.bottom, ic.bottom) - 1, left: Math.abs(prog.getBoundingClientRect().left - (card.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft))) < 1.5 },
            };
          }));
          for (const c of cards) {
            const where = `${w}px /${rel} card ${c.name}`;
            if (!c.oneRow) problems.push(`${where}: badge, title and arrow are not on one row`);
            if (c.prog && !c.prog.direct) problems.push(`${where}: status row is not a direct child p.prog of the card`);
            if (c.prog && Math.abs(c.prog.width - c.prog.inner) > 1.5) problems.push(`${where}: status row ${c.prog.width}px wide, card content ${c.prog.inner}px`);
            if (c.prog && !c.prog.below) problems.push(`${where}: status row is not under the title row`);
            if (c.prog && !c.prog.left) problems.push(`${where}: status row does not start at the card's left edge`);
          }
          assert.ok(cards.some((c) => c.prog) || rel === '', `fixture: /${rel} has status rows`);
        }
      }
      assert.deepEqual(problems, []);
    }],

    ['line breaks at 320/360/390/768: no word alone on a line, no line starting with "·"', async (t) => {
      const problems = [];
      let checked = 0;
      for (const w of WIDTHS) {
        const page = await t.page({ view: w, progress: PROGRESS });
        for (const rel of ['', 'mislisa-1/', 'mislisa-2/']) {
          await lib.open(page, rel, '.list');
          for (const part of ['h2', 'div > p', '.prog']) {
            const all = await lib.allTextLines(page, `.list > a.t ${part}`);
            all.forEach(({ lines, tag }, i) => {
              checked++;
              const where = `${w}px /${rel} card ${i + 1} ${part}: ${JSON.stringify(lines)}`;
              if (lines.some((l) => l.startsWith('·'))) problems.push(`line starts with "·" — ${where}`);
              // titles and status rows (the status tag "Настави" / "✓ Завршен" is a badge and may sit on its own line)
              if (part !== 'div > p' && lines.length > 1 && lines.some((l) => l !== tag && lib.words(l).length < 2)) problems.push(`word alone on a line — ${where}`);
            });
          }
        }
      }
      t.note(`${checked} card texts checked`);
      assert.deepEqual(problems, []);
    }],

    ['rows refresh after Back (page restored from the back/forward cache) and after "Назад на тестове"', async (t) => {
      const c = await t.context({ progress: { [G1]: lib.record(G1, (q, k) => (k < 13 ? lib.rightOf(q) : null)) } });
      await c.addInitScript(() => addEventListener('pageshow', (e) => { window.__restored = e.persisted; }));
      const page = await c.newPage();
      await lib.open(page, 'mislisa-1/', '.list');
      assert.equal(await page.textContent('a[href="2022/"] .prog'), 'Настави урађено 13 од 14 задатака');
      await page.click('a[href="2022/"]');
      await page.waitForSelector('.opt');
      assert.equal(await lib.taskNo(page), 14);
      await lib.answer(page, 0);
      await page.goBack({ waitUntil: 'commit' });
      await page.waitForFunction(() => window.__restored !== undefined);
      assert.equal(await page.evaluate(() => window.__restored), true, 'fixture: the list came back from the back/forward cache');
      await page.waitForFunction(() => /Завршен/.test(document.querySelector('a[href="2022/"] .prog')?.textContent || ''));
      const rec = await lib.stored(page, G1);
      assert.equal(await page.textContent('a[href="2022/"] .prog'), `✓ Завршен ${rec.pts} од ${rec.max} бодова`);
      // result screen -> "Назад на тестове" -> grade page with the finished row
      await page.goForward({ waitUntil: 'commit' });
      await page.waitForSelector('#next');
      assert.equal(await page.textContent('#next'), 'Види резултат');
      await page.click('#next');
      await page.waitForSelector('.res');
      await page.click('.res .acts a.btn');
      await page.waitForURL(/\/mislisa-1\/$/);
      await page.waitForSelector('a[href="2022/"] .prog');
      assert.match(await page.textContent('a[href="2022/"] .prog'), /^✓ Завршен \d+ од 55 бодова$/);
    }],
  ],
};
