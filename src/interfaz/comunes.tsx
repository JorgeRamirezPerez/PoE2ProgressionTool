import type { ComponentChildren } from 'preact';
import type { Cuanto } from '../nucleo/mejoras.ts';
import type { Estado } from '../nucleo/estado.ts';
import type { Etapa } from '../nucleo/build.ts';
import type { Personaje } from '../nucleo/personaje.ts';
import type { Objeto } from '../nucleo/objetos.ts';
import type { EstadoLinea, FilaPieza } from '../nucleo/comparar.ts';
import type { Historial } from './historial.ts';
import type { EnJuego, Puente } from '../principal/contrato.ts';
import { Barra, Icono, iconoClave, iconoTexto, Tecla, type Imagen } from './visual.tsx';

declare global { interface Window { poeta: Puente } }
export type Pantalla = 'personaje' | 'dano' | 'mejoras' | 'gemas' | 'arbol' | 'probar' | 'alijo' | 'buscar' | 'filtro' | 'numeros' | 'ajustes';
export interface Contexto {
  estado: Estado; p: Personaje; etapa: Etapa | null; img: Imagen;
  gema(nombre: string): string | null;
  cambiar(f: (e: Estado) => Estado, mensaje?: string): void;
  personaje(f: (p: Personaje) => Personaje, mensaje?: string): void;
  /** Lo que dice el registro del juego, si hay permiso. */
  enJuego: EnJuego;
  ir(x: Pantalla): void;
  probar(x: Prueba | null): void;
  prueba: Prueba | null; recientes: Reciente[];
  historial: Historial; volver(hacia: 'atras' | 'adelante', veces?: number): void;
  /** Este ordenador copia el objeto con una sola tecla y lo has permitido. */
  copia: boolean;
  alijo: ModoAlijo; ponerAlijo(x: Partial<ModoAlijo>): void;
  mejora: string | null; verMejora(id: string | null): void;
}
/** Dónde se guarda lo que lees y, si repasas una pestaña, cuáles has vuelto a ver. */
export interface ModoAlijo { pestana: string; ultimo: string | null; id: string | null; leidos: number; repaso: { pestana: string; vistos: string[] } | null }
/** Un objeto leído con una tecla desde que se abrió la app. */
export interface Reciente { objeto: Objeto; hora: string }
export interface Prueba { equipo: Personaje['equipo'] | null; objeto: Objeto | null; titulo: string }

export function Antes({ filas }: { filas: Cuanto[] }) {
  return <div class="antes">{filas.map(c => { const i = iconoTexto(c.que); return <div key={c.que} class={c.bueno === null ? '' : c.bueno ? 'sube' : 'baja'}><Icono n={i} t={20} c={`c-${i}`} /><span>{c.que}{c.certeza === 'desconocido' && <span class="suave"> (sin calcular)</span>}</span>
    <span class="num suave">{c.antes}</span><span class="flecha" aria-label={c.bueno === null ? 'pasa a' : c.bueno ? 'mejora a' : 'empeora a'}>{c.bueno === null ? '▸' : c.bueno ? '▲' : '▼'}</span><b class="num">{c.despues}</b></div>; })}</div>;
}
const SIGNO: Record<EstadoLinea, [string, string, string]> = { cumple: ['✓', 'bien', 'Cumple'], parcial: ['◐', 'medio', 'A medias'], falta: ['✕', 'mal', 'Falta'], 'sin-leer': ['?', 'suave', 'La app no sabe compararla'] };
/** Cada propiedad de la guía con su barra: lo que tienes sobre lo que pide. */
export const LineasGuia = ({ f }: { f: FilaPieza }) => <div class="lineas">{f.lineas.map(l => { const [s, c, t] = SIGNO[l.estado], i = l.claves[0] ? iconoClave(l.claves[0]) : iconoTexto(l.texto); return <div key={l.texto} title={l.texto}>
  <Icono n={i} t={18} c={`c-${i}`} /><span>{l.etiqueta}</span><span class="num peq">{l.estado === 'sin-leer' ? '' : <><b>{l.tuyo}</b> <span class="guia">/ {l.pide}</span></>}</span><span class={`signo ${c}`} aria-label={t} title={t}>{s}</span>{l.estado !== 'sin-leer' && <Barra v={l.proporcion} max={1} c={c} />}</div>; })}</div>;
/** Cabecera de una pantalla, sobre la escena. Los botones van a la derecha. */
export const Cabecera = ({ sobre, t, children }: { sobre?: ComponentChildren; t: string; children?: ComponentChildren }) => <header class="quien"><div>{sobre && <span class="suave">{sobre}</span>}<h1>{t}</h1></div><span class="hueco" />{children}</header>;
export const Pasos = ({ ctx }: { ctx: Contexto }) => { const { atras, adelante } = ctx.historial, a = atras.at(-1), b = adelante.at(-1); return <span class="pasos-h"><button aria-label="Deshacer" disabled={!a} data-info={a ? `Deshacer|${a.texto}|Ctrl+Z` : undefined} onClick={() => ctx.volver('atras')}><Icono n="deshacer" t={17} /></button><button aria-label="Rehacer" disabled={!b} data-info={b ? `Rehacer|${b.texto}|Ctrl+Y` : undefined} onClick={() => ctx.volver('adelante')}><Icono n="rehacer" t={17} /></button></span>; };
/** Cómo se lee un objeto con esa tecla, según si la app puede copiarlo sola. */
export const ComoLeer = ({ ctx, tecla }: { ctx: Contexto; tecla: string }) => ctx.copia ? <>Pon el ratón encima de un objeto en el juego y pulsa <Tecla>{tecla}</Tecla></> : <>Pon el ratón encima de un objeto en el juego, cópialo con <Tecla>Ctrl+Alt+C</Tecla> y pulsa <Tecla>{tecla}</Tecla></>;
export const Nombre = ({ o }: { o: Objeto }) => <span class={`rareza-${o.rareza ?? 'normal'}`}>{o.nombre}</span>;
export const Aviso = ({ children, mal }: { children: ComponentChildren; mal?: boolean }) => <div class={`aviso ${mal ? 'mal' : ''}`}><Icono n="aviso" t={18} /><div>{children}</div></div>;
export const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
