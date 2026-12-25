"""Pravi pocetnu stranicu (index.html) i stranice razreda (mislisa-N/index.html)
iz foldera mislisa-N/<godina>/data.json. Pokreni posle dodavanja nove godine:
    python3 tools/make_index.py
"""
import json, pathlib, re

root = pathlib.Path(__file__).resolve().parent.parent
GRADES = {
    '1': {'name': '1. разред', 'kind': 'Логичко мишљење', 'unit': 'питања'},
    '3': {'name': '3. разред', 'kind': 'Математичко такмичење', 'unit': 'задатака'},
}
SRC = ('<p class="src">Садржај тестова није мој. Тест за 1. разред је преузет са сајта '
       '<a href="https://provereznanja.rs/">provereznanja.rs</a>, а задаци са такмичења „Мислиша“ за 3. разред '
       'из збирке Математичког друштва „Архимедес“ из Београда (<a href="https://www.arhimedes.rs/">arhimedes.rs</a>). '
       'Сваки тест наводи свој извор. Овде је само другачији изглед.</p>')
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
            out.append((d.name, len(json.loads(f.read_text(encoding='utf-8')))))
    return out


def card(g, year, n, prefix):
    G = GRADES[g]
    return (f'    <a class="t" href="{prefix}{year}/">\n'
            f'      <span class="ic">{year[2:]}</span>\n'
            f'      <span><h2>„Мислиша“ {year}</h2><p>{G["kind"]} · {G["name"]} · {n} {G["unit"]}</p></span>\n'
            f'      <span class="go">→</span>\n'
            f'    </a>\n')


def write(path, title, body, up):
    h = head.replace('href="fonts/fonts.css"', f'href="{up}fonts/fonts.css"')
    h = re.sub(r'<title>.*?</title>', f'<title>{title}</title>', h, count=1)
    path.write_text(h + '<div class="wrap">\n' + body + '  ' + SRC + '\n  <p class="repbar" data-report-slot></p>\n</div>\n' + f'<script src="{up}report.js" defer></script>\n' + '</body>\n</html>\n', encoding='utf-8')


# root
body = '  <h1>Квизови</h1>\n  <p class="sub">Тестови за ученике. Изабери један и почни.</p>\n'
for g, G in GRADES.items():
    qs = quizzes(g)
    if not qs:
        continue
    body += f'  <h2 class="gr" id="mislisa-{g}"><a href="mislisa-{g}/">{G["name"]}</a></h2>\n  <div class="list">\n'
    body += ''.join(card(g, y, n, f'mislisa-{g}/') for y, n in qs) + '  </div>\n'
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
