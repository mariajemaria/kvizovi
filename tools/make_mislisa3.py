"""Pravi stranicu kviza mislisa-3/<godina>/index.html od sablona mislisa-1/2021/index.html.
Upotreba: python3 tools/make_mislisa3.py 2022 2023 2024
Svaki folder mora vec da ima data.json (i img/ ako ima slika)."""
import json, sys, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
base = (root / 'mislisa-1' / '2021' / 'index.html').read_text(encoding='utf-8')

def rep(s, old, new):
    assert old in s, old[:60]
    return s.replace(old, new, 1)

for year in sys.argv[1:]:
    d = root / 'mislisa-3' / year
    n = len(json.loads((d / 'data.json').read_text(encoding='utf-8')))
    s = base
    s = rep(s, '<title>Мислиша за прваке</title>', f'<title>Мислиша {year}, 3. разред</title>')
    s = rep(s, '<a href="../">1. разред</a><span>›</span>2021</nav>', f'<a href="../">3. разред</a><span>›</span>{year}</nav>')
    s = rep(s, '<h1>„Мислиша“ за прваке</h1>', f'<h1>„Мислиша“ {year}</h1>')
    s = rep(s, '<p class="sub">Тест логичког мишљења · 12 питања</p>', f'<p class="sub">Математичко такмичење · 3. разред · {n} задатака · 100 бодова</p>')
    s = rep(s, s[s.index('<p class="note">'):s.index('</p>', s.index('<p class="note">'))+4],
        '<p class="note">Задаци и слике нису моји: преузети су из збирке задатака са такмичења „Мислиша“ '
        'Математичког друштва „Архимедес“ из Београда (<a href="https://www.arhimedes.rs/">arhimedes.rs</a>). '
        'Тачни одговори су из њихових званичних табела. Овде је само другачији изглед теста.</p>')
    s = rep(s, "const L='АБВГД';", "const L='ABCDE';\nconst bod=p=>p+' '+(p<5?'бода':'бодова');")
    s = rep(s, '<span class="num">Питање ${i+1} од ${Q.length}</span>', '<span class="num">Задатак ${i+1} од ${Q.length} · ${bod(q.pts)}</span>')
    s = rep(s, '<span class="k">${L[k]}</span><span>${esc(a.trim())}</span>', '<span class="k">${L[k]}</span>${a.trim()===L[k]?\'\':`<span>${esc(a.trim())}</span>`}')
    s = rep(s, "const n=picks.filter((p,k)=>p===Q[k].c).length,t=Q.length;",
        "const n=picks.filter((p,k)=>p===Q[k].c).length,t=Q.length,P=Q.reduce((s,q,k)=>s+(picks[k]===q.c?q.pts:0),0),T=Q.reduce((s,q)=>s+q.pts,0);")
    s = rep(s, "const h=n===t?'Савршено! Прави си Мислиша!':n>=9?'Одлично мислиш!':n>=6?'Добро је, може и боље!':'Покушај поново, успећеш!';",
        "const h=P===T?'Савршено! Прави си Мислиша!':P>=T*.75?'Одлично мислиш!':P>=T*.5?'Добро је, може и боље!':'Покушај поново, успећеш!';")
    s = rep(s, '<div class="big">${n}<small> / ${t}</small></div>', '<div class="big">${P}<small> / ${T}</small></div><p class="sub">бодова · тачно ${n} од ${t} задатака</p>')
    s = rep(s, 'Твој одговор: ${esc(q.a[picks[k]].trim())}', 'Твој одговор: ${L[picks[k]]}${q.a[picks[k]].trim()===L[picks[k]]?\'\':\' (\'+esc(q.a[picks[k]].trim())+\')\'}')
    s = rep(s, 'Тачно: ${esc(q.a[q.c].trim())}', 'Тачно: ${L[q.c]}${q.a[q.c].trim()===L[q.c]?\'\':\' (\'+esc(q.a[q.c].trim())+\')\'}')
    s = rep(s, '<div class="opts">${q.a.map(', '<div class="opts${q.a.every((a,k)=>a.trim()===L[k])?\' letters\':\'\'}">${q.a.map(')
    s = rep(s, '.opt .k{', '.opts.letters{grid-template-columns:repeat(5,minmax(0,1fr))}\n.opts.letters .opt{justify-content:center;padding:10px 4px}\n.opts.letters .k{width:40px;height:40px;font-size:18px}\n.opt .k{')
    (d / 'index.html').write_text(s, encoding='utf-8')
    print('ok', d.relative_to(root), n)
