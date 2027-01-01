import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aguante, CORTES, evaluar, juntos, mejorHueco, nivelDe, tabla, type DatosDano } from '../src/nucleo/recomendar.ts';
import { calcular, guardarObjeto, medir, quitarObjeto } from '../src/nucleo/personaje.ts';
import { dudasDe } from '../src/nucleo/dano.ts';
import { leerObjeto } from '../src/nucleo/objetos.ts';
import { leerBuild } from '../src/nucleo/build.ts';
import { ARBOL, BUILD, ejemplo } from './ejemplo.ts';

const golpe = { nombre: 'Golpe', niveles: [1, 2], velocidad: 0, area: false, melee: true, proyectil: false, dosArmas: { dano: 0, velocidad: 0, emboscada: 0 }, porUso: false };
const arbol = structuredClone(ARBOL); arbol.nodos.gran!.s = ['20% increased Attack Damage']; arbol.nodos.gran!.n = 'Filo'; arbol.nodos.b1!.s = ['15% increased Evasion Rating']; arbol.nodos.b1!.n = 'Sombra';
const D: DatosDano = { arbol, habilidades: { fuente: '', commit: '', habilidades: { Golpe: golpe } } }, etapa = leerBuild(BUILD, 'x.build');
const p = () => { const q = ejemplo(); q.habilidades = [{ nombre: 'Golpe', nivel: 1, soportes: [] }]; q.gemas = { Golpe: { s: 33 } }; q.pasivas = { gran: 0 }; return q; };
const anillo = (...l: string[]) => leerObjeto(`Clase de objeto: Anillos\nRareza: Raro\nAro nuevo\nAmethyst Ring\n--------\n${l.join('\n')}\n`, 'nuevo');
const ver = (o: ReturnType<typeof anillo>, q = p()) => evaluar(q, etapa, 'ring1', o, D);

test('los niveles salen de los puntos y los puntos de sus tres partes', () => {
  for (const [n, x] of Object.entries(CORTES)) { assert.equal(nivelDe(x), n); assert.notEqual(nivelDe(x - 0.1), n); }
  assert.equal(nivelDe(-20), 'D');
  const x = ver(anillo('+100 a la vida máxima', 'Agrega de 5 a 7 de daño físico a los ataques'));
  assert.ok(x.dano! > 0 && x.aguante > 0 && x.guia > 0); assert.ok(Math.abs(x.puntos - (x.dano! + x.aguante + x.guia)) < 0.11); assert.equal(x.cuando, 'ya');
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
  assert.deepEqual(juntos(q, [{ id: 'gorro', ranura: 'helm', titulo: 'Gorro', objeto: leerObjeto('Clase de objeto: Cascos\nRareza: Raro\nGorro\nTribal Mask\n--------\nRequiere: Nivel 30, 90 Des\n--------\n+80 a la vida máxima\n', 'gorro') }], D)!.fuera, ['Gorro']);
});
test('el alijo: elige el mejor hueco y no puntúa lo que no es de la build', () => {
  const q = p(); assert.ok(['ring1', 'ring2'].includes(mejorHueco(q, etapa, q.objetos.mejorAnillo!, D)!.ranura));
  assert.equal(mejorHueco(q, etapa, leerObjeto('Clase de objeto: Arcos\nRareza: Normal\nCrude Bow\n--------\nDaño físico: 6-9\nAtaques por segundo: 1.20\n', 'arco'), D), null);
  // Al cambiar lo que llevas, la nota se vuelve a calcular.
  const antes = mejorHueco(q, etapa, q.objetos.mejorAnillo!, D)!.nota.puntos, r = { ...q, equipo: { ...q.equipo, ring1: 'otroAnillo', ring2: 'otroAnillo' } }; assert.notEqual(mejorHueco(r, etapa, q.objetos.mejorAnillo!, D)!.nota.puntos, antes);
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
