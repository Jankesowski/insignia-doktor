/*
 * CORE: historia diagnoz (E7.1) — wiele sesji w jednej przeglądarce + porównanie „przed / po naprawie”.
 *
 * Stan historii: { v: 1, current: id, items: [{ id, title, created, updated, prev, session }] }
 * `prev` — id diagnozy, po której naprawie założono tę (do porównania).
 * Zapis przez adapter `storage` (domyślnie localStorage), żeby dało się to przetestować w Node.
 * compare() jest czystą funkcją dwóch sesji.
 */
(function (ID) {
  var H = ID.history = {};
  H.KEY = 'insignia-doktor-history-v1';
  var OLD_KEY = 'insignia-doktor-session-v1';

  // Sam dostęp do localStorage potrafi rzucić wyjątek (zablokowane ciasteczka, niektóre tryby prywatne).
  function store(st) { if (st) return st; try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; } }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  H.defaultTitle = function (s) {
    var K = ID.kb, d = new Date(s.created || Date.now());
    var first = s.symptoms && s.symptoms[0] && K.symptoms[s.symptoms[0]] ? K.symptoms[s.symptoms[0]].title.split(/[/(]/)[0].trim()
      : s.dtcs && s.dtcs[0] ? 'Kod ' + s.dtcs[0].code : 'Nowa diagnoza';
    return d.toLocaleDateString('pl-PL') + ' — ' + first;
  };

  H.empty = function () { return { v: 1, current: null, items: [] }; };

  H.load = function (storage) {
    var st = store(storage), h = null;
    try { var j = st && st.getItem(H.KEY); h = j ? JSON.parse(j) : null; } catch (e) { h = null; }
    if (!h || !Array.isArray(h.items)) {
      h = H.empty();
      // migracja z wersji z jedną sesją
      try {
        var old = st && st.getItem(OLD_KEY);
        if (old) H.add(h, ID.engine.normalize(JSON.parse(old)));
      } catch (e) { /* uszkodzony zapis — zaczynamy od zera */ }
    }
    h.items = h.items.filter(function (it) { return it && typeof it === 'object' && typeof it.id === 'string'; });
    h.items.forEach(function (it) { it.session = ID.engine.normalize(it.session); });
    if (!h.items.length) H.add(h, ID.engine.newSession());
    if (!H.get(h, h.current)) h.current = h.items[0].id;
    return h;
  };

  H.save = function (h, storage) {
    var st = store(storage); if (!st) return false;
    try { st.setItem(H.KEY, JSON.stringify(h)); return true; } catch (e) { return false; }
  };

  H.get = function (h, id) { return h.items.filter(function (x) { return x.id === id; })[0] || null; };
  H.current = function (h) { return H.get(h, h.current); };

  // Dodaje sesję jako nową diagnozę i ustawia ją jako bieżącą. Zwraca wpis.
  H.add = function (h, session, opts) {
    opts = opts || {};
    var it = { id: uid(), title: opts.title || '', created: session.created || Date.now(), updated: Date.now(), prev: opts.prev || null, session: session };
    h.items.unshift(it);
    h.current = it.id;
    return it;
  };

  // Zapisuje bieżący stan sesji w historii.
  H.put = function (h, session) {
    var it = H.current(h);
    if (!it) it = H.add(h, session);
    it.session = session; it.updated = Date.now();
    return it;
  };

  H.select = function (h, id) { if (H.get(h, id)) h.current = id; return H.current(h); };
  H.rename = function (h, id, title) { var it = H.get(h, id); if (it) it.title = String(title || '').slice(0, 120); return it; };

  H.remove = function (h, id) {
    h.items = h.items.filter(function (x) { return x.id !== id; });
    h.items.forEach(function (x) { if (x.prev === id) x.prev = null; });
    if (!h.items.length) H.add(h, ID.engine.newSession());
    if (!H.get(h, h.current)) h.current = h.items[0].id;
    return h;
  };

  H.title = function (it) { return it.title || H.defaultTitle(it.session); };

  // Krótkie podsumowanie diagnozy do listy.
  H.summary = function (s) {
    var ev = ID.engine.evaluate(s);
    var top = ev.confirmed[0] || ev.active[0] || null;
    var res = s.resolution && s.resolution.problem ? ID.kb.problems[s.resolution.problem] : null;
    return {
      symptoms: s.symptoms.length, dtcs: s.dtcs.length, findings: s.findings.length,
      checks: Object.keys(s.checks).reduce(function (a, k) { return a + Object.keys(s.checks[k]).length; }, 0),
      top: top ? { id: top.id, title: top.problem.title, status: top.status } : null,
      resolved: s.resolution ? { title: res ? res.title : '', note: s.resolution.note || '' } : null,
    };
  };

  function diff(a, b) {
    return {
      gone: a.filter(function (x) { return b.indexOf(x) < 0; }),
      added: b.filter(function (x) { return a.indexOf(x) < 0; }),
      kept: a.filter(function (x) { return b.indexOf(x) >= 0; }),
    };
  }

  // Porównanie dwóch sesji (a = przed, b = po). Wszystko jako listy id.
  H.compare = function (a, b) {
    var E = ID.engine, ea = E.evaluate(a), eb = E.evaluate(b);
    var strong = function (ev) { return ev.ranked.filter(function (x) { return x.status === 'confirmed' || x.status === 'likely'; }).map(function (x) { return x.id; }); };
    var r = {
      symptoms: diff(a.symptoms, b.symptoms),
      dtcs: diff(a.dtcs.map(function (d) { return d.code; }), b.dtcs.map(function (d) { return d.code; })),
      findings: diff(a.findings.map(function (f) { return f.rule; }), b.findings.map(function (f) { return f.rule; })),
      suspects: diff(strong(ea), strong(eb)),
    };
    var gone = r.symptoms.gone.length + r.dtcs.gone.length + r.findings.gone.length;
    var left = r.symptoms.kept.length + r.dtcs.kept.length + r.findings.kept.length;
    var fresh = r.symptoms.added.length + r.dtcs.added.length + r.findings.added.length;
    r.verdict = !gone && !left && !fresh ? 'empty'
      : gone && !left && !fresh ? 'fixed'
        : gone && (left || fresh) ? 'partial'
          : 'same';
    return r;
  };
})(globalThis.ID = globalThis.ID || {});
