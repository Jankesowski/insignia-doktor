# Przewodnik OBD (generowany z src/data/obdGuide.js)

## Podstawy
- Gniazdo OBD jest pod deską rozdzielczą po lewej stronie, na wysokości pedałów.
- Podstawowe OBD (każda aplikacja) czyta głównie sterownik silnika: kody emisyjne i podstawowe parametry. Skrzynia, ABS, hamulec postojowy, moduł AdBlue czy moduły komfortu wymagają aplikacji lub skanera obsługującego moduły Opla.
- Kody zapisują się w trzech „szufladach”: zapisane (stored/confirmed), oczekujące (pending — wykryte raz, jeszcze niepotwierdzone) i trwałe (permanent — znikną dopiero, gdy auto samo potwierdzi naprawę). Eksportuj wszystkie trzy.
- Przy każdym kodzie jest „zamrożona ramka” (freeze frame): obroty, temperatura, prędkość w chwili wykrycia. To złoto dla diagnozy — zrób zrzut ekranu lub eksport.
- Nie kasuj błędów przed wizytą w serwisie i przed nagraniem logu. Kasowanie usuwa ramki i dane gotowości (readiness). Jeśli musisz skasować, najpierw zapisz raport.

## Sprzęt
- **Dobry adapter Bluetooth/Wi-Fi (np. vLinker FS/MC+, OBDLink MX+/CX)** — Stabilne połączenie i obsługa dłuższych zapytań do modułów. Polecane.
- **Tani klon ELM327 v1.5/v2.1** — Często działa tylko z silnikiem, zrywa połączenie przy logowaniu. Wystarczy do odczytu kodów silnika.
- **Skaner warsztatowy wielomarkowy (Autel, Launch, Delphi itp.)** — Pełny dostęp do modułów, funkcje serwisowe (regeneracja DPF, cofanie tłoczków EPB, adaptacje skrzyni). Zwykle w warsztacie.
- **Oprogramowanie dealerskie Opla (dostęp per VIN dla warsztatów niezależnych)** — Najpełniejsza diagnostyka i kodowanie — tylko w serwisie.

## Aplikacje
- **Car Scanner ELM OBD2 (iOS/Android)** — Uniwersalna, czytelna, ma profile z parametrami rozszerzonymi dla wielu marek. Eksport raportu kodów i logu CSV. Dobry wybór na start.
- **OPL Monitor (iOS)** — Aplikacja dla Insignii A/B i Astry J/K, nastawiona na parametry DPF (zapełnienie, regeneracje).
- **ScanMyOpelCAN (Android)** — Specjalizowana dla Opli z CAN, w tym Insignia B — moduły skrzyni, ABS i inne poza silnikiem.
- **Torque Pro (Android)** — Elastyczne logowanie do CSV, wymaga ręcznego dodawania parametrów rozszerzonych.

## Eksport
- Kody: w aplikacji wybierz „Raport” / „Udostępnij” i zapisz jako tekst lub CSV. Zrzut ekranu też zadziała — przepisz kody do pola tekstowego w zakładce OBD.
- Log live data: włącz nagrywanie, wykonaj scenariusz, zatrzymaj, wyeksportuj CSV. Car Scanner zapisuje log w formacie „SECONDS;PID;VALUE;UNITS” — aplikacja rozpoznaje go automatycznie.
- Nazwij plik datą i scenariuszem, np. 2026-12-03_jazda_przyspieszenia.csv.
- Nagrywaj możliwie wysoką częstotliwość, ale ogranicz liczbę parametrów do ok. 8–12 — przy tanim adapterze każdy dodatkowy parametr zmniejsza liczbę próbek na sekundę.

## Scenariusze nagrań
### Pełny odczyt kodów błędów (5 min)
Dla objawów: wszystkich

1. Zapłon włączony (silnik może pracować).
2. W aplikacji: Diagnostyka / Odczyt błędów → wszystkie dostępne moduły.
3. Zapisz kody zapisane, oczekujące i trwałe oraz freeze frame.
4. Eksportuj raport i wgraj go tutaj (albo wklej kody w polu tekstowym).

**Eksport:** TXT / CSV / wklejony tekst

### Zimny start i rozgrzewanie (20–25 min)
Dla objawów: Długo się nagrzewa / słabe ogrzewanie, Trudny rozruch lub nie odpala, Nierówna praca, drgania, szarpanie, Słaby rozruch, Start/Stop nie działa, auto się rozładowuje, Biały dym po rozgrzaniu, Zwiększone spalanie

