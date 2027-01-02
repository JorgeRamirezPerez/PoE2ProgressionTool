// Base de datos de objetos: bases, afijos con sus grados, únicos y zonas. Se genera con «npm run catalogo».
import { leerModificador, type Ambito, type Clave } from './modificadores.ts';
import { ambitoDe, leerObjeto, type ClaseObjeto, type Objeto, type Propiedades } from './objetos.ts';

import type { Runa } from './runas.ts';

export interface Fuente { nombre: string; url: string; licencia: string; aporta: string }
export interface Base {
  id: string; en: string; es: string | null; clase: ClaseObjeto; tipo: string; tipoEs: string | null;
  nivel: number;              // el que pide para ponérsela
  cae: number;                // nivel de zona desde el que puede caer
  req: { s: number | null; d: number | null; i: number | null };
  props: Propiedades; implicitos: string[]; implicitosEs: string[]; etiquetas: string[];
  grupo: number;              // índice en `grupos`: qué afijos admite
  arte: string | null;        // ruta de su imagen en el juego, sin extensión
}
export interface Tier { t: number; nivel: number; nombre: string | null; en: string; es: string | null; rangos: [number, number][]; claves: (Clave | null)[] }
/** T1 es el mejor. Los grados son los de esa clase de pieza: un anillo llega a menos vida que un cinturón. */
/** `mercado` lleva, por cada línea del texto, su identificador en el mercado oficial. */
export interface Afijo { id: string; tipo: 'prefijo' | 'sufijo'; grupo: string; mercado: (string | null)[]; tiers: Tier[] }
export interface Unico { en: string; es: string | null; base: string; nivel: number; lineas: string[]; lineasEs: (string | null)[]; origen: string | null; obtenible: boolean; variantes: boolean; arte: string | null }
export interface Zona { id: string; nombre: string; en: string; acto: number; nivel: number; punto: boolean }
export interface Catalogo { version: string; fecha: string; fuentes: Fuente[]; bases: Base[]; afijos: Afijo[]; grupos: number[][]; unicos: Unico[]; zonas: Zona[]; gemas: Record<string, string>; otros: Record<string, string>; /** Falta en los catálogos generados antes de la 0.14. */ runas?: Runa[] }

const igual = (a: string | null | undefined, b: string) => !!a && a.toLowerCase() === b.toLowerCase();
export const buscarBase = (c: Catalogo, nombre: string): Base | null => c.bases.find(b => igual(b.en, nombre) || igual(b.es, nombre)) ?? null;
export const buscarUnico = (c: Catalogo, nombre: string): Unico | null => c.unicos.find(u => igual(u.en, nombre) || igual(u.es, nombre)) ?? null;
/** Prefijos y sufijos que pueden salir en esa base. */
export const afijosDe = (c: Catalogo, b: Base): Afijo[] => (c.grupos[b.grupo] ?? []).map(i => c.afijos[i]!);
/** Mejor grado que puede salir en un objeto de ese nivel, o null si todavía no puede salir ninguno. */
export const mejorTier = (a: Afijo, nivelObjeto: number): Tier | null => a.tiers.find(t => t.nivel <= nivelObjeto) ?? null;

const RANGO = /\((-?[\d.]+)-(-?[\d.]+)\)/g;
/** Pone números concretos a un texto con rangos. `tirada` va de 0 (mínimo) a 1 (máximo). */
export function conTirada(texto: string, tirada = 0.5): string {
  return texto.replace(RANGO, (_, a: string, b: string) => {
    const x = Number(a), y = Number(b), d = /\.\d/.test(a + b) ? 10 : 1;
    return String(Math.round((x + (y - x) * tirada) * d) / d);
  }).replace(/\+-/g, '-');
}
/** Plantilla del texto, sin cifras ni rangos, para reconocer a qué afijo pertenece una línea. */
export const plantilla = (s: string) => s.replace(/[+-]?\d+(?:[.,]\d+)?(?:\([^)]*\))?|\([^)]*\)/g, '#').replace(/\+#/g, '#').replace(/# %/g, '#%').toLowerCase().trim();
export const cifras = (s: string) => [...s.replace(/(\d)\([^)]*\)/g, '$1').matchAll(/-?\d+(?:[.,]\d+)?/g)].map(m => Math.abs(Number(m[0].replace(',', '.'))));

