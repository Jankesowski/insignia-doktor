/*
 * DANE: kanały (parametry live data) i reguły analizy logów OBD.
 *
 * channels: rozpoznawanie kolumn z różnych aplikacji (Car Scanner, Torque, OBD Auto Doctor, OPL Monitor…)
 *   po nazwie kolumny (wyrażenia regularne PL/EN). Kolejność ma znaczenie — warianty „zadane”
 *   sprawdzane są przed „rzeczywistymi”. kind decyduje o normalizacji jednostek.
 * rules: reguły diagnostyczne. Każda zwraca znalezisko lub null. Znalezisko może mieć `at` — indeksy
 *   próbek, które uruchomiły regułę (UI zaznacza je na wykresie). `plot` — kanały do pokazania (domyślnie `needs`). Progi są ORIENTACYJNE
 *   i zebrane w `T`, żeby łatwo je było korygować bez dotykania logiki.
 */
(function (ID) {
  ID.data = ID.data || {};

  ID.data.channels = [
    { key: 'time', kind: 'time', label: 'Czas', re: /^(time|czas|seconds|sekundy|timestamp|device time|gps time|elapsed)/i },
    { key: 'rpm', kind: 'none', label: 'Obroty silnika', unit: 'obr/min', re: /(engine\s*(rpm|speed)|obroty|^rpm|\brpm\b|prędkość obrotowa)/i },
    { key: 'speed', kind: 'speed', label: 'Prędkość', unit: 'km/h', re: /(vehicle speed|speed \(obd\)|prędkość pojazdu|^speed|^prędkość)/i },
    { key: 'coolant', kind: 'temp', label: 'Temp. płynu chłodniczego', unit: '°C', re: /(coolant|płyn\w* chłodz|\bECT\b)/i },
    { key: 'oil_temp', kind: 'temp', label: 'Temp. oleju silnika', unit: '°C', re: /(engine oil temp|temperatura oleju silnika|^oil temp)/i },
    { key: 'trans_temp', kind: 'temp', label: 'Temp. oleju skrzyni', unit: '°C', re: /(trans\w*.*temp|\bATF\b|temperatura oleju skrzyni|skrzyni.*temp)/i },
    { key: 'iat', kind: 'temp', label: 'Temp. powietrza dolotowego', unit: '°C', re: /(intake air temp|temperatura powietrza (dolot|zasys)|\bIAT\b)/i },
    { key: 'ambient', kind: 'temp', label: 'Temp. otoczenia', unit: '°C', re: /(ambient|otoczenia|zewnętrzna)/i },
    { key: 'adblue_temp', kind: 'temp', label: 'Temp. AdBlue', unit: '°C', re: /((adblue|reductant|\bDEF\b|mocznik).*temp)/i },
    { key: 'egt', kind: 'temp', label: 'Temp. spalin', unit: '°C', multi: true, re: /(exhaust gas temp|\bEGT\b|temperatura spalin)/i },
    { key: 'maf_des', kind: 'flow', label: 'Przepływ powietrza zadany', unit: 'g/s', re: /((desired|commanded|zadany|specified|target).*(air ?flow|maf|przepływ)|(air ?flow|maf|przepływ).*(desired|commanded|zadany|specified|target))/i },
    { key: 'maf', kind: 'flow', label: 'Przepływ powietrza (MAF)', unit: 'g/s', re: /(mass air ?flow|\bMAF\b|przepływ powietrza|air flow rate)/i },
    { key: 'boost_des', kind: 'pressure', label: 'Doładowanie zadane', unit: 'kPa', re: /((desired|commanded|zadane|specified|target).*(boost|manifold|doładow|ciśnienie w kolektorze)|(boost|doładow).*(desired|commanded|zadane|specified|target))/i },
    { key: 'boost', kind: 'pressure', label: 'Doładowanie / ciśnienie w kolektorze', unit: 'kPa', re: /(boost|turbo pressure|intake manifold (absolute )?pressure|\bMAP\b|doładowani|ciśnienie w kolektorze)/i },
    { key: 'rail_des', kind: 'rail', label: 'Ciśnienie w szynie zadane', unit: 'bar', re: /((desired|commanded|zadane|specified|target).*(rail|fuel pressure|ciśnienie paliwa)|(rail|ciśnienie paliwa).*(desired|commanded|zadane|specified|target))/i },
    { key: 'rail', kind: 'rail', label: 'Ciśnienie w szynie', unit: 'bar', re: /(fuel rail|rail pressure|ciśnienie (paliwa|w szynie)|fuel pressure)/i },
    { key: 'dpf_soot', kind: 'none', label: 'Zapełnienie DPF', unit: '', re: /(soot|sadz|DPF (load|fill)|zapełnienie)/i },
    { key: 'dpf_dp', kind: 'pressure', label: 'Różnica ciśnień DPF', unit: 'kPa', re: /((differential|różnic\w*).*(pressure|ciśn)|DPF.*(pressure|ciśn))/i },
    { key: 'regen_dist', kind: 'none', label: 'Dystans od regeneracji', unit: 'km', re: /((distance|dystans|km).*(regen)|(regen).*(distance|dystans))/i },
    { key: 'egr_cmd', kind: 'none', label: 'EGR zadane', unit: '%', re: /((commanded|desired|zadan\w*|target).*EGR|EGR.*(commanded|desired|zadan\w*|target))/i },
    { key: 'egr_act', kind: 'none', label: 'EGR rzeczywiste', unit: '%', re: /(\bEGR\b)/i },
    { key: 'nox_up', kind: 'none', label: 'NOx przed SCR', unit: 'ppm', re: /(NOx.*(sensor 1|S1|\b1\b|upstream|przed|pre))/i },
    { key: 'nox_down', kind: 'none', label: 'NOx za SCR', unit: 'ppm', re: /(NOx.*(sensor 2|S2|\b2\b|downstream|za |post))/i },
    { key: 'adblue_level', kind: 'none', label: 'Poziom AdBlue', unit: '%', re: /((adblue|reductant|\bDEF\b).*(level|poziom))/i },
    { key: 'voltage', kind: 'none', label: 'Napięcie', unit: 'V', re: /(control module voltage|module voltage|battery|akumulat|napięcie|voltage)/i },
    { key: 'load', kind: 'none', label: 'Obciążenie silnika', unit: '%', re: /(engine load|obciążenie)/i },
    { key: 'pedal', kind: 'none', label: 'Pedał gazu', unit: '%', re: /(accelerator|pedał|pedal position)/i },
  ];

  // Progi orientacyjne — można korygować bez zmiany logiki reguł.
  var T = ID.data.thresholds = {
    warmCoolantMin: 80, overheat: 105, warmupSeconds: 900,
    boostDevKpa: 15, overboostKpa: 20, mapFullLoadMinKpa: 150,
    railDevBar: 100, railOverBar: 150, railCrankMinBar: 200,
    mafDevRatio: 0.2, egrDevPct: 15,
    sootPctHigh: 80, dpHighKpa: 25, dpEngineOffKpa: 0.5,
    egtColdSpread: 15,
    battRest: 12.4, battRestBad: 12.2, battCrank: 9.6, chargeLow: 12.9, chargeHigh: 15.2,
    transHot: 115, noxRatio: 0.5, adblueLow: 10,
  };

  function med(a) { var b = a.filter(isFinite).sort(function (x, y) { return x - y; }); if (!b.length) return NaN; var m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; }
  function idx(s, pred) { var out = []; for (var i = 0; i < s.n; i++) if (pred(i)) out.push(i); return out; }
  function v(s, k, i) { var a = s.ch[k]; return a ? a[i] : NaN; }
  function has(s, k) { return !!s.ch[k] && s.ch[k].some(isFinite); }
  function f1(x) { return Math.round(x * 10) / 10; }
  function highLoad(s, i) {
    var r = v(s, 'rpm', i);
    var p = v(s, 'pedal', i), l = v(s, 'load', i);
    var heavy = (isFinite(p) && p > 70) || (isFinite(l) && l > 70);
    if (!isFinite(p) && !isFinite(l)) heavy = true; // brak danych o obciążeniu — bierzemy wszystkie próbki z obrotów
    return r > 1800 && heavy;
  }

  ID.data.rules = [
    { id: 'coolant_low_temp', title: 'Silnik nie osiąga temperatury roboczej', severity: 'warn', needs: ['coolant'], plot: ['coolant', 'speed'],
      run: function (s) {
        var t0 = s.t[0];
        var late = idx(s, function (i) { return s.t[i] - t0 > T.warmupSeconds && (!has(s, 'speed') || v(s, 'speed', i) > 40); });
        if (late.length < 10) return null;
        var m = med(late.map(function (i) { return v(s, 'coolant', i); }));
        if (m < T.warmCoolantMin) return { detail: 'Po ' + Math.round(T.warmupSeconds / 60) + ' min jazdy mediana temperatury płynu to ' + f1(m) + '°C (oczekiwane ok. 85–95°C).', value: m, at: late };
        return null;
      } },
    { id: 'coolant_overheat', title: 'Przegrzanie silnika w logu', severity: 'stop', needs: ['coolant'],
      run: function (s) { var m = Math.max.apply(null, s.ch.coolant.filter(isFinite)); return m > T.overheat ? { detail: 'Maksymalna temperatura płynu ' + f1(m) + '°C.', value: m, at: idx(s, function (i) { return v(s, 'coolant', i) > T.overheat; }) } : null; } },
    { id: 'boost_under', title: 'Doładowanie poniżej wartości zadanej', severity: 'high', needs: ['boost'], plot: ['boost', 'boost_des', 'rpm', 'pedal'],
      run: function (s) {
        var hl = idx(s, function (i) { return highLoad(s, i); });
        if (has(s, 'boost_des')) {
          var d = hl.map(function (i) { return v(s, 'boost_des', i) - v(s, 'boost', i); }).filter(isFinite);
          if (d.length < 5) return null;
          var m = med(d);
          return m > T.boostDevKpa ? { detail: 'Przy obciążeniu doładowanie rzeczywiste jest średnio o ' + f1(m) + ' kPa (' + f1(m / 100) + ' bar) niższe od zadanego (' + d.length + ' próbek).', value: m, at: hl.filter(function (i) { return v(s, 'boost_des', i) - v(s, 'boost', i) > T.boostDevKpa; }) } : null;
        }
        if (s.absMap && hl.length >= 5) {
          var mx = Math.max.apply(null, hl.map(function (i) { return v(s, 'boost', i); }).filter(isFinite));
          return mx < T.mapFullLoadMinKpa ? { detail: 'Brak wartości zadanej; maksymalne ciśnienie w kolektorze przy obciążeniu tylko ' + f1(mx) + ' kPa abs. (sprawny silnik zwykle osiąga znacznie więcej). Wynik orientacyjny.', value: mx, weak: true, at: hl } : null;
        }
        return null;
      } },
    { id: 'boost_over', title: 'Doładowanie przekracza wartość zadaną (overboost)', severity: 'high', needs: ['boost', 'boost_des'], plot: ['boost', 'boost_des', 'rpm'],
      run: function (s) {
        var over = idx(s, function (i) { return v(s, 'boost', i) - v(s, 'boost_des', i) > T.overboostKpa; });
        return over.length >= 3 ? { detail: 'Doładowanie przekroczyło zadane o ponad ' + T.overboostKpa + ' kPa w ' + over.length + ' próbkach — typowe dla zacinającej się kierownicy VGT.', value: over.length, at: over } : null;
      } },
    { id: 'rail_under', title: 'Ciśnienie paliwa w szynie poniżej zadanego', severity: 'high', needs: ['rail'], plot: ['rail', 'rail_des', 'rpm'],
      run: function (s) {
        var crank = idx(s, function (i) { var r = v(s, 'rpm', i); return r > 30 && r < 450; });
        if (crank.length >= 2) {
          var cm = Math.max.apply(null, crank.map(function (i) { return v(s, 'rail', i); }).filter(isFinite));
          if (isFinite(cm) && cm < T.railCrankMinBar) return { detail: 'Podczas rozruchu ciśnienie w szynie doszło tylko do ' + Math.round(cm) + ' bar.', value: cm, at: crank };
        }
        if (!has(s, 'rail_des')) return null;
        var hi = idx(s, function (i) { return v(s, 'rail_des', i) > 600; });
        var d = hi.map(function (i) { return v(s, 'rail_des', i) - v(s, 'rail', i); }).filter(isFinite);
        if (d.length < 5) return null;
        var m = med(d);
        return m > T.railDevBar ? { detail: 'Pod obciążeniem ciśnienie rzeczywiste średnio o ' + Math.round(m) + ' bar niższe od zadanego.', value: m, at: hi.filter(function (i) { return v(s, 'rail_des', i) - v(s, 'rail', i) > T.railDevBar; }) } : null;
      } },
    { id: 'rail_over', title: 'Ciśnienie paliwa w szynie powyżej zadanego', severity: 'high', needs: ['rail', 'rail_des'], plot: ['rail', 'rail_des', 'rpm'],
      run: function (s) { var o = idx(s, function (i) { return v(s, 'rail', i) - v(s, 'rail_des', i) > T.railOverBar; }); return o.length >= 3 ? { detail: 'Ciśnienie przekracza zadane o ponad ' + T.railOverBar + ' bar w ' + o.length + ' próbkach.', value: o.length, at: o } : null; } },
    { id: 'maf_dev', title: 'Przepływ powietrza poniżej zadanego', severity: 'warn', needs: ['maf', 'maf_des'], plot: ['maf', 'maf_des', 'rpm'],
      run: function (s) {
        var hl = idx(s, function (i) { return highLoad(s, i) && v(s, 'maf_des', i) > 0; });
        var dev = function (i) { return (v(s, 'maf_des', i) - v(s, 'maf', i)) / v(s, 'maf_des', i); };
        var d = hl.map(dev).filter(isFinite);
        if (d.length < 5) return null; var m = med(d);
        return m > T.mafDevRatio ? { detail: 'Przy obciążeniu przepływ rzeczywisty jest średnio o ' + Math.round(m * 100) + '% niższy od zadanego.', value: m, at: hl.filter(function (i) { return dev(i) > T.mafDevRatio; }) } : null;
      } },
    { id: 'egr_dev', title: 'Zawór EGR nie nadąża za sterowaniem', severity: 'warn', needs: ['egr_cmd', 'egr_act'],
      run: function (s) {
        var all = idx(s, function (i) { return isFinite(v(s, 'egr_cmd', i)) && isFinite(v(s, 'egr_act', i)); });
        if (all.length < 10) return null;
        var bad = all.filter(function (i) { return Math.abs(v(s, 'egr_cmd', i) - v(s, 'egr_act', i)) > T.egrDevPct; });
        var r = bad.length / all.length;
        return r > 0.2 ? { detail: 'W ' + Math.round(r * 100) + '% próbek pozycja EGR różni się od zadanej o ponad ' + T.egrDevPct + ' pkt %.', value: r, at: bad } : null;
      } },
    { id: 'dpf_soot_high', title: 'Wysokie zapełnienie DPF', severity: 'high', needs: ['dpf_soot'],
      run: function (s) {
        var mx = Math.max.apply(null, s.ch.dpf_soot.filter(isFinite));
        if (s.units.dpf_soot === '%' && mx > T.sootPctHigh) return { detail: 'Zapełnienie DPF do ' + Math.round(mx) + '%.', value: mx, at: idx(s, function (i) { return v(s, 'dpf_soot', i) > T.sootPctHigh; }) };
        return null;
      } },
    { id: 'dpf_dp_high', title: 'Wysoka różnica ciśnień na DPF', severity: 'high', needs: ['dpf_dp', 'rpm'],
      run: function (s) {
        var at = idx(s, function (i) { return v(s, 'rpm', i) > 2700; });
        var hi = at.map(function (i) { return v(s, 'dpf_dp', i); }).filter(isFinite);
        if (hi.length < 3) return null; var m = med(hi);
        return m > T.dpHighKpa ? { detail: 'Przy obrotach powyżej 2700 obr/min różnica ciśnień DPF ok. ' + f1(m) + ' kPa.', value: m, at: at } : null;
      } },
    { id: 'dpf_dp_engine_off', title: 'Czujnik ciśnienia DPF pokazuje wartość przy zgaszonym silniku', severity: 'warn', needs: ['dpf_dp', 'rpm'],
      run: function (s) {
        var at = idx(s, function (i) { return v(s, 'rpm', i) === 0; });
        var off = at.map(function (i) { return v(s, 'dpf_dp', i); }).filter(isFinite);
        if (off.length < 3) return null; var m = med(off);
        return Math.abs(m) > T.dpEngineOffKpa ? { detail: 'Przy zgaszonym silniku czujnik wskazuje ' + f1(m) + ' kPa (powinno być ok. 0).', value: m, at: at } : null;
      } },
    { id: 'egt_cold_mismatch', title: 'Czujniki temperatury spalin niespójne na zimno', severity: 'warn', needs: ['egt'],
      run: function (s) {
        var keys = Object.keys(s.ch).filter(function (k) { return k.indexOf('egt') === 0; });
        if (!keys.length) return null;
        var off = has(s, 'rpm') ? idx(s, function (i) { return v(s, 'rpm', i) === 0; }) : [0, 1, 2];
        if (!off.length) return null;
        var vals = keys.map(function (k) { return med(off.map(function (i) { return s.ch[k][i]; })); }).filter(isFinite);
        if (!vals.length) return null;
        var mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals);
        if (mn < -30 || mx > 900) return { detail: 'Przy zgaszonym silniku któryś czujnik pokazuje wartość skrajną (' + Math.round(mn) + '…' + Math.round(mx) + '°C).', value: mx, at: off };
        if (vals.length > 1 && mx - mn > T.egtColdSpread && mx < 60) return { detail: 'Na zimno czujniki różnią się o ' + Math.round(mx - mn) + '°C.', value: mx - mn, at: off };
        return null;
      } },
    { id: 'batt_rest_low', title: 'Niskie napięcie akumulatora przed rozruchem', severity: 'warn', needs: ['voltage', 'rpm'], plot: ['voltage', 'rpm'],
      run: function (s) {
        var at = idx(s, function (i) { return v(s, 'rpm', i) === 0; });
        var off = at.map(function (i) { return v(s, 'voltage', i); }).filter(isFinite);
        if (off.length < 2) return null; var m = med(off);
        return m < T.battRest ? { detail: 'Napięcie przy zgaszonym silniku ' + f1(m) + ' V' + (m < T.battRestBad ? ' — akumulator mocno rozładowany lub zużyty.' : ' — akumulator niedoładowany.'), value: m, at: at } : null;
      } },
    { id: 'batt_crank_low', title: 'Duży spadek napięcia przy rozruchu', severity: 'warn', needs: ['voltage'], plot: ['voltage', 'rpm'],
      run: function (s) {
        var crank = has(s, 'rpm') ? idx(s, function (i) { var r = v(s, 'rpm', i); return r > 0 && r < 450; }) : [];
        var vals = (crank.length ? crank : idx(s, function () { return true; })).map(function (i) { return v(s, 'voltage', i); }).filter(isFinite);
        if (!vals.length) return null; var m = Math.min.apply(null, vals);
        return m < T.battCrank && m > 3 ? { detail: 'Minimalne napięcie przy rozruchu ' + f1(m) + ' V.', value: m, at: idx(s, function (i) { return v(s, 'voltage', i) < T.battCrank && v(s, 'voltage', i) > 3; }) } : null;
      } },
    { id: 'charge_low', title: 'Niskie napięcie ładowania', severity: 'high', needs: ['voltage', 'rpm'], plot: ['voltage', 'rpm'],
      run: function (s) {
        var at = idx(s, function (i) { return v(s, 'rpm', i) > 700; });
        var run = at.map(function (i) { return v(s, 'voltage', i); }).filter(isFinite);
        if (run.length < 20) return null; var m = med(run);
        return m < T.chargeLow ? { detail: 'Przy pracującym silniku mediana napięcia ' + f1(m) + ' V. Ładowanie jest „inteligentne”, ale tak niska wartość przez cały log jest podejrzana.', value: m, at: at.filter(function (i) { return v(s, 'voltage', i) < T.chargeLow; }) } : null;
      } },
    { id: 'charge_high', title: 'Za wysokie napięcie ładowania', severity: 'high', needs: ['voltage'],
      run: function (s) { var m = Math.max.apply(null, s.ch.voltage.filter(isFinite)); return m > T.chargeHigh ? { detail: 'Maksymalne napięcie ' + f1(m) + ' V.', value: m, at: idx(s, function (i) { return v(s, 'voltage', i) > T.chargeHigh; }) } : null; } },
    { id: 'trans_hot', title: 'Wysoka temperatura oleju skrzyni', severity: 'warn', needs: ['trans_temp'],
      run: function (s) { var m = Math.max.apply(null, s.ch.trans_temp.filter(isFinite)); return m > T.transHot ? { detail: 'Temperatura ATF do ' + Math.round(m) + '°C.', value: m, at: idx(s, function (i) { return v(s, 'trans_temp', i) > T.transHot; }) } : null; } },
    { id: 'nox_eff_low', title: 'Niska sprawność układu SCR (NOx za ≈ NOx przed)', severity: 'high', needs: ['nox_up', 'nox_down'],
      run: function (s) {
        var w = idx(s, function (i) { return (!has(s, 'coolant') || v(s, 'coolant', i) > 75) && v(s, 'nox_up', i) > 50; });
        if (w.length < 10) return null;
        var r = med(w.map(function (i) { return v(s, 'nox_down', i) / v(s, 'nox_up', i); }));
        return r > T.noxRatio ? { detail: 'Za katalizatorem SCR jest średnio ' + Math.round(r * 100) + '% NOx sprzed katalizatora (w sprawnym układzie dużo mniej).', value: r, at: w.filter(function (i) { return v(s, 'nox_down', i) / v(s, 'nox_up', i) > T.noxRatio; }) } : null;
      } },
    { id: 'adblue_low', title: 'Niski poziom AdBlue', severity: 'warn', needs: ['adblue_level'],
      run: function (s) { var m = med(s.ch.adblue_level); return m < T.adblueLow ? { detail: 'Poziom AdBlue ok. ' + Math.round(m) + '%.', value: m } : null; } },
  ];

  // Podpowiedzi do freeze frame (warunki w chwili zapisania kodu). Progi orientacyjne, dobrane zdroworozsądkowo:
  // „zimny silnik” < 60°C płynu, rozruch = obroty 1–450, niskie napięcie < 11,5 V przy pracy.
  ID.data.ffHints = [
    { key: 'coolant', test: function (x) { return x < 60; }, text: 'Kod zapisał się na zimnym silniku (płyn poniżej ok. 60°C).' },
    { key: 'coolant', test: function (x) { return x > 105; }, text: 'Kod zapisał się przy bardzo wysokiej temperaturze płynu.' },
    { key: 'rpm', test: function (x) { return x > 0 && x < 450; }, text: 'Kod zapisał się podczas rozruchu.' },
    { key: 'rpm', test: function (x) { return x > 2500; }, text: 'Kod zapisał się przy wysokich obrotach (mocne przyspieszanie).' },
    { key: 'speed', test: function (x) { return x === 0; }, text: 'Auto stało w miejscu.' },
    { key: 'speed', test: function (x) { return x >= 90; }, text: 'Auto jechało z prędkością trasową.' },
    { key: 'voltage', test: function (x) { return x > 3 && x < 11.5; }, text: 'Napięcie było niskie — słaby akumulator mógł wywołać lub zafałszować ten kod.' },
    { key: 'load', test: function (x) { return x > 80; }, text: 'Silnik był mocno obciążony.' },
  ];
})(globalThis.ID = globalThis.ID || {});
