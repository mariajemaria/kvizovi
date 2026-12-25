# Kvizovi

Interaktivne verzije testova za učenike: https://mariajemaria.github.io/kvizovi/

## Izvor sadržaja

**Sadržaj ovih testova nije moj.** Zadaci, odgovori i slike preuzeti su iz zbirke zadataka sa takmičenja „Mislisha“ Matematičkog društva „Arhimedes“ iz Beograda ([arhimedes.rs](https://www.arhimedes.rs/)), za 1–4. razred. U ovom repou je samo drugačiji izgled testova.

Tačni odgovori su iz zvaničnih tabela u zbirkama (gde tabele nema, iz rešenja u zbirci).

## Pravljenje stranica

Svaki test je `mislisa-<razred>/<godina>/data.json` (+ `img/`). Stranica testa se pravi iz šablona `tools/quiz_template.html`:

```
python3 tools/make_quiz.py <razred> <godina> [<godina> ...]
python3 tools/make_index.py
```

## Prijava grešaka

Dugme „Пријави грешку“ šalje prijavu Cloudflare Workeru (`report-worker/`), koji otvara issue sa oznakom `prijava`. Adresa Workera se upisuje u `ENDPOINT` u `report.js`.
