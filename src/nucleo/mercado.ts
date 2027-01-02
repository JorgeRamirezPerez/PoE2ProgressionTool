// Cuentas del prototipo que usarán las etapas siguientes. Aún no tienen pantalla.
import type { Precios } from './alternativas.ts';
import { buscarUnico, type Catalogo } from './catalogo.ts';
import { aNumero, limpiar, redondear } from './modificadores.ts';
import type { Objeto } from './objetos.ts';

export type Divisa = 'divine' | 'exalted' | 'chaos' | 'regal' | 'augment' | 'transmutation';
export interface Comparable { cantidad: number; divisa: Divisa; tipo: 'oferta' | 'venta'; linea: string }
export type Resumen = { ok: false; n: number } | { ok: true; n: number; atipicos: number; mediana: number; min: number; max: number };

/** Con menos de cinco comparables no hay precio. */
export function resumirPrecios(comps: Pick<Comparable, 'cantidad' | 'divisa'>[], divisa: Divisa): Resumen {
  const xs = comps.filter(c => c.divisa === divisa && c.cantidad > 0).map(c => c.cantidad).sort((a, b) => a - b);
  if (xs.length < 5) return { ok: false, n: xs.length };
  const q = (p: number) => { const i = (xs.length - 1) * p, lo = Math.floor(i); return xs[lo]! + (xs[Math.ceil(i)]! - xs[lo]!) * (i - lo); };
  const iqr = q(0.75) - q(0.25), k = xs.filter(x => x >= q(0.25) - 1.5 * iqr && x <= q(0.75) + 1.5 * iqr), h = k.length >> 1;
  return { ok: true, n: xs.length, atipicos: xs.length - k.length, mediana: redondear(k.length % 2 ? k[h]! : (k[h - 1]! + k[h]!) / 2), min: k[0]!, max: k.at(-1)! };
}
const DIVISAS: [RegExp, Divisa][] = [[/divine|divino|\bdiv\b/i, 'divine'], [/exalt|\bex\b/i, 'exalted'], [/chaos|caos|\bc\b/i, 'chaos'], [/regal|regio/i, 'regal'], [/augment|aumento/i, 'augment'], [/transm/i, 'transmutation']];
export function leerPrecios(texto: string): Comparable[] {
  const vistos = new Set<string>(), out: Comparable[] = [];
  for (const l of limpiar(texto).split('\n')) {
    const m = l.match(/(\d+(?:[.,]\d+)?)\s*(?:x\s*)?([a-záéíóú]+(?: [a-záéíóú]+)?)/i), d = m && DIVISAS.find(([re]) => re.test(m[2]!)), linea = l.trim().slice(0, 140);
    if (!d || vistos.has(linea.toLowerCase())) continue;
    vistos.add(linea.toLowerCase());
    out.push({ cantidad: aNumero(m[1]!), divisa: d[1], tipo: /vend|sold/i.test(l) ? 'venta' : 'oferta', linea });
  }
  return out;
}
export interface Sesion { minutos: number; ganado?: Record<string, number>; gastado?: Record<string, number> }
export function resumirSesiones(s: Sesion[]): { minutos: number; neto: Record<string, number>; porHora: Record<string, number> } {
  const minutos = s.reduce((a, x) => a + x.minutos, 0), neto: Record<string, number> = {};
  for (const x of s) { for (const [k, v] of Object.entries(x.ganado ?? {})) neto[k] = (neto[k] ?? 0) + v; for (const [k, v] of Object.entries(x.gastado ?? {})) neto[k] = (neto[k] ?? 0) - v; }
  return { minutos, neto, porHora: minutos ? Object.fromEntries(Object.entries(neto).map(([k, v]) => [k, redondear(v * 60 / minutos)])) : {} };
}

export interface Valor {
  nombre: string;             // en inglés
  texto: string; exaltados: number;
  anuncios: number | null;    // null en lo que se cambia en la bolsa de divisas
  /** Variación reciente según poe.ninja. Null si hay pocas muestras. */
  tendencia: { cambio: number; serie: number[]; sentido: 'sube' | 'baja' | 'estable' } | null;
  fecha: string; fuente: string;
}
/** Precio y tendencia de un único, una divisa, una runa o una gema. Null en los objetos raros, mágicos y normales: nadie publica su precio. */
export function valorDe(c: Catalogo, o: Objeto, p: Precios | null): Valor | null {
  if (!p) return null;
  const u = o.rareza === 'unique' ? buscarUnico(c, o.nombre) : null, nombre = u?.en ?? (Object.hasOwn(c.otros, o.nombre) ? c.otros[o.nombre]! : o.nombre);
  const de = <T,>(r: Record<string, T> | undefined, k: string) => r && Object.hasOwn(r, k) ? r[k] : undefined;
  const equipo = o.rareza === 'normal' || o.rareza === 'magic' || o.rareza === 'rare';
  const v = u ? de(p.valores, `${u.en}|${o.base ?? u.base}`) ?? de(p.valores, `${u.en}|${u.base}`) : o.rareza === 'unique' || equipo ? undefined : de(p.otros, nombre);
  if (!v || typeof v.texto !== 'string' || typeof v.exaltados !== 'number') return null;
  const serie = Array.isArray(v.serie) ? v.serie.filter(x => typeof x === 'number') : [], cambio = v.cambio;
  return { nombre, texto: v.texto, exaltados: v.exaltados, anuncios: 'anuncios' in v ? v.anuncios as number : null, fecha: p.fecha, fuente: p.fuente,
    tendencia: typeof cambio === 'number' && serie.length >= 3 ? { cambio, serie, sentido: cambio >= 5 ? 'sube' : cambio <= -5 ? 'baja' : 'estable' } : null };
}
