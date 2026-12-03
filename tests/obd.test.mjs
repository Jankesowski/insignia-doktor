import test from 'node:test';
import assert from 'node:assert/strict';
import { load, sample } from './load.mjs';

const ID = load();
const P = ID.obdParser, A = ID.obdAnalyzer;

test('parseNum obsługuje przecinek dziesiętny i separator tysięcy', () => {
  assert.equal(P.parseNum('12,4'), 12.4);
  assert.equal(P.parseNum('"1.234,5"'), 1234.5);
  assert.ok(Number.isNaN(P.parseNum('n/a')));
});

test('raport kodów: kody, podkody i statusy', () => {
  const r = P.parse(sample('przyklad_kody.txt'), 'kody.txt');
  assert.equal(r.kind, 'dtc');
  const by = Object.fromEntries(r.dtcs.map(d => [d.code, d]));
  assert.deepEqual(Object.keys(by).sort(), ['P0128', 'P0299', 'P2463']);
  assert.equal(by.P0299.sub, '00');
  assert.equal(by.P0128.status, 'pending');
});

test('kody wklejone ręcznie, różne zapisy', () => {
  const r = P.parse('p0299 , U029D-00 \n C0561 historyczny\nVIN W0VZT8GF0J1000000');
  const codes = r.dtcs.map(d => d.code).sort();
  assert.deepEqual(codes, ['C0561', 'P0299', 'U029D']);
  assert.equal(r.dtcs.find(d => d.code === 'C0561').status, 'history');
});

test('log szeroki (Torque): kanały, czas, reguły', () => {
  const r = P.parse(sample('przyklad_log_torque.csv'), 'torque.csv');
  assert.equal(r.kind, 'log');
  const keys = Object.keys(r.series.ch);
  for (const k of ['rpm', 'coolant', 'boost', 'boost_des', 'voltage', 'rail', 'rail_des', 'egt', 'egt2', 'pedal']) assert.ok(keys.includes(k), 'brak ' + k);
  assert.ok(r.meta.duration > 1400);
  const a = A.analyze(r.series);
  const rules = a.findings.map(f => f.rule);
  assert.ok(rules.includes('coolant_low_temp'), 'powinien wykryć termostat');
  assert.ok(rules.includes('boost_under'), 'powinien wykryć niedoładowanie');
  assert.ok(rules.includes('batt_rest_low'), 'powinien wykryć niskie napięcie spoczynkowe');
  assert.ok(!rules.includes('rail_under'), 'nie powinien zgłaszać ciśnienia paliwa');
});

test('log długi (Car Scanner, przecinki, średniki)', () => {
  const r = P.parse(sample('przyklad_log_carscanner.csv'), 'cs.csv');
  assert.equal(r.kind, 'log');
  assert.ok(r.meta.format.includes('długi'));
  for (const k of ['rpm', 'coolant', 'boost', 'boost_des', 'voltage', 'pedal']) assert.ok(r.series.ch[k], 'brak ' + k);
  const rules = A.analyze(r.series).findings.map(f => f.rule);
  assert.ok(rules.includes('coolant_low_temp'));
  assert.ok(rules.includes('boost_under'));
});

test('normalizacja jednostek: psi, °F, MPa', () => {
  const csv = 'Time,Engine RPM,Boost desired (psi),Boost (psi),Coolant (°F),Fuel rail pressure (MPa)\n' +
    [0, 1, 2, 3, 4].map(i => `${i},2500,20,20,190,120`).join('\n');
  const r = P.parse(csv);
  assert.ok(Math.abs(r.series.ch.boost[0] - 137.9) < 0.5);
  assert.ok(Math.abs(r.series.ch.coolant[0] - 87.8) < 0.2);
  assert.equal(r.series.ch.rail[0], 1200);
});

test('nieznany plik daje ostrzeżenie zamiast wyjątku', () => {
  const r = P.parse('to jest zwykły tekst bez kodów');
  assert.equal(r.dtcs.length, 0);
  assert.ok(r.warnings.length);
});

test('E3.9: freeze frame przypisany do kodu, z podpowiedziami', () => {
  const r = P.parse(sample('przyklad_kody.txt'), 'kody.txt');
  assert.equal(r.kind, 'dtc');
  const d = r.dtcs.find(x => x.code === 'P0299');
  assert.equal(d.ff.length, 6);
  const rpm = d.ff.find(x => x.key === 'rpm');
  assert.equal(rpm.value, 2850);
  assert.equal(d.ff.find(x => x.key === 'voltage').value, 14.1);
  assert.equal(r.dtcs.find(x => x.code === 'P0128').ff, undefined);
  const notes = A.ffNotes(d.ff);
  assert.ok(notes.some(n => /wysokich obrotach/.test(n)), notes.join('|'));
  assert.ok(notes.some(n => /trasow/.test(n)));
  // nagłówek z kodem i format ze średnikami
  const r2 = P.parse('P0087 zapisany\nFreeze frame P0087\nEngine RPM;780;rpm\nCoolant temperature;18;°C\nKoniec raportu');
  const d2 = r2.dtcs.find(x => x.code === 'P0087');
  assert.equal(d2.ff.length, 2);
  assert.ok(A.ffNotes(d2.ff).some(n => /zimnym/.test(n)));
  // sesja przechowuje freeze frame
  const s = ID.engine.newSession();
  ID.engine.mergeObd(s, r, null);
  assert.equal(s.dtcs.find(x => x.code === 'P0299').ff.length, 6);
});

test('E3.7: znalezisko wskazuje fragmenty logu i kanały do wykresu', () => {
  const r = P.parse(sample('przyklad_log_torque.csv'), 'torque.csv');
  const a = A.analyze(r.series);
  const f = a.findings.find(x => x.rule === 'boost_under');
  assert.ok(f.spans.length >= 1);
  for (const [t0, t1] of f.spans) assert.ok(t0 <= t1 && t0 >= 900, `${t0}-${t1}`);
  assert.deepEqual(f.plot.slice(0, 2), ['boost', 'boost_des']);
  assert.deepEqual(A.spans({ n: 10, t: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] }, [1, 2, 3, 8]), [[1, 4], [8, 9]]);
});
