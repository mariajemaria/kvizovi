// "Пријави грешку" dialog (report.js). The Worker is mocked by the network guard: t.context().worker.
const assert = require('node:assert/strict');
const lib = require('../lib');

const QUIZ = 'mislisa-2/2020';
const openForm = async (page, sel = '#card .replink') => {
  await page.click(sel);
  await page.waitForFunction(() => document.querySelector('dialog.rep').open);
};
const out = (page) => page.$eval('#repout', (o) => ({ text: o.textContent, cls: o.className }));
const fillValid = async (page) => {
  await page.selectOption('#repcat', 'answers');
  await page.fill('#repdesc', '  Тачан одговор у табели није исти као у решењу.  ');
};
const posts = (c) => c.worker.calls.filter((x) => x.method === 'POST');

module.exports = {
  name: 'report',
  about: 'report-an-error dialog with the Worker mocked',
  tests: [
    ['a late response cannot change a new report, its focus or its send button', async (t) => {
      const c = await t.context();
      const page = await c.newPage();
      await lib.open(page, QUIZ + '/#1', '.replink');
      let release;
      c.worker.hold = new Promise(r => { release = r; });
      await openForm(page);
      await fillValid(page);
      const first = page.waitForResponse(r => r.request().method() === 'POST');
      await page.click('#repsend');
      await page.keyboard.press('Escape');
      await lib.answerAndNext(page, 0);
      await openForm(page);
      await fillValid(page);
      await page.fill('#repdesc', 'Друга пријава');
      assert.equal(await page.getAttribute('#repsend', 'aria-disabled'), null);
      release();
      await (await first).finished();
      await lib.settle(page);
      assert.equal((await out(page)).text, '');
      assert.equal((await lib.active(page)).id, 'repdesc');
      assert.equal(await page.isVisible('#repsend'), true);
      await page.click('#repsend');
      await page.waitForSelector('#repout.ok');
      assert.deepEqual(posts(c).map(r => JSON.parse(r.body).n), [1, 2]);
      assert.equal(JSON.parse(posts(c)[1].body).description, 'Друга пријава');
    }],
    ['quiz page: the in-card link opens the form for this task, before and after answering; no footer button', async (t) => {
      const page = await t.page();
      await lib.open(page, `${QUIZ}/#3`, '#card .replink');
      assert.equal(await page.$$eval('.repbtn', (b) => b.length), 0, 'no footer "Пријави грешку" button on a quiz page');
      assert.equal(await page.$$eval('#card .replink', (b) => b.length), 1);
      assert.equal(await page.textContent('#card .replink'), 'Мислиш да је ово грешка? Пријави');
      await openForm(page);
      assert.equal(await page.getAttribute('dialog.rep', 'aria-labelledby'), 'reph');
      assert.equal(await page.textContent('#reph'), 'Пријави грешку');
      assert.equal((await lib.active(page)).id, 'repcat', 'focus on the first field');
      const q = lib.data(QUIZ)[2].q;
      assert.equal(await page.textContent('#repctx'), `„Мислиша“ 2020 · задатак 3: ${q}`);
      await page.click('#repcancel');
      await lib.answer(page, 0);
      assert.equal(await page.$$eval('#card .replink', (b) => b.length), 1, 'still exactly one link after answering');
      assert.equal(await page.$$eval('.repbtn', (b) => b.length), 0);
      await openForm(page);
      assert.match(await page.textContent('#repctx'), /· задатак 3: /);
    }],

    ['result screen: a flag next to every task opens the form for that task', async (t) => {
      const page = await t.page({ progress: { [QUIZ]: lib.full(QUIZ) } });
      await lib.open(page, `${QUIZ}/`, '.review');
      await page.waitForFunction(() => document.querySelectorAll('.review .rf:not([hidden])').length === 15);
      assert.equal(await page.getAttribute('.review .rf[data-k="4"]', 'aria-label'), 'Пријави грешку у задатку 5');
      await openForm(page, '.review .rf[data-k="4"]');
      assert.match(await page.textContent('#repctx'), /^„Мислиша“ 2020 · задатак 5: /);
      assert.equal(await page.$$eval('.repbtn', (b) => b.length), 0);
    }],

    ['list and notes pages have the footer button; its form names the page', async (t) => {
      const page = await t.page();
      for (const [rel, title] of [['', 'Квизови'], ['mislisa-2/', 'Мислиша · 2.\u00a0разред'], ['napomene/', 'Напомене о задацима']]) {
        await lib.open(page, rel, '.repbtn');
        assert.equal(await page.$$eval('.repbtn', (b) => b.length), 1, `/${rel}: one footer button`);
        assert.equal((await page.textContent('.repbtn')).trim(), 'Пријави грешку');
        await openForm(page, '.repbtn');
        assert.equal(await page.textContent('#repctx'), title, `/${rel}: form names the page`);
        await page.keyboard.press('Escape');
      }
    }],

    ['validation: a message, aria-invalid and focus on the field to fix; nothing is sent', async (t) => {
      const c = await t.context();
      const page = await c.newPage();
      await lib.open(page, `${QUIZ}/#3`, '#card .replink');
      await openForm(page);
      await page.click('#repsend');
      assert.deepEqual(await out(page), { text: 'Изабери врсту проблема.', cls: 'out bad' });
      assert.equal(await page.getAttribute('#repcat', 'aria-invalid'), 'true');
      assert.equal(await page.getAttribute('#repcat', 'aria-describedby'), 'repout');
      assert.equal((await lib.active(page)).id, 'repcat');
      await page.selectOption('#repcat', 'text');
      assert.equal(await page.getAttribute('#repcat', 'aria-invalid'), null, 'fixing the field clears aria-invalid');
      await page.fill('#repdesc', ' abc ');
      await page.click('#repsend');
      assert.deepEqual(await out(page), { text: 'Опиши проблем (бар неколико речи).', cls: 'out bad' });
      assert.equal(await page.getAttribute('#repdesc', 'aria-invalid'), 'true');
      assert.equal(await page.getAttribute('#repdesc', 'aria-describedby'), 'repprivacy repout');
      assert.equal((await lib.active(page)).id, 'repdesc');
      await page.fill('#repdesc', 'Сада је опис довољно дугачак.');
      assert.equal(await page.getAttribute('#repdesc', 'aria-invalid'), null);
      assert.equal(await page.getAttribute('#repdesc', 'aria-describedby'), 'repprivacy');
      assert.deepEqual(posts(c), [], 'an invalid form is never sent');
    }],

    ['success: thank-you message, focus on "Затвори", the report names quiz, task and question', async (t) => {
      const c = await t.context();
      const page = await c.newPage();
      await lib.open(page, `${QUIZ}/#3`, '#card .replink');
      await openForm(page);
      await fillValid(page);
      await page.focus('#repsend');
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => /Хвала/.test(document.getElementById('repout').textContent));
      assert.deepEqual(await out(page), { text: 'Хвала! Пријава је послата.', cls: 'out ok' });
      assert.equal(await page.isHidden('#repsend'), true);
      const a = await lib.active(page);
      assert.deepEqual([a.id, a.text], ['repcancel', 'Затвори'], 'focus on "Затвори"');
      assert.equal(posts(c).length, 1);
      assert.deepEqual(JSON.parse(posts(c)[0].body), {
        url: t.url(`${QUIZ}/`), quiz: '„Мислиша“ 2020', n: 3, question: lib.data(QUIZ)[2].q,
        category: 'answers', description: 'Тачан одговор у табели није исти као у решењу.', website: '',
      });
      await page.click('#repcancel');
      assert.equal(await page.$eval('dialog.rep', (d) => d.open), false);
      // opening again starts with an empty form
      await openForm(page);
      assert.deepEqual([await page.inputValue('#repcat'), await page.inputValue('#repdesc'), (await out(page)).text, await page.isVisible('#repsend'), await page.textContent('#repcancel')],
        ['', '', '', true, 'Одустани']);
    }],

    ['errors 429 and 500: a message and focus back on "Пошаљи", which works again', async (t) => {
      for (const [status, text] of [[429, 'Превише пријава заредом. Покушај поново за минут.'], [500, 'Пријава није послата. Покушај поново мало касније.']]) {
        const c = await t.context();
        c.worker.status = status;
        let release;
        c.worker.hold = new Promise((r) => { release = r; });
        const page = await c.newPage();
        await lib.open(page, `${QUIZ}/#3`, '#card .replink');
        await openForm(page);
        await fillValid(page);
        await page.click('#repsend');
        // focus moves away while the answer is pending; the error brings it back to Пошаљи
        await page.waitForFunction(() => document.getElementById('repout').textContent === 'Шаљем…');
        await page.focus('#repdesc');
        release();
        c.worker.hold = null;
        await page.waitForFunction(() => document.getElementById('repout').classList.contains('bad'));
        assert.deepEqual(await out(page), { text, cls: 'out bad' }, `status ${status}`);
        assert.equal((await lib.active(page)).id, 'repsend', `status ${status}: focus on Пошаљи`);
        assert.equal(await page.getAttribute('#repsend', 'aria-disabled'), null);
        assert.equal(await page.isVisible('#repsend'), true);
        c.worker.status = 200;
        await page.click('#repsend');
        await page.waitForFunction(() => /Хвала/.test(document.getElementById('repout').textContent));
        assert.equal(posts(c).length, 2, `status ${status}: sent again after the error`);
      }
    }],

    ['while sending, "Пошаљи" keeps focus (aria-disabled) and a second press sends nothing', async (t) => {
      const c = await t.context();
      let release;
      c.worker.hold = new Promise((r) => { release = r; });
      const page = await c.newPage();
      await lib.open(page, `${QUIZ}/#3`, '#card .replink');
      await openForm(page);
      await fillValid(page);
      await page.focus('#repsend');
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => document.getElementById('repout').textContent === 'Шаљем…');
      assert.equal((await lib.active(page)).id, 'repsend');
      assert.equal(await page.getAttribute('#repsend', 'aria-disabled'), 'true');
      await page.keyboard.press('Enter');
      release();
      await page.waitForFunction(() => /Хвала/.test(document.getElementById('repout').textContent));
      assert.equal(posts(c).length, 1, 'sent exactly once');
    }],
  ],
};
