// Testovi za progress.js. Pokretanje: node --test tools/*.test.js
const test = require('node:test');
const assert = require('node:assert');

const store = new Map();
let broken = false;
globalThis.localStorage = {
  getItem: (k) => { if (broken) throw new Error('blocked'); return store.has(k) ? store.get(k) : null; },
  setItem: (k, v) => { if (broken) throw new Error('blocked'); store.set(k, String(v)); },
  removeItem: (k) => { if (broken) throw new Error('blocked'); store.delete(k); },
};
const P = require('../progress.js');
const ID = 'mislisa-1/2022';
const reset = () => { store.clear(); broken = false; };

test('quizId reads grade and year from the page address', () => {
  assert.strictEqual(P.quizId('/kvizovi/mislisa-1/2022/'), 'mislisa-1/2022');
  assert.strictEqual(P.quizId('/kvizovi/mislisa-1/2022/index.html'), 'mislisa-1/2022');
  assert.strictEqual(P.quizId('/mislisa-4/2008'), 'mislisa-4/2008');
  assert.strictEqual(P.quizId('/kvizovi/mislisa-8/2013/'), 'mislisa-8/2013');
  assert.strictEqual(P.quizId('/kvizovi/'), null);
  assert.strictEqual(P.quizId('/kvizovi/napomene/'), null);
  assert.strictEqual(P.quizId('/kvizovi/mislisa-1/'), null);
});

const rec = (picks, ok = 0, n = 3, pts = 0, max = 9) => ({ n, picks, ok, pts, max });

test('key is the storage key of a quiz', () => {
  assert.strictEqual(P.key(ID), 'kvizovi:' + ID);
});

test('save then load returns the same answers', () => {
  reset();
  P.save(ID, rec([0, null, 2], 1));
  assert.deepStrictEqual(P.load(ID, [5, 5, 5]), [0, null, 2]);
});

test('load drops a record made for a different number of questions', () => {
  reset();
  P.save(ID, rec([0, null, 2], 1));
  assert.strictEqual(P.load(ID, [5, 5, 5, 5]), null);
  assert.strictEqual(store.has('kvizovi:' + ID), false);
});

test('load drops a record with an answer outside the options', () => {
  reset();
  P.save(ID, rec([0, 5, null], 1));
  assert.strictEqual(P.load(ID, [5, 5, 5]), null);
  assert.strictEqual(store.has('kvizovi:' + ID), false);
});

test('load drops a record that is not valid JSON', () => {
  reset();
  store.set('kvizovi:' + ID, '{nije json');
  assert.strictEqual(P.load(ID, [5, 5, 5]), null);
  assert.strictEqual(store.has('kvizovi:' + ID), false);
});

test('load drops a record without points', () => {
  reset();
  store.set('kvizovi:' + ID, JSON.stringify({ n: 3, picks: [0], ok: 1 }));
  assert.strictEqual(P.load(ID, [5, 5, 5]), null);
});

test('clear removes the quiz record', () => {
  reset();
  P.save(ID, rec([0, null, 2], 1));
  P.clear(ID);
  assert.strictEqual(P.load(ID, [5, 5, 5]), null);
  assert.strictEqual(P.summary(ID, 3), null);
});

test('summary counts answered, correct and points', () => {
  reset();
  P.save(ID, rec([0, null, 2], 1, 3, 4, 9));
  assert.deepStrictEqual(P.summary(ID, 3), { done: 2, ok: 1, pts: 4, max: 9 });
  assert.strictEqual(P.summary('mislisa-1/2021', 3), null);
});

test('summary ignores a record for a different n but keeps it', () => {
  reset();
  P.save(ID, rec([0, null, 2], 1));
  assert.strictEqual(P.summary(ID, 4), null);
  assert.strictEqual(store.has('kvizovi:' + ID), true);
});

test('summary is null when nothing is answered', () => {
  reset();
  P.save(ID, rec([], 0));
  assert.strictEqual(P.summary(ID, 3), null);
});

test('quizLine for a started quiz shows how many tasks are done (number phrase kept on one line)', () => {
  assert.deepStrictEqual(P.quizLine({ done: 5, ok: 2, pts: 9, max: 55 }, 14), { done: false, tag: 'Настави', text: '<span class="nw">урађено 5 од 14 задатака</span>' });
  assert.strictEqual(P.quizLine({ done: 5, ok: 2, pts: 9, max: 55 }, 21).text, '<span class="nw">урађено 5 од 21 задатка</span>');
});

test('quizLine for a finished quiz shows points like the result screen', () => {
  assert.deepStrictEqual(P.quizLine({ done: 14, ok: 9, pts: 32, max: 55 }, 14), { done: true, tag: 'Завршен', text: '<span class="nw">32 од 55 бодова</span>' });
  assert.strictEqual(P.quizLine({ done: 14, ok: 9, pts: 32, max: 52 }, 14).text, '<span class="nw">32 од 52 бода</span>');
});

