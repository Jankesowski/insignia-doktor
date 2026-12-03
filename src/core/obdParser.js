/*
 * CORE: parser plików OBD.
 * Obsługiwane wejścia:
 *   1. Raport kodów (TXT/CSV/wklejony tekst) — wyciąga kody P/C/B/U + status (zapisany/oczekujący/trwały/historyczny).
 *   2. Log „szeroki” (CSV: kolumna na parametr — Torque, OBD Auto Doctor, wiele innych).
 *   3. Log „długi” (CSV: SECONDS;PID;VALUE;UNITS — Car Scanner).
 *   4. JSON wyeksportowany z tej aplikacji.
 * Wynik: { kind, dtcs[], series|null, meta, warnings[] }
 * series: { n, t[], ch{key: number[]}, units{key}, labels{key}, absMap }
 */
(function (ID) {
  var P = ID.obdParser = {};
  var DTC_RE = /\b([PCBU][0-3][0-9A-F]{3})(?:[\s\-:._]?([0-9A-F]{2}))?\b/gi;

  P.parseNum = function (x) {
    if (x == null) return NaN;
    var s = String(x).trim().replace(/^"|"$/g, '').replace(/ |\s/g, '');
    if (!s || s === '-' || /^n\/?a$/i.test(s)) return NaN;
    if (/^-?\d+,\d+$/.test(s)) s = s.replace(',', '.');
    else if (/^-?\d{1,3}(\.\d{3})+,\d+$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
    var v = Number(s);
    return isFinite(v) ? v : NaN;
  };

  // Freeze frame (E3.9): po linii z kodem może wystąpić nagłówek „Freeze frame” / „Zamrożone dane” / „Stop-klatka”,
  // a pod nim linie „Parametr: wartość jednostka” (albo z ; = lub tabulatorem). Sekcja kończy się na
  // kolejnym kodzie albo pierwszej linii, która nie jest parametrem. Nagłówek może sam zawierać kod.
  var FF_HEAD = /(freeze\s*frame|zamro[żz]on|stop[\s-]?klatk|ramka\s+zamro)/i;
  var FF_LINE = /^\s*[-•*]?\s*([^:;=\t]*[A-Za-zÀ-ž][^:;=\t]*?)\s*[:;=\t]\s*"?(-?\d[\d\s.,]*)"?\s*;?\s*"?([^"\d;]{0,16})"?\s*$/;

  P.extractDtcs = function (text) {
    var out = {}, lines = String(text).split(/\r?\n/), cur = null, inFF = false;
    lines.forEach(function (line) {
      if (!line.trim()) return;
      var low = line.toLowerCase();
      var head = FF_HEAD.test(line);
      if (inFF && cur && !head) {
        var fm = line.match(FF_LINE);
        if (fm && !DTC_RE.test(line)) {
          var item = { name: fm[1].trim().slice(0, 60), value: P.parseNum(fm[2]), unit: (fm[3] || '').trim() };
          if (isFinite(item.value)) {
            item.key = P.matchChannel(item.name, {}) || null;
            out[cur].ff = out[cur].ff || [];
            if (out[cur].ff.length < 30) out[cur].ff.push(item);
            return;
          }
        }
        inFF = false;
      }
      var status = /pending|oczekuj/.test(low) ? 'pending' : /permanent|trwał|stały/.test(low) ? 'permanent' : /histor/.test(low) ? 'history' : 'stored';
      var m, first = null; DTC_RE.lastIndex = 0;
      while ((m = DTC_RE.exec(line))) {
        var code = m[1].toUpperCase();
        if (!first) first = code;
        if (!out[code]) out[code] = { code: code, sub: m[2] ? m[2].toUpperCase() : '', status: status, raw: line.trim().slice(0, 160) };
        else if (status !== 'stored' && out[code].status === 'stored' && !head) out[code].status = status;
      }
      DTC_RE.lastIndex = 0;
      if (first) cur = first;
      if (head && cur) { inFF = true; if (out[cur].ff) out[cur].ff = []; }
    });
    return Object.keys(out).map(function (k) { return out[k]; });
  };

  function detectDelim(lines) {
    var cands = [';', ',', '\t', '|'], best = ',', bestScore = 0;
    cands.forEach(function (d) {
      var counts = lines.slice(0, 20).map(function (l) { return splitLine(l, d).length; });
      var mode = counts.sort(function (a, b) { return a - b; })[counts.length >> 1];
      var score = mode > 1 ? mode * counts.filter(function (c) { return c === mode; }).length : 0;
      if (score > bestScore) { bestScore = score; best = d; }
    });
    return best;
  }

  function splitLine(line, d) {
    var out = [], cur = '', q = false;
    for (var i = 0; i < line.length; i++) {
      var ch = line[i];
      if (ch === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
      else if (ch === d && !q) { out.push(cur.trim()); cur = ''; }
      else cur += ch;
    }
    out.push(cur.trim());
    return out;
  }

  function unitOf(header) {
    var m = header.match(/\(([^)]*)\)\s*$|\[([^\]]*)\]\s*$/);
    return m ? (m[1] || m[2] || '').trim() : '';
  }

  function parseTime(v, i) {
    var n = P.parseNum(v);
    if (isFinite(n)) return n > 1e11 ? n / 1000 : n; // ms epoch → s
    var m = String(v).match(/(\d{1,2}):(\d{2}):(\d{2}(?:[.,]\d+)?)/);
    if (m) return (+m[1]) * 3600 + (+m[2]) * 60 + parseFloat(m[3].replace(',', '.'));
    var d = Date.parse(v);
    return isFinite(d) ? d / 1000 : i;
  }

  // Dopasowanie nagłówka do kanału (kolejność w ID.data.channels ma znaczenie)
  P.matchChannel = function (header, taken) {
    var name = header.replace(/\(([^)]*)\)\s*$|\[([^\]]*)\]\s*$/, '').trim();
    var chs = ID.data.channels;
    for (var i = 0; i < chs.length; i++) {
      var c = chs[i];
      if (!c.re.test(name)) continue;
      if (c.key === 'time') return 'time';
      if (!taken[c.key]) return c.key;
      if (c.multi) { var k = 2; while (taken[c.key + k]) k++; return c.key + k; }
      return null; // kanał już zajęty — pomijamy duplikat
    }
    return null;
  };

  function normalize(key, arr, unit) {
    var base = key.replace(/\d+$/, '');
    var def = ID.data.channels.filter(function (c) { return c.key === base; })[0];
    var kind = def ? def.kind : 'none', u = (unit || '').toLowerCase();
    var f = function (x) { return x; };
    var finite = arr.filter(isFinite), mx = finite.length ? Math.max.apply(null, finite.map(Math.abs)) : 0;
    if (kind === 'temp' && /f/.test(u) && !/c/.test(u)) f = function (x) { return (x - 32) * 5 / 9; };
    if (kind === 'pressure') {
      if (/psi/.test(u)) f = function (x) { return x * 6.895; };
      else if (/hpa|mbar/.test(u)) f = function (x) { return x / 10; };
      else if (/mpa/.test(u)) f = function (x) { return x * 1000; };
      else if (/inhg/.test(u)) f = function (x) { return x * 3.386; };
      else if (/bar/.test(u)) f = function (x) { return x * 100; };
      else if (!u && mx > 0 && mx < 5) f = function (x) { return x * 100; };
      else if (!u && mx > 1000) f = function (x) { return x / 10; };
    }
    if (kind === 'rail') {
      if (/mpa/.test(u)) f = function (x) { return x * 10; };
      else if (/kpa/.test(u)) f = function (x) { return x / 100; };
      else if (/psi/.test(u)) f = function (x) { return x / 14.504; };
      else if (!u && mx > 0 && mx <= 250) f = function (x) { return x * 10; };
    }
    if (kind === 'flow') {
      if (/lb/.test(u)) f = function (x) { return x * 7.5599; };
      else if (/kg\/h/.test(u)) f = function (x) { return x / 3.6; };
    }
    if (kind === 'speed' && /mph/.test(u)) f = function (x) { return x * 1.609; };
    return { values: arr.map(function (x) { return isFinite(x) ? f(x) : NaN; }), unit: def && def.unit ? (base === 'dpf_soot' ? (/%/.test(u) ? '%' : /g/.test(u) ? 'g' : u) : def.unit) : unit };
  }

  function finishSeries(t, raw, units, labels, warnings) {
    var s = { n: t.length, t: t, ch: {}, units: {}, labels: labels, absMap: false };
    Object.keys(raw).forEach(function (k) {
      var nr = normalize(k, raw[k], units[k]);
      s.ch[k] = nr.values; s.units[k] = nr.unit;
    });
    // Wyrównanie doładowania względnego/bezwzględnego
    if (s.ch.boost) {
      var idle = [];
      for (var i = 0; i < s.n; i++) if (!s.ch.rpm || (s.ch.rpm[i] > 500 && s.ch.rpm[i] < 1000)) idle.push(i);
      var med = function (k) { var a = idle.map(function (i) { return s.ch[k][i]; }).filter(isFinite).sort(function (a, b) { return a - b; }); return a.length ? a[a.length >> 1] : NaN; };
      var mb = med('boost');
      if (mb > 80) s.absMap = true;
      if (s.ch.boost_des) {
        var md = med('boost_des');
        if (isFinite(mb) && isFinite(md) && Math.abs(mb - md) > 60) {
          var k = mb < md ? 'boost' : 'boost_des';
          s.ch[k] = s.ch[k].map(function (x) { return x + 101.3; });
          warnings.push('Doładowanie rzeczywiste i zadane były w różnych skalach (względne/bezwzględne) — wyrównano o ciśnienie atmosferyczne.');
          s.absMap = true;
        }
      }
    }
    return s;
  }

  function parseWide(rows, header, warnings) {
    var taken = {}, map = [], unmapped = [];
    header.forEach(function (h, i) {
      var k = P.matchChannel(h, taken);
      if (k) { taken[k] = true; map.push({ i: i, key: k, header: h }); } else if (h) unmapped.push(h);
    });
    var timeCol = map.filter(function (m) { return m.key === 'time'; })[0];
    var data = map.filter(function (m) { return m.key !== 'time'; });
    if (data.length === 0) return null;
    var t = [], raw = {}, units = {}, labels = {};
    data.forEach(function (m) { raw[m.key] = []; units[m.key] = unitOf(m.header); labels[m.key] = m.header; });
    rows.forEach(function (r, i) {
      if (r.length < 2) return;
      t.push(timeCol ? parseTime(r[timeCol.i], i) : i);
      data.forEach(function (m) { raw[m.key].push(P.parseNum(r[m.i])); });
    });
    var t0 = t[0] || 0; t = t.map(function (x) { return x - t0; });
    if (!timeCol) warnings.push('Brak kolumny czasu — przyjęto 1 próbkę na sekundę.');
    return { series: finishSeries(t, raw, units, labels, warnings), mapped: data.map(function (m) { return { header: m.header, key: m.key }; }), unmapped: unmapped };
  }

  function parseLong(rows, header, warnings) {
    var low = header.map(function (h) { return h.toLowerCase(); });
    var iT = low.findIndex(function (h) { return /^(seconds|time|czas|sekundy)/.test(h); });
    var iP = low.findIndex(function (h) { return /^(pid|parametr|name|nazwa)$/.test(h); });
    var iV = low.findIndex(function (h) { return /^(value|wartość|wartosc)$/.test(h); });
    var iU = low.findIndex(function (h) { return /^(units?|jednostk)/.test(h); });
    var perPid = {};
    rows.forEach(function (r, i) {
      var pid = r[iP]; if (!pid) return;
      var v = P.parseNum(r[iV]); if (!isFinite(v)) return;
      var tt = iT >= 0 ? parseTime(r[iT], i) : i;
      (perPid[pid] = perPid[pid] || { u: iU >= 0 ? r[iU] : '', pts: [] }).pts.push([tt, v]);
    });
    var taken = {}, map = [], unmapped = [];
    Object.keys(perPid).forEach(function (pid) {
      var k = P.matchChannel(pid, taken);
      if (k && k !== 'time') { taken[k] = true; map.push({ pid: pid, key: k }); } else unmapped.push(pid);
    });
    if (!map.length) return null;
    var tmin = Infinity, tmax = -Infinity;
    map.forEach(function (m) { perPid[m.pid].pts.forEach(function (p) { tmin = Math.min(tmin, p[0]); tmax = Math.max(tmax, p[0]); }); });
    var step = Math.max(0.5, (tmax - tmin) / 4000);
    var n = Math.floor((tmax - tmin) / step) + 1, t = [], raw = {}, units = {}, labels = {};
    for (var i = 0; i < n; i++) t.push(Math.round(i * step * 10) / 10);
    map.forEach(function (m) {
      var pts = perPid[m.pid].pts.sort(function (a, b) { return a[0] - b[0]; });
      var arr = new Array(n).fill(NaN), j = 0, last = NaN, lastT = -1e9;
      for (var b = 0; b < n; b++) {
        var tb = tmin + b * step;
        while (j < pts.length && pts[j][0] <= tb + step / 2) { last = pts[j][1]; lastT = pts[j][0]; j++; }
        if (tb - lastT <= 5) arr[b] = last; // wypełnianie wstecz max 5 s
      }
      raw[m.key] = arr; units[m.key] = perPid[m.pid].u || unitOf(m.pid); labels[m.key] = m.pid;
    });
    warnings.push('Log w formacie długim (PID/VALUE) — dane zrównano do wspólnej osi czasu co ' + step + ' s.');
    return { series: finishSeries(t, raw, units, labels, warnings), mapped: map.map(function (m) { return { header: m.pid, key: m.key }; }), unmapped: unmapped };
  }

  P.parse = function (text, filename) {
    var warnings = [], name = filename || 'wklejony tekst';
    text = String(text || '').replace(/^﻿/, '');
    if (/^\s*[{[]/.test(text)) {
      try {
        var j = JSON.parse(text);
        if (j && j.app === 'insignia-doktor') return { kind: 'session', session: j.session, dtcs: [], series: null, meta: { file: name, format: 'Eksport aplikacji' }, warnings: warnings };
      } catch (e) { warnings.push('Plik wygląda na JSON, ale nie dał się odczytać.'); }
    }
    var lines = text.split(/\r?\n/).filter(function (l) { return l.trim(); });
    var dtcs = P.extractDtcs(text);
    var result = { kind: 'dtc', dtcs: dtcs, series: null, meta: { file: name, format: 'Tekst / raport kodów', rows: lines.length }, warnings: warnings };
    if (lines.length >= 3) {
      var d = detectDelim(lines);
      var rows = lines.map(function (l) { return splitLine(l, d); });
      var hIdx = rows.findIndex(function (r) { return r.length > 1 && r.filter(function (c) { return c && !isFinite(P.parseNum(c)); }).length >= 2; });
      if (hIdx >= 0 && rows.length - hIdx > 2) {
        var header = rows[hIdx], body = rows.slice(hIdx + 1).filter(function (r) { return r.length >= header.length - 1; });
        var isLong = header.some(function (h) { return /^pid$/i.test(h); }) && header.some(function (h) { return /^(value|wartość)$/i.test(h); });
        var parsed = isLong ? parseLong(body, header, warnings) : parseWide(body, header, warnings);
        if (parsed && parsed.series.n > 2) {
          // W logach nie traktujemy liczb jak kodów; kody bierzemy tylko z linii przed nagłówkiem
          result.dtcs = P.extractDtcs(lines.slice(0, hIdx).join('\n'));
          result.kind = result.dtcs.length ? 'mixed' : 'log';
          result.series = parsed.series;
          result.meta = { file: name, format: isLong ? 'Log CSV (format długi PID/VALUE, np. Car Scanner)' : 'Log CSV (kolumny = parametry)', rows: body.length, delimiter: d, mapped: parsed.mapped, unmapped: parsed.unmapped, duration: parsed.series.t[parsed.series.n - 1] };
        }
      }
    }
    if (result.kind === 'dtc' && !dtcs.length) warnings.push('Nie znaleziono kodów błędów ani rozpoznawalnych parametrów. Sprawdź, czy to eksport kodów lub log CSV.');
    return result;
  };
})(globalThis.ID = globalThis.ID || {});
