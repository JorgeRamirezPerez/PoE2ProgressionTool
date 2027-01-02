import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analizar, COMO_EL_JUEGO, dudasDe, efectosDe, estimar, type Dano, type DatosHabilidades } from '../src/nucleo/dano.ts';
import { completar, conPieza, importarPersonaje, medir } from '../src/nucleo/personaje.ts';
import { leerObjeto } from '../src/nucleo/objetos.ts';
import { buscarBase, montar, type Catalogo } from '../src/nucleo/catalogo.ts';
import { traducir } from '../src/nucleo/traducir.ts';
import { ARBOL, ejemplo } from './ejemplo.ts';

const ficha = (x = {}) => ({ nombre: 'Golpe', niveles: [1, 2], velocidad: 0, area: false, melee: true, proyectil: false, dosArmas: { dano: 0, velocidad: 0, emboscada: 0 }, porUso: false, ...x });
const H: DatosHabilidades = { fuente: '', commit: '', habilidades: { Golpe: ficha(), Rajar: ficha({ nombre: 'Rajar', porUso: true, dosArmas: { dano: -30, velocidad: 0, emboscada: 0 } }) } };
const con = (...s: string[]) => { const a = structuredClone(ARBOL); a.nodos.a1!.s = s; a.clases.Shadow!.cambios = {}; return a; };
const p = () => { const q = ejemplo(); q.habilidades = [{ nombre: 'Golpe', nivel: 1, soportes: [] }, { nombre: 'Rajar', nivel: 1, soportes: [] }]; q.pasivas = { a1: 0 }; return q; };
const ver = (q = p(), arbol = con(), hab = 'Golpe', op = COMO_EL_JUEGO) => { const d = analizar(q, hab, arbol, H, op); assert.ok(typeof d !== 'string', String(d)); return d as Dano; };
const cerca = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.01, `${a} en vez de ${b}`);

