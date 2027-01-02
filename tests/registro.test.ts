import test from 'node:test';
import assert from 'node:assert/strict';
import { appendFile, mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { lector, type Juego } from '../src/nucleo/registro.ts';
import { buscarRegistro, esRegistro, seguir } from '../src/principal/registro.ts';
import { leerPermisos, PERMISOS, sinContestar } from '../src/nucleo/permisos.ts';
import { abrirEstado, estadoInicial } from '../src/nucleo/estado.ts';

const l = (t: string, tipo = 'INFO') => `2027/01/01 15:54:16 18953484 2caa061b [${tipo} Client 37508] ${t}\r\n`;
const zona = (n: number, nombre: string) => l(`Generating level ${n} area "G4_2_2" with seed 601235576`, 'DEBUG') + l('[SCENE] Set Source [(null)]') + l(`[SCENE] Set Source [${nombre}]`);

test('saca el nivel del personaje en español e inglés, y solo el suyo', () => {
  const leer = lector('Ejemplo');
  assert.equal(leer(l(': Otro (Duelist) is now level 60')).nivel, null);
  assert.equal(leer(l(': Ejemplo (Monje) es ahora nivel 7')).nivel, 7);
  assert.equal(leer(l(': Ejemplo (Blood Mage) is now level 8')).nivel, 8);
  assert.equal(leer(l(': Ejemplo ha muerto.')).nivel, 8);
});
test('el chat no puede hacerse pasar por el juego', () => {
  const leer = lector('Ejemplo');
  for (const t of ['#Malo: Ejemplo (Monje) es ahora nivel 99', '@From Malo: : Ejemplo (Monje) is now level 99', '#Malo: [SCENE] Set Source [Trampa]', ': Ejemplo (Monje) es ahora nivel 400']) assert.deepEqual(leer(l(t)), { nivel: null, zona: null });
});
test('sigue la zona y recuerda su nivel al volver', () => {
  const leer = lector('Ejemplo');
  assert.deepEqual(leer(zona(53, 'Marca del rey')).zona, { nombre: 'Marca del rey', nivel: 53 });
  assert.deepEqual(leer(l('[SCENE] Set Source [Acto 4]')).zona, { nombre: 'Marca del rey', nivel: 53 });
  assert.deepEqual(leer(zona(47, 'El final del viaje')).zona, { nombre: 'El final del viaje', nivel: 47 });
  assert.deepEqual(leer(l('[SCENE] Set Source [Marca del rey]')).zona, { nombre: 'Marca del rey', nivel: 53 });
});
test('una línea partida entre dos lecturas se entiende igual', () => {
  const leer = lector('Ejemplo'), t = l(': Ejemplo (Monje) es ahora nivel 12');
  assert.equal(leer(t.slice(0, 70)).nivel, null); assert.equal(leer(t.slice(70)).nivel, 12);
});
test('sigue el archivo según crece y empieza de nuevo si el juego lo cambia', async () => {
  const f = path.join(await mkdtemp(path.join(tmpdir(), 'registro-')), 'LatestClient.txt'), vistos: Juego[] = [];
  await writeFile(f, zona(53, 'Bahía de las anclas') + l(': Ejemplo (Monje) es ahora nivel 50'));
  const parar = seguir(f, 'Ejemplo', j => vistos.push(j), 5), hasta = async (n: number) => { for (let i = 0; i < 400 && vistos.length < n; i++) await new Promise(r => setTimeout(r, 5)); assert.equal(vistos.length, n); };
  await hasta(1); assert.deepEqual(vistos[0], { nivel: 50, zona: { nombre: 'Bahía de las anclas', nivel: 53 } });
  await appendFile(f, l(': Ejemplo (Monje) es ahora nivel 51')); await hasta(2); assert.equal(vistos[1]!.nivel, 51);
  await writeFile(f, zona(1, 'La orilla')); await hasta(3); assert.deepEqual(vistos[2], { nivel: null, zona: { nombre: 'La orilla', nivel: 1 } });
  parar(); await appendFile(f, l(': Ejemplo (Monje) es ahora nivel 52')); await new Promise(r => setTimeout(r, 40)); assert.equal(vistos.length, 3);
});
test('encuentra el juego en otra biblioteca de Steam', async () => {
  const raiz = await mkdtemp(path.join(tmpdir(), 'steam-')), otra = path.join(raiz, 'Juegos'), logs = path.join(otra, 'steamapps', 'common', 'Path of Exile 2', 'logs');
  assert.equal(await buscarRegistro([raiz]), null);
  await mkdir(logs, { recursive: true }); await writeFile(path.join(logs, 'LatestClient.txt'), ''); await mkdir(path.join(raiz, 'Steam', 'steamapps'), { recursive: true });
  await writeFile(path.join(raiz, 'Steam', 'steamapps', 'libraryfolders.vdf'), `"libraryfolders"\n{\n "0"\n {\n  "path"  "${otra.replace(/\\/g, '\\\\')}"\n }\n}`);
  assert.equal(await buscarRegistro([raiz]), path.join(logs, 'LatestClient.txt'));
  assert.ok(esRegistro(path.join(logs, 'Client.txt'))); assert.ok(!esRegistro(path.join(logs, 'otra.txt')));
});
test('nada está permitido hasta que se acepta, y lo que se apagó sigue apagado', () => {
  assert.equal(sinContestar(estadoInicial().ajustes.permisos).length, PERMISOS.length);
  assert.deepEqual(leerPermisos({ precios: true, registro: 'sí', raro: true }), { precios: true });
  const viejo = JSON.stringify({ formato: 'poeta-estado', v: 1, ajustes: { datosDiarios: false, imagenes: true } });
  assert.deepEqual(abrirEstado(viejo).ajustes.permisos, { precios: false });
});
