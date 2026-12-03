/*
 * CORE: raport dla serwisu (tekst do skopiowania) + zapis/odczyt sesji w przeglądarce.
 */
(function (ID) {
  var R = ID.report = {};

  // opts.book — stan książki serwisowej (dopisuje ostatnie wpisy), opts.date — data raportu (testy)
  R.build = function (s, ev, opts) {
    opts = opts || {};
    var K = ID.kb, V = ID.data.vehicle, L = [];
    var d = opts.date || new Date();
    L.push('RAPORT DIAGNOSTYCZNY — ' + V.name + ' ' + V.year);
    L.push('Silnik: ' + V.engine + ' | Skrzynia: ' + V.gearbox);
    L.push('Data: ' + d.toLocaleDateString('pl-PL') + ' ' + d.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' }));
    L.push('Przebieg: ______ km   VIN: _________________');
    L.push('');
    L.push('1. OBJAWY');
    if (!s.symptoms.length) L.push('  (nie wybrano)');
    s.symptoms.forEach(function (sid) {
      L.push('  • ' + K.symptoms[sid].title);
      (K.symptoms[sid].questions || []).forEach(function (q) {
        var o = q.options.filter(function (x) { return x.id === (s.answers || {})[q.id]; })[0];
        if (o) L.push('      ' + q.text + ' ' + o.label);
      });
    });
    if (s.notes) { L.push('  Opis właściciela: ' + s.notes); }
    L.push('');
    L.push('2. KODY BŁĘDÓW');
    if (!s.dtcs.length) L.push('  (brak odczytu)');
    s.dtcs.forEach(function (x) {
      var i = K.dtcInfo(x.code); L.push('  • ' + x.code + ' [' + (x.status || 'stored') + '] — ' + i.title);
      if (x.ff && x.ff.length) {
        L.push('      Freeze frame: ' + x.ff.map(function (f) { return f.name + ' ' + String(f.value).replace('.', ',') + (f.unit ? ' ' + f.unit : ''); }).join('; '));
        ID.obdAnalyzer.ffNotes(x.ff).forEach(function (n) { L.push('      → ' + n); });
      }
    });
    L.push('');
    L.push('3. WNIOSKI Z LOGU OBD');
    if (!s.findings.length) L.push('  (brak logu lub brak nieprawidłowości)');
    s.findings.forEach(function (f) { L.push('  • ' + f.title + ': ' + f.detail); });
    L.push('');
    L.push('4. HIPOTEZY I WYNIKI SPRAWDZEŃ');
    ev.ranked.forEach(function (x) {
      L.push('  ■ ' + x.problem.title + ' — ' + ID.engine.STATUS[x.status] + (x.status !== 'excluded' ? ' (' + Math.round(x.prob * 100) + '%)' : ''));
      x.problem.checks.forEach(function (c) {
        var e = ID.engine.effectiveCheck(s, x.id, c.id), r = e.r; if (!r) return;
        L.push('      – ' + c.title + ': ' + { pos: 'ZNALEZIONO — ' + c.pos, neg: 'w normie', skip: 'nie sprawdzono (brak możliwości)' }[r] + (e.via ? ' (wspólne z: ' + K.check(e.via.p, e.via.c).title + ')' : ''));
      });
    });
    L.push('');
    var ask = ev.ranked.filter(function (x) { return x.status === 'confirmed' || x.status === 'likely' || x.status === 'unresolved'; }).slice(0, 3);
    if (!ask.length) ask = ev.active.slice(0, 2);
    L.push('5. PROŚBA DO SERWISU');
    ask.forEach(function (x) { L.push('  • ' + x.problem.tell); });
    L.push('  • Proszę o diagnozę i wycenę przed naprawą oraz wydruk kodów przed i po naprawie.');
    L.push('');
    if (s.resolution) {
      var rp = s.resolution.problem && K.problems[s.resolution.problem];
      L.push('ROZWIĄZANIE: ' + (rp ? rp.title : '') + (rp && s.resolution.note ? ' — ' : '') + (s.resolution.note || ''));
      L.push('');
    }
    var entries = opts.book && ID.book ? ID.book.sorted(opts.book).slice(0, 6) : [];
    if (entries.length) {
      L.push('6. OSTATNIE WPISY Z KSIĄŻKI SERWISOWEJ');
      entries.forEach(function (e) { L.push('  • ' + e.date + (e.km != null ? ', ' + e.km.toLocaleString('pl-PL') + ' km' : '') + ' — ' + e.title); });
      L.push('');
    }
    L.push('Raport przygotowany przez właściciela przy pomocy aplikacji Insignia Doktor (wstępna diagnostyka laika, nie zastępuje diagnozy warsztatowej).');
    return L.join('\n');
  };

  var KEY = 'insignia-doktor-session-v1';
  R.save = function (s) { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch (e) { return false; } };
  R.load = function () { try { var j = localStorage.getItem(KEY); return j ? JSON.parse(j) : null; } catch (e) { return null; } };
  R.exportJson = function (s) { return JSON.stringify({ app: 'insignia-doktor', v: 1, exported: new Date().toISOString(), session: s }, null, 2); };
})(globalThis.ID = globalThis.ID || {});
