// Dugme „Пријави грешку“ + forma. Salje prijavu Cloudflare Workeru, koji otvara GitHub issue.
// Stranica moze da definise window.reportCtx = () => ({quiz, n, question}) za trenutni zadatak.
// window.openReport(ctx) otvara formu (bez ctx koristi reportCtx); stranica ga koristi za prijavu iz kartice i pregleda.
// Ako stranica ima [data-report-inline] (kviz), sama prikazuje link za prijavu, pa se dugme u podnozju ne dodaje.
(() => {
  const ENDPOINT = 'https://kvizovi-prijava.mariajemaria.workers.dev';
  if (!ENDPOINT) return;

  const css = `
:root{--field:#1b1840}:root[data-theme=light]{--field:#fffbea}
.repbtn{font:800 15px Rubik,system-ui,sans-serif;color:var(--ink);background:var(--paper);border:2px solid var(--ctl,var(--edge));border-radius:12px;padding:9px 14px;min-height:44px;cursor:pointer;box-shadow:2px 2px 0 var(--edge);display:inline-flex;align-items:center;gap:8px}
.repbtn:active{transform:translate(2px,2px);box-shadow:none}
.repbtn:focus-visible{outline:3px solid var(--blue);outline-offset:3px}
.repbar{margin:18px 0 0}
dialog.rep{border:3px solid var(--edge);border-radius:20px;box-shadow:6px 6px 0 var(--edge);background:var(--paper);color:var(--ink);padding:22px;width:min(520px,calc(100vw - 32px));font:16px/1.5 Nunito,system-ui,sans-serif}
dialog.rep::backdrop{background:rgba(10,8,30,.6)}
dialog.rep h2{font:800 24px/1.2 Rubik,sans-serif;margin:0 0 10px}
dialog.rep .ctx{font-size:14px;color:var(--soft);font-weight:700;margin:0 0 12px;max-height:5.5em;overflow:auto}
dialog.rep label{display:block;font-weight:800;margin:12px 0 6px}
dialog.rep .privacy{margin:0 0 10px;padding:8px 12px;border-left:4px solid var(--blue);background:var(--field);font-size:15px}
dialog.rep select{-webkit-appearance:none;appearance:none;width:100%;font:700 16px Nunito,sans-serif;color:var(--ink);background-color:var(--field);background-image:linear-gradient(45deg,transparent 50%,currentColor 50%),linear-gradient(135deg,currentColor 50%,transparent 50%);background-position:calc(100% - 22px) 50%,calc(100% - 15px) 50%;background-size:7px 7px;background-repeat:no-repeat;border:2px solid var(--ctl,var(--edge));border-radius:12px;padding:10px 44px 10px 12px;min-height:46px;cursor:pointer;box-shadow:2px 2px 0 var(--edge)}
dialog.rep select:invalid{color:var(--soft)}
dialog.rep select option{color:var(--ink);background:var(--paper)}
dialog.rep select:focus-visible,dialog.rep textarea:focus-visible{outline:3px solid var(--blue);outline-offset:2px}
dialog.rep textarea{box-shadow:2px 2px 0 var(--edge)}
dialog.rep textarea{width:100%;min-height:120px;font:16px/1.4 Nunito,sans-serif;color:var(--ink);background-color:var(--field);border:2px solid var(--ctl,var(--edge));border-radius:12px;padding:10px;resize:vertical}
dialog.rep .hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
dialog.rep .row{display:flex;flex-wrap:wrap;gap:10px;justify-content:flex-end;margin-top:14px}
dialog.rep .out{font-weight:800;margin:10px 0 0;min-height:1.5em}
dialog.rep .out.ok{color:var(--green,#18804a)}dialog.rep .out.bad{color:var(--red)}
dialog.rep button{font:800 16px Rubik,sans-serif;border:2px solid var(--edge);border-radius:12px;padding:10px 16px;min-height:44px;cursor:pointer}
dialog.rep .send{background:var(--blue);color:var(--on,#fff)}dialog.rep .cancel{background:var(--paper);color:var(--ink);border-color:var(--ctl,var(--edge))}
dialog.rep button[aria-disabled=true]{opacity:.6;cursor:progress}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  const dlg = document.createElement('dialog');
  dlg.className = 'rep';
  dlg.setAttribute('aria-labelledby', 'reph');
  dlg.innerHTML = `<form method="dialog" novalidate>
    <h2 id="reph">Пријави грешку</h2>
    <p class="ctx" id="repctx"></p>
    <label for="repcat">Врста проблема *</label>
    <select id="repcat" required>
      <option value="" selected disabled>Изабери…</option>
      <option value="text">Проблем у тексту</option>
      <option value="image">Проблем на слици</option>
      <option value="answers">Проблем у одговорима</option>
      <option value="solution">Нетачно решење</option>
      <option value="other">Остале грешке</option>
    </select>
    <label for="repdesc">Опиши проблем *</label>
    <p class="privacy" id="repprivacy"><strong>Текст пријаве ће видети само аутор сајта.</strong> Не уписуј име, школу, адресу, број телефона ни друге личне податке.</p>
    <textarea id="repdesc" aria-describedby="repprivacy" required minlength="5" maxlength="2000" placeholder="Детаљно и јасно објасни шта је тачно погрешно (нпр. која реч, који број или који одговор и зашто)."></textarea>
    <div class="hp" aria-hidden="true"><input id="repweb" tabindex="-1" autocomplete="off"></div>
    <p class="out" id="repout" aria-live="polite"></p>
    <div class="row"><button type="button" class="cancel" id="repcancel">Одустани</button><button type="submit" class="send" id="repsend">Пошаљи</button></div>
  </form>`;
  document.body.appendChild(dlg);
  const $ = (id) => dlg.querySelector('#' + id);
  let ctx = {}, sending = false;

  const open = (given) => {
    ctx = (given && given.quiz && given) || (window.reportCtx && window.reportCtx()) || { quiz: document.title };
    $('repctx').textContent = ctx.n ? `${ctx.quiz} · задатак ${ctx.n}: ${ctx.question || ''}` : (ctx.quiz || document.title);
    $('repdesc').value = ''; $('repcat').value = ''; $('repout').textContent = ''; $('repout').className = 'out';
    $('repsend').hidden = false; $('repcancel').textContent = 'Одустани';
    dlg.showModal(); $('repcat').focus();
  };
  $('repcancel').onclick = () => dlg.close();
  dlg.querySelector('form').onsubmit = async (e) => {
    e.preventDefault();
    if (sending) return;
    const description = $('repdesc').value.trim();
    const category = $('repcat').value;
    const out = $('repout');
    if (!category) { out.textContent = 'Изабери врсту проблема.'; out.className = 'out bad'; $('repcat').focus(); return; }
    if (description.length < 5) { out.textContent = 'Опиши проблем (бар неколико речи).'; out.className = 'out bad'; $('repdesc').focus(); return; }
    // aria-disabled umesto disabled: fokus ostaje na „Пошаљи“ dok se salje
    sending = true; $('repsend').setAttribute('aria-disabled', 'true'); out.textContent = 'Шаљем…'; out.className = 'out';
    try {
      const r = await fetch(ENDPOINT, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: location.origin + location.pathname, quiz: ctx.quiz || document.title, n: ctx.n || null, question: ctx.question || '', category, description, website: $('repweb').value }),
      });
      if (r.status === 429) throw new Error('rate');
      if (!r.ok) throw new Error('http');
      out.textContent = 'Хвала! Пријава је послата.'; out.className = 'out ok';
      $('repsend').hidden = true; $('repcancel').textContent = 'Затвори'; $('repcancel').focus();
    } catch (err) {
      out.textContent = err.message === 'rate' ? 'Превише пријава заредом. Покушај поново за минут.' : 'Пријава није послата. Покушај поново мало касније.';
      out.className = 'out bad'; $('repsend').focus();
    } finally {
      sending = false; $('repsend').removeAttribute('aria-disabled');
    }
  };

  window.openReport = open;
  if (document.querySelector('[data-report-inline]')) return;
  const mk = () => { const b = document.createElement('button'); b.type = 'button'; b.className = 'repbtn';
    b.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>Пријави грешку';
    b.onclick = () => open(); return b; };
  const slots = document.querySelectorAll('[data-report-slot]');
  if (slots.length) slots.forEach((s) => s.appendChild(mk()));
  else { const p = document.createElement('p'); p.className = 'repbar'; p.appendChild(mk()); (document.querySelector('.wrap') || document.body).appendChild(p); }
})();
