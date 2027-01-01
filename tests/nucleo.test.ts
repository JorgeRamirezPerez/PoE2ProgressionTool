import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leerModificador } from '../src/nucleo/modificadores.ts';
import { leerObjeto, pdpsCon, separarObjetos } from '../src/nucleo/objetos.ts';
import { calcular, CLAVES_PANEL, conPieza, guardarObjeto, importarPersonaje, medir, requisitos } from '../src/nucleo/personaje.ts';
import { etapaParaNivel, leerBuild, nombreGema, ordenar } from '../src/nucleo/build.ts';
import { compararEquipo, compararHabilidades, espiritu } from '../src/nucleo/comparar.ts';
import { combinarJoyas, joyasDisponibles } from '../src/nucleo/joyeria.ts';
import { mejoras } from '../src/nucleo/mejoras.ts';
import { valorar } from '../src/nucleo/veredicto.ts';
import { explicar } from '../src/nucleo/explicar.ts';
import { leerPrecios, resumirPrecios, resumirSesiones } from '../src/nucleo/mercado.ts';
import { abrirEstado, conEtapas, estadoInicial } from '../src/nucleo/estado.ts';
import { camino, desconectadas, grafo, nodoDe, proponer, repartir } from '../src/nucleo/arbol.ts';
import { REGLAS } from '../src/nucleo/reglas.ts';
import { traducir } from '../src/nucleo/traducir.ts';
import { ARBOL, BUILD, ejemplo, TEXTOS } from './ejemplo.ts';

const sel = (t: object, ...k: string[]) => k.map(x => (t as Record<string, number>)[x]);
const SIN = TEXTOS.mejorAnillo!.replaceAll('\n', '\r\n');
const CON = `Item Class: Rings
Rarity: Magic
Stout Topaz Ring
--------
Item Level: 41
--------
{ Implicit Modifier — Elemental, Lightning, Resistance }
+30(20-30)% to Lightning Resistance (implicit)
--------
{ Prefix Modifier "Stout" (Tier: 4) — Life }
+75(60-79) to maximum Life
{ Suffix Modifier "of Skill" (Tier: 2) — Attribute }
+10(9-12) to Dexterity`;

