# Schemat bazy wiedzy

Wszystkie pliki w `src/data` to zwykłe obiekty JS. Walidacja: `npm test` (funkcja `ID.kb.validate()`).

## Objaw (`symptoms.js`)

```js
{ id: 's_power',            // prefiks s_
  system: 'air',            // id z ID.data.systems
  title: 'Utrata mocy / tryb awaryjny',
  hint: 'Jak to wygląda dla laika',
  obdFirst: true,           // opcjonalnie: najpierw odczyt kodów
  urgent: 'Komunikat bezpieczeństwa', // opcjonalnie
  candidates: [['boost_leak', 5], ['turbo_vgt', 4]], // [id hipotezy, waga 1–5]
  questions: [                // opcjonalnie — pytania doprecyzowujące (E2.7)
    { id: 'q_power_when',     // prefiks q_, globalnie unikalne
      text: 'Jak wygląda utrata mocy?',
      options: [{ id: 'sudden', label: 'Nagle…', adjust: [['boost_leak', 2], ['dpf_clogged', -1]] }] } ] }
```

`adjust`: korekta punktów ±1–3. Działa tylko, gdy objaw jest zaznaczony. Ujemna korekta nie dodaje nowej hipotezy (tylko osłabia obecną), dodatnia może dodać.

## Hipoteza (`problems.js`)

```js
{ id: 'boost_leak', system: 'air', title: '…', summary: '…',
  severity: 'info'|'warn'|'high'|'stop',
  diy: 'diy'|'tools'|'service',
  cost: '150–800 zł',
  dtc: ['P0299'],              // tylko kody istniejące w dtc.js
  signals: ['boost_under'],    // id reguł z pids.js
  checks: [ c(id, title, method, level, how, pos, neg, { weight, strong }) ], // ≥3
  next: ['turbo_vgt', 'maf_sensor'], // po wykluczeniu
  fix: { diy: ['…'], service: '…' },
  tell: 'Zdanie do serwisu' }
```

Opcja sprawdzenia `sharedWith: ['ff_rail']` (E2.8) — to samo badanie w innej hipotezie. Wynik zaznaczony przy jednym liczy się dla wszystkich równoważnych (relacja symetryczna i przechodnia), chyba że użytkownik zaznaczy tam własny. Używaj tylko, gdy „znaleziono” i „w normie” znaczą dokładnie to samo dla obu hipotez.

`method`: `look` oględziny · `listen` słuch/odczucie · `obd` podstawowe OBD · `obdx` OBD rozszerzone · `measure` pomiar · `drive` jazda próbna · `history` dokumenty · `service` tylko warsztat.
`level`: 1 każdy · 2 narzędzia/aplikacja · 3 warsztat. `weight` 1–3 (domyślnie 2). `strong: true` — jeden pozytywny wynik potwierdza hipotezę.

## Kod DTC (`dtc.js`)

`[kod, system, ważność, opis, porada?]`. Powiązanie z hipotezami jest odwrotne (z `problem.dtc`).

## Kanał i reguła (`pids.js`)

```js
{ key: 'boost_des', kind: 'pressure', label: '…', unit: 'kPa', re: /regex PL|EN/i, multi?: true }
{ id: 'boost_under', title: '…', severity: 'high', needs: ['boost'], plot?: ['boost', 'boost_des', 'rpm'],
  run: (series) => null | { detail, value, weak?, at?: [indeksy próbek] } }
```

`at` — próbki, które uruchomiły regułę; analizator zamienia je na przedziały czasu (`spans`) zaznaczane na wykresie (E3.7). `plot` — kanały do wykresu (domyślnie `needs`).

`ffHints` (w `pids.js`): `{ key: 'coolant', test: (v) => v < 60, text: '…' }` — podpowiedzi do freeze frame (E3.9).

`series` = `{ n, t[], ch{key: number[]}, units{}, labels{}, absMap }`. Progi trzymaj w `ID.data.thresholds`.

## Scenariusz nagrania (`obdGuide.js`)

`{ id, title, time, forSymptoms: ['s_…' | '*'], steps: [], pids: [], exportAs }`
