/*
 * CORE: analiza serii danych z logu OBD.
 * Uruchamia reguły z ID.data.rules na serii, zwraca znaleziska (powiązane z hipotezami przez kb),
 * statystyki kanałów i listę reguł pominiętych z powodu braku parametrów (żeby podpowiedzieć,
 * co nagrać następnym razem).
 */
(function (ID) {
  var A = ID.obdAnalyzer = {};

  function down(arr, n) {
    if (arr.length <= n) return arr.slice();
    var out = [], step = arr.length / n;
    for (var i = 0; i < n; i++) out.push(arr[Math.floor(i * step)]);
    return out;
  }

  A.stats = function (s) {
    var out = {};
    Object.keys(s.ch).forEach(function (k) {
      var a = s.ch[k].filter(isFinite); if (!a.length) return;
      var base = k.replace(/\d+$/, ''), def = ID.data.channels.filter(function (c) { return c.key === base; })[0];
      var lbl = (def ? def.label : k) + (k !== base ? ' ' + k.slice(base.length) : '');
      out[k] = {
        key: k, label: lbl, unit: s.units[k] || '', n: a.length,
        min: Math.min.apply(null, a), max: Math.max.apply(null, a),
        avg: a.reduce(function (x, y) { return x + y; }, 0) / a.length,
        spark: down(s.ch[k], 240), t: down(s.t, 240),
      };
    });
    return out;
  };

  A.analyze = function (s) {
    var findings = [], skipped = [];
    ID.data.rules.forEach(function (r) {
      var missing = r.needs.filter(function (k) { return !s.ch[k] || !s.ch[k].some(isFinite); });
      if (missing.length) { skipped.push({ id: r.id, title: r.title, missing: missing }); return; }
      var res = null;
      try { res = r.run(s); } catch (e) { res = null; }
      if (res) findings.push({ rule: r.id, title: r.title, severity: r.severity, detail: res.detail, value: res.value, weak: !!res.weak, problems: ID.kb.ruleToProblems[r.id] || [],
        spans: A.spans(s, res.at), plot: (r.plot || r.needs).filter(function (k) { return s.ch[k] && s.ch[k].some(isFinite); }) });
    });
    return { findings: findings, skipped: skipped, stats: A.stats(s), duration: s.t[s.n - 1] || 0, samples: s.n };
  };

  // Indeksy próbek → przedziały czasu [t0, t1] (sąsiednie próbki łączone, przerwa ≤ 3 próbki), max 40 przedziałów.
  A.spans = function (s, at) {
    if (!at || !at.length) return [];
    var ix = at.filter(function (i) { return i >= 0 && i < s.n; }).sort(function (a, b) { return a - b; });
    var out = [], a = ix[0], b = ix[0];
    for (var k = 1; k <= ix.length; k++) {
      if (k < ix.length && ix[k] - b <= 3) { b = ix[k]; continue; }
      out.push([s.t[a], s.t[Math.min(b + 1, s.n - 1)]]);
      if (k < ix.length) { a = b = ix[k]; }
    }
    if (out.length > 40) out = out.slice(0, 40);
    return out;
  };

  // Podpowiedzi do freeze frame na podstawie ID.data.ffHints (kanał rozpoznany po nazwie parametru).
  A.ffNotes = function (ff) {
    var out = [];
    (ff || []).forEach(function (x) {
      if (!x.key || !isFinite(x.value)) return;
      if (x.key === 'coolant' && /f/i.test(x.unit || '') && !/c/i.test(x.unit || '')) return; // °F — pomijamy
      (ID.data.ffHints || []).forEach(function (h) { if (h.key === x.key && h.test(x.value) && out.indexOf(h.text) < 0) out.push(h.text); });
    });
    return out;
  };

  // Podpowiedź: jakich parametrów brakuje, by uruchomić reguły istotne dla aktywnych hipotez
  A.missingFor = function (analysis, problemIds) {
    var want = {};
    problemIds.forEach(function (pid) {
      (ID.kb.problems[pid].signals || []).forEach(function (rid) {
        var sk = analysis.skipped.filter(function (x) { return x.id === rid; })[0];
        if (sk) sk.missing.forEach(function (m) { (want[m] = want[m] || []).push(ID.kb.problems[pid].title); });
      });
    });
    return Object.keys(want).map(function (k) {
      var def = ID.data.channels.filter(function (c) { return c.key === k; })[0];
      return { key: k, label: def ? def.label : k, for: want[k].filter(function (v, i, a) { return a.indexOf(v) === i; }) };
    });
  };
})(globalThis.ID = globalThis.ID || {});
