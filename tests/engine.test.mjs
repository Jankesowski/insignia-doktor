import test from 'node:test';
import assert from 'node:assert/strict';
import { load, sample } from './load.mjs';

const ID = load();
const E = ID.engine;

test('objaw tworzy ranking hipotez', () => {
  const s = E.toggleSymptom(E.newSession(), 's_power');
  const ev = E.evaluate(s);
  assert.equal(ev.ranked[0].id, 'boost_leak');
  assert.ok(ev.obdFirst, 'przy utracie mocy zalecany najpierw odczyt kodów');
  const sum = ev.active.reduce((a, x) => a + x.prob, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9);
});

test('A sprawdzone 3 sposobami negatywnie → wykluczone, pojawiają się B i C', () => {
  const s = E.newSession();
  E.toggleSymptom(s, 's_whistle'); // boost_leak + turbo_vgt
  for (const c of ['bl_look', 'bl_listen', 'bl_obd', 'bl_smoke']) E.setCheck(s, 'boost_leak', c, 'neg');
  const ev = E.evaluate(s);
  const bl = ev.ranked.find(x => x.id === 'boost_leak');
  assert.equal(bl.status, 'excluded');
  assert.equal(bl.prob, 0);
  const maf = ev.ranked.find(x => x.id === 'maf_sensor');
  assert.ok(maf, 'następca (MAF) powinien zostać dodany');
  assert.ok(maf.sources.includes('followup'));
  assert.deepEqual(maf.from, ['boost_leak']);
});

test('pominięte sprawdzenia nie wykluczają — status „do weryfikacji w serwisie”', () => {
  const s = E.newSession();
  E.toggleSymptom(s, 's_whistle');
  E.setCheck(s, 'boost_leak', 'bl_look', 'neg');
  for (const c of ['bl_listen', 'bl_obd', 'bl_smoke']) E.setCheck(s, 'boost_leak', c, 'skip');
  assert.equal(E.evaluate(s).ranked.find(x => x.id === 'boost_leak').status, 'unresolved');
});

test('mocny dowód potwierdza hipotezę', () => {
  const s = E.newSession();
  E.toggleSymptom(s, 's_power');
  E.setCheck(s, 'boost_leak', 'bl_look', 'pos');
  const ev = E.evaluate(s);
  assert.equal(ev.ranked[0].id, 'boost_leak');
  assert.equal(ev.ranked[0].status, 'confirmed');
});

test('kody DTC i log OBD podnoszą właściwe hipotezy', () => {
  const s = E.newSession();
  const r1 = ID.obdParser.parse(sample('przyklad_kody.txt'));
  E.mergeObd(s, r1, null);
  const r2 = ID.obdParser.parse(sample('przyklad_log_torque.csv'));
  E.mergeObd(s, r2, ID.obdAnalyzer.analyze(r2.series));
  const ev = E.evaluate(s);
  const top3 = ev.ranked.slice(0, 4).map(x => x.id);
  assert.ok(top3.includes('thermostat'), top3.join());
  assert.ok(top3.includes('boost_leak') || top3.includes('turbo_vgt'), top3.join());
});

test('następny krok wskazuje tanie sprawdzenie najbardziej prawdopodobnej hipotezy', () => {
  const s = E.toggleSymptom(E.newSession(), 's_power');
  const n = E.evaluate(s).next;
  assert.equal(n.problemId, 'boost_leak');
  assert.equal(n.check.level, 1);
});

test('raport zawiera objawy, kody i prośbę do serwisu', () => {
  const s = E.toggleSymptom(E.newSession(), 's_power');
  E.mergeObd(s, ID.obdParser.parse('P0299'), null);
  const txt = ID.report.build(s, E.evaluate(s));
  assert.match(txt, /Utrata mocy/);
  assert.match(txt, /P0299/);
  assert.match(txt, /PROŚBA DO SERWISU/);
});

