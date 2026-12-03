/*
 * DANE: objawy (punkt wejścia użytkownika).
 * candidates: [[problemId, waga a priori 1–5]] — jak często ten objaw wynika z danej usterki w tym modelu.
 * urgent: komunikat bezpieczeństwa wyświetlany zanim użytkownik zacznie diagnozę.
 * obdFirst: true → aplikacja zaleca najpierw odczyt kodów błędów.
 * questions: pytania doprecyzowujące (E2.7). Odpowiedź zmienia punkty hipotez o `adjust` [[id, ±1–3]].
 *   Ujemna korekta nie dodaje nowej hipotezy — tylko osłabia istniejącą. Id pytań: prefiks q_, globalnie unikalne.
 */
(function (ID) {
  ID.data = ID.data || {};
  ID.data.symptoms = [
    { id: 's_power', system: 'air', title: 'Utrata mocy / tryb awaryjny', hint: 'Auto nagle słabnie, nie przekracza ok. 2500–3000 obr/min, czasem komunikat „Zmniejszona moc”.', obdFirst: true,
      questions: [
        { id: 'q_power_when', text: 'Jak wygląda utrata mocy?', options: [
          { id: 'sudden', label: 'Nagle przy mocnym przyspieszaniu, po ponownym uruchomieniu silnika wraca', adjust: [['boost_leak', 2], ['turbo_vgt', 2], ['dpf_clogged', -1]] },
          { id: 'gradual', label: 'Stopniowo, od tygodni coraz słabiej', adjust: [['dpf_clogged', 2], ['maf_sensor', 1], ['fuel_filter', 1], ['egr_valve', 1]] },
          { id: 'cold', label: 'Głównie w mróz albo krótko po tankowaniu', adjust: [['fuel_filter', 3], ['boost_leak', -1]] },
        ] },
      ],
      candidates: [['boost_leak', 5], ['turbo_vgt', 4], ['dpf_clogged', 4], ['maf_sensor', 3], ['egr_valve', 3], ['fuel_filter', 3], ['rail_pressure', 2], ['injectors', 1]] },
    { id: 's_cel', system: 'engine', title: 'Świeci kontrolka silnika', hint: 'Żółta kontrolka „check engine”. Bez kodu błędu to zgadywanie — zacznij od odczytu.', obdFirst: true,
      urgent: 'Jeśli kontrolka MIGA — ogranicz obciążenie i jak najszybciej zjedź do serwisu.',
      candidates: [['boost_leak', 2], ['egr_valve', 2], ['dpf_sensor', 2], ['egt_sensor', 2], ['nox_sensor', 2], ['glow_plugs', 2], ['maf_sensor', 2], ['thermostat', 1]] },
    { id: 's_dpf', system: 'exhaust', title: 'Kontrolka lub komunikat DPF', hint: 'Kontrolka filtra cząstek stałych albo komunikat o czyszczeniu filtra.',
      candidates: [['dpf_clogged', 5], ['dpf_sensor', 3], ['egt_sensor', 3], ['oil_dilution', 2], ['egr_valve', 1], ['injectors', 1]] },
    { id: 's_adblue', system: 'exhaust', title: 'Komunikat AdBlue / „Serwis układu emisji”', hint: 'Często z licznikiem kilometrów do blokady ponownego uruchomienia silnika.', obdFirst: true,
      urgent: 'Gdy licznik dojdzie do zera, silnika nie uruchomisz ponownie po zgaszeniu. Umów serwis z wyprzedzeniem.',
      candidates: [['adblue_tank', 5], ['adblue_fluid', 4], ['adblue_doser', 4], ['nox_sensor', 4], ['battery_weak', 1]] },
    { id: 's_nostart', system: 'engine', title: 'Trudny rozruch lub nie odpala', hint: 'Długo kręci, nie łapie, odpala dopiero po kilku próbach.',
      urgent: 'Jeśli wcześniej był licznik AdBlue — brak rozruchu może być blokadą emisyjną, a nie usterką mechaniczną.',
      questions: [
        { id: 'q_start_crank', text: 'Jak kręci rozrusznik?', options: [
          { id: 'slow', label: 'Wolno, ospale', adjust: [['battery_weak', 3], ['glow_plugs', -1], ['rail_pressure', -1]] },
          { id: 'normal', label: 'Normalnie szybko, ale silnik nie łapie', adjust: [['battery_weak', -2], ['rail_pressure', 2], ['fuel_filter', 1], ['glow_plugs', 1]] },
        ] },
        { id: 'q_start_temp', text: 'Kiedy jest problem z rozruchem?', options: [
          { id: 'cold', label: 'Na zimnym silniku, zwłaszcza w mróz', adjust: [['glow_plugs', 2], ['battery_weak', 1], ['fuel_filter', 1]] },
          { id: 'hot', label: 'Na ciepłym silniku (np. po krótkim postoju)', adjust: [['rail_pressure', 2], ['injectors', 1], ['glow_plugs', -2]] },
          { id: 'always', label: 'Zawsze, bez względu na temperaturę', adjust: [['battery_weak', 1], ['timing', 1]] },
        ] },
      ],
      candidates: [['battery_weak', 5], ['glow_plugs', 4], ['fuel_filter', 3], ['rail_pressure', 3], ['timing', 2], ['injectors', 2], ['adblue_tank', 1]] },
    { id: 's_rough', system: 'engine', title: 'Nierówna praca, drgania, szarpanie', hint: 'Na postoju, na zimno lub przy stałej prędkości.',
      questions: [
        { id: 'q_rough_when', text: 'Kiedy jest najgorzej?', options: [
          { id: 'cold', label: 'Na zimno, po kilku minutach mija', adjust: [['glow_plugs', 2], ['injectors', 1]] },
          { id: 'idle_hot', label: 'Na ciepłym silniku na postoju', adjust: [['injectors', 2], ['egr_valve', 1], ['glow_plugs', -1]] },
          { id: 'move', label: 'Przy ruszaniu, przełączaniu D↔R, puszczaniu gazu', adjust: [['engine_mounts', 3], ['injectors', -1]] },
        ] },
      ],
      candidates: [['injectors', 4], ['glow_plugs', 3], ['egr_valve', 3], ['engine_mounts', 3], ['fuel_filter', 2], ['timing', 1]] },
    { id: 's_smoke_black', system: 'air', title: 'Czarny dym z wydechu', hint: 'Zwłaszcza przy przyspieszaniu. Sprawny diesel z DPF praktycznie nie dymi.',
      candidates: [['boost_leak', 4], ['maf_sensor', 3], ['egr_valve', 3], ['turbo_vgt', 3], ['injectors', 3]] },
    { id: 's_smoke_white', system: 'cooling', title: 'Biały dym po rozgrzaniu', hint: 'Para w mroźny poranek jest normalna. Niepokojący jest dym, który nie znika po rozgrzaniu, zwłaszcza słodko pachnący.',
      urgent: 'Biały dym + ubytek płynu chłodniczego = ryzyko poważnej awarii. Ogranicz jazdę.',
      candidates: [['egr_cooler_leak', 5], ['glow_plugs', 3], ['injectors', 3], ['thermostat', 1]] },
    { id: 's_smoke_blue', system: 'engine', title: 'Niebieski dym / zapach spalonego oleju', hint: 'Niebieskawy dym przy przyspieszaniu lub po postoju na jałowym.',
      candidates: [['turbo_vgt', 4], ['oil_leak', 4], ['oil_dilution', 2]] },
    { id: 's_overheat', system: 'cooling', title: 'Przegrzewanie silnika', hint: 'Wskaźnik temperatury wysoko lub komunikat o temperaturze.',
      urgent: 'Czerwona kontrolka temperatury: zatrzymaj się bezpiecznie i zgaś silnik. Nie odkręcaj korka zbiorniczka na gorącym silniku.',
      questions: [
        { id: 'q_heat_when', text: 'Kiedy rośnie temperatura?', options: [
          { id: 'idle', label: 'W korku lub na postoju; w trasie jest dobrze', adjust: [['overheat_fan', 3], ['coolant_leak', -1]] },
          { id: 'load', label: 'W trasie, pod obciążeniem lub pod górę', adjust: [['coolant_leak', 1], ['egr_cooler_leak', 1], ['overheat_fan', -1]] },
          { id: 'jump', label: 'Wskaźnik nagle skacze i zaraz wraca', adjust: [['coolant_sensor', 3], ['overheat_fan', -1]] },
        ] },
      ],
      candidates: [['overheat_fan', 5], ['coolant_leak', 4], ['egr_cooler_leak', 3], ['coolant_sensor', 2], ['thermostat', 2]] },
    { id: 's_cold', system: 'cooling', title: 'Długo się nagrzewa / słabe ogrzewanie', hint: 'Wskaźnik ledwo dochodzi do połowy, zimą w kabinie chłodno.',
      candidates: [['thermostat', 5], ['coolant_sensor', 3], ['coolant_leak', 2]] },
    { id: 's_coolant', system: 'cooling', title: 'Ubywa płynu chłodniczego', hint: 'Trzeba dolewać do zbiorniczka.',
      candidates: [['coolant_leak', 5], ['egr_cooler_leak', 4], ['overheat_fan', 1]] },
    { id: 's_oil', system: 'engine', title: 'Poziom oleju rośnie albo ubywa', hint: 'Olej powyżej MAX (często z zapachem ropy) albo trzeba go dolewać.',
      urgent: 'Olej powyżej MAX w dieslu z DPF może oznaczać rozcieńczenie paliwem — nie zwlekaj z wymianą.',
      candidates: [['oil_dilution', 4], ['oil_leak', 4], ['dpf_clogged', 2], ['turbo_vgt', 1]] },
    { id: 's_shift', system: 'transmission', title: 'Szarpanie lub twarde zmiany biegów', hint: 'Uderzenie przy wrzucaniu D/R, twarde redukcje, opóźnione wejście biegu.',
      questions: [
        { id: 'q_shift_temp', text: 'Kiedy skrzynia zachowuje się gorzej?', options: [
          { id: 'cold', label: 'Na zimno, po rozgrzaniu jest lepiej', adjust: [['atf_old', 2]] },
          { id: 'hot', label: 'Po rozgrzaniu albo w długiej trasie', adjust: [['atf_old', 1], ['trans_solenoid', 2]] },
          { id: 'thump', label: 'Głównie uderzenie przy D↔R, czuć je w całym nadwoziu', adjust: [['engine_mounts', 2], ['trans_solenoid', -1]] },
        ] },
      ],
      candidates: [['atf_old', 5], ['trans_solenoid', 3], ['engine_mounts', 3], ['battery_weak', 1]] },
    { id: 's_translimp', system: 'transmission', title: 'Skrzynia na jednym biegu / komunikat skrzyni', hint: 'Nie zmienia biegów, komunikat o usterce skrzyni.',
      candidates: [['trans_solenoid', 5], ['atf_old', 2], ['battery_weak', 2]] },
    { id: 's_battery', system: 'electrical', title: 'Słaby rozruch, Start/Stop nie działa, auto się rozładowuje', hint: 'Wolno kręci, po kilku dniach postoju nie odpala, losowe komunikaty.',
      questions: [
        { id: 'q_batt_when', text: 'Kiedy akumulator „nie daje rady”?', options: [
          { id: 'parked', label: 'Po kilku dniach postoju; przy codziennej jeździe jest dobrze', adjust: [['parasitic_drain', 2], ['alternator', -1]] },
          { id: 'daily', label: 'Też przy codziennej jeździe', adjust: [['alternator', 2], ['battery_weak', 1], ['parasitic_drain', -1]] },
        ] },
      ],
      candidates: [['battery_weak', 5], ['parasitic_drain', 3], ['alternator', 3]] },
    { id: 's_whistle', system: 'air', title: 'Syk lub gwizd przy przyspieszaniu', hint: 'Dźwięk narasta z obrotami pod obciążeniem.',
      candidates: [['boost_leak', 5], ['turbo_vgt', 3]] },
    { id: 's_fuel', system: 'engine', title: 'Zwiększone spalanie', hint: 'Wyraźnie więcej niż zwykle przy tym samym stylu jazdy.',
      candidates: [['thermostat', 3], ['dpf_clogged', 3], ['injectors', 3], ['maf_sensor', 2], ['boost_leak', 2], ['epb_caliper', 2]] },
    { id: 's_knock', system: 'suspension', title: 'Stuki z zawieszenia', hint: 'Na nierównościach, przy skręcie, przy ruszaniu.',
      candidates: [['suspension_links', 5], ['engine_mounts', 2], ['brake_wear', 1]] },
    { id: 's_brake', system: 'brakes', title: 'Hamulce: pisk, pulsowanie, komunikat EPB', hint: 'Dźwięki, drgania przy hamowaniu, grzanie koła, błąd hamulca postojowego.',
      candidates: [['brake_wear', 5], ['epb_caliper', 4]] },
    { id: 's_ac', system: 'hvac', title: 'Klimatyzacja słabo chłodzi', hint: 'Z nawiewów leci letnie powietrze lub nadmuch jest słaby.',
      candidates: [['ac_refrigerant', 5], ['overheat_fan', 2]] },
  ];
})(globalThis.ID = globalThis.ID || {});
