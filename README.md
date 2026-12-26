# Kvizovi

Interaktivne verzije testova za učenike: https://mariajemaria.github.io/kvizovi/

## Izvor sadržaja

**Sadržaj ovih testova nije moj.** Zadaci, odgovori i slike su sa takmičenja „Mislisha“ Matematičkog društva „Arhimedes“ iz Beograda ([arhimedes.rs](https://www.arhimedes.rs/)): za 1–4. razred iz zbirke zadataka Društva, a za 5–8. razred (2008–2017) iz testova objavljenih na [zadaci.net](https://zadaci.net/mislisa-takmicenje-zadaci/). U ovom repou je samo drugačiji izgled testova.

Tačni odgovori su iz zvaničnih tabela u zbirkama (gde tabele nema, iz rešenja u zbirci), a za 5–8. razred iz zvaničnih tabela tačnih odgovora koje je Društvo objavilo za svaku godinu na arhimedes.rs.

Sajt je nekomercijalan: autor od njega ništa ne zarađuje (nema reklama ni naplate) i ne polaže nikakva prava na zadatke, rešenja i slike, koja pripadaju Matematičkom društvu „Arhimedes“. Ako nosilac prava želi da se nešto izmeni ili ukloni, dovoljno je da se javi (dugme „Пријави грешку“ na sajtu ili issue u ovom repou) i to će biti urađeno.

## Pravljenje stranica

Svaki test je `mislisa-<razred>/<godina>/data.json` (+ `img/`). Stranica testa se pravi iz šablona `tools/quiz_template.html`:

```
python3 tools/make_quiz.py <razred> <godina> [<godina> ...]
python3 tools/make_index.py
```

Zapis u `data.json`: `{"q": tekst, "img": "img/qN.jpg" ili null, "a": [5 odgovora], "c": indeks tačnog (ili lista, ako se priznaje više), "pts": 3/4/5}`. Uz svaku sliku upisuje se i `"alt"` na srpskom. Opis za čitač ekrana prenosi podatke potrebne za rešavanje, uključujući brojeve, položaje i oznake ponuđenih odgovora. Dostupan je na dugmetu za uvećanje i uz uvećanu sliku.

- **Formule (5–8. razred):** sve u jednom redu. Eksponenti i indeksi se pišu Unicode znakovima (x², 2¹⁰, A₁), a stranica ih prikazuje kao pravi eksponent/indeks u fontu sajta; čitač ekrana „10²⁰¹⁶“ čita kao „10 на 2016“. Razlomci su `a/b` sa zagradama gde treba, koren `√(a+b)`. Izraz koji ne može jasno u jedan red (veliki razlomak na razlomak, račun „ispod crte“) ide na sliku. Dug izraz bez razmaka se prelama tek kad ne staje, pa razmak oko `/` daje lepše mesto za prelom.
- **Odgovori koji su samo slovo:** ako su odgovori oznake na slici (`"A"`, `"B"`…, svako svoje slovo), pločica pokazuje samo slovo. Ako su slova sadržaj odgovora (npr. „J, H, C, G, E“ sa kartica), prikazuju se uz oznaku.
- **Kad se priznaje svaki odgovor** (`c` = svih pet, jer među ponuđenima nema tačnog), poruka to kaže i upućuje na napomene.
- **Nepotpuni testovi** (nedostaju zadaci u izvoru) upisuju se u `PARTIAL` u `tools/quiz_info.py`, pa spisak i stranica pišu „Непотпун тест · N од 25 задатака“.

Izvorni PDF-ovi nisu u repou. Za 5–8. razred to su testovi sa zadaci.net (2008. ima i rešenja, ostale godine su skenovi bez odgovora) i tabele tačnih odgovora sa arhive sajta Arhimedesa (old.arhimedes.rs, za svaku godinu „Табеле са тачним одговорима“, OŠ).

## Napomene o zadacima

Sve odluke gde sajt odstupa od izvora, zbirke ili testa (izostavljeni zadaci, više tačnih odgovora, greške u zbirci, precrtane slike) upisuju se u `tools/napomene.json`. Iz tog fajla `make_index.py` pravi stranicu `napomene/`, a `make_quiz.py` dodaje link ka napomenama na svaki test. Pri sledećem review-u, prvo pogledati taj fajl.

## Prijava grešaka

Dugme „Пријави грешку“ šalje prijavu Cloudflare Workeru (`report-worker/`), koji otvara issue sa oznakom `prijava`. Adresa Workera se upisuje u `ENDPOINT` u `report.js`.

## Napredak

Odgovori se čuvaju samo u browseru (`localStorage`), po kvizu, pod ključem `kvizovi:mislisa-<razred>/<godina>` (`{n, picks, ok, pts, max}`: broj zadataka, izabrani odgovori, broj tačnih, osvojeni i ukupni bodovi). Ako je čuvanje blokirano, odgovori ostaju u memoriji dok je stranica otvorena ili dok je pregledač čuva u kešu za povratak. Posle novog učitavanja se gube. Sve je u `progress.js`. Kviz upisuje posle svakog „Провери“, a briše preko linka „Обриши одговоре и почни поново“ (poruka „Настављаш где си стао“) ili dugmeta „Почни поново“ na ekranu rezultata, uz potvrdu u dijalogu. Spiskovi dodaju red sa stanjem (Настави / Завршен) na kartice sa `data-quiz` / `data-quizzes` (to upisuje `make_index.py`). Ako se promeni broj zadataka u kvizu, sačuvani odgovori tog kviza se odbacuju; spisak nikad ne briše zapis.


Stranica `napredak/` („Моји резултати“, pravi je `make_index.py`) iz istih zapisa pokazuje procenat osvojenih bodova na završenim testovima: ukupno, po razredu i po testu. Rezultati se osvežavaju i pri povratku iz keša i posle promene u drugom tabu. Do nje vode samo mali linkovi u podnožju spiskova i na ekranu rezultata.

## Testovi

Potrebni su Node (18 ili noviji) i Google Chrome instaliran na računaru. Testovi koriste taj Chrome (`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`; druga putanja preko promenljive `CHROME`) i ništa ne preuzimaju. `package.json` je tu samo zbog testova: sajt nema build.

```
npm install
npm test             # unit testovi (tools/*.test.js) + testovi u browseru, oko minut
npm run test:full    # isto + duge provere svih zadataka, još oko minut i po
npm run test:e2e     # samo testovi u browseru
node tools/e2e/run.js report layout   # samo neke grupe; --headed prikazuje prozor
```

Testovi sami pokreću mali server (`tools/e2e/server.js`) koji sajt služi na `http://127.0.0.1:<port>/kvizovi/`, kao GitHub Pages, i gase ga na kraju. Ispis je po grupama; na kraju je jedan red sa zbirom, a ako bilo šta ne prođe, komanda se završava greškom.

Šta se proverava (`tools/e2e/suites/`):

- **safety**: da se prijava greške nikad ne šalje (vidi ispod). Ide prva; ako ne prođe, ostalo se ne pokreće.
- **quiz**: izbor pločice (radio), „Провери“ isključeno uz „Прво изабери одговор“, poruke „Није тачно. Тачан одговор је …“ / „Браво, тачно!“, oznake ✓/✗, dugme za sledeći zadatak, fokus, „Иди на задатак“, rad samo tastaturom, izbor pločice ništa ne pomera.
- **progress**: čuvanje `{n, picks, ok, pts, max}`, nastavak i poruka „Настављаш где си стао…“, brisanje uz potvrdu, ekran rezultata i povratak sa zadatka na rezultat, pogrešan `#broj`, pokvaren ili zastareo zapis, blokiran `localStorage`, dva taba.
- **lists**: red sa stanjem na karticama („Настави“, „✓ Завршен“, „Започето … · завршено …“), prelamanje na 320/360/390/768px, prvi red kartice, osvežavanje posle „nazad“.
- **report**: forma za prijavu (otvaranje, provera polja, poruke i fokus posle slanja i greške).
- **layout**: kratki odgovori sa slovom pored, pet u redu / jedna kolona, slova u 1. razredu, brojač „★ N / 25“ na telefonu, manji font za pitanja duža od 7 redova, zvezdice na ekranu rezultata.
- **a11y**: axe-core (WCAG 2.2 AA i best practice) u svim glavnim stanjima, u obe teme, plus `lang`, `main`, naslovi i imena dijaloga.
- **full** (samo `npm run test:full`): svi zadaci sa kratkim odgovorima na pet širina, pravilo za duga pitanja na mnogo zadataka, svaki zadatak svakog kviza (i slike).

**Prijava greške se u testovima nikad ne šalje.** Worker za prijave je pravi i otvara issue na GitHubu, zato `tools/e2e/net.js` u svakom browser kontekstu presreće sve zahteve ka adresama koje nisu lokalne: Worker dobija lažni odgovor (204 / 200 / 429 / 500, kako test traži), a sve ostalo se odbija. Svaki zahtev koji ne prođe kroz presretanje se broji i obara ceo test, a Chrome je pokrenut tako da ne može da pronađe nijednu adresu osim lokalne. Novi testovi otvaraju stranice samo preko `t.page()` / `t.context()`, koji to uvek uključuju.
