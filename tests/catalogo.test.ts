// Necesita los datos generados: «npm run datos».
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { alternativas, mejorRara, nivelesDeCambio, type Recomendados } from '../src/nucleo/alternativas.ts';
import { leerBuild } from '../src/nucleo/build.ts';
import { afijosDe, buscarBase, buscarUnico, conTirada, gradoDe, mejorTier, montar, type Catalogo } from '../src/nucleo/catalogo.ts';
import { leerObjeto } from '../src/nucleo/objetos.ts';
import { calcular, conPieza, type Ranura } from '../src/nucleo/personaje.ts';
import { BUILD, ejemplo } from './ejemplo.ts';

const c = JSON.parse(readFileSync(new URL('../src/datos/catalogo.json', import.meta.url), 'utf8')) as Catalogo;
const daga = buscarBase(c, 'Obsidian Dagger')!, anillo = buscarBase(c, 'Anillo de topacio')!;
const etapa = leerBuild(BUILD);

test('el catálogo está completo y dice de dónde sale', () => {
  assert.ok(c.bases.length > 1500 && c.unicos.length > 400 && c.zonas.length > 80);
  assert.ok(c.version && c.fecha && c.fuentes.every(f => /^https:/.test(f.url) && f.licencia));
  assert.equal(new Set(c.bases.map(b => b.id)).size, c.bases.length);
  for (const b of c.bases) assert.ok(c.grupos[b.grupo], b.en);
  for (const a of c.afijos) a.tiers.forEach((t, i) => { assert.equal(t.t, i + 1); if (i) assert.ok(t.nivel <= a.tiers[i - 1]!.nivel, a.id); });
});
test('las bases tienen las cifras del juego y nombre en español', () => {
  assert.equal(daga.es, 'Daga de obsidiana');
  assert.deepEqual([daga.nivel, daga.req, daga.props], [33, { s: null, d: 39, i: 29 }, { phys: [10, 29], crit: 16, aps: 1.8 }]);
  assert.deepEqual(buscarBase(c, 'Crone Knife')!.props.ele, [[1, 3]]);
});
test('reconoce el grado igual que el juego', () => {
  const g = (l: string) => { const x = gradoDe(c, daga, l); return x && [x.afijo.tipo, x.tier.t]; };
  // Grados que enseña el propio juego en una daga, con Alt.
  assert.deepEqual(g('Agrega de 1(1-2) a 5(3-5) de daño de fuego'), ['prefijo', 10]);
  assert.deepEqual(g('Agrega de 5(4-6) a 8(7-11) de daño físico'), ['prefijo', 8]);
  assert.deepEqual(g('Acumulación de aturdimiento aumentada un 45(41-50)%'), ['sufijo', 4]);
  assert.deepEqual(g('Requisitos de atributos reducidos un 15%'), ['sufijo', 5]);
  assert.equal(g('Un efecto que no existe'), null);
});
test('los grados dependen de la pieza', () => {
  const vida = (b: string) => afijosDe(c, buscarBase(c, b)!).find(a => a.grupo === 'IncreasedLife' && a.tiers[0]!.claves.length === 1)!;
  assert.deepEqual(vida('Topaz Ring').tiers[0]!.rangos, [[120, 139]]);
  assert.deepEqual(vida('Plate Belt').tiers[0]!.rangos, [[160, 179]]);
  assert.equal(mejorTier(vida('Topaz Ring'), 45)!.nivel, 38);
  assert.ok(!afijosDe(c, anillo).some(a => a.grupo === 'LocalPhysicalDamagePercent'));
});
test('montar una pieza da las cifras de la ficha', () => {
  const o = montar(daga, 'Rare', 'Prueba', [{ texto: '100% increased Physical Damage', tipo: 'prefijo', t: 4 }, { texto: 'Adds 10 to 20 Physical Damage' }, { texto: '10% increased Attack Speed' }, { texto: 'Adds 3 to 5 Fire Damage' }]);
  assert.deepEqual([o.clase, o.rareza, o.props.phys, o.props.aps, o.props.ele, o.req.d], ['dagger', 'rare', [40, 98], 1.98, [[3, 5]], 39]);
  assert.equal(o.pdps, 136.6);
  assert.equal(o.mods.find(m => m.tipo === 'prefijo')!.grado, 4);
  const r = montar(anillo, 'Magic', 'Aro', [{ texto: '+70 to maximum Life' }]);
  assert.deepEqual(r.stats, { l: 25, hp: 70 });
  // Lo que monta el catálogo y lo que copia el juego tienen que dar lo mismo.
  const garb = montar(buscarBase(c, 'Anchorite Garb')!, 'Rare', 'X', [{ texto: '+21 to Evasion Rating\n+8 to maximum Energy Shield' }, { texto: '23% increased Evasion and Energy Shield' }]);
  assert.deepEqual([garb.stats.ev, garb.stats.es], [188, 66]);
  for (const b of c.bases) for (const t of [b.tipo, b.tipoEs]) assert.equal(leerObjeto(`Item Class: ${t}\nRarity: Normal\n${b.en}`).clase, b.clase, `${b.en} (${t})`);
});
test('un efecto partido en dos líneas se lee entero', () => { const b = buscarBase(c, 'Bloodletting Dagger')!; assert.equal(montar(b, 'Normal', b.en, []).stats.cbl, 29); });
test('las tiradas salen del rango', () => {
  assert.equal(conTirada('Adds (4-6) to (8-11) Physical Damage', 0), 'Adds 4 to 8 Physical Damage');
  assert.equal(conTirada('Leeches (6-6.9)% of Physical Damage as Life', 1), 'Leeches 6.9% of Physical Damage as Life');
});
test('los únicos usan la versión vigente y su origen', () => {
  const u = buscarUnico(c, 'Hateforge')!;
  assert.ok(u.lineas.includes('(300-400)% increased Armour') && !u.lineas.some(l => /50-80/.test(l)));
  assert.match(u.origen!, /Trialmaster/);
  assert.equal(buscarUnico(c, 'Lochtonial Caress')!.origen, null);
  for (const x of c.unicos) { assert.ok(buscarBase(c, x.base), x.en); assert.ok(!x.lineas.some(l => /[{}]/.test(l)), x.en); }
});
test('las alternativas empiezan por la guía y siguen de fácil a difícil', () => {
  const p = ejemplo();
  for (const r of Object.keys(etapa.equipo) as Ranura[]) {
    const [guia, ...otras] = alternativas(p, etapa, r, c);
    assert.equal(guia!.tipo, 'guia');
    assert.deepEqual(otras.map(a => a.facilidad), otras.map(a => a.facilidad).toSorted());
    assert.equal(new Set([guia!, ...otras].map(a => a.id)).size, otras.length + 1);
    for (const a of otras) {
      const o = a.objeto!, t = calcular({ ...p, objetos: { ...p.objetos, [o.id]: o } }, conPieza(p.equipo, r, o.id));
      assert.ok((o.req.lvl ?? 0) <= p.nivel, a.titulo);
      for (const k of ['s', 'd', 'i'] as const) assert.ok(o.req[k] == null || t[k] >= o.req[k]!, `${a.titulo}: ${k}`);
      for (const x of a.tiers) assert.ok(x.nivel == null || x.nivel <= p.nivel, a.titulo);
      const mods = o.mods.filter(m => m.tipo === 'prefijo' || m.tipo === 'sufijo');
      if (o.rareza === 'magic') assert.ok(mods.filter(m => m.tipo === 'prefijo').length <= 1);
    }
  }
  assert.ok(alternativas(p, etapa, 'ring1', c).some(a => a.tipo === 'rara'));
  assert.deepEqual(alternativas(p, etapa, 'belt', c), []);
});
test('lo que no se sabe queda como desconocido', () => {
  const p = ejemplo();
  const todas = (['ring1', 'gloves', 'amulet'] as const).flatMap(r => alternativas(p, etapa, r, c));
  assert.ok(todas.every(a => a.precio === null));
  for (const a of todas.filter(a => a.tipo === 'unica' && !/Lo suelta|Cae en/.test(a.donde?.texto ?? ''))) assert.equal(a.donde, null);
  const u = todas.find(a => a.tipo === 'unica')!;
  const con = alternativas(p, etapa, 'ring1', c, { fecha: '2027-01-01', fuente: 'prueba', divinoEnExaltados: 300, valores: Object.fromEntries(c.unicos.map(x => [`${x.en}|${x.base}`, { texto: '2 Exalted Orb', exaltados: 2, anuncios: 9 }])) });
  assert.ok(u && con.filter(a => a.tipo === 'unica').every(a => a.precio?.fecha === '2027-01-01' && a.facilidad === 1) && con.filter(a => a.tipo === 'rara').every(a => a.precio === null));
});
test('avisa cuando la guía pide más de lo que da un afijo', () => {
  assert.match(alternativas(ejemplo(), etapa, 'ring1', c)[0]!.avisos.join(' '), /pasa de lo que da un solo afijo/);
});
test('una pieza copiada del juego y el catálogo usan el mismo lector', () => {
  const o = leerObjeto('Item Class: Rings\nRarity: Magic\nAro\n--------\n+30 to maximum Life');
  assert.equal(montar(anillo, 'Magic', 'Aro', [{ texto: '+30 to maximum Life' }]).stats.hp, o.stats.hp);
});

