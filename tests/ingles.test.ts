// El juego del jugador está en inglés y copia con Ctrl+Alt+C: lectura del formato avanzado, nombres y mercado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { leerObjeto } from '../src/nucleo/objetos.ts';
import { ambos, lineaEnIngles, nombrar, type Catalogo } from '../src/nucleo/catalogo.ts';
import { comoEste } from '../src/nucleo/buscador.ts';
import { abrirEstado, estadoInicial } from '../src/nucleo/estado.ts';
import { analizar, type DatosHabilidades } from '../src/nucleo/dano.ts';
import type { DatosArbol } from '../src/nucleo/arbol.ts';
import { ejemplo } from './ejemplo.ts';

const json = (f: string) => JSON.parse(readFileSync(new URL(`../src/datos/${f}.json`, import.meta.url), 'utf8')) as unknown;
const C = json('catalogo') as Catalogo;
const AVANZADO = `Item Class: Rings
Rarity: Rare
Test Loop
Ruby Ring
--------
Requires: Level 48
--------
Item Level: 60
--------
{ Implicit Modifier — Elemental, Fire, Resistance }
+25(20-30)% to Fire Resistance (implicit)
--------
{ Prefix Modifier "Rotund" (Tier: 5) — Life }
+72(70-84) to maximum Life
{ Suffix Modifier "of the Kiln" (Tier: 4) — Elemental, Cold, Resistance }
+27(26-30)% to Cold Resistance`;

test('lee el texto avanzado en inglés, con grados y sin contar los rangos', () => {
  const o = nombrar(C, leerObjeto(AVANZADO));
  assert.deepEqual([o.clase, o.rareza, o.nombre, o.base, o.ilvl, o.req.lvl], ['ring', 'rare', 'Test Loop', 'Ruby Ring', 60, 48]);
  assert.deepEqual([o.stats.f, o.stats.hp, o.stats.c], [25, 72, 27]); assert.deepEqual(o.sinLeer, []);
  assert.deepEqual(o.mods.map(m => [m.tipo, m.grado]), [['implícito', null], ['prefijo', 5], ['sufijo', 4]]);
});
test('pone en inglés lo copiado en español, y una segunda vez no cambia nada', () => {
  assert.equal(lineaEnIngles(C, '+72(70-84) a la vida máxima'), '+72 to maximum Life'); assert.equal(lineaEnIngles(C, 'Algo que no existe 3'), 'Algo que no existe 3');
  const o = nombrar(C, leerObjeto('Clase de objeto: Anillos\nRareza: Mágico\nAnillo de rubí corpulento\n--------\nNivel de objeto: 40\n--------\n+72 a la vida máxima'));
  assert.deepEqual([o.nombre, o.base, o.mods[0]!.texto, o.stats.hp], ['Ruby Ring (Anillo de rubí corpulento)', 'Ruby Ring', '+72 to maximum Life', 72]);
  assert.deepEqual(nombrar(C, o), o); assert.equal(ambos('Rings', 'Anillos'), 'Rings (Anillos)'); assert.equal(ambos('Rings', null), 'Rings');
});
test('prepara la búsqueda de un objeto copiado', () => {
  const x = comoEste(C, nombrar(C, leerObjeto(AVANZADO)), 49)!;
  assert.equal(x.ancha!.categoria, 'accessory.ring'); assert.ok(x.busqueda.base); assert.equal(x.busqueda.afijos!.length, 2); assert.equal(x.pide.length, 2); assert.match(x.pide[0]!, /to maximum Life \(\d+ o más\)$/);
  assert.equal(comoEste(C, leerObjeto('hola'), 49), null);
  const u = C.unicos.find(y => y.obtenible)!, o = nombrar(C, leerObjeto(`Item Class: ${C.bases.find(b => b.en === u.base)!.tipo}\nRarity: Unique\n${u.en}\n${u.base}`));
  assert.equal(comoEste(C, o, 49)!.busqueda.unico!.en, u.en);
});
test('los ajustes de la 0.12 pasan a los dos paneles', () => {
  const viejo = JSON.parse(JSON.stringify(estadoInicial())) as { ajustes: Record<string, unknown> }; delete viejo.ajustes.paneles;
  Object.assign(viejo.ajustes, { panelVisible: false, panelPos: { x: 5, y: 6 }, segundos: 12, teclas: { valorar: 'F6', panel: 'F7', mover: 'F8' } });
  const a = abrirEstado(JSON.stringify(viejo)).ajustes;
  assert.deepEqual(a.paneles, { objeto: { visible: false, pos: null }, siguiente: { visible: false, pos: { x: 5, y: 6 } } }); assert.equal(a.segundos, 0); assert.deepEqual([a.teclas.mercado, a.teclas.siguiente], ['F9', 'F10']);
  assert.deepEqual(abrirEstado(JSON.stringify({ ...estadoInicial(), ajustes: { ...a, segundos: 20 } })).ajustes.segundos, 20);
});
test('Brutality II suma un 30 % de daño físico extra y quita la mitad del elemental', () => {
  const p = ejemplo() as unknown as import('../src/nucleo/personaje.ts').Personaje, arbol = json('arbol') as DatosArbol, hab = json('habilidades') as DatosHabilidades;
  const con = (soportes: string[]) => analizar({ ...p, habilidades: [{ nombre: 'Dagger Stab', nivel: 12, soportes }] }, 'Dagger Stab', arbol, hab);
  const a = con([]), b = con(['Brutality II', 'Magnified Area I']);
  if (typeof a === 'string' || typeof b === 'string') { assert.equal(a, b); return; }
  a.calculo.golpes.forEach((g, i) => { const h = b.calculo.golpes[i]!, base = Object.values(g.plano).reduce((x, y) => x + y, 0), fis = (base * 0.3) * g.multiplicador * (1 + g.aumento.fisico / 100);
    assert.ok(Math.abs(h.porTipo.fisico - g.porTipo.fisico - fis) < 1e-6); assert.ok(Math.abs(h.porTipo.fuego - g.porTipo.fuego / 2) < 1e-6); });
  assert.ok(b.grupos.soporte > 0); assert.equal(a.grupos.soporte, 0);
});
