"""Pravi pocetnu stranicu (index.html) i stranice razreda (mislisa-N/index.html)
iz foldera mislisa-N/<godina>/data.json. Pokreni posle dodavanja nove godine:
    python3 tools/make_index.py
"""
import html, json, pathlib, re
from quiz_info import quiz_info

root = pathlib.Path(__file__).resolve().parent.parent
GRADES = {g: {'name': f'{g}.&nbsp;разред'} for g in '12345678'}
NOTES = json.loads((root / 'tools' / 'napomene.json').read_text(encoding='utf-8'))
SRC = ('<p class="src">Садржај тестова није мој. Задаци су са такмичења „Мислиша“ '
       'Математичког друштва „Архимедес“ из Београда (<a href="https://www.arhimedes.rs/">arhimedes.rs</a>): '
       'за 1–4. разред из збирке Друштва, а за 5–8. разред из тестова објављених на <a href="https://zadaci.net/mislisa-takmicenje-zadaci/">zadaci.net</a>, уз званичне табеле тачних одговора. '
       'Циљ овог сајта је да деци олакша решавање задатака, како не би морала да их читају из старих скенираних PDF докумената. '
       'Сајт је некомерцијалан: аутор од њега ништа не зарађује (нема реклама ни наплате) и не полаже никаква права на задатке, решења и слике. '
       'Ако носилац права жели да се нешто измени или уклони, довољно је да се јави преко дугмета „Пријави грешку“.</p>')
CRUMB_CSS = ('.crumbs{font-weight:700;font-size:15px;color:var(--soft);margin:0 60px 10px 0}\n'
             '.crumbs a{color:var(--ink);text-decoration-thickness:2px;text-underline-offset:3px}\n'
             '.crumbs span{margin:0 6px}\n'
             '.gr a{color:inherit;text-decoration:none}\n.gr a:hover{text-decoration:underline}\n')

page = (root / 'index.html').read_text(encoding='utf-8')
# glava (do omotaca .wrap) se kopira na sve spiskove; omotac je <main class="wrap"> (ranije <div>)
head = page[:re.search(r'<(main|div) class="wrap">', page).start()]
if '.crumbs{' not in head:
    head = head.replace('</style>', CRUMB_CSS + '</style>', 1)


def quizzes(g):
    out = []
    for d in sorted((root / f'mislisa-{g}').glob('[0-9][0-9][0-9][0-9]'), reverse=True):
        f = d / 'data.json'
        if f.exists():
            data = json.loads(f.read_text(encoding='utf-8'))
            out.append((d.name, len(data)))
    return out


def card(g, year, n, prefix):
    summary, _ = quiz_info(g, year, n, with_grade=False)
    return (f'    <a class="t" href="{prefix}{year}/" data-quiz="mislisa-{g}/{year}" data-n="{n}">\n'
            f'      <span class="ic" aria-hidden="true">{year[2:]}</span>\n'
            f'      <div><h2>„Мислиша“&nbsp;{year}</h2><p>{summary}</p></div>\n'
            f'      <span class="go" aria-hidden="true">→</span>\n'
            f'    </a>\n')


NOTES_CSS = ('.notes h2{font:800 26px/1.2 Rubik,system-ui,sans-serif;margin:30px 0 8px}\n'
             '.notes h3{font:800 19px/1.3 Rubik,system-ui,sans-serif;margin:20px 0 6px}\n'
             '.notes h3 a,.notes li a{color:var(--ink);text-decoration-thickness:2px;text-underline-offset:3px}\n'
             '.notes ul{margin:0;padding-left:22px}\n.notes li{margin:6px 0}\n'
             '.notes .gen{background:var(--paper);border:3px solid var(--edge);border-radius:18px;box-shadow:4px 4px 0 var(--edge);padding:14px 18px 14px 38px}\n'
             '.src a.nl{font-weight:800}\n')
# prelamanje: godina ne ostaje sama u redu, raspon godina u jednom komadu, naslovi uravnotezeni
MINE_CSS = ('.src.mine{margin-top:10px}\n.src.mine a{color:var(--soft);text-decoration-thickness:1.5px;text-underline-offset:3px}\n.src.mine a:hover{color:var(--ink)}\n')
WRAP_CSS = '.nw{white-space:nowrap}\nh1,.t h2{text-wrap:balance}\n'
SPOILER_CSS = ('.notes details{margin:4px 0 0}\n'
               '.notes summary{cursor:pointer;font-weight:800;color:var(--soft);width:fit-content}\n'
               '.notes summary:hover{color:var(--ink)}\n'
               '.notes summary:focus-visible{outline:3px solid var(--blue);outline-offset:2px;border-radius:6px}\n'
               '.notes details p{margin:4px 0 0}\n')