const REC = JSON.parse(readFileSync(new URL('../src/datos/recomendados.json', import.meta.url), 'utf8')) as Recomendados;
test('las recomendaciones existen en el catálogo, encajan en su hueco y llevan enlace', () => {
  for (const y of REC.piezas) {
    const u = buscarUnico(c, y.unico)!, clase = buscarBase(c, u.base)!.clase;
    assert.ok(y.url.startsWith('https://') && y.fuente && y.porque, y.unico);
    for (const h of y.huecos) assert.equal(clase, /^w/.test(h) ? 'dagger' : h.replace(/\d$/, ''), y.unico);
  }
});
test('la mejor rara posible respeta los límites, y con «todas» salen las recomendadas, y sin él nada cambia', () => {
  const p = ejemplo(), antes = alternativas(p, etapa, 'gloves', c), xs = alternativas(p, etapa, 'gloves', c, null, { todas: true, recomendados: REC });
  assert.deepEqual(alternativas(p, etapa, 'gloves', c, null, {}), antes);
  const mejor = mejorRara(p, etapa, 'gloves', c, o => o.stats.hp ?? 0)!, guia = xs[0]!;
  assert.ok(mejor.objeto!.mods.filter(m => m.tipo === 'prefijo').length <= 3 && mejor.objeto!.mods.filter(m => m.tipo === 'sufijo').length <= 3);
  assert.ok(mejor.desde! <= p.nivel && mejor.tiers.every(t => t.nivel! <= p.nivel));
  assert.ok(guia.tipo === 'guia' && guia.desde! > p.nivel);
  const rec = xs.filter(a => a.recomendada);
  assert.ok(rec.length && rec.every(a => a.recomendada!.fecha === REC.fecha));
  assert.match(xs.find(a => a.buscar[0] === 'Sine Aequo')!.avisos.join(), /Aún no puedes llevarla/);
  assert.equal(alternativas(p, etapa, 'ring1', c)[0]!.desde, null); // pide 140 de vida y un anillo da 139
  assert.ok(!alternativas(p, { ...etapa, habilidades: [] }, 'gloves', c, null, { todas: true, recomendados: REC }).some(a => a.recomendada));
});
test('la mejor rara mejora al subir de nivel, y solo en los niveles de cambio', () => {
  const con = (nivel: number) => alternativas({ ...ejemplo(), nivel }, etapa, 'belt', c, null, { todas: true }), ring = (nivel: number) => mejorRara({ ...ejemplo(), nivel }, etapa, 'ring1', c, o => (o.stats.hp ?? 0) + (o.stats.f ?? 0))!;
  assert.deepEqual(con(45), []);
  assert.ok(ring(60).objeto!.stats.hp! > ring(45).objeto!.stats.hp!);
  // Conserva lo que pide la guía y llena los huecos libres con lo que más puntúa.
  assert.ok(ring(60).objeto!.stats.f! > 0);
  const ns = nivelesDeCambio([etapa], 'ring1', c, 45, 64);
  assert.ok(ns.includes(46) && ns.includes(54) && ns.every(x => x > 45 && x <= 64));
});
