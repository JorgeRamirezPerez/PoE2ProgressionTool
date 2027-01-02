// Lo que se dicen la ventana, el panel y el proceso principal.
import type { Estado, NombrePanel, Paneles, Teclas } from '../nucleo/estado.ts';
import type { Veredicto } from '../nucleo/veredicto.ts';
import type { Nivel } from '../nucleo/tiers.ts';
import type { Precios, Recomendados } from '../nucleo/alternativas.ts';
import type { Origen } from '../nucleo/filtro.ts';
import type { Juego } from '../nucleo/registro.ts';
import type { Valor } from '../nucleo/mercado.ts';
import type { Cuanto } from '../nucleo/mejoras.ts';

export interface ArchivoAbierto { nombre: string; texto: string }
/** Lo que enseña el panel del objeto después de leerlo con una tecla. */
export interface Leido { nombre: string; base: string | null; hora: string; v: Veredicto; nota?: { nivel: Nivel; frase: string } }
/** pide: lo que lleva la búsqueda preparada; sinBuscar: lo suyo que no lleva. valor: el publicado, que los objetos raros no tienen. busca: si hay una búsqueda que abrir. */
export interface EnMercado { nombre: string; hora: string; pide: string[]; sinBuscar: string[]; bastan: number | null; valor: Valor | null; busca: boolean }
/** Un mensaje corto: guardado, nada bajo el ratón… */
export interface AvisoPanel { titulo: string; texto: string; hora: string; bien: boolean }
/** Con qué tecla se ha leído un objeto y, por tanto, dónde se enseña en la ventana. */
export type Lectura = 'valorar' | 'mercado' | 'guardar';
export interface VistaPanel {
  que: NombrePanel;
  accion: { titulo: string; corto: string; cuanto: Cuanto[] } | null;
  leido: Leido | null; mercado: EnMercado | null; aviso: AvisoPanel | null;
  /** Basta una tecla, sin copiar antes. */
  copia: boolean;
  movible: boolean; opacidad: number; teclas: Teclas;
}
/** fallo: la última vez no se pudo bajar todo y se usa lo que había. */
export interface DatosDelDia { precios: Precios | null; recomendados: Recomendados | null; fallo: boolean }
/** ajeno: hay un POETA.filter que no hizo la app. cambia: el que hay no es el que saldría ahora. */
export interface EstadoDelFiltro { origen: Origen | null; estado: 'falta' | 'al-dia' | 'cambia' | 'ajeno'; error: string | null }
/** archivo: el registro que se lee; null si no se encuentra o no hay permiso. */
export interface EnJuego extends Juego { archivo: string | null }
export interface Arranque { /** Este ordenador puede copiar el objeto con una sola tecla. */ puedeCopiar: boolean; enJuego: EnJuego; estado: string | null; aviso: string | null; version: string; teclasFallidas: string[]; imagenes: Record<string, string>; datos: DatosDelDia }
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
  panel(cual: NombrePanel, visible: boolean): void;
  /** Devuelve los dos paneles a su sitio de siempre. */
  recolocarPaneles(): void;
  /** Cierra la app y la vuelve a abrir. */
  reiniciar(): void;
  /** Se ha cambiado el programa por otra versión mientras estaba abierto. */
  alCambiarVersion(f: () => void): void;
  alCambiarDatos(f: (d: DatosDelDia) => void): void;
  alLeerObjeto(f: (texto: string, con: Lectura) => void): void;
  alCambiarPanel(f: (p: Paneles) => void): void;
}
export interface PuentePanel { alPintar(f: (v: VistaPanel) => void): void; listo(): void; alto(px: number): void; arrastrar(fase: 'coge' | 'mueve' | 'suelta'): void; dejar(): void }
