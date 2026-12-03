/*
 * DANE: procedury DIY i serwisowe, kontrolki, słownik, zasady bezpieczeństwa.
 * procedure.level: 1 = każdy, 2 = z narzędziami i doświadczeniem, 3 = warsztat (opis po to, by wiedzieć, o co prosić)
 */
(function (ID) {
  ID.data = ID.data || {};

  ID.data.safety = [
    'Nie pracuj pod autem podpartym tylko lewarkiem — zawsze podstawki i równe podłoże.',
    'Wentylator chłodnicy może ruszyć przy zgaszonym silniku. Trzymaj dłonie, włosy i luźne ubranie z dala.',
    'Nie odkręcaj korka zbiorniczka płynu chłodniczego na gorącym silniku.',
    'Wydech, turbo i DPF mają setki stopni (podczas regeneracji ok. 600°C) — także długo po zgaszeniu.',
    'Nie odkręcaj przewodów wysokiego ciśnienia paliwa: ciśnienie do ok. 2000 bar przebija skórę.',
    'Nie rozłączaj wtyczek poduszek powietrznych (żółte przewody) i nie grzeb przy nich.',
    'Testy w ruchu rób tylko tam, gdzie to bezpieczne i legalne. Telefon obsługuje pasażer.',
    'Usunięcie lub „wyłączenie” DPF, EGR albo AdBlue jest niezgodne z przepisami — aplikacja nie podaje takich rozwiązań.',
  ];

  ID.data.lights = [
    ['Czerwona', 'Temperatura płynu', 'Zatrzymaj się i zgaś silnik. Nie odkręcaj korka. Sprawdź płyn po ostygnięciu.', 'stop'],
    ['Czerwona', 'Ciśnienie oleju', 'Natychmiast zatrzymaj się i zgaś silnik. Sprawdź poziom oleju. Nie jedź dalej z zapaloną kontrolką.', 'stop'],
    ['Czerwona', 'Ładowanie / akumulator', 'Alternator nie ładuje. Wyłącz zbędne odbiorniki, jedź prosto do warsztatu — zostało niewiele energii.', 'high'],
    ['Czerwona', 'Hamulce', 'Niski poziom płynu lub usterka układu. Ostrożnie, sprawdź płyn, nie lekceważ.', 'stop'],
    ['Żółta', 'Silnik (check engine) — świeci', 'Usterka wpływająca na emisję. Jedź spokojnie, odczytaj kody w ciągu kilku dni.', 'warn'],
    ['Żółta', 'Silnik — miga', 'Poważna usterka, np. nierówna praca. Ogranicz obciążenie i jedź do serwisu.', 'high'],
    ['Żółta', 'Filtr DPF', 'Filtr się zapełnia. Jazda trasą 20–30 min przy 2000–2500 obr/min zwykle pomaga.', 'warn'],
    ['Żółta', 'Świece żarowe — miga w czasie jazdy', 'Usterka silnika lub układu świec. Odczytaj kody.', 'warn'],
    ['Komunikat', 'AdBlue / Serwis układu emisji + km do blokady', 'Dolej AdBlue lub umów serwis zanim licznik dojdzie do zera.', 'high'],
    ['Żółta', 'ABS / ESP', 'Hamulce działają, ale bez wspomagania ABS/ESP. Ostrożnie, odczytaj kody (moduł ABS).', 'warn'],
    ['Żółta', 'Hamulec postojowy (EPB)', 'Usterka elektrycznego hamulca postojowego. Na postoju zabezpiecz auto (P + koła skręcone do krawężnika).', 'warn'],
  ];

  ID.data.procedures = [
    { id: 'pr_fluids', title: 'Kontrola płynów (co miesiąc)', system: 'engine', level: 1, time: '10 min', tools: 'Ręcznik papierowy, latarka',
      steps: ['Auto na płaskim, silnik zimny lub 5+ min po zgaszeniu.', 'Olej: wyjmij bagnet, wytrzyj, włóż do końca, wyjmij — poziom między MIN i MAX. Zanotuj — rosnący poziom to sygnał alarmowy (rozcieńczenie paliwem).', 'Płyn chłodniczy: tylko na zimno, poziom w zbiorniczku między MIN i MAX.', 'Płyn hamulcowy: zbiorniczek przy grodzi, poziom między znacznikami.', 'Płyn do spryskiwaczy, AdBlue (komputer pokładowy).'],
      warn: 'Nie mieszaj typów płynu chłodniczego. Dolewaj olej o specyfikacji dexos2 5W-30.' },
    { id: 'pr_codes', title: 'Odczyt kodów błędów samemu', system: 'electrical', level: 1, time: '10 min', tools: 'Adapter OBD + aplikacja',
      steps: ['Włóż adapter do gniazda pod kokpitem (lewa strona, przy pedałach).', 'Włącz zapłon, sparuj adapter w aplikacji.', 'Odczytaj kody ze wszystkich dostępnych modułów, zapisz freeze frame.', 'Wyeksportuj raport i wgraj go w zakładce OBD.', 'Nie kasuj kodów przed konsultacją.'],
      warn: 'Adapter pozostawiony w gnieździe na stałe może rozładowywać akumulator.' },
    { id: 'pr_regen', title: 'Regeneracja DPF jazdą', system: 'exhaust', level: 1, time: '20–30 min', tools: 'Droga szybkiego ruchu',
      steps: ['Gdy świeci kontrolka DPF i auto jedzie normalnie (bez trybu awaryjnego).', 'Silnik rozgrzany, zbiornik paliwa nie na rezerwie, AdBlue uzupełniony.', 'Jedź 20–30 min drogą szybkiego ruchu, utrzymując ok. 2000–2500 obr/min (niższy bieg w trybie ręcznym).', 'Nie gaś silnika w trakcie. Oznaki trwającej regeneracji: podwyższone obroty jałowe, wentylator po zgaszeniu, zapach gorąca.', 'Jeśli kontrolka nie gaśnie po 2 próbach — serwis (regeneracja wymuszona komputerem).'],
      warn: 'Po serii nieudanych regeneracji sprawdź poziom oleju.' },
    { id: 'pr_battery', title: 'Pomiar akumulatora i ładowania multimetrem', system: 'electrical', level: 1, time: '10 min', tools: 'Multimetr (od ok. 40 zł)',
      steps: ['Auto stało kilka godzin. Zakres 20 V DC, czerwony przewód na +, czarny na −.', 'Spoczynkowe: 12,6–12,8 V dobrze, 12,4 V niedoładowany, ≤12,2 V rozładowany.', 'Uruchom silnik: 13,2–14,8 V typowo (inteligentne ładowanie może chwilowo dawać ok. 12,8 V przy pełnym akumulatorze).', 'Z włączonymi odbiornikami napięcie nie powinno trwale spaść poniżej ok. 13 V.'],
      warn: 'Nie zwieraj grotów multimetru między klemami.' },
    { id: 'pr_cabin', title: 'Wymiana filtra kabinowego', system: 'hvac', level: 1, time: '15 min', tools: 'Nowy filtr (najlepiej z węglem aktywnym)',
      steps: ['Opróżnij i otwórz schowek pasażera.', 'Zdejmij osłonę/pokrywę filtra za schowkiem (zatrzaski).', 'Wysuń stary filtr, zwróć uwagę na strzałkę kierunku przepływu.', 'Włóż nowy zgodnie ze strzałką, zamknij pokrywę.'],
      warn: '' },
    { id: 'pr_airfilter', title: 'Wymiana filtra powietrza', system: 'air', level: 1, time: '10 min', tools: 'Nowy wkład, ewentualnie śrubokręt',
      steps: ['Silnik zgaszony. Odepnij zatrzaski/śruby obudowy filtra.', 'Wyjmij wkład, wyczyść obudowę z liści (nie wpuść brudu do rury za filtrem!).', 'Włóż nowy wkład, sprawdź uszczelkę, zamknij.'],
      warn: 'Nie dotykaj elementu pomiarowego przepływomierza.' },
    { id: 'pr_boosthose', title: 'Kontrola węży doładowania', system: 'air', level: 1, time: '20 min', tools: 'Latarka, ewentualnie klucz nasadowy',
      steps: ['Silnik zimny. Zdejmij osłonę silnika (zatrzaski).', 'Prześledź węże od turbiny do intercoolera i od intercoolera do kolektora (częściowo od spodu, za zderzakiem).', 'Szukaj: tłustego nalotu, pęknięć przy obejmach, zsuniętych końcówek.', 'Luźne obejmy dokręć z wyczuciem.'],
      warn: 'Gorące elementy przy turbinie — tylko na zimnym silniku.' },
    { id: 'pr_adblue', title: 'Dolewanie AdBlue', system: 'exhaust', level: 1, time: '5 min', tools: 'AdBlue z normą ISO 22241, lejek/kanister z wylewką',
      steps: ['Silnik zgaszony. Odkręć niebieski korek wlewu AdBlue.', 'Lej powoli, nie przelewaj (płyn rozszerza się przy zamarzaniu).', 'Wytrzyj rozlany płyn wodą — krystalizuje i koroduje.', 'Zakręć, włącz zapłon na ok. 1 min, by system odczytał poziom.'],
      warn: 'Nigdy nie wlewaj AdBlue do zbiornika paliwa i odwrotnie. Przy pomyłce nie uruchamiaj silnika.' },
    { id: 'pr_epb', title: 'Tryb serwisowy hamulca postojowego (przy wymianie tylnych klocków)', system: 'brakes', level: 3, time: '—', tools: 'Skaner lub procedura serwisowa',
      steps: ['Przed wymianą tylnych klocków tłoczki EPB muszą zostać elektrycznie cofnięte (tryb serwisowy).', 'Po wymianie — kalibracja/zamknięcie trybu serwisowego.', 'Poproś warsztat, by zrobił to skanerem, jeśli nie masz narzędzia.'],
      warn: 'Wciskanie tłoczka na siłę bez trybu serwisowego niszczy silniczek EPB.' },
    { id: 'pr_atf', title: 'Wymiana oleju skrzyni automatycznej (o co prosić w serwisie)', system: 'transmission', level: 3, time: '1–3 h', tools: 'Warsztat specjalizujący się w automatach',
      steps: ['Zapytaj o właściwy olej dla 8-biegowej skrzyni Aisin w Twoim VIN.', 'Wymiana dynamiczna lub kilkukrotna częściowa, z kontrolą poziomu w odpowiedniej temperaturze oleju.', 'Po wymianie: reset i uczenie adaptacji skrzyni.', 'Poproś o odczyt kodów TCM przed i po.'],
      warn: 'Zły olej lub zły poziom szkodzi skrzyni bardziej niż jego brak wymiany.' },
    { id: 'pr_timing', title: 'Rozrząd (o co prosić w serwisie)', system: 'engine', level: 3, time: '4–6 h', tools: 'Warsztat',
      steps: ['Pełny komplet: pasek, rolki, napinacz, pompa wody.', 'Zapytaj o stan łańcuszka między wałkami (grzechot na zimno).', 'Przy okazji: pasek wielorowkowy i jego napinacz.', 'Zachowaj fakturę z przebiegiem — to podnosi wartość auta.'],
      warn: 'Interwał wymiany potwierdź w ASO dla swojego VIN.' },
  ];

  ID.data.glossary = [
    ['AdBlue', 'Roztwór mocznika (32,5%) wtryskiwany do wydechu, żeby zredukować tlenki azotu (NOx). Ma osobny zbiornik i niebieski korek.'],
    ['SCR', 'Katalizator, w którym AdBlue rozkłada NOx na azot i wodę.'],
    ['DPF', 'Filtr cząstek stałych — łapie sadzę. Co kilkaset km wypala ją (regeneracja).'],
    ['Regeneracja', 'Wypalanie sadzy w DPF w ok. 600°C. Auto robi ją samo w czasie jazdy; przerwana zbyt wiele razy powoduje problemy.'],
    ['EGR', 'Zawór kierujący część spalin z powrotem do silnika, by obniżyć emisję NOx. Zarasta sadzą.'],
    ['VGT', 'Turbosprężarka o zmiennej geometrii — ruchome łopatki regulują doładowanie.'],
    ['Intercooler', 'Chłodnica sprężonego powietrza za przednim zderzakiem.'],
    ['MAF', 'Przepływomierz — mierzy, ile powietrza wpada do silnika.'],
    ['Common rail', 'Układ wtrysku z jedną wspólną szyną paliwa pod bardzo wysokim ciśnieniem.'],
    ['DTC', 'Kod błędu (np. P0299). Pierwsza litera: P napęd, C podwozie, B nadwozie, U komunikacja.'],
    ['Freeze frame', 'Zapis parametrów w chwili wykrycia błędu.'],
    ['Pending / stored / permanent', 'Kod oczekujący (wykryty raz), zapisany (potwierdzony), trwały (zniknie dopiero po potwierdzeniu naprawy przez auto).'],
    ['Live data / PID', 'Bieżące parametry pracy (temperatura, obroty, ciśnienia), które można nagrywać.'],
    ['Tryb awaryjny (limp mode)', 'Ochronne ograniczenie mocy lub biegu skrzyni po wykryciu usterki.'],
    ['TCM / ECM / BCM', 'Sterowniki: skrzyni, silnika, nadwozia.'],
    ['ATF', 'Olej do skrzyni automatycznej.'],
    ['Adaptacje', 'Wartości, których sterownik nauczył się o zużyciu elementów (np. sprzęgieł w skrzyni). Po naprawie często trzeba je zresetować i nauczyć od nowa.'],
    ['EPB', 'Elektryczny hamulec postojowy.'],
    ['Przelewy', 'Paliwo, które wtryskiwacz oddaje z powrotem do zbiornika. Za duże = zużyty wtryskiwacz.'],
    ['Overboost / underboost', 'Doładowanie wyższe / niższe niż zadane przez sterownik.'],
  ];

  ID.data.serviceTips = [
    'Przynieś raport z aplikacji (zakładka Raport): objawy, kody, wyniki Twoich sprawdzeń i to, co już wykluczyłeś.',
    'Opisz objaw konkretnie: kiedy (zimny/ciepły silnik), przy jakiej prędkości/obrotach, od kiedy, czy jest powtarzalny.',
    'Poproś o diagnozę przed naprawą i o wycenę konkretnej czynności, a nie „wymianę wszystkiego po kolei”.',
    'Pytaj o test, który potwierdzi usterkę (np. test dymowy, test przelewów, test ciśnieniowy) — tanie testy oszczędzają drogie części.',
    'Poproś o zwrot wymienionych części i o wydruk kodów przed i po naprawie.',
  ];
})(globalThis.ID = globalThis.ID || {});