/** Grado de una línea copiada del juego en esa base. Null si no es un afijo normal o encajan varios. */
export function gradoDe(c: Catalogo, b: Base, linea: string): { afijo: Afijo; tier: Tier } | null {
  const k = plantilla(linea), n = cifras(linea), hallados: { afijo: Afijo; tier: Tier }[] = [];
  for (const afijo of afijosDe(c, b)) for (const tier of afijo.tiers) {
    if (plantilla(tier.en) !== k && (!tier.es || plantilla(tier.es) !== k)) continue;
    if (tier.rangos.length === n.length && tier.rangos.every(([x, y], i) => n[i]! >= Math.min(Math.abs(x), Math.abs(y)) && n[i]! <= Math.max(Math.abs(x), Math.abs(y)))) hallados.push({ afijo, tier });
  }
  return hallados.length === 1 ? hallados[0]! : null;
}

// ---------- En inglés ----------
/** El nombre en inglés, como en el juego, con el español al lado. */
export const ambos = (en: string, es: string | null | undefined): string => es && !igual(es, en) ? `${en} (${es})` : en;
/** Un texto con # en lugar de cada número, en una sola línea. */
export const sinCifras = (s: string): string => s.replace(/\n/g, ' · ').replace(/\([^)]*\)|\d+(?:[.,]\d+)?/g, '#');
/** La base de una pieza. Los objetos normales y mágicos la llevan dentro del nombre: «Anillo de topacio corpulento». */
export function baseDe(c: Catalogo, o: Objeto): Base | null {
  if (o.base) return buscarBase(c, o.base);
  const n = ` ${o.nombre.toLowerCase()} `;
  let mejor: Base | null = null, largo = 0;
  for (const b of c.bases) for (const x of [b.en, b.es]) if (x && x.length > largo && n.includes(` ${x.toLowerCase()} `)) { mejor = b; largo = x.length; }
  return mejor;
}
const lineas = new WeakMap<Catalogo, Map<string, string>>();
function lineasEnIngles(c: Catalogo): Map<string, string> {
  const ya = lineas.get(c);
  if (ya) return ya;
  const m = new Map<string, string>(), par = (en: string, es: string | null | undefined) => {
    const a = en.split('\n'), b = es?.split('\n') ?? [];
    if (a.length === b.length) b.forEach((l, i) => { const k = plantilla(l); if (!m.has(k)) m.set(k, a[i]!); });
  };
  for (const a of c.afijos) for (const t of a.tiers) par(t.en, t.es);
  for (const b of c.bases) b.implicitos.forEach((l, i) => par(l, b.implicitosEs[i]));
  for (const u of c.unicos) u.lineas.forEach((l, i) => par(l, u.lineasEs[i]));
  lineas.set(c, m);
  return m;
}
/** Una línea copiada con el juego en español, como saldría en inglés. Si no la conoce, la deja igual. */
export function lineaEnIngles(c: Catalogo, linea: string): string {
  const en = lineasEnIngles(c).get(plantilla(linea)), suyos = linea.replace(/(\d)\([^)]*\)/g, '$1').match(/\d+(?:[.,]\d+)?/g) ?? [];
  if (!en) return linea;
  let i = 0;
  const s = en.replace(/\(-?[\d.]+-(-?)[\d.]+\)|\d+(?:\.\d+)?/g, () => suyos[i++]?.replace(',', '.') ?? '#');
  return i === suyos.length && /-\d/.test(s) === /(?:^|[^\d)])-\d/.test(linea) ? s : linea;
}
/** El objeto con su base, su nombre y sus propiedades en inglés. Un nombre en español que no se puede traducir queda al lado. */
export function nombrar(c: Catalogo, o: Objeto): Objeto {
  const u = o.rareza === 'unique' ? buscarUnico(c, o.nombre) : null, b = baseDe(c, o), suyo = o.rareza === 'normal' || o.rareza === 'magic';
  const mods = o.mods.map(m => { const texto = lineaEnIngles(c, m.texto); return texto === m.texto ? m : { ...m, texto }; });
  const enIngles = !b || o.nombre.toLowerCase().includes(b.en.toLowerCase());
  return { ...o, mods, sinLeer: o.sinLeer.map(l => lineaEnIngles(c, l)), base: b?.en ?? o.base, nombre: u ? u.en : suyo && !enIngles ? ambos(b.en, o.nombre) : o.nombre };
}
export const nombrarTodo = <P extends { objetos: Record<string, Objeto> }>(c: Catalogo, p: P): P => ({ ...p, objetos: Object.fromEntries(Object.entries(p.objetos).map(([k, o]) => [k, nombrar(c, o)])) });

