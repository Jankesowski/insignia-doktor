// Ładuje moduły aplikacji do globalThis (tak jak przeglądarka), bez bundlera.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { MODULES } from '../build.mjs';

export function load() {
  globalThis.ID = {};
  for (const f of MODULES) vm.runInThisContext(readFileSync(new URL('../' + f, import.meta.url), 'utf8'), { filename: f });
  globalThis.ID.kb.build();
  return globalThis.ID;
}
export const sample = (name) => readFileSync(new URL('../samples/' + name, import.meta.url), 'utf8');
