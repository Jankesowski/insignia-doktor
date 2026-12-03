/*
 * CORE: indeks bazy wiedzy + walidacja spójności danych.
 * Buduje szybkie mapy (id → obiekt, kod DTC → hipotezy, reguła → hipotezy)
 * i sprawdza, czy dane są poprawne (używane w testach i przy starcie aplikacji).
 */
(function (ID) {
  var D = ID.data;
  var kb = ID.kb = {};

  kb.build = function () {
    kb.problems = {}; kb.symptoms = {}; kb.systems = {}; kb.rules = {};
    kb.dtcToProblems = {}; kb.ruleToProblems = {}; kb.problemToSymptoms = {};
    D.systems.forEach(function (s) { kb.systems[s.id] = s; });
    D.problems.forEach(function (p) {
      kb.problems[p.id] = p;
      (p.dtc || []).forEach(function (c) { (kb.dtcToProblems[c] = kb.dtcToProblems[c] || []).push(p.id); });
      (p.signals || []).forEach(function (r) { (kb.ruleToProblems[r] = kb.ruleToProblems[r] || []).push(p.id); });
    });
    D.symptoms.forEach(function (s) {
      kb.symptoms[s.id] = s;
      s.candidates.forEach(function (c) { (kb.problemToSymptoms[c[0]] = kb.problemToSymptoms[c[0]] || []).push(s.id); });
    });
    D.rules.forEach(function (r) { kb.rules[r.id] = r; });
    // Pytania doprecyzowujące: id pytania → { symptom, question }
    kb.questions = {};
    D.symptoms.forEach(function (s) { (s.questions || []).forEach(function (q) { kb.questions[q.id] = { symptom: s.id, question: q }; }); });
    // Sprawdzenia współdzielone: grupy równoważnych sprawdzeń (domknięcie symetryczne i przechodnie)
    kb.checkOwner = {}; kb.sharedOf = {};
    D.problems.forEach(function (p) { p.checks.forEach(function (c) { kb.checkOwner[c.id] = p.id; }); });
    var parent = {};
    function find(x) { while (parent[x] && parent[x] !== x) x = parent[x]; return x; }
    D.problems.forEach(function (p) {
      p.checks.forEach(function (c) {
        (c.sharedWith || []).forEach(function (o) {
          if (!kb.checkOwner[o]) return;
          parent[c.id] = parent[c.id] || c.id; parent[o] = parent[o] || o;
          parent[find(o)] = find(c.id);
        });
      });
    });
    var groups = {};
    Object.keys(parent).forEach(function (cid) { (groups[find(cid)] = groups[find(cid)] || []).push(cid); });
    Object.keys(groups).forEach(function (g) {
      groups[g].forEach(function (cid) {
        kb.sharedOf[cid] = groups[g].filter(function (o) { return o !== cid; }).map(function (o) { return { p: kb.checkOwner[o], c: o }; });
      });
    });
    return kb;
  };

  kb.check = function (pid, cid) { var p = kb.problems[pid]; return p ? p.checks.filter(function (c) { return c.id === cid; })[0] : null; };

  kb.dtcInfo = function (code) {
    code = String(code).toUpperCase();
    var base = code.slice(0, 5);
    var info = D.dtc[base] || D.dtcFallback(base);
    return Object.assign({}, info, { code: code, problems: kb.dtcToProblems[base] || [] });
  };

  kb.validate = function () {
    var errors = [];
    function err(m) { errors.push(m); }
    var sysIds = Object.keys(kb.systems);
    D.problems.forEach(function (p) {
      if (sysIds.indexOf(p.system) < 0) err('Problem ' + p.id + ': nieznany system ' + p.system);
      if (!p.checks || p.checks.length < 3) err('Problem ' + p.id + ': mniej niż 3 sposoby sprawdzenia');
      var seen = {};
      (p.checks || []).forEach(function (c) {
        if (seen[c.id]) err('Problem ' + p.id + ': zduplikowany check ' + c.id);
        seen[c.id] = 1;
        ['title', 'how', 'pos', 'neg'].forEach(function (f) { if (!c[f]) err('Check ' + c.id + ': brak pola ' + f); });
        if ([1, 2, 3].indexOf(c.level) < 0) err('Check ' + c.id + ': zły level');
      });
      (p.next || []).forEach(function (n) { if (!kb.problems[n] && !D.problems.some(function (x) { return x.id === n; })) err('Problem ' + p.id + ': next → nieznany ' + n); if (n === p.id) err('Problem ' + p.id + ': next wskazuje na siebie'); });
      (p.dtc || []).forEach(function (c) { if (!D.dtc[c]) err('Problem ' + p.id + ': kod ' + c + ' nie ma opisu w dtc.js'); });
      (p.signals || []).forEach(function (r) { if (!D.rules.some(function (x) { return x.id === r; })) err('Problem ' + p.id + ': nieznana reguła ' + r); });
      if (['info', 'warn', 'high', 'stop'].indexOf(p.severity) < 0) err('Problem ' + p.id + ': zła ważność');
      if (['diy', 'tools', 'service'].indexOf(p.diy) < 0) err('Problem ' + p.id + ': złe pole diy');
    });
    D.symptoms.forEach(function (s) {
      if (sysIds.indexOf(s.system) < 0) err('Objaw ' + s.id + ': nieznany system');
      s.candidates.forEach(function (c) { if (!kb.problems[c[0]]) err('Objaw ' + s.id + ': nieznana hipoteza ' + c[0]); });
    });
    var checkIds = {};
    D.problems.forEach(function (p) { p.checks.forEach(function (c) { if (checkIds[c.id]) err('Globalnie zduplikowany check ' + c.id); checkIds[c.id] = 1; }); });
    D.problems.forEach(function (p) {
      p.checks.forEach(function (c) {
        (c.sharedWith || []).forEach(function (o) {
          var owner = D.problems.filter(function (x) { return x.checks.some(function (y) { return y.id === o; }); })[0];
          if (!owner) err('Check ' + c.id + ': sharedWith → nieznane sprawdzenie ' + o);
          else if (owner.id === p.id) err('Check ' + c.id + ': sharedWith wskazuje sprawdzenie tej samej hipotezy (' + o + ')');
        });
      });
    });
    var qIds = {};
    D.symptoms.forEach(function (s) {
      (s.questions || []).forEach(function (q) {
        if (qIds[q.id]) err('Zduplikowane pytanie ' + q.id); qIds[q.id] = 1;
        if (!/^q_/.test(q.id)) err('Pytanie ' + q.id + ': id musi zaczynać się od q_');
        if (!q.text || !q.options || q.options.length < 2) err('Pytanie ' + q.id + ': brak treści lub mniej niż 2 odpowiedzi');
        var oIds = {};
        (q.options || []).forEach(function (o) {
          if (oIds[o.id]) err('Pytanie ' + q.id + ': zduplikowana odpowiedź ' + o.id); oIds[o.id] = 1;
          if (!o.label) err('Pytanie ' + q.id + '/' + o.id + ': brak etykiety');
          (o.adjust || []).forEach(function (a) {
            if (!kb.problems[a[0]]) err('Pytanie ' + q.id + '/' + o.id + ': nieznana hipoteza ' + a[0]);
            if (!(Math.abs(a[1]) >= 1 && Math.abs(a[1]) <= 3)) err('Pytanie ' + q.id + '/' + o.id + ': korekta poza zakresem ±1–3');
          });
        });
      });
    });
    D.obdGuide.scenarios.forEach(function (sc) { sc.forSymptoms.forEach(function (sid) { if (sid !== '*' && !kb.symptoms[sid]) err('Scenariusz ' + sc.id + ': nieznany objaw ' + sid); }); });
    // każda hipoteza powinna być osiągalna z jakiegoś objawu lub z `next`
    D.problems.forEach(function (p) {
      var reachable = kb.problemToSymptoms[p.id] || D.problems.some(function (x) { return (x.next || []).indexOf(p.id) >= 0; });
      if (!reachable) err('Problem ' + p.id + ': nieosiągalny z żadnego objawu ani ścieżki');
    });
    return errors;
  };
})(globalThis.ID = globalThis.ID || {});
