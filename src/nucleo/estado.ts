// Lo que la app guarda en el disco.
import { MARCA } from '../marca.ts';
import { importarPersonaje, personajeVacio, type Personaje } from './personaje.ts';
import { etapaParaNivel, ordenar, type Etapa } from './build.ts';
import type { BisVisto, CambioBis } from './tiers.ts';
import { abrirFiltro, filtroInicial, type EstadoFiltro } from './filtro.ts';
import { leerPermisos, type Permisos } from './permisos.ts';
import { CATEGORIAS, REGLAS, type Categoria, type Reglas } from './reglas.ts';

export interface Teclas { valorar: string; mercado: string; siguiente: string; quitar: string; guardar: string; web: string; mover: string }
/** Los dos recuadros sobre el juego: el del objeto que lees y el de lo que toca hacer. `pos` null: su sitio de siempre. */
export type NombrePanel = 'objeto' | 'siguiente';
export type Paneles = Record<NombrePanel, { visible: boolean; pos: { x: number; y: number } | null }>;
export interface Ajustes { teclas: Teclas; reglas: Reglas; /** Segundos hasta que el panel del objeto se quita solo; 0, nunca. */ segundos: number; opacidad: number; paneles: Paneles; permisos: Permisos; /** Dónde está el registro del juego, si no está en el sitio habitual. */ registro: string | null }
export interface Estado { formato: 'poeta-estado'; v: 1; personaje: Personaje | null; etapas: Etapa[]; etapaId: string | null; ajustes: Ajustes; bis: BisVisto | null; avisosBis: CambioBis[]; filtro: EstadoFiltro }
export const TECLAS: Teclas = { valorar: 'F6', mercado: 'F7', siguiente: 'F8', quitar: 'F9', guardar: 'F5', web: 'Shift+F7', mover: 'F10' };
/** Las de la 0.13. Quien no las cambió pasa a las nuevas; lo que cambió se respeta si no choca con otra. */
const TECLAS_13: Partial<Teclas> = { valorar: 'F6', mover: 'F8', mercado: 'F9', siguiente: 'F10' };
function leerTeclas(t: Record<string, unknown>): Teclas {
  const r = { ...TECLAS }, viejas = typeof t.quitar !== 'string';
  for (const k of Object.keys(TECLAS) as (keyof Teclas)[]) { const x = t[k]; if (typeof x === 'string' && /^[\w+]{1,40}$/.test(x) && !(viejas && x === TECLAS_13[k])) r[k] = x; }
  return new Set(Object.values(r)).size === Object.keys(r).length ? r : { ...TECLAS };
}
export const estadoInicial = (): Estado => ({ formato: 'poeta-estado', v: 1, personaje: null, etapas: [], etapaId: null, bis: null, avisosBis: [], filtro: filtroInicial(),
  ajustes: { teclas: { ...TECLAS }, reglas: structuredClone(REGLAS), segundos: 0, opacidad: 0.92, paneles: { objeto: { visible: false, pos: null }, siguiente: { visible: true, pos: null } }, permisos: {}, registro: null } });

export function etapaActual(e: Estado): Etapa | null {
  return e.etapas.find(x => x.id === e.etapaId) ?? etapaParaNivel(e.etapas, e.personaje?.nivel ?? 1);
}
/** Añade etapas; una con el mismo nombre sustituye a la anterior. */
export function conEtapas(e: Estado, nuevas: Etapa[]): Estado {
  const ids = new Set(nuevas.map(x => x.id));
  return { ...e, etapas: ordenar([...e.etapas.filter(x => !ids.has(x.id)), ...nuevas]) };
}
type Dic = Record<string, unknown>;
const dic = (x: unknown): Dic => (x && typeof x === 'object' && !Array.isArray(x) ? x as Dic : {});
const entre = (x: unknown, a: number, b: number, d: number) => typeof x === 'number' && Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : d;

export function abrirEstado(json: string): Estado {
  const r = dic(JSON.parse(json)), e = estadoInicial();
  if (r.formato !== 'poeta-estado' && r.formato !== 'vigia-estado') throw new Error(`No es un archivo de datos de ${MARCA}.`);
  if (r.v !== 1) throw new Error(`Los datos son de una versión más nueva de ${MARCA}.`);
  if (r.personaje) e.personaje = importarPersonaje(JSON.stringify(r.personaje));
  if (Array.isArray(r.etapas)) e.etapas = r.etapas.filter(x => { const d = dic(x); return typeof d.id === 'string' && Array.isArray(d.pasivas) && Array.isArray(d.habilidades) && d.equipo; }) as Etapa[];
  e.etapaId = typeof r.etapaId === 'string' ? r.etapaId : null;
  e.filtro = abrirFiltro(r.filtro);
  const a = dic(r.ajustes), t = dic(a.teclas), g = dic(a.reglas);
  e.ajustes.teclas = leerTeclas(t);
  e.ajustes.segundos = a.paneles ? entre(a.segundos, 0, 120, 0) : 0; e.ajustes.opacidad = entre(a.opacidad, 0.4, 1, 0.92);
  // Hasta la 0.12 había un solo panel, que es el de lo siguiente.
  const ps = dic(a.paneles);
  for (const k of ['objeto', 'siguiente'] as const) { const x = dic(ps[k]), pos = dic(a.paneles ? x.pos : k === 'siguiente' ? a.panelPos : null); e.ajustes.paneles[k] = { visible: k === 'objeto' ? false : a.paneles ? x.visible !== false : a.panelVisible !== false, pos: typeof pos.x === 'number' && typeof pos.y === 'number' ? { x: pos.x, y: pos.y } : null }; }
  // Antes de la 0.11 no se preguntaba: lo que se apagó sigue apagado y lo demás se pregunta.
  e.ajustes.permisos = { ...(a.datosDiarios === false && { precios: false }), ...(a.imagenes === false && { imagenes: false }), ...leerPermisos(a.permisos) };
  e.ajustes.registro = typeof a.registro === 'string' ? a.registro : null;
  e.ajustes.reglas.resistenciaObjetivo = entre(g.resistenciaObjetivo, 0, 90, 75); e.ajustes.reglas.resistenciaPrimerPaso = entre(g.resistenciaPrimerPaso, 0, 90, 30);
  const orden = Array.isArray(g.orden) ? g.orden.filter((c): c is Categoria => typeof c === 'string' && Object.hasOwn(CATEGORIAS, c)) : [];
  if (new Set(orden).size === Object.keys(CATEGORIAS).length) e.ajustes.reglas.orden = orden;
  const b = dic(r.bis);
  if (typeof b.nivel === 'number' && typeof b.datos === 'string' && b.bis && typeof b.bis === 'object') e.bis = b as unknown as BisVisto;
  if (e.bis && Array.isArray(r.avisosBis)) e.avisosBis = r.avisosBis.filter(x => { const y = dic(x); return [y.ranura, y.antes, y.ahora].every(z => typeof z === 'string'); }) as CambioBis[];
  return e;
}
export { personajeVacio as nuevoPersonaje, importarPersonaje };