test('E2.7: odpowiedź na pytanie doprecyzowujące zmienia ranking', () => {
  const s = E.toggleSymptom(E.newSession(), 's_nostart');
  const before = E.evaluate(s);
  assert.equal(before.ranked[0].id, 'battery_weak');
  assert.ok(E.questionsFor(s).some(q => q.question.id === 'q_start_crank'));
  E.answer(s, 'q_start_crank', 'normal');
  E.answer(s, 'q_start_temp', 'hot');
  const ev = E.evaluate(s);
  assert.equal(ev.ranked[0].id, 'rail_pressure', ev.ranked.slice(0, 3).map(x => x.id).join());
  const glow = ev.ranked.find(x => x.id === 'glow_plugs');
  assert.ok(glow.score < before.ranked.find(x => x.id === 'glow_plugs').score);
  assert.ok(ev.ranked[0].reasons.some(r => r.includes('Doprecyzowanie')));
  // ponowne kliknięcie cofa odpowiedź
  E.answer(s, 'q_start_crank', 'normal');
  assert.equal(s.answers.q_start_crank, undefined);
});

test('E2.7: odpowiedź nie działa, gdy objaw odznaczony; ujemna korekta nie dodaje hipotezy', () => {
  const s = E.toggleSymptom(E.newSession(), 's_overheat');
  E.answer(s, 'q_heat_when', 'idle');
  E.toggleSymptom(s, 's_overheat');
  assert.equal(E.evaluate(s).ranked.length, 0);
  const s2 = E.toggleSymptom(E.newSession(), 's_power');
  E.answer(s2, 'q_power_when', 'cold'); // boost_leak −1, fuel_filter +3
  const ids = E.evaluate(s2).ranked.map(x => x.id);
  assert.ok(ids.includes('fuel_filter'));
  const s3 = E.toggleSymptom(E.newSession(), 's_battery');
  E.answer(s3, 'q_batt_when', 'parked');
  assert.ok(E.evaluate(s3).ranked.find(x => x.id === 'parasitic_drain'));
});

test('E2.8: wynik sprawdzenia współdzielonego aktualizuje obie hipotezy', () => {
  assert.deepEqual(ID.kb.sharedOf.bw_rest, [{ p: 'parasitic_drain', c: 'pd_rest' }]);
  const s = E.toggleSymptom(E.newSession(), 's_battery');
  E.setCheck(s, 'battery_weak', 'bw_rest', 'pos');
  const ev = E.evaluate(s);
  const eff = E.effectiveCheck(s, 'parasitic_drain', 'pd_rest');
  assert.equal(eff.r, 'pos');
  assert.deepEqual(eff.via, { p: 'battery_weak', c: 'bw_rest' });
  const pd = ev.ranked.find(x => x.id === 'parasitic_drain');
  assert.equal(pd.stats.pos, 1);
  assert.equal(pd.status, 'likely');
  // następny krok nie podsuwa już tego samego pomiaru
  for (const n of E.queue(s, ev.ranked)) assert.notEqual(n.checkId, 'pd_rest');
  // własny wynik ma pierwszeństwo, cofnięcie źródła zdejmuje przejęty wynik
  E.setCheck(s, 'parasitic_drain', 'pd_rest', 'neg');
  assert.equal(E.effectiveCheck(s, 'parasitic_drain', 'pd_rest').r, 'neg');
  E.setCheck(s, 'parasitic_drain', 'pd_rest', null);
  E.setCheck(s, 'battery_weak', 'bw_rest', null);
  assert.equal(E.effectiveCheck(s, 'parasitic_drain', 'pd_rest').r, null);
});

test('nextStep pomija sprawdzenia odłożone na później; queue nie ma duplikatów', () => {
  const s = E.toggleSymptom(E.newSession(), 's_power');
  const ev = E.evaluate(s);
  const first = ev.next;
  const second = E.nextStep(s, ev.ranked, { skip: [first.problemId + ':' + first.checkId] });
  assert.notEqual(second.checkId, first.checkId);
  const q = E.queue(s, ev.ranked);
  assert.equal(q[0].checkId, first.checkId);
  assert.equal(new Set(q.map(n => n.checkId)).size, q.length);
});

test('normalize uzupełnia stare sesje', () => {
  const old = { v: 1, symptoms: ['s_power'], dtcs: [], findings: [], checks: {}, manual: [], notes: '', log: [] };
  const s = E.normalize(old);
  assert.deepEqual(s.answers, {});
  assert.equal(s.resolution, null);
  assert.ok(E.evaluate(s).ranked.length);
});
