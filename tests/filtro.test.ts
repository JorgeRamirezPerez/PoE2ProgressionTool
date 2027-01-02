import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { leerBuild } from '../src/nucleo/build.ts';
import { baseDe, type Base, type Catalogo } from '../src/nucleo/catalogo.ts';
import { abrirFiltro, anotar, comprobarFiltro, decide, filtroInicial, FIRMA, hacerFiltro, leerFiltro, montarFiltro, origenDe, planDe, propuestas, reglas, type Caido } from '../src/nucleo/filtro.ts';
import { leerObjeto } from '../src/nucleo/objetos.ts';
import { ARCHIVO, buscarNeverSink, escribirFiltro, leerMio } from '../src/principal/filtros.ts';
import { BUILD, ejemplo, NEVERSINK, TEXTOS } from './ejemplo.ts';

const base = (en: string, es: string, tipo: string, cae: number, props = {}): Base => ({ id: en, en, es, tipo, tipoEs: null, clase: 'other', nivel: cae, cae, req: { s: null, d: null, i: null }, props, implicitos: [], implicitosEs: [], etiquetas: [], grupo: 0, arte: null });
const C = { bases: [base('Obsidian Dagger', 'Daga de obsidiana', 'Daggers', 33), base('Glass Shank', 'Navaja de vidrio', 'Daggers', 1), base('Tribal Mask', 'Máscara tribal', 'Helmets', 33, { ev: 87, es: 30 }), base('Iron Crown', 'Corona', 'Helmets', 35, { ar: 90 }), base('Crude Bow', 'Arco tosco', 'Bows', 1), base('Topaz Ring', 'Anillo de topacio', 'Rings', 16), base('Amethyst Ring', 'Anillo de amatista', 'Rings', 20)], unicos: [] } as unknown as Catalogo;
const p = ejemplo(), etapas = [leerBuild(BUILD)];
const caido = (Class: string, BaseType: string, DropLevel: number, Rarity: string, x: Caido = {}): Caido => ({ Class, BaseType, DropLevel, Rarity, AreaLevel: 49, ItemLevel: 49, Quality: 0, Sockets: 0, UnidentifiedItemTier: 0, Corrupted: false, Mirrored: false, BaseArmour: 0, BaseEvasion: 0, BaseEnergyShield: 0, ...x });
const regla = (bs: ReturnType<typeof leerFiltro>, o: Caido) => { const b = decide(bs, o); return `${b?.ver ? 'ver' : 'ocultar'} ${b?.etiqueta.split(' ')[1]?.replace('$tier->', '')}`; };

