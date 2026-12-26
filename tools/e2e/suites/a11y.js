// Accessibility: axe-core in every main state in both themes, plus page semantics axe cannot judge.
const assert = require('node:assert/strict');
const lib = require('../lib');

const G1 = 'mislisa-1/2022'; // task 5 has a picture
const PARTIAL = { [G1]: lib.partial(G1, 5) };
const FULL = { [G1]: lib.full(G1) };
const LISTS = { ...PARTIAL, 'mislisa-1/2024': lib.full('mislisa-1/2024') };
const reportReady = (p) => p.waitForSelector('#card .replink');

// In the report form, #repctx (max-height + scroll) and the textarea are scroll areas, which makes axe unsure
// whether text is covered ("elmPartiallyObscur…"); the dialog test below checks that nothing overlaps.
const FORM = ['elmPartiallyObscuring', 'elmPartiallyObscured'];
// [name, page, wait for, saved progress, action, extra accepted color-contrast doubts]
const STATES = [
  ['home with progress', '', '.list', LISTS],
  ['grade page with progress', 'mislisa-1/', '.list', LISTS],
  ['notes', 'napomene/', '.notes', {}],
  ['quiz fresh', `${G1}/#1`, '.opt', {}],
  ['quiz letters + picture', `${G1}/#5`, '.opt', {}],
  ['quiz tile selected', `${G1}/#1`, '.opt', {}, (p) => p.click('.opt[data-k="1"]')],
  ['quiz answered (wrong)', `${G1}/#1`, '.opt', {}, (p) => lib.answer(p, 0)],
  ['quiz navigator open', `${G1}/`, '.opt', PARTIAL, (p) => p.click('.qnav summary')],
  ['quiz resume note', `${G1}/`, '.opt', PARTIAL],
  ['quiz confirm dialog', `${G1}/`, '.opt', PARTIAL, (p) => p.click('#reset')],
  ['quiz report dialog', `${G1}/#2`, '.opt', {}, async (p) => { await reportReady(p); await p.click('#card .replink'); }, FORM],
  ['quiz report dialog, invalid', `${G1}/#2`, '.opt', {}, async (p) => { await reportReady(p); await p.click('#card .replink'); await p.click('#repsend'); }, FORM],
  ['quiz zoom dialog', `${G1}/#5`, '.opt', {}, (p) => p.click('.pic')],
  ['quiz result', `${G1}/`, '.review', FULL],
];

// color-contrast "incomplete" that is expected: text on the squared-paper gradient (bgGradient) and
// glyph-only content such as ✓ / → (nonBmp). Any other incomplete result fails, so new doubts get a look.
const OK_INCOMPLETE = new Set(['bgGradient', 'nonBmp']);
const reasons = (node) => node.any.concat(node.all, node.none).map((c) => c.data && c.data.messageKey).filter(Boolean);
const describe = (v) => `${v.id} (${v.impact}): ${v.help}\n${v.nodes.slice(0, 4).map((n) => '    ' + n.target.join(' ') + (reasons(n).length ? ` [${reasons(n).join(', ')}]` : '')).join('\n')}`;

function axeTest(theme) {
  return [`axe in ${theme} theme: no violations (WCAG 2.2 AA + best practice) in ${STATES.length} states`, async (t) => {
    const problems = [];
    let bgCount = 0;
    for (const [name, rel, sel, progress, act, extra = []] of STATES) {
      const okKeys = new Set([...OK_INCOMPLETE, ...extra]);
      const page = await t.page({ theme, view: 'desktop', progress });
      await lib.open(page, rel, sel);
      assert.equal(await page.evaluate(() => document.documentElement.dataset.theme || 'dark'), theme, 'fixture: theme applied');
      if (act) { await act(page); await lib.settle(page); }
      const r = await lib.axe(page);
      for (const v of r.violations) problems.push(`${name}: VIOLATION ${describe(v)}`);
      for (const v of r.incomplete) {
        const odd = v.nodes.filter((n) => v.id !== 'color-contrast' || !reasons(n).length || !reasons(n).every((k) => okKeys.has(k)));
        bgCount += v.nodes.length - odd.length;
        if (odd.length) problems.push(`${name}: NEEDS REVIEW ${describe({ ...v, nodes: odd })}`);
      }
      await page.context().close();
    }
    t.note(`${bgCount} accepted color-contrast doubts (squared paper, glyph-only text, form scroll areas)`);
    assert.ok(!problems.length, problems.join('\n'));
  }];
}

