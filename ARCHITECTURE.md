# Architektura — Insignia Doktor

## 1. Założenia

| Założenie | Konsekwencja w projekcie |
|---|---|
| Użytkownik nie jest mechanikiem | Każde sprawdzenie ma: jak zrobić, co znaczy „znaleziono”, co znaczy „w normie”, poziom trudności. Język bez żargonu + słownik. |
| Wiedza musi rosnąć bez przepisywania kodu | Baza wiedzy w `src/data` (deklaratywne obiekty JS). Logika w `src/core` nic nie wie o konkretnych usterkach. |
| Diagnoza ma być wyjaśnialna | Punktacja addytywna, każdy punkt ma „dlaczego” widoczne w UI i raporcie. Brak czarnej skrzynki/ML. |
| Prywatność, zero infrastruktury | Wszystko w przeglądarce. Sesja w `localStorage`, eksport/import JSON. |
| Łatwe udostępnianie | Build skleja wszystko w jeden `dist/index.html`. |

## 2. Warstwy i przepływ danych

```
            ┌──────────────── src/data (wiedza) ────────────────┐
            │ vehicle · symptoms · problems · dtc · pids(rules)  │
            │ obdGuide · knowledge                               │
            └───────────────┬───────────────────────────────────┘
                            │  kb.build() + kb.validate()
                            ▼
 plik OBD ──► obdParser ──► obdAnalyzer ──► znaleziska ─┐
 (txt/csv/json)  │                                        │
                 └──► kody DTC ───────────────────────────┤
 objawy (UI) ─────────────────────────────────────────────┤
 wyniki sprawdzeń (UI) ───────────────────────────────────┤
                                                          ▼
                                   SESJA (JSON) ──► engine.evaluate() ──► ranking, statusy,
                                        │                                ścieżki A→B/C, następny krok
                                        ▼                                          │
                                  report.save()/exportJson()        UI (widoki) ◄──┘
                                                                     report.build() → tekst dla serwisu
```

## 3. Moduły

| Moduł | Odpowiedzialność | Publiczne API |
|---|---|---|
| `data/vehicle.js` | Profil auta, specyfikacja, układy i podzespoły (kompendium budowy) | `ID.data.vehicle`, `ID.data.systems` |
| `data/symptoms.js` | Objawy + wagi a priori hipotez | `ID.data.symptoms` |
| `data/problems.js` | Hipotezy: sprawdzenia (≥3), następcy, kody, sygnały, naprawa, koszt, „powiedz w serwisie” | `ID.data.problems` |
| `data/dtc.js` | Opisy kodów + opis zastępczy dla nieznanych | `ID.data.dtc`, `ID.data.dtcFallback()` |
| `data/pids.js` | Rozpoznawanie kolumn logów, progi `T`, reguły analizy | `ID.data.channels`, `ID.data.thresholds`, `ID.data.rules` |
| `data/obdGuide.js` | Sprzęt, aplikacje, scenariusze nagrań | `ID.data.obdGuide` |
| `data/knowledge.js` | Procedury, kontrolki, słownik, bezpieczeństwo | `ID.data.procedures` itd. |
| `core/kb.js` | Indeksy (kod→hipotezy, reguła→hipotezy, hipoteza→objawy), walidacja | `kb.build()`, `kb.validate()`, `kb.dtcInfo()` |
| `core/engine.js` | Sesja i ewaluacja diagnozy | `newSession`, `normalize`, `toggleSymptom`, `answer`, `setCheck`, `effectiveCheck`, `setResolution`, `mergeObd`, `evaluate`, `nextStep(s, list, { skip })`, `queue` |
| `core/obdParser.js` | Format → kody / seria czasowa z ujednoliconymi jednostkami | `parse(text, name)`, `extractDtcs`, `parseNum` |
| `core/obdAnalyzer.js` | Reguły na serii, statystyki, brakujące parametry | `analyze(series)`, `missingFor()` |
| `core/report.js` | Raport tekstowy (z freeze frame, doprecyzowaniami, rozwiązaniem, wpisami z książki) | `build(s, ev, { book })`, `exportJson` |
| `core/history.js` | Wiele diagnoz w `localStorage`, migracja starej sesji, porównanie przed/po naprawie | `load`, `save`, `add`, `put`, `select`, `remove`, `summary`, `compare` |
| `core/book.js` | Książka serwisowa: wpisy, walidacja, sumy, CSV/JSON | `load`, `save`, `upsert`, `remove`, `sorted`, `totals`, `toCsv`, `importJson` |
| `ui/app.js` | Widoki, routing `#hash`, zdarzenia, rysunek auta | — |

Moduły komunikują się przez globalną przestrzeń `globalThis.ID` (IIFE). Dzięki temu ten sam kod działa w przeglądarce i w testach Node (`tests/load.mjs` ładuje pliki przez `vm`), bez bundlera.

## 4. Model danych sesji

```json
{
  "v": 1,
  "symptoms": ["s_power"],
  "answers": { "q_power_when": "sudden" },
  "dtcs": [{ "code": "P0299", "status": "stored", "ff": [{ "name": "Obroty silnika", "value": 2850, "unit": "obr/min", "key": "rpm" }] }],
  "findings": [{ "rule": "boost_under", "title": "...", "detail": "...", "weak": false, "problems": ["boost_leak","turbo_vgt"], "spans": [[912, 934]], "plot": ["boost","boost_des"] }],
  "checks": { "boost_leak": { "bl_look": "neg", "bl_listen": "neg" } },
  "manual": [],
  "notes": "tekst użytkownika",
  "resolution": { "problem": "boost_leak", "note": "pęknięty wąż", "t": 1764750000000 },
  "log": [{ "t": 1764750000000, "text": "Dodano objaw: ..." }]
}
```

