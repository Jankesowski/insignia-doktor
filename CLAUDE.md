# CLAUDE.md — instrukcje dla Claude Code

Projekt: **Insignia Doktor** — przeglądarkowa aplikacja do wstępnej diagnostyki Opla Insignii B 2.0 CDTI (170 KM, B20DTH/D20DTH, 8AT Aisin), dla właściciela-laika. Przeczytaj `ARCHITECTURE.md` przed większymi zmianami.

## Komendy

```bash
npm test          # MUSI przejść przed każdym commitem (walidacja bazy + parser + silnik)
npm run build     # składa dist/index.html (jeden plik, bez zależności)
npm run check     # test + build
npm run samples   # regeneracja samples/ (python3)
```

Brak zależności npm — nie dodawaj ich bez wyraźnej prośby właściciela. Build to proste sklejenie plików (`build.mjs`, lista `MODULES`).

## Zasady kodu

- Moduły to IIFE dopisujące się do `globalThis.ID` (`ID.data.*`, `ID.kb`, `ID.engine`, `ID.obdParser`, `ID.obdAnalyzer`, `ID.report`). Bez `import/export` w `src/` — ten sam plik musi działać w przeglądarce i w `tests/load.mjs`.
- Nowy plik w `src/data` lub `src/core` → dopisz go do `MODULES` w `build.mjs` we właściwej kolejności (dane przed rdzeniem).
- `src/core` nie może zawierać wiedzy o konkretnych usterkach — tylko ogólne mechanizmy. Wiedza żyje w `src/data`.
- `engine.evaluate()` ma pozostać czystą funkcją sesji (bez DOM, bez `localStorage`).
- UI: wartości z plików użytkownika zawsze przez `esc()`; nigdy nie wstawiaj surowego tekstu z pliku do HTML.
- Teksty dla użytkownika po polsku, prostym językiem, bez żargonu (żargon → `glossary` w `knowledge.js`).
- Strona musi działać bez sieci poza fontami Google (fallbacki są ustawione).

## Jak dodać wiedzę (najczęstsze zadanie)

1. **Usterka** — dodaj obiekt w `src/data/problems.js` wg `docs/KNOWLEDGE_SCHEMA.md`:
   - min. **3** sprawdzenia (`checks`), unikalne globalnie `id` (prefiks 2 litery od hipotezy),
   - każde sprawdzenie: `how`, `pos`, `neg`, `method`, `level`, opcjonalnie `weight`, `strong`,
   - `next`: 1–4 hipotezy do sprawdzenia po wykluczeniu,
   - `dtc`: tylko kody, których jesteś pewien i które **istnieją w `dtc.js`** (walidacja to wymusza),
   - `tell`: jedno-dwa zdania, które użytkownik powie w serwisie.
2. Podłącz ją do co najmniej jednego objawu (`symptoms.js`, waga 1–5) albo jako `next` innej hipotezy.
3. `npm test` — `kb.validate()` wypisze każdy błąd spójności.
4. Dodaj test w `tests/engine.test.mjs`, jeśli zmieniasz zachowanie ścieżki.

## Bezpieczeństwo treści (twarde zasady)

- **Nigdy** nie dodawaj instrukcji usuwania/wyłączania/emulacji DPF, EGR, AdBlue/SCR ani „chip-tuningu” obchodzącego emisję.
- Czynności niebezpieczne (wysokie ciśnienie paliwa, praca pod autem, gorący układ chłodzenia, poduszki powietrzne, regeneracja DPF) opisuj jako serwisowe albo z ostrzeżeniem.
- Dane techniczne niepewne oznaczaj `verify: true`/„sprawdź po VIN”. Nie wymyślaj momentów dokręcania, pojemności ani interwałów.
- Progi w `ID.data.thresholds` są orientacyjne — przy zmianie zostaw komentarz ze źródłem.
- Koszty to widełki orientacyjne; nie podawaj cen konkretnych warsztatów.

## Testowanie zmian w UI

- `npm run build`, potem otwórz `dist/index.html`.
- Sprawdź szerokości 390, 720 i 1280 px oraz motyw ciemny. Żadnego poziomego przewijania strony.
- Ścieżka dymna: Start → zaznacz „Utrata mocy” → OBD → „Przykładowe kody” i „Przykładowy log” → Diagnoza → rozwiń „Nieszczelność układu doładowania” → zaznacz wszystkie „W normie” → powinny pojawić się następcy (Turbo, MAF, EGR) z adnotacją → Raport zawiera wykluczenie.
- Jeśli masz Playwright (Python): skrypt w stylu `tools/` może zrobić zrzuty; nie jest wymagany.

## Konwencje

- Identyfikatory: objawy `s_*`, hipotezy `snake_case`, sprawdzenia `xx_*`, reguły `snake_case` opisujące sygnał.
- Commit message po polsku lub angielsku, krótko co i dlaczego.
- Zadania i ich status: `TASKS.md` — aktualizuj checkboxy po skończeniu pracy.
