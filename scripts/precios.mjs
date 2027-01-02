// Descarga una vez los precios de objetos únicos y guarda la fecha. La app no se conecta: lee este archivo.
// Uso: npm run precios                (liga actual)
//      npm run precios -- "Standard"
//      npm run precios -- --a ruta/precios.json   (por ejemplo, perfil/datos/precios.json)
// Fuente: API pública de economía de poe.ninja (https://poe.ninja/docs/api). Se actualiza cada hora; no la llames en bucle.
// No incluye objetos raros: nadie publica un precio fiable para ellos.
import { mkdir, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2), i = args.indexOf('--a');
const destino = i >= 0 ? path.resolve(args.splice(i, 2)[1] ?? '') : fileURLToPath(new URL('../src/datos/precios.json', import.meta.url));
const API = 'https://poe.ninja/poe2/api/economy';
const TIPOS = ['UniqueWeapons', 'UniqueArmours', 'UniqueAccessories', 'UniqueFlasks', 'UniqueCharms', 'UniqueJewels'];
// Lo que se cambia en la bolsa de divisas del juego: su precio sale de intercambios reales, no de anuncios.
const BOLSA = ['Currency', 'Runes', 'SoulCores', 'Essences', 'Abyss', 'Fragments', 'Ritual', 'Delirium', 'Breach', 'Expedition', 'UncutGems', 'LineageSupportGems', 'Idols', 'Verisium'];
const MIN_ANUNCIOS = 5; // el mismo mínimo que usa src/nucleo/mercado.ts
async function pedir(ruta) {
  const r = await fetch(API + ruta, { headers: { 'User-Agent': 'poe2-price-snapshot/1.0' }, signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(`poe.ninja respondió ${r.status} en ${ruta}`);
  return r.json();
}
const ligas = await pedir('/leagues');
const liga = args[0] ? ligas.find(l => l.id === args[0] || l.name === args[0]) : ligas[0];
if (!liga) throw new Error(`No existe esa liga. Hay: ${ligas.map(l => l.name).join(', ')}`);
const q = `league=${encodeURIComponent(liga.id)}`;
const divisas = await pedir(`/exchange/current/overview?${q}&type=Currency`), { core } = divisas;
// Los precios llegan en la divisa principal; `rates` dice cuántos orbes vale una unidad de ella.
const aExaltados = core?.primary === 'exalted' ? 1 : core?.rates?.exalted, porDivino = core?.primary === 'divine' ? aExaltados : aExaltados / core?.rates?.divine;
if (!(aExaltados > 0) || !(porDivino > 0)) throw new Error('poe.ninja no da el cambio entre orbes exaltados y divinos.');
const n = x => String(x >= 10 ? Math.round(x) : Math.round(x * 10) / 10).replace('.', ',');
const texto = ex => ex >= porDivino ? `${n(ex / porDivino)} Divine Orb` : ex >= 1 ? `${n(ex)} Exalted Orb` : 'menos de 1 Exalted Orb';
// Variación reciente, para enseñar la tendencia.
const tendencia = s => { const d = (s?.data ?? []).filter(x => typeof x === 'number' && Number.isFinite(x)); return d.length >= 3 && Number.isFinite(s.totalChange) ? { cambio: Math.round(s.totalChange), serie: d.map(x => Math.round(x)) } : {}; };
const cotizar = exaltados => ({ texto: texto(exaltados), exaltados: Number(exaltados.toPrecision(3)) });
const valores = {}, otros = {};
let pocos = 0;
// El mismo único vale distinto según su base (las «Runemastered» son más caras): la clave lleva las dos cosas.
for (const t of TIPOS) for (const l of (await pedir(`/stash/current/item/overview?${q}&type=${t}`)).lines ?? []) {
  if (!l.name || !l.baseType || !(l.primaryValue > 0) || l.corrupted) continue;
  if (!(l.listingCount >= MIN_ANUNCIOS)) { pocos++; continue; }
  const exaltados = l.primaryValue * aExaltados;
  valores[`${l.name}|${l.baseType}`] = { ...cotizar(exaltados), anuncios: l.listingCount, ...tendencia(l.sparkLine) };
}
for (const t of BOLSA) {
  const d = t === 'Currency' ? divisas : await pedir(`/exchange/current/overview?${q}&type=${t}`), nombres = new Map([...(d.core?.items ?? []), ...(d.items ?? [])].map(i => [i.id, i.name]));
  for (const l of d.lines ?? []) if (nombres.has(l.id) && l.primaryValue > 0) otros[nombres.get(l.id)] = { ...cotizar(l.primaryValue * aExaltados), ...tendencia(l.sparkline) };
}
// Primero aparte: si algo falla, queda el archivo anterior entero.
await mkdir(path.dirname(destino), { recursive: true });
await writeFile(`${destino}.nuevo`, JSON.stringify({ fecha: new Date().toISOString(), fuente: `poe.ninja, liga ${liga.name}`, divinoEnExaltados: porDivino, valores, otros }));
await rename(`${destino}.nuevo`, destino);
console.log(`Precios de ${Object.keys(valores).length} únicos y ${Object.keys(otros).length} divisas, runas y gemas en ${liga.name}. ${pocos} sin precio por tener menos de ${MIN_ANUNCIOS} anuncios.`);
