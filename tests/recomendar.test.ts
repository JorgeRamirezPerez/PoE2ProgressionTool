import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { aguante, evaluar, tabla, type Datos } from '../src/nucleo/recomendar.ts';
import { bisDe, cambiosBis, CORTES, juntos, letraDe, medirEn, mejorGuardado, mejorHueco, pasos, tierDe, tiers } from '../src/nucleo/tiers.ts';
import { leerPrecios, leerRecomendados } from '../src/nucleo/alternativas.ts';
import { abrirEstado, estadoInicial } from '../src/nucleo/estado.ts';
import { calcular, guardarObjeto, INVENTADA, medir, quitarObjeto, sitioDe } from '../src/nucleo/personaje.ts';
import { dudasDe } from '../src/nucleo/dano.ts';
import { leerObjeto } from '../src/nucleo/objetos.ts';
import { leerBuild } from '../src/nucleo/build.ts';
import { ARBOL, BUILD, ejemplo, TEXTOS } from './ejemplo.ts';

const golpe = { nombre: 'Golpe', niveles: [1, 2], velocidad: 0, area: false, melee: true, proyectil: false, dosArmas: { dano: 0, velocidad: 0, emboscada: 0 }, porUso: false };
const arbol = structuredClone(ARBOL); arbol.nodos.gran!.s = ['20% increased Attack Damage']; arbol.nodos.gran!.n = 'Filo'; arbol.nodos.b1!.s = ['15% increased Evasion Rating']; arbol.nodos.b1!.n = 'Sombra';
const D: Datos = { catalogo: JSON.parse(readFileSync(new URL('../src/datos/catalogo.json', import.meta.url), 'utf8')), precios: null, arbol, habilidades: { fuente: '', commit: '', habilidades: { Golpe: golpe } } }, etapa = leerBuild(BUILD, 'x.build');
const p = () => { const q = ejemplo(); q.habilidades = [{ nombre: 'Golpe', nivel: 1, soportes: [] }]; q.gemas = { Golpe: { s: 33 } }; q.pasivas = { gran: 0 }; return q; };
const anillo = (...l: string[]) => leerObjeto(`Clase de objeto: Anillos\nRareza: Raro\nAro nuevo\nAmethyst Ring\n--------\n${l.join('\n')}\n`, 'nuevo');
const ver = (o: ReturnType<typeof anillo>, q = p()) => evaluar(q, etapa, 'ring1', o, D);

