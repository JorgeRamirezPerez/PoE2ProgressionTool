// Lo que la app guarda en el disco.
import { MARCA } from '../marca.ts';
import { importarPersonaje, personajeVacio, type Personaje } from './personaje.ts';
import { etapaParaNivel, ordenar, type Etapa } from './build.ts';
import type { BisVisto, CambioBis } from './tiers.ts';
import { abrirFiltro, filtroInicial, type EstadoFiltro } from './filtro.ts';
import { leerPermisos, type Permisos } from './permisos.ts';
import { CATEGORIAS, REGLAS, type Categoria, type Reglas } from './reglas.ts';

export interface Teclas { valorar: string; panel: string; mover: string }
export interface Ajustes { teclas: Teclas; reglas: Reglas; segundos: number; opacidad: number; panelVisible: boolean; panelPos: { x: number; y: number } | null; permisos: Permisos; /** Dónde está el registro del juego, si no está en el sitio habitual. */ registro: string | null }
export interface Estado { formato: 'vigia-estado'; v: 1; personaje: Personaje | null; etapas: Etapa[]; etapaId: string | null; ajustes: Ajustes; bis: BisVisto | null; avisosBis: CambioBis[]; filtro: EstadoFiltro }
export const TECLAS: Teclas = { valorar: 'F6', panel: 'F7', mover: 'F8' };
export const estadoInicial = (): Estado => ({ formato: 'vigia-estado', v: 1, personaje: null, etapas: [], etapaId: null, bis: null, avisosBis: [], filtro: filtroInicial(),
  ajustes: { teclas: { ...TECLAS }, reglas: structuredClone(REGLAS), segundos: 12, opacidad: 0.92, panelVisible: true, panelPos: null, permisos: {}, registro: null } });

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
  if (r.formato !== 'vigia-estado') throw new Error(`No es un archivo de datos de ${MARCA}.`);
  if (r.v !== 1) throw new Error(`Los datos son de una versión más nueva de ${MARCA}.`);
  if (r.personaje) e.personaje = importarPersonaje(JSON.stringify(r.personaje));
  if (Array.isArray(r.etapas)) e.etapas = r.etapas.filter(x => { const d = dic(x); return typeof d.id === 'string' && Array.isArray(d.pasivas) && Array.isArray(d.habilidades) && d.equipo; }) as Etapa[];
  e.etapaId = typeof r.etapaId === 'string' ? r.etapaId : null;
  e.filtro = abrirFiltro(r.filtro);
  const a = dic(r.ajustes), t = dic(a.teclas), g = dic(a.reglas), pos = dic(a.panelPos);
  for (const k of ['valorar', 'panel', 'mover'] as const) if (typeof t[k] === 'string' && /^[\w+]{1,40}$/.test(t[k])) e.ajustes.teclas[k] = t[k];
  e.ajustes.segundos = entre(a.segundos, 3, 60, 12); e.ajustes.opacidad = entre(a.opacidad, 0.4, 1, 0.92);
  e.ajustes.panelVisible = a.panelVisible !== false;
  // Antes de la 0.11 no se preguntaba: lo que se apagó sigue apagado y lo demás se pregunta.
  e.ajustes.permisos = { ...(a.datosDiarios === false && { precios: false }), ...(a.imagenes === false && { imagenes: false }), ...leerPermisos(a.permisos) };
  e.ajustes.registro = typeof a.registro === 'string' ? a.registro : null;
  if (typeof pos.x === 'number' && typeof pos.y === 'number') e.ajustes.panelPos = { x: pos.x, y: pos.y };
  e.ajustes.reglas.resistenciaObjetivo = entre(g.resistenciaObjetivo, 0, 90, 75); e.ajustes.reglas.resistenciaPrimerPaso = entre(g.resistenciaPrimerPaso, 0, 90, 30);
  const orden = Array.isArray(g.orden) ? g.orden.filter((c): c is Categoria => typeof c === 'string' && Object.hasOwn(CATEGORIAS, c)) : [];
  if (new Set(orden).size === Object.keys(CATEGORIAS).length) e.ajustes.reglas.orden = orden;
  const b = dic(r.bis);
  if (typeof b.nivel === 'number' && typeof b.datos === 'string' && b.bis && typeof b.bis === 'object') e.bis = b as unknown as BisVisto;
  if (e.bis && Array.isArray(r.avisosBis)) e.avisosBis = r.avisosBis.filter(x => { const y = dic(x); return [y.ranura, y.antes, y.ahora].every(z => typeof z === 'string'); }) as CambioBis[];
  return e;
}
export { personajeVacio as nuevoPersonaje, importarPersonaje };
