// Lo que se dicen la ventana, el panel y el proceso principal.
import type { Estado } from '../nucleo/estado.ts';
import type { Veredicto } from '../nucleo/veredicto.ts';
import type { Nivel } from '../nucleo/tiers.ts';
import type { Precios, Recomendados } from '../nucleo/alternativas.ts';
import type { Cuanto } from '../nucleo/mejoras.ts';

export interface ArchivoAbierto { nombre: string; texto: string }
export interface VistaPanel {
  accion: { titulo: string; corto: string; cuanto: Cuanto[] } | null;
  veredicto: { nombre: string; v: Veredicto; nota?: { nivel: Nivel; frase: string } } | null;
  movible: boolean; opacidad: number; teclas: { valorar: string; panel: string; mover: string };
}
export interface Arranque { estado: string | null; aviso: string | null; version: string; teclasFallidas: string[]; imagenes: Record<string, string>; precios: Precios | null; recomendados: Recomendados | null }
export interface Puente {
  arrancar(): Promise<Arranque>;
  guardar(estado: Estado): Promise<{ teclasFallidas: string[]; error: string | null }>;
  abrirArchivos(): Promise<ArchivoAbierto[]>;
  exportar(nombre: string, texto: string): Promise<string | null>;
  leerPortapapeles(): Promise<string>;
  abrirEnlace(url: string): void;
  panel(visible: boolean): void;
  alLeerObjeto(f: (texto: string) => void): void;
  alCambiarPanel(f: (visible: boolean, pos: { x: number; y: number } | null) => void): void;
}
export interface PuentePanel { alPintar(f: (v: VistaPanel) => void): void; listo(): void }
