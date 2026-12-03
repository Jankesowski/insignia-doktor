/*
 * CORE: silnik troubleshootingu.
 *
 * Sesja (stan) jest zwykłym obiektem JSON — da się ją zapisać, wczytać, przetestować.
 * evaluate(session) jest czystą funkcją: z objawów, kodów, znalezisk OBD i wyników sprawdzeń
 * liczy ranking hipotez, statusy (otwarta / prawdopodobna / potwierdzona / wykluczona / nierozstrzygnięta),
 * ścieżki „po wykluczeniu A sprawdź B lub C” i najlepszy następny krok.
 *
 * Punktacja (przejrzysta, do pokazania użytkownikowi „dlaczego”):
 *   + waga objawu (1–5) za każdy wybrany objaw wskazujący hipotezę
 *   + 4 za każdy pasujący kod DTC (max 8)
 *   + 3 za znalezisko z logu (1,5 gdy znalezisko „słabe”)
 *   + 1,5 gdy hipoteza dodana jako następca wykluczonej
 *   + 2 × waga sprawdzenia przy wyniku „znaleziono”, − 1,5 × waga przy „w normie”
 *   ± korekta z odpowiedzi na pytanie doprecyzowujące objaw (tylko gdy objaw jest wybrany)
 *
 * Sprawdzenia współdzielone (`sharedWith`): wynik zaznaczony przy jednym sprawdzeniu liczy się
 * dla wszystkich równoważnych, chyba że użytkownik zaznaczył tam własny wynik.
 */
