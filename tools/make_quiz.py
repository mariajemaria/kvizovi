"""Pravi stranicu kviza mislisa-<razred>/<godina>/index.html od sablona tools/quiz_template.html.
Upotreba: python3 tools/make_quiz.py <razred> <godina> [<godina> ...]   npr. python3 tools/make_quiz.py 3 2022 2023
Svaki folder mora vec da ima data.json (i img/ ako ima slika)."""
import json, sys, pathlib
from quiz_info import quiz_info
root = pathlib.Path(__file__).resolve().parent.parent
base = (root / 'tools' / 'quiz_template.html').read_text(encoding='utf-8')
NOTES = json.loads((root / 'tools' / 'napomene.json').read_text(encoding='utf-8'))['kvizovi']

def rep(s, old, new):
    assert old in s, old[:60]
    return s.replace(old, new, 1)

grade = sys.argv[1]
LET = 'АБВГД' if grade == '1' else 'ABCDE'
# 5-8. razred: testovi sa zadaci.net (nema zbirke kao za 1-4)
SRC_58 = 'из теста објављеног на <a href="https://zadaci.net/mislisa-takmicenje-zadaci/">zadaci.net</a>, '
for year in sys.argv[2:]:
    d = root / f'mislisa-{grade}' / year
    data = json.loads((d / 'data.json').read_text(encoding='utf-8'))
    n = len(data); total = sum(q['pts'] for q in data)
    s = base
    s = rep(s, '<title>Мислиша за прваке</title>', f'<title>Мислиша {year}, {grade}.&nbsp;разред</title>')
    s = rep(s, '<a href="../">1. разред</a><span aria-hidden="true">›</span>2021</nav>', f'<a href="../">{grade}.&nbsp;разред</a><span aria-hidden="true">›</span>{year}</nav>')
    s = rep(s, '<h1>„Мислиша“ за прваке</h1>', f'<h1>„Мислиша“ {year}</h1>')
    summary, note = quiz_info(grade, year, n)
    subtitle = f'<p class="sub">{summary} · {total}&nbsp;бодова</p>'
    if note:
        subtitle += f'\n      <p class="sub">{note}</p>'
    s = rep(s, '<p class="sub">Тест логичког мишљења · 12 питања</p>', subtitle)
    s = rep(s, s[s.index('<p class="note">'):s.index('</p>', s.index('<p class="note">'))+4],
        '<p class="note">Задаци и слике нису моји: преузети су ' + (SRC_58 if int(grade) >= 5 else 'из збирке задатака ') + 'са такмичења „Мислиша“ '
        'Математичког друштва „Архимедес“ из Београда (<a href="https://www.arhimedes.rs/">arhimedes.rs</a>). '
        'Тачни одговори су из њихових званичних табела' + ('' if int(grade) >= 5 else ' и решења') + '. Циљ овог сајта је да деци олакша решавање задатака, како не би морала да их читају из старих скенираних PDF докумената. '
        'Сајт је некомерцијалан и аутор не полаже права на садржај. '
        + (f'<a href="../../napomene/#g{grade}-{year}">Напомене уз овај тест</a>.</p>' if f'{grade}/{year}' in NOTES
           else '<a href="../../napomene/">Напомене о задацима</a>.</p>'))
    s = rep(s, "const L='АБВГД';", f"const L='{LET}';\nconst bod=p=>p+'\\u00a0'+(p<5?'бода':'бодова');")
    s = rep(s, '<span class="num">Питање ${i+1} од ${Q.length}</span>', '<span class="num">Задатак ${i+1} од ${Q.length} · ${bod(q.pts)}</span>')
    s = rep(s, '<span class="k">${L[k]}</span><span>${fmt(a.trim())}</span>', '<span class="k">${L[k]}</span>${bare(q,k)?\'\':`<span>${fmt(a.trim())}</span>`}')
    s = rep(s, "const n=picks.filter((p,k)=>isOk(Q[k],p)).length,t=Q.length;",
        "const n=picks.filter((p,k)=>isOk(Q[k],p)).length,t=Q.length,P=Q.reduce((s,q,k)=>s+(isOk(q,picks[k])?q.pts:0),0),T=Q.reduce((s,q)=>s+q.pts,0);")
    s = rep(s, "const h=n===t?'Савршено! Прави си Мислиша!':n>=9?'Одлично мислиш!':n>=6?'Добро је, може и боље!':'Покушај поново, успећеш!';",
        "const h=P===T?'Савршено! Прави си Мислиша!':P>=T*.75?'Одлично мислиш!':P>=T*.5?'Браво, лепо си размишљао/ла!':'Браво што си пробао/ла све задатке! Ови су баш за мозгање.';")
    s = rep(s, '<div class="big">${n}<small> / ${t}</small></div>', '<div class="big">${P}<small> / ${T}</small></div><p class="sub">бодова · тачно ${n} од ${t} задатака</p>')
    # letters: odgovori su samo slova -> pet u jednom redu (na <=360px tri).
    # short: svi odgovori do 4 znaka -> slovo pored odgovora (kao u zbirci, „А 12“); pet u redu od 760px, uze jedan ispod drugog jedan ispod drugog.
    s = rep(s, 'class="opts">${q.a.map(', 'class="opts${q.a.every((a,k)=>a.trim()===L[k])?\' letters\':q.a.every(a=>a.trim().length<=4)?\' short\':\'\'}">${q.a.map(')
    s = rep(s, '.opt .k{', '.opts.letters{grid-template-columns:repeat(5,minmax(0,1fr))}\n'
            '.opts.letters .opt{justify-content:center;padding:10px 4px}\n.opts.letters .k{width:40px;height:40px;font-size:18px}\n'
            '@media(min-width:760px){.opts.short{grid-template-columns:repeat(5,minmax(0,1fr))}.opts.short .opt{justify-content:center;padding:12px 8px;gap:10px}}\n'
            '@media(max-width:360px){.opts.letters{grid-template-columns:repeat(3,minmax(0,1fr))}}\n.opt .k{')
    (d / 'index.html').write_text(s, encoding='utf-8')
    print('ok', d.relative_to(root), n)
