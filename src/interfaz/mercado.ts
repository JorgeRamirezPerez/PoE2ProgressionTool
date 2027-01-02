// Abre el mercado oficial en el navegador con la búsqueda ya rellenada. La app no lo consulta.
import type { Alternativa } from '../nucleo/alternativas.ts';
import { bastantes, busquedaDe, categoriaDe, enlaceMercado, filtrosDe, type Busqueda } from '../nucleo/buscador.ts';
import { buscarBase, buscarUnico, gradoDe } from '../nucleo/catalogo.ts';
import type { Objeto } from '../nucleo/objetos.ts';
import { CATALOGO } from './datos.ts';

/** Sin búsqueda, abre el mercado vacío. */
export const abrirMercado = (b: Busqueda | null) => { void (b ? enlaceMercado(b) : Promise.resolve('https://www.pathofexile.com/trade2')).then(u => window.vigia.abrirEnlace(u)); };
export const abrirAlternativa = (a: Alternativa | null, o: Objeto, nivel: number) => a ? abrirMercado(busquedaDe(CATALOGO, a, nivel)) : abrirComo(o, nivel);
/** Una pieza como esa: el único por su nombre, y las demás por su tipo y sus propiedades con ese grado o mejor. */
export function abrirComo(o: Objeto, nivel: number): void {
  const u = o.rareza === 'unique' ? buscarUnico(CATALOGO, o.nombre) : null, b = o.base ? buscarBase(CATALOGO, o.base) : null, nivelMax = Math.max(nivel, o.req.lvl ?? 0);
  if (u) return abrirMercado({ unico: { en: u.en, base: u.base }, nivelMax: Math.max(nivelMax, u.nivel) });
  if (!b) return abrirMercado(null);
  const afijos = [...new Map(o.mods.filter(m => m.tipo !== 'implícito' && m.tipo !== 'runa').flatMap(m => { const g = gradoDe(CATALOGO, b, m.texto); return g ? filtrosDe(g.afijo, g.tier) : []; }).map(f => [f.id, f])).values()], categoria = categoriaDe(b);
  abrirMercado({ ...(categoria && afijos.length ? { categoria } : { base: b.en }), afijos, bastan: bastantes(afijos.length), nivelMax: Math.max(nivelMax, b.nivel) });
}
