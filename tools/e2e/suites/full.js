// Long sweeps, only with --full: every short-answer task at five widths, the long-question rule over many tasks,
// and every task of every quiz rendered once (pictures included).
const assert = require('node:assert/strict');
const lib = require('../lib');

const LONG = 15 * 60e3;

// Show task n of quiz id: a fresh load for a new quiz, otherwise "#n" (the quiz's own hashchange path, much faster).
function navigator(page) {
  let current = null;
  return async (id, n, sel = '.opt') => {
    if (current !== id) {
      await lib.open(page, `${id}/#${n}`, sel);
      current = id;
    } else {
      await page.evaluate((n) => { location.hash = '#' + n; }, n);
      await page.waitForFunction((n) => (document.querySelector('.num')?.textContent || '').startsWith(`Задатак ${n} од`), n);
    }
  };
}

module.exports = {
  name: 'full',
  about: 'long sweeps over all tasks (--full)',
  tests: [
    ['every short-answer task at 390/640/760/768/1280: letter beside the answer, right grid, no overflow', async (t) => {
      const short = lib.tasks().filter((x) => x.layout === 'short');
      const problems = [];
      for (const w of [390, 640, 760, 768, 1280]) {
        const page = await t.page({ view: w });
        const go = navigator(page);
        for (const x of short) {
          await go(x.id, x.n, '.opts.short');
          const r = await page.evaluate(() => {
            const card = document.querySelector('.card');
            return {
              cardOverflow: card.scrollWidth > card.clientWidth + 1,
              tiles: [...document.querySelectorAll('.opts.short .opt')].map((o) => {
                const b = o.getBoundingClientRect(), k = o.querySelector('.k').getBoundingClientRect();
                const s = [...o.querySelectorAll(':scope > span')].filter((e) => !e.matches('.k, .sr, .mk')).pop();
                const sb = s && s.getBoundingClientRect();
                return { top: Math.round(b.top), left: Math.round(b.left), over: o.scrollWidth > o.clientWidth + 1 || !sb || sb.right > b.right - 2 || sb.left < b.left,
                  beside: !!sb && sb.left >= k.right - 1 && Math.abs((sb.top + sb.bottom) / 2 - (k.top + k.bottom) / 2) < 8 };
              }),
            };
          });
          const rows = new Set(r.tiles.map((x) => x.top)).size, cols = new Set(r.tiles.map((x) => x.left)).size;
          const gridOk = w >= 760 ? rows === 1 && cols === 5 : rows === 5 && cols === 1;
          if (!gridOk || r.cardOverflow || r.tiles.some((x) => x.over || !x.beside)) {
            problems.push(`${w}px ${x.id}#${x.n} [${x.q.a.map((a) => a.trim()).join(' | ')}]: ${rows} rows × ${cols} cols${r.cardOverflow ? ', card overflows' : ''}${r.tiles.some((x) => x.over) ? ', answer overflows' : ''}${r.tiles.some((x) => !x.beside) ? ', letter not beside' : ''}`);
          }
        }
        await page.context().close();
      }
      t.note(`${short.length} short-answer tasks × 5 widths`);
      assert.ok(!problems.length, `${problems.length} problems:\n` + problems.slice(0, 30).join('\n'));
    }, { timeout: LONG }],

    ['long-question rule on every 3rd task at 390 and 1280: .long exactly when over 7 lines', async (t) => {
      const sample = lib.tasks().filter((_, k) => k % 3 === 0);
      const problems = [];
      const stats = [];
      for (const w of [390, 1280]) {
        const page = await t.page({ view: w });
        const go = navigator(page);
        let longs = 0;
        for (const x of sample) {
          await go(x.id, x.n, 'h2.q');
          const s = await page.$eval('h2.q', (h) => {
            const long = h.classList.contains('long');
            h.classList.remove('long');
            const lines = h.getClientRects().length;
            if (long) h.classList.add('long');
            return { long, lines };
          });
          if (s.long) longs++;
          if (s.long !== s.lines > 7) problems.push(`${w}px ${x.id}#${x.n}: ${s.lines} lines at normal size, long=${s.long}`);
        }
        stats.push(`${w}px: ${longs} of ${sample.length} long`);
        await page.context().close();
      }
      t.note(stats.join(', '));
      assert.ok(!problems.length, problems.slice(0, 30).join('\n'));
    }, { timeout: LONG }],

    ['every task of every quiz renders: five tiles, the picture loads, no page errors', async (t) => {
      const all = lib.tasks();
      const problems = [];
      const page = await t.page({ view: 'desktop' });
      const go = navigator(page);
      for (const x of all) {
        await go(x.id, x.n);
        await page.waitForFunction(() => { const im = document.querySelector('.pic img'); return !im || im.complete; });
        const r = await page.evaluate(() => {
          const im = document.querySelector('.pic img');
          return { tiles: document.querySelectorAll('.opts .opt').length, pic: im ? im.naturalWidth > 0 : null, alt: im ? im.alt : null };
        });
        if (r.tiles !== x.q.a.length) problems.push(`${x.id}#${x.n}: ${r.tiles} tiles for ${x.q.a.length} answers`);
        if (!!x.q.img !== (r.pic !== null)) problems.push(`${x.id}#${x.n}: picture shown=${r.pic !== null}, in data=${!!x.q.img}`);
        if (r.pic === false) problems.push(`${x.id}#${x.n}: picture ${x.q.img} did not load`);
        if (r.pic && r.alt !== (x.q.alt || `Слика уз задатак ${x.n}`)) problems.push(`${x.id}#${x.n}: picture alt "${r.alt}"`);
      }
      t.note(`${all.length} tasks in ${lib.quizzes().length} quizzes`);
      assert.ok(!problems.length, problems.slice(0, 30).join('\n'));
    }, { timeout: LONG }],
  ],
};
