/*
 * CORE: książka serwisowa auta (E7.3) — notatki serwisowe i faktyczne koszty, tylko lokalnie.
 *
 * Stan: { v: 1, entries: [{ id, date: 'RRRR-MM-DD', km, kind, title, cost, workshop, note, sessionId, problem }] }
 * Funkcje poza load/save są czyste (przyjmują i zwracają obiekty).
 */
(function (ID) {
  var B = ID.book = {};
  B.KEY = 'insignia-doktor-book-v1';
  B.KINDS = { repair: 'Naprawa', service: 'Przegląd / wymiana okresowa', parts: 'Wymiana części', diag: 'Diagnostyka', other: 'Inne' };

  // Sam dostęp do localStorage potrafi rzucić wyjątek (zablokowane ciasteczka, niektóre tryby prywatne).
  function store(st) { if (st) return st; try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; } }
  function uid() { return 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function num(x) {
    if (x == null || x === '') return null;
    var v = ID.obdParser ? ID.obdParser.parseNum(String(x).replace(/zł|pln|km/gi, '')) : Number(x);
    return isFinite(v) && v >= 0 ? Math.round(v * 100) / 100 : null;
  }

  B.empty = function () { return { v: 1, entries: [] }; };

  B.load = function (storage) {
    var st = store(storage);
    try { var j = st && st.getItem(B.KEY); var b = j ? JSON.parse(j) : null; if (b && Array.isArray(b.entries)) return b; } catch (e) { /* uszkodzony zapis */ }
    return B.empty();
  };
  B.save = function (b, storage) { var st = store(storage); if (!st) return false; try { st.setItem(B.KEY, JSON.stringify(b)); return true; } catch (e) { return false; } };

  // Ujednolica i sprawdza wpis. Zwraca { entry, errors[] }.
  B.normalize = function (e) {
    e = e && typeof e === 'object' ? e : {};
    var errors = [], out = {
      id: typeof e.id === 'string' && /^[\w-]{1,40}$/.test(e.id) ? e.id : uid(),
      date: String(e.date || '').slice(0, 10),
      km: num(e.km),
      kind: B.KINDS[e.kind] ? e.kind : 'other',
      title: String(e.title || '').trim().slice(0, 200),
      cost: num(e.cost),
      workshop: String(e.workshop || '').trim().slice(0, 120),
      note: String(e.note || '').trim().slice(0, 2000),
      sessionId: e.sessionId || null,
      problem: e.problem || null,
    };
    // Date.parse przyjmuje np. 2026-02-31, więc sprawdzamy, czy data „wraca” taka sama
    var dd = /^\d{4}-\d{2}-\d{2}$/.test(out.date) ? new Date(out.date + 'T00:00:00Z') : null;
    if (!dd || isNaN(dd) || dd.toISOString().slice(0, 10) !== out.date) errors.push('Podaj datę.');
    if (!out.title) errors.push('Opisz, co zostało zrobione.');
    if (e.km !== '' && e.km != null && out.km == null) errors.push('Przebieg musi być liczbą.');
    if (e.cost !== '' && e.cost != null && out.cost == null) errors.push('Koszt musi być liczbą.');
    if (out.km != null) out.km = Math.round(out.km);
    return { entry: out, errors: errors };
  };

  // Dodaje albo aktualizuje wpis (po id). Zwraca błędy walidacji (pusta lista = zapisano).
  B.upsert = function (b, e) {
    var n = B.normalize(e);
    if (n.errors.length) return n.errors;
    var i = b.entries.findIndex(function (x) { return x.id === n.entry.id; });
    if (i >= 0) b.entries[i] = n.entry; else b.entries.push(n.entry);
    return [];
  };

  B.remove = function (b, id) { b.entries = b.entries.filter(function (x) { return x.id !== id; }); return b; };

  // Od najnowszego (data, potem przebieg).
  B.sorted = function (b) {
    return b.entries.slice().sort(function (x, y) { return y.date.localeCompare(x.date) || ((y.km || 0) - (x.km || 0)); });
  };

  B.totals = function (b) {
    var t = { all: 0, count: b.entries.length, byYear: {}, byKind: {}, lastKm: null };
    b.entries.forEach(function (e) {
      var c = e.cost || 0, y = e.date.slice(0, 4);
      t.all += c;
      t.byYear[y] = (t.byYear[y] || 0) + c;
      t.byKind[e.kind] = (t.byKind[e.kind] || 0) + c;
      if (e.km != null && (t.lastKm == null || e.km > t.lastKm)) t.lastKm = e.km;
    });
    t.all = Math.round(t.all * 100) / 100;
    return t;
  };

  // Tekst zaczynający się od = + @ (albo tabulatora) Excel potraktowałby jak formułę — poprzedzamy apostrofem.
  function csvCell(v) { v = v == null ? '' : String(v); if (/^[=+@\t\r]/.test(v)) v = "'" + v; return /[";\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  B.toCsv = function (b) {
    var head = ['Data', 'Przebieg km', 'Rodzaj', 'Co zrobiono', 'Koszt zł', 'Warsztat', 'Notatka'];
    var rows = B.sorted(b).map(function (e) {
      return [e.date, e.km, B.KINDS[e.kind], e.title, e.cost == null ? '' : String(e.cost).replace('.', ','), e.workshop, e.note].map(csvCell).join(';');
    });
    return '﻿' + head.join(';') + '\n' + rows.join('\n') + '\n';
  };

  B.exportJson = function (b) { return JSON.stringify({ app: 'insignia-doktor', kind: 'book', v: 1, exported: new Date().toISOString(), book: b }, null, 2); };

  // Import scala wpisy (po id); zwraca liczbę dodanych/zmienionych albo -1, gdy plik nie jest książką.
  B.importJson = function (b, text) {
    var j; try { j = JSON.parse(text); } catch (e) { return -1; }
    if (!j || j.app !== 'insignia-doktor' || j.kind !== 'book' || !j.book || !Array.isArray(j.book.entries)) return -1;
    var n = 0;
    j.book.entries.forEach(function (e) { if (e && typeof e === 'object' && !B.upsert(b, e).length) n++; });
    return n;
  };
})(globalThis.ID = globalThis.ID || {});
