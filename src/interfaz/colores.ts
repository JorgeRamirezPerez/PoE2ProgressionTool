import type { Fallo } from '../nucleo/veredicto.ts';
export const COLOR_FALLO: Record<Fallo, string> = { mejora: 'bien', parecido: 'info', 'no-mejora': 'mal', requisito: 'medio', revisar: 'medio' };
export const ICONO_FALLO: Record<Fallo, string> = { mejora: '▲', parecido: '=', 'no-mejora': '▼', requisito: '!', revisar: '?' };