1. Auto stało min. 6 godzin (najlepiej rano).
2. Podłącz adapter, uruchom nagrywanie PRZED włączeniem zapłonu (albo zaraz po).
3. Zapłon na 10 s (bez rozruchu), potem uruchom silnik.
4. Jedź normalnie 15–20 min (miasto + trasa), nie zatrzymuj nagrywania.

**Parametry:** Napięcie modułu, Obroty, Temp. płynu, Temp. powietrza dolotowego, Ciśnienie w szynie (+ zadane), Prędkość, Temp. spalin (wszystkie), Temp. AdBlue

**Eksport:** CSV

### Jazda z przyspieszeniami (doładowanie, paliwo, powietrze) (15 min)
Dla objawów: Utrata mocy / tryb awaryjny, Czarny dym z wydechu, Syk lub gwizd przy przyspieszaniu, Zwiększone spalanie, Świeci kontrolka silnika

1. Silnik rozgrzany (płyn > 80°C).
2. Na bezpiecznym odcinku, zgodnie z przepisami: 3 razy przyspiesz pełnym gazem na 3. lub 4. biegu (tryb ręczny) od ok. 1500 do 3500 obr/min.
3. Jeśli auto wpada w tryb awaryjny — zanotuj moment (czas) i nie powtarzaj w kółko.
4. Bezpieczeństwo przede wszystkim: obsługą telefonu zajmuje się pasażer.

**Parametry:** Obroty, Prędkość, Pedał gazu / obciążenie, Doładowanie rzeczywiste + zadane, MAF rzeczywisty + zadany, Ciśnienie w szynie + zadane, EGR zadane + rzeczywiste

**Eksport:** CSV

### Stan DPF (10 min)
Dla objawów: Kontrolka lub komunikat DPF, Utrata mocy / tryb awaryjny, Poziom oleju rośnie albo ubywa

1. Silnik rozgrzany, auto stoi na luzie/P.
2. Nagraj 1 min na biegu jałowym.
3. Utrzymaj ok. 3000 obr/min przez 10 s (dwa razy).
4. Zgaś silnik, zostaw zapłon i nagrywaj jeszcze 30 s (test zera czujnika różnicy ciśnień).
5. Odczytaj też dystans od ostatniej regeneracji i liczbę regeneracji (jeśli aplikacja podaje).

**Parametry:** Obroty, Różnica ciśnień DPF, Zapełnienie DPF (% lub g), Temp. spalin (wszystkie), Dystans od regeneracji

**Eksport:** CSV + zrzut ekranu wartości DPF

### Układ AdBlue / SCR (25 min)
Dla objawów: Komunikat AdBlue / „Serwis układu emisji”

1. Rano, przed uruchomieniem: zapłon, zapisz temp. AdBlue i temp. otoczenia.
2. Uruchom silnik i jedź 20 min, w tym min. 10 min stałej prędkości 80–100 km/h.
3. Nagrywaj NOx przed i za SCR oraz temp. płynu.
4. Zrób pełny odczyt kodów modułu AdBlue (jeśli aplikacja ma dostęp).

**Parametry:** Temp. AdBlue, Poziom AdBlue, NOx przed SCR, NOx za SCR, Temp. płynu, Temp. spalin, Prędkość

**Eksport:** CSV + raport kodów

### Akumulator i ładowanie (5 min)
Dla objawów: Słaby rozruch, Start/Stop nie działa, auto się rozładowuje, Trudny rozruch lub nie odpala, Skrzynia na jednym biegu / komunikat skrzyni

1. Auto stało min. 4–6 godzin.
2. Włącz nagrywanie, zapłon na 10 s.
3. Uruchom silnik (nagrywanie trwa — zarejestruje spadek przy rozruchu).
4. Pozostaw na biegu jałowym 2 min, potem włącz światła, nawiew na max, ogrzewanie szyby na 1 min.

**Parametry:** Napięcie modułu, Obroty

**Eksport:** CSV

### Skrzynia biegów (20 min)
Dla objawów: Szarpanie lub twarde zmiany biegów, Skrzynia na jednym biegu / komunikat skrzyni

1. Potrzebna aplikacja z dostępem do TCM (np. ScanMyOpelCAN) — podstawowe OBD pokaże najwyżej P0700.
2. Odczytaj kody TCM.
3. Nagraj jazdę: miasto z ruszaniem i zatrzymywaniem, potem trasa. Zanotuj czas momentów szarpnięcia.

**Parametry:** Temp. oleju skrzyni, Aktualny bieg, Obroty silnika i turbiny, Prędkość, Pedał gazu

**Eksport:** CSV + raport kodów TCM
