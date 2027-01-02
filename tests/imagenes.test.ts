import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdtemp, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { almacen } from '../src/principal/imagenes.ts';
import { urlImagen } from '../src/nucleo/buscador.ts';
import type { Catalogo } from '../src/nucleo/catalogo.ts';

const CATALOGO = JSON.parse(readFileSync(new URL('../src/datos/catalogo.json', import.meta.url), 'utf8')) as Catalogo;
const ARTE = CATALOGO.bases.find(b => b.arte)!.arte!, webp = (n = 40) => Buffer.concat([Buffer.from('RIFF\0\0\0\0WEBP'), Buffer.alloc(n)]);
const carpeta = () => mkdtemp(path.join(tmpdir(), 'imagenes-'));
function red(da: () => Response | Promise<Response>) {
  const pedidos: { url: string; init: RequestInit | undefined }[] = [];
  return { pedidos, pedir: (async (u: string, init?: RequestInit) => { pedidos.push({ url: u, init }); return da(); }) as unknown as typeof fetch };
}

test('baja la imagen una vez, sin credenciales ni redirecciones, y luego usa la guardada', async () => {
  const dir = await carpeta(), r = red(() => new Response(webp())), traer = almacen(dir, x => x === ARTE, r.pedir);
  const [a, b] = await Promise.all([traer(ARTE, true), traer(ARTE, true)]);
  assert.match(a!, /^data:image\/webp;de=juego;base64,/); assert.equal(a, b);
  assert.equal(r.pedidos.length, 1); assert.equal(r.pedidos[0]!.url, urlImagen(ARTE));
  assert.equal(r.pedidos[0]!.init?.redirect, 'error'); assert.equal(r.pedidos[0]!.init?.credentials, 'omit');
  const sinRed = red(() => { throw new Error('no debe pedir'); });
  assert.equal(await almacen(dir, () => true, sinRed.pedir)(ARTE, false), a); assert.equal(sinRed.pedidos.length, 0);
});
test('no pide lo que no está en el catálogo ni nada sin permiso', async () => {
  const r = red(() => new Response(webp())), dir = await carpeta(), traer = almacen(dir, x => x === ARTE, r.pedir);
  assert.equal(await traer('../../otra', true), null); assert.equal(await traer(ARTE, false), null);
  assert.equal(r.pedidos.length, 0); assert.deepEqual(await readdir(dir), []);
});
test('lo que no es webp o pesa demasiado no se guarda ni se vuelve a pedir', async () => {
  for (const malo of [() => new Response('<html>'), () => new Response(webp(600_000)), () => new Response('', { status: 404 })]) {
    const dir = await carpeta(), r = red(malo), traer = almacen(dir, () => true, r.pedir);
    assert.equal(await traer(ARTE, true), null); assert.equal(await traer(ARTE, true), null);
    assert.equal(r.pedidos.length, 1); assert.deepEqual(await readdir(dir), []);
  }
});
test('una imagen guardada a medias se vuelve a bajar', async () => {
  const dir = await carpeta(), r = red(() => new Response(webp())), traer = almacen(dir, () => true, r.pedir);
  await traer(ARTE, true); await writeFile(path.join(dir, (await readdir(dir))[0]!), 'roto');
  assert.match((await traer(ARTE, true))!, /^data:/); assert.equal(r.pedidos.length, 2);
});
test('como mucho cuatro descargas a la vez', async () => {
  let ahora = 0, pico = 0;
  const r = red(async () => { pico = Math.max(pico, ++ahora); await new Promise(s => setTimeout(s, 5)); ahora--; return new Response(webp()); });
  const traer = almacen(await carpeta(), () => true, r.pedir), artes = [...new Set(CATALOGO.bases.map(b => b.arte).filter(x => x !== null))].slice(0, 20);
  assert.equal((await Promise.all(artes.map(a => traer(a, true)))).filter(Boolean).length, 20); assert.equal(pico, 4);
});