// --- Comprobaciones heredadas del prototipo, con un personaje inventado ---
test('el equipo original devuelve exactamente el panel medido', () => { const p = ejemplo(), t = calcular(p, p.original.equipo); for (const k of CLAVES_PANEL) assert.equal(t[k], p.original.panel[k], k); });
test('un conjunto de joyas suma vida, atributos y resistencias', () => {
  const p = ejemplo(), t = calcular(p, { ...p.equipo, ring1: 'otroAnillo', ring2: 'mejorAnillo', amulet: 'otroAmuleto' });
  assert.deepEqual(sel(t, 's', 'd', 'hp', 'f', 'c', 'l', 'x'), [33, 53, 700 + 70 + 6, -2 + 10 + 6, 5 + 10 + 6, -8 + 10 - 20 + 30 + 6, 10]);
});
test('quitar el casco resta su destreza', () => { const p = ejemplo(), e = { ...p.equipo }; delete e.helm; assert.equal(calcular(p, e).d, 40); });
test('un requisito justo avisa y uno roto es grave', () => {
  const p = ejemplo(); assert.ok(requisitos(p).some(r => r.objeto.id === 'der' && !r.grave));
  const e = { ...p.equipo }; delete e.helm; assert.ok(requisitos(p, e).some(r => r.objeto.id === 'der' && r.atributo === 'd' && r.grave));
});
test('las combinaciones de joyas salen todas y sin repetir anillo', () => {
  const p = ejemplo(), j = joyasDisponibles(p), c = combinarJoyas(p);
  assert.deepEqual([j.anillos.length, j.amuletos.length, c.length], [4, 2, 6 * 2]);
  assert.ok(c.every(x => x.ids[0] !== x.ids[1]));
});
test('poner el mismo anillo en la otra mano los intercambia', () => { const e = conPieza(ejemplo().equipo, 'ring1', 'anilloB'); assert.deepEqual([e.ring1, e.ring2], ['anilloB', 'anilloA']); });
test('cambiar un arma compartida también cambia el set II', () => assert.equal(conPieza(ejemplo().equipo, 'w1', 'nueva').w3, 'nueva'));
test('DPS físico de arma', () => { const p = ejemplo(); assert.equal(p.objetos.izq!.pdps, 90); assert.equal(p.objetos.der!.pdps, 45); assert.equal(p.objetos.der!.edps, 15); });
test('lo local del arma no se suma al personaje', () => assert.equal(ejemplo().objetos.izq!.stats.lo, undefined));
test('absorción no es daño añadido', () => { const o = ejemplo().objetos.otroAnillo!; assert.equal(o.stats.ll, 7.69); assert.equal(o.stats.lo, undefined); });
test('lee texto en español con CRLF y rangos', () => { const o = leerObjeto(SIN); assert.deepEqual([o.stats.hp, o.stats.l, o.ilvl, o.clase, o.rareza], [70, 30, 41, 'ring', 'magic']); });
test('lee texto en inglés con grados', () => { const o = leerObjeto(CON); assert.deepEqual([o.stats.hp, o.stats.l, o.stats.d], [75, 30, 10]); assert.deepEqual(o.mods.map(m => [m.grado, m.tipo]), [[null, 'implícito'], [4, 'prefijo'], [2, 'sufijo']]); });
test('espacio no separable', () => assert.equal(leerModificador('+30(20-30)%\u00a0a la resistencia al rayo'.replace('\u00a0', ' ')).stats.l, 30));
test('varios objetos en un pegado con Markdown', () => assert.equal(separarObjetos('```\n' + SIN + '\n' + CON + '\n```').length, 2));
test('detecta un objeto repetido', () => { const a = guardarObjeto(ejemplo(), leerObjeto(CON)); assert.equal(a.repetido, false); assert.equal(guardarObjeto(a.p, leerObjeto(CON)).repetido, true); });
test('conserva las líneas que no entiende', () => assert.ok(leerObjeto(SIN + '\nUna línea que no existe 12%').sinLeer.includes('Una línea que no existe 12%')));
test('texto ilegible: avisa y no valora', () => { const o = leerObjeto('@@@ ###'); assert.equal(o.clase, null); assert.equal(valorar(ejemplo(), o).fallo, 'revisar'); });
test('sin comparables suficientes no hay precio', () => { assert.equal(resumirPrecios([], 'exalted').ok, false); assert.equal(resumirPrecios([1, 2, 3, 4].map(cantidad => ({ cantidad, divisa: 'exalted' as const })), 'exalted').ok, false); });
test('mediana sin el precio atípico', () => {
  const r = resumirPrecios(leerPrecios('~b/o 2 exalted\n~b/o 3 exalted\n~b/o 3 exalted\n~b/o 4 exalted\nPrecio: 5 ex\n~b/o 90 exalted\n~b/o 3.5 exalted'), 'exalted');
  assert.ok(r.ok && r.atipicos === 1 && r.mediana === 3.5);
});
test('beneficio neto por hora', () => assert.equal(resumirSesiones([{ minutos: 30, ganado: { ex: 3 }, gastado: { ex: 1 } }, { minutos: 30, ganado: { ex: 1 } }]).porHora.ex, 3));