test('el cambio suma daño, aguante y cercanía a la guía', () => {
  const x = ver(anillo('+100 a la vida máxima', 'Agrega de 5 a 7 de daño físico a los ataques'));
  assert.ok(x.dano! > 0 && x.aguante > 0 && x.guia > 0); assert.ok(Math.abs(x.puntos - (x.dano! + x.aguante + x.guia)) < 0.11); assert.equal(x.cuando, 'ya');
});
test('la letra puntúa la pieza frente al BIS, con la tuya dentro de la misma lista', () => {
  for (const [n, x] of Object.entries(CORTES)) { assert.equal(letraDe(x), n); assert.notEqual(letraDe(x - 0.1), n); }
  const t = tierDe(p(), etapa, 'ring1', D);
  assert.equal(t.opciones[0], t.bis); assert.equal(t.bis!.pct, 100); assert.equal(t.opciones.filter(x => x.nivel === 'BIS').length, 1);
  assert.equal(t.mia!.id, 'anilloA'); assert.ok(t.opciones.includes(t.mia!)); assert.ok(['C', 'D'].includes(t.mia!.nivel!));
  assert.deepEqual(t.opciones.map(x => x.valor), t.opciones.map(x => x.valor).sort((a, b) => b - a));
  assert.ok(t.mientras!.pct! > t.mia!.pct!);
});
test('ponerse otra pieza no cambia la letra de las demás del hueco', () => {
  const q = p(), a = tierDe(q, etapa, 'ring1', D), b = tierDe({ ...q, equipo: { ...q.equipo, ring1: 'mejorAnillo' } }, etapa, 'ring1', D), letra = (t: typeof a, id: string) => t.opciones.find(x => x.id === id)!.nivel;
  assert.equal(b.mia!.id, 'mejorAnillo'); for (const id of ['mejorAnillo', 'otroAnillo', 'anilloA']) assert.equal(letra(a, id), letra(b, id));
});
test('si lo tuyo gana a todo lo que se puede conseguir, el BIS es lo tuyo', () => {
  const q = p(); q.objetos.top = { ...anillo('+400 a la vida máxima', 'Agrega de 50 a 70 de daño físico a los ataques'), id: 'top' }; q.equipo.ring1 = 'top';
  const t = tierDe(q, etapa, 'ring1', D); assert.equal(t.mia!.nivel, 'BIS'); assert.equal(t.bis, t.mia); assert.equal(t.mientras, null);
});
test('las armas se puntúan sin dejar la mano vacía', () => { const t = tierDe(p(), etapa, 'w2', D); assert.ok(t.mia!.partes.dano! > 0 && t.mia!.partes.dano! < 400); assert.ok(t.bis!.valor >= t.mia!.valor); });
test('sin piezas guardadas también hay BIS y opciones en cada hueco de la guía', () => {
  const q = p(); q.objetos = {}; q.equipo = {}; q.equipoPanel = {};
  const ts = tiers(q, etapa, D); assert.ok(ts.length > 3); for (const t of ts.filter(t => t.ranura !== 'boots')) { assert.equal(t.mia, null); assert.ok(t.bis, t.ranura); }
});
test('avisa del BIS nuevo solo al cambiar el nivel, la etapa o los datos', () => {
  const q = p(), a = bisDe(q, etapa, D); assert.deepEqual(cambiosBis(null, a), []);
  assert.equal(cambiosBis(a, bisDe({ ...q, equipo: { ...q.equipo, ring1: 'mejorAnillo' } }, etapa, D)), null);
  const c = cambiosBis(a, bisDe({ ...q, nivel: 65 }, etapa, D))!; assert.ok(c.length > 0);
  // Se conserva al guardar y abrir.
  const e = { ...estadoInicial(), personaje: q, bis: a, avisosBis: c }, f = abrirEstado(JSON.stringify(e)); assert.deepEqual(f.bis, a); assert.deepEqual(f.avisosBis, c);
  assert.equal(abrirEstado(JSON.stringify({ ...e, bis: 'x' })).bis, null);
});
test('una pieza que deja otra sin atributos lo avisa y no se propone mientras tanto', () => {
  const q = p(), t0 = calcular(q), w = q.equipo.w1!; q.objetos[w] = { ...q.objetos[w]!, req: { ...q.objetos[w]!.req, d: t0.d } };
  const o = q.objetos[q.equipo.ring1!]!; q.objetos[o.id] = { ...o, stats: { ...o.stats, d: 5 } }; q.objetos[w]!.req.d = calcular(q).d;
  const t = tierDe(q, etapa, 'ring1', D), sin = t.opciones.find(x => x.de === 'catalogo' && !x.objeto.stats.d)!;
  assert.match(sin.rompe[0]!, /de destreza para /); assert.equal(t.mia!.rompe.length, 0); assert.equal(t.mientras?.rompe.length ?? 0, 0);
});
test('la guía que pide más de lo posible es un ideal, no el BIS, y las recomendadas traen su fuente', () => {
  const REC = leerRecomendados(readFileSync(new URL('../src/datos/recomendados.json', import.meta.url), 'utf8'))!; assert.ok(REC);
  const t = tierDe(p(), etapa, 'gloves', { ...D, recomendados: REC }); assert.ok(t.futuro.every(f => f.nivel == null || f.nivel > p().nivel)); assert.ok(t.opciones.every(x => x.de !== 'catalogo' || x.alternativa!.desde != null && x.alternativa!.desde <= p().nivel));
  for (const y of ['', '{}', JSON.stringify({ ...REC, piezas: [{ ...REC.piezas[0], url: 'javascript:x' }] })]) assert.equal(leerRecomendados(y), null);
});
test('los precios que llegan de fuera se comprueban', () => {
  const x = { fecha: '2027-01-02T00:00:00Z', fuente: 'x', divinoEnExaltados: 1, valores: { 'A|B': { texto: '1', exaltados: 1, anuncios: 2 } } };
  assert.deepEqual(leerPrecios(JSON.stringify(x)), x); for (const y of ['', '{}', 'null', JSON.stringify({ ...x, fecha: 'ayer' }), JSON.stringify({ ...x, valores: { a: 1 } })]) assert.equal(leerPrecios(y), null);
});
test('el aguante cuenta vida, escudo y resistencias, con tope de 75 %', () => {
  const t = calcular(p()); assert.ok(Math.abs(aguante({ ...t, hp: 900, es: 100, f: 50, c: 50, l: 50 }) - 2000) < 1e-6);
  assert.equal(aguante({ ...t, f: 75, c: 75, l: 75 }), aguante({ ...t, f: 99, c: 80, l: 75 }));
});
test('cada motivo dice por qué sirve y con qué se combina', () => {
  const m = ver(anillo('Agrega de 5 a 7 de daño físico a los ataques', '+10 a la fuerza', '+20% a la resistencia al rayo')).motivos, de = (k: string) => m.find(x => x.clave.startsWith(k))!;
  assert.ok(de('plano').dano! > 0); assert.ok(de('plano').con.some(c => c.tipo === 'pasiva' && c.nombre === 'Filo')); assert.ok(de('plano').con.some(c => c.nombre === 'Viper Strike' && c.tipo === 'guia'));
  assert.match(de('s').porque, /llegas a lo que pide Golpe/); assert.equal(de('s').uso, 'mucho');
  assert.match(de('l').porque, /de recibir 108 a 88/);
  // Perder maná también sale, como pérdida.
  assert.equal(de('m').bueno, false);
});
test('lo que no aprovecha la build se dice', () => {
  const x = ver(anillo('+5 a la destreza', 'Velocidad de lanzamiento de hechizos aumentada un 20%')); assert.equal(x.motivos.find(m => m.clave === 'd')!.uso, 'algo');
  const q = p(); q.gemas = {}; assert.equal(ver(anillo('+10 a la fuerza'), q).motivos.find(m => m.clave === 's')!.uso, 'nada');
});
test('un dato desconocido no baja la nota: se avisa', () => {
  const x = ver(anillo('+100 a la vida máxima', 'No tienes bonificación de daño crítico')); assert.equal(x.dano, null); assert.ok(x.incompleta); assert.match(x.sinDatos.join(), /No sé calcular el daño/); assert.ok(Math.abs(x.puntos - x.aguante - x.guia) < 0.11);
});
test('si rompe un requisito, queda para más adelante y dice cuál', () => {
  const q = p(), x = evaluar(q, etapa, 'helm', leerObjeto('Clase de objeto: Cascos\nRareza: Raro\nGorro\nTribal Mask\n--------\nRequiere: Nivel 30, 90 Des\n--------\n+80 a la vida máxima\n', 'gorro'), D);
  assert.equal(x.cuando, 'futuro'); assert.match(x.bloqueos.join(), /Gorro pide 90 de destreza/);
});
test('el alijo: elige el hueco donde más mejora y no puntúa lo que no es de la build', () => {
  const q = p(), x = mejorHueco(q, etapa, q.objetos.mejorAnillo!, D)!; assert.ok(['ring1', 'ring2'].includes(x.ranura)); assert.ok(x.mejora); assert.ok(x.x.pct! > x.mia!.pct!);
  assert.equal(mejorHueco(q, etapa, leerObjeto('Clase de objeto: Arcos\nRareza: Normal\nCrude Bow\n--------\nDaño físico: 6-9\nAtaques por segundo: 1.20\n', 'arco'), D), null);
  // Un objeto recién copiado, aún sin guardar.
  assert.ok(mejorHueco(q, etapa, { ...anillo('+90 a la vida máxima'), id: '' }, D)!.x.pct! > 0);
});
test('guardar y quitar del alijo sin perder lo que usan las mediciones', () => {
  const g = guardarObjeto(p(), { ...anillo('+10 a la vida máxima'), donde: 'Alijo, pestaña Joyas' }); assert.equal(g.p.objetos[g.id]!.donde, 'Alijo, pestaña Joyas'); assert.ok(guardarObjeto(g.p, anillo('+10 a la vida máxima')).repetido);
  assert.ok(!(g.id in quitarObjeto(g.p, g.id).objetos));
  const q = medir({ ...g.p, equipo: { ...g.p.equipo, ring1: g.id } }, g.p.panel, 'Golpe', 100, '', '2027-01-01'); assert.ok(g.id in quitarObjeto({ ...q, equipo: ejemplo().equipo }, g.id).objetos);
});
test('la tabla trae todo, también lo que no cambia', () => {
  const gs = tabla(p(), 'ring1', anillo('+100 a la vida máxima'), D), f = gs.flatMap(g => g.filas), de = (k: string) => f.find(x => x.clave === k)!;
  assert.deepEqual([de('hp').antes, de('hp').despues], [700, 800]); assert.equal(de('f').antes, de('f').despues); assert.ok(de('dps').antes > 0); assert.ok(de('aguante').despues > de('aguante').antes);
});
test('los efectos que no se saben medir se enseñan, al ganarlos y al perderlos', () => {
  const q = p(); assert.match(ver(anillo('Un efecto raro que la app no conoce'), q).ganas.join(), /efecto raro/); assert.match(ver(anillo('+10 a la vida máxima'), q).pierdes.join(), /algo especial/);
});
test('el daño elemental propio del arma no cuenta como duda', () => assert.deepEqual(dudasDe(ejemplo().objetos.der!), []));
test('lo que aporta una propiedad es la pieza con ella menos la pieza sin ella', () => {
  const m = medirEn(p(), etapa, 'ring1', D), sin = leerObjeto(TEXTOS.mejorAnillo!.replace(/\+70\(60-79\) a la vida máxima/, '+5 a la precisión')), con = leerObjeto(TEXTOS.mejorAnillo!);
  assert.ok(m(con).partes.aguante > m(sin).partes.aguante); assert.equal(m(con).partes.dano, m(sin).partes.dano);
});
test('varias piezas juntas se miden a la vez, no sumadas', () => {
  const q = p(), a = q.objetos.mejorAnillo!, b = q.objetos.otroAnillo!, dos = juntos(q, [['ring1', a], ['ring2', b]], D), equipo = { ...q.equipo, ring1: a.id, ring2: b.id };
  assert.deepEqual(dos.equipo, equipo); assert.equal(dos.aguante, Math.round(1000 * (aguante(calcular(q, equipo)) / aguante(calcular(q)) - 1)) / 10);
});
test('lo mejor guardado no empeora el daño ni el aguante, ni rompe requisitos', () => {
  const m = mejorGuardado(p(), D); assert.ok(m.aguantar); for (const c of [m.aguantar, m.pegar]) if (c) { assert.ok(c.dano! >= 0 && c.aguante >= 0 && !c.rompe.length); assert.equal(new Set(c.piezas.map(x => x.objeto.id)).size, c.piezas.length); }
});
test('una pieza escrita para comparar no cuenta como guardada', () => {
  const q = p(); for (const k of ['mejorAnillo', 'otroAnillo']) q.objetos[k] = { ...q.objetos[k]!, donde: INVENTADA };
  const t = tierDe(q, etapa, 'ring1', D); assert.ok(t.opciones.some(x => x.id === 'mejorAnillo')); assert.ok(!pasos(t).some(x => x.x.objeto.donde === INVENTADA)); assert.notEqual(t.bis!.objeto.donde, INVENTADA);
  const m = mejorGuardado(q, D); for (const c of [m.aguantar, m.pegar]) assert.ok(!c?.piezas.some(x => x.objeto.donde === INVENTADA));
});
test('la pestaña sale de donde se leyó el objeto', () => assert.deepEqual(['Alijo, pestaña Joyas', 'Alijo · pestaña Único (captura 18:35:43)', 'Alijo · Equipo · 13', 'Inventario · casco', 'Alijo', INVENTADA].map(donde => sitioDe({ ...ejemplo().objetos.casco!, donde })), ['Joyas', 'Único', 'Equipo', 'Inventario', '', 'Para comparar']));
test('el camino de un hueco va de lo que ya tienes al BIS, siempre a mejor', () => {
  for (const r of ['ring1', 'amulet', 'gloves', 'w1'] as const) {
    const t = tierDe(p(), etapa, r, D), xs = pasos(t); let de = t.mia?.pct ?? 0;
    assert.equal(xs.at(-1)!.que, 'bis'); assert.ok(xs.filter(x => x.que !== 'bis').every(x => !x.x.rompe.length && x.x.alternativa?.facilidad !== 3));
    for (const x of xs) { assert.ok(x.x.pct! > de, r); de = x.x.pct!; }
  }
});