## 5. Silnik diagnostyczny

**Kandydaci** = hipotezy z wybranych objawów ∪ z kodów DTC ∪ ze znalezisk logu ∪ dodane ręcznie ∪ następcy wykluczonych.

**Punkty hipotezy**

| Źródło | Punkty |
|---|---|
| Objaw wskazujący hipotezę | + waga 1–5 |
| Pasujący kod DTC (liczone max 2) | +4 |
| Znalezisko z logu (słabe) | +3 (+1,5) |
| Następca wykluczonej | +1,5 (malejąco po kolejności na liście `next`) |
| Sprawdzenie „znaleziono” | +2 × waga |
| Sprawdzenie „w normie” | −1,5 × waga |
| Odpowiedź na pytanie doprecyzowujące | ±1–3 (`adjust`) |

Sprawdzenia współdzielone (`sharedWith`) liczone są przez `effectiveCheck`: własny wynik albo wynik równoważnego sprawdzenia innej hipotezy.

`prob = punkty / Σ punktów hipotez niewykluczonych`.

**Statusy** (funkcja `statusOf`):
- `confirmed` — pozytywne sprawdzenie oznaczone `strong` albo ≥2 pozytywne,
- `likely` — 1 pozytywne albo twardy dowód (kod/znalezisko) bez negatywnych,
- `excluded` — wszystkie sprawdzenia odpowiedziane, 0 pozytywnych, ≥2 negatywne,
- `unresolved` — wszystkie odpowiedziane, 0 pozytywnych, <2 negatywne (dużo „nie da się”),
- `open` — pozostałe.

**Ścieżka A → B/C**: po wykluczeniu A jej `next` trafiają do kandydatów (pętla do 10 iteracji, bo B też może zostać wykluczona i odblokować D).

**Następny krok**: spośród 4 najwyżej ocenionych hipotez `open/likely` wybierz nieodpowiedziane sprawdzenie o największym `(prob + 0,05) × waga / koszt_poziomu` (koszt: 1 / 1,8 / 4), z lekką premią dla lidera.

## 6. Parser i analizator OBD

1. JSON z `app: "insignia-doktor"` → import sesji.
2. Wyszukanie kodów regexem `[PCBU][0-3][0-9A-F]{3}` (+ podkod), status z kontekstu linii (pending/oczekujący, permanent/trwały, historyczny).
3. CSV: wykrycie separatora, wiersza nagłówka, formatu **szerokiego** (kolumna = parametr) lub **długiego** (PID/VALUE → oś czasu co ≥0,5 s, wypełnianie do 5 s).
4. Dopasowanie kolumn do kanałów regexami PL/EN; warianty „zadane” przed „rzeczywistymi”; kanały wielokrotne (`egt`, `egt2`…).
5. Normalizacja jednostek: °F→°C, psi/bar/hPa/MPa→kPa, rail→bar, lb/min i kg/h→g/s, mph→km/h; wyrównanie doładowania względnego i bezwzględnego.
6. Reguły (`data/pids.js`) dostają serię i zwracają znalezisko z opisem liczbowym. Reguły bez wymaganych kanałów są pomijane i raportowane jako „czego nagrać następnym razem”.

## 7. UI

- Routing po `location.hash`: `#start`, `#diagnoza`, `#krok` (przy aucie), `#obd`, `#wiedza`, `#raport`, `#historia`, `#ksiazka`, `#pomoc`, `#jak-to-dziala`.
- Historia: `localStorage['insignia-doktor-history-v1']` (stara `insignia-doktor-session-v1` jest migrowana), książka: `insignia-doktor-book-v1`.
- Wykres w powiększeniu (OBD): SVG z kubełkami min/max, przeciąganie = powiększenie, żółte pola = `spans` znaleziska. Działa dla bieżącego wgranego logu (seria nie jest zapisywana w sesji).
- Wydruk: `@media print` + `<pre class="printonly">` z raportem.
- PWA: `build.mjs` zapisuje `dist/sw.js`, `manifest.webmanifest`, ikony PNG (generowane bez zależności). Rejestracja tylko przez http(s).
- Pełny re-render widoku po każdej akcji (prosto i wystarczająco szybko przy tej skali danych).
- Delegacja zdarzeń przez `data-act`.
- Rysunek auta: SVG rysowane w realnych pikselach (ResizeObserver), punkty układów kolorowane statusem diagnozy.
- Motyw jasny/ciemny przez `light-dark()`; responsywność od 360 px.

## 8. Punkty rozszerzeń

| Chcę… | Zmieniam |
|---|---|
| Dodać usterkę | `problems.js` (+ objaw w `symptoms.js`, ewentualnie kody w `dtc.js`) → `npm test` |
| Dodać kod błędu | `dtc.js` |
| Rozpoznać nową aplikację OBD | regexy w `channels` (`pids.js`) + test z próbką w `samples/` |
| Dodać regułę logu | `rules` w `pids.js` + `signals` w hipotezie |
| Obsłużyć inne auto | nowy zestaw `src/data/*` (patrz TASKS: E8 multi-vehicle) |

## 9. Ograniczenia prototypu

- Brak bezpośredniego połączenia z adapterem (tylko import plików). Web Bluetooth/Serial to zadanie E6.
- Progi reguł są orientacyjne, nie z dokumentacji fabrycznej.
- Parametry rozszerzone (DPF, AdBlue, TCM) zależą od tego, co wyeksportuje aplikacja użytkownika.
- Brak backendu: sesja tylko w jednej przeglądarce (eksport/import JSON jako obejście).