test('pone las reglas después de las de valor y conserva licencia y base', () => {
  const t = hacerFiltro(NEVERSINK, p, etapas, filtroInicial(), C), bs = leerFiltro(t);
  assert.ok(t.startsWith(FIRMA)); assert.match(t, /Copyright \(c\) 2026 NeverSink/); assert.doesNotMatch(t, /#Online Item Filter/);
  for (const l of NEVERSINK.split('\n').slice(NEVERSINK.split('\n').findIndex(x => x.startsWith('#====')))) assert.ok(t.includes(l));
  assert.equal(regla(bs, caido('Bows', 'Crude Bow', 1, 'Normal')), 'ocultar armas-ajenas');
  assert.equal(regla(bs, caido('Bows', 'Crude Bow', 1, 'Rare')), 'ver raras-ajenas');
  assert.equal(regla(bs, caido('Daggers', 'Obsidian Dagger', 33, 'Rare')), 'ver armas');
  assert.equal(regla(bs, caido('Daggers', 'Obsidian Dagger', 33, 'Normal')), 'ver normal');
  assert.equal(regla(bs, caido('Daggers', 'Glass Shank', 1, 'Magic')), 'ocultar base-vieja-40');
  assert.equal(regla(bs, caido('Helmets', 'Tribal Mask', 33, 'Rare', { BaseEvasion: 87, BaseEnergyShield: 30 })), 'ver helmets-011');
  assert.equal(regla(bs, caido('Helmets', 'Iron Crown', 35, 'Rare', { BaseArmour: 90 })), 'ver raros');
});
test('lo que puede valer sigue decidiéndolo NeverSink', () => {
  const bs = leerFiltro(hacerFiltro(NEVERSINK, p, etapas, filtroInicial(), C)), arco = (r: string, x: Caido) => regla(bs, caido('Bows', 'Crude Bow', 1, r, x));
  assert.equal(arco('Unique', {}), 'ver unicos'); assert.equal(arco('Normal', { Quality: 20 }), 'ver calidad'); assert.equal(arco('Normal', { Sockets: 1 }), 'ver normal');
  assert.equal(arco('Rare', { UnidentifiedItemTier: 4 }), 'ver raros'); assert.equal(arco('Normal', { AreaLevel: 70 }), 'ver normal');
});
test('no escribe nada si NeverSink cambia o si una regla tapa algo de valor', () => {
  const mias = reglas(planDe(p, etapas, C), filtroInicial(), C);
  assert.throws(() => montarFiltro(NEVERSINK.replace('[[3600]]', '[[3650]]'), mias), /estructura/);
  assert.throws(() => montarFiltro(NEVERSINK.replaceAll('"Bows"', '"Arcos"'), mias), /no conoce la clase Bows/);
  // Una regla de valor nueva puesta después de las nuestras.
  const otro = NEVERSINK.replace('Show # $type->leveling->normal ', 'Show # $type->tesoro $tier->arcos\n\tClass == "Bows"\n\tRarity Normal\n\nShow # $type->leveling->normal ');
  assert.notEqual(otro, NEVERSINK); assert.throws(() => hacerFiltro(otro, p, etapas, filtroInicial(), C), /comprobación ha fallado con Crude Bow/);
  assert.ok(comprobarFiltro(NEVERSINK, montarFiltro(NEVERSINK, mias), C).ocultos > 0);
});
test('sin armas conocidas no oculta ninguna clase', () => {
  const vacio = { ...p, equipo: {} }, t = reglas(planDe(vacio, [], C), filtroInicial(), C);
  assert.doesNotMatch(t, /ajenas|Class ==\s*$/m); hacerFiltro(NEVERSINK, vacio, [], filtroInicial(), C);
});
test('apagarlo todo deja el filtro igual que NeverSink', () => {
  const f = { ...filtroInicial(), resaltar: false, atenuar: false, ocultar: false };
  assert.equal(leerFiltro(hacerFiltro(NEVERSINK, p, etapas, f, C)).length, leerFiltro(NEVERSINK).length);
});
test('aprende de objetos distintos y solo propone si ninguno sirvió', () => {
  const anillo = (n: number) => leerObjeto(TEXTOS.otroAnillo!.replace('+6%', `+${n}%`)); let f = filtroInicial();
  for (const n of [1, 1, 2]) f = anotar(f, C, anillo(n), 'no-mejora');
  assert.equal(propuestas(f, C).length, 0, 'repetir el mismo objeto no cuenta');
  f = anotar(f, C, anillo(3), 'no-mejora');
  assert.deepEqual(propuestas(f, C).map(x => [x.clave, x.veces]), [['Amethyst Ring|rare', 3]]);
  assert.equal(propuestas(anotar(f, C, anillo(4), 'mejora'), C).length, 0);
  assert.equal(propuestas({ ...f, rechazados: ['Amethyst Ring|rare'] }, C).length, 0);
  const g = { ...f, aceptados: ['Amethyst Ring|rare'] }; assert.equal(propuestas(g, C).length, 0);
  assert.equal(regla(leerFiltro(hacerFiltro(NEVERSINK, p, etapas, g, C)), caido('Rings', 'Amethyst Ring', 20, 'Rare')), 'ver aprendido-rare');
});
test('no apunta únicos ni lo que no se entiende, y saca la base del nombre', () => {
  const f = filtroInicial();
  assert.equal(anotar(f, C, leerObjeto(TEXTOS.guantes!), 'no-mejora'), f);
  assert.equal(anotar(f, C, leerObjeto('hola'), 'revisar'), f);
  assert.equal(baseDe(C, leerObjeto(TEXTOS.mejorAnillo!.replace('Anillo de topacio', 'Anillo de topacio corpulento')))?.en, 'Topaz Ring');
});
test('lo guardado se lee con cuidado', () => {
  assert.deepEqual(abrirFiltro(undefined), filtroInicial());
  const f = abrirFiltro({ ocultar: false, aceptados: ['Topaz Ring|rare', 'x"\nShow|rare', 7], vistos: { 'Topaz Ring|magic': { ids: ['a', 3], no: -1, si: 2 }, malo: {} } });
  assert.deepEqual(f, { ...filtroInicial(), ocultar: false, aceptados: ['Topaz Ring|rare'], vistos: { 'Topaz Ring|magic': { ids: ['a'], no: 0, si: 2 } } });
});
test('en la carpeta del juego solo escribe su archivo', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'filtro-'));
  try {
    assert.equal(await buscarNeverSink(path.join(dir, 'no-existe')), null);
    await mkdir(path.join(dir, 'OnlineFilters')); await writeFile(path.join(dir, 'OnlineFilters', 'abc'), NEVERSINK); await writeFile(path.join(dir, 'otro.filter'), 'Show\n');
    const hay = await buscarNeverSink(dir); assert.deepEqual(hay?.origen, { version: '1.0.3b', tipo: '2-SEMI-STRICT', fecha: '2027-01-01T13:23:58Z' });
    assert.equal(await leerMio(dir), null);
    const t = hacerFiltro(hay!.texto, p, etapas, filtroInicial(), C);
    await escribirFiltro(dir, t); await escribirFiltro(dir, t);
    assert.equal(origenDe(t), null, 'el suyo no se toma por uno de NeverSink'); assert.equal((await leerMio(dir))?.mio, true);
    assert.equal(await readFile(path.join(dir, 'OnlineFilters', 'abc'), 'utf8'), NEVERSINK); assert.deepEqual((await readdir(dir)).sort(), ['OnlineFilters', ARCHIVO, 'otro.filter'].sort());
    await writeFile(path.join(dir, ARCHIVO), 'Show\n'); await assert.rejects(escribirFiltro(dir, t), /no ha hecho la app/);
    assert.equal(await readFile(path.join(dir, ARCHIVO), 'utf8'), 'Show\n'); assert.ok(!existsSync(path.join(dir, `${ARCHIVO}.tmp`)));
    await assert.rejects(escribirFiltro(dir, 'Show\n'), /firma/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
