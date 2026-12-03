# TASKS — plan prac

Legenda: `[x]` zrobione w prototypie · `[ ]` do zrobienia · **AC** = kryteria akceptacji.
Epiki są ułożone tak, żeby każdy dało się zrobić osobno (jedna sesja Claude Code = jeden lub kilka tasków).

---

## E1. Baza wiedzy (src/data)
- [x] E1.1 Profil auta i specyfikacja (`vehicle.js`), pola niepewne oznaczone „sprawdź po VIN”
- [x] E1.2 Kompendium budowy: 10 układów, podzespoły (gdzie, po co, co się psuje)
- [x] E1.3 21 objawów z wagami a priori (`symptoms.js`)
- [x] E1.4 33 hipotezy usterek, każda z ≥3 sprawdzeniami, następcami, naprawą, kosztem, zdaniem do serwisu
- [x] E1.5 202 kody DTC z opisem dla laika + opis zastępczy dla nieznanych
- [x] E1.6 Procedury DIY/serwisowe, kontrolki, słownik, zasady bezpieczeństwa
- [ ] E1.7 Weryfikacja wartości „sprawdź po VIN” z ASO/katalogiem (olej, płyn, ATF, interwał rozrządu) — **AC:** usunięte flagi lub dopisane źródło
- [ ] E1.8 Rozszerzenie: oświetlenie/multimedia/nadwozie (IntelliLink, kamera, czujniki parkowania) — **AC:** ≥5 hipotez, testy zielone
- [ ] E1.9 Kody GM specyficzne dla Insignii B (U/B/C, P1xxx) z dokumentacji — **AC:** każdy kod ze źródłem w komentarzu
- [ ] E1.10 Zdjęcia/rysunki lokalizacji podzespołów (własne ilustracje SVG, bez cudzych zdjęć)

## E2. Silnik diagnostyczny (src/core/engine.js)
- [x] E2.1 Sesja JSON, objawy, wyniki sprawdzeń, dziennik zmian
- [x] E2.2 Punktacja addytywna z uzasadnieniem („dlaczego na liście”)
- [x] E2.3 Statusy: do sprawdzenia / prawdopodobna / potwierdzona / wykluczona / do weryfikacji w serwisie
- [x] E2.4 Ścieżka A → 3 sprawdzenia → B lub C (iteracyjnie, z adnotacją pochodzenia)
- [x] E2.5 „Najlepszy następny krok” (wartość informacji / trudność)
- [x] E2.6 Ostrzeżenia pilne (objawy + hipotezy wysokiego ryzyka)
- [x] E2.7 Pytania doprecyzowujące przy objawie (np. „na zimno czy na ciepło?”) modyfikujące wagi — **AC:** pole `questions` w objawie, test
- [x] E2.8 Sprawdzenia współdzielone między hipotezami (jeden wynik aktualizuje kilka hipotez) — **AC:** `sharedWith` w checku, test
- [ ] E2.9 Kalibracja wag na podstawie zamkniętych przypadków (jaka usterka okazała się prawdziwa) — **AC:** pole „rozwiązanie” w sesji + raport skuteczności

## E3. OBD: import i analiza (src/core/obdParser.js, obdAnalyzer.js, data/pids.js)
- [x] E3.1 Kody z tekstu/raportu (statusy, podkody)
- [x] E3.2 Log CSV szeroki (Torque i podobne) i długi (Car Scanner)
- [x] E3.3 Normalizacja jednostek i wyrównanie doładowania względnego/bezwzględnego
- [x] E3.4 19 reguł analizy (termostat, doładowanie, szyna, MAF, EGR, DPF, EGT, akumulator, ładowanie, ATF, SCR, AdBlue)
- [x] E3.5 Podpowiedź „czego zabrakło w nagraniu” dla aktywnych hipotez
- [ ] E3.6 Próbki z prawdziwych eksportów (Car Scanner, OPL Monitor, ScanMyOpelCAN) w `samples/real/` + testy — **AC:** każdy format ma test
- [x] E3.7 Podgląd wykresu w powiększeniu z zaznaczeniem fragmentu, który uruchomił regułę
- [ ] E3.8 Import zrzutu ekranu z kodami (OCR w przeglądarce) — opcjonalnie
- [x] E3.9 Freeze frame: parsowanie i pokazanie przy kodzie — format „Parametr: wartość jednostka” pod nagłówkiem „Freeze frame”/„Zamrożone dane”; do potwierdzenia na prawdziwych eksportach (E3.6)

## E4. Interfejs (src/ui)
- [x] E4.1 Start: rysunek auta z punktami układów (kolor = stan diagnozy), filtr, siatka objawów
- [x] E4.2 Diagnoza: następny krok, dane wejściowe, lista hipotez z paskami %, sprawdzenia, ścieżka A→B/C, naprawa, „powiedz w serwisie”
- [x] E4.3 OBD: upload/drag&drop/wklejanie, wynik, wykresy, przewodnik nagrań
- [x] E4.4 Wiedza: 6 zakładek + wyszukiwarka
- [x] E4.5 Raport do skopiowania, eksport/import sesji
- [x] E4.6 Instrukcja i „Jak to działa” w aplikacji
- [x] E4.7 Responsywność 360–1280 px, motyw jasny/ciemny
- [x] E4.8 Tryb „krok po kroku” (jeden ekran = jedno sprawdzenie, duże przyciski — do użycia przy aucie)
- [x] E4.9 Wydruk raportu (arkusz stylów `@media print`)
- [x] E4.10 PWA: działanie offline i ikona na ekranie telefonu — pliki w `dist/` (sw.js, manifest, ikony); działa tylko przez http(s), nie z `file://`. Do sprawdzenia na prawdziwym telefonie po publikacji.

## E5. Jakość
- [x] E5.1 Walidacja spójności bazy (`kb.validate`) w testach
- [x] E5.2 Testy parsera, analizatora, silnika, historii i książki + regresje z przeglądu (node:test, 36 testów)
- [ ] E5.3 Testy E2E UI (Playwright) dla ścieżki dymnej z CLAUDE.md
- [ ] E5.4 Przegląd merytoryczny przez mechanika (lista uwag → poprawki danych)

## E6. Połączenie z adapterem (przyszłość)
- [ ] E6.1 Web Bluetooth / Web Serial dla adapterów ELM327 (odczyt kodów Mode 03/07/0A)
- [ ] E6.2 Nagrywanie podstawowych PID-ów bezpośrednio w aplikacji wg scenariusza
- [ ] E6.3 Ostrzeżenia o ograniczeniach (tylko silnik, brak modułów Opla)

## E7. Udostępnianie i dane
- [x] E7.1 Historia sesji (wiele diagnoz, porównanie przed/po naprawie)
- [ ] E7.2 Synchronizacja między urządzeniami (wymaga backendu — decyzja właściciela)
- [x] E7.3 Notatki serwisowe i koszty faktyczne (książka serwisowa auta)

## E8. Inne auta (opcjonalnie)
- [ ] E8.1 Wydzielenie `src/data/<model>/` i wybór auta na starcie
- [ ] E8.2 Insignia B 1.5/1.6 CDTI, 2.0 BiTurbo

---

### Jak brać zadanie (dla Claude Code)
1. Przeczytaj `CLAUDE.md` i fragment `ARCHITECTURE.md` dotyczący modułu.
2. Zrób zmianę w danych lub module, dopisz test.
3. `npm run check`, potem ścieżka dymna w przeglądarce, jeśli dotykasz UI.
4. Odhacz checkbox tutaj i opisz zmianę w commicie.
