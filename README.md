# Insignia Doktor — prototyp

Aplikacja do **wstępnej diagnostyki** Opla Insignii B Grand Sport 2018, 2.0 CDTI 170 KM (B20DTH/D20DTH), 8-biegowa skrzynia automatyczna.
Dla właściciela, który **nie jest mechanikiem**: pomaga zawęzić przyczynę, zrobić proste sprawdzenia samemu i przyjść do serwisu z konkretem.

- Działa w przeglądarce, bez serwera i bez instalacji. Dane zostają na Twoim urządzeniu.
- Jeden plik `dist/index.html` — można go otworzyć z dysku, z telefonu albo opublikować.

## Instrukcja użytkowania

1. **Start → zaznacz objawy.** Kliknij punkt na rysunku auta albo chip układu, żeby zawęzić listę objawów.
2. **OBD → wgraj kody** (jeśli masz adapter). Obsługiwane: wklejony tekst, raport TXT/CSV, log CSV z Car Scannera (format `SECONDS;PID;VALUE;UNITS`), Torque i podobnych. Przyciski „Przykładowe kody / log” pokazują działanie na danych symulowanych.
3. **Diagnoza → idź za żółtą kartą „Najlepszy następny krok”.** To sprawdzenie, które daje najwięcej informacji przy najmniejszym wysiłku.
4. **Zaznaczaj wyniki:** *Znaleziono* (potwierdza), *W normie* (nic nie znaleziono), *Nie da się sprawdzić* (brak narzędzi/możliwości).
5. Gdy wszystkie sprawdzenia hipotezy A wypadną w normie → A jest **wykluczona**, a na liście pojawiają się **B i C** z adnotacją „po wykluczeniu A”.
6. **Przewodnik OBD** (prawa kolumna w zakładce OBD) mówi, jakie raporty pobrać i jaki scenariusz jazdy nagrać dla Twoich objawów. Po wgraniu logu aplikacja sama szuka nieprawidłowości i podpowiada, jakich parametrów zabrakło.
7. **Przy aucie** — tryb krok po kroku: jedno sprawdzenie na ekranie, duże przyciski, „odłóż na później”, „cofnij”. Ekran nie gaśnie (jeśli przeglądarka na to pozwala).
8. **Raport → Kopiuj** albo **Drukuj / zapisz PDF** i wyślij serwisowi. Zawiera objawy, kody, wnioski z logu, wyniki sprawdzeń, wykluczenia i gotowe zdania „o co poprosić”.
9. **Historia** — wszystkie diagnozy. Po naprawie: „Po naprawie: nowa diagnoza”, nowy odczyt kodów po kilku dniach jazdy i **porównanie** przed/po. Zakładka **Książka serwisowa**: naprawy, przeglądy, faktyczne koszty, eksport CSV.
10. **Wiedza** — kompendium: budowa, usterki, procedury DIY i serwisowe, kody DTC, kontrolki, słownik.

Statusy hipotez: *Do sprawdzenia* → *Prawdopodobna* (1 dowód / pasujący kod) → *Potwierdzona* (mocny dowód lub 2 dowody) · *Wykluczona* (≥2 „w normie”, 0 „za”, wszystko sprawdzone) · *Do weryfikacji w serwisie* (sprawdzono co się dało, bez rozstrzygnięcia).

**Bezpieczeństwo:** czerwona kontrolka temperatury/oleju = zatrzymaj się. Nie odkręcaj korka płynu na gorącym silniku, nie pracuj pod autem na samym lewarku, nie ruszaj przewodów wysokiego ciśnienia paliwa. Aplikacja nie podaje sposobów usuwania DPF/EGR/AdBlue.

## Uruchomienie dla dewelopera

Wymagany tylko Node ≥ 20 (bez zależności npm).

```bash
npm test          # walidacja bazy wiedzy + testy parsera i silnika
npm run build     # składa dist/index.html
npm run check     # testy + build
npm run samples   # regeneruje przykładowe pliki OBD (python3)
```

Otwórz `dist/index.html` w przeglądarce.

**Publikacja (GitHub Pages):** `npm run deploy` — testy, build, commit `dist/`, wysyłka `main` i zawartości `dist/` na gałąź `gh-pages`, z której GitHub Pages serwuje aplikację: https://jankesowski.github.io/insignia-doktor/

**Instalacja na telefonie (PWA):** opublikuj cały folder `dist/` (index.html + sw.js + manifest + ikony) na dowolnym hostingu z https albo uruchom lokalnie `node tools/serve.mjs` (http://localhost:8731). Wtedy w przeglądarce telefonu „Dodaj do ekranu głównego” — aplikacja działa też offline. Otwarta z dysku (`file://`) działa jak zwykła strona, bez instalacji.

## Struktura

```
src/data/      baza wiedzy (edytowalna bez programowania logiki)
src/core/      silnik diagnostyczny, parser i analizator OBD, raport
src/ui/        interfejs (HTML, CSS, JS)
tests/         testy node:test
samples/       przykładowe pliki OBD (dane symulowane)
docs/          schemat danych, przewodnik OBD
ARCHITECTURE.md, TASKS.md, CLAUDE.md
```

Szczegóły: [ARCHITECTURE.md](ARCHITECTURE.md) · plan prac: [TASKS.md](TASKS.md) · instrukcje dla Claude Code: [CLAUDE.md](CLAUDE.md) · schemat danych: [docs/KNOWLEDGE_SCHEMA.md](docs/KNOWLEDGE_SCHEMA.md).

## Zastrzeżenia

Prototyp. Progi w analizie logów i koszty napraw są orientacyjne. Wartości oznaczone w aplikacji „sprawdź po VIN” (olej, płyn, ATF, interwał rozrządu) trzeba potwierdzić w ASO lub katalogu części. Aplikacja nie zastępuje diagnozy warsztatowej.