// --- Build ---
test('lee una build, conserva lo que no reconoce y cuenta una vez las repetidas', () => {
  const e = leerBuild(BUILD);
  assert.deepEqual([e.desde, e.hasta, e.pasivas.length, e.habilidades.length, e.nombre], [41, 64, 8, 4, 'Lvl 41-Maps - Build de prueba']);
  assert.ok(e.avisos.some(a => a.includes('Cosa9')) && e.avisos.some(a => a.includes('Algo que no existe')) && e.avisos.some(a => a.includes('repetidas')));
  assert.deepEqual(e.equipo.gloves!.notas, ['Una nota del autor']);
});
test('rechaza archivos que no son builds', () => { for (const x of ['{', '[]', '{"a":1}']) assert.throws(() => leerBuild(x)); });
test('solo acepta enlaces https', () => assert.equal(leerBuild(BUILD.replace('https://example.com/guia', 'javascript:alert(1)')).enlace, null));
test('nombres de gema', () => assert.deepEqual(['a/SupportGemBrutalityTwo', 'a/SkillGemHeraldOfBlood', 'a/SupportGemUulNetolsEmbrace', 'a/SkillGemPlayerDefaultDaggerDagger'].map(nombreGema), ['Brutality II', 'Herald of Blood', "Uul-Netol's Embrace", 'Dagger Stab']));
test('elige la etapa por nivel', () => {
  const b = (name: string) => leerBuild(JSON.stringify({ name, passives: [] })), es = [b('Overkill (Un-tested)'), b('Maps - X'), b('Lvl 41-Maps - X'), b('Start Here - X'), b('Lvl 22-32 - X'), b('Budget Overkill')];
  assert.deepEqual(ordenar(es).map(e => e.nombre), ['Start Here - X', 'Lvl 22-32 - X', 'Lvl 41-Maps - X', 'Maps - X', 'Budget Overkill', 'Overkill (Un-tested)']);
  assert.deepEqual([5, 30, 49, 70].map(n => etapaParaNivel(es, n)!.nombre), ['Start Here - X', 'Lvl 22-32 - X', 'Lvl 41-Maps - X', 'Maps - X']);
});

