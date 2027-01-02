// La mudanza de la carpeta «Vigia» a «POETA» no puede perder nada.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { carpetaDeDatos } from '../src/principal/carpeta.ts';
import { abrirEstado, estadoInicial } from '../src/nucleo/estado.ts';

async function con(f: (base: string, leer: (...x: string[]) => Promise<string>) => Promise<void>) {
  const base = await mkdtemp(path.join(os.tmpdir(), 'poeta-carpeta-'));
  try { await f(base, (...x) => readFile(path.join(base, ...x), 'utf8')); } finally { await rm(base, { recursive: true, force: true }); }
}
async function vieja(base: string) {
  await mkdir(path.join(base, 'Vigia', 'datos', 'imagenes'), { recursive: true });
  for (const [f, t] of [['vigia.json', 'lo mío'], ['vigia.json.bak', 'lo anterior'], ['datos/imagenes/a.png', 'foto']] as const) await writeFile(path.join(base, 'Vigia', f), t);
}
test('la carpeta antigua pasa entera al nombre nuevo', () => con(async (base, leer) => {
  await vieja(base); const d = carpetaDeDatos(base);
  assert.equal(d, path.join(base, 'POETA')); assert.equal(existsSync(path.join(base, 'Vigia')), false);
  assert.deepEqual([await leer('POETA', 'poeta.json'), await leer('POETA', 'poeta.json.bak'), await leer('POETA', 'datos', 'imagenes', 'a.png')], ['lo mío', 'lo anterior', 'foto']);
  assert.equal(carpetaDeDatos(base), d);
}));
test('si la nueva ya existe sin datos, copia los de la antigua y no borra nada', () => con(async (base, leer) => {
  await vieja(base); await mkdir(path.join(base, 'POETA')); carpetaDeDatos(base);
  assert.equal(await leer('POETA', 'poeta.json'), 'lo mío'); assert.equal(await leer('Vigia', 'vigia.json'), 'lo mío');
}));
test('lo que ya está en la nueva no se pisa', () => con(async (base, leer) => {
  await vieja(base); await mkdir(path.join(base, 'POETA')); await writeFile(path.join(base, 'POETA', 'poeta.json'), 'lo último'); carpetaDeDatos(base);
  assert.equal(await leer('POETA', 'poeta.json'), 'lo último');
}));
test('sin carpeta antigua, empieza en la nueva', () => con(async base => assert.equal(carpetaDeDatos(base), path.join(base, 'POETA'))));
test('los archivos con el formato antiguo se siguen abriendo', () => assert.equal(abrirEstado(JSON.stringify({ ...estadoInicial(), formato: 'vigia-estado' })).formato, 'poeta-estado'));
