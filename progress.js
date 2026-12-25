// Napredak u kvizovima, sacuvan u localStorage (samo u ovom browseru).
// Kljuc po kvizu: "kvizovi:mislisa-<razred>/<godina>" -> {n, picks, ok}
//   n: broj zadataka, picks: izabrani odgovor po zadatku (indeks ili null), ok: broj tacnih.
// Kviz upisuje (save/clear), spiskovi citaju (fill popunjava kartice sa data-quiz / data-quizzes).
// Bez localStorage (privatni prozor, blokiran storage) sve radi, samo se nista ne pamti.
(() => {
  const PREFIX = 'kvizovi:';
  const ls = () => globalThis.localStorage;
  const get = (id) => { try { return ls().getItem(PREFIX + id); } catch (e) { return null; } };
  const set = (id, v) => { try { ls().setItem(PREFIX + id, v); } catch (e) {} };
  const clear = (id) => { try { ls().removeItem(PREFIX + id); } catch (e) {} };

  const quizId = (pathname) => {
    const m = String(pathname).match(/mislisa-([1-4])\/(\d{4})\/?(index\.html)?$/);
    return m ? `mislisa-${m[1]}/${m[2]}` : null;
  };

  // Procitan i proveren zapis, ili null (nevazeci zapis se brise).
  const read = (id, n) => {
    const raw = get(id);
    if (raw == null) return null;
    let r;
    try { r = JSON.parse(raw); } catch (e) { r = null; }
    const valid = r && typeof r === 'object' && r.n === n && Array.isArray(r.picks) && r.picks.length <= n &&
      r.picks.every((p) => p === null || (Number.isInteger(p) && p >= 0)) && Number.isInteger(r.ok) && r.ok >= 0;
    if (!valid) { clear(id); return null; }
    return r;
  };

  const load = (id, sizes) => {
    const r = read(id, sizes.length);
    if (!r) return null;
    if (!r.picks.every((p, k) => p === null || p < sizes[k])) { clear(id); return null; }
    return r.picks;
  };

  const save = (id, n, picks, ok) => {
    set(id, JSON.stringify({ n, picks: Array.from(picks, (p) => (p == null ? null : p)), ok }));
  };

  const summary = (id, n) => {
    const r = read(id, n);
    if (!r) return null;
    const done = r.picks.filter((p) => p !== null).length;
    return done ? { done, ok: r.ok } : null;
  };

  const quizLine = (s, n) => `★ ${s.ok} тачно · урађено ${s.done}/${n}`;

  // "од 1 теста", "од 3 теста", "од 6 тестова", "од 21 теста"
  const testa = (n) => ((n % 10 === 1 && n % 100 !== 11) || ([2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100)) ? 'теста' : 'тестова');

  const gradeLine = (items) => {
    let ok = 0, total = 0, started = 0;
    for (const it of items) {
      total += it.n;
      const s = summary(it.id, it.n);
      if (s) { started++; ok += s.ok; }
    }
    return started ? `★ ${ok} тачно од ${total} · започето ${started} од ${items.length} ${testa(items.length)}` : '';
  };

  // Red napretka u kartici: zvezdica je ukras (citac ekrana cita samo tekst).
  const setLine = (card, line) => {
    const div = card.querySelector('div');
    const old = card.querySelector('.prog');
    if (old) div.removeChild(old);
    if (!line) return;
    const p = document.createElement('p');
    p.className = 'prog';
    p.innerHTML = '<span aria-hidden="true">★</span>' + line.slice(1);
    div.appendChild(p);
  };

  // Kartice kviza: data-quiz="mislisa-1/2022" data-n="14".
  // Kartice razreda: data-quizzes="mislisa-1/2024:15 mislisa-1/2023:15 ...".
  const fill = (root) => {
    root.querySelectorAll('[data-quiz]').forEach((card) => {
      const n = +card.dataset.n, s = summary(card.dataset.quiz, n);
      setLine(card, s ? quizLine(s, n) : '');
    });
    root.querySelectorAll('[data-quizzes]').forEach((card) => {
      const items = card.dataset.quizzes.trim().split(/\s+/).map((x) => { const [id, n] = x.split(':'); return { id, n: +n }; });
      setLine(card, gradeLine(items));
    });
  };

  const Progress = { quizId, load, save, clear, summary, quizLine, gradeLine, fill };
  if (typeof module !== 'undefined') module.exports = Progress;
  if (typeof window === 'undefined') return;
  window.Progress = Progress;

  const st = document.createElement('style');
  st.textContent = '.t p.prog{color:var(--ink)}.t p.prog span{color:#ffb400;-webkit-text-stroke:1px var(--edge)}';
  document.head.appendChild(st);
  const run = () => fill(document);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
  // Povratak dugmetom „nazad“ iz kviza vraca stranicu iz kesa: osvezi redove.
  window.addEventListener('pageshow', (e) => { if (e.persisted) run(); });
})();
