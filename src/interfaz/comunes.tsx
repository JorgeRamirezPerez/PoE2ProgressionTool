import type { ComponentChildren } from 'preact';
import type { Cuanto } from '../nucleo/mejoras.ts';
import type { Estado } from '../nucleo/estado.ts';
import type { Etapa } from '../nucleo/build.ts';
import type { Personaje } from '../nucleo/personaje.ts';
import type { Objeto } from '../nucleo/objetos.ts';
import type { Puente } from '../principal/contrato.ts';

declare global { interface Window { vigia: Puente } }
export type Pantalla = 'build' | 'probar' | 'numeros' | 'ajustes';
export interface Contexto {
  estado: Estado; p: Personaje; etapa: Etapa | null;
  cambiar(f: (e: Estado) => Estado, mensaje?: string): void;
  personaje(f: (p: Personaje) => Personaje, mensaje?: string): void;
  ir(x: Pantalla): void;
  probar(x: Prueba | null): void;
  prueba: Prueba | null;
}
export interface Prueba { equipo: Personaje['equipo'] | null; objeto: Objeto | null; titulo: string }

export function Antes({ filas }: { filas: Cuanto[] }) {
  return <table><thead><tr><th>Qué</th><th style="text-align:right">Ahora</th><th style="text-align:right">Después</th></tr></thead><tbody>
    {filas.map(c => <tr key={c.que}><td>{c.que}{c.certeza === 'desconocido' && <span class="suave"> (sin calcular)</span>}</td><td class="n">{c.antes}</td>
      <td class={`n ${c.bueno === null ? 'suave' : c.bueno ? 'bien' : 'mal'}`}>{c.bueno === null ? '' : c.bueno ? '▲ ' : '▼ '}{c.despues}</td></tr>)}
  </tbody></table>;
}
export const Nombre = ({ o }: { o: Objeto }) => <span class={`rareza-${o.rareza ?? 'normal'}`}>{o.nombre}</span>;
export const Aviso = ({ children, mal }: { children: ComponentChildren; mal?: boolean }) => <div class={`aviso ${mal ? 'mal' : ''}`}>{children}</div>;
export const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
