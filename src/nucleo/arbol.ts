// Árbol de pasivas: qué conservar, qué falta, qué sobra y cuáles son los siguientes puntos.
import type { Etapa } from './build.ts';
import type { Personaje } from './personaje.ts';

export type TipoNodo = 'menor' | 'notable' | 'clave' | 'atributo' | 'joya' | 'inicio';
export interface Nodo { n: string; s: string[]; x: number; y: number; t: TipoNodo; a?: string }
export interface DatosArbol {
  version: string; commit: string;
  nodos: Record<string, Nodo>;
  aristas: [string, string, number?, number?][];        // dos ids y, si es un arco, su centro
  clases: Record<string, { inicio: string; cambios: Record<string, { n: string; s: string[] }>; ascendencias: Record<string, string> }>;
}
export type Grafo = Map<string, string[]>;
export function grafo(d: DatosArbol): Grafo {
  const g: Grafo = new Map(Object.keys(d.nodos).map(k => [k, []]));
  for (const [a, b] of d.aristas) { g.get(a)?.push(b); g.get(b)?.push(a); }
  return g;
}
export const nodoDe = (d: DatosArbol, id: string, clase: string): Nodo | null => {
  const n = d.nodos[id];
  return n ? { ...n, ...d.clases[clase]?.cambios[id] } : null;
};
export const nombreAscendencia = (d: DatosArbol, id: string): string => {
  for (const c of Object.values(d.clases)) if (c.ascendencias[id]) return c.ascendencias[id];
  return id;
};
type Set012 = 0 | 1 | 2;
const compatible = (a: Set012, b: Set012) => a === 0 || a === b;

/** Camino más corto desde cualquiera de los orígenes (o desde el inicio de la clase). */
export function camino(d: DatosArbol, g: Grafo, clase: string, origenes: Iterable<string>, destino: string): string[] | null {
  const inicio = d.clases[clase]?.inicio, asc = d.nodos[destino]?.a;
  const previo = new Map<string, string | null>();
  for (const o of origenes) previo.set(o, null);
  if (inicio) previo.set(inicio, null);
  if (asc) for (const [id, n] of Object.entries(d.nodos)) if (n.a === asc && n.t === 'inicio') previo.set(id, null);
  const cola = [...previo.keys()];
  const iniciales = new Set(cola);
  for (let i = 0; i < cola.length; i++) {
    const u = cola[i]!;
    if (u === destino) {
      const c: string[] = [];
      for (let x: string | null | undefined = u; x && !iniciales.has(x); x = previo.get(x)) c.unshift(x);
      return c;
    }
    for (const v of g.get(u) ?? []) {
      const n = d.nodos[v]!;
      if (previo.has(v) || n.a !== asc || n.t === 'inicio') continue;
      previo.set(v, u); cola.push(v);
    }
  }
  return null;
}

export interface Reparto {
  conservar: string[]; faltan: string[];
  sobran: string[];          // no están en la guía y no son de atributo
  atributos: string[];       // de atributo que no están en la guía
  otroSet: string[];         // están en la guía, pero en otro set de armas
  sueltas: string[];         // marcadas sin conexión con el inicio
  desconocidas: string[];    // ids de la guía que no existen en esta versión del árbol
  ascendencia: { tuyas: string[]; guia: string[] };
}
export function repartir(d: DatosArbol, g: Grafo, p: Personaje, e: Etapa): Reparto {
  const meta = new Map(e.pasivas.map(x => [x.id, x.set]));
  const r: Reparto = { conservar: [], faltan: [], sobran: [], atributos: [], otroSet: [], sueltas: [], desconocidas: [], ascendencia: { tuyas: [], guia: [] } };
  for (const [id] of meta) {
    const n = d.nodos[id];
    if (!n) r.desconocidas.push(id); else if (n.a) r.ascendencia.guia.push(id); else if (p.pasivas[id] === undefined) r.faltan.push(id);
  }
  for (const [id, set] of Object.entries(p.pasivas)) {
    const n = d.nodos[id];
    if (!n) continue;
    if (n.a) { r.ascendencia.tuyas.push(id); continue; }
    const quiere = meta.get(id);
    if (quiere === undefined) (n.t === 'atributo' ? r.atributos : r.sobran).push(id);
    else if (quiere !== set) r.otroSet.push(id);
    else r.conservar.push(id);
  }
  r.sueltas = desconectadas(d, g, p);
  return r;
}
export function desconectadas(d: DatosArbol, g: Grafo, p: Personaje): string[] {
  const inicio = d.clases[p.clase]?.inicio, suyas = new Map(Object.entries(p.pasivas));
  if (!inicio) return [];
  const sueltas = new Set<string>();
  for (const set of [1, 2] as const) { // los puntos comunes y los de cada set se recorren juntos
    const visto = new Set([inicio]), cola = [inicio];
    for (let i = 0; i < cola.length; i++) for (const v of g.get(cola[i]!) ?? []) {
      const s = suyas.get(v);
      if (!visto.has(v) && s !== undefined && compatible(s, set)) { visto.add(v); cola.push(v); }
    }
    for (const [id, s] of suyas) if (d.nodos[id] && !d.nodos[id].a && compatible(s, set) && !visto.has(id)) sueltas.add(id);
  }
  return [...sueltas];
}

