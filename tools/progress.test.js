// Testovi za progress.js. Pokretanje: node --test tools/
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
  assert.strictEqual(P.quizId('/kvizovi/'), null);
  assert.strictEqual(P.quizId('/kvizovi/napomene/'), null);
  assert.strictEqual(P.quizId('/kvizovi/mislisa-1/'), null);
});

test('save then load returns the same answers', () => {
  reset();
  P.save(ID, 3, [0, null, 2], 1);
  assert.deepStrictEqual(P.load(ID, [5, 5, 5]), [0, null, 2]);
});

test('load drops a record made for a different number of questions', () => {
  reset();
  P.save(ID, 3, [0, null, 2], 1);
  assert.strictEqual(P.load(ID, [5, 5, 5, 5]), null);
  assert.strictEqual(store.has('kvizovi:' + ID), false);
});

test('load drops a record with an answer outside the options', () => {
  reset();
  P.save(ID, 3, [0, 5, null], 1);
  assert.strictEqual(P.load(ID, [5, 5, 5]), null);
  assert.strictEqual(store.has('kvizovi:' + ID), false);
});

test('load drops a record that is not valid JSON', () => {
  reset();
  store.set('kvizovi:' + ID, '{nije json');
  assert.strictEqual(P.load(ID, [5, 5, 5]), null);
  assert.strictEqual(store.has('kvizovi:' + ID), false);
});

test('clear removes the quiz record', () => {
  reset();
  P.save(ID, 3, [0, null, 2], 1);
  P.clear(ID);
  assert.strictEqual(P.load(ID, [5, 5, 5]), null);
  assert.strictEqual(P.summary(ID, 3), null);
});

test('summary counts answered and correct questions', () => {
  reset();
  P.save(ID, 3, [0, null, 2], 1);
  assert.deepStrictEqual(P.summary(ID, 3), { done: 2, ok: 1 });
  assert.strictEqual(P.summary(ID, 4), null);
  assert.strictEqual(P.summary('mislisa-1/2021', 3), null);
});

test('summary is null when nothing is answered', () => {
  reset();
  P.save(ID, 3, [], 0);
  assert.strictEqual(P.summary(ID, 3), null);
});

test('quizLine formats one quiz', () => {
  assert.strictEqual(P.quizLine({ done: 11, ok: 9 }, 14), '★ 9 тачно · урађено 11/14');
});

test('gradeLine sums a whole grade', () => {
  reset();
  const items = [2024, 2023, 2022, 2021, 2020, 2019].map((y) => ({ id: 'mislisa-1/' + y, n: 15 }));
  P.save('mislisa-1/2024', 15, Array(15).fill(0), 13);
  P.save('mislisa-1/2022', 15, [1, 1, 1, 1, 1, 1, 1, 1, 1, 1], 8);
  assert.strictEqual(P.gradeLine(items), '★ 21 тачно од 90 · започето 2 од 6 тестова');
});

test('gradeLine uses the right word form for the number of quizzes', () => {
  reset();
  P.save('mislisa-1/2024', 15, [0], 1);
  assert.strictEqual(P.gradeLine([{ id: 'mislisa-1/2024', n: 15 }]), '★ 1 тачно од 15 · започето 1 од 1 теста');
  const three = [2024, 2023, 2022].map((y) => ({ id: 'mislisa-1/' + y, n: 15 }));
  assert.strictEqual(P.gradeLine(three), '★ 1 тачно од 45 · започето 1 од 3 теста');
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
  assert.doesNotThrow(() => P.save(ID, 3, [0], 1));
  assert.doesNotThrow(() => P.clear(ID));
  assert.strictEqual(P.gradeLine([{ id: ID, n: 3 }]), '');
  broken = false;
});

// Mali lazni DOM za fill: kartica (<a> sa data atributima) sa jednim <div> unutra.
const fakeCard = (dataset) => {
  const div = { children: [], appendChild(c) { this.children.push(c); c.parent = this; return c; }, removeChild(c) { this.children = this.children.filter((x) => x !== c); } };
  return { dataset, div, querySelector: (sel) => (sel === 'div' ? div : sel === '.prog' ? div.children.find((c) => c.className === 'prog') || null : null) };
};
const fakeRoot = (cards) => ({ querySelectorAll: (sel) => cards.filter((c) => (sel === '[data-quiz]' ? 'quiz' in c.dataset : sel === '[data-quizzes]' ? 'quizzes' in c.dataset : false)) });
globalThis.document = { createElement: (tag) => ({ tag, className: '', innerHTML: '' }) };

test('fill adds a progress line to a started quiz card only', () => {
  reset();
  P.save('mislisa-1/2022', 14, [0, 1, null, 2], 2);
  const started = fakeCard({ quiz: 'mislisa-1/2022', n: '14' });
  const fresh = fakeCard({ quiz: 'mislisa-1/2021', n: '15' });
  P.fill(fakeRoot([started, fresh]));
  assert.strictEqual(started.div.children.length, 1);
  assert.strictEqual(started.div.children[0].className, 'prog');
  assert.match(started.div.children[0].innerHTML, /2 тачно · урађено 3\/14/);
  assert.match(started.div.children[0].innerHTML, /aria-hidden="true"/);
  assert.strictEqual(fresh.div.children.length, 0);
});

test('fill adds the grade total to a grade card', () => {
  reset();
  P.save('mislisa-1/2022', 14, [0, 1], 1);
  const grade = fakeCard({ quizzes: 'mislisa-1/2022:14 mislisa-1/2021:15' });
  const empty = fakeCard({ quizzes: 'mislisa-2/2022:15' });
  P.fill(fakeRoot([grade, empty]));
  assert.match(grade.div.children[0].innerHTML, /1 тачно од 29 · започето 1 од 2 теста/);
  assert.strictEqual(empty.div.children.length, 0);
});

test('fill run again replaces the old line and removes it after a reset', () => {
  reset();
  P.save('mislisa-1/2022', 14, [0], 1);
  const card = fakeCard({ quiz: 'mislisa-1/2022', n: '14' });
  const root = fakeRoot([card]);
  P.fill(root); P.fill(root);
  assert.strictEqual(card.div.children.length, 1);
  P.clear('mislisa-1/2022');
  P.fill(root);
  assert.strictEqual(card.div.children.length, 0);
});