test('gradeLine counts started and finished quizzes', () => {
  reset();
  const items = [2024, 2023, 2022, 2021, 2020, 2019].map((y) => ({ id: 'mislisa-1/' + y, n: 3 }));
  P.save('mislisa-1/2024', rec([0, 1, 2], 2));
  P.save('mislisa-1/2022', rec([1], 1));
  assert.strictEqual(P.gradeLine(items), '<span class="nw">Започето 2 од 6 тестова ·</span> <span class="nw">завршено 1</span>');
});

test('gradeLine leaves out finished when none is finished', () => {
  reset();
  P.save('mislisa-1/2024', rec([0], 1));
  assert.strictEqual(P.gradeLine([{ id: 'mislisa-1/2024', n: 3 }]), '<span class="nw">Започето 1 од 1 теста</span>');
  const three = [2024, 2023, 2022].map((y) => ({ id: 'mislisa-1/' + y, n: 3 }));
  assert.strictEqual(P.gradeLine(three), '<span class="nw">Започето 1 од 3 теста</span>');
});

test('gradeLine is empty when nothing is started', () => {
  reset();
  assert.strictEqual(P.gradeLine([{ id: 'mislisa-1/2024', n: 15 }]), '');
});

test('blocked storage does not break anything', () => {
  reset();
  broken = true;
  assert.strictEqual(P.load(ID, [5, 5, 5]), null);
  assert.strictEqual(P.summary(ID, 3), null);
  assert.deepStrictEqual(P.load(ID, [5, 5, 5], [2]), [2]);
  assert.doesNotThrow(() => P.save(ID, rec([0], 1)));
  assert.deepStrictEqual(P.load(ID, [5, 5, 5]), [0]);
  assert.doesNotThrow(() => P.clear(ID));
  assert.strictEqual(P.gradeLine([{ id: ID, n: 3 }]), '');
  broken = false;
});

// Mali lazni DOM za fill: kartica (<a> sa data atributima); red napretka ide direktno u karticu (ceo red ispod naslova).
const fakeCard = (dataset) => ({
  dataset, children: [],
  appendChild(c) { this.children.push(c); return c; },
  removeChild(c) { this.children = this.children.filter((x) => x !== c); },
  querySelector(sel) { return sel === '.prog' ? this.children.find((c) => c.className === 'prog') || null : null; },
});
const fakeRoot = (cards) => ({ querySelectorAll: (sel) => cards.filter((c) => (sel === '[data-quiz]' ? 'quiz' in c.dataset : sel === '[data-quizzes]' ? 'quizzes' in c.dataset : false)) });
globalThis.document = { createElement: (tag) => ({ tag, className: '', innerHTML: '' }) };

test('fill marks a started quiz card with Настави', () => {
  reset();
  P.save('mislisa-1/2022', rec([0, 1, null, 2], 2, 14, 7, 55));
  const started = fakeCard({ quiz: 'mislisa-1/2022', n: '14' });
  const fresh = fakeCard({ quiz: 'mislisa-1/2021', n: '15' });
  P.fill(fakeRoot([started, fresh]));
  assert.strictEqual(started.children.length, 1);
  const p = started.children[0];
  assert.strictEqual(p.className, 'prog');
  assert.strictEqual(p.innerHTML, '<span class="tag">Настави</span> <span class="nw">урађено 3 од 14 задатака</span>');
  assert.strictEqual(fresh.children.length, 0);
});

test('fill marks a finished quiz card with Завршен and points', () => {
  reset();
  P.save('mislisa-1/2022', rec([0, 1, 2], 2, 3, 7, 12));
  const card = fakeCard({ quiz: 'mislisa-1/2022', n: '3' });
  P.fill(fakeRoot([card]));
  assert.strictEqual(card.children[0].innerHTML, '<span class="tag done"><span aria-hidden="true">✓ </span>Завршен</span> <span class="nw">7 од 12 бодова</span>');
});

test('fill adds the grade line to a grade card', () => {
  reset();
  P.save('mislisa-1/2022', rec([0, 1], 1, 14));
  const grade = fakeCard({ quizzes: 'mislisa-1/2022:14 mislisa-1/2021:15' });
  const empty = fakeCard({ quizzes: 'mislisa-2/2022:15' });
  P.fill(fakeRoot([grade, empty]));
  assert.strictEqual(grade.children[0].innerHTML, '<span class="nw">Започето 1 од 2 теста</span>');
  assert.strictEqual(empty.children.length, 0);
});

test('fill run again replaces the old line and removes it after a reset', () => {
  reset();
  P.save('mislisa-1/2022', rec([0], 1, 14));
  const card = fakeCard({ quiz: 'mislisa-1/2022', n: '14' });
  const root = fakeRoot([card]);
  P.fill(root); P.fill(root);
  assert.strictEqual(card.children.length, 1);
  P.clear('mislisa-1/2022');
  P.fill(root);
  assert.strictEqual(card.children.length, 0);
});
