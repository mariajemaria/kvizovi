// Saved progress (progress.js + quiz page): save, resume, reset dialog, result screen, #N, bad records, storage, two tabs.
// Intended behaviour: docs/superpowers/specs/2026-12-25-progress-design.md
const assert = require('node:assert/strict');
const lib = require('../lib');

const G1 = 'mislisa-1/2022'; // 14 tasks, 55 points; task 1: answer index 3 (3 points)
const KEY = 'kvizovi:' + G1;
const starClasses = (page) => page.$$eval('#track i', (is) => is.map((i) => (i.className === 'pop' ? 'ok' : i.className)));

module.exports = {
  name: 'progress',
  about: 'saving, resuming, reset, result screen, bad records, tabs',
  tests: [
    ['blocked storage keeps answers on Back from notes while the page stays in memory', async (t) => {
      const p = await t.page({ storage: 'blocked' });
      await lib.open(p, G1 + '/', '#check');
      await lib.answerAndNext(p, 3);
      await p.evaluate(() => addEventListener('pageshow', e => { window.__restored = e.persisted; }));
      await p.click('.note a[href*="napomene"]');
      await p.waitForSelector('.notes');
      await p.goBack({ waitUntil: 'commit' });
      await p.waitForFunction(() => window.__restored);
      assert.equal(await lib.taskNo(p), 2);
      assert.equal((await starClasses(p))[0], 'ok');
      await p.reload();
      await p.waitForSelector('#check');
      assert.equal((await starClasses(p))[0], '');
    }],
    ['every checked answer is saved as {n, picks, ok, pts, max}', async (t) => {
      const page = await t.page();
      await lib.open(page, `${G1}/`, '.opt');
      assert.equal(await page.isHidden('#resume'), true, 'no resume note on a fresh quiz');
      await lib.answerAndNext(page, 3); // right, 3 points
      await lib.answer(page, 0); // task 2: wrong
      assert.deepEqual(await lib.stored(page, G1), { n: 14, picks: [3, 0], ok: 1, pts: 3, max: 55 });
    }],

    ['grades 5-8 save too: an answer survives a reload', async (t) => {
      const G5 = 'mislisa-5/2013';
      const page = await t.page();
      await lib.open(page, `${G5}/`, '.opt');
      await lib.answer(page, 0);
      const rec = await lib.stored(page, G5);
      assert.notEqual(rec, null, 'grade 5 answer is saved');
      assert.deepEqual(rec.picks, [0]);
      await lib.open(page, `${G5}/`, '.opt');
      assert.equal(await page.isVisible('#resume'), true, 'resume note after reload');
      assert.equal(await lib.taskNo(page), 2);
    }],

    ['coming back restores answers and stars, opens the first open task and shows the resume note', async (t) => {
      const page = await t.page({ progress: { [G1]: lib.partial(G1, 5) } });
      await lib.open(page, `${G1}/`, '.opt');
      assert.equal(await lib.taskNo(page), 6);
      assert.equal(await page.isVisible('#resume'), true);
      assert.equal(await page.textContent('#resumetxt'), 'Настављаш где си стао: урађено 5 од 14. Одговори се памте само на овом уређају.');
      assert.equal(await page.textContent('#reset'), 'Обриши одговоре и почни поново');
      assert.deepEqual(await starClasses(page), ['ok', 'ok', 'bad', 'ok', 'ok', '', '', '', '', '', '', '', '', '']);
      // a valid #N opens that task, shown as answered; the note is there too
      await lib.open(page, `${G1}/#3`, '.opt');
      assert.equal(await lib.taskNo(page), 3);
      const p3 = lib.partial(G1, 5).picks[2];
      assert.equal(await page.$eval(`.opt[data-k="${p3}"] input`, (r) => r.checked && r.disabled), true, 'task 3 shown with its saved answer, locked');
      assert.equal(await page.isVisible('#resume'), true, 'note also when opened with #N');
      // the note goes away after the next answer
      await lib.open(page, `${G1}/`, '.opt');
      await lib.answer(page, 0);
      assert.equal(await page.isHidden('#resume'), true);
    }],

    ['reset asks first: focus on "Не, настави", Esc and "Не" keep the answers, "Да, обриши" clears them', async (t) => {
      const page = await t.page({ progress: { [G1]: lib.partial(G1, 5) } });
      await lib.open(page, `${G1}/`, '.opt');
      await page.click('#reset');
      assert.equal(await page.$eval('dialog.cf', (d) => d.open), true);
      assert.equal((await lib.active(page)).id, 'cfno', 'the safe button has focus');
      assert.equal(await page.textContent('#cfh'), 'Почни поново?');
      assert.equal(await page.textContent('#cfp'), 'Обрисаћеш све одговоре (урађено: 5 од 14). То не може да се врати.');
      assert.deepEqual([await page.textContent('#cfno'), await page.textContent('#cfyes')], ['Не, настави', 'Да, обриши']);
      await page.keyboard.press('Escape');
      assert.equal(await page.$eval('dialog.cf', (d) => d.open), false);
      assert.notEqual(await lib.stored(page, G1), null, 'Esc keeps the answers');
      await page.click('#reset');
      await page.click('#cfno');
      assert.notEqual(await lib.stored(page, G1), null, '"Не, настави" keeps the answers');
      await page.click('#reset');
      await page.click('#cfyes');
      assert.equal(await lib.stored(page, G1), null, '"Да, обриши" clears the record');
      assert.equal(await page.isHidden('#resume'), true);
      assert.equal(await lib.taskNo(page), 1);
      assert.equal((await lib.active(page)).id, 'qt', 'focus on task 1');
      assert.deepEqual(await starClasses(page), Array(14).fill(''));
    }],

    ['result screen: score, "Назад на тестове", "Почни поново" with the same dialog, title "Резултат · …"', async (t) => {
      const rec = lib.full(G1);
      const page = await t.page({ progress: { [G1]: rec } });
      await lib.open(page, `${G1}/#1`, '.opt');
      const quizTitle = await page.title();
      await lib.open(page, `${G1}/`, '.res');
      assert.equal(await page.title(), 'Резултат · ' + quizTitle);
      const P = rec.pts, T = rec.max;
      const heading = P === T ? 'Савршено! Прави си Мислиша!' : P >= T * 0.75 ? 'Одлично мислиш!' : P >= T * 0.5 ? 'Браво, лепо размишљаш!' : 'Браво за труд! Ови задаци су баш за мозгање.';
      assert.equal(await page.textContent('.res h2'), heading);
      assert.equal((await page.textContent('.res .big')).replace(/\s+/g, ' '), `${P} / ${T}`);
      assert.equal(await page.textContent('.res > p.sub'), `бодова · тачно ${rec.ok} од 14 задатака`);
      assert.equal(await page.textContent('.res .acts a.btn'), 'Назад на тестове');
      assert.equal(await page.getAttribute('.res .acts a.btn', 'href'), '../');
      assert.equal(await page.textContent('#again'), 'Почни поново');
      assert.deepEqual(await page.$$eval('.review a.ra', (a) => a.map((x) => x.getAttribute('href'))), Array.from({ length: 14 }, (_, k) => '#' + (k + 1)));
      await page.click('#again');
      assert.equal((await lib.active(page)).id, 'cfno');
      assert.match(await page.textContent('#cfp'), /урађено: 14 од 14/);
      await page.click('#cfno');
      assert.deepEqual(await lib.stored(page, G1), rec, '"Не, настави" keeps the result');
      await page.click('#again');
      await page.click('#cfyes');
      assert.equal(await lib.stored(page, G1), null);
      assert.equal(await lib.taskNo(page), 1);
      assert.equal(await page.title(), quizTitle);
    }],

    ['a review link opens its task with focus on the question; Back returns to the result', async (t) => {
      const rec = lib.full(G1);
      const page = await t.page({ progress: { [G1]: rec } });
      await lib.open(page, `${G1}/`, '.review');
      const resTitle = await page.title();
      await page.click('.review a[href="#6"]');
      await page.waitForSelector('.opt');
      assert.equal(await lib.taskNo(page), 6);
      assert.equal(await page.$eval(`.opt[data-k="${rec.picks[5]}"] input`, (r) => r.checked && r.disabled), true, 'shown as answered');
      assert.equal((await lib.active(page)).id, 'qt', 'focus on the question');
      assert.ok(!(await page.title()).startsWith('Резултат'), 'title is the quiz title again');
      await page.goBack();
      await page.waitForSelector('.review');
      assert.equal(await page.title(), resTitle);
      const a = await lib.active(page);
      assert.equal(a.tag, 'H2', 'focus on the result heading');
      await page.goForward();
      await page.waitForSelector('.opt');
      assert.equal(await lib.taskNo(page), 6);
    }],

    ['an invalid #N opens the first open task; a valid one opens that task', async (t) => {
      const rec = lib.record(G1, (q, k) => (k < 3 ? 0 : null));
      const page = await t.page({ progress: { [G1]: rec } });
      for (const h of ['#0', '#abc', '#99', '#2.5', '#-1', '#15']) {
        await lib.open(page, `${G1}/${h}`, '.opt');
        assert.equal(await lib.taskNo(page), 4, `address ${h}`);
      }
      await lib.open(page, `${G1}/#2`, '.opt');
      assert.equal(await lib.taskNo(page), 2);
      // without #N on an unfinished quiz (e.g. Back to the bare address): first open task
      await page.evaluate(() => { location.hash = ''; });
      await page.waitForFunction(() => /Задатак 4 од/.test(document.querySelector('.num').textContent));
    }],

    ['broken or stale records are dropped by the quiz; ok and points are recomputed from data.json', async (t) => {
      const page = await t.page();
      const tryRecord = async (value) => {
        await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, value]);
        await lib.open(page, `${G1}/`, '.opt');
        return page.evaluate((k) => localStorage.getItem(k), KEY);
      };
      await lib.open(page, '', '.list');
      const bad = {
        'not JSON': '{oops',
        'other task count': JSON.stringify({ n: 15, picks: [3], ok: 1, pts: 3, max: 55 }),
        'answer out of range': JSON.stringify({ n: 14, picks: [7], ok: 0, pts: 0, max: 55 }),
        'negative answer': JSON.stringify({ n: 14, picks: [-1], ok: 0, pts: 0, max: 55 }),
        'too many answers': JSON.stringify({ n: 14, picks: Array(15).fill(0), ok: 0, pts: 0, max: 55 }),
        'points missing (old format)': JSON.stringify({ n: 14, picks: [3], ok: 1 }),
        'not an object': '42',
      };
      for (const [what, value] of Object.entries(bad)) {
        assert.equal(await tryRecord(value), null, `${what}: record dropped`);
        assert.equal(await lib.taskNo(page), 1, `${what}: fresh quiz`);
        assert.equal(await page.isHidden('#resume'), true, `${what}: no resume note`);
      }
      // a valid record with wrong totals (e.g. the right answer was corrected since): totals recomputed on load
      const fixed = JSON.parse(await tryRecord(JSON.stringify({ n: 14, picks: [3, 0], ok: 0, pts: 0, max: 1 })));
      assert.deepEqual(fixed, { n: 14, picks: [3, 0], ok: 1, pts: 3, max: 55 });
      // the grade list never deletes a record, even one it cannot use
      const stale = JSON.stringify({ n: 15, picks: [3], ok: 1, pts: 3, max: 55 });
      await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, stale]);
      await lib.open(page, 'mislisa-1/', '.list');
      assert.equal(await page.$('a[href="2022/"] .prog'), null, 'no status row for a stale record');
      assert.equal(await page.evaluate((k) => localStorage.getItem(k), KEY), stale, 'the list leaves the record alone');
    }],

    ['with localStorage blocked the quiz and lists still work, nothing is remembered', async (t) => {
      const page = await t.page({ storage: 'blocked' });
      await lib.open(page, `${G1}/`, '.opt');
      await lib.answerAndNext(page, 3);
      await lib.answer(page, 2);
      assert.equal(await page.textContent('#msg'), 'Браво, тачно!');
      await page.click('#theme');
      await lib.open(page, `${G1}/`, '.opt');
      assert.equal(await lib.taskNo(page), 1, 'nothing remembered');
      assert.equal(await page.isHidden('#resume'), true);
      for (const rel of ['', 'mislisa-1/']) {
        await lib.open(page, rel, '.list');
        assert.equal(await page.$$eval('.prog', (p) => p.length), 0, `/${rel}: no status rows`);
      }
      // page errors (if any) fail the test through the harness
    }],

    ['two tabs: answers from one tab are not overwritten by the other; a chosen tile survives the sync', async (t) => {
      const c = await t.context({ view: 'desktop' });
      const a = await c.newPage();
      const b = await c.newPage();
      await lib.open(b, `${G1}/#1`, '.opt');
      await lib.open(a, `${G1}/#2`, '.opt');
      // B has chosen (not checked) tile 1 on task 1 while A answers tasks 2 and 3
      await b.bringToFront();
      await b.click('.opt[data-k="1"]');
      await a.bringToFront();
      await lib.answerAndNext(a, 0);
      await lib.answer(a, 0);
      await b.waitForFunction(() => document.querySelectorAll('#track i.ok, #track i.bad').length === 2);
      assert.equal(await lib.taskNo(b), 1);
      assert.deepEqual(await b.$$eval('.opt.sel', (s) => s.map((x) => x.dataset.k)), ['1'], 'B keeps its chosen tile');
      assert.equal(await b.isDisabled('#check'), false);
      await b.bringToFront();
      await b.click('#check');
      await b.waitForSelector('#next');
      assert.deepEqual((await lib.stored(b, G1)).picks, [1, 0, 0], 'B saved its answer on top of A\'s');
      assert.equal(await b.textContent('#next'), 'Следећи задатак (4) →', 'B knows tasks 2 and 3 are done');
      // and A sees B's answer
      await a.waitForFunction(() => document.querySelectorAll('#track i.ok, #track i.bad, #track i.pop').length === 3);
      await a.bringToFront();
      await a.click('#next');
      assert.equal(await lib.taskNo(a), 4);
      await lib.answer(a, 0);
      assert.deepEqual((await lib.stored(a, G1)).picks, [1, 0, 0, 0]);
    }],
  ],
};