// --- Comparación y mejoras ---
test('compara cada pieza y calcula el DPS con lo que pide la guía', () => {
  const f = compararEquipo(ejemplo(), leerBuild(BUILD)), izq = f.find(x => x.ranura === 'w1')!;
  assert.deepEqual(izq.lineas.map(l => [l.tuyo, l.pide, l.estado]), [['80%', '110%', 'parcial'], ['5 a 10', '13 a 23', 'parcial']]);
  // base = 40/2−5 = 15 y 80/2−10 = 30; con la guía y la runa: (28+53)·2,3/2·1,5
  assert.equal(izq.dps!.conGuia, 139.7);
  assert.equal(f.find(x => x.ranura === 'boots')!.aunNo, true);
  assert.equal(f.find(x => x.ranura === 'amulet')!.lineas[1]!.estado, 'sin-leer');
});
test('los anillos se emparejan como más se parezcan', () => { const f = compararEquipo(ejemplo(), leerBuild(BUILD)); assert.equal(f.find(x => x.ranura === 'ring2')!.guia.base, 'Topaz Ring'); });
test('cambiar la calidad no altera el cálculo con otros modificadores', () => assert.equal(pdpsCon(ejemplo().objetos.izq!, { ipd: 80, lo: 5, hi: 10 }), 90));
test('habilidades: tienes, espíritu, por comprobar y nivel', () => {
  const p = ejemplo(), r = compararHabilidades(p, leerBuild(BUILD), calcular(p));
  assert.deepEqual(r.filas.map(f => f.estado), ['tienes', 'espiritu', 'comprobar', 'nivel']);
  assert.deepEqual(r.filas[0]!.soportes.map(s => s.tienes), [true, false]);
  assert.deepEqual(r.fuera.map(h => h.nombre), ['Grim Bargain', 'Otra Cosa']);
  p.gemas['Blade Vortex'] = { espiritu: 0, d: 40 };
  assert.equal(compararHabilidades(p, leerBuild(BUILD), calcular(p)).filas[2]!.estado, 'puedes');
  p.gemas['Blade Vortex'] = { espiritu: 0, d: 400 };
  assert.equal(compararHabilidades(p, leerBuild(BUILD), calcular(p)).filas[2]!.estado, 'atributos');
});
test('espíritu: 60 frente a 90', () => { const p = ejemplo(); p.habilidades.push({ nombre: 'Herald of Blood', nivel: 1, soportes: [] }); assert.equal(espiritu(p, 60).libre, -30); });
test('mejoras: orden, motivo y primero lo que ya tienes', () => {
  const m = mejoras(ejemplo(), leerBuild(BUILD), REGLAS);
  assert.deepEqual(m.slice(0, 3).map(x => x.id), ['joyas-guardadas', 'resistencias', 'vida']);
  const orden = m.map(x => REGLAS.orden.indexOf(x.categoria)); assert.deepEqual(orden, [...orden].sort((a, b) => a - b));
  assert.ok(m.every(x => x.porque && x.donde && x.cuando));
  assert.ok(m[0]!.cuidado[0]!.includes('pierdes daño') && m[0]!.cuidado[1]!.includes('Beber un frasco'));
  assert.equal(m.find(x => x.categoria === 'armas')!.id, 'arma-w2');
  assert.deepEqual(m.find(x => x.id === 'hab-Herald of Blood')!.cuanto[0], { que: 'Espíritu libre', antes: '0', despues: '30', certeza: 'calculado', bueno: true });
});
test('un requisito roto pasa a ser lo primero', () => { const p = ejemplo(); delete p.equipo.helm; assert.equal(mejoras(p, null, REGLAS)[0]!.categoria, 'bloqueo'); });
test('sin build ni equipo no falla', () => { const p = ejemplo(); p.equipo = {}; p.objetos = {}; p.habilidades = []; assert.ok(Array.isArray(mejoras(p, leerBuild(BUILD), REGLAS))); assert.ok(explicar(p, REGLAS).length > 10); });
test('veredicto: un anillo con vida y rayo mejora', () => { const v = valorar(ejemplo(), leerObjeto(TEXTOS.mejorAnillo!)); assert.equal(v.fallo, 'mejora'); assert.equal(v.cambios.find(c => c.clave === 'hp')!.despues, 770); });
test('veredicto: peor daga no mejora y mejor daga sí', () => {
  const d = (phys: string, des = 10) => leerObjeto(`Clase de objeto: Dagas\nRareza: Raro\nA\nB\n--------\nDaño físico: ${phys}\nAtaques por segundo: 1.50\n--------\nRequiere: Nivel 10, ${des} Des\n--------\n+5 a la precisión`);
  assert.equal(valorar(ejemplo(), d('5-10')).fallo, 'no-mejora');
  const v = valorar(ejemplo(), d('60-100')); assert.deepEqual([v.fallo, v.ranura], ['mejora', 'w2']);
  assert.equal(valorar(ejemplo(), d('60-100', 200)).fallo, 'requisito');
});
test('no recomienda un objeto sin identificar', () => assert.equal(valorar(ejemplo(), leerObjeto('Item Class: Rings\nRarity: Rare\nRuby Ring\n--------\nUnidentified')).fallo, 'revisar'));
test('explica destreza con la pieza que más pide', () => { const d = explicar(ejemplo(), REGLAS).find(x => x.clave === 'd')!; assert.equal(d.estado, 'justo'); assert.ok(d.lectura.includes('Aguja de prueba')); });
test('una medición pasa a ser la nueva base', () => {
  const p = ejemplo(); p.equipo = conPieza(p.equipo, 'ring2', 'mejorAnillo');
  const q = medir(p, { ...p.panel, hp: 790 }, 'X', 100, '', '2027-01-01');
  assert.equal(q.mediciones[0]!.calculado.hp, 770); assert.equal(calcular(q).hp, 790);
});

