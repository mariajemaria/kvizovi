// Napredak u kvizovima, sacuvan u localStorage (samo u ovom browseru).
// Kljuc po kvizu: "kvizovi:mislisa-<razred>/<godina>" -> {n, picks, ok, pts, max}
//   n: broj zadataka, picks: izabrani odgovor po zadatku (indeks ili null), ok: broj tacnih,
//   pts / max: osvojeni / ukupni bodovi (isto kao na ekranu rezultata).
// Kviz upisuje (save/clear), spiskovi citaju (fill popunjava kartice sa data-quiz / data-quizzes).
// Bez localStorage odgovori zive samo dok je dokument u memoriji, ukljucujuci povratak iz kesa.
(() => {
  const PREFIX = 'kvizovi:';
  const ls = () => globalThis.localStorage;
  const key = (id) => PREFIX + id;
  const unsaved = new Map();
  const get = (id) => {
    if (unsaved.has(id)) return unsaved.get(id);
    try { return ls().getItem(key(id)); } catch (e) { return undefined; }
  };
  const set = (id, v) => {
    try {
      if (v === null) ls().removeItem(key(id)); else ls().setItem(key(id), v);
      unsaved.delete(id);
    } catch (e) {
      // Ako citanje i dalje radi (puna kvota), stari zapis ne sme pregaziti novi odgovor.
      unsaved.set(id, v);
    }
  };
  const clear = (id) => set(id, null);

  const quizId = (pathname) => {
    const m = String(pathname).match(/mislisa-([1-8])\/(\d{4})\/?(index\.html)?$/);
    return m ? `mislisa-${m[1]}/${m[2]}` : null;
  };

  const int = (x) => Number.isInteger(x) && x >= 0;
  // Procitan i proveren zapis, ili null. Nevazeci zapis brise samo kviz (keep=false):
  // spisak mozda ima zastareo broj zadataka, pa nista ne brise.
  const read = (id, n, keep) => {
    const raw = get(id);
    if (raw == null) return raw;
    let r;
    try { r = JSON.parse(raw); } catch (e) { r = null; }
    const valid = r && typeof r === 'object' && r.n === n && Array.isArray(r.picks) && r.picks.length <= n &&
      r.picks.every((p) => p === null || int(p)) && int(r.ok) && int(r.pts) && int(r.max);
    if (!valid) { if (!keep) clear(id); return null; }
    return r;
  };

  const load = (id, sizes, onReadError = null) => {
    const r = read(id, sizes.length);
    if (r === undefined) return onReadError;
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

  // Ceo izraz se ne prelama (span.nw), pa nijedna rec ne ostaje sama u redu; tekst su samo celi brojevi i reci iz ovog fajla.
  const nw = (t) => `<span class="nw">${t}</span>`;

  // Stanje kviza, ne ocena: zapocet -> koliko je uradjeno; zavrsen -> bodovi kao na ekranu rezultata.
  const quizLine = (s, n) => (s.done >= n
    ? { done: true, tag: 'Завршен', text: nw(`${s.pts} од ${s.max} ${od(s.max, 'бода', 'бодова')}`) }
    : { done: false, tag: 'Настави', text: nw(`урађено ${s.done} од ${n} ${od(n, 'задатка', 'задатака')}`) });

  const gradeLine = (items) => {
    let started = 0, finished = 0;
    for (const it of items) {
      const s = summary(it.id, it.n);
      if (s) { started++; if (s.done >= it.n) finished++; }
    }
    if (!started) return '';
    const head = `Започето ${started} од ${items.length} ${od(items.length, 'теста', 'тестова')}`;
    // tacka ostaje na kraju prvog dela, da nijedan red ne pocne sa „·“
    return finished ? nw(head + ' ·') + ' ' + nw(`завршено ${finished}`) : nw(head);
  };

  // Red napretka: poseban red preko cele sirine kartice, ispod naslova (u uskom stubcu pored znacke se lose prelamao).
  // Tekst je samo iz ovog fajla i proverenih celih brojeva.
  const setLine = (card, html) => {
    const old = card.querySelector('.prog');
    if (old) card.removeChild(old);
    if (!html) return;
    const p = document.createElement('p');
    p.className = 'prog';
    p.innerHTML = html;
    card.appendChild(p);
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
  st.textContent = '.t:has(.prog){flex-wrap:wrap;row-gap:12px}.t:has(.prog)>div{flex:1 1 0;min-width:0}' +
    '.t p.prog{flex:1 0 100%;margin:0;padding-top:10px;border-top:2px dashed color-mix(in srgb,var(--soft) 40%,transparent);color:var(--ink);font-weight:700;font-size:15px;line-height:1.6}' +
    '.t .tag{display:inline-block;font:800 13px/1 Rubik,system-ui,sans-serif;padding:4px 8px;border:2px solid var(--edge);border-radius:8px;background:var(--blue);color:var(--on);margin-right:4px}' +
    ':root{--pgreen:#4fd18a}:root[data-theme=light]{--pgreen:#18804a}' +
    '.t .tag.done{background:var(--pgreen)}.t .prog .nw{white-space:nowrap}';
  document.head.appendChild(st);
  const run = () => fill(document);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
  // Povratak dugmetom „nazad“ iz kviza vraca stranicu iz kesa: osvezi redove.
  window.addEventListener('pageshow', (e) => { if (e.persisted) run(); });
  window.addEventListener('storage', (e) => { if (e.key === null || e.key.startsWith(PREFIX)) run(); });
})();
