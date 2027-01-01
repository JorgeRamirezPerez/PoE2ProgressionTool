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
if (!core?.primary) throw new Error('poe.ninja no indica en qué divisa están los precios.');
const moneda = core.items?.find(i => i.id === core.primary)?.name ?? core.primary;
const vistos = new Map();
let pocos = 0;
for (const t of TIPOS) for (const l of (await pedir(`/stash/current/item/overview?${q}&type=${t}`)).lines ?? []) {
  if (!l.name || !(l.primaryValue > 0) || l.corrupted) continue;
  if (!(l.listingCount >= MIN_ANUNCIOS)) { pocos++; continue; }
  const v = vistos.get(l.name) ?? [];
  v.push(l.primaryValue); vistos.set(l.name, v);
}
const n = x => String(x >= 10 ? Math.round(x) : Number(x.toPrecision(2))).replace('.', ',');
const valores = Object.fromEntries([...vistos].map(([k, v]) => { const a = Math.min(...v), b = Math.max(...v); return [k, n(a) === n(b) ? `${n(a)} ${moneda}` : `${n(a)} a ${n(b)} ${moneda}, según la versión`]; }));
await writeFile(new URL('../src/datos/precios.json', import.meta.url), JSON.stringify({ fecha: new Date().toISOString(), fuente: `poe.ninja, liga ${liga.name}`, valores }));
console.log(`Precios de ${Object.keys(valores).length} únicos en ${liga.name}. ${pocos} sin precio por tener menos de ${MIN_ANUNCIOS} anuncios.`);
