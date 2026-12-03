/*
 * UI: widoki, routing po #hash, obsługa zdarzeń.
 * Cała logika diagnostyczna jest w src/core — tutaj tylko prezentacja i przekazywanie akcji.
 */
{
  const ID = globalThis.ID;
  ID.kb.build();
  const dataErrors = ID.kb.validate();
  if (dataErrors.length) console.warn('Błędy w bazie wiedzy:', dataErrors);

  const E = ID.engine, K = ID.kb, D = ID.data;
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (x, d = 1) => (isFinite(x) ? (Math.round(x * 10 ** d) / 10 ** d).toLocaleString('pl-PL') : '—');
  const VIEWS = ['start', 'diagnoza', 'krok', 'obd', 'wiedza', 'raport', 'historia', 'ksiazka', 'pomoc', 'jak-to-dziala'];
  const H = ID.history, B = ID.book;
  const SEV = { info: 'Informacyjnie', warn: 'Uwaga', high: 'Pilne', stop: 'Nie jedź / ryzyko' };
  const DIY = { diy: 'Zrobisz sam', tools: 'Sam z narzędziami', service: 'Serwis' };
  const METHOD = { look: 'Oględziny', listen: 'Słuch / odczucie', obd: 'OBD podstawowe', obdx: 'OBD rozszerzone', measure: 'Pomiar', drive: 'Jazda próbna', history: 'Dokumenty / historia', service: 'Tylko serwis' };
  const LEVEL = { 1: 'łatwe', 2: 'średnie', 3: 'warsztat' };

  let HS = H.load();
  let S = H.current(HS).session;
  let BOOK = B.load();
  const ui = { sys: null, open: null, ktab: 'budowa', kq: '', obd: null, carObs: null, zoom: null,
    step: { skip: [], undo: [] }, cmp: [], bookEdit: null, bookDraft: null, wake: null };

  const save = () => { H.put(HS, S); if (!H.save(HS)) toast('Nie udało się zapisać — pamięć przeglądarki jest pełna lub zablokowana.'); };
  const saveBook = () => { if (!B.save(BOOK)) toast('Nie udało się zapisać książki serwisowej.'); };
  const switchTo = (id) => { H.select(HS, id); S = H.current(HS).session; ui.open = null; ui.obd = null; ui.zoom = null; ui.step = { skip: [], undo: [] }; H.save(HS); };
  const short = (t) => t.split(/[(/]/)[0].trim();
  const dt = (t) => new Date(t).toLocaleDateString('pl-PL');
  const zl = (x) => (x == null ? '—' : x.toLocaleString('pl-PL', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' zł');
  const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const download = (name, text, type) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
    document.body.append(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  };
  const toast = (msg) => { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2600); };
  const sysName = (id) => (K.systems[id] ? K.systems[id].short : id);

  /* ───────── Rysunek auta (lokalizacja systemów) ───────── */
  const CAR = {
    body: 'M38 196L34 176Q36 160 58 154L150 140Q215 130 262 126L352 82Q380 70 430 68L540 70Q600 76 650 108L712 136Q730 140 738 150L744 186Q744 200 730 204L668 204A58 58 0 0 0 554 204L228 204A58 58 0 0 0 114 204L60 204Q40 204 38 196Z',
    glass: 'M276 127L356 88Q382 78 430 77L536 79Q588 84 626 110L640 121Z',
    lines: 'M468 78L462 126M592 92L606 122M262 132L652 124M300 132Q296 168 304 200M458 128Q454 168 462 202M80 162Q400 150 722 154',
    lamps: 'M42 160L92 151L88 161L48 167ZM700 133L738 147L736 155L700 145Z',
    ghost: [
      ['rect', { x: 66, y: 152, width: 128, height: 46, rx: 6 }],
      ['rect', { x: 196, y: 168, width: 52, height: 30, rx: 5 }],
      ['rect', { x: 44, y: 150, width: 10, height: 46, rx: 2 }],
      ['rect', { x: 100, y: 142, width: 30, height: 14, rx: 2 }],
      ['rect', { x: 424, y: 190, width: 100, height: 13, rx: 3 }],
      ['rect', { x: 640, y: 178, width: 44, height: 20, rx: 4 }],
      ['path', { d: 'M232 200L250 210L720 212' }],
      ['rect', { x: 270, y: 204, width: 70, height: 14, rx: 5 }],
    ],
    wheels: [[171, 206], [611, 206]],
    pins: { cooling: [50, 174], electrical: [114, 148], engine: [150, 176], air: [206, 152], hvac: [330, 142], suspension: [171, 206], transmission: [222, 186], exhaust: [306, 211], fuel: [474, 196], brakes: [611, 206] },
  };

  function systemStatus(ev) {
    const order = ['confirmed', 'likely', 'open', 'unresolved', 'excluded'];
    const out = {};
    ev.ranked.forEach((x) => {
      const s = x.problem.system, cur = out[s];
      if (!cur || order.indexOf(x.status) < order.indexOf(cur)) out[s] = x.status;
    });
    return out;
  }

  function drawCar(svg, ev) {
    const W = svg.clientWidth, H = svg.clientHeight;
    if (!W || !H) return;
    const wide = W >= 600;
    const top = wide ? 58 : 14, bot = wide ? 52 : 14;
    const k = Math.min((W - 32) / 800, (H - top - bot) / 262);
    const x0 = (W - 800 * k) / 2, y0 = top + (H - top - bot - 262 * k) / 2;
    const P = (x, y) => [x0 + x * k, y0 + y * k];
    const st = systemStatus(ev);
    const col = { confirmed: 'var(--red)', likely: 'var(--amber)', open: 'var(--blue)', unresolved: 'var(--grey)', excluded: 'var(--grey)' };
    const g = `transform="translate(${x0} ${y0}) scale(${k})"`;
    let h = `<ellipse cx="${x0 + 392 * k}" cy="${y0 + 254 * k}" rx="${370 * k}" ry="${7 * k}" fill="var(--soft2)"/>`;
    h += `<g ${g} fill="none" stroke="var(--car)" stroke-linejoin="round" stroke-linecap="round">`;
    h += `<path d="${CAR.body}" fill="var(--bg)" stroke-width="${2.2 / k}"/>`;
    h += `<path d="${CAR.glass}" fill="var(--soft2)" stroke-width="${1.4 / k}"/>`;
    h += `<path d="${CAR.lines}" stroke-width="${1 / k}" opacity=".55"/>`;
    h += `<path d="${CAR.lamps}" fill="var(--soft2)" stroke-width="${1 / k}"/>`;
    h += `<g stroke-dasharray="${4 / k} ${3 / k}" stroke-width="${1 / k}" opacity=".5">` + CAR.ghost.map(([t, a]) => `<${t} ${Object.entries(a).map(([kk, v]) => `${kk}="${v}"`).join(' ')}/>`).join('') + '</g>';
    CAR.wheels.forEach(([cx, cy]) => {
      h += `<circle cx="${cx}" cy="${cy}" r="46" fill="var(--ink)" stroke="none"/><circle cx="${cx}" cy="${cy}" r="30" fill="var(--soft2)" stroke="var(--bg)" stroke-width="${2 / k}"/>`;
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; h += `<path d="M${cx} ${cy}L${cx + Math.cos(a) * 27} ${cy + Math.sin(a) * 27}" stroke="var(--grey)" stroke-width="${3 / k}"/>`; }
      h += `<circle cx="${cx}" cy="${cy}" r="8" fill="var(--bg)" stroke="var(--grey)" stroke-width="${1.5 / k}"/>`;
    });
    h += '</g>';
    // Pins + callouts
    const ids = Object.keys(CAR.pins);
    const topRow = ids.filter((id) => ['cooling', 'electrical', 'engine', 'air', 'hvac'].includes(id)).sort((a, b) => CAR.pins[a][0] - CAR.pins[b][0]);
    const botRow = ids.filter((id) => !topRow.includes(id)).sort((a, b) => CAR.pins[a][0] - CAR.pins[b][0]);
    const lab = (row, y, up) => row.forEach((id, i) => {
      const [px, py] = P(...CAR.pins[id]);
      const span = Math.min(W - 32, 1000), lx = (W - span) / 2 + (i + 0.5) * (span / row.length);
      const ly = up ? y : H - y;
      const c = col[st[id]] || 'var(--mute)';
      if (wide) {
        h += `<path d="M${lx} ${up ? ly + 6 : ly - 16}L${px} ${py}" fill="none" stroke="var(--grey)" stroke-width="1"/>`;
        h += `<text x="${lx}" y="${ly}" text-anchor="middle" font-size="14" font-weight="${ui.sys === id ? 700 : 500}" fill="${ui.sys === id ? 'var(--ink)' : c}">${esc(K.systems[id].short)}</text>`;
      }
    });
    lab(topRow, 30, true); lab(botRow, 14, false);
    ids.forEach((id) => {
      const [px, py] = P(...CAR.pins[id]);
      const c = col[st[id]] || 'var(--bg)', sel = ui.sys === id;
      h += `<g class="pin" data-act="sys" data-id="${id}" role="button" tabindex="0" aria-label="${esc(K.systems[id].name)}">`;
      h += `<circle cx="${px}" cy="${py}" r="${sel ? 13 : 9}" fill="${sel ? 'var(--acc)' : c}" stroke="var(--ink)" stroke-width="2"/>`;
      if (st[id] && st[id] !== 'excluded' && !sel) h += `<circle cx="${px}" cy="${py}" r="3.5" fill="var(--bg)"/>`;
      h += '<circle cx="' + px + '" cy="' + py + '" r="22" fill="transparent"/></g>';
    });
    svg.innerHTML = h;
  }

  /* ───────── Pytania doprecyzowujące ───────── */
  function questionsHtml() {
    const qs = E.questionsFor(S);
    if (!qs.length) return '';
    return `<div class="qbox"><h3>Doprecyzuj objawy</h3><p class="small mute">Odpowiedzi przesuwają listę przyczyn. Kliknij ponownie, żeby cofnąć.</p>
      ${qs.map(({ symptom, question: q, answer }) => `<div class="q"><p><b>${esc(q.text)}</b> <span class="small mute">· ${esc(short(K.symptoms[symptom].title))}</span></p>
        <div class="chips">${q.options.map((o) => `<button class="chip opt" data-act="ans" data-q="${q.id}" data-o="${o.id}" aria-pressed="${answer === o.id}">${esc(o.label)}</button>`).join('')}</div></div>`).join('')}</div>`;
  }

  /* ───────── Widok: Start ───────── */
  function vStart(ev) {
    const sys = ui.sys;
    const list = D.symptoms.filter((s) => !sys || s.system === sys || s.candidates.some(([pid]) => K.problems[pid].system === sys));
    const n = S.symptoms.length;
    return `
    <section class="band"><div class="wrap hero">
      <div class="hero-h">
        <h1>Co się dzieje z autem?</h1>
        <p class="mute">Zaznacz objawy. Aplikacja ułoży listę możliwych przyczyn i poprowadzi Cię przez sprawdzenia: od najprostszych, które zrobisz sam, do tych, o które poprosisz serwis.</p>
      </div>
      <div class="fig" id="carFig"><svg id="car" role="img" aria-label="Rysunek auta z zaznaczonymi układami. Kolor punktu pokazuje stan diagnozy w danym układzie."></svg></div>
      <div class="chips" role="group" aria-label="Filtr układów">
        <button class="chip" data-act="sys" data-id="" aria-pressed="${!sys}">Wszystkie układy</button>
        ${D.systems.filter((s) => CAR.pins[s.id]).map((s) => `<button class="chip" data-act="sys" data-id="${s.id}" aria-pressed="${sys === s.id}">${esc(s.short)}</button>`).join('')}
      </div>
    </div></section>
    <section class="band" style="padding-top:0"><div class="wrap">
      <h2>${sys ? 'Objawy: ' + esc(K.systems[sys].name) : 'Objawy'}</h2>
      <div class="symgrid">${list.map((s) => `<button class="sym" data-act="sym" data-id="${s.id}" aria-pressed="${S.symptoms.includes(s.id)}"><b>${esc(s.title)}</b><span>${esc(s.hint)}</span></button>`).join('')}</div>
      ${questionsHtml()}
      <div class="quick" style="margin-top:24px">
        <div class="card tint"><h3>Masz kody błędów lub log?</h3><p class="small mute">Wgraj eksport z aplikacji OBD — kody i wykresy same podniosą właściwe hipotezy.</p><a class="btn" href="#obd">Przejdź do OBD</a></div>
        <div class="card tint"><h3>Nie wiesz, co nagrać?</h3><p class="small mute">Przewodnik mówi, jakie raporty pobrać i jak nagrać jazdę próbną dla Twojego objawu.</p><a class="btn" href="#obd" data-act="go-guide">Przewodnik OBD</a></div>
        <div class="card tint"><h3>Pierwszy raz?</h3><p class="small mute">Krótko: jak działa aplikacja i jak bezpiecznie sprawdzać auto.</p><a class="btn" href="#pomoc">Instrukcja</a></div>
      </div>
    </div></section>
    ${n ? `<div class="bar"><span>Wybrane objawy: <b>${n}</b> · hipotez do sprawdzenia: <b>${ev.active.length}</b></span><a class="btn pri" href="#diagnoza">Zacznij diagnozę</a></div>` : ''}`;
  }

  /* ───────── Widok: Diagnoza ───────── */
  function flowHtml(x, ev) {
    const pips = x.problem.checks.map((c) => { const r = E.effectiveCheck(S, x.id, c.id).r; return `<span class="n" title="${esc(c.title)}"><span class="dot ${({ pos: 'confirmed', neg: 'open', skip: '' })[r] || 'excluded'}" style="${r === 'neg' ? 'background:var(--ok)' : ''}"></span>${esc(c.title.split(' ').slice(0, 3).join(' '))}…</span>`; }).join('');
    const nexts = (x.problem.next || []).map((nid) => {
      const r = ev.ranked.find((y) => y.id === nid);
      return `<button class="n" data-act="open" data-id="${nid}"><span class="dot ${r ? r.status : ''}"></span>${esc(K.problems[nid].title.split(/[(/]/)[0].trim())}</button>`;
    }).join('<span class="arr">lub</span>');
    const from = x.from.length ? x.from.map((f) => `<button class="n" data-act="open" data-id="${f}"><span class="dot excluded"></span><s>${esc(K.problems[f].title.split(/[(/]/)[0].trim())}</s></button><span class="arr">→</span>`).join('') : '';
    return `<div class="flow" aria-label="Ścieżka diagnostyczna">${from}<span class="n cur">${esc(x.problem.title.split(/[(/]/)[0].trim())}</span><span class="arr">→</span>${pips}<span class="arr">→ jeśli wszystko w normie:</span>${nexts}</div>`;
  }

  function hypHtml(x, ev) {
    const p = x.problem, open = ui.open === x.id, res = S.checks[x.id] || {};
    const pct = Math.round(x.prob * 100);
    const head = `<button class="head" data-act="open" data-id="${x.id}" aria-expanded="${open}">
      <span class="t">${esc(p.title)}</span>
      <span class="pill ${x.status}">${E.STATUS[x.status]}</span>
      <span class="meter ${x.status}"><i><s style="width:${x.status === 'excluded' ? 0 : Math.max(2, pct)}%"></s></i><em>${x.status === 'excluded' ? '—' : pct + '%'}</em></span>
      <span class="tags"><span class="pill">${esc(sysName(p.system))}</span><span class="pill ${p.severity}">${SEV[p.severity]}</span><span class="pill">${DIY[p.diy]}</span><span class="pill">${x.stats.answered}/${x.stats.total} sprawdzeń</span></span>
    </button>`;
    if (!open) return `<article class="hyp ${x.status}" id="h-${x.id}">${head}</article>`;
    const checks = p.checks.map((c) => {
      const eff = E.effectiveCheck(S, x.id, c.id), r = eff.r || '', own = res[c.id] || '';
      const shared = (K.sharedOf[c.id] || []).map((o) => `<button class="lnk" data-act="open" data-id="${o.p}" data-scroll="1">${esc(short(K.problems[o.p].title))}</button>`).join(', ');
      const via = eff.via ? `<p class="small inh">Wynik przejęty ze sprawdzenia „${esc(K.check(eff.via.p, eff.via.c).title)}” (${esc(short(K.problems[eff.via.p].title))}). Możesz zaznaczyć tu inny.</p>` : '';
      return `<div class="chk ${r}">
        <h4>${esc(c.title)}</h4>
        <div class="meta">${METHOD[c.method]} · ${LEVEL[c.level]}${c.strong ? ' · mocny dowód' : ''}${shared ? ` · wspólne z: ${shared}` : ''}</div>
        ${via}
        <p class="small">${esc(c.how)}</p>
        <div class="res"><div><b>Znaleziono, jeśli…</b>${esc(c.pos)}</div><div><b>W normie, jeśli…</b>${esc(c.neg)}</div></div>
        <div class="seg" role="group" aria-label="Wynik sprawdzenia">
          <button class="p" data-act="chk" data-p="${x.id}" data-c="${c.id}" data-r="pos" aria-pressed="${r === 'pos'}">Znaleziono</button>
          <button class="n" data-act="chk" data-p="${x.id}" data-c="${c.id}" data-r="neg" aria-pressed="${r === 'neg'}">W normie</button>
          <button class="s" data-act="chk" data-p="${x.id}" data-c="${c.id}" data-r="skip" aria-pressed="${r === 'skip'}">Nie da się sprawdzić</button>
          ${own ? `<button data-act="chk" data-p="${x.id}" data-c="${c.id}" data-r="">Cofnij</button>` : ''}
        </div></div>`;
    }).join('');
    const verdict = {
      confirmed: `<div class="alert">To najpewniej jest przyczyna. ${p.diy === 'diy' ? 'Możesz spróbować naprawić to sam (niżej).' : 'Przekaż raport serwisowi.'}</div>`,
      excluded: `<div class="alert info">Wykluczona: wszystkie sprawdzenia w normie. Aplikacja dodała kolejne podejrzenia do listy.</div>`,
      unresolved: `<div class="alert info">Nie dało się tego rozstrzygnąć samodzielnie. To dobra rzecz do zlecenia w serwisie.</div>`,
    }[x.status] || '';
    return `<article class="hyp ${x.status}" id="h-${x.id}">${head}<div class="body">
      ${flowHtml(x, ev)}
      ${verdict}
      <p>${esc(p.summary)}</p>
      <p class="small mute">Dlaczego na liście: ${esc(x.reasons.join(' · ') || 'dodana ręcznie')}</p>
      <h3>Jak to sprawdzić</h3>
      <div class="checks">${checks}</div>
      <div class="fix">
        <div class="card"><h3>Co możesz zrobić sam</h3>${p.fix.diy.length ? '<ul>' + p.fix.diy.map((t) => `<li>${esc(t)}</li>`).join('') + '</ul>' : '<p class="small mute">Nic sensownego — to robota dla warsztatu.</p>'}</div>
        <div class="card"><h3>Co zrobi serwis</h3><p class="small">${esc(p.fix.service)}</p><p class="small mute">Orientacyjny koszt: <span class="nowrap">${esc(p.cost)}</span></p></div>
        <div class="card tint"><h3>Powiedz w serwisie</h3><p class="small">„${esc(p.tell)}”</p>${p.dtc.length ? `<p class="small mute">Powiązane kody: ${p.dtc.slice(0, 8).join(', ')}${p.dtc.length > 8 ? '…' : ''}</p>` : ''}</div>
      </div>
    </div></article>`;
  }

  function ffHtml(d) {
    const notes = ID.obdAnalyzer.ffNotes(d.ff);
    return `<div class="ff"><b>Warunki w chwili zapisania ${esc(d.code)}</b> <span class="small mute">(freeze frame)</span>
      <dl>${d.ff.map((f) => `<div><dt>${esc(f.name)}</dt><dd>${esc(fmt(f.value, 2))} ${esc(f.unit)}</dd></div>`).join('')}</dl>
      ${notes.length ? `<ul class="small">${notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}</div>`;
  }

  function resolutionHtml(ev) {
    const r = S.resolution;
    const ids = ev.ranked.map((x) => x.id);
    const rest = D.problems.filter((p) => !ids.includes(p.id)).map((p) => p.id);
    const opt = (pid) => `<option value="${pid}" ${r && r.problem === pid ? 'selected' : ''}>${esc(K.problems[pid].title)}</option>`;
    return `<details class="more" ${r ? 'open' : ''}><summary>${r ? 'Rozwiązanie zapisane' : 'Naprawione? Zapisz, co było przyczyną'}</summary>
      ${r ? `<p class="small"><b>${esc(r.problem ? K.problems[r.problem].title : 'Inna przyczyna')}</b>${r.note ? ' — ' + esc(r.note) : ''}</p>` : ''}
      <label for="resSel" class="small">Co okazało się przyczyną?</label>
      <select id="resSel"><option value="">Inna / nie wiem</option><optgroup label="Z tej diagnozy">${ids.map(opt).join('')}</optgroup><optgroup label="Pozostałe">${rest.map(opt).join('')}</optgroup></select>
      <label for="resNote" class="small" style="display:block;margin-top:8px">Notatka (np. co wymieniono)</label>
      <input type="text" id="resNote" value="${esc(r ? r.note : '')}" maxlength="200">
      <div class="row" style="margin-top:8px"><button class="btn sm" data-act="res-save">Zapisz</button><button class="btn sm pri" data-act="res-book">Zapisz i dodaj do książki</button>${r ? '<button class="btn sm ghost" data-act="res-clear">Usuń</button>' : ''}</div>
      <p class="small mute" style="margin-top:6px">Po naprawie załóż w Historii „nową diagnozę po naprawie” i porównaj, co ustąpiło.</p></details>`;
  }

  function vDiag(ev) {
    if (!S.symptoms.length && !S.dtcs.length && !S.findings.length && !S.manual.length) {
      return `<section class="band"><div class="wrap"><h1>Diagnoza</h1><p>Nie ma jeszcze danych. Zacznij od wybrania objawów albo wgraj kody błędów.</p><div class="row"><a class="btn pri" href="#start">Wybierz objawy</a><a class="btn" href="#obd">Wgraj plik OBD</a></div></div></section>`;
    }
    const nx = ev.next;
    const urgent = ev.urgent.map((u) => `<div class="alert">${esc(u)}</div>`).join('');
    const obdFirst = ev.obdFirst ? `<div class="alert info">Przy tych objawach najpierw odczytaj kody błędów — to najtańsza i najszybsza wskazówka. <a href="#obd">Wgraj kody</a></div>` : '';
    const chips = S.symptoms.map((sid) => `<button class="chip" data-act="sym" data-id="${sid}" aria-pressed="true" title="Usuń objaw">${esc(K.symptoms[sid].title)} ✕</button>`).join('');
    const dtcs = S.dtcs.map((d) => `<button class="chip" data-act="dtc-del" data-id="${d.code}" title="Usuń kod">${esc(d.code)} ✕</button>`).join('');
    const finds = S.findings.map((f) => `<button class="chip" data-act="find-del" data-id="${f.rule}" title="Usuń">${esc(f.title)} ✕</button>`).join('');
    const active = ev.ranked.filter((x) => x.status !== 'excluded');
    const excl = ev.excluded;
    const addable = D.problems.filter((p) => !ev.ranked.some((x) => x.id === p.id));
    return `<section class="band"><div class="wrap dgrid">
      <aside class="side">
        <h1>Diagnoza</h1>
        ${urgent}${obdFirst}
        ${nx ? `<div class="next"><p class="small" style="margin:0 0 4px">Najlepszy następny krok</p><h3>${esc(nx.check.title)}</h3><p class="how">${esc(nx.check.how)}</p><p class="small">Sprawdza: <b>${esc(nx.problem.title)}</b> · ${METHOD[nx.check.method]} · ${LEVEL[nx.check.level]}</p><div class="row"><button class="btn" data-act="open" data-id="${nx.problemId}" data-scroll="1">Przejdź do sprawdzenia</button><a class="btn ghost" href="#krok">Przy aucie: krok po kroku</a></div></div>`
        : `<div class="card tint"><h3>Brak otwartych sprawdzeń</h3><p class="small">Wszystko, co dało się sprawdzić samemu, zostało sprawdzone. Przygotuj raport dla serwisu.</p><a class="btn pri" href="#raport">Raport</a></div>`}
        <div style="margin-top:16px">${questionsHtml()}</div>
        <div style="margin-top:16px"><h3>Dane wejściowe</h3>
          <div class="chips">${chips}${dtcs}${finds}</div>
          ${S.dtcs.filter((d) => d.ff && d.ff.length).map((d) => ffHtml(d)).join('')}
          <p class="small mute" style="margin-top:8px"><a href="#start">Dodaj objaw</a> · <a href="#obd">Dodaj dane OBD</a></p>
          <label for="notes" class="small"><b>Twój opis</b> (trafi do raportu)</label>
          <textarea id="notes" placeholder="Np. od tygodnia przy wyprzedzaniu auto traci moc, kontrolka gaśnie po ponownym uruchomieniu.">${esc(S.notes)}</textarea>
        </div>
        ${resolutionHtml(ev)}
      </aside>
      <div>
        <div class="row" style="justify-content:space-between;margin-bottom:10px"><h2 style="margin:0">Możliwe przyczyny (${active.length})</h2><span class="small mute">Kliknij, żeby rozwinąć sprawdzenia</span></div>
        ${active.map((x) => hypHtml(x, ev)).join('')}
        ${excl.length ? `<h2 style="margin-top:24px">Wykluczone (${excl.length})</h2>${excl.map((x) => hypHtml(x, ev)).join('')}` : ''}
        <details class="more"><summary>Dodaj hipotezę ręcznie</summary>
          <div class="row" style="margin-top:8px"><select id="addSel" aria-label="Hipoteza">${addable.map((p) => `<option value="${p.id}">${esc(sysName(p.system))}: ${esc(p.title)}</option>`).join('')}</select><button class="btn" data-act="addp">Dodaj</button></div></details>
        <details class="more"><summary>Dziennik zmian sesji</summary><ol class="log">${S.log.slice().reverse().map((l) => `<li>${new Date(l.t).toLocaleString('pl-PL')} — ${esc(l.text)}</li>`).join('')}</ol></details>
      </div>
    </div></section>`;
  }

  /* ───────── Widok: Przy aucie — krok po kroku (E4.8) ───────── */
  function vStep(ev) {
    if (!ev.ranked.length) {
      return `<section class="band"><div class="wrap step"><h1>Przy aucie</h1><p>Najpierw zaznacz objawy albo wgraj kody — wtedy poprowadzę Cię przez sprawdzenia po kolei.</p><div class="row"><a class="btn pri" href="#start">Wybierz objawy</a><a class="btn" href="#obd">Wgraj kody</a></div></div></section>`;
    }
    const n = E.nextStep(S, ev.ranked, { skip: ui.step.skip });
    const done = ev.ranked.reduce((a, x) => a + x.stats.answered, 0);
    const undo = ui.step.undo.length ? `<button class="btn" data-act="step-undo">← Cofnij ostatnie</button>` : '';
    if (!n) {
      return `<section class="band"><div class="wrap step">
        <p class="small mute">Przy aucie · odpowiedzi: ${done}</p>
        <h1>${ui.step.skip.length ? 'Zostały tylko odłożone sprawdzenia' : 'Koniec sprawdzeń, które zrobisz sam'}</h1>
        <p>${ui.step.skip.length ? `Odłożyłeś ${ui.step.skip.length} ${ui.step.skip.length === 1 ? 'sprawdzenie' : 'sprawdzeń'}. Możesz do nich wrócić albo przygotować raport.` : 'Wszystko, co dało się sprawdzić samemu, jest zaznaczone. Raport powie serwisowi, co już wiesz.'}</p>
        <div class="row">${ui.step.skip.length ? '<button class="btn pri" data-act="step-reset">Wróć do odłożonych</button>' : ''}<a class="btn ${ui.step.skip.length ? '' : 'pri'}" href="#raport">Raport dla serwisu</a><a class="btn" href="#diagnoza">Lista przyczyn</a>${undo}</div>
      </div></section>`;
    }
    const x = ev.ranked.find((y) => y.id === n.problemId), c = n.check;
    const after = E.queue(S, ev.ranked, { skip: ui.step.skip.concat([n.problemId + ':' + n.checkId]) }).slice(0, 3);
    return `<section class="band"><div class="wrap step">
      <p class="small mute">Przy aucie · odpowiedzi: ${done}${ui.wake ? ' · ekran nie zgaśnie' : ''}</p>
      <div class="stepcard">
        <p class="small" style="margin:0 0 6px">Sprawdzasz: <b>${esc(x.problem.title)}</b> <span class="pill ${x.status}">${E.STATUS[x.status]} · ${Math.round(x.prob * 100)}%</span></p>
        <h1>${esc(c.title)}</h1>
        <p class="small mute">${METHOD[c.method]} · ${LEVEL[c.level]}${c.strong ? ' · mocny dowód' : ''}${(K.sharedOf[c.id] || []).length ? ' · wynik liczy się też dla: ' + (K.sharedOf[c.id] || []).map((o) => esc(short(K.problems[o.p].title))).join(', ') : ''}</p>
        <p class="how">${esc(c.how)}</p>
        <div class="res"><div><b>Znaleziono, jeśli…</b>${esc(c.pos)}</div><div><b>W normie, jeśli…</b>${esc(c.neg)}</div></div>
      </div>
      <div class="bigbtns" role="group" aria-label="Wynik sprawdzenia">
        <button class="p" data-act="step" data-p="${n.problemId}" data-c="${n.checkId}" data-r="pos">Znaleziono</button>
        <button class="n" data-act="step" data-p="${n.problemId}" data-c="${n.checkId}" data-r="neg">W normie</button>
        <button class="s" data-act="step" data-p="${n.problemId}" data-c="${n.checkId}" data-r="skip">Nie da się sprawdzić</button>
      </div>
      <div class="row" style="margin-top:12px"><button class="btn" data-act="step-later" data-id="${n.problemId}:${n.checkId}">Odłóż na później</button>${undo}<button class="btn ghost" data-act="open" data-id="${n.problemId}">Szczegóły tej przyczyny</button></div>
      ${after.length ? `<h3 style="margin-top:22px">Potem</h3><ol class="steps small">${after.map((a) => `<li>${esc(a.check.title)} <span class="mute">· ${esc(short(a.problem.title))} · ${LEVEL[a.check.level]}</span></li>`).join('')}</ol>` : ''}
      ${ev.urgent.map((u) => `<div class="alert">${esc(u)}</div>`).join('')}
    </div></section>`;
  }

  // Jedna prośba naraz (render() woła to przy każdym przerysowaniu); jeśli w międzyczasie
  // użytkownik opuścił tryb „Przy aucie”, od razu zwalniamy blokadę.
  let wakeBusy = false;
  async function wakeLock(on) {
    if (wakeBusy) return;
    wakeBusy = true;
    try {
      if (on && !ui.wake && navigator.wakeLock && document.visibilityState === 'visible') {
        const lock = await navigator.wakeLock.request('screen');
        lock.addEventListener('release', () => { if (ui.wake === lock) ui.wake = null; });
        if (current() === 'krok') { ui.wake = lock; render(true); } else await lock.release();
      } else if (!on && ui.wake) { const lock = ui.wake; ui.wake = null; await lock.release(); }
    } catch (e) { ui.wake = null; }
    wakeBusy = false;
    // Zmiana widoku w trakcie prośby: dociągnij stan do bieżącego widoku (bez ponawiania nieudanej prośby).
    const want = current() === 'krok';
    if (want !== on && want !== !!ui.wake) wakeLock(want);
  }

  /* ───────── Widok: OBD ───────── */
  function sparkSvg(st) {
    const v = st.spark, n = v.length; if (n < 2) return '';
    const fin = v.filter(isFinite), mn = Math.min(...fin), mx = Math.max(...fin), r = mx - mn || 1;
    let d = '', pen = false;
    v.forEach((y, i) => { if (!isFinite(y)) { pen = false; return; } d += (pen ? 'L' : 'M') + (i / (n - 1) * 240).toFixed(1) + ' ' + (38 - (y - mn) / r * 34).toFixed(1); pen = true; });
    return `<svg viewBox="0 0 240 40" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="var(--ink)" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`;
  }

  /* ───────── Wykres w powiększeniu (E3.7) ───────── */
  const ZCOL = ['var(--ink)', 'var(--blue)', 'var(--amber)', 'var(--red)', 'var(--ok)', 'var(--grey)'];
  const ZH = 300;
  const mmss = (t) => { t = Math.max(0, Math.round(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  const chLabel = (k) => { const st = ui.obd && ui.obd.analysis && ui.obd.analysis.stats[k]; return st ? st.label : k; };

  function zoomOpen(keys, spans, title, si) {
    const s = ui.obd.parsed.series, T = s.t[s.n - 1] || 0;
    ui.zoom = { keys: keys.filter((k) => s.ch[k]).slice(0, 6), spans: spans || [], title: title || 'Wykres', t0: 0, t1: T, si: -1 };
    if (si != null && ui.zoom.spans[si]) zoomSpan(si);
  }
  function zoomSpan(i) {
    const z = ui.zoom, s = ui.obd.parsed.series, T = s.t[s.n - 1] || 0, [a, b] = z.spans[i];
    const pad = Math.max(20, (b - a) * 0.6);
    z.t0 = Math.max(0, a - pad); z.t1 = Math.min(T, b + pad); z.si = i;
  }
  function zoomRange() {
    const s = ui.obd.parsed.series, z = ui.zoom;
    let i0 = 0, i1 = s.n - 1;
    while (i0 < s.n - 1 && s.t[i0] < z.t0) i0++;
    while (i1 > 0 && s.t[i1] > z.t1) i1--;
    return [Math.max(0, i0 - 1), Math.min(s.n - 1, i1 + 1)];
  }

  function zoomHtml() {
    const z = ui.zoom, o = ui.obd;
    if (!z || !o || !o.parsed.series) return '';
    const s = o.parsed.series, [i0, i1] = zoomRange(), W = 1000, span = (z.t1 - z.t0) || 1;
    const X = (t) => ((t - z.t0) / span) * W;
    // skala wspólna dla kanałów o tej samej jednostce
    const scale = {};
    z.keys.forEach((k) => {
      const u = s.units[k] || k; let mn = Infinity, mx = -Infinity;
      for (let i = i0; i <= i1; i++) { const v = s.ch[k][i]; if (isFinite(v)) { if (v < mn) mn = v; if (v > mx) mx = v; } }
      if (!isFinite(mn)) return;
      const c = scale[u] || (scale[u] = { mn, mx }); c.mn = Math.min(c.mn, mn); c.mx = Math.max(c.mx, mx);
    });
    Object.values(scale).forEach((c) => { const r = c.mx - c.mn || Math.abs(c.mx) || 1; c.mn -= r * 0.06; c.mx += r * 0.06; });
    const step = Math.max(1, Math.floor((i1 - i0) / 1400));
    let h = `<svg id="zsvg" viewBox="0 0 ${W} ${ZH}" preserveAspectRatio="none" role="img" aria-label="Wykres: ${esc(z.keys.map(chLabel).join(', '))}. Przeciągnij, żeby powiększyć fragment.">`;
    for (let g = 1; g < 4; g++) h += `<path d="M0 ${(ZH * g) / 4}H${W}" stroke="var(--line)" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
    z.spans.forEach(([a, b], i) => {
      if (b < z.t0 || a > z.t1) return;
      const x = Math.max(0, X(a)), w = Math.max(3, Math.min(W, X(b)) - x);
      h += `<rect x="${x.toFixed(1)}" y="0" width="${w.toFixed(1)}" height="${ZH}" fill="var(--acc)" opacity="${i === z.si ? 0.5 : 0.3}"/>`;
    });
    z.keys.forEach((k, ci) => {
      const c = scale[s.units[k] || k]; if (!c) return;
      const Y = (v) => ZH - ((v - c.mn) / (c.mx - c.mn || 1)) * ZH;
      let d = '', pen = false;
      for (let i = i0; i <= i1; i += step) {
        // w kubełku: min i max, żeby nie zgubić szpilek
        let mn = Infinity, mx = -Infinity, imn = i, imx = i;
        for (let j = i; j < Math.min(i + step, i1 + 1); j++) { const v = s.ch[k][j]; if (isFinite(v)) { if (v < mn) { mn = v; imn = j; } if (v > mx) { mx = v; imx = j; } } }
        if (!isFinite(mn)) { pen = false; continue; }
        const pts = imn <= imx ? [[imn, mn], [imx, mx]] : [[imx, mx], [imn, mn]];
        (step === 1 ? [pts[0]] : pts).forEach(([j, v]) => { d += (pen ? 'L' : 'M') + X(s.t[j]).toFixed(1) + ' ' + Y(v).toFixed(1); pen = true; });
      }
      h += `<path d="${d}" fill="none" stroke="${ZCOL[ci % ZCOL.length]}" stroke-width="${ci === 0 ? 2 : 1.6}" vector-effect="non-scaling-stroke" stroke-linejoin="round"${ci > 0 && s.units[k] === s.units[z.keys[0]] ? ' stroke-dasharray="6 4"' : ''}/>`;
    });
    h += `<rect id="zsel" x="0" y="0" width="0" height="${ZH}" fill="var(--blue)" opacity=".15"/><path id="zcur" d="M-10 0V${ZH}" stroke="var(--mute)" stroke-width="1" vector-effect="non-scaling-stroke"/></svg>`;
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => `<span>${mmss(z.t0 + span * f)}</span>`).join('');
    const avail = Object.keys(s.ch).filter((k) => s.ch[k].some(isFinite));
    const legend = avail.map((k) => {
      const on = z.keys.indexOf(k);
      return `<button class="chip lg" data-act="z-key" data-id="${k}" aria-pressed="${on >= 0}">${on >= 0 ? `<i style="background:${ZCOL[on % ZCOL.length]}"></i>` : ''}${esc(chLabel(k))}</button>`;
    }).join('');
    const ranges = Object.entries(scale).map(([u, c]) => `${esc(u)}: ${fmt(c.mn, 1)}…${fmt(c.mx, 1)}`).join(' · ');
    const inSpans = z.spans.length;
    return `<div class="zoom" id="zoom"><div class="row" style="justify-content:space-between"><h3 style="margin:0">${esc(z.title)}</h3><button class="btn sm ghost" data-act="z-close">Zamknij wykres</button></div>
      <p class="small mute" style="margin:4px 0 8px">${inSpans ? `Żółte pola to fragmenty, które uruchomiły regułę (${inSpans}). ` : ''}Przeciągnij po wykresie, żeby powiększyć. Widok: ${mmss(z.t0)}–${mmss(z.t1)} (min:s od początku nagrania).</p>
      <div class="zplot">${h}<div class="zticks">${ticks}</div></div>
      <p class="small zread" id="zread" aria-live="polite">Najedź na wykres, żeby odczytać wartości.</p>
      <p class="small mute" style="margin:0 0 8px">Skale: ${ranges || '—'}. Linia przerywana = ta sama jednostka co pierwszy kanał.</p>
      <div class="row">
        <button class="btn sm" data-act="z-all">Całość</button><button class="btn sm" data-act="z-out">Pomniejsz</button>
        ${inSpans ? `<button class="btn sm" data-act="z-prev">← Poprzedni fragment</button><button class="btn sm" data-act="z-next">Następny fragment →</button>` : ''}
      </div>
      <details class="more"><summary>Kanały na wykresie (max 6)</summary><div class="chips" style="margin-top:6px">${legend}</div></details></div>`;
  }

  function zoomPointer() {
    const svg = $('#zsvg'); if (!svg || !ui.zoom) return;
    const s = ui.obd.parsed.series, z = ui.zoom;
    const tAt = (e) => { const r = svg.getBoundingClientRect(); const f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); return [z.t0 + f * (z.t1 - z.t0), f * 1000]; };
    let start = null;
    svg.addEventListener('pointerdown', (e) => { start = tAt(e); svg.setPointerCapture(e.pointerId); });
    svg.addEventListener('pointermove', (e) => {
      const [t, x] = tAt(e);
      $('#zcur').setAttribute('d', `M${x} 0V${ZH}`);
      let lo = 0, hi = s.n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (s.t[m] < t) lo = m; else hi = m; }
      const i = Math.abs(s.t[lo] - t) < Math.abs(s.t[hi] - t) ? lo : hi;
      $('#zread').textContent = mmss(s.t[i]) + ' — ' + z.keys.map((k) => chLabel(k) + ': ' + fmt(s.ch[k][i], 1) + ' ' + (s.units[k] || '')).join(' · ');
      if (start) { const a = Math.min(start[1], x), b = Math.max(start[1], x); const r = $('#zsel'); r.setAttribute('x', a); r.setAttribute('width', b - a); }
    });
    const end = (e) => {
      if (!start) return; const [t] = tAt(e), a = Math.min(start[0], t), b = Math.max(start[0], t); start = null;
      if (b - a > Math.max(2, (z.t1 - z.t0) * 0.02)) { z.t0 = a; z.t1 = b; render(true); } else $('#zsel').setAttribute('width', 0);
    };
    svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', () => { start = null; $('#zsel').setAttribute('width', 0); });
  }

  function obdResultHtml() {
    const o = ui.obd; if (!o) return '';
    const p = o.parsed, a = o.analysis;
    let h = `<div class="card" style="margin-top:16px"><h3>Wynik: ${esc(p.meta.file)}</h3><p class="small mute">${esc(p.meta.format)}${p.meta.rows ? ' · ' + p.meta.rows + ' wierszy' : ''}${p.meta.duration ? ' · ' + Math.round(p.meta.duration / 60) + ' min nagrania' : ''}</p>`;
    h += p.warnings.map((w) => `<div class="alert info">${esc(w)}</div>`).join('');
    if (p.dtcs.length) {
      h += `<h3>Kody błędów (${p.dtcs.length})</h3><div class="scroll"><table class="stack"><thead><tr><th>Kod</th><th>Status</th><th>Opis</th><th>Możliwe przyczyny</th></tr></thead><tbody>` +
        p.dtcs.map((d) => { const i = K.dtcInfo(d.code); return `<tr><td class="code" data-l="Kod">${esc(d.code)}${d.sub ? '-' + esc(d.sub) : ''}</td><td data-l="Status"><span class="pill ${i.severity}">${esc({ stored: 'zapisany', pending: 'oczekujący', permanent: 'trwały', history: 'historyczny' }[d.status])}</span></td><td data-l="Opis">${esc(i.title)}${i.advice ? `<br><span class="small mute">${esc(i.advice)}</span>` : ''}${d.ff && d.ff.length ? ffHtml(d) : ''}</td><td data-l="Przyczyny">${i.problems.map((pid) => esc(K.problems[pid].title.split(/[(/]/)[0].trim())).join('; ') || '<span class="mute">—</span>'}</td></tr>`; }).join('') + '</tbody></table></div>';
    }
    if (a) {
      h += `<h3 style="margin-top:14px">Wnioski z logu (${a.findings.length})</h3>`;
      h += zoomHtml();
      h += a.findings.length ? a.findings.map((f) => `<div class="find ${f.severity}"><b>${esc(f.title)}${f.weak ? ' (słaby sygnał)' : ''}</b>${esc(f.detail)}<br><span class="small mute">Wskazuje na: ${f.problems.map((pid) => esc(K.problems[pid].title.split(/[(/]/)[0].trim())).join('; ')}</span>
        <div><button class="btn sm" data-act="z-find" data-id="${f.rule}" style="margin-top:6px">Pokaż na wykresie${f.spans && f.spans.length ? ` (${f.spans.length} ${f.spans.length === 1 ? 'fragment' : 'fragm.'})` : ''}</button></div></div>`).join('')
        : '<p class="small">Reguły, które dało się uruchomić, nie wykazały nieprawidłowości.</p>';
      const miss = ID.obdAnalyzer.missingFor(a, E.evaluate(S).active.slice(0, 6).map((x) => x.id));
      if (miss.length) h += `<div class="alert info"><b>Następnym razem dodaj do nagrania:</b> ${miss.map((m) => esc(m.label)).join(', ')} — pozwoli to sprawdzić: ${esc([...new Set(miss.flatMap((m) => m.for))].join('; '))}.</div>`;
      h += `<details class="more" open><summary>Parametry w logu (${Object.keys(a.stats).length})</summary><div class="sparks">` +
        Object.values(a.stats).map((st) => `<button class="spark" data-act="z-ch" data-id="${st.key}" title="Powiększ wykres"><span class="l">${esc(st.label)}</span>${sparkSvg(st)}<span class="v">min ${fmt(st.min)} · śr ${fmt(st.avg)} · max ${fmt(st.max)} <span class="nowrap">${esc(st.unit)}</span></span></button>`).join('') + '</div><p class="small mute">Kliknij kafelek, żeby powiększyć wykres.</p></details>';
      if (p.meta.unmapped && p.meta.unmapped.length) h += `<p class="small mute">Nierozpoznane kolumny: ${esc(p.meta.unmapped.slice(0, 15).join(', '))}${p.meta.unmapped.length > 15 ? '…' : ''}</p>`;
    }
    h += `<div class="row" style="margin-top:12px"><a class="btn pri" href="#diagnoza">Zobacz w diagnozie</a><button class="btn ghost" data-act="obd-clear">Wyczyść wynik</button></div></div>`;
    return h;
  }

  function vObd() {
    const G = D.obdGuide;
    const sel = S.symptoms;
    const scen = G.scenarios.filter((sc) => !sel.length || sc.forSymptoms.includes('*') || sc.forSymptoms.some((x) => sel.includes(x)));
    return `<section class="band"><div class="wrap ogrid">
      <div>
        <h1>Dane z OBD</h1>
        <p>Wgraj eksport kodów błędów albo log jazdy (CSV). Aplikacja rozpozna format Car Scannera, Torque i większości aplikacji, które zapisują kolumny z nazwami parametrów.</p>
        <label class="drop" id="drop" for="file"><b>Upuść plik tutaj</b> albo <u>wybierz z dysku</u><br><span class="small mute">.csv, .txt, .json (eksport tej aplikacji)</span></label>
        <input type="file" id="file" accept=".csv,.txt,.json,.log,text/*" hidden multiple>
        <p style="margin:14px 0 6px"><label for="paste"><b>…albo wklej kody</b> (np. „P0299, P2463”)</label></p>
        <textarea id="paste" placeholder="P0299  zapisany&#10;P0128  oczekujący"></textarea>
        <div class="row" style="margin-top:8px"><button class="btn pri" data-act="obd-paste">Analizuj tekst</button><button class="btn" data-act="obd-sample-dtc">Przykładowe kody</button><button class="btn" data-act="obd-sample-log">Przykładowy log</button></div>
        <p class="small mute" style="margin-top:6px">Przykłady to dane symulowane (zimny start + nieszczelność doładowania + termostat).</p>
        ${obdResultHtml()}
      </div>
      <div id="guide">
        <h2>Co i jak nagrać</h2>
        <ul class="steps small">${G.basics.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
        <h3 style="margin-top:16px">Scenariusze ${sel.length ? 'dla Twoich objawów' : ''}</h3>
        ${scen.map((sc) => `<details class="more"><summary>${esc(sc.title)} <span class="mute small">· ${esc(sc.time)}</span></summary>
          <ol class="steps">${sc.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
          ${sc.pids.length ? `<p class="small"><b>Parametry:</b> ${sc.pids.map(esc).join(', ')}</p>` : ''}<p class="small mute">Eksport: ${esc(sc.exportAs)}</p></details>`).join('')}
        <h3 style="margin-top:16px">Sprzęt</h3>
        ${G.hardware.map((x) => `<p class="small"><b>${esc(x.name)}</b><br>${esc(x.note)}</p>`).join('')}
        <h3>Aplikacje</h3>
        ${G.apps.map((x) => `<p class="small"><b>${esc(x.name)}</b><br>${esc(x.note)}</p>`).join('')}
        <h3>Eksport</h3><ul class="steps small">${G.exportTips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
      </div>
    </div></section>`;
  }

  /* ───────── Widok: Wiedza ───────── */
  function vKnow() {
    const tabs = [['budowa', 'Budowa'], ['usterki', 'Usterki'], ['naprawy', 'Diagnostyka i naprawy'], ['kody', 'Kody DTC'], ['kontrolki', 'Kontrolki'], ['slownik', 'Słownik']];
    const q = ui.kq.trim().toLowerCase();
    const hit = (...xs) => !q || xs.join(' ').toLowerCase().includes(q);
    let body = '';
    if (ui.ktab === 'budowa') {
      const V = D.vehicle;
      body = `<div class="kgrid"><div class="card"><h3>${esc(V.name)} ${V.year}</h3><table class="spec"><tbody>${V.specs.map(([a, b, ver]) => `<tr><td>${esc(a)}</td><td>${esc(b)}${ver ? ' <span class="pill">sprawdź po VIN</span>' : ''}</td></tr>`).join('')}</tbody></table><p class="small mute" style="margin-top:8px">${esc(V.note)}</p></div>` +
        D.systems.filter((s) => hit(s.name, s.intro, JSON.stringify(s.components))).map((s) => `<div class="card sys"><h3>${esc(s.name)}</h3><p class="small">${esc(s.intro)}</p><div class="comp">${s.components.map(([n, w, f, b]) => `<div><b>${esc(n)}</b><span class="mute small">${esc(w)}</span><br>${esc(f)}. <span class="small"><i>Co się psuje:</i> ${esc(b)}</span></div>`).join('')}</div></div>`).join('') + '</div>';
    } else if (ui.ktab === 'usterki') {
      body = `<div class="kgrid">${D.problems.filter((p) => hit(p.title, p.summary, p.dtc.join(' '), sysName(p.system))).map((p) => `<div class="card"><div class="row" style="gap:6px;margin-bottom:6px"><span class="pill">${esc(sysName(p.system))}</span><span class="pill ${p.severity}">${SEV[p.severity]}</span><span class="pill">${DIY[p.diy]}</span></div><h3>${esc(p.title)}</h3><p class="small">${esc(p.summary)}</p><p class="small mute">Koszt orientacyjny: ${esc(p.cost)}<br>Objawy: ${(K.problemToSymptoms[p.id] || []).map((s) => esc(K.symptoms[s].title)).join('; ') || '—'}<br>Sprawdzenia: ${p.checks.map((c) => esc(c.title)).join('; ')}</p><button class="btn sm" data-act="addp-id" data-id="${p.id}">Dodaj do diagnozy</button></div>`).join('')}</div>`;
    } else if (ui.ktab === 'naprawy') {
      body = `<div class="alert">${D.safety.map(esc).join('<br>')}</div><div class="kgrid">${D.procedures.filter((p) => hit(p.title, p.steps.join(' '))).map((p) => `<div class="card"><div class="row" style="gap:6px;margin-bottom:6px"><span class="pill">${esc(sysName(p.system))}</span><span class="pill ${p.level === 3 ? 'high' : p.level === 2 ? 'warn' : 'info'}">${p.level === 3 ? 'Warsztat — wiedz, o co prosić' : p.level === 2 ? 'Z doświadczeniem' : 'Każdy'}</span><span class="pill">${esc(p.time)}</span></div><h3>${esc(p.title)}</h3><p class="small mute">Potrzebne: ${esc(p.tools)}</p><ol class="steps small">${p.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>${p.warn ? `<p class="small"><b>Uwaga:</b> ${esc(p.warn)}</p>` : ''}</div>`).join('')}
        <div class="card tint"><h3>Jak rozmawiać z serwisem</h3><ul class="steps small">${D.serviceTips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div></div>`;
    } else if (ui.ktab === 'kody') {
      const rows = Object.values(D.dtc).filter((d) => hit(d.code, d.title, sysName(d.system))).sort((a, b) => a.code.localeCompare(b.code));
      body = `<p class="small mute">${rows.length} kodów. Kody spoza bazy też zostaną rozpoznane po wgraniu (z opisem ogólnym).</p><div class="scroll"><table class="stack"><thead><tr><th>Kod</th><th>Układ</th><th>Opis</th><th>Ważność</th></tr></thead><tbody>${rows.map((d) => `<tr><td class="code" data-l="Kod">${d.code}</td><td data-l="Układ">${esc(sysName(d.system))}</td><td data-l="Opis">${esc(d.title)}${d.advice ? `<br><span class="small mute">${esc(d.advice)}</span>` : ''}</td><td data-l="Ważność"><span class="pill ${d.severity}">${SEV[d.severity]}</span></td></tr>`).join('')}</tbody></table></div>`;
    } else if (ui.ktab === 'kontrolki') {
      body = `<div class="scroll"><table class="stack"><thead><tr><th>Kolor</th><th>Kontrolka</th><th>Co zrobić</th></tr></thead><tbody>${D.lights.filter((l) => hit(l.join(' '))).map(([c, n, w, s]) => `<tr><td data-l="Kolor"><span class="pill ${s}">${esc(c)}</span></td><td data-l="Kontrolka"><b>${esc(n)}</b></td><td data-l="Co zrobić">${esc(w)}</td></tr>`).join('')}</tbody></table></div>`;
    } else {
      body = `<div class="kgrid">${D.glossary.filter((g) => hit(g.join(' '))).map(([t, d]) => `<div class="card"><h3>${esc(t)}</h3><p class="small" style="margin:0">${esc(d)}</p></div>`).join('')}</div>`;
    }
    return `<section class="band"><div class="wrap">
      <div class="hero-h" style="margin-bottom:14px"><h1>Kompendium wiedzy</h1><div style="width:min(100%,360px)"><label for="kq" class="small mute">Szukaj (np. P2463, termostat, AdBlue)</label><input type="search" id="kq" value="${esc(ui.kq)}"></div></div>
      <div class="subnav" role="tablist">${tabs.map(([id, n]) => `<button class="chip" role="tab" data-act="ktab" data-id="${id}" aria-pressed="${ui.ktab === id}">${n}</button>`).join('')}</div>
      ${body}
    </div></section>`;
  }

  /* ───────── Widok: Raport ───────── */
  function vReport(ev) {
    const txt = ID.report.build(S, ev, { book: BOOK });
    return `<section class="band"><div class="wrap ogrid">
      <div><h1>Raport dla serwisu</h1><p class="noprint">Skopiuj i wyślij mailem albo SMS-em, albo wydrukuj. Uzupełnij przebieg i VIN.</p>
      <textarea id="rep" class="noprint" readonly style="min-height:460px;font-size:14px">${esc(txt)}</textarea>
      <pre class="printonly">${esc(txt)}</pre>
      <div class="row noprint" style="margin-top:8px"><button class="btn pri" data-act="copy" data-src="rep">Kopiuj raport</button><button class="btn" data-act="print">Drukuj / zapisz PDF</button></div></div>
      <div class="noprint"><h2>Sesja</h2><p class="small">Diagnoza zapisuje się w tej przeglądarce (wszystkie są w <a href="#historia">Historii</a>). Żeby przenieść ją na inne urządzenie, skopiuj eksport i wczytaj go tam jako plik .json — zostanie dodany jako nowa diagnoza.</p>
      <div class="row"><button class="btn" data-act="copy-json">Kopiuj eksport sesji (JSON)</button><button class="btn" data-act="dl-json">Pobierz plik .json</button><label class="btn" for="imp">Wczytaj sesję z pliku</label><input type="file" id="imp" accept=".json" hidden></div>
      <h3 style="margin-top:20px">Nowa diagnoza</h3><p class="small mute">Zaczyna od zera. Obecna diagnoza zostaje w Historii.</p><button class="btn" data-act="new" id="newBtn">Nowa diagnoza</button>
      <h3 style="margin-top:20px">Wskazówki</h3><ul class="steps small">${D.serviceTips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>
    </div></section>`;
  }

  /* ───────── Widok: Historia diagnoz (E7.1) i książka serwisowa (E7.3) ───────── */
  const VERDICT = {
    fixed: ['ok', 'Wszystko, co było w pierwszej diagnozie, ustąpiło.'],
    partial: ['warn', 'Część objawów lub kodów ustąpiła, ale coś zostało albo pojawiło się nowe.'],
    same: ['high', 'Bez poprawy: te same objawy lub kody.'],
    empty: ['info', 'Obie diagnozy są puste — nie ma czego porównać.'],
  };

  function compareHtml() {
    const items = ui.cmp.map((id) => H.get(HS, id)).filter(Boolean).sort((a, b) => a.created - b.created);
    if (items.length !== 2) return ui.cmp.length ? `<p class="small mute">Zaznacz jeszcze jedną diagnozę do porównania.</p>` : '';
    const [a, b] = items, c = H.compare(a.session, b.session), [cls, txt] = VERDICT[c.verdict];
    const nm = {
      symptoms: (id) => K.symptoms[id] ? K.symptoms[id].title : id,
      dtcs: (code) => code + ' — ' + K.dtcInfo(code).title,
      findings: (r) => K.rules[r] ? K.rules[r].title : r,
      suspects: (pid) => K.problems[pid] ? K.problems[pid].title : pid,
    };
    const row = (key, label) => {
      const d = c[key], li = (xs) => (xs.length ? `<ul class="small">${xs.map((x) => `<li>${esc(nm[key](x))}</li>`).join('')}</ul>` : '<span class="mute">—</span>');
      return `<tr><td data-l="Co"><b>${label}</b></td><td data-l="Ustąpiło">${li(d.gone)}</td><td data-l="Zostało">${li(d.kept)}</td><td data-l="Nowe">${li(d.added)}</td></tr>`;
    };
    return `<div class="card cmp" id="cmp"><h3>Porównanie: przed → po</h3>
      <p class="small mute">Przed: <b>${esc(H.title(a))}</b> · Po: <b>${esc(H.title(b))}</b></p>
      <div class="find ${cls}" style="margin:8px 0"><b>${esc(txt)}</b></div>
      <div class="scroll"><table class="stack"><thead><tr><th>Co</th><th>Ustąpiło</th><th>Zostało</th><th>Nowe</th></tr></thead><tbody>
      ${row('symptoms', 'Objawy')}${row('dtcs', 'Kody błędów')}${row('findings', 'Wnioski z logu')}${row('suspects', 'Podejrzane przyczyny')}
      </tbody></table></div>
      <p class="small mute">Kody błędów skasowane w serwisie znikają z odczytu, nawet jeśli usterka nie została usunięta. Porównuj odczyt zrobiony po kilku dniach normalnej jazdy.</p></div>`;
  }

  function histHtml() {
    return `<div class="row" style="margin-bottom:14px"><button class="btn pri" data-act="h-new">Nowa diagnoza</button><span class="small mute">Zaznacz dwie diagnozy, żeby porównać stan przed i po naprawie.</span></div>
      ${compareHtml()}
      <div class="hlist">${HS.items.map((it) => {
        const sm = H.summary(it.session), cur = it.id === HS.current, prev = it.prev && H.get(HS, it.prev);
        return `<article class="card hitem${cur ? ' cur' : ''}">
          <div class="row" style="gap:6px;margin-bottom:6px">${cur ? '<span class="pill likely">Bieżąca</span>' : ''}${sm.resolved ? '<span class="pill ok">Rozwiązana</span>' : ''}<span class="small mute">utworzona ${dt(it.created)} · zmiana ${dt(it.updated)}</span></div>
          <label class="small mute" for="ht-${it.id}">Nazwa</label>
          <input type="text" class="htitle" id="ht-${it.id}" data-id="${it.id}" value="${esc(H.title(it))}" maxlength="120">
          <p class="small" style="margin:8px 0">Objawy: ${sm.symptoms} · kody: ${sm.dtcs} · wnioski z logu: ${sm.findings} · sprawdzenia: ${sm.checks}</p>
          ${sm.resolved ? `<p class="small"><b>Przyczyna:</b> ${esc(sm.resolved.title || 'inna')}${sm.resolved.note ? ' — ' + esc(sm.resolved.note) : ''}</p>` : sm.top ? `<p class="small"><b>Na czele:</b> ${esc(sm.top.title)} <span class="pill ${sm.top.status}">${E.STATUS[sm.top.status]}</span></p>` : ''}
          ${prev ? `<p class="small mute">Diagnoza po naprawie z: ${esc(H.title(prev))}</p>` : ''}
          <div class="row">
            ${cur ? '<a class="btn sm" href="#diagnoza">Otwórz</a>' : `<button class="btn sm" data-act="h-open" data-id="${it.id}">Otwórz</button>`}
            <button class="btn sm" data-act="h-after" data-id="${it.id}" title="Nowa, pusta diagnoza powiązana z tą — do sprawdzenia, co ustąpiło">Po naprawie: nowa diagnoza</button>
            <label class="chk-inline"><input type="checkbox" data-act="h-cmp" data-id="${it.id}" ${ui.cmp.includes(it.id) ? 'checked' : ''}> Porównaj</label>
            <button class="btn sm ghost" data-act="h-del" data-id="${it.id}">Usuń</button>
          </div></article>`;
      }).join('')}</div>`;
  }

  function bookHtml() {
    const edit = ui.bookEdit ? BOOK.entries.find((e) => e.id === ui.bookEdit) : null;
    const f = edit || Object.assign({ date: today(), km: '', kind: 'repair', title: '', cost: '', workshop: '', note: '', sessionId: HS.current, problem: null }, ui.bookDraft || {});
    const t = B.totals(BOOK), year = String(new Date().getFullYear()), list = B.sorted(BOOK);
    const v = (x) => esc(x == null ? '' : x);
    return `<div class="ogrid">
      <div>
        <div class="tiles"><div class="tile"><b>${zl(t.all)}</b><span>łącznie</span></div><div class="tile"><b>${zl(t.byYear[year] || 0)}</b><span>w ${year} r.</span></div><div class="tile"><b>${t.count}</b><span>wpisów</span></div><div class="tile"><b>${t.lastKm != null ? t.lastKm.toLocaleString('pl-PL') + ' km' : '—'}</b><span>ostatni przebieg</span></div></div>
        ${list.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Data</th><th>Przebieg</th><th>Co zrobiono</th><th>Koszt</th><th></th></tr></thead><tbody>
          ${list.map((e) => `<tr><td data-l="Data" class="nowrap">${esc(e.date)}</td><td data-l="Przebieg" class="nowrap">${e.km != null ? e.km.toLocaleString('pl-PL') + ' km' : '—'}</td>
            <td data-l="Co"><b>${esc(e.title)}</b><br><span class="small mute">${esc(B.KINDS[e.kind])}${e.workshop ? ' · ' + esc(e.workshop) : ''}${e.problem && K.problems[e.problem] ? ' · ' + esc(short(K.problems[e.problem].title)) : ''}</span>${e.note ? `<br><span class="small">${esc(e.note)}</span>` : ''}</td>
            <td data-l="Koszt" class="nowrap">${zl(e.cost)}</td>
            <td data-l=""><span class="row" style="gap:4px;flex-wrap:nowrap"><button class="btn sm" data-act="b-edit" data-id="${e.id}">Edytuj</button><button class="btn sm ghost" data-act="b-del" data-id="${e.id}">Usuń</button></span></td></tr>`).join('')}
          </tbody></table></div>` : '<p class="mute">Brak wpisów. Dodaj pierwszą naprawę, przegląd albo wymianę oleju.</p>'}
        ${Object.keys(t.byYear).length > 1 ? `<p class="small mute">Według lat: ${Object.keys(t.byYear).sort().reverse().map((y) => `${y}: ${zl(t.byYear[y])}`).join(' · ')}</p>` : ''}
        <div class="row" style="margin-top:12px"><button class="btn" data-act="b-csv">Pobierz CSV (Excel)</button><button class="btn" data-act="b-json">Kopia zapasowa (.json)</button><label class="btn" for="bookImp">Wczytaj kopię</label><input type="file" id="bookImp" accept=".json" hidden></div>
        <p class="small mute">Książka jest zapisana tylko w tej przeglądarce. Rób kopię zapasową co jakiś czas.</p>
      </div>
      <form class="card" id="bookForm" autocomplete="off"><h3>${edit ? 'Edytuj wpis' : 'Nowy wpis'}</h3>
        <div class="fgrid">
          <label>Data<input type="date" name="date" value="${v(f.date)}" required></label>
          <label>Przebieg (km)<input type="text" inputmode="numeric" name="km" value="${v(f.km)}" placeholder="np. 98 500"></label>
          <label>Rodzaj<select name="kind">${Object.entries(B.KINDS).map(([k, n]) => `<option value="${k}" ${f.kind === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
          <label>Koszt (zł)<input type="text" inputmode="decimal" name="cost" value="${v(f.cost)}" placeholder="np. 420,50"></label>
        </div>
        <label>Co zrobiono<input type="text" name="title" value="${v(f.title)}" maxlength="200" required placeholder="np. Wymiana węża intercoolera"></label>
        <label>Warsztat (opcjonalnie)<input type="text" name="workshop" value="${v(f.workshop)}" maxlength="120"></label>
        <label>Notatka<textarea name="note" style="min-height:80px" maxlength="2000" placeholder="Numery części, gwarancja, co zalecono na przyszłość">${v(f.note)}</textarea></label>
        <label>Powiązana diagnoza<select name="sessionId"><option value="">—</option>${HS.items.map((it) => `<option value="${it.id}" ${f.sessionId === it.id ? 'selected' : ''}>${esc(H.title(it))}</option>`).join('')}</select></label>
        <input type="hidden" name="problem" value="${v(f.problem)}">
        <div class="row" style="margin-top:10px"><button class="btn pri" type="submit">${edit ? 'Zapisz zmiany' : 'Dodaj wpis'}</button>${edit || ui.bookDraft ? '<button class="btn ghost" type="button" data-act="b-cancel">Anuluj</button>' : ''}</div>
        <p class="small mute" id="bookErr" role="alert"></p>
      </form>
    </div>`;
  }

  function vHist(ev, tab) {
    return `<section class="band"><div class="wrap">
      <h1>${tab === 'ksiazka' ? 'Książka serwisowa' : 'Historia diagnoz'}</h1>
      <div class="subnav" role="tablist"><a class="chip" href="#historia" role="tab" aria-pressed="${tab !== 'ksiazka'}">Diagnozy (${HS.items.length})</a><a class="chip" href="#ksiazka" role="tab" aria-pressed="${tab === 'ksiazka'}">Książka serwisowa (${BOOK.entries.length})</a></div>
      ${tab === 'ksiazka' ? bookHtml() : histHtml()}
    </div></section>`;
  }

  /* ───────── Widok: Instrukcja ───────── */
  function vHelp() {
    const steps = [
      ['Wybierz objawy', 'Na ekranie Start zaznacz wszystko, co zauważasz. Możesz filtrować po układzie, klikając punkt na rysunku auta.'],
      ['Odczytaj kody', 'Jeśli masz adapter OBD — odczytaj i wgraj kody (zakładka OBD). Bez adaptera aplikacja też działa, tylko mniej precyzyjnie.'],
      ['Idź za „następnym krokiem”', 'W Diagnozie żółta karta pokazuje najbardziej opłacalne sprawdzenie: najwięcej informacji przy najmniejszym wysiłku.'],
      ['Zaznaczaj wyniki', '„Znaleziono” — objaw potwierdza usterkę. „W normie” — nic nie znaleziono. „Nie da się sprawdzić” — brak narzędzi lub możliwości. Uczciwe „nie wiem” jest lepsze niż zgadywanie.'],
      ['Patrz, jak lista się zmienia', 'Gdy wszystkie sposoby sprawdzenia danej usterki wypadną w normie, zostaje ona wykluczona, a na liście pojawiają się kolejni podejrzani.'],
      ['Nagraj log, jeśli trzeba', 'Przewodnik OBD podpowiada scenariusz nagrania dla Twoich objawów. Po wgraniu logu aplikacja sama szuka nieprawidłowości.'],
      ['Przy aucie użyj trybu „krok po kroku”', 'Jeden ekran = jedno sprawdzenie, duże przyciski. Możesz odłożyć sprawdzenie na później albo cofnąć ostatnią odpowiedź.'],
      ['Weź raport do serwisu', 'Zakładka Raport składa wszystko w tekst gotowy do wysłania lub wydruku — z tym, co już sprawdziłeś i o co poprosić.'],
      ['Po naprawie porównaj', 'W Historii załóż „nową diagnozę po naprawie”, odczytaj kody po kilku dniach jazdy i porównaj, co ustąpiło. Koszty zapisuj w Książce serwisowej.'],
    ];
    return `<section class="band"><div class="wrap ogrid">
      <div><h1>Instrukcja użytkowania</h1><ol class="steps">${steps.map(([t, d]) => `<li><b>${esc(t)}.</b> ${esc(d)}</li>`).join('')}</ol>
      <h2 style="margin-top:22px">Co oznaczają statusy</h2>
      <table class="stack"><thead><tr><th>Status</th><th>Znaczenie</th></tr></thead><tbody>
      ${[['open', 'Jeszcze nie sprawdzona albo sprawdzona częściowo.'], ['likely', 'Jest jeden dowód „za” albo pasujący kod błędu / wynik z logu.'], ['confirmed', 'Mocny dowód albo co najmniej dwa sprawdzenia „za”.'], ['unresolved', 'Wszystko, co się dało, zostało sprawdzone, ale bez rozstrzygnięcia — zlecić w serwisie.'], ['excluded', 'Co najmniej dwa sprawdzenia w normie i żadne „za”. Odblokowuje kolejne hipotezy.']].map(([k, d]) => `<tr><td data-l="Status"><span class="pill ${k}">${E.STATUS[k]}</span></td><td data-l="Znaczenie">${d}</td></tr>`).join('')}
      </tbody></table></div>
      <div><h2>Bezpieczeństwo</h2><ul class="steps">${D.safety.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
      <div class="alert info">Aplikacja jest dla właściciela, który chce zrozumieć problem i dobrze pokierować serwis. Procenty to względna siła poszlak, a nie pewność. Gdy pojawia się czerwona kontrolka, zapach paliwa lub dym z komory silnika — zatrzymaj się.</div></div>
    </div></section>`;
  }

  /* ───────── Widok: Jak to działa ───────── */
  function vHow() {
    const mods = [
      ['src/data/vehicle.js', 'Profil auta i kompendium budowy (układy, podzespoły, co się psuje).'],
      ['src/data/symptoms.js', 'Objawy z wagami: który objaw na jaką usterkę wskazuje (1–5).'],
      ['src/data/problems.js', 'Hipotezy usterek: ≥3 sposoby sprawdzenia, następcy (B, C), naprawa, koszt, co powiedzieć w serwisie.'],
      ['src/data/dtc.js', 'Kody błędów z opisem dla laika. Powiązania z usterkami liczone automatycznie.'],
      ['src/data/pids.js', 'Rozpoznawanie kolumn logów i reguły analizy z progami.'],
      ['src/data/obdGuide.js, knowledge.js', 'Przewodnik OBD, procedury, kontrolki, słownik, bezpieczeństwo.'],
      ['src/core/kb.js', 'Indeks bazy i walidacja spójności (testy pilnują, by dane się nie rozjechały).'],
      ['src/core/engine.js', 'Silnik diagnostyczny: punktacja, statusy, wykluczanie, następny krok.'],
      ['src/core/obdParser.js + obdAnalyzer.js', 'Czytanie plików i wykrywanie nieprawidłowości w logach.'],
      ['src/core/report.js', 'Raport dla serwisu, eksport JSON.'],
      ['src/core/history.js, book.js', 'Historia wielu diagnoz z porównaniem przed/po naprawie oraz książka serwisowa (tylko w tej przeglądarce).'],
      ['src/ui/*', 'Ten interfejs: widoki, rysunek auta, obsługa kliknięć.'],
    ];
    return `<section class="band"><div class="wrap">
      <h1>Jak działa aplikacja</h1>
      <p style="max-width:70ch">Wiedza jest oddzielona od logiki. Pliki w <code>src/data</code> to „książka serwisowa” — można je rozbudowywać bez programowania logiki. Rdzeń w <code>src/core</code> liczy diagnozę, a interfejs tylko ją pokazuje. Wszystko działa w przeglądarce, bez serwera; dane nie opuszczają Twojego urządzenia.</p>
      <div class="pipe">
        <div class="st"><b>Wejście</b>objawy · kody DTC · log CSV · wyniki sprawdzeń</div>
        <div class="st"><b>Parser OBD</b>format → kanały → jednostki</div>
        <div class="st"><b>Analizator</b>reguły na logu → znaleziska</div>
        <div class="st hot"><b>Silnik</b>punkty → statusy → wykluczenia → następny krok</div>
        <div class="st"><b>Wyjście</b>ranking · ścieżka A→B/C · raport</div>
      </div>
      <div class="ogrid">
        <div><h2>Punktacja hipotezy</h2>
          <table><tbody>
          <tr><td>Wybrany objaw wskazujący hipotezę</td><td class="nowrap">+ waga 1–5</td></tr>
          <tr><td>Pasujący kod DTC (max 2 liczone)</td><td class="nowrap">+4 każdy</td></tr>
          <tr><td>Znalezisko z logu OBD (słabe)</td><td class="nowrap">+3 (+1,5)</td></tr>
          <tr><td>Następca wykluczonej hipotezy</td><td class="nowrap">+1,5</td></tr>
          <tr><td>Sprawdzenie „znaleziono”</td><td class="nowrap">+2 × waga</td></tr>
          <tr><td>Sprawdzenie „w normie”</td><td class="nowrap">−1,5 × waga</td></tr>
          </tbody></table>
          <p class="small mute" style="margin-top:8px">Procent = punkty hipotezy / suma punktów hipotez niewykluczonych. „Następny krok” wybiera nieodpowiedziane sprawdzenie z największą wartością (prawdopodobieństwo × siła dowodu ÷ trudność).</p>
          <h2 style="margin-top:20px">Modułowość: A → 3 sprawdzenia → B lub C</h2>
          <p class="small">Każda hipoteza ma co najmniej trzy niezależne sposoby sprawdzenia i listę następców. Gdy wszystkie sposoby wypadną „w normie” (min. dwa), hipoteza jest wykluczona, a następcy trafiają na listę z adnotacją, skąd się wzięli. Następcy mogą być wykluczeni tak samo — ścieżka idzie dalej.</p>
        </div>
        <div><h2>Moduły</h2><table class="stack"><thead><tr><th>Plik</th><th>Rola</th></tr></thead><tbody>${mods.map(([f, d]) => `<tr><td data-l="Plik"><code>${esc(f)}</code></td><td data-l="Rola">${esc(d)}</td></tr>`).join('')}</tbody></table>
          <p class="small mute" style="margin-top:8px">Baza: ${D.symptoms.length} objawów, ${D.problems.length} hipotez, ${D.problems.reduce((a, p) => a + p.checks.length, 0)} sprawdzeń, ${Object.keys(D.dtc).length} kodów, ${D.rules.length} reguł analizy logów, ${D.obdGuide.scenarios.length} scenariuszy nagrań.${dataErrors.length ? ' Błędy danych: ' + dataErrors.length : ' Walidacja danych: OK.'}</p></div>
      </div>
    </div></section>`;
  }

  /* ───────── Render + routing ───────── */
  function current() { const h = (location.hash || '#start').slice(1); return VIEWS.includes(h) ? h : 'start'; }
  function render(keepScroll) {
    const v = current(), ev = E.evaluate(S);
    const html = { start: vStart, diagnoza: vDiag, krok: vStep, obd: vObd, wiedza: vKnow, raport: vReport, historia: (e) => vHist(e, 'historia'), ksiazka: (e) => vHist(e, 'ksiazka'), pomoc: vHelp, 'jak-to-dziala': vHow }[v](ev);
    const y = window.scrollY;
    $('#view').innerHTML = html;
    const navV = v === 'ksiazka' ? 'historia' : v;
    document.querySelectorAll('.nav a').forEach((a) => { if (a.dataset.v === navV) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    document.body.dataset.view = v;
    wakeLock(v === 'krok');
    zoomPointer();
    $('#navCount').textContent = ev.active.length ? String(ev.active.length) : '';
    if (keepScroll) window.scrollTo(0, y);
    const svg = $('#car');
    if (ui.carObs) { ui.carObs.disconnect(); ui.carObs = null; }
    if (svg) { const draw = () => drawCar(svg, ev); ui.carObs = new ResizeObserver(draw); ui.carObs.observe(svg); draw(); }
  }

  function readFile(f) {
    return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsText(f); });
  }

  function ingest(text, name) {
    let parsed;
    try { parsed = ID.obdParser.parse(text, name); } catch (e) { toast('Nie udało się odczytać pliku: ' + e.message); return; }
    if (parsed.kind === 'session' && parsed.session) {
      save();
      const it = H.add(HS, E.normalize(parsed.session), { title: 'Wczytana: ' + H.defaultTitle(E.normalize(parsed.session)) });
      switchTo(it.id); save(); toast('Wczytano sesję jako nową diagnozę (poprzednia jest w Historii).'); render(); return;
    }
    const analysis = parsed.series ? ID.obdAnalyzer.analyze(parsed.series) : null;
    ui.obd = { parsed, analysis }; ui.zoom = null;
    const added = E.mergeObd(S, parsed, analysis);
    save();
    toast(added ? `Dodano do diagnozy: ${added} ${added === 1 ? 'element' : 'elementy/ów'}.` : 'Brak nowych danych do diagnozy.');
    render();
  }

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act]'); if (!t) return;
    const a = t.dataset.act, id = t.dataset.id;
    if (a === 'sym') { E.toggleSymptom(S, id); save(); render(true); }
    else if (a === 'sys') { ui.sys = id && ui.sys !== id ? id : null; render(true); }
    else if (a === 'open') {
      ui.open = ui.open === id && !t.dataset.scroll ? null : id;
      if (current() !== 'diagnoza') { location.hash = 'diagnoza'; return; }
      render(true);
      if (ui.open) { const el = document.getElementById('h-' + id); if (el && (t.dataset.scroll || t.closest('.flow'))) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    }
    else if (a === 'ans') { E.answer(S, t.dataset.q, t.dataset.o); save(); render(true); }
    else if (a === 'step') {
      const ev0 = E.evaluate(S), p = t.dataset.p;
      ui.step.undo.push({ p, c: t.dataset.c, prev: E.checkResult(S, p, t.dataset.c) });
      E.setCheck(S, p, t.dataset.c, t.dataset.r); save();
      const ev = E.evaluate(S), st = ev.ranked.find((x) => x.id === p)?.status;
      if (ev.excluded.length > ev0.excluded.length) toast('Wykluczone: ' + short(K.problems[p].title) + '. Następne podejrzenia są już w kolejce.');
      else if (st === 'confirmed' && ev0.ranked.find((x) => x.id === p)?.status !== 'confirmed') toast('Potwierdzone: ' + short(K.problems[p].title) + '. Zobacz, co dalej.');
      render(); window.scrollTo(0, 0);
    }
    else if (a === 'step-later') { ui.step.skip.push(id); render(); window.scrollTo(0, 0); }
    else if (a === 'step-reset') { ui.step.skip = []; render(); }
    else if (a === 'step-undo') { const u = ui.step.undo.pop(); if (u) { E.setCheck(S, u.p, u.c, u.prev); ui.step.skip = ui.step.skip.filter((k) => k !== u.p + ':' + u.c); save(); toast('Cofnięto ostatnią odpowiedź.'); } render(); }
    else if (a === 'z-find') {
      const f = ui.obd && ui.obd.analysis.findings.find((x) => x.rule === id);
      if (f) { zoomOpen(f.plot, f.spans, f.title, f.spans.length ? 0 : null); render(true); $('#zoom')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    }
    else if (a === 'z-ch') { zoomOpen([id], [], chLabel(id)); render(true); $('#zoom')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    else if (a === 'z-close') { ui.zoom = null; render(true); }
    else if (a === 'z-all') { const s = ui.obd.parsed.series; ui.zoom.t0 = 0; ui.zoom.t1 = s.t[s.n - 1]; ui.zoom.si = -1; render(true); }
    else if (a === 'z-out') { const z = ui.zoom, s = ui.obd.parsed.series, T = s.t[s.n - 1], w = (z.t1 - z.t0); z.t0 = Math.max(0, z.t0 - w / 2); z.t1 = Math.min(T, z.t1 + w / 2); render(true); }
    else if (a === 'z-next' || a === 'z-prev') { const z = ui.zoom, n = z.spans.length; zoomSpan(((z.si < 0 ? (a === 'z-next' ? -1 : 0) : z.si) + (a === 'z-next' ? 1 : -1) + n) % n); render(true); }
    else if (a === 'z-key') {
      const z = ui.zoom, i = z.keys.indexOf(id);
      if (i >= 0) { if (z.keys.length > 1) z.keys.splice(i, 1); } else if (z.keys.length < 6) z.keys.push(id); else toast('Najwyżej 6 kanałów naraz.');
      render(true);
    }
    else if (a === 'res-save' || a === 'res-book') {
      const pid = $('#resSel').value || null, note = $('#resNote').value.trim();
      if (!pid && !note) { toast('Wybierz przyczynę albo wpisz notatkę.'); return; }
      E.setResolution(S, pid, note); save();
      if (a === 'res-book') {
        ui.bookEdit = null;
        ui.bookDraft = { kind: 'repair', title: pid ? short(K.problems[pid].title) + (note ? ' — ' + note : '') : note, sessionId: HS.current, problem: pid };
        location.hash = 'ksiazka'; return;
      }
      toast('Zapisano rozwiązanie.'); render(true);
    }
    else if (a === 'res-clear') { E.setResolution(S, null, ''); save(); render(true); }
    else if (a === 'print') window.print();
    else if (a === 'dl-json') download('insignia-doktor-' + today() + '.json', ID.report.exportJson(S), 'application/json');
    else if (a === 'h-new' || a === 'h-after') {
      save();
      const it = H.add(HS, E.newSession(), a === 'h-after' ? { prev: id, title: 'Po naprawie — ' + dt(Date.now()) } : {});
      switchTo(it.id); save();
      toast(a === 'h-after' ? 'Nowa diagnoza po naprawie. Zaznacz objawy, które zostały, i wgraj nowy odczyt kodów.' : 'Rozpoczęto nową diagnozę.');
      location.hash = 'start';
    }
    else if (a === 'h-open') { save(); switchTo(id); toast('Otwarto diagnozę: ' + H.title(H.current(HS))); location.hash = 'diagnoza'; }
    else if (a === 'h-cmp') { ui.cmp = t.checked ? ui.cmp.concat(id).slice(-2) : ui.cmp.filter((x) => x !== id); render(true); if (ui.cmp.length === 2) $('#cmp')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    else if (a === 'h-del') {
      if (t.dataset.confirm) { H.remove(HS, id); ui.cmp = ui.cmp.filter((x) => x !== id); switchTo(HS.current); save(); toast('Usunięto diagnozę.'); render(true); }
      else { t.dataset.confirm = '1'; t.textContent = 'Na pewno usunąć?'; t.classList.add('pri'); }
    }
    else if (a === 'b-edit') { ui.bookEdit = id; ui.bookDraft = null; render(true); $('#bookForm')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    else if (a === 'b-cancel') { ui.bookEdit = null; ui.bookDraft = null; render(true); }
    else if (a === 'b-del') {
      if (t.dataset.confirm) { B.remove(BOOK, id); saveBook(); if (ui.bookEdit === id) ui.bookEdit = null; toast('Usunięto wpis.'); render(true); }
      else { t.dataset.confirm = '1'; t.textContent = 'Na pewno?'; t.classList.add('pri'); }
    }
    else if (a === 'b-csv') download('ksiazka-serwisowa-' + today() + '.csv', B.toCsv(BOOK), 'text/csv;charset=utf-8');
    else if (a === 'b-json') download('ksiazka-serwisowa-' + today() + '.json', B.exportJson(BOOK), 'application/json');
    else if (a === 'chk') {
      const before = E.evaluate(S).excluded.length;
      E.setCheck(S, t.dataset.p, t.dataset.c, t.dataset.r || null); save();
      const ev = E.evaluate(S);
      if (ev.excluded.length > before) toast('Hipoteza wykluczona — dodano kolejne podejrzenia.');
      else if (ev.ranked.find((x) => x.id === t.dataset.p)?.status === 'confirmed' && t.dataset.r === 'pos') toast('Hipoteza potwierdzona. Zobacz, co dalej.');
      render(true);
    }
    else if (a === 'addp') { const v = $('#addSel').value; if (v) { E.addManual(S, v); ui.open = v; save(); render(true); } }
    else if (a === 'addp-id') { E.addManual(S, id); save(); toast('Dodano do diagnozy.'); render(true); }
    else if (a === 'dtc-del') { E.removeDtc(S, id); save(); render(true); }
    else if (a === 'find-del') { E.removeFinding(S, id); save(); render(true); }
    else if (a === 'ktab') { ui.ktab = id; render(true); }
    else if (a === 'obd-sample-dtc') ingest(ID.samples.dtc, 'przyklad_kody.txt');
    else if (a === 'obd-sample-log') ingest(ID.samples.log, 'przyklad_log_torque.csv');
    else if (a === 'obd-paste') { const v = $('#paste').value; if (v.trim()) ingest(v, 'wklejony tekst'); else toast('Wklej najpierw tekst z kodami.'); }
    else if (a === 'obd-clear') { ui.obd = null; render(true); }
    else if (a === 'go-guide') { setTimeout(() => { const g = $('#guide'); if (g) g.scrollIntoView({ behavior: 'smooth' }); }, 60); }
    else if (a === 'copy' || a === 'copy-json') {
      const txt = a === 'copy' ? $('#' + t.dataset.src).value : ID.report.exportJson(S);
      navigator.clipboard.writeText(txt).then(() => toast('Skopiowano do schowka.'), () => {
        if (a === 'copy') { const el = $('#' + t.dataset.src); el.select(); toast('Zaznaczono tekst — skopiuj skrótem Ctrl/Cmd + C.'); } else toast('Przeglądarka zablokowała schowek.');
      });
    }
    else if (a === 'new') { save(); const it = H.add(HS, E.newSession()); switchTo(it.id); save(); toast('Rozpoczęto nową diagnozę. Poprzednia jest w Historii.'); location.hash = 'start'; }
  });

  document.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.pin')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
  });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'notes') { S.notes = e.target.value; save(); }
    if (e.target.id === 'kq') { ui.kq = e.target.value; const pos = e.target.selectionStart; render(true); const k = $('#kq'); k.focus(); k.setSelectionRange(pos, pos); }
  });
  document.addEventListener('submit', (e) => {
    if (e.target.id !== 'bookForm') return;
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    if (ui.bookEdit) fd.id = ui.bookEdit;
    fd.sessionId = fd.sessionId || null; fd.problem = fd.problem || null;
    const errs = B.upsert(BOOK, fd);
    if (errs.length) { $('#bookErr').textContent = errs.join(' '); return; }
    saveBook(); toast(ui.bookEdit ? 'Zapisano zmiany.' : 'Dodano wpis do książki.');
    ui.bookEdit = null; ui.bookDraft = null; render(true);
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && current() === 'krok') wakeLock(true); });
  document.addEventListener('change', async (e) => {
    if (e.target.classList.contains('htitle')) { H.rename(HS, e.target.dataset.id, e.target.value.trim()); H.save(HS); toast('Zmieniono nazwę.'); return; }
    if (e.target.id === 'bookImp') {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      const n = B.importJson(BOOK, await readFile(f));
      if (n < 0) toast('To nie jest kopia książki serwisowej z tej aplikacji.'); else { saveBook(); toast('Wczytano wpisy: ' + n + '.'); render(true); }
      return;
    }
    if (e.target.id === 'file' || e.target.id === 'imp') {
      for (const f of e.target.files) { try { ingest(await readFile(f), f.name); } catch (err) { toast('Nie udało się odczytać ' + f.name); } }
      e.target.value = '';
    }
  });
  document.addEventListener('dragover', (e) => { const d = e.target.closest && e.target.closest('#drop'); if (d) { e.preventDefault(); d.classList.add('over'); } });
  document.addEventListener('dragleave', (e) => { const d = e.target.closest && e.target.closest('#drop'); if (d) d.classList.remove('over'); });
  document.addEventListener('drop', async (e) => {
    const d = e.target.closest && e.target.closest('#drop'); if (!d) return;
    e.preventDefault(); d.classList.remove('over');
    for (const f of e.dataTransfer.files) ingest(await readFile(f), f.name);
  });
  window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
  // Zmiany z innej karty (np. telefon i komputer to osobne przeglądarki, ale dwie karty — ta sama pamięć)
  // Każda karta zostaje przy swojej diagnozie; nie przerysowujemy widoku, gdy użytkownik coś wpisuje
  // (inaczej zniknąłby niezapisany tekst w formularzu) — wtedy odświeżamy po opuszczeniu pola.
  const editing = () => { const a = document.activeElement; return !!(a && a.closest('#view') && a.matches('input,textarea,select')); };
  let pendingSync = false;
  const syncRender = () => { if (editing()) { pendingSync = true; return; } pendingSync = false; render(true); };
  document.addEventListener('focusout', () => { if (pendingSync) setTimeout(() => { if (!editing()) syncRender(); }, 0); });
  window.addEventListener('storage', (e) => {
    if (e.key === H.KEY) {
      const mine = HS.current;
      HS = H.load();
      if (H.get(HS, mine)) HS.current = mine;
      S = H.current(HS).session;
      ui.cmp = ui.cmp.filter((id) => H.get(HS, id));
      syncRender();
    }
    if (e.key === B.KEY) { BOOK = B.load(); if (ui.bookEdit && !BOOK.entries.some((x) => x.id === ui.bookEdit)) ui.bookEdit = null; syncRender(); }
  });

  // PWA (E4.10): tylko gdy strona jest serwowana przez http(s) razem z plikami z dist/ (sw.js, manifest, ikony).
  // Otwarta z dysku (file://) działa jak dotąd — bez instalacji i bez service workera.
  if (/^https?:$/.test(location.protocol) && 'serviceWorker' in navigator) {
    const link = (rel, href, extra) => { const l = document.createElement('link'); l.rel = rel; l.href = href; Object.assign(l, extra || {}); document.head.append(l); };
    link('manifest', 'manifest.webmanifest');
    link('apple-touch-icon', 'icon-180.png');
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
  }
  render();
}
