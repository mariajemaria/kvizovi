// Shared helpers for the browser tests: quiz data, saved-progress records, page helpers, axe.
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const VIEWS = { phone: { width: 390, height: 844 }, desktop: { width: 1280, height: 800 } };
const state = { base: null };

// ---- quiz data (read from the repo, the same files the pages fetch) ----
const cache = new Map();
const data = (id) => {
  if (!cache.has(id)) cache.set(id, JSON.parse(fs.readFileSync(path.join(ROOT, id, 'data.json'), 'utf8')));
  return cache.get(id);
};
const accepted = (q) => (Array.isArray(q.c) ? q.c : [q.c]);
const rightOf = (q) => accepted(q)[0];
const wrongOf = (q) => q.a.findIndex((_, k) => !accepted(q).includes(k));
const lettersOf = (id) => (id.startsWith('mislisa-1/') ? 'АБВГД' : 'ABCDE');

// Every quiz in the repo: [{ id: 'mislisa-1/2022', grade: '1', year: '2022', n: 14 }]
function quizzes() {
  const out = [];
  for (const g of ['1', '2', '3', '4', '5', '6', '7', '8']) {
    const dir = path.join(ROOT, `mislisa-${g}`);
    if (!fs.existsSync(dir)) continue;
    for (const y of fs.readdirSync(dir).sort()) {
      if (!/^\d{4}$/.test(y) || !fs.existsSync(path.join(dir, y, 'data.json'))) continue;
      const id = `mislisa-${g}/${y}`;
      out.push({ id, grade: g, year: y, n: data(id).length });
    }
  }
  return out;
}

// Answer layout the quiz page picks for a task (same rule as tools/make_quiz.py / quiz_template.html).
function layoutOf(id, q) {
  const L = lettersOf(id);
  if (q.a.every((a, k) => a.trim() === L[k])) return 'letters';
  if (q.a.every((a) => a.trim().length <= 4)) return 'short';
  return 'text';
}
// All tasks as { id, n (1-based), q, layout }
const tasks = () => quizzes().flatMap(({ id }) => data(id).map((q, k) => ({ id, n: k + 1, q, layout: layoutOf(id, q) })));

// ---- saved progress records: { n, picks, ok, pts, max } exactly as the quiz writes them ----
function record(id, pickFn) {
  const Q = data(id);
  const picks = Q.map((q, k) => pickFn(q, k));
  const right = (k) => picks[k] != null && accepted(Q[k]).includes(picks[k]);
  return {
    n: Q.length, picks, ok: Q.filter((q, k) => right(k)).length,
    pts: Q.reduce((s, q, k) => s + (right(k) ? q.pts || 1 : 0), 0), max: Q.reduce((s, q) => s + (q.pts || 1), 0),
  };
}
// first `done` tasks answered (task 3 wrong, the rest right)
const partial = (id, done = 5) => record(id, (q, k) => (k >= done ? null : k === 2 ? wrongOf(q) : rightOf(q)));
// every task answered (every third wrong)
const full = (id) => record(id, (q, k) => (k % 3 === 0 ? wrongOf(q) : rightOf(q)));

// ---- pages ----
const url = (rel = '') => state.base + rel;

// Fresh load of a page (via about:blank, so "#N" in the address really reloads), then wait for `sel` and fonts.
async function open(page, rel, sel) {
  await page.goto('about:blank');
  await page.goto(url(rel));
  if (sel) await page.waitForSelector(sel);
  await settle(page);
}
// fonts loaded and two frames painted (the quiz re-measures long questions when fonts are ready)
const settle = (page) => page.evaluate(() => document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))));

// Choose tile k, press Провери; the Next button appears.
async function answer(page, k) {
  await page.click(`.opt[data-k="${k}"]`);
  await page.click('#check');
  await page.waitForSelector('#next');
}
async function answerAndNext(page, k) {
  await answer(page, k);
  await page.click('#next');
  await page.waitForSelector('.opt, .review');
}
// the task shown now (1-based), from the red badge "Задатак N од M"
const taskNo = async (page) => +(await page.textContent('.num')).match(/Задатак (\d+) од/)[1];

const stored = (page, id) => page.evaluate((k) => { const v = localStorage.getItem(k); return v == null ? null : JSON.parse(v); }, 'kvizovi:' + id);

// Short description of the focused element.
const active = (page) => page.evaluate(() => {
  const a = document.activeElement;
  if (!a || a === document.body) return { tag: 'BODY', id: '' };
  return { tag: a.tagName, id: a.id, cls: typeof a.className === 'string' ? a.className : '', type: a.type || '', value: a.value,
    text: (a.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 80), inDialog: !!a.closest('dialog[open]') };
});

// Press Tab until the focused element matches pred(active) (at most `max` times).
async function tabTo(page, pred, what, max = 30) {
  const seen = [];
  for (let i = 0; i < max; i++) {
    await page.keyboard.press('Tab');
    const a = await active(page);
    if (pred(a)) return a;
    seen.push(a.tag + (a.id ? '#' + a.id : '') + (a.cls ? '.' + a.cls.split(' ')[0] : ''));
  }
  throw new Error(`Tab never reached ${what}; focus went: ${seen.join(' > ')}`);
}

const box = (page, sel) => page.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height, pageTop: r.top + scrollY }; });
const visible = (page, sel) => page.$eval(sel, (e) => { const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0; });

// Text of elements split into the lines they are drawn on (spaces between words kept as single spaces).
// textLines(page, sel) -> lines of the first match; allTextLines(page, sel) -> [{ lines, tag }] for every match
// (tag: text of a .tag badge inside, if any).
const allTextLines = (page, sel) => page.$$eval(sel, (els) => els.map((el) => {
  const range = document.createRange();
  const lines = [];
  let last = null;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const t = walker.currentNode;
    for (let i = 0; i < t.length; i++) {
      const ch = t.data[i];
      if (/[ \t\n\r]/.test(ch)) { if (last) last.text += ' '; continue; }
      range.setStart(t, i); range.setEnd(t, i + 1);
      const rc = [...range.getClientRects()].find((r) => r.height > 0);
      if (!rc) continue;
      let line = lines.find((l) => Math.abs(l.mid - (rc.top + rc.bottom) / 2) < rc.height / 2);
      if (!line) { line = { mid: (rc.top + rc.bottom) / 2, text: '' }; lines.push(line); }
      line.text += ch;
      last = line;
    }
  }
  const tag = el.querySelector('.tag');
  return { lines: lines.sort((a, b) => a.mid - b.mid).map((l) => l.text.replace(/\s+/g, ' ').trim()).filter(Boolean), tag: tag ? tag.textContent.trim() : '' };
}));
const textLines = async (page, sel) => {
  const all = await allTextLines(page, sel);
  if (!all.length) throw new Error('textLines: no element ' + sel);
  return all[0].lines;
};
const words = (line) => line.split(/[\s\u00a0]+/).filter(Boolean);

// ---- axe-core ----
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'];
async function axe(page) {
  if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  return page.evaluate((tags) => window.axe.run(document, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations', 'incomplete'] }), AXE_TAGS);
}

module.exports = {
  ROOT, VIEWS, state, data, accepted, rightOf, wrongOf, lettersOf, quizzes, layoutOf, tasks, record, partial, full,
  url, open, settle, answer, answerAndNext, taskNo, stored, active, tabTo, box, visible, textLines, allTextLines, words, axe,
};
