// Napredak u kvizovima, sacuvan u localStorage (samo u ovom browseru).
// Kljuc po kvizu: "kvizovi:mislisa-<razred>/<godina>" -> {n, picks, ok, pts, max}
//   n: broj zadataka, picks: izabrani odgovor po zadatku (indeks ili null), ok: broj tacnih,
//   pts / max: osvojeni / ukupni bodovi (isto kao na ekranu rezultata).
// Kviz upisuje (save/clear), spiskovi citaju (fill popunjava kartice sa data-quiz / data-quizzes).
// Bez localStorage (privatni prozor, blokiran storage) sve radi, samo se nista ne pamti.
(() => {
  const PREFIX = 'kvizovi:';
  const ls = () => globalThis.localStorage;
  const key = (id) => PREFIX + id;
  const get = (id) => { try { return ls().getItem(PREFIX + id); } catch (e) { return null; } };
  const set = (id, v) => { try { ls().setItem(PREFIX + id, v); } catch (e) {} };
  const clear = (id) => { try { ls().removeItem(PREFIX + id); } catch (e) {} };

  const quizId = (pathname) => {
    const m = String(pathname).match(/mislisa-([1-4])\/(\d{4})\/?(index\.html)?$/);
    return m ? `mislisa-${m[1]}/${m[2]}` : null;
  };

  const int = (x) => Number.isInteger(x) && x >= 0;
  // Procitan i proveren zapis, ili null. Nevazeci zapis brise samo kviz (keep=false):
  // spisak mozda ima zastareo broj zadataka, pa nista ne brise.
  const read = (id, n, keep) => {
    const raw = get(id);
    if (raw == null) return null;
    let r;
    try { r = JSON.parse(raw); } catch (e) { r = null; }
    const valid = r && typeof r === 'object' && r.n === n && Array.isArray(r.picks) && r.picks.length <= n &&
      r.picks.every((p) => p === null || int(p)) && int(r.ok) && int(r.pts) && int(r.max);
    if (!valid) { if (!keep) clear(id); return null; }
    return r;
  };

  const load = (id, sizes) => {
    const r = read(id, sizes.length);
    if (!r) return null;
    if (!r.picks.every((p, k) => p === null || p < sizes[k])) { clear(id); return null; }
    return r.picks;
  };

  const save = (id, { n, picks, ok, pts, max }) => {
    set(id, JSON.stringify({ n, picks: Array.from(picks, (p) => (p == null ? null : p)), ok, pts, max }));
  };

  const summary = (id, n) => {
    const r = read(id, n, true);
    if (!r) return null;
    const done = r.picks.filter((p) => p !== null).length;
    return done ? { done, ok: r.ok, pts: r.pts, max: r.max } : null;
  };

  // Oblik posle "од": "од 1 теста", "од 3 теста", "од 6 тестова", "од 21 задатка", "од 52 бода"
  const od = (n, few, many) => ((n % 10 === 1 && n % 100 !== 11) || ([2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100)) ? few : many);

  // „N од M реч“ se ne prelama (span.nw); tekst su samo celi brojevi i reci iz ovog fajla.
  const nw = (a, b, word) => `<span class="nw">${a} од ${b} ${word}</span>`;

  // Stanje kviza, ne ocena: zapocet -> koliko je uradjeno; zavrsen -> bodovi kao na ekranu rezultata.
  const quizLine = (s, n) => (s.done >= n
    ? { done: true, tag: 'Завршен', text: nw(s.pts, s.max, od(s.max, 'бода', 'бодова')) }
    : { done: false, tag: 'Настави', text: 'урађено ' + nw(s.done, n, od(n, 'задатка', 'задатака')) });

  const gradeLine = (items) => {
    let started = 0, finished = 0;
    for (const it of items) {
      const s = summary(it.id, it.n);
      if (s) { started++; if (s.done >= it.n) finished++; }
    }
    if (!started) return '';
    return 'Започето ' + nw(started, items.length, od(items.length, 'теста', 'тестова')) + (finished ? ` · завршено ${finished}` : '');
  };

  // Red napretka u kartici. Tekst je samo iz ovog fajla i proverenih celih brojeva.
  const setLine = (card, html) => {
    const div = card.querySelector('div');
    const old = card.querySelector('.prog');
    if (old) div.removeChild(old);
    if (!html) return;
    const p = document.createElement('p');
    p.className = 'prog';
    p.innerHTML = html;
    div.appendChild(p);
  };

  // Kartice kviza: data-quiz="mislisa-1/2022" data-n="14".
  // Kartice razreda: data-quizzes="mislisa-1/2024:15 mislisa-1/2023:15 ...".
  const fill = (root) => {
    root.querySelectorAll('[data-quiz]').forEach((card) => {
      const n = +card.dataset.n, s = summary(card.dataset.quiz, n);
      if (!s) return setLine(card, '');
      const l = quizLine(s, n);
      setLine(card, (l.done ? '<span class="tag done"><span aria-hidden="true">✓ </span>' : '<span class="tag">') + l.tag + '</span> ' + l.text);
    });
    root.querySelectorAll('[data-quizzes]').forEach((card) => {
      const items = card.dataset.quizzes.trim().split(/\s+/).map((x) => { const [id, n] = x.split(':'); return { id, n: +n }; });
      setLine(card, gradeLine(items));
    });
  };

  const Progress = { key, quizId, load, save, clear, summary, quizLine, gradeLine, fill };
  if (typeof module !== 'undefined') module.exports = Progress;
  if (typeof window === 'undefined') return;
  window.Progress = Progress;

  const st = document.createElement('style');
  st.textContent = '.t p.prog{color:var(--ink);margin-top:6px}' +
    '.t .tag{display:inline-block;font:800 13px/1 Rubik,system-ui,sans-serif;padding:4px 8px;border:2px solid var(--edge);border-radius:8px;background:var(--blue);color:var(--on);margin-right:4px}' +
    ':root{--pgreen:#4fd18a}:root[data-theme=light]{--pgreen:#18804a}' +
    '.t .tag.done{background:var(--pgreen)}.t .prog .nw{white-space:nowrap}';
  document.head.appendChild(st);
  const run = () => fill(document);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
  // Povratak dugmetom „nazad“ iz kviza vraca stranicu iz kesa: osvezi redove.
  window.addEventListener('pageshow', (e) => { if (e.persisted) run(); });
})();