def write(path, title, body, up, notes_link=True, mine_link=True, css='', script=''):
    h = head.replace('href="fonts/fonts.css"', f'href="{up}fonts/fonts.css"')
    h = re.sub(r'<title>.*?</title>', f'<title>{title}</title>', h, count=1)
    if '.notes h2{' not in h:
        h = h.replace('</style>', NOTES_CSS + '</style>', 1)
    if '.notes details{' not in h:
        h = h.replace('</style>', SPOILER_CSS + '</style>', 1)
    if '.src.mine{' not in h:
        h = h.replace('</style>', MINE_CSS + '</style>', 1)
    if '.nw{' not in h:
        h = h.replace('</style>', WRAP_CSS + '</style>', 1)
    if css:
        h = h.replace('</style>', css + '</style>', 1)
    link = f'\n  <p class="src"><a class="nl" href="{up}napomene/">Напомене о задацима</a>: шта је и зашто урађено другачије него у збирци или тесту.</p>' if notes_link else ''
    # stranica napretka nije vazna: samo mali link u podnozju
    if mine_link:
        link += f'\n  <p class="src mine"><a href="{up}napredak/">Моји резултати</a></p>'
    path.write_text(h + '<main class="wrap">\n' + body + '  ' + SRC + link + '\n  <p class="repbar" data-report-slot></p>\n</main>\n' + f'<script src="{up}progress.js" defer></script>\n<script src="{up}report.js" defer></script>\n' + script + '</body>\n</html>\n', encoding='utf-8')


# root: one card per grade, linking to the grade page
body = '  <h1>Квизови</h1>\n  <p class="sub">Тестови за ученике. Изабери разред.</p>\n  <div class="list">\n'
for g, G in GRADES.items():
    qs = quizzes(g)
    if not qs:
        continue
    ys = sorted(y for y, _ in qs)
    span = ys[0] if len(ys) == 1 else f'{ys[0]}–{ys[-1]}'
    cnt = len(qs)
    word = 'тест' if cnt % 10 == 1 and cnt % 100 != 11 else ('теста' if cnt % 10 in (2, 3, 4) and cnt % 100 not in (12, 13, 14) else 'тестова')
    ids = ' '.join(f'mislisa-{g}/{y}:{n}' for y, n in qs)
    body += (f'    <a class="t" href="mislisa-{g}/" data-quizzes="{ids}">\n'
             f'      <span class="ic" aria-hidden="true">{g}.</span>\n'
             f'      <div><h2>„Мислиша“&nbsp;· {G["name"]}</h2><p>{cnt}&nbsp;{word} · <span class="nw">{span}</span></p></div>\n'
             f'      <span class="go" aria-hidden="true">→</span>\n'
             f'    </a>\n')
body += '  </div>\n'
write(root / 'index.html', 'Квизови', body, '')

# grade pages
for g, G in GRADES.items():
    qs = quizzes(g)
    if not qs:
        continue
    body = (f'  <nav class="crumbs" aria-label="Путања"><a href="../">Квизови</a><span aria-hidden="true">›</span>{G["name"]}</nav>\n'
            f'  <h1>„Мислиша“&nbsp;· {G["name"]}</h1>\n  <p class="sub">Изабери годину.</p>\n  <div class="list">\n')
    body += ''.join(card(g, y, n, '') for y, n in qs) + '  </div>\n'
    write(root / f'mislisa-{g}' / 'index.html', f'Мислиша · {G["name"]}', body, '../')
    print('ok', f'mislisa-{g}', [y for y, _ in qs])


# notes page: decisions about tasks (tools/napomene.json)
def task_link(g, y, n):
    return f'<a href="../mislisa-{g}/{y}/#{n}">Задатак {n}</a>: ' if n else ''


body = ('  <nav class="crumbs" aria-label="Путања"><a href="../">Квизови</a><span aria-hidden="true">›</span>Напомене</nav>\n'
        '  <h1>Напомене о задацима</h1>\n  <p class="sub">Шта је и зашто урађено другачије него у збирци или тесту.</p>\n'
        '  <div class="notes">\n  <ul class="gen">\n'
        + ''.join(f'    <li>{html.escape(t)}</li>\n' for t in NOTES['opste']) + '  </ul>\n')
