import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { actualizar, bajar, DIARIOS, leerGuardados, usar } from '../src/principal/diarios.ts';
import type { Datos } from '../src/nucleo/recomendar.ts';

const precios = (fecha: string) => JSON.stringify({ fecha, fuente: 'x', divinoEnExaltados: 1, valores: {} });
const nada = () => ({ precios: null, recomendados: null }) as unknown as Datos;
const AHORA = Date.parse('2027-01-03T00:00:00Z');

test('solo se usa un archivo válido y más nuevo', () => {
  const d = nada();
  assert.equal(usar(d, 'precios', precios('2027-01-02T00:00:00Z'), AHORA), 'nuevo');
  assert.equal(usar(d, 'precios', precios('2027-01-01T00:00:00Z'), AHORA), 'igual');
  for (const x of ['', '<html>', precios('ayer'), precios('2030-01-01T00:00:00Z')]) assert.equal(usar(d, 'precios', x, AHORA), 'mal');
  assert.equal(d.precios!.fecha, '2027-01-02T00:00:00Z');
});
test('baja solo las dos direcciones, guarda la copia buena y aguanta un fallo', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'poeta-diarios-')), d = nada(), pedidas: [string, RequestInit][] = [];
  try {
    const pedir = (async (u: string, o: RequestInit) => { pedidas.push([u, o]); return u === DIARIOS.precios ? new Response(precios('2027-01-01T00:00:00Z')) : new Response('no', { status: 404 }); }) as unknown as typeof fetch;
    assert.deepEqual(await actualizar(d, dir, pedir), { cambia: true, fallo: true });
    assert.deepEqual(pedidas.map(x => x[0]).sort(), Object.values(DIARIOS).sort());
    for (const [, o] of pedidas) { assert.equal(o.redirect, 'error'); assert.equal(o.body, undefined); assert.equal(o.headers, undefined); }
    assert.deepEqual(await readdir(dir), ['precios.json']); assert.equal(await readFile(path.join(dir, 'precios.json'), 'utf8'), precios('2027-01-01T00:00:00Z'));
    const otra = nada(); await leerGuardados(otra, dir); assert.equal(otra.precios!.fecha, d.precios!.fecha);
    await writeFile(path.join(dir, 'precios.json'), 'roto'); const rota = nada(); await leerGuardados(rota, dir); assert.equal(rota.precios, null);
    assert.deepEqual(await actualizar(d, dir, (async () => { throw new Error('sin red'); }) as unknown as typeof fetch), { cambia: false, fallo: true });
  } finally { await rm(dir, { recursive: true }); }
});
test('corta una respuesta demasiado grande', async () => {
  await assert.rejects(bajar('x', (async () => new Response('a'.repeat(2_000_001))) as unknown as typeof fetch), /grande/);
});
