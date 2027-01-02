// Necesita los datos generados: «npm run datos».
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { alternativas } from '../src/nucleo/alternativas.ts';
import { leerBuild } from '../src/nucleo/build.ts';
import { valorDe } from '../src/nucleo/mercado.ts';
import { leerObjeto } from '../src/nucleo/objetos.ts';
import { buscar, busquedaDe, categoriaDe, comoEste, consulta, enlaceMercado, filtrosDe, tiposDe, urlImagen } from '../src/nucleo/buscador.ts';
import { afijosDe, buscarBase, conTirada, type Catalogo } from '../src/nucleo/catalogo.ts';
import { BUILD, ejemplo } from './ejemplo.ts';

const c = JSON.parse(readFileSync(new URL('../src/datos/catalogo.json', import.meta.url), 'utf8')) as Catalogo;
const daga = buscarBase(c, 'Obsidian Dagger')!;
const leer = (url: string) => JSON.parse(gunzipSync(Buffer.from(url.split('/').at(-1)!, 'base64url')).toString()) as unknown;

test('todas las piezas tienen imagen, en el único sitio permitido', () => {
  for (const x of buscar(c, { tope: 9999 }).hallazgos) assert.match(urlImagen(x.arte) ?? '', /^https:\/\/repoe-fork\.github\.io\/poe2\/Art\/.+\.webp$/, x.nombre);
  assert.ok(c.gemas['Viper Strike']);
  for (const malo of [null, '', '../x', 'Art/../../x', 'https://otro.sitio/x', 'Art/a?b']) assert.equal(urlImagen(malo), null);
});
test('busca en español y en inglés, sin tildes y por propiedades', () => {
  for (const t of ['daga de obsidiana', 'OBSIDIAN dag', 'obsidiana daga']) assert.equal(buscar(c, { texto: t, que: 'base' }).hallazgos[0]!.nombre, 'Obsidian Dagger', t);
  assert.equal(buscar(c, { texto: 'astramentis' }).hallazgos[0]!.que, 'unico');
  const r = buscar(c, { texto: 'vida máxima', clase: 'ring', que: 'unico', nivelMax: 40, tope: 5 });
  assert.ok(r.total > 0 && r.hallazgos.length <= 5 && r.hallazgos.every(h => h.nivel <= 40 && h.base.clase === 'ring'));
  assert.deepEqual(buscar(c, { texto: 'no existe nada así' }), { total: 0, hallazgos: [] });
  assert.equal(buscar(c).total, c.bases.length + c.unicos.length);
});
test('todos los tipos salvo los amuletos de frasco tienen categoría en el mercado', () => {
  assert.deepEqual(tiposDe(c).filter(t => !categoriaDe(c.bases.find(b => b.tipo === t.tipo)!)).map(t => t.tipo), ['Charms']);
});
test('pide cada afijo con el mínimo de su grado', () => {
  const de = (b: string, re: RegExp) => { const a = afijosDe(c, buscarBase(c, b)!).find(x => re.test(x.tiers.at(-1)!.en))!; return filtrosDe(a, a.tiers.at(-1)!); };
  assert.deepEqual(de('Topaz Ring', /^\+\(10-19\) to maximum Life$/), [{ id: 'explicit.stat_3299347043', min: 10 }]);
  assert.deepEqual(de('Obsidian Dagger', /^Adds .* Physical Damage$/), [{ id: 'explicit.stat_1940865751', min: 2.5 }]);
  assert.equal(de('Obsidian Dagger', /reduced Attribute/)[0]!.min, undefined);
});
test('el enlace lleva dentro la búsqueda con el formato de la web', async () => {
  // Enlace vacío copiado de la propia web.
  assert.deepEqual(leer('x/H4sIAAAAAAAACqtWKi5JLCktVrKqVsovKMnMz1OyUkrMq1Sq1QHLFCtZRVcrlVQWpILFU5R0lNIyc0pSi0ASsbWxtQADy6BQQQAAAA'), { status: { option: 'any' }, stats: [{ type: 'and', filters: [] }] });
  const b = { base: daga.en, categoria: categoriaDe(daga), afijos: [{ id: 'explicit.stat_1', min: 3 }, { id: 'explicit.stat_2' }], bastan: 1, nivelMax: 52 };
  const url = await enlaceMercado(b);
  assert.match(url, /^https:\/\/www\.pathofexile\.com\/trade2\/search\/poe2\/Conquerors%20of%20Wraeclast\/H4sI[\w-]+$/);
  assert.deepEqual(leer(url), consulta(b));
  assert.deepEqual(consulta({ unico: { en: 'Astramentis', base: 'Stellar Amulet' } }), { status: { option: 'available' }, name: 'Astramentis', type: 'Stellar Amulet', stats: [{ type: 'and', filters: [] }] });
});
test('las alternativas se buscan sin pasar del nivel del personaje', () => {
  const p = ejemplo(), etapa = leerBuild(BUILD);
  const xs = (Object.keys(etapa.equipo) as (keyof typeof etapa.equipo)[]).flatMap(r => alternativas(p, etapa, r, c));
  assert.ok(xs.some(a => a.tipo === 'rara'));
  for (const a of xs) {
    const b = busquedaDe(c, a, p.nivel);
    if (!b) continue;
    assert.ok(b.unico || b.base || b.categoria, a.titulo);
    if (a.tipo === 'rara') assert.ok(b.nivelMax === p.nivel && b.afijos!.length > 0 && b.bastan! >= Math.min(3, b.afijos!.length), a.titulo);
    if (a.tipo === 'unica') assert.equal(b.unico!.en, a.buscar[0]);
  }
});
test('una pieza copiada se busca por su base y sus propiedades, también en español y con afijos dobles', () => {
  const cab = 'Clase de objeto: Armaduras corporales\nRareza: Raro\nPiel de prueba\nAnchorite Garb\n--------\nNivel de objeto: 60\n--------\n';
  const x = comoEste(c, leerObjeto(`${cab}{ Modificador prefijo «A» (Grado: 3) }\n+40 a la evasión\n+20 al escudo de energía máximo\n{ Modificador prefijo «B» (Grado: 3) }\n+60 a la evasión\n{ Modificador sufijo «C» (Grado: 3) }\n+30% a la resistencia al fuego\nUna línea que nadie conoce`), 49)!;
  assert.equal(x.busqueda.base, 'Anchorite Garb'); assert.equal(x.ancha!.categoria, 'armour.chest');
  // Las dos evasiones se suman, como hace el mercado.
  assert.deepEqual(x.busqueda.afijos, [{ id: 'explicit.stat_53045048', min: 85 }, { id: 'explicit.stat_4052037485', min: 17 }, { id: 'explicit.stat_3372524247', min: 25 }]);
  assert.deepEqual(x.fuera, ['Una línea que nadie conoce']);
});
test('cualquier afijo del catálogo se encuentra en el mercado al copiarlo', () => {
  const mal: string[] = [];
  for (const g of new Set(c.bases.map(b => b.grupo))) {
    const b = c.bases.find(x => x.grupo === g)!;
    for (const a of afijosDe(c, b)) for (const t of [a.tiers.at(-1)!.en, a.tiers.at(-1)!.es]) t?.split('\n').forEach((l, i) => {
      const o = { ...leerObjeto(''), clase: b.clase, rareza: 'rare' as const, base: b.en, mods: [{ tipo: 'explícito', texto: conTirada(l) }] } as unknown as ReturnType<typeof leerObjeto>;
      if (a.mercado[i] && comoEste(c, o, 50)!.busqueda.afijos![0]?.id !== a.mercado[i]) mal.push(`${b.en}: ${l}`);
    });
  }
  assert.deepEqual(mal, []);
});
test('el valor sale solo de lo que tiene precio publicado', () => {
  const p = { fecha: '2027-01-02T00:00:00Z', fuente: 'prueba', divinoEnExaltados: 300, valores: { 'Astramentis|Stellar Amulet': { texto: '9 Exalted Orb', exaltados: 9, anuncios: 50, cambio: -20, serie: [0, -10, -20] } }, otros: { 'Divine Orb': { texto: '1 Divine Orb', exaltados: 300 } } };
  const v = (t: string) => valorDe(c, leerObjeto(t), p);
  assert.equal(v('Item Class: Amulets\nRarity: Unique\nAstramentis\nStellar Amulet')!.tendencia!.sentido, 'baja');
  assert.equal(v('Clase de objeto: Divisas apilables\nRareza: Divisa\nOrbe divino')!.tendencia, null);
  assert.equal(v('Item Class: Amulets\nRarity: Rare\nAstramentis\nStellar Amulet'), null);
  assert.equal(valorDe(c, leerObjeto(''), null), null);
});