by_grade = {}
for key in sorted(NOTES['kvizovi'], key=lambda k: (k.split('/')[0], k.split('/')[1])):
    by_grade.setdefault(key.split('/')[0], []).append(key)
for g, keys in by_grade.items():
    body += f'  <h2>{GRADES[g]["name"]}</h2>\n'
    for key in keys:
        y = key.split('/')[1]
        assert (root / f'mislisa-{g}' / y / 'data.json').exists(), key
        body += f'  <h3 id="g{g}-{y}"><a href="../mislisa-{g}/{y}/">„Мислиша“ {y}</a></h3>\n  <ul>\n'
        for e in NOTES['kvizovi'][key]:
            spoiler = (f'<details><summary>Образложење (открива решење)</summary><p>{html.escape(e["s"])}</p></details>'
                       if e.get('s') else '')
            body += f'    <li>{task_link(g, y, e.get("n"))}{html.escape(e["t"])}{spoiler}</li>\n'
        body += '  </ul>\n'
body += '  </div>\n'
(root / 'napomene').mkdir(exist_ok=True)
write(root / 'napomene' / 'index.html', 'Напомене о задацима', body, '../', notes_link=False, mine_link=False)
print('ok napomene', len(NOTES['kvizovi']))


# stranica napretka: poslednji rezultat svakog zavrsenog testa (iz progress.js / localStorage), procenat bodova
PROG_CSS = ('.box{background:var(--paper);border:3px solid var(--edge);border-radius:20px;box-shadow:5px 5px 0 var(--edge);background-image:linear-gradient(var(--grid) 1px,transparent 1px),linear-gradient(90deg,var(--grid) 1px,transparent 1px);background-size:24px 24px}\n'
            '.total{padding:20px 22px;text-align:center;margin-bottom:24px}\n.total p{margin:0;font-weight:700;color:var(--soft)}\n'
            '.total .big{font:800 clamp(60px,14vw,96px)/1 Rubik,sans-serif;margin:6px 0;color:var(--ink)}\n'
            '.pg>summary{list-style:none;display:flex;align-items:center;gap:16px;padding:18px 20px;cursor:pointer;border-radius:17px}\n'
            '.pg>summary::-webkit-details-marker{display:none}\n.pg>summary:focus-visible{outline:3px solid var(--blue);outline-offset:4px}\n'
            '.pg h2{font:800 22px/1.2 Rubik,sans-serif;margin:0}\n.pg summary p{margin:2px 0 0;color:var(--soft);font-weight:700;font-size:15px}\n'
            '.pct{margin-left:auto;flex:none;font:800 26px Rubik,sans-serif;white-space:nowrap}\n.pct.none{color:var(--soft)}\n'
            '.chev{flex:none;width:22px;height:22px;color:var(--blue)}\n.pg[open] .chev{transform:rotate(90deg)}\n'
            '.rows{list-style:none;margin:0;padding:0 16px 16px;display:grid;gap:8px}\n'
            '.row{display:grid;grid-template-columns:3.2em 1fr auto;align-items:center;gap:6px 14px;text-decoration:none;color:var(--ink);background:var(--paper);border:2px solid var(--ctl);border-radius:12px;padding:8px 14px;min-height:52px}\n'
            '.row:hover{background:var(--grid)}\n.row:focus-visible{outline:3px solid var(--blue);outline-offset:2px}\n'
            '.row .y{font:800 18px Rubik,sans-serif}\n.row .v{text-align:right;font-weight:800;white-space:nowrap}\n'
            '.row .v small{display:block;font-weight:700;font-size:13px;color:var(--soft)}\n'
            '.row .bar{height:12px;border:2px solid var(--ctl);border-radius:99px;overflow:hidden}\n.row .bar b{display:block;height:100%;background:var(--blue)}\n'
            '.row.todo .y,.row.todo .s{color:var(--soft)}\n.row .s{font-weight:700;font-size:15px}\n.row .go2{color:var(--blue);font-family:Rubik,sans-serif}\n'
            '@media(max-width:420px){.pg .ic{display:none}}\n')