(function (ID) {
  var E = ID.engine = {};
  var kb = function () { return ID.kb; };

  E.STATUS = {
    open: 'Do sprawdzenia', likely: 'Prawdopodobna', confirmed: 'Potwierdzona',
    excluded: 'Wykluczona', unresolved: 'Do weryfikacji w serwisie',
  };

  E.newSession = function () {
    return { v: 1, created: Date.now(), symptoms: [], answers: {}, dtcs: [], findings: [], checks: {}, manual: [], notes: '', resolution: null, log: [] };
  };

  // Uzupełnia brakujące pola sesji ze starszych wersji i oczyszcza sesję z pliku/pamięci:
  // tylko znane objawy/hipotezy/reguły, poprawne kody, właściwe typy. Chroni UI przed awarią
  // i przed wstrzyknięciem HTML przez spreparowany plik .json.
  var DTC_OK = /^[PCBU][0-3][0-9A-F]{3}$/, RES = { pos: 1, neg: 1, skip: 1 }, ST = { stored: 1, pending: 1, permanent: 1, history: 1 };
  function obj(x) { return x && typeof x === 'object' && !Array.isArray(x); }
  function arr(x) { return Array.isArray(x) ? x : []; }
  E.normalize = function (s) {
    var K = kb(), d = E.newSession();
    if (!obj(s)) return d;
    var out = {
      v: 1, created: isFinite(s.created) ? +s.created : d.created,
      symptoms: arr(s.symptoms).filter(function (id, i, a) { return typeof id === 'string' && K.symptoms[id] && a.indexOf(id) === i; }),
      answers: {}, dtcs: [], findings: [], checks: {},
      manual: arr(s.manual).filter(function (id, i, a) { return typeof id === 'string' && K.problems[id] && a.indexOf(id) === i; }),
      notes: s.notes == null ? '' : String(s.notes).slice(0, 5000),
      resolution: null,
      log: arr(s.log).filter(function (l) { return obj(l) && isFinite(l.t); }).map(function (l) { return { t: +l.t, text: String(l.text || '') }; }).slice(-200),
    };
    if (obj(s.answers)) Object.keys(s.answers).forEach(function (q) {
      var Q = K.questions[q], o = s.answers[q];
      if (Q && Q.question.options.some(function (x) { return x.id === o; })) out.answers[q] = o;
    });
    arr(s.dtcs).forEach(function (x) {
      var code = obj(x) && typeof x.code === 'string' ? x.code.toUpperCase().slice(0, 5) : '';
      if (!DTC_OK.test(code) || out.dtcs.some(function (y) { return y.code === code; })) return;
      var dd = { code: code, status: ST[x.status] ? x.status : 'stored' };
      var ff = arr(x.ff).filter(function (f) { return obj(f) && isFinite(f.value); }).slice(0, 30)
        .map(function (f) { return { name: String(f.name || '').slice(0, 60), value: +f.value, unit: String(f.unit || '').slice(0, 16), key: typeof f.key === 'string' ? f.key : null }; });
      if (ff.length) dd.ff = ff;
      out.dtcs.push(dd);
    });
    arr(s.findings).forEach(function (f) {
      if (!obj(f) || !K.rules[f.rule] || out.findings.some(function (y) { return y.rule === f.rule; })) return;
      out.findings.push({
        rule: f.rule, title: K.rules[f.rule].title, severity: K.rules[f.rule].severity,
        detail: String(f.detail || '').slice(0, 500), value: f.value, weak: !!f.weak, problems: K.ruleToProblems[f.rule] || [],
        spans: arr(f.spans).filter(function (p) { return Array.isArray(p) && isFinite(p[0]) && isFinite(p[1]); }).slice(0, 40),
        plot: arr(f.plot).filter(function (k) { return typeof k === 'string'; }),
      });
    });
    if (obj(s.checks)) Object.keys(s.checks).forEach(function (pid) {
      var p = K.problems[pid], res = s.checks[pid];
      if (!p || !obj(res)) return;
      var clean = {};
      p.checks.forEach(function (c) { if (RES[res[c.id]]) clean[c.id] = res[c.id]; });
      if (Object.keys(clean).length) out.checks[pid] = clean;
    });
    if (obj(s.resolution)) out.resolution = { problem: K.problems[s.resolution.problem] ? s.resolution.problem : null, note: String(s.resolution.note || '').slice(0, 200), t: isFinite(s.resolution.t) ? +s.resolution.t : Date.now() };
    return out;
  };

  function log(s, text) { s.log.push({ t: Date.now(), text: text }); if (s.log.length > 200) s.log.shift(); }

  E.toggleSymptom = function (s, id) {
    var i = s.symptoms.indexOf(id);
    if (i >= 0) { s.symptoms.splice(i, 1); log(s, 'Usunięto objaw: ' + kb().symptoms[id].title); }
    else { s.symptoms.push(id); log(s, 'Dodano objaw: ' + kb().symptoms[id].title); }
    return s;
  };

  // Odpowiedź na pytanie doprecyzowujące; ponowne kliknięcie tej samej odpowiedzi ją cofa.
  E.answer = function (s, qid, optId) {
    var q = kb().questions[qid]; if (!q) return s;
    s.answers = s.answers || {};
    var opt = q.question.options.filter(function (o) { return o.id === optId; })[0];
    if (!opt || s.answers[qid] === optId) { delete s.answers[qid]; log(s, 'Cofnięto odpowiedź: ' + q.question.text); }
    else { s.answers[qid] = optId; log(s, q.question.text + ' → ' + opt.label); }
    return s;
  };

  // Pytania dla wybranych objawów: [{ symptom, question, answer }]
  E.questionsFor = function (s) {
    var K = kb(), out = [];
    s.symptoms.forEach(function (sid) {
      ((K.symptoms[sid] || {}).questions || []).forEach(function (q) { out.push({ symptom: sid, question: q, answer: (s.answers || {})[q.id] || null }); });
    });
    return out;
  };

  E.setResolution = function (s, pid, note) {
    if (!pid && !note) { s.resolution = null; log(s, 'Usunięto rozwiązanie diagnozy.'); return s; }
    s.resolution = { problem: pid || null, note: note || '', t: Date.now() };
    log(s, 'Zapisano rozwiązanie: ' + (pid && kb().problems[pid] ? kb().problems[pid].title : '') + (note ? ' — ' + note : ''));
    return s;
  };

  E.addManual = function (s, pid) { if (s.manual.indexOf(pid) < 0) { s.manual.push(pid); log(s, 'Ręcznie dodano hipotezę: ' + kb().problems[pid].title); } return s; };

  E.setCheck = function (s, pid, cid, result) {
    s.checks[pid] = s.checks[pid] || {};
    var p = kb().problems[pid], c = p.checks.filter(function (x) { return x.id === cid; })[0];
    if (result == null) delete s.checks[pid][cid]; else s.checks[pid][cid] = result;
    var lbl = { pos: 'ZNALEZIONO', neg: 'w normie', skip: 'nie da się sprawdzić' }[result] || 'cofnięto';
    log(s, p.title + ' → „' + c.title + '”: ' + lbl);
    return s;
  };

  // Wczytanie wyniku parsera/analizatora OBD do sesji (scala, bez duplikatów)
  E.mergeObd = function (s, parsed, analysis) {
    var added = 0;
    (parsed && parsed.dtcs || []).forEach(function (d) {
      var ex = s.dtcs.filter(function (x) { return x.code === d.code; })[0];
      if (!ex) { ex = { code: d.code, status: d.status }; s.dtcs.push(ex); added++; }
      if (d.ff && d.ff.length) ex.ff = d.ff.map(function (x) { return { name: x.name, value: x.value, unit: x.unit, key: x.key || null }; });
    });
    (analysis && analysis.findings || []).forEach(function (f) {
      var ex = s.findings.filter(function (x) { return x.rule === f.rule; })[0];
      if (ex) Object.assign(ex, f); else { s.findings.push(f); added++; }
    });
    log(s, 'Wczytano dane OBD: ' + ((parsed && parsed.dtcs || []).length) + ' kodów, ' + ((analysis && analysis.findings || []).length) + ' znalezisk z logu.');
    return added;
  };

  E.removeDtc = function (s, code) { s.dtcs = s.dtcs.filter(function (d) { return d.code !== code; }); };
  E.removeFinding = function (s, rule) { s.findings = s.findings.filter(function (f) { return f.rule !== rule; }); };

  // Wynik sprawdzenia z uwzględnieniem sprawdzeń współdzielonych:
  // { r: 'pos'|'neg'|'skip'|null, via: null | { p, c } } — via mówi, skąd przejęto wynik.
  E.effectiveCheck = function (s, pid, cid) {
    var own = (s.checks[pid] || {})[cid];
    if (own) return { r: own, via: null };
    var sh = (kb().sharedOf || {})[cid] || [];
    for (var i = 0; i < sh.length; i++) {
      var r = (s.checks[sh[i].p] || {})[sh[i].c];
      if (r) return { r: r, via: sh[i] };
    }
    return { r: null, via: null };
  };

  function checkStats(s, p) {
    var pos = 0, neg = 0, skip = 0, strongPos = false, delta = 0;
    p.checks.forEach(function (c) {
      var r = E.effectiveCheck(s, p.id, c.id).r;
      if (r === 'pos') { pos++; delta += 2 * c.weight; if (c.strong) strongPos = true; }
      else if (r === 'neg') { neg++; delta -= 1.5 * c.weight; }
      else if (r === 'skip') skip++;
    });
    return { pos: pos, neg: neg, skip: skip, answered: pos + neg + skip, total: p.checks.length, strongPos: strongPos, delta: delta };
  }

  function statusOf(st, hasHardEvidence) {
    if (st.strongPos || st.pos >= 2) return 'confirmed';
    if (st.pos === 1) return 'likely';
    if (st.answered === st.total && st.pos === 0) return st.neg >= 2 ? 'excluded' : 'unresolved';
    if (hasHardEvidence && st.neg === 0) return 'likely';
    return 'open';
  }

  E.evaluate = function (s) {
    var K = kb(), cand = {};
    function add(pid, score, reason, src) {
      if (!K.problems[pid]) return;
      var c = cand[pid] = cand[pid] || { id: pid, score: 0, reasons: [], sources: {}, dtcHits: 0, hard: false };
      c.score += score; if (reason) c.reasons.push(reason); c.sources[src] = true;
    }
    s.symptoms.forEach(function (sid) {
      var sy = K.symptoms[sid]; if (!sy) return;
      sy.candidates.forEach(function (c) { add(c[0], c[1], 'Objaw „' + sy.title + '” (waga ' + c[1] + '/5)', 'symptom'); });
    });
    s.dtcs.forEach(function (d) {
      (K.dtcToProblems[d.code.slice(0, 5)] || []).forEach(function (pid) {
        var c = cand[pid];
        var already = c ? c.dtcHits : 0;
        if (already >= 2) { add(pid, 0, 'Kod ' + d.code, 'dtc'); return; }
        add(pid, 4, 'Kod ' + d.code + (d.status && d.status !== 'stored' ? ' (' + d.status + ')' : ''), 'dtc');
        cand[pid].dtcHits++; cand[pid].hard = true;
      });
    });
    s.findings.forEach(function (f) {
      (K.ruleToProblems[f.rule] || []).forEach(function (pid) {
        add(pid, f.weak ? 1.5 : 3, 'Log OBD: ' + f.title, 'obd');
        if (!f.weak) cand[pid].hard = true;
      });
    });
    var answers = s.answers || {};
    s.symptoms.forEach(function (sid) {
      ((K.symptoms[sid] || {}).questions || []).forEach(function (q) {
        var opt = q.options.filter(function (o) { return o.id === answers[q.id]; })[0];
        if (!opt) return;
        (opt.adjust || []).forEach(function (a) {
          if (a[1] < 0 && !cand[a[0]]) return; // ujemna korekta nie dodaje nowej hipotezy
          add(a[0], a[1], 'Doprecyzowanie „' + opt.label + '” (' + (a[1] > 0 ? '+' : '') + a[1] + ')', 'answer');
        });
      });
    });
    s.manual.forEach(function (pid) { add(pid, 1, 'Dodana ręcznie', 'manual'); });
    Object.keys(s.checks).forEach(function (pid) { if (Object.keys(s.checks[pid]).length) add(pid, 0, null, 'checks'); });
    if (s.resolution && s.resolution.problem) add(s.resolution.problem, 0, null, 'resolution');

    // Iteracyjnie: wykluczenia odblokowują następców (B, C), którzy mogą też zostać wykluczeni.
    var followups = {}, guard = 0, changed = true;
    while (changed && guard++ < 10) {
      changed = false;
      Object.keys(cand).forEach(function (pid) {
        var p = K.problems[pid], st = checkStats(s, p);
        if (statusOf(st, cand[pid].hard) !== 'excluded') return;
        (p.next || []).forEach(function (nid, i) {
          var key = pid + '>' + nid; if (followups[key]) return;
          followups[key] = true; changed = true;
          add(nid, 1.5 - i * 0.2, 'Następna w kolejce po wykluczeniu: ' + p.title, 'followup');
          cand[nid].from = cand[nid].from || [];
          cand[nid].from.push(pid);
        });
      });
    }

    var list = Object.keys(cand).map(function (pid) {
      var c = cand[pid], p = K.problems[pid], st = checkStats(s, p);
      var status = statusOf(st, c.hard);
      var score = Math.max(0.1, c.score + st.delta);
      if (st.pos) c.reasons.push(st.pos + ' sprawdzenie(a) potwierdza');
      if (st.neg) c.reasons.push(st.neg + ' sprawdzenie(a) w normie');
      return { id: pid, problem: p, score: score, status: status, stats: st, reasons: c.reasons, sources: Object.keys(c.sources), from: c.from || [] };
    });
    var active = list.filter(function (x) { return x.status !== 'excluded'; });
    var sum = active.reduce(function (a, x) { return a + x.score; }, 0) || 1;
    list.forEach(function (x) { x.prob = x.status === 'excluded' ? 0 : x.score / sum; });
    var order = { confirmed: 0, likely: 1, open: 2, unresolved: 3, excluded: 4 };
    list.sort(function (a, b) { return (order[a.status] - order[b.status]) || (b.score - a.score); });

    return {
      ranked: list,
      active: list.filter(function (x) { return x.status !== 'excluded'; }),
      excluded: list.filter(function (x) { return x.status === 'excluded'; }),
      confirmed: list.filter(function (x) { return x.status === 'confirmed'; }),
      next: E.nextStep(s, list),
      obdFirst: s.symptoms.some(function (sid) { return K.symptoms[sid] && K.symptoms[sid].obdFirst; }) && !s.dtcs.length,
      urgent: s.symptoms.map(function (sid) { return K.symptoms[sid] && K.symptoms[sid].urgent; }).filter(Boolean)
        .concat(list.filter(function (x) { return x.problem.severity === 'stop' && (x.status === 'confirmed' || x.status === 'likely'); })
          .map(function (x) { return 'Prawdopodobna usterka wysokiego ryzyka: ' + x.problem.title + '. Ogranicz jazdę i skontaktuj się z serwisem.'; })),
    };
  };

  // Najlepszy następny krok: maksymalizuje (prawdopodobieństwo × siła dowodu) / trudność.
  // opts.skip: lista „pid:cid” odłożonych na później (np. w trybie krok po kroku).
  // Bierzemy 4 najwyższe hipotezy, które MAJĄ jeszcze dostępne sprawdzenie — inaczej „prawdopodobna”
  // ze wszystkim odpowiedzianym (albo odłożonym) blokowałaby kolejne hipotezy z listy.
  E.nextStep = function (s, list, opts) {
    var best = null, skip = (opts && opts.skip) || [];
    var avail = function (x, c) { return !E.effectiveCheck(s, x.id, c.id).r && skip.indexOf(x.id + ':' + c.id) < 0; };
    list.filter(function (x) { return (x.status === 'open' || x.status === 'likely') && x.problem.checks.some(function (c) { return avail(x, c); }); }).slice(0, 4).forEach(function (x, rank) {
      x.problem.checks.forEach(function (c) {
        if (!avail(x, c)) return;
        var levelCost = c.level === 1 ? 1 : c.level === 2 ? 1.8 : 4;
        var val = (x.prob + 0.05) * c.weight / levelCost * (rank === 0 ? 1.15 : 1);
        if (!best || val > best.value) best = { problemId: x.id, checkId: c.id, check: c, problem: x.problem, value: val };
      });
    });
    return best;
  };

  E.checkResult = function (s, pid, cid) { return (s.checks[pid] || {})[cid] || null; };

  // Lista wszystkich nieodpowiedzianych sprawdzeń w kolejności opłacalności (tryb krok po kroku).
  E.queue = function (s, list, opts) {
    var out = [], skip = ((opts && opts.skip) || []).slice(), n;
    while ((n = E.nextStep(s, list, { skip: skip })) && out.length < 50) { out.push(n); skip.push(n.problemId + ':' + n.checkId); }
    return out;
  };
})(globalThis.ID = globalThis.ID || {});
