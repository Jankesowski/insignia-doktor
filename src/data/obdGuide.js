/*
 * DANE: przewodnik OBD — sprzęt, aplikacje, scenariusze nagrywania.
 * Scenariusz = przepis „co włączyć, co nagrać, jak wyeksportować”, powiązany z objawami.
 */
(function (ID) {
  ID.data = ID.data || {};
  ID.data.obdGuide = {
    basics: [
      'Gniazdo OBD jest pod deską rozdzielczą po lewej stronie, na wysokości pedałów.',
      'Podstawowe OBD (każda aplikacja) czyta głównie sterownik silnika: kody emisyjne i podstawowe parametry. Skrzynia, ABS, hamulec postojowy, moduł AdBlue czy moduły komfortu wymagają aplikacji lub skanera obsługującego moduły Opla.',
      'Kody zapisują się w trzech „szufladach”: zapisane (stored/confirmed), oczekujące (pending — wykryte raz, jeszcze niepotwierdzone) i trwałe (permanent — znikną dopiero, gdy auto samo potwierdzi naprawę). Eksportuj wszystkie trzy.',
      'Przy każdym kodzie jest „zamrożona ramka” (freeze frame): obroty, temperatura, prędkość w chwili wykrycia. To złoto dla diagnozy — zrób zrzut ekranu lub eksport.',
      'Nie kasuj błędów przed wizytą w serwisie i przed nagraniem logu. Kasowanie usuwa ramki i dane gotowości (readiness). Jeśli musisz skasować, najpierw zapisz raport.',
    ],
    hardware: [
      { name: 'Dobry adapter Bluetooth/Wi-Fi (np. vLinker FS/MC+, OBDLink MX+/CX)', note: 'Stabilne połączenie i obsługa dłuższych zapytań do modułów. Polecane.' },
      { name: 'Tani klon ELM327 v1.5/v2.1', note: 'Często działa tylko z silnikiem, zrywa połączenie przy logowaniu. Wystarczy do odczytu kodów silnika.' },
      { name: 'Skaner warsztatowy wielomarkowy (Autel, Launch, Delphi itp.)', note: 'Pełny dostęp do modułów, funkcje serwisowe (regeneracja DPF, cofanie tłoczków EPB, adaptacje skrzyni). Zwykle w warsztacie.' },
      { name: 'Oprogramowanie dealerskie Opla (dostęp per VIN dla warsztatów niezależnych)', note: 'Najpełniejsza diagnostyka i kodowanie — tylko w serwisie.' },
    ],
    apps: [
      { name: 'Car Scanner ELM OBD2 (iOS/Android)', note: 'Uniwersalna, czytelna, ma profile z parametrami rozszerzonymi dla wielu marek. Eksport raportu kodów i logu CSV. Dobry wybór na start.' },
      { name: 'OPL Monitor (iOS)', note: 'Aplikacja dla Insignii A/B i Astry J/K, nastawiona na parametry DPF (zapełnienie, regeneracje).' },
      { name: 'ScanMyOpelCAN (Android)', note: 'Specjalizowana dla Opli z CAN, w tym Insignia B — moduły skrzyni, ABS i inne poza silnikiem.' },
      { name: 'Torque Pro (Android)', note: 'Elastyczne logowanie do CSV, wymaga ręcznego dodawania parametrów rozszerzonych.' },
    ],
    exportTips: [
      'Kody: w aplikacji wybierz „Raport” / „Udostępnij” i zapisz jako tekst lub CSV. Zrzut ekranu też zadziała — przepisz kody do pola tekstowego w zakładce OBD.',
      'Log live data: włącz nagrywanie, wykonaj scenariusz, zatrzymaj, wyeksportuj CSV. Car Scanner zapisuje log w formacie „SECONDS;PID;VALUE;UNITS” — aplikacja rozpoznaje go automatycznie.',
      'Nazwij plik datą i scenariuszem, np. 2026-12-03_jazda_przyspieszenia.csv.',
      'Nagrywaj możliwie wysoką częstotliwość, ale ogranicz liczbę parametrów do ok. 8–12 — przy tanim adapterze każdy dodatkowy parametr zmniejsza liczbę próbek na sekundę.',
    ],
    scenarios: [
      { id: 'sc_dtc', title: 'Pełny odczyt kodów błędów', time: '5 min', forSymptoms: ['*'],
        steps: ['Zapłon włączony (silnik może pracować).', 'W aplikacji: Diagnostyka / Odczyt błędów → wszystkie dostępne moduły.', 'Zapisz kody zapisane, oczekujące i trwałe oraz freeze frame.', 'Eksportuj raport i wgraj go tutaj (albo wklej kody w polu tekstowym).'],
        pids: [], exportAs: 'TXT / CSV / wklejony tekst' },
      { id: 'sc_cold', title: 'Zimny start i rozgrzewanie', time: '20–25 min', forSymptoms: ['s_cold', 's_nostart', 's_rough', 's_battery', 's_smoke_white', 's_fuel'],
        steps: ['Auto stało min. 6 godzin (najlepiej rano).', 'Podłącz adapter, uruchom nagrywanie PRZED włączeniem zapłonu (albo zaraz po).', 'Zapłon na 10 s (bez rozruchu), potem uruchom silnik.', 'Jedź normalnie 15–20 min (miasto + trasa), nie zatrzymuj nagrywania.'],
        pids: ['Napięcie modułu', 'Obroty', 'Temp. płynu', 'Temp. powietrza dolotowego', 'Ciśnienie w szynie (+ zadane)', 'Prędkość', 'Temp. spalin (wszystkie)', 'Temp. AdBlue'], exportAs: 'CSV' },
      { id: 'sc_pull', title: 'Jazda z przyspieszeniami (doładowanie, paliwo, powietrze)', time: '15 min', forSymptoms: ['s_power', 's_smoke_black', 's_whistle', 's_fuel', 's_cel'],
        steps: ['Silnik rozgrzany (płyn > 80°C).', 'Na bezpiecznym odcinku, zgodnie z przepisami: 3 razy przyspiesz pełnym gazem na 3. lub 4. biegu (tryb ręczny) od ok. 1500 do 3500 obr/min.', 'Jeśli auto wpada w tryb awaryjny — zanotuj moment (czas) i nie powtarzaj w kółko.', 'Bezpieczeństwo przede wszystkim: obsługą telefonu zajmuje się pasażer.'],
        pids: ['Obroty', 'Prędkość', 'Pedał gazu / obciążenie', 'Doładowanie rzeczywiste + zadane', 'MAF rzeczywisty + zadany', 'Ciśnienie w szynie + zadane', 'EGR zadane + rzeczywiste'], exportAs: 'CSV' },
      { id: 'sc_dpf', title: 'Stan DPF', time: '10 min', forSymptoms: ['s_dpf', 's_power', 's_oil'],
        steps: ['Silnik rozgrzany, auto stoi na luzie/P.', 'Nagraj 1 min na biegu jałowym.', 'Utrzymaj ok. 3000 obr/min przez 10 s (dwa razy).', 'Zgaś silnik, zostaw zapłon i nagrywaj jeszcze 30 s (test zera czujnika różnicy ciśnień).', 'Odczytaj też dystans od ostatniej regeneracji i liczbę regeneracji (jeśli aplikacja podaje).'],
        pids: ['Obroty', 'Różnica ciśnień DPF', 'Zapełnienie DPF (% lub g)', 'Temp. spalin (wszystkie)', 'Dystans od regeneracji'], exportAs: 'CSV + zrzut ekranu wartości DPF' },
      { id: 'sc_adblue', title: 'Układ AdBlue / SCR', time: '25 min', forSymptoms: ['s_adblue'],
        steps: ['Rano, przed uruchomieniem: zapłon, zapisz temp. AdBlue i temp. otoczenia.', 'Uruchom silnik i jedź 20 min, w tym min. 10 min stałej prędkości 80–100 km/h.', 'Nagrywaj NOx przed i za SCR oraz temp. płynu.', 'Zrób pełny odczyt kodów modułu AdBlue (jeśli aplikacja ma dostęp).'],
        pids: ['Temp. AdBlue', 'Poziom AdBlue', 'NOx przed SCR', 'NOx za SCR', 'Temp. płynu', 'Temp. spalin', 'Prędkość'], exportAs: 'CSV + raport kodów' },
      { id: 'sc_batt', title: 'Akumulator i ładowanie', time: '5 min', forSymptoms: ['s_battery', 's_nostart', 's_translimp'],
        steps: ['Auto stało min. 4–6 godzin.', 'Włącz nagrywanie, zapłon na 10 s.', 'Uruchom silnik (nagrywanie trwa — zarejestruje spadek przy rozruchu).', 'Pozostaw na biegu jałowym 2 min, potem włącz światła, nawiew na max, ogrzewanie szyby na 1 min.'],
        pids: ['Napięcie modułu', 'Obroty'], exportAs: 'CSV' },
      { id: 'sc_trans', title: 'Skrzynia biegów', time: '20 min', forSymptoms: ['s_shift', 's_translimp'],
        steps: ['Potrzebna aplikacja z dostępem do TCM (np. ScanMyOpelCAN) — podstawowe OBD pokaże najwyżej P0700.', 'Odczytaj kody TCM.', 'Nagraj jazdę: miasto z ruszaniem i zatrzymywaniem, potem trasa. Zanotuj czas momentów szarpnięcia.'],
        pids: ['Temp. oleju skrzyni', 'Aktualny bieg', 'Obroty silnika i turbiny', 'Prędkość', 'Pedał gazu'], exportAs: 'CSV + raport kodów TCM' },
    ],
  };
})(globalThis.ID = globalThis.ID || {});
