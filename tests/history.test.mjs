import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const ID = load();
const E = ID.engine, H = ID.history, B = ID.book;
const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), _m: m }; };

test('E7.1: migracja starej sesji i wiele diagnoz w historii', () => {
  const st = mem();
  const old = E.toggleSymptom(E.newSession(), 's_power');
  st.setItem('insignia-doktor-session-v1', JSON.stringify(old));
  const h = H.load(st);
  assert.equal(h.items.length, 1);
  assert.deepEqual(H.current(h).session.symptoms, ['s_power']);
  assert.deepEqual(H.current(h).session.answers, {});
  const first = h.current;
  const it = H.add(h, E.newSession(), { prev: first });
  assert.equal(h.current, it.id);
  E.toggleSymptom(it.session, 's_cel');
  H.put(h, it.session);
  H.save(h, st);
  const h2 = H.load(st);
  assert.equal(h2.items.length, 2);
  assert.equal(H.current(h2).prev, first);
  H.remove(h2, first);
  assert.equal(H.current(h2).prev, null);
  H.remove(h2, h2.current);
  assert.equal(h2.items.length, 1, 'zawsze zostaje jedna diagnoza');
});

test('E7.1: porównanie przed i po naprawie', () => {
  const a = E.toggleSymptom(E.newSession(), 's_power');
  E.mergeObd(a, ID.obdParser.parse('P0299 P0128'), null);
  const b = E.newSession();
  E.mergeObd(b, ID.obdParser.parse('P0128'), null);
  const c = H.compare(a, b);
  assert.deepEqual(c.dtcs.gone, ['P0299']);
  assert.deepEqual(c.dtcs.kept, ['P0128']);
  assert.deepEqual(c.symptoms.gone, ['s_power']);
  assert.equal(c.verdict, 'partial');
  assert.equal(H.compare(a, E.newSession()).verdict, 'fixed');
});

test('E7.3: książka serwisowa — walidacja, sumy, CSV, import', () => {
  const b = B.empty();
  assert.ok(B.upsert(b, { date: '', title: '' }).length >= 2);
  assert.deepEqual(B.upsert(b, { date: '2025-03-10', km: '84 500', kind: 'service', title: 'Olej i filtry', cost: '650,50' }), []);
  assert.deepEqual(B.upsert(b, { date: '2026-11-02', km: 101200, kind: 'repair', title: 'Wąż intercoolera; obejma', cost: 420, problem: 'boost_leak' }), []);
  assert.deepEqual(B.upsert(b, { date: '2026-01-15', kind: 'diag', title: 'Odczyt kodów' }), []);
  assert.deepEqual(B.upsert(b, { date: '2026-02-01', title: 'X', cost: 'dużo' }), ['Koszt musi być liczbą.']);
  const t = B.totals(b);
  assert.equal(t.all, 1070.5);
  assert.equal(t.byYear['2026'], 420);
  assert.equal(t.lastKm, 101200);
  assert.equal(B.sorted(b)[0].date, '2026-11-02');
  const csv = B.toCsv(b);
  assert.match(csv, /"Wąż intercoolera; obejma"/);
  assert.match(csv, /650,5/);
  const b2 = B.empty();
  assert.equal(B.importJson(b2, B.exportJson(b)), 3);
  assert.equal(B.importJson(b2, '{"app":"insignia-doktor","session":{}}'), -1);
  const st = mem(); B.save(b, st); assert.equal(B.load(st).entries.length, 3);
});

test('raport: doprecyzowania, freeze frame, rozwiązanie i książka', () => {
  const s = E.toggleSymptom(E.newSession(), 's_power');
  E.answer(s, 'q_power_when', 'sudden');
  E.mergeObd(s, ID.obdParser.parse('P0299 zapisany\nFreeze frame\nEngine RPM: 2900 rpm\nVehicle speed: 100 km/h'), null);
  E.setCheck(s, 'fuel_filter', 'ff_rail', 'neg');
  E.setResolution(s, 'boost_leak', 'pęknięty wąż');
  const b = B.empty(); B.upsert(b, { date: '2026-11-02', km: 101200, title: 'Wąż intercoolera' });
  const txt = ID.report.build(s, E.evaluate(s), { book: b });
  assert.match(txt, /Jak wygląda utrata mocy\? Nagle/);
  assert.match(txt, /Freeze frame: Engine RPM 2900 rpm/);
  assert.match(txt, /wysokich obrotach/);
  assert.match(txt, /ROZWIĄZANIE: Nieszczelność układu doładowania — pęknięty wąż/);
  assert.match(txt, /KSIĄŻKI SERWISOWEJ[\s\S]*Wąż intercoolera/);
  assert.match(txt, /wspólne z: Ciśnienie w szynie zadane vs rzeczywiste/);
});
