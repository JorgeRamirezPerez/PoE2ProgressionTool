// Lo que vale un objeto, con los precios publicados del día.
import type { Precios } from './alternativas.ts';
import { buscarUnico, type Catalogo } from './catalogo.ts';
import type { Objeto } from './objetos.ts';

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
