"""Pravi pocetnu stranicu (index.html) i stranice razreda (mislisa-N/index.html)
iz foldera mislisa-N/<godina>/data.json. Pokreni posle dodavanja nove godine:
    python3 tools/make_index.py
"""
import json, pathlib, re
from quiz_info import quiz_info

root = pathlib.Path(__file__).resolve().parent.parent
GRADES = {g: {'name': f'{g}. разред'} for g in '1234'}
SRC = ('<p class="src">Садржај тестова није мој. Задаци су са такмичења „Мислиша“ '
       'из збирке Математичког друштва „Архимедес“ из Београда (<a href="https://www.arhimedes.rs/">arhimedes.rs</a>). '
       'Циљ овог сајта је да деци олакша решавање задатака, како не би морала да их читају из старих скенираних PDF докумената.</p>')
CRUMB_CSS = ('.crumbs{font-weight:700;font-size:15px;color:var(--soft);margin:0 60px 10px 0}\n'
             '.crumbs a{color:var(--ink);text-decoration-thickness:2px;text-underline-offset:3px}\n'
             '.crumbs span{margin:0 6px}\n'
             '.gr a{color:inherit;text-decoration:none}\n.gr a:hover{text-decoration:underline}\n')

page = (root / 'index.html').read_text(encoding='utf-8')
head = page[:page.index('<div class="wrap">')]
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
    summary, _ = quiz_info(g, year, n)
    return (f'    <a class="t" href="{prefix}{year}/">\n'
            f'      <span class="ic">{year[2:]}</span>\n'
            f'      <span><h2>„Мислиша“ {year}</h2><p>{summary}</p></span>\n'
            f'      <span class="go">→</span>\n'
            f'    </a>\n')


def write(path, title, body, up):
    h = head.replace('href="fonts/fonts.css"', f'href="{up}fonts/fonts.css"')
    h = re.sub(r'<title>.*?</title>', f'<title>{title}</title>', h, count=1)
    path.write_text(h + '<div class="wrap">\n' + body + '  ' + SRC + '\n  <p class="repbar" data-report-slot></p>\n</div>\n' + f'<script src="{up}report.js" defer></script>\n' + '</body>\n</html>\n', encoding='utf-8')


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
    body += (f'    <a class="t" href="mislisa-{g}/">\n'
             f'      <span class="ic">{g}.</span>\n'
             f'      <span><h2>„Мислиша“ · {G["name"]}</h2><p>{cnt} {word} · {span}</p></span>\n'
             f'      <span class="go">→</span>\n'
             f'    </a>\n')
body += '  </div>\n'
write(root / 'index.html', 'Квизови', body, '')

# grade pages
for g, G in GRADES.items():
    qs = quizzes(g)
    if not qs:
        continue
    body = (f'  <nav class="crumbs" aria-label="Путања"><a href="../">Квизови</a><span>›</span>{G["name"]}</nav>\n'
            f'  <h1>„Мислиша“ · {G["name"]}</h1>\n  <p class="sub">Изабери годину.</p>\n  <div class="list">\n')
    body += ''.join(card(g, y, n, '') for y, n in qs) + '  </div>\n'
    write(root / f'mislisa-{g}' / 'index.html', f'Мислиша · {G["name"]}', body, '../')
    print('ok', f'mislisa-{g}', [y for y, _ in qs])
