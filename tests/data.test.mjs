import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const ID = load();

test('baza wiedzy jest spójna (kb.validate)', () => {
  const errors = ID.kb.validate();
  assert.deepEqual(errors, [], errors.join('\n'));
});

test('każda hipoteza ma ≥3 sposoby sprawdzenia i ścieżkę dalej', () => {
  for (const p of ID.data.problems) {
    assert.ok(p.checks.length >= 3, p.id);
    assert.ok((p.next || []).length >= 1, p.id + ' nie ma hipotez następczych');
    assert.ok(p.tell && p.summary, p.id);
  }
});

test('każdy objaw prowadzi do ≥2 hipotez (poza wyjątkami)', () => {
  for (const s of ID.data.symptoms) assert.ok(s.candidates.length >= 2, s.id);
});

test('każda reguła analizy jest powiązana z hipotezą', () => {
  for (const r of ID.data.rules) assert.ok(ID.kb.ruleToProblems[r.id]?.length, 'reguła bez hipotezy: ' + r.id);
});

test('E4.10: pliki PWA — manifest, service worker, ikony PNG', async () => {
  const { pwaFiles } = await import('../build.mjs');
  const f = pwaFiles('2026-12-03 10:00');
  const m = JSON.parse(f['manifest.webmanifest']);
  assert.equal(m.display, 'standalone');
  for (const ic of m.icons) assert.ok(f[ic.src], 'brak pliku ikony ' + ic.src);
  for (const name of ['index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-180.png']) assert.ok(f['sw.js'].includes('./' + name), 'sw nie cachuje ' + name);
  assert.match(f['sw.js'], /insignia-doktor-202612031000/);
  const png = f['icon-192.png'];
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(png.readUInt32BE(16), 192);
  new Function(f['sw.js']); // poprawna składnia
});

test('pytania i sprawdzenia współdzielone mają spójne dane', () => {
  const qs = ID.data.symptoms.flatMap(s => s.questions || []);
  assert.ok(qs.length >= 6);
  for (const p of ID.data.problems) for (const c of p.checks) for (const o of c.sharedWith || []) {
    assert.ok(ID.kb.sharedOf[o].some(x => x.c === c.id), `${o} ↔ ${c.id} nie jest symetryczne`);
  }
});
