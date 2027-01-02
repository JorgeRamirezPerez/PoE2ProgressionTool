// Runas, vendidos, historial, teclas y para qué sirve cada estadística.
import assert from 'node:assert/strict';
import test from 'node:test';
import catalogo from '../src/datos/catalogo.json' with { type: 'json' };
import arbol from '../src/datos/arbol.json' with { type: 'json' };
import habilidades from '../src/datos/habilidades.json' with { type: 'json' };
import type { Catalogo } from '../src/nucleo/catalogo.ts';
import { conHuecos, leerObjeto } from '../src/nucleo/objetos.ts';
import { engarcesDe, runasPara } from '../src/nucleo/runas.ts';
import { abrirEstado, estadoInicial, TECLAS } from '../src/nucleo/estado.ts';
import { calcular, devolverObjeto, guardados, guardarObjeto, importarPersonaje, quitarObjeto, venderObjeto } from '../src/nucleo/personaje.ts';
import { apuntarPaso, historialVacio, moverse } from '../src/interfaz/historial.ts';
import { leerBuild } from '../src/nucleo/build.ts';
import { pideLaGuia, sirveA, usos } from '../src/nucleo/usos.ts';
import type { DatosDano } from '../src/nucleo/recomendar.ts';
import { BUILD, ejemplo, TEXTOS } from './ejemplo.ts';

const C = catalogo as unknown as Catalogo, D = { arbol, habilidades } as unknown as DatosDano;
const daga = (runa: string, huecos = '') => leerObjeto(`Item Class: Daggers\nRarity: Rare\nDaga de prueba\nMail Breaker\n--------\nPhysical Damage: 41-90\n${huecos ? `--------\nSockets: ${huecos}\n` : ''}--------\n${runa}`);
const nombres = (o: ReturnType<typeof daga>) => engarcesDe(C, o).puestas.map(x => x.runa?.en ?? null);

