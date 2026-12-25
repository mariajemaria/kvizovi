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

  const fill = () => {};

  const Progress = { quizId, load, save, clear, summary, quizLine, gradeLine, fill };
  if (typeof window !== 'undefined') window.Progress = Progress;
  if (typeof module !== 'undefined') module.exports = Progress;
})();