test('daño a mano: dos armas que se alternan, físico añadido, aumento y crítico', () => {
  // Izquierda 60 y derecha 30 + 10 de fuego, 2 añadidos por un anillo, 20 % de aumento, crítico 15 % con +100 %.
  const c = ver().calculo;
  cerca(c.golpes[0]!.medio, 62 * 1.2 * 1.15); cerca(c.golpes[1]!.medio, 42 * 1.2 * 1.15);
  cerca(c.velocidad, 1.5); cerca(c.total, 52 * 1.2 * 1.15 * 1.5);
});
test('las pasivas suman entre sí y con las piezas, y lo condicional solo cuenta en su situación', () => {
  cerca(ver(p(), con('30% increased Attack Damage')).calculo.total, 52 * 1.5 * 1.15 * 1.5);
  const a = con('50% increased Damage with Ambushing Skills', '15% more Damage against Rare and Unique enemies');
  cerca(ver(p(), a).calculo.total, 52 * 1.2 * 1.15 * 1.5);
  cerca(ver(p(), a, 'Golpe', { set: 1, situaciones: ['emboscada', 'unico'] }).calculo.total, 52 * 1.7 * 1.15 * 1.15 * 1.5);
});
test('una pasiva del set II no cuenta en el set I', () => { const q = p(); q.pasivas = { a1: 2 }; const a = con('30% increased Attack Damage'); assert.equal(ver(q, a).grupos.pasiva, 0); assert.ok(ver(q, a, 'Golpe', { set: 2, situaciones: [] }).grupos.pasiva > 0); });
test('daño extra, velocidad y crítico del árbol', () => {
  cerca(ver(p(), con('Gain 10% of Damage as Extra Lightning Damage')).calculo.total, 52 * 1.1 * 1.2 * 1.15 * 1.5);
  cerca(ver(p(), con('8% increased Skill Speed', '100% increased Critical Hit Chance', '50% increased Critical Damage Bonus')).calculo.total, 52 * 1.2 * (1 + 0.3 * 1.5) * 1.5 * 1.08);
});
test('una habilidad por uso no multiplica por la velocidad y aplica su regla de dos armas', () => cerca(ver(p(), con(), 'Rajar').calculo.total, 52 * 0.7 * 1.2 * 1.15));
test('lo que el cálculo no explica se aplica igual a otra pieza', () => {
  const a = con(), base = ver().calculo.total, q = medir(p(), p().panel, 'Golpe', base * 1.5, '', '2027-01-01');
  cerca(ver(q).factor!, 1.5); cerca(estimar(q, q.equipo, 'Golpe', a, H)!, base * 1.5);
  const sin = conPieza(q.equipo, 'ring2', 'otroAnillo'); cerca(estimar(q, sin, 'Golpe', a, H)!, 50 * 1.2 * 1.15 * 1.5 * 1.5);
  // La medición recuerda el equipo y las pasivas de aquel momento, también al guardar y abrir.
  const r = importarPersonaje(JSON.stringify({ ...q, equipo: sin, pasivas: {} })); cerca(ver(r).factor!, 1.5);
});
test('sin arma o sin ficha de la habilidad lo dice', () => { const q = p(); q.equipo = {}; assert.equal(analizar(q, 'Golpe', con(), H), 'sin-arma'); assert.equal(analizar(p(), 'Nada', con(), H), 'sin-ficha'); });
test('no confunde el daño de espinas ni el recibido, y avisa de lo que no sabe contar', () => {
  assert.equal(efectosDe('De 1 a 4 de daño físico de las espinas'), null);
  const o = leerObjeto('Item Class: Amulets\nRarity: Unique\nCosa\nAzure Amulet\n--------\n+30 to maximum Life\n150% increased Critical Hit Chance\nYou have no Critical Damage Bonus');
  assert.deepEqual(dudasDe(o), ['You have no Critical Damage Bonus']);
});
test('el perfil completa lo que falta sin pisar lo del jugador', () => {
  const perfil = medir(p(), p().panel, 'Golpe', 100, '', 'x'), q = p(); q.pasivas = {};
  const r = completar(q, perfil); assert.deepEqual(r.pasivas, { a1: 0 }); assert.equal(r.mediciones.length, 1);
  assert.equal(completar(r, perfil), r); assert.equal(completar({ ...q, nombre: 'Otra persona' }, perfil).mediciones.length, 0);
  // La primera vez se suman a las que marcó a mano. Después, lo que cambie se respeta hasta que llegue otro perfil.
  const suya = completar({ ...medir(q, q.panel, 'Golpe', 200, '', 'y'), pasivas: { a2: 1 } }, perfil); assert.deepEqual(suya.pasivas, { a1: 0, a2: 1 }); assert.deepEqual(suya.mediciones.map(m => m.dps), [200]);
  const quita = { ...suya, pasivas: { a2: 1 as const } }; assert.equal(completar(quita, perfil), quita);
  assert.deepEqual(completar(quita, { ...perfil, pasivas: { a1: 0, a3: 0 } }).pasivas, { a1: 0, a3: 0 });
  // Los soportes solo se ponen donde no hay ninguno.
  const con = (soportes: string[]) => ({ ...suya, habilidades: [{ nombre: 'Golpe', nivel: 1, soportes }] });
  assert.deepEqual(completar(con([]), con(['Brutality II'])).habilidades[0]!.soportes, ['Brutality II']); assert.deepEqual(completar(con(['Otro']), con(['Brutality II'])).habilidades[0]!.soportes, ['Otro']);
});
test('montar una pieza a mano aplica la calidad y lee líneas en español', () => {
  const C = JSON.parse(readFileSync(new URL('../src/datos/catalogo.json', import.meta.url), 'utf8')) as Catalogo, b = buscarBase(C, 'Obsidian Dagger')!;
  const o = montar(b, 'Rare', 'X', [{ texto: 'Daño físico aumentado un 50%' }, { texto: 'Agrega de 5 a 15 de daño de fuego' }], '', undefined, 20);
  assert.equal(o.calidad, 20); assert.equal(o.props.phys![0], Math.round(b.props.phys![0] * 1.5 * 1.2)); assert.deepEqual(o.props.ele, [[5, 15]]);
});
test('traduce los textos de daño', () => assert.equal(traducir('20% increased Attack Area Damage'), '+20 % de daño de ataque en área'));