test('reconoce la runa por lo que da, en los dos idiomas', () => {
  assert.deepEqual(nombres(daga('16% increased Physical Damage (rune)')), ['Iron Rune']);
  assert.deepEqual(nombres(daga('Daño físico aumentado un 14% (runa)')), ['Lesser Iron Rune']);
  const casco = leerObjeto('Clase de objeto: Cascos\nRareza: Raro\nCasco de prueba\nX\n--------\nEvasión y escudo de energía aumentados un 14% (runa)');
  assert.deepEqual(engarcesDe(C, casco).puestas.map(x => x.runa?.en), ['Lesser Iron Rune']);
});
test('cuenta los huecos y separa dos runas que el juego suma', () => {
  const dos = engarcesDe(C, daga('32% increased Physical Damage (rune)', 'S S'));
  assert.equal(dos.huecos, 2); assert.equal(dos.vacios, 0); assert.deepEqual(dos.puestas.map(x => x.runa?.en), ['Iron Rune', 'Iron Rune']);
  assert.deepEqual([engarcesDe(C, daga('+1 to Strength', 'S S')).vacios, engarcesDe(C, daga('16% increased Physical Damage (rune)', 'S S')).vacios], [2, 1]);
});
test('una runa que no conoce se ve, pero sin inventar su nombre', () => assert.deepEqual(nombres(daga('777% increased Physical Damage (rune)')), [null]));
test('los huecos puestos a mano quedan en el texto de la pieza', () => {
  const o = conHuecos(daga('+1 to Strength'), 2);
  assert.equal(engarcesDe(C, leerObjeto(o.texto)).huecos, 2); assert.equal(engarcesDe(C, conHuecos(o, 0)).huecos, null);
  assert.ok(runasPara(C, C.bases.find(b => b.en === 'Mail Breaker')!).some(x => x.en === 'Iron Rune' && x.da[0] === '16% increased Physical Damage'));
});
const P = () => importarPersonaje(JSON.stringify(ejemplo()));
test('lo vendido deja de contar, se puede devolver y vuelve solo si lo lees otra vez', () => {
  const o = leerObjeto(TEXTOS.otroAmuleto!), { p, id } = guardarObjeto(P(), o), v = venderObjeto(p, id, ' 2 exaltados ');
  assert.equal(guardados(v).some(x => x.id === id), false); assert.equal(v.objetos[id]!.fuera?.precio, '2 exaltados');
  const ida = importarPersonaje(JSON.stringify(v)); assert.equal(ida.objetos[id]!.fuera?.como, 'vendido');
  assert.ok(guardados(devolverObjeto(v, id)).some(x => x.id === id));
  const otra = guardarObjeto(v, { ...o, donde: 'Alijo, pestaña B' }); assert.equal(otra.repetido, false); assert.equal(otra.id, id); assert.equal(otra.p.objetos[id]!.donde, 'Alijo, pestaña B');
});
test('lo puesto no se vende ni se quita, y quitar no cambia tu panel', () => {
  const p = P(), puesto = (Object.values(p.equipo) as string[])[0]!;
  assert.equal(venderObjeto(p, puesto, ''), p); assert.equal(quitarObjeto(p, puesto), p);
  const sin = { ...p, equipo: Object.fromEntries((Object.entries(p.equipo) as [string, string][]).filter(([, id]) => id !== puesto)) }, q = quitarObjeto(sin, puesto);
  assert.equal(guardados(q).some(x => x.id === puesto), false); assert.deepEqual(calcular(q), calcular(sin));
});
test('deshacer y rehacer vuelven justo a como estaba, y los ajustes no cambian', () => {
  const a = { ...estadoInicial(), personaje: P() }, b = { ...a, personaje: { ...a.personaje!, nivel: 60 } }, c = { ...b, personaje: { ...b.personaje!, nivel: 61 } };
  let h = apuntarPaso(apuntarPaso(historialVacio(), a, b, 'uno'), b, c, 'dos');
  const ahora = { ...c, ajustes: { ...c.ajustes, opacidad: 0.5 } }, atras = moverse(h, ahora, 'atras', 2)!;
  assert.equal(atras.e.personaje, a.personaje); assert.equal(atras.e.ajustes.opacidad, 0.5); assert.equal(atras.texto, 'uno');
  const alante = moverse(atras.h, atras.e, 'adelante', 2)!; assert.equal(alante.e.personaje, c.personaje); assert.equal(alante.texto, 'dos'); assert.equal(moverse(alante.h, alante.e, 'adelante'), null);
  h = apuntarPaso(atras.h, a, b, 'otro'); assert.equal(h.adelante.length, 0);
  assert.equal(apuntarPaso(h, b, { ...b, ajustes: ahora.ajustes }, 'ajuste'), h);
});
test('las teclas de la 0.13 pasan a las nuevas y se respeta la que cambiaste', () => {
  const con = (teclas: object) => { const e = estadoInicial(); return abrirEstado(JSON.stringify({ ...e, ajustes: { ...e.ajustes, teclas } })).ajustes.teclas; };
  const viejas = { valorar: 'F6', panel: 'F7', mover: 'F8', mercado: 'F9', siguiente: 'F10' };
  assert.deepEqual(con(viejas), TECLAS); assert.equal(con({ ...viejas, valorar: 'Ctrl+D' }).valorar, 'Ctrl+D');
  assert.deepEqual(con({ ...viejas, valorar: 'F7' }), TECLAS); assert.equal(con({ ...TECLAS, guardar: 'F4' }).guardar, 'F4');
});
test('explica los atributos con cifras y marca lo que busca la guía', () => {
  const e = leerBuild(BUILD, 'x.build'), us = usos(P(), e, D), d = us.find(u => u.clave === 'd')!;
  assert.match(d.da[0]!, /10 de destreza dan 60 de precisión/); assert.ok(us.find(u => u.clave === 's')!.da[0]!.includes('20 de vida'));
  const pide = pideLaGuia(e); assert.ok(pide.size > 0); const k = [...pide.keys()][0]!; assert.equal(sirveA(pide, k), true); assert.equal(sirveA(new Map(), 'hp'), false);
});
