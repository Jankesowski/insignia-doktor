// Testy regresyjne na błędy znalezione w przeglądzie kodu (grudzień 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const ID = load();
const E = ID.engine, H = ID.history, B = ID.book;
const DTC = /^[PCBU][0-3][0-9A-F]{3}$/;

test('wczytana sesja z błędnymi/złośliwymi danymi jest oczyszczana (brak awarii i wstrzyknięcia HTML)', () => {
  const evil = '"><img src=x onerror=alert(1)>';
  const s = E.normalize({
    symptoms: ['s_power', 's_nie_ma_takiego', 5, evil],
    answers: 'x',
    dtcs: [{ code: 'P0299' }, { code: evil }, null, 'P0128', { code: 'p0087', status: 'pending', ff: 'zle' }],
    findings: [{ rule: 'boost_under', title: 'ok' }, { rule: evil, title: 'x' }, 7],
    checks: { boost_leak: { bl_look: 'neg', bl_listen: 'zle' }, nie_ma: { a: 'pos' }, turbo_vgt: null },
    manual: ['nie_ma', 'turbo_vgt'],
    notes: 42,
    resolution: { problem: 'nie_ma', note: 'x' },
    log: 'nie lista',
  });
  assert.deepEqual(s.symptoms, ['s_power']);
  assert.deepEqual(s.dtcs.map(d => d.code), ['P0299', 'P0087']);
  for (const d of s.dtcs) { assert.match(d.code, DTC); assert.ok(!d.ff || Array.isArray(d.ff)); }
  assert.deepEqual(s.findings.map(f => f.rule), ['boost_under']);
  assert.deepEqual(s.checks, { boost_leak: { bl_look: 'neg' } });
  assert.deepEqual(s.manual, ['turbo_vgt']);
  assert.equal(s.notes, '42');
  assert.equal(s.resolution.problem, null);
  assert.ok(Array.isArray(s.log));
  assert.deepEqual(s.answers, {});
  const ev = E.evaluate(s);
  assert.ok(ID.report.build(s, ev).includes('P0299'));
  assert.equal(E.normalize(null).symptoms.length, 0);
});

test('następny krok nie znika, gdy 4 najwyższe hipotezy nie mają już dostępnych sprawdzeń', () => {
  const s = E.toggleSymptom(E.newSession(), 's_power');
  const ev = E.evaluate(s);
  const top4 = ev.ranked.filter(x => x.status === 'open' || x.status === 'likely').slice(0, 4);
  const skip = top4.flatMap(x => x.problem.checks.map(c => x.id + ':' + c.id));
  const n = E.nextStep(s, ev.ranked, { skip });
  assert.ok(n, 'powinien wskazać sprawdzenie piątej hipotezy');
  assert.ok(!top4.some(x => x.id === n.problemId));
});

test('niedostępny localStorage nie wywraca aplikacji (np. zablokowane ciasteczka)', () => {
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError'); } });
  try {
    const h = H.load();
    assert.equal(h.items.length, 1);
    assert.equal(H.save(h), false);
    assert.equal(B.load().entries.length, 0);
    assert.equal(B.save(B.empty()), false);
  } finally {
    if (desc) Object.defineProperty(globalThis, 'localStorage', desc); else delete globalThis.localStorage;
  }
});

test('książka: import z niebezpiecznym id i śmieciowymi wpisami, nieistniejąca data', () => {
  const b = B.empty();
  const text = JSON.stringify({ app: 'insignia-doktor', kind: 'book', book: { entries: [null, 5, { id: '"><b>x', date: '2026-01-02', title: 'Olej' }] } });
  assert.equal(B.importJson(b, text), 1);
  assert.match(b.entries[0].id, /^[\w-]{1,40}$/);
  assert.deepEqual(B.upsert(b, { date: '2026-02-31', title: 'X' }), ['Podaj datę.']);
});

test('książka: CSV nie przemyca formuł do Excela', () => {
  const b = B.empty();
  B.upsert(b, { date: '2026-01-02', title: '=HYPERLINK("http://x")', note: '+1+2' });
  const line = B.toCsv(b).split('\n')[1];
  assert.ok(!/;=|^=|;"=/.test(line), line);
  assert.match(line, /'=HYPERLINK/);
});
