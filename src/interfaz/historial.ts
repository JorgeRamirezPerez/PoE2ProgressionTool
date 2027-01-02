// Deshacer y rehacer. Guarda cómo estaban el personaje y la build antes de cada cambio; los ajustes no entran.
import type { Estado } from '../nucleo/estado.ts';

type Foto = Pick<Estado, 'personaje' | 'etapas' | 'etapaId'>;
export interface Paso { texto: string; hora: string; ms: number; foto: Foto }
export interface Historial { atras: Paso[]; adelante: Paso[] }
const MAX = 100, SUELTO = 'Cambio en tu personaje';
const fotoDe = (e: Estado): Foto => ({ personaje: e.personaje, etapas: e.etapas, etapaId: e.etapaId });
const hora = () => new Date().toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });

export const historialVacio = (): Historial => ({ atras: [], adelante: [] });
/** Apunta un cambio si toca algo que se pueda deshacer. Lo que se escribe seguido cuenta como un solo paso. */
export function apuntarPaso(h: Historial, antes: Estado, despues: Estado, texto?: string, ms = Date.now()): Historial {
  if (!antes.personaje || (antes.personaje === despues.personaje && antes.etapas === despues.etapas && antes.etapaId === despues.etapaId)) return h;
  const u = h.atras.at(-1);
  if (!texto && u?.texto === SUELTO && ms - u.ms < 2000) return { atras: [...h.atras.slice(0, -1), { ...u, ms }], adelante: [] };
  return { atras: [...h.atras, { texto: texto ?? SUELTO, hora: hora(), ms, foto: fotoDe(antes) }].slice(-MAX), adelante: [] };
}
/** Vuelve `veces` pasos atrás o adelante. Null si no hay tantos. */
export function moverse(h: Historial, e: Estado, hacia: 'atras' | 'adelante', veces = 1): { h: Historial; e: Estado; texto: string } | null {
  let atras = [...h[hacia]], adelante = [...h[hacia === 'atras' ? 'adelante' : 'atras']], x = e, texto = '';
  if (veces < 1 || atras.length < veces) return null;
  for (let i = 0; i < veces; i++) { const p = atras.pop()!; adelante = [...adelante, { ...p, ms: 0, foto: fotoDe(x) }]; x = { ...x, ...p.foto }; texto = p.texto; }
  return { h: hacia === 'atras' ? { atras, adelante } : { atras: adelante, adelante: atras }, e: x, texto };
}