// --- Árbol ---
const g = grafo(ARBOL), etapa = leerBuild(BUILD);
test('reparte pasivas: conservar, falta, sobra, set y desconocidas', () => {
  const p = ejemplo(); p.pasivas = { a1: 0, extra: 0, set1: 2 };
  const r = repartir(ARBOL, g, p, etapa);
  assert.deepEqual([r.conservar, r.faltan, r.sobran, r.otroSet, r.desconocidas], [['a1'], ['a2', 'gran', 'b1', 'lejos'], ['extra'], ['set1'], ['no-existe']]);
  assert.deepEqual(r.sueltas, ['set1']);
});
test('propone puntos conectados y usa un puente si hace falta', () => {
  const p = ejemplo(), x = proponer(ARBOL, g, p, [etapa], etapa, 0, 10);
  assert.deepEqual(x.map(n => n.id), ['a1', 'a2', 'gran', 'b1', 'puente', 'lejos']);
  assert.deepEqual(x.map(n => n.puente), [false, false, false, false, true, false]);
  p.pasivas = { a1: 0, a2: 0, gran: 0 }; assert.deepEqual(proponer(ARBOL, g, p, [etapa], etapa, 1, 5).map(n => n.id), ['set1']);
});
test('camino más corto y pasivas sueltas', () => {
  assert.deepEqual(camino(ARBOL, g, 'Shadow', [], 'gran'), ['a1', 'a2', 'gran']); assert.deepEqual(camino(ARBOL, g, 'Shadow', [], 'asc1'), ['asc1']);
  const p = ejemplo(); p.pasivas = { gran: 0 }; assert.deepEqual(desconectadas(ARBOL, g, p), ['gran']);
});
test('los nodos cambian según la clase', () => assert.equal(nodoDe(ARBOL, 'a1', 'Shadow')!.n, 'Cambiado'));
test('traduce lo que conoce y admite lo que no', () => { assert.equal(traducir('10% increased Attack Damage'), '+10 % de daño de ataque'); assert.equal(traducir('Gain 5% of Damage as Extra Cold Damage'), 'Ganas un 5 % de tu daño como daño extra de hielo'); assert.equal(traducir('Rareza nunca vista'), null); });

// --- Guardado ---
test('exportar e importar conserva todo', () => {
  const p = ejemplo(); p.pasivas = { a1: 0, set1: 1 }; p.gemas.X = { d: 3 };
  const q = importarPersonaje(JSON.stringify(p)); assert.deepEqual(q, p);
  const e = conEtapas({ ...estadoInicial(), personaje: p }, [etapa]); assert.deepEqual(abrirEstado(JSON.stringify(e)), e);
});
test('importa la copia del prototipo', () => {
  const p = importarPersonaje(JSON.stringify({ app: 'grollono-vigia', v: 1, exported: '2027-01-01T00:00:00Z', state: {
    profile: { personaje: 'Ejemplo', nivel: 45, clase: 'Shadow', vida: 700, resistencias: { rayo: -8 }, dps: { skill: 'Dagger Stab', value: 3000 } },
    items: { a: { raw: TEXTOS.casco }, b: { cls: 'ring', name: 'A mano', stats: { hp: 75, raro: 3 }, src: { where: 'Alijo' } } }, original: { helm: 'a', ring1: 'b', ring2: 'no-esta' }, confirmed: { helm: 'a' }, quests: { x: 1 } } }));
  assert.deepEqual([p.panel.hp, p.panel.l, p.equipo.helm, p.original.equipo.ring2, p.objetos.b!.stats, p.objetos.b!.donde, p.mediciones[0]!.dps], [700, -8, 'a', undefined, { hp: 75 }, 'Alijo', 3000]);
  assert.ok(p.avisos.some(a => a.includes('quests')));
});
test('rechaza archivos ajenos y versiones nuevas', () => { for (const x of ['x', '{}', '{"formato":"vigia-personaje","v":2}']) assert.throws(() => importarPersonaje(x)); assert.throws(() => abrirEstado('{"formato":"vigia-estado","v":9}')); });
