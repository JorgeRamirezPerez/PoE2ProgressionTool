// Datos del juego que se empaquetan con la app. Se generan con «npm run datos».
import arbol from '../datos/arbol.json';
import catalogo from '../datos/catalogo.json';
import habilidades from '../datos/habilidades.json';
import recomendados from '../datos/recomendados.json';
import precios from '../datos/precios.json';
import type { DatosArbol } from '../nucleo/arbol.ts';
import type { Catalogo } from '../nucleo/catalogo.ts';
import type { Precios, Recomendados } from '../nucleo/alternativas.ts';
import type { Datos } from '../nucleo/recomendar.ts';
import type { DatosHabilidades } from '../nucleo/dano.ts';

export const ARBOL = arbol as unknown as DatosArbol;
export const CATALOGO = catalogo as unknown as Catalogo;
export const HABILIDADES = habilidades as unknown as DatosHabilidades;
export const PRECIOS = precios as unknown as Precios | null;
/** «2/1/2027, 0:23» en la hora del ordenador, y si tiene más de dos días. */
export const cuando = (fecha: string) => ({ texto: new Date(fecha).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }), viejo: Date.now() - Date.parse(fecha) > 2 * 86_400_000 });
export const DATOS: Datos = { arbol: ARBOL, habilidades: HABILIDADES, catalogo: CATALOGO, precios: PRECIOS, recomendados: recomendados as unknown as Recomendados };