export interface Propuesta { id: string; set: Set012; hacia: string | null; faltanPara: number; puente: boolean }
/**
 * Siguientes puntos. El archivo no trae orden: primero va lo que ya pedían las etapas anteriores
 * y, dentro de cada una, lo que antes llega a una pasiva notable.
 */
export function proponer(d: DatosArbol, g: Grafo, p: Personaje, etapas: Etapa[], actual: Etapa, set: Set012, cuantos: number): Propuesta[] {
  const inicio = d.clases[p.clase]?.inicio;
  if (!inicio) return [];
  const meta = new Map(actual.pasivas.filter(x => compatible(x.set, set) && d.nodos[x.id] && !d.nodos[x.id]!.a).map(x => [x.id, x.set]));
  const turno = (id: string) => { const i = etapas.findIndex(e => e.pasivas.some(x => x.id === id)); return i < 0 ? 99 : i; };
  const tiene = new Set([inicio, ...Object.entries(p.pasivas).filter(([, s]) => compatible(s, set)).map(([id]) => id)]);
  const out: Propuesta[] = [];
  const pendiente = (v: string) => meta.get(v) === set && !tiene.has(v) && p.pasivas[v] === undefined;

  while (out.length < cuantos) {
    let mejor: { id: string; orden: [number, number]; hacia: string | null } | null = null;
    for (const u of tiene) for (const v of g.get(u) ?? []) {
      if (!pendiente(v)) continue;
      // Distancia, por pasivas pendientes de la guía, hasta la notable más cercana.
      let hacia: string | null = null, dist = 50;
      const visto = new Map([[v, 1]]), cola = [v];
      for (let i = 0; i < cola.length; i++) {
        const w = cola[i]!, t = d.nodos[w]!.t;
        if (t === 'notable' || t === 'clave') { hacia = w; dist = visto.get(w)!; break; }
        for (const z of g.get(w) ?? []) if (!visto.has(z) && pendiente(z)) { visto.set(z, visto.get(w)! + 1); cola.push(z); }
      }
      const orden: [number, number] = [turno(v), dist];
      if (!mejor || orden[0] < mejor.orden[0] || (orden[0] === mejor.orden[0] && orden[1] < mejor.orden[1])) mejor = { id: v, orden, hacia };
    }
    if (mejor) { tiene.add(mejor.id); out.push({ id: mejor.id, set, hacia: mejor.hacia, faltanPara: mejor.orden[1], puente: false }); continue; }
    // Lo tuyo no toca el resto de la ruta: se busca el puente más corto.
    let puente: string[] | null = null;
    const visto = new Map<string, string | null>([...tiene].map(x => [x, null])), cola = [...tiene];
    busca: for (let i = 0; i < cola.length; i++) for (const v of g.get(cola[i]!) ?? []) {
      const n = d.nodos[v]!;
      if (visto.has(v) || n.a || n.t === 'inicio' || (p.pasivas[v] !== undefined && !tiene.has(v))) continue;
      visto.set(v, cola[i]!);
      if (pendiente(v)) { puente = []; for (let x: string | null | undefined = v; x && !tiene.has(x); x = visto.get(x)) puente.unshift(x); break busca; }
      cola.push(v);
    }
    if (!puente) break;
    // Los puntos de un set no pagan pasivas comunes: esas van antes, con puntos comunes.
    if (set && puente.some(id => meta.get(id) === 0)) break;
    for (const id of puente) { if (out.length >= cuantos) break; tiene.add(id); out.push({ id, set, hacia: puente.at(-1)!, faltanPara: puente.length, puente: !meta.has(id) }); }
  }
  return out;
}
