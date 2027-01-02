// Imágenes originales de los objetos. Se piden cuando algo las va a enseñar y la pantalla se repinta al llegar.
import type { Objeto } from '../nucleo/objetos.ts';
import { CATALOGO } from './datos.ts';

const llegadas = new Map<string, string | null>(), fallos = new Map<string, number>();
let avisar: (() => void) | null = null, reloj: ReturnType<typeof setTimeout> | undefined;
export const alLlegarImagen = (f: () => void) => { avisar = f; };
/** Olvida lo que no se pudo traer, para volver a pedirlo al cambiar el ajuste. */
export const olvidarImagenes = () => { llegadas.clear(); fallos.clear(); };

export function imagenDe(arte: string | null | undefined): string | null {
  if (!arte) return null;
  const ya = llegadas.get(arte);
  if (ya !== undefined) return ya;
  llegadas.set(arte, null);
  // Si falla la descarga, se vuelve a pedir un par de veces cuando haga falta enseñarla.
  void window.vigia.imagen(arte).then(x => { if (!x) { const n = (fallos.get(arte) ?? 0) + 1; fallos.set(arte, n); if (n < 3) setTimeout(() => { if (llegadas.get(arte) === null) llegadas.delete(arte); }, 20_000); return; } llegadas.set(arte, x); clearTimeout(reloj); reloj = setTimeout(() => avisar?.(), 60); });
  return null;
}
const llano = (s: string) => s.toLowerCase();
const porNombre = (xs: { en: string; es: string | null; arte: string | null }[]) => new Map(xs.flatMap(x => [x.en, x.es].filter(n => n !== null).map(n => [llano(n), x.arte] as const)));
const BASES = porNombre(CATALOGO.bases), UNICOS = porNombre(CATALOGO.unicos), GEMAS = new Map(Object.entries(CATALOGO.gemas).filter(([, a]) => !a.endsWith('/BlankGem')).map(([n, a]) => [llano(n), a]));
export const arteDeObjeto = (o: Objeto): string | null => (o.rareza === 'unique' ? UNICOS.get(llano(o.nombre)) : undefined) ?? BASES.get(llano(o.base ?? o.nombre)) ?? null;
/** La guía a veces escribe un soporte sin su número: «Clarity» es «Clarity I», con el mismo dibujo. */
export const arteDeGema = (n: string): string | null => GEMAS.get(llano(n)) ?? GEMAS.get(`${llano(n)} i`) ?? null;