CHEV = '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>'
body = ('  <nav class="crumbs" aria-label="Путања"><a href="../">Квизови</a><span aria-hidden="true">›</span>Моји резултати</nav>\n'
        '  <h1>Моји резултати</h1>\n'
        '  <p class="sub">Проценат освојених бодова на завршеним тестовима, по последњем решавању. Кликни на разред да видиш тестове, а на тест да га урадиш поново.</p>\n'
        '  <div class="box total" id="total"><p>Укупан успех</p><div class="big" id="tpct">—</div><p id="tsub">Још нема завршених тестова.</p></div>\n'
        '  <div class="list">\n')
for g, G in GRADES.items():
    qs = quizzes(g)
    if not qs:
        continue
    body += (f'    <details class="box pg" data-g="{g}"><summary><span class="ic" aria-hidden="true">{g}.</span>'
             f'<div><h2>{G["name"]}</h2><p class="gs">{len(qs)}&nbsp;{"тест" if len(qs) % 10 == 1 and len(qs) % 100 != 11 else ("теста" if len(qs) % 10 in (2, 3, 4) and len(qs) % 100 not in (12, 13, 14) else "тестова")}</p></div>'
             f'<span class="pct none">—</span>{CHEV}</summary>\n      <ul class="rows">\n')
    for y, n in qs:
        body += (f'        <li><a class="row todo" href="../mislisa-{g}/{y}/" data-id="mislisa-{g}/{y}" data-cnt="{n}">'
                 f'<span class="y">{y}</span><span class="s">није урађен</span><span class="v go2">Уради <span aria-hidden="true">→</span></span></a></li>\n')
    body += '      </ul>\n    </details>\n'
body += '  </div>\n  <p class="src">Резултати се чувају само у овом прегледачу, на овом уређају.</p>\n'
SCRIPT = r"""<script>
// Popunjava procente iz progress.js (Progress.summary): samo zavrseni testovi ulaze u procenat.
document.addEventListener('DOMContentLoaded',()=>{
  const P=window.Progress;if(!P)return;
  const pc=(p,m)=>Math.round(p/m*100)+'%';
  const od=(n,a,b)=>(n%10===1&&n%100!==11)||([2,3,4].includes(n%10)&&![12,13,14].includes(n%100))?a:b;
  const total=document.getElementById('tsub'), empty=total.textContent;
  const initial=new Map([...document.querySelectorAll('.pg .row')].map(r=>[r,r.innerHTML]));
  function refresh(){
    let TP=0,TM=0,TN=0,ALL=0;
    document.querySelectorAll('.pg').forEach(g=>{
      let gp=0,gm=0,gn=0;const rows=g.querySelectorAll('.row');
      rows.forEach(r=>{
        const n=+r.dataset.cnt,s=P.summary(r.dataset.id,n);
        r.classList.toggle('todo',!s);
        if(!s){r.innerHTML=initial.get(r);return}
        const year=r.querySelector('.y').textContent;
        if(s.done>=n){gp+=s.pts;gm+=s.max;gn++;
          r.innerHTML=`<span class="y">${year}</span><span class="bar" aria-hidden="true"><b style="width:${s.pts/s.max*100}%"></b></span><span class="v">${pc(s.pts,s.max)}<small>${s.pts} од ${s.max} ${od(s.max,'бода','бодова')}</small></span>`;
        }else r.innerHTML=`<span class="y">${year}</span><span class="s">урађено ${s.done} од ${n}</span><span class="v go2">Настави <span aria-hidden="true">→</span></span>`;
      });
      ALL+=rows.length;
      g.querySelector('.gs').textContent=`завршено ${gn} од ${rows.length} ${od(rows.length,'теста','тестова')}`;
      const e=g.querySelector('.pct');
      e.textContent=gn?pc(gp,gm):'—';e.classList.toggle('none',!gn);
      TP+=gp;TM+=gm;TN+=gn;
    });
    document.getElementById('tpct').textContent=TN?pc(TP,TM):'—';
    total.textContent=TN?`завршено ${TN} од ${ALL} ${od(ALL,'теста','тестова')} · ${TP} од ${TM} ${od(TM,'бода','бодова')}`:empty;
  }
  refresh();
  window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
  window.addEventListener('storage',e=>{if(e.key===null||e.key.startsWith(P.key('')))refresh()});
});
</script>
"""
(root / 'napredak').mkdir(exist_ok=True)
write(root / 'napredak' / 'index.html', 'Моји резултати', body, '../', mine_link=False, css=PROG_CSS, script=SCRIPT)
print('ok napredak')
