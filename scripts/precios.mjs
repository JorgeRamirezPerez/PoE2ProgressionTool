// Descarga una vez los precios de objetos únicos y guarda la fecha. La app no se conecta: lee este archivo.
// Uso: npm run precios                (liga actual)
//      npm run precios -- "Standard"
// Fuente: API pública de economía de poe.ninja (https://poe.ninja/docs/api). Se actualiza cada hora; no la llames en bucle.
// No incluye objetos raros: nadie publica un precio fiable para ellos.
import { writeFile } from 'node:fs/promises';

const API = 'https://poe.ninja/poe2/api/economy';
const TIPOS = ['UniqueWeapons', 'UniqueArmours', 'UniqueAccessories', 'UniqueFlasks', 'UniqueCharms', 'UniqueJewels'];
const MIN_ANUNCIOS = 5; // el mismo mínimo que usa src/nucleo/mercado.ts
async function pedir(ruta) {
  const r = await fetch(API + ruta, { headers: { 'User-Agent': 'poe2-price-snapshot/1.0' }, signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(`poe.ninja respondió ${r.status} en ${ruta}`);
  return r.json();
}
const ligas = await pedir('/leagues');
const liga = process.argv[2] ? ligas.find(l => l.id === process.argv[2] || l.name === process.argv[2]) : ligas[0];
if (!liga) throw new Error(`No existe esa liga. Hay: ${ligas.map(l => l.name).join(', ')}`);
const q = `league=${encodeURIComponent(liga.id)}`;
const { core } = await pedir(`/exchange/current/overview?${q}&type=Currency`);
// Los precios llegan en la divisa principal; `rates` dice cuántos orbes vale una unidad de ella.
const aExaltados = core?.primary === 'exalted' ? 1 : core?.rates?.exalted, porDivino = core?.primary === 'divine' ? aExaltados : aExaltados / core?.rates?.divine;
if (!(aExaltados > 0) || !(porDivino > 0)) throw new Error('poe.ninja no da el cambio entre orbes exaltados y divinos.');
const n = x => String(x >= 10 ? Math.round(x) : Math.round(x * 10) / 10).replace('.', ',');
const texto = ex => ex >= porDivino ? `${n(ex / porDivino)} Divine Orb` : ex >= 1 ? `${n(ex)} Exalted Orb` : 'menos de 1 Exalted Orb';
const valores = {};
let pocos = 0;
// El mismo único vale distinto según su base (las «Runemastered» son más caras): la clave lleva las dos cosas.
for (const t of TIPOS) for (const l of (await pedir(`/stash/current/item/overview?${q}&type=${t}`)).lines ?? []) {
  if (!l.name || !l.baseType || !(l.primaryValue > 0) || l.corrupted) continue;
  if (!(l.listingCount >= MIN_ANUNCIOS)) { pocos++; continue; }
  const exaltados = l.primaryValue * aExaltados;
  valores[`${l.name}|${l.baseType}`] = { texto: texto(exaltados), exaltados: Number(exaltados.toPrecision(3)), anuncios: l.listingCount };
}
await writeFile(new URL('../src/datos/precios.json', import.meta.url), JSON.stringify({ fecha: new Date().toISOString(), fuente: `poe.ninja, liga ${liga.name}`, divinoEnExaltados: porDivino, valores }));
console.log(`Precios de ${Object.keys(valores).length} únicos en ${liga.name}. ${pocos} sin precio por tener menos de ${MIN_ANUNCIOS} anuncios.`);
