// Lo que se dicen la ventana, el panel y el proceso principal.
import type { Estado } from '../nucleo/estado.ts';
import type { Veredicto } from '../nucleo/veredicto.ts';
import type { Nivel } from '../nucleo/tiers.ts';
import type { Precios, Recomendados } from '../nucleo/alternativas.ts';
import type { Origen } from '../nucleo/filtro.ts';
import type { Juego } from '../nucleo/registro.ts';
import type { Cuanto } from '../nucleo/mejoras.ts';

export interface ArchivoAbierto { nombre: string; texto: string }
export interface VistaPanel {
  accion: { titulo: string; corto: string; cuanto: Cuanto[] } | null;
  veredicto: { nombre: string; v: Veredicto; nota?: { nivel: Nivel; frase: string } } | null;
  movible: boolean; opacidad: number; teclas: { valorar: string; panel: string; mover: string };
}
/** fallo: la última vez no se pudo bajar todo y se usa lo que había. */
export interface DatosDelDia { precios: Precios | null; recomendados: Recomendados | null; fallo: boolean }
/** ajeno: hay un POETA.filter que no hizo la app. cambia: el que hay no es el que saldría ahora. */
export interface EstadoDelFiltro { origen: Origen | null; estado: 'falta' | 'al-dia' | 'cambia' | 'ajeno'; error: string | null }
/** archivo: el registro que se lee; null si no se encuentra o no hay permiso. */
export interface EnJuego extends Juego { archivo: string | null }
export interface Arranque { enJuego: EnJuego; estado: string | null; aviso: string | null; version: string; teclasFallidas: string[]; imagenes: Record<string, string>; datos: DatosDelDia }
export interface Puente {
  arrancar(): Promise<Arranque>;
  guardar(estado: Estado): Promise<{ teclasFallidas: string[]; error: string | null }>;
  abrirArchivos(): Promise<ArchivoAbierto[]>;
  exportar(nombre: string, texto: string): Promise<string | null>;
  /** null si el jugador no lo ha permitido. */
  leerPortapapeles(): Promise<string | null>;
  /** Elige a mano el registro del juego. Devuelve null si se cancela o no es ese archivo. */
  elegirRegistro(): Promise<string | null>;
  alCambiarJuego(f: (j: EnJuego) => void): void;
  /** La imagen original de una ruta `arte` del catálogo, o null si no se puede tener. */
  imagen(arte: string): Promise<string | null>;
  /** Mira la carpeta del juego sin escribir. */
  verFiltro(): Promise<EstadoDelFiltro>;
  /** Escribe POETA.filter con lo guardado. */
  hacerFiltro(): Promise<EstadoDelFiltro>;
  abrirEnlace(url: string): void;
  panel(visible: boolean): void;
  alCambiarDatos(f: (d: DatosDelDia) => void): void;
  alLeerObjeto(f: (texto: string) => void): void;
  alCambiarPanel(f: (visible: boolean, pos: { x: number; y: number } | null) => void): void;
}
export interface PuentePanel { alPintar(f: (v: VistaPanel) => void): void; listo(): void }
