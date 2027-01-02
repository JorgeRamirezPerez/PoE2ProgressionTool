// Abre el mercado oficial en el navegador con la búsqueda ya rellenada. La app no lo consulta.
import type { Alternativa } from '../nucleo/alternativas.ts';
import { busquedaDe, comoEste, enlaceMercado, type Busqueda } from '../nucleo/buscador.ts';
import type { Objeto } from '../nucleo/objetos.ts';
import { CATALOGO } from './datos.ts';

/** Sin búsqueda, abre el mercado vacío. */
export const abrirMercado = (b: Busqueda | null) => { void (b ? enlaceMercado(b) : Promise.resolve('https://www.pathofexile.com/trade2')).then(u => window.poeta.abrirEnlace(u)); };
export const abrirAlternativa = (a: Alternativa | null, o: Objeto, nivel: number) => a ? abrirMercado(busquedaDe(CATALOGO, a, nivel)) : abrirComo(o, nivel);
/** Una pieza como esa. `ancha`: con cualquier base de su tipo. */
export const abrirComo = (o: Objeto, nivel: number, ancha = false): void => { const x = comoEste(CATALOGO, o, nivel); abrirMercado((ancha ? x?.ancha : null) ?? x?.busqueda ?? null); };
