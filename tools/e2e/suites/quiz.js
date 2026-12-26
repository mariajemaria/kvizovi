// Quiz page: choosing, checking, feedback, Next, focus, navigator, keyboard, no layout shift on selection.
const assert = require('node:assert/strict');
const lib = require('../lib');

const G1 = 'mislisa-1/2022'; // 14 tasks, letters А–Д; task 1: answer Г (index 3), task 2: answer В (index 2)
const MULTI = 'mislisa-3/2009'; // task 12 accepts several answers
const msg = (page) => page.$eval('#msg', (m) => ({ text: m.textContent, cls: m.className }));

module.exports = {
  name: 'quiz',
  about: 'answering, feedback, Next, focus, navigator, keyboard',
  tests: [
    ['answers are radio tiles; Провери stays off with a hint until a tile is chosen; only Провери saves', async (t) => {
      const page = await t.page();
      await lib.open(page, `${G1}/#1`, '.opt');
      assert.equal(await page.$eval('#qt', (h) => h.tagName), 'H2', 'the question is a heading');
      assert.equal(await page.getAttribute('[role=radiogroup]', 'aria-labelledby'), 'qt', 'the radio group is named by the question');
      assert.equal(await page.$$eval('.opt > input[type=radio][name=ans]', (r) => r.length), 5, 'every tile holds a radio');

      assert.equal(await page.isDisabled('#check'), true);
      assert.equal((await page.textContent('#check')).trim(), 'Провери');
      assert.equal(await page.getAttribute('#check', 'aria-describedby'), 'chkhint');
      assert.equal(await page.textContent('#chkhint'), 'Прво изабери одговор');
      assert.equal(await lib.visible(page, '#chkhint'), true, 'hint is visible while Провери is off');

      await page.click('.opt[data-k="0"]');
      assert.equal(await page.isDisabled('#check'), false, 'a choice turns Провери on');
      assert.equal(await page.getAttribute('#check', 'aria-describedby'), null);
      assert.equal(await lib.visible(page, '#chkhint'), false, 'hint goes away after a choice');
      assert.equal(await page.$eval('.opt[data-k="0"] input', (r) => r.checked), true);
      assert.equal(await lib.stored(page, G1), null, 'a choice alone is not saved');
      assert.equal(await page.$('#next'), null);
      assert.equal((await msg(page)).text, '');

      await page.click('.opt[data-k="2"]');
      assert.deepEqual(await page.$$eval('.opt.sel', (s) => s.map((x) => x.dataset.k)), ['2'], 'the choice can change, one tile selected');
      await page.click('#check');
      await page.waitForSelector('#next');
      assert.equal((await lib.stored(page, G1)).picks[0], 2, 'Провери saves the chosen tile');
      assert.equal(await page.$$eval('.opt input', (r) => r.every((x) => x.disabled)), true, 'tiles lock after Провери');
      await page.click('.opt[data-k="0"]', { force: true });
      assert.equal((await lib.stored(page, G1)).picks[0], 2, 'a locked answer cannot change');
    }],

    ['wrong answer: "Није тачно. Тачан одговор је …", ✓ on the right tile, ✗ on the chosen one', async (t) => {
      const page = await t.page();
      await lib.open(page, `${G1}/#1`, '.opt');
      await lib.answer(page, 0);
      assert.deepEqual(await msg(page), { text: 'Није тачно.\nТачан одговор је Г.', cls: 'msg bad' });
      const marks = await page.$$eval('.opt', (os) => os.map((o) => [o.dataset.k, o.className.replace('opt', '').trim(), o.querySelector('.mk')?.textContent || '', o.querySelector('.sr')?.textContent || '']));
      assert.deepEqual(marks, [
        ['0', 'bad', '✗', ', твој одговор, није тачно'],
        ['1', 'dim', '', ''],
        ['2', 'dim', '', ''],
        ['3', 'ok', '✓', ', тачан одговор'],
        ['4', 'dim', '', ''],
      ]);
      assert.equal(await page.$eval('#track i', (i) => i.className), 'bad', 'first star shows a miss');
    }],

    ['right answer: "Браво, тачно!", ✓ on the chosen tile and a gold star', async (t) => {
      const page = await t.page();
      await lib.open(page, `${G1}/#2`, '.opt');
      await lib.answer(page, 2);
      assert.deepEqual(await msg(page), { text: 'Браво, тачно!', cls: 'msg ok' });
      assert.equal(await page.$eval('.opt[data-k="2"]', (o) => o.classList.contains('ok') && o.querySelector('.mk').textContent), '✓');
      assert.equal(await page.textContent('.opt[data-k="2"] .sr'), ', твој одговор, тачно');
      assert.equal(await page.$$eval('.opt .mk', (m) => m.length), 1);
      assert.match(await page.$eval('#track i:nth-child(2)', (i) => i.className), /^(ok|pop)$/);
      assert.equal(await page.getAttribute('#track', 'aria-label'), 'Освојене звездице: 1 од 14');
    }],

    ['grade 5, 2008 #12: only E (14) earns the four points', async (t) => {
      const id = 'mislisa-5/2008';
      for (let k = 0; k < 5; k++) {
        const page = await t.page();
        await lib.open(page, id + '/#12', '.opt');
        await lib.answer(page, k);
        assert.deepEqual(await page.$$eval('.opt.ok', tiles => tiles.map(el => el.dataset.k)), ['4']);
        assert.match(await page.innerText('#o4'), /14/);
        assert.equal((await lib.stored(page, id)).pts, k === 4 ? 4 : 0);
        assert.equal((await msg(page)).text, k === 4 ? 'Браво, тачно!' : 'Није тачно.\nТачан одговор је E.');
      }
    }],

    ['several accepted answers: the feedback names all of them', async (t) => {
      const q = lib.data(MULTI)[11];
      const acc = lib.accepted(q);
      assert.ok(acc.length === 2, 'fixture: task 12 of 3/2009 has two accepted answers');
      const [a, b] = acc.map((k) => 'ABCDE'[k]);
      const page = await t.page();
      await lib.open(page, `${MULTI}/#12`, '.opt');
      await lib.answer(page, lib.wrongOf(q));
      assert.equal((await msg(page)).text, `Није тачно.\nТачни одговори су ${a} и ${b}.`);
      await page.evaluate(() => localStorage.clear());
      await lib.open(page, `${MULTI}/#12`, '.opt');
      await lib.answer(page, acc[0]);
      assert.equal((await msg(page)).text, `Браво, тачно!\nПризнаје се и одговор ${b}.`);
      assert.equal(await page.$$eval('.opt.ok', (o) => o.length), 2, 'both accepted tiles are marked right');
    }],

    ['focus: Next after Провери, the new question after Next', async (t) => {
      const page = await t.page({ view: 'desktop' });
      await lib.open(page, `${G1}/#1`, '.opt');
      await lib.answer(page, 3);
      const a = await lib.active(page);
      assert.equal(a.id, 'next', 'focus on Next after Провери');
      assert.equal(a.text, 'Следећи задатак →');
      assert.equal(await page.getAttribute('#next', 'aria-describedby'), 'msg', 'Next is described by the feedback');
      assert.equal(await page.$eval('#msg', (m) => m.hasAttribute('aria-live')), false);
      await page.click('#next');
      await page.waitForFunction(() => location.hash === '#2');
      assert.equal(await lib.taskNo(page), 2);
      assert.deepEqual([(await lib.active(page)).tag, (await lib.active(page)).id], ['H2', 'qt'], 'focus on the new question');
    }],

    ['Next names the task it goes to: skips done tasks, goes back to an open one, ends with the result', async (t) => {
      // tasks 2 and 4–13 done; 1, 3 and 14 open
      const rec = lib.record(G1, (q, k) => ([0, 2, 13].includes(k) ? null : lib.rightOf(q)));
      const page = await t.page({ progress: { [G1]: rec } });
      await lib.open(page, `${G1}/#1`, '.opt');
      await lib.answer(page, 3);
      assert.equal(await page.textContent('#next'), 'Следећи задатак (3) →');
      await page.click('#next');
      await page.waitForFunction(() => location.hash === '#3');
      await lib.open(page, `${G1}/#14`, '.opt');
      await lib.answer(page, 0);
      assert.equal(await page.textContent('#next'), 'Врати се на задатак 3 →');
      await page.click('#next');
      assert.equal(await lib.taskNo(page), 3);
      await lib.answer(page, 0);
      assert.equal(await page.textContent('#next'), 'Види резултат');
      await page.click('#next');
      await page.waitForSelector('.res');
    }],

    ['navigator: done tasks are locked with ✓/✗, the current one is marked, a button opens its task', async (t) => {
      const page = await t.page({ progress: { [G1]: lib.partial(G1, 5) } });
      await lib.open(page, `${G1}/`, '.opt');
      assert.equal(await lib.taskNo(page), 6, 'opens on the first open task');
      await page.click('.qnav summary');
      const nv = await page.$$eval('.nv', (b) => b.map((x) => ({ label: x.getAttribute('aria-label'), dis: x.disabled, cls: x.className, mark: x.querySelector('i')?.textContent || '', cur: x.getAttribute('aria-current') })));
      assert.equal(nv.length, 14);
      assert.deepEqual(nv[0], { label: 'Задатак 1, урађен, тачно', dis: true, cls: 'nv ok', mark: '✓', cur: null });
      assert.deepEqual(nv[2], { label: 'Задатак 3, урађен, нетачно', dis: true, cls: 'nv bad', mark: '✗', cur: null });
      assert.deepEqual(nv[5], { label: 'Задатак 6, није урађен', dis: false, cls: 'nv cur', mark: '', cur: 'step' });
      assert.deepEqual(nv[9], { label: 'Задатак 10, није урађен', dis: false, cls: 'nv', mark: '', cur: null });
      await page.click('.nv[data-k="9"]');
      assert.equal(await lib.taskNo(page), 10);
      assert.equal(await page.evaluate(() => location.hash), '#10');
      assert.equal((await lib.active(page)).id, 'qt', 'focus on the opened question');
      assert.equal(await page.$eval('.qnav', (d) => d.open), true, 'the navigator stays open');
      assert.equal(await page.getAttribute('.nv[data-k="9"]', 'aria-current'), 'step');
    }],

    ['keyboard only: Tab to the tiles, arrows choose, Enter checks, Enter goes on', async (t) => {
      const page = await t.page({ view: 'desktop' });
      await lib.open(page, `${G1}/#1`, '.opt');
      await lib.tabTo(page, (a) => a.type === 'radio', 'an answer tile');
      await page.keyboard.press('ArrowDown');
      assert.deepEqual(await page.$$eval('.opt.sel', (s) => s.map((x) => x.dataset.k)), ['1'], 'arrow chooses the next tile');
      assert.equal(await page.$eval('.opt[data-k="1"]', (o) => getComputedStyle(o).outlineStyle), 'solid', 'the focused tile shows a focus ring');
      await page.keyboard.press('ArrowDown');
      assert.equal(await page.$eval('.opt input:checked', (r) => r.value), '2');
      await page.keyboard.press('Tab');
      assert.equal((await lib.active(page)).id, 'check', 'Tab from the tiles goes to Провери');
      await page.keyboard.press('Enter');
      await page.waitForSelector('#next');
      assert.equal((await lib.stored(page, G1)).picks[0], 2);
      assert.equal((await lib.active(page)).id, 'next');
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => location.hash === '#2');
      assert.equal((await lib.active(page)).id, 'qt');
      // second task: Space chooses the focused tile
      await lib.tabTo(page, (a) => a.type === 'radio', 'an answer tile');
      await page.keyboard.press('Space');
      await lib.tabTo(page, (a) => a.id === 'check', 'Провери');
      await page.keyboard.press('Enter');
      await page.waitForSelector('#next');
      assert.deepEqual((await lib.stored(page, G1)).picks.slice(0, 2), [2, 0]);
    }],

    ['choosing a tile moves nothing: Провери keeps its place, the tile keeps its size', async (t) => {
      const cases = [[390, `${G1}/#1`], [390, 'mislisa-3/2015/#1'], [1280, 'mislisa-1/2019/#6'], [390, `${G1}/#5`], [1280, 'mislisa-3/2015/#3'], [360, 'mislisa-4/2024/#4']];
      const moved = [];
      for (const [w, rel] of cases) {
        const page = await t.page({ view: w });
        await lib.open(page, rel, '.opt');
        const measure = () => page.evaluate(() => {
          const tile = document.querySelector('.opt[data-k="1"]').getBoundingClientRect();
          return { check: document.getElementById('check').getBoundingClientRect().top + scrollY, height: tile.height, width: tile.width,
            below: document.querySelector('.cardfoot').getBoundingClientRect().top + scrollY };
        });
        const before = await measure();
        await page.click('.opt[data-k="1"]');
        await lib.settle(page);
        const after = await measure();
        for (const k of Object.keys(before)) if (Math.abs(before[k] - after[k]) >= 0.5) moved.push(`${w}px ${rel}: ${k} ${before[k].toFixed(1)} -> ${after[k].toFixed(1)}`);
      }
      assert.deepEqual(moved, []);
    }],
  ],
};