module.exports = {
  name: 'a11y',
  about: 'axe-core in both themes, landmarks, headings, dialog names',
  tests: [
    axeTest('dark'),
    axeTest('light'),

    ['the zoom button exposes the diagram description, including the values needed to solve the task', async (t) => {
      const p = await t.page();
      await lib.open(p, 'mislisa-6/2012/#8', '.pic');
      const alt = await p.getAttribute('.pic img', 'alt');
      assert.match(alt, /7, 9, 12, 25, 42, упитник, 3 и 5/);
      const button = await p.accessibility.snapshot({ root: await p.$('.pic') });
      assert.equal(button.name, 'Увећај слику');
      assert.equal(button.description, alt);
      await p.click('.pic');
      assert.equal(await p.getAttribute('dialog.zoom img', 'alt'), 'Увећано: ' + alt);
    }],

    ['every page: lang="sr", one main landmark, an h1; on quizzes the question is an h2 inside main', async (t) => {
      const page = await t.page();
      for (const [rel, sel] of [['', '.list'], ['mislisa-1/', '.list'], ['napomene/', '.notes'], [`${G1}/#1`, '.opt'], ['mislisa-4/2024/#4', '.opt']]) {
        await lib.open(page, rel, sel);
        const s = await page.evaluate(() => ({
          lang: document.documentElement.lang, mains: document.querySelectorAll('main, [role=main]').length,
          h1: document.querySelectorAll('h1').length, title: document.title.length > 0,
          q: (() => { const q = document.querySelector('.q'); return q ? { tag: q.tagName, inMain: !!q.closest('main') } : null; })(),
          footerNote: !!document.querySelector('footer .note'),
        }));
        assert.deepEqual([s.lang, s.mains, s.h1, s.title], ['sr', 1, 1, true], `/${rel}`);
        if (sel === '.opt') assert.deepEqual([s.q, s.footerNote], [{ tag: 'H2', inMain: true }, true], `/${rel}: question h2 in main, source note in footer`);
      }
    }],

    ['dialogs have names; the picture dialog has a visible close button that gets focus, Esc gives focus back', async (t) => {
      const page = await t.page({ progress: PARTIAL });
      await lib.open(page, `${G1}/#5`, '#card .replink');
      const name = (sel) => page.$eval(sel, (d) => d.getAttribute('aria-label') || document.getElementById(d.getAttribute('aria-labelledby'))?.textContent || '');
      // picture zoom, by keyboard
      await page.focus('.pic');
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => document.querySelector('dialog.zoom').open);
      assert.equal(await name('dialog.zoom'), 'Увећана слика уз задатак 5');
      const a = await lib.active(page);
      assert.deepEqual([a.cls, a.inDialog], ['zx', true], 'focus on the close button');
      assert.equal(await page.getAttribute('dialog.zoom .zx', 'aria-label'), 'Затвори');
      assert.equal(await lib.visible(page, 'dialog.zoom .zx'), true);
      await page.keyboard.press('Escape');
      assert.equal(await page.$eval('dialog.zoom', (d) => d.open), false);
      assert.equal((await lib.active(page)).cls, 'pic', 'focus back on the picture');
      // confirm and report dialogs
      await page.click('#reset');
      assert.equal(await name('dialog.cf'), 'Почни поново?');
      assert.equal(await page.getAttribute('dialog.cf', 'aria-describedby'), 'cfp');
      await page.keyboard.press('Escape');
      assert.equal((await lib.active(page)).id, 'reset', 'focus back on the reset link');
      await page.click('#card .replink');
      assert.equal(await name('dialog.rep'), 'Пријави грешку');
      // the form's blocks follow each other without overlapping (also after a validation message)
      await page.click('#repsend');
      const overlaps = await page.$$eval('dialog.rep form > :not(.hp)', (els) => {
        const r = els.map((e) => [e.id || e.tagName, e.getBoundingClientRect()]).filter(([, b]) => b.height > 0);
        return r.slice(1).filter(([, b], i) => b.top < r[i][1].bottom - 0.5).map(([id], i) => `${r[i][0]} / ${id}`);
      });
      assert.deepEqual(overlaps, [], 'report form blocks overlap');
      await page.keyboard.press('Escape');
    }],

    ['the theme button says whether the light theme is on', async (t) => {
      for (const theme of ['dark', 'light']) {
        const page = await t.page({ theme });
        for (const [rel, sel] of [['', '.list'], [`${G1}/#1`, '.opt']]) {
          await lib.open(page, rel, sel);
          const on = theme === 'light' ? 'true' : 'false';
          assert.equal(await page.getAttribute('#theme', 'aria-pressed'), on, `${theme} /${rel}`);
          await page.click('#theme');
          assert.equal(await page.getAttribute('#theme', 'aria-pressed'), on === 'true' ? 'false' : 'true');
          assert.equal(await page.evaluate(() => localStorage.getItem('theme')), theme === 'light' ? 'dark' : 'light', 'choice remembered');
          await page.click('#theme');
        }
      }
    }],
  ],
};
