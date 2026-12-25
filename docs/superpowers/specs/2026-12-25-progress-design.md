# Čuvanje napretka u kvizovima

## Zašto

Dete treba da može da zatvori kviz i kasnije nastavi, i da se takmiči samo sa sobom: da vidi koliko je rešilo po kvizu i za ceo razred. Kasnije (nije deo ovog posla) dolazi stranica ukupnog napretka.

## Ciljevi

- Odgovori se čuvaju u `localStorage`, po kvizu, i vraćaju se pri povratku.
- Reset po kvizu briše sve za taj kviz (odgovore i rezultat).
- Spisak godina u razredu pokazuje stanje svakog kviza; početna pokazuje zbir po razredu.

## Nije cilj

- Pamćenje najboljeg rezultata ili istorije pokušaja: čuva se samo trenutni pokušaj.
- Stranica ukupnog napretka (kasnije, čita iz istog modula).
- Sinhronizacija između uređaja.

## Ograničenja

- Statičan sajt (GitHub Pages); stranice se generišu iz `tools/quiz_template.html` (`make_quiz.py`) i `tools/make_index.py`.
- Bez `localStorage` (privatni prozor, blokiran storage) sve radi kao do sada, samo bez pamćenja. Svako čitanje/pisanje je u try/catch.

## Pristupi

1. **Zajednički `progress.js`** (kao `report.js`), koji uključuju sve stranice; kviz upisuje, spiskovi čitaju. **Izabrano**: logika na jednom mestu, buduća stranica ukupnog napretka koristi isti modul.
2. Kod direktno u šablonu i u `make_index.py`: ista logika na dva (kasnije tri) mesta.
3. Spisak sam računa rezultat učitavanjem `data.json` svakog kviza: 60+ zahteva na početnoj.

## Dizajn

- **Ključ:** `kvizovi:mislisa-<razred>/<godina>` → `{n, picks, ok}` (broj pitanja, izabrani odgovori po indeksu, broj tačnih). Upisuje se posle svakog odgovora.
- **Povratak na kviz:** vraćaju se odgovori, zvezdice i napredak; kviz se otvara na prvom neurađenom zadatku (osim ako adresa ima `#broj`), a ako je sve urađeno, na ekranu rezultata. Ako se `n` razlikuje od broja pitanja ili je neki odgovor van opsega, sačuvano se odbacuje. `ok` se pri učitavanju ponovo računa iz `data.json`, pa ispravka tačnog odgovora sama osveži rezultat (na spisku posle sledećeg otvaranja kviza).
- **Reset:** dugme „Почни испочетка“ ispod kviza, vidljivo samo kad postoji bar jedan odgovor; traži potvrdu (`confirm`). „Уради тест поново“ na ekranu rezultata radi isto (sa istom potvrdom).
- **Spisak razreda:** na kartici kviza red `★ 9 тачно · урађено 11/14`; neurađen kviz nema taj red.
- **Početna:** na kartici razreda `★ 34 тачно од 90 · започето 4 од 6 тестова`; bez započetih testova nema tog reda.
- **Generisanje:** `make_index.py` upisuje u kartice ključ kviza i broj pitanja (data atributi); `progress.js` popunjava redove. Sve stranice se ponovo generišu.

## Odluke ostavljene graditelju / moje odluke

- Potvrda reseta je obični `confirm` browsera, ne stilizovani dijalog.
- Napredak se ne prikazuje na stranici napomena.
- Tačan izgled reda sa napretkom na karticama (u stilu postojećih kartica).

## Izmene posle pregleda (kod + UX), odobreno 2026-12-25

- **Reset:** nema ga više u redu sa „Пријави грешку“. Kad se test otvori sa vraćenim odgovorima (i nije završen), iznad kartice stoji poruka „Настављаш где си стао: урађено 5 од 14.“ (+ da se pamti samo na ovom uređaju) sa linkom „Обриши одговоре и почни поново“; poruka nestaje posle sledećeg odgovora.
- **Potvrda:** stilizovan dijalog umesto `confirm`: „Почни поново?“, „Обрисаћеш све одговоре (урађено: 5 од 14). То не може да се врати.“, dugmad „Не, настави“ (fokusirano) i crveno „Да, обриши“.
- **Ekran rezultata:** glavno dugme „Назад на тестове“ (vodi na spisak razreda) i jedno sporedno „Почни поново“ (isti dijalog).
- **Redovi na spiskovima (stanje, ne ocena):** započet test: oznaka „Настави“ + „урађено 5 од 14 задатака“; završen: oznaka „✓ Завршен“ + „32 од 55 бодова“ (isto kao ekran rezultata). Početna: „Започето 2 од 6 тестова · завршено 1“ (bez „· завршено“ kad je 0). Zapis zato čuva i bodove: `{n, picks, ok, pts, max}`.
- **Dva taba:** kviz ponovo čita zapis kad se promeni u drugom tabu (`storage` događaj) ili kad se stranica vrati iz keša (`pageshow`).
- **Sitnice:** samo validan `#broj` preskače pravilo „prvi neurađen“; spisak nikad ne briše zapis.
- **Kasnije (posebna grana):** „Следећи задатак“ van ekrana na telefonu, „Није тачно“, izbor pa „Провери“ umesto konačnog dodira, dupla prijava greške, ostale UX sitnice.