export interface LineaPieza { texto: string; tipo?: 'prefijo' | 'sufijo'; t?: number }
const TIPO_EN = { prefijo: 'Prefix', sufijo: 'Suffix' };
/**
 * Monta una pieza con la ficha que enseñaría el juego y la pasa por el mismo lector que las copiadas,
 * así sus cifras salen de un único sitio.
 */
export function montar(b: Base, rareza: 'Normal' | 'Magic' | 'Rare' | 'Unique', nombre: string, lineas: LineaPieza[], id = '', nivel = b.nivel, calidad = 0): Objeto {
  const ambito: Ambito = ambitoDe(b.clase), t: Partial<Record<Clave, number>> = {};
  for (const l of lineas.flatMap(x => x.texto.split('\n'))) for (const [k, n] of Object.entries(leerModificador(l, ambito).locales)) t[k as Clave] = (t[k as Clave] ?? 0) + n;
  const p = b.props, f = (lo: number, n: number) => Math.round(lo * (1 + n / 100) * (1 + calidad / 100)), ficha: string[] = calidad ? [`Quality: +${calidad}%`] : [];
  if (p.phys) ficha.push(`Physical Damage: ${f(p.phys[0] + (t.wlo ?? 0), t.ipd ?? 0)}-${f(p.phys[1] + (t.whi ?? 0), t.ipd ?? 0)}`);
  const ele = [...(p.ele ?? []).map(x => x.join('-')), ...(ambito === 'arma' ? lineas.flatMap(l => l.texto.split('\n')).flatMap(l => { const m = l.match(/^(?:Adds ([\d.]+) to ([\d.]+) (?:Fire|Cold|Lightning|Chaos) Damage|Agrega de ([\d.,]+) a ([\d.,]+) de daño de (?:fuego|hielo|rayo|caos))$/i); return m ? [`${m[1] ?? m[3]}-${m[2] ?? m[4]}`] : []; }) : [])];
  if (ele.length) ficha.push(`Elemental Damage: ${ele.join(', ')}`);
  const masCrit = ambito === 'arma' ? lineas.flatMap(l => l.texto.split('\n')).reduce((a, l) => a + Number(l.match(/^\+([\d.]+)% to Critical Hit Chance$/i)?.[1] ?? 0), 0) : 0;
  if (p.crit) ficha.push(`Critical Hit Chance: ${((p.crit + masCrit) * (1 + (t.wcr ?? 0) / 100)).toFixed(2)}%`);
  if (p.aps) ficha.push(`Attacks per Second: ${(p.aps * (1 + (t.was ?? 0) / 100)).toFixed(2)}`);
  const ar = f((p.ar ?? 0) + (t.lar ?? 0), t.def ?? 0), ev = f((p.ev ?? 0) + (t.lev ?? 0), t.def ?? 0), es = f((p.es ?? 0) + (t.les ?? 0), t.def ?? 0);
  if (ar) ficha.push(`Armour: ${ar}`);
  if (ev) ficha.push(`Evasion Rating: ${ev}`);
  if (es) ficha.push(`Energy Shield: ${es}`);
  const pide = [nivel > 1 ? `Level ${nivel}` : '', b.req.s ? `${b.req.s} Str` : '', b.req.d ? `${b.req.d} Dex` : '', b.req.i ? `${b.req.i} Int` : ''].filter(Boolean);
  const secciones = [
    [`Item Class: ${b.tipo}`, `Rarity: ${rareza}`, nombre, ...(rareza === 'Rare' || rareza === 'Unique' ? [b.en] : [])], ficha, pide.length ? [`Requires: ${pide.join(', ')}`] : [],
    // Una frase partida en dos líneas: «…inflict Corrupted Blood on / Hit equal to…».
    b.implicitos.filter(Boolean).join('\n').replace(/ on\n(?=Hit )/g, ' on ').split('\n').filter(Boolean).map(l => `${conTirada(l)} (implicit)`),
    lineas.flatMap(l => l.tipo ? [`{ ${TIPO_EN[l.tipo]} Modifier "" (Tier: ${l.t}) }`, ...l.texto.split('\n')] : l.texto.split('\n')),
  ];
  const o = leerObjeto(secciones.filter(s => s.length).map(s => s.join('\n')).join('\n--------\n'), id);
  o.base = b.en;
  return o;
}
