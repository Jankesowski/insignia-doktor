/*
 * DANE: profil pojazdu + kompendium budowy mechanicznej.
 * Każdy system ma id używane w całej bazie (symptoms.system, problems.system, dtc.system).
 * Wartości oznaczone `verify: true` należy potwierdzić po VIN (ASO / katalog części).
 */
(function (ID) {
  ID.data = ID.data || {};

  ID.data.vehicle = {
    name: 'Opel Insignia B Grand Sport',
    year: 2018,
    platform: 'GM E2XX (Insignia B, oznaczenie fabryczne Z18)',
    engine: '2.0 CDTI 170 KM (B20DTH / D20DTH, kod GM: LFS)',
    gearbox: '8-biegowa automatyczna Aisin (AF50 / rodzina AWF8F45), przekładnia hydrokinetyczna',
    drive: 'Przedni (FWD)',
    emission: 'Euro 6: katalizator utleniający DOC, filtr cząstek stałych DPF, układ SCR z płynem AdBlue',
    specs: [
      ['Pojemność skokowa', '1956 cm³'],
      ['Układ', 'R4, 16 zaworów, DOHC'],
      ['Moc', '125 kW / 170 KM przy ok. 3750 obr/min'],
      ['Moment obrotowy', '400 Nm przy 1750–2500 obr/min'],
      ['Średnica × skok', '83 × 90,4 mm'],
      ['Stopień sprężania', '16,5 : 1'],
      ['Wtrysk', 'Common rail (Denso), wtryskiwacze elektromagnetyczne'],
      ['Doładowanie', 'Turbosprężarka o zmiennej geometrii (VGT) + intercooler'],
      ['Rozrząd', 'Pasek zębaty (napęd główny + pompa wody) oraz krótki łańcuszek między wałkami rozrządu'],
      ['Olej silnikowy', 'Ok. 5,0 l z filtrem, specyfikacja dexos2 SAE 5W-30 (low-SAPS, wymagany przy DPF)', true],
      ['Płyn chłodniczy', 'Ok. 7 l, płyn na bazie glikolu wg GM (Dex-Cool / OAT)', true],
      ['Skrzynia biegów', '8-biegowa Aisin z konwerterem, olej typu Aisin AW-1, ok. 7 l całość / ok. 3,5 l wymiana częściowa', true],
      ['Płyn hamulcowy', 'DOT 4, wymiana co 24 miesiące'],
      ['Zbiornik paliwa', '62 l'],
      ['Gniazdo OBD', 'Pod deską rozdzielczą po lewej stronie, na wysokości pedałów'],
    ],
    note: 'Pozycje oznaczone „sprawdź po VIN” potwierdź w ASO lub w katalogu części — mogą się różnić zależnie od daty produkcji i wersji silnika (B20DTH vs D20DTH).',
  };

  // Kompendium budowy. components: [nazwa, gdzie jest, do czego służy, co się psuje]
  ID.data.systems = [
    {
      id: 'engine', name: 'Silnik', short: 'Silnik',
      intro: 'Czterocylindrowy diesel 2.0 CDTI z rodziny GM „Family B”. Blok żeliwny, głowica aluminiowa, 4 zawory na cylinder. Silnik jest mocny w dolnym zakresie obrotów (400 Nm od 1750 obr/min) i najlepiej czuje się w długiej trasie — krótkie dystanse szkodzą głównie osprzętowi emisyjnemu, nie samej mechanice.',
      components: [
        ['Pasek rozrządu', 'Przód silnika, za osłoną po prawej stronie (patrząc z miejsca kierowcy)', 'Napędza wałki rozrządu i pompę wody', 'Zerwanie = poważna awaria silnika. Wymiana wg planu z dokumentacji auta; przy braku dowodu wymiany — wymienić profilaktycznie razem z pompą wody'],
        ['Łańcuszek między wałkami', 'W głowicy, między wałkiem ssącym i wydechowym', 'Synchronizuje oba wałki', 'Rozciąga się przy zaniedbanych wymianach oleju; objaw: grzechot na zimnym silniku przez 1–3 s, kody korelacji wałków'],
        ['Koło dwumasowe', 'Między silnikiem a skrzynią', 'W wersji AT zwykle zastąpione tarczą napędową z konwerterem', 'W automacie rzadko źródło problemów — drgania przy postoju na D częściej dają poduszki silnika'],
        ['Świece żarowe', 'W głowicy, pod pokrywą silnika, po jednej na cylinder', 'Podgrzewają komorę spalania przy rozruchu i tuż po nim', 'Przepalone świece: trudny zimny rozruch, biały dym, kontrolka świec / kod P0671–P0674'],
        ['Czujniki położenia wałów (CKP/CMP)', 'Wał korbowy: przy kole zamachowym; wałek: na głowicy', 'Mówią sterownikowi, gdzie są tłoki', 'Uszkodzenie = gaśnięcie lub brak rozruchu (P0335, P0340)'],
        ['Poduszki silnika i skrzyni', 'Prawa przy rozrządzie, lewa przy skrzyni, tylna (wahliwa) pod spodem', 'Trzymają zespół napędowy i tłumią drgania', 'Pęknięta guma: uderzenie przy wrzucaniu D/R, drgania na postoju, stuk przy ruszaniu'],
        ['Odma (PCV)', 'Na pokrywie zaworów', 'Odprowadza gazy ze skrzyni korbowej do dolotu', 'Zapchana odma: olej w dolocie, wycieki przez uszczelniacze'],
      ],
    },
    {
      id: 'fuel', name: 'Układ paliwowy (common rail)', short: 'Paliwo',
      intro: 'Pompa wysokiego ciśnienia tłoczy olej napędowy do szyny (rail) pod ciśnieniem do ok. 2000 bar. Sterownik silnika otwiera wtryskiwacze elektrycznie kilka razy na cykl. Nadmiar paliwa wraca przelewami do zbiornika.',
      components: [
        ['Filtr paliwa', 'W komorze silnika, z separatorem wody', 'Zatrzymuje zanieczyszczenia i wodę', 'Zapchany: spadek mocy pod obciążeniem, P0087 (za niskie ciśnienie w szynie). Zimą parafina. Zwykle wymiana co ok. 30 tys. km lub wg planu'],
        ['Pompa wysokiego ciśnienia', 'Napędzana od rozrządu, z tyłu/boku silnika', 'Wytwarza ciśnienie w szynie', 'Zużycie od złego paliwa; opiłki niszczą wtryskiwacze. Nie naprawiać samemu'],
        ['Szyna (rail) z czujnikiem ciśnienia', 'Na górze silnika', 'Magazyn paliwa pod ciśnieniem', 'Uszkodzony czujnik: kody P0190–P0193, tryb awaryjny'],
        ['Wtryskiwacze', 'W głowicy, po jednym na cylinder', 'Podają precyzyjną dawkę paliwa', 'Zużycie: nierówna praca, dym, zwiększone przelewy, stuki. Korekty dawek widać w rozszerzonym OBD'],
        ['Zawór regulacji ciśnienia / dozujący', 'Na pompie lub na szynie', 'Reguluje ciśnienie i ilość paliwa', 'Zacinanie: falujące obroty, gaśnięcie'],
      ],
    },
    {
      id: 'air', name: 'Dolot, turbo i EGR', short: 'Turbo / EGR',
      intro: 'Powietrze przechodzi przez filtr, przepływomierz (MAF), turbosprężarkę, intercooler i przepustnicę do kolektora. Część spalin wraca do dolotu przez zawór i chłodnicę EGR, żeby obniżyć emisję NOx.',
      components: [
        ['Filtr powietrza', 'Obudowa po lewej stronie komory silnika', 'Oczyszcza powietrze', 'Zapchany: spadek mocy, większe spalanie. Najprostsza rzecz do sprawdzenia samemu'],
        ['Przepływomierz (MAF)', 'Za obudową filtra, na rurze dolotowej', 'Mierzy ilość zasysanego powietrza', 'Zabrudzony/uszkodzony: spadek mocy, czarny dym, kody P0100–P0104'],
        ['Turbosprężarka VGT', 'Przy kolektorze wydechowym, z tyłu silnika', 'Spręża powietrze; łopatki zmiennej geometrii regulują doładowanie', 'Zapieczone łopatki (sadza) → za niskie lub za wysokie doładowanie, tryb awaryjny (P0299/P0234). Wyciek oleju → niebieski dym'],
        ['Siłownik turbo', 'Na obudowie turbiny', 'Steruje łopatkami VGT', 'Elektryczny siłownik może tracić pozycję: kody P2562/P2563, P003A'],
        ['Intercooler i węże doładowania', 'Przód auta za zderzakiem + gumowe węże', 'Chłodzi sprężone powietrze', 'Pęknięty wąż / obejma: syk przy przyspieszaniu, olej na wężu, spadek mocy. Najczęstsza i najtańsza przyczyna trybu awaryjnego'],
        ['Zawór EGR i chłodnica EGR', 'Przy kolektorze, z przodu/boku silnika', 'Recyrkulacja spalin', 'Zawór zarasta sadzą (zacina się); chłodnica EGR może pęknąć i wpuszczać płyn chłodniczy do silnika'],
        ['Przepustnica dolotu', 'Przy kolektorze dolotowym', 'Wspomaga EGR i gasi silnik bez szarpnięcia', 'Zarośnięta: kody P02E0–P02E9, nierówna praca'],
      ],
    },
    {
      id: 'exhaust', name: 'Oczyszczanie spalin: DPF i AdBlue (SCR)', short: 'DPF / AdBlue',
      intro: 'Za turbiną spaliny przechodzą przez katalizator utleniający (DOC), filtr cząstek stałych (DPF), a dalej przez katalizator SCR, przed którym wtryskiwany jest AdBlue (roztwór mocznika 32,5%). Czujniki NOx przed i za SCR sprawdzają, czy układ działa. Usterka AdBlue po pewnym czasie blokuje ponowne uruchomienie silnika — dlatego komunikatów AdBlue nie wolno ignorować.',
      components: [
        ['DPF (filtr cząstek stałych)', 'Za turbiną, w jednym bloku z DOC', 'Zatrzymuje sadzę; okresowo ją wypala (regeneracja ~600°C)', 'Zapycha się przy krótkich trasach i przerywanych regeneracjach. Przerwane regeneracje rozcieńczają też olej paliwem'],
        ['Czujnik różnicy ciśnień DPF', 'Na ścianie grodziowej, dwie rurki do DPF', 'Mierzy, jak bardzo DPF jest zapchany', 'Uszkodzony czujnik lub pęknięta/zamieniona rurka daje fałszywe „zapchanie” (P2452–P2455)'],
        ['Czujniki temperatury spalin (EGT)', 'Przed turbo, przed i za DPF', 'Kontrola regeneracji', 'Uszkodzone przerywają regenerację (P0544–P0548, P2032/P2033, P242C/D)'],
        ['Zbiornik AdBlue z modułem pompy i grzałką', 'Z tyłu auta, wlew obok wlewu paliwa lub w bagażniku/pod podłogą', 'Magazynuje, podgrzewa i tłoczy AdBlue', 'Grzałka, czujnik poziomu i pompa to typowe usterki (P20B9, P203F, P208A, P20E8). Często wymiana całego modułu'],
        ['Dozownik (wtryskiwacz) AdBlue', 'Na rurze wydechowej przed SCR', 'Rozpyla AdBlue w spalinach', 'Krystalizacja mocznika blokuje dozownik (P208E, P20E8)'],
        ['Czujniki NOx (2 szt.)', 'Przed i za katalizatorem SCR', 'Mierzą tlenki azotu', 'Drogie i awaryjne (P2200–P2214, U029D/U029E)'],
        ['Katalizator SCR', 'W układzie wydechowym za dozownikiem', 'Redukuje NOx przy pomocy AdBlue', 'Spadek sprawności (P20EE) zwykle wynika z dozowania, jakości AdBlue lub czujnika NOx, rzadko z samego katalizatora'],
      ],
    },
    {
      id: 'cooling', name: 'Chłodzenie', short: 'Chłodzenie',
      intro: 'Pompa wody napędzana paskiem rozrządu tłoczy płyn przez silnik, termostat, chłodnicę, nagrzewnicę i chłodnicę EGR. Elektryczny wentylator włącza się według potrzeb.',
      components: [
        ['Zbiorniczek wyrównawczy', 'Komora silnika, z poziomami MIN/MAX', 'Pokazuje poziom płynu', 'Nigdy nie odkręcaj korka na gorącym silniku — płyn jest pod ciśnieniem i ma ponad 90°C'],
        ['Termostat', 'Przy głowicy', 'Utrzymuje temperaturę roboczą ok. 85–95°C', 'Zablokowany otwarty: silnik długo się grzeje, słabe ogrzewanie, P0128. Zamknięty: przegrzewanie'],
        ['Pompa wody', 'Za osłoną rozrządu', 'Wymusza obieg płynu', 'Wyciek z otworu kontrolnego, hałas łożyska. Wymieniana razem z rozrządem'],
        ['Chłodnica i wentylator', 'Przód auta', 'Oddaje ciepło', 'Zapchane lamele, niedziałający wentylator → przegrzewanie w korku'],
        ['Czujnik temperatury płynu (ECT)', 'Na głowicy', 'Informuje sterownik i wskaźnik', 'Fałszywe odczyty: P0116–P0118, zła praca na zimno'],
      ],
    },
    {
      id: 'transmission', name: 'Skrzynia automatyczna 8AT', short: 'Skrzynia AT',
      intro: '8-biegowa skrzynia Aisin z przekładnią hydrokinetyczną (konwerterem) i elektrohydraulicznym sterowaniem. Sterownik skrzyni (TCM) uczy się charakterystyki sprzęgieł (adaptacje). Błędy skrzyni zwykle nie są widoczne w podstawowym OBD — potrzebny skaner rozszerzony.',
      components: [
        ['Olej ATF', 'W skrzyni, brak klasycznego bagnetu', 'Smaruje, chłodzi i przenosi ciśnienie sterujące', 'Zużyty olej = szarpanie i opóźnienia. Producent podaje często „na cały okres eksploatacji”, warsztaty zalecają wymianę co ok. 60–80 tys. km'],
        ['Blok zaworowy z elektrozaworami', 'Wewnątrz skrzyni, od spodu', 'Steruje ciśnieniem sprzęgieł', 'Elektrozawory w skrzyniach Aisin to typowe źródło twardych i „pływających” zmian biegów'],
        ['Konwerter (sprzęgło hydrokinetyczne)', 'Między silnikiem a skrzynią', 'Płynne ruszanie, blokada przy stałej prędkości', 'Drgania przy 60–90 km/h przy lekkim gazie (shudder) mogą świadczyć o sprzęgle blokującym'],
        ['Czujniki prędkości i temperatury', 'W skrzyni', 'Dane dla TCM', 'Usterka: tryb awaryjny (stały bieg), P0715/P0720/P0711'],
        ['Sterownik TCM', 'Na skrzyni lub w komorze', 'Logika zmiany biegów, adaptacje', 'Po wymianie oleju lub naprawie wymaga resetu/uczenia adaptacji w serwisie'],
      ],
    },
    {
      id: 'electrical', name: 'Elektryka i Start/Stop', short: 'Elektryka',
      intro: 'Akumulator (AGM lub EFB zależnie od wyposażenia Start/Stop) jest monitorowany czujnikiem na klemie minusowej. Alternator ładuje „inteligentnie” — napięcie zmienia się w zależności od stanu akumulatora, więc 12,8 V w czasie jazdy nie zawsze oznacza usterkę.',
      components: [
        ['Akumulator', 'Komora silnika (lewa strona) — sprawdź u siebie', 'Rozruch i zasilanie przy zgaszonym silniku', 'Słaby akumulator robi „dziwne” błędy w wielu modułach, wyłącza Start/Stop. Po wymianie może być wymagane zarejestrowanie nowego akumulatora w systemie'],
        ['Czujnik akumulatora (IBS)', 'Na klemie minusowej', 'Mierzy prąd i stan naładowania', 'Uszkodzony: błędne ładowanie, Start/Stop nieaktywny'],
        ['Alternator', 'Przód silnika, napęd paskiem wielorowkowym', 'Ładowanie', 'Zużyte szczotki/regulator, sprzęgiełko jednokierunkowe (terkotanie)'],
        ['Rozrusznik', 'Przy skrzyni', 'Rozruch', 'Wolne kręcenie częściej = akumulator lub masy niż sam rozrusznik'],
        ['Masy i złącza', 'Silnik–nadwozie, akumulator–nadwozie', 'Obwód powrotny prądu', 'Skorodowane masy dają losowe błędy'],
      ],
    },
    {
      id: 'brakes', name: 'Hamulce i hamulec postojowy EPB', short: 'Hamulce',
      intro: 'Tarcze z przodu i z tyłu, elektryczny hamulec postojowy z silniczkami na tylnych zaciskach, ABS/ESP. Wymiana tylnych klocków wymaga cofnięcia tłoczków trybem serwisowym (skaner lub procedura z menu/przycisków) — nie wolno wciskać tłoczka na siłę.',
      components: [
        ['Klocki i tarcze', 'Przy kołach', 'Hamowanie', 'Zużycie, rant na tarczy, bicie (pulsowanie pedału)'],
        ['Zaciski tylne z silnikami EPB', 'Tylne koła', 'Hamowanie + postojowy', 'Zapiekanie prowadnic, „trzymający” hamulec, błędy silniczka'],
        ['Płyn hamulcowy', 'Zbiorniczek przy grodzi', 'Przenosi siłę', 'Chłonie wodę — wymiana co 24 miesiące'],
        ['Czujniki ABS', 'Przy każdym kole', 'Prędkość kół', 'Brud/korozja: kontrolki ABS/ESP, kody C0035–C0050'],
      ],
    },
    {
      id: 'suspension', name: 'Zawieszenie i układ kierowniczy', short: 'Zawieszenie',
      intro: 'Z przodu kolumny MacPhersona, z tyłu zawieszenie wielowahaczowe. Elektryczne wspomaganie kierownicy (EPS).',
      components: [
        ['Łączniki stabilizatora', 'Przód i tył', 'Łączą stabilizator z amortyzatorem/wahaczem', 'Najczęstszy stuk na drobnych nierównościach. Tania, prosta wymiana'],
        ['Tuleje wahaczy', 'Wahacze przednie i tylne', 'Tłumią drgania', 'Pływanie auta, stuki przy hamowaniu'],
        ['Amortyzatory i poduszki górne', 'Kolumny', 'Tłumienie', 'Wycieki oleju, bujanie, stuk przy skręcie'],
        ['Przekładnia kierownicza z EPS', 'Pod silnikiem', 'Kierowanie ze wspomaganiem', 'Stuki z przekładni, błędy wspomagania'],
      ],
    },
    {
      id: 'hvac', name: 'Klimatyzacja i ogrzewanie', short: 'Klima',
      intro: 'Klimatyzacja na czynniku R1234yf (droższy niż stary R134a, serwis tylko w warsztacie z odpowiednią stacją). Ogrzewanie z nagrzewnicy zasilanej płynem chłodniczym.',
      components: [
        ['Sprężarka', 'Przód silnika, napęd paskiem', 'Tłoczy czynnik', 'Wycieki, brak smarowania przy niskim poziomie czynnika'],
        ['Skraplacz', 'Przed chłodnicą', 'Oddaje ciepło', 'Uszkodzenia od kamieni → wyciek'],
        ['Filtr kabinowy', 'Za schowkiem pasażera', 'Filtruje powietrze do kabiny', 'Zapchany: słaby nadmuch, zaparowane szyby. Wymiana DIY ~15 min'],
        ['Silniczki klapek', 'W bloku nagrzewnicy', 'Mieszają ciepłe/zimne powietrze', 'Różna temperatura stron, stukanie w desce'],
      ],
    },
  ];
})(globalThis.ID = globalThis.ID || {});
