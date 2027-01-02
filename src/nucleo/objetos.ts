// Lector del texto que el juego copia al portapapeles.
import { aNumero, leerModificador, limpiar, redondear, sumar, type Ambito, type Modificador, type TipoMod, type Valores } from './modificadores.ts';

export type ClaseObjeto = 'ring' | 'amulet' | 'dagger' | 'weapon' | 'offhand' | 'helm' | 'body' | 'gloves' | 'boots' | 'belt' | 'flask' | 'charm' | 'jewel' | 'gem' | 'other';
type Rareza = 'normal' | 'magic' | 'rare' | 'unique' | 'currency' | 'gem';
interface Requisitos { lvl: number | null; s: number | null; d: number | null; i: number | null }
export interface Propiedades { phys?: [number, number]; ele?: [number, number][]; crit?: number; aps?: number; ev?: number; es?: number; ar?: number; engarces?: string }
export interface Objeto {
  id: string;
  texto: string;
  clase: ClaseObjeto | null;
  rareza: Rareza | null;
  nombre: string;
  base: string | null;
  ilvl: number | null;
  calidad: number | null;
  req: Requisitos;
  props: Propiedades;
  mods: Modificador[];
  sinLeer: string[];
  stats: Valores;
  pdps: number | null;
  edps: number | null;
  avisos: string[];
  sinIdentificar: boolean;
  corrupto: boolean;
  huella: string;
  donde: string | null;
  nota: string | null;
  /** Ya no lo tienes. Se guarda para el historial y porque tu panel puede depender de él. */
  fuera: { como: 'vendido' | 'quitado'; fecha: string; precio: string | null } | null;
}

const CLASES: [RegExp, ClaseObjeto][] = [
  [/anillo|\brings?\b/i, 'ring'], [/amulet/i, 'amulet'], [/daga|dagger/i, 'dagger'], [/casco|helmet/i, 'helm'],
  [/guante|glove/i, 'gloves'], [/botas|boots/i, 'boots'], [/cintur|belt/i, 'belt'], [/frasco|flask/i, 'flask'],
  [/vial|charm/i, 'charm'], [/joya|jewel/i, 'jewel'], [/gema|\bgems?\b/i, 'gem'],
  [/escudo|shield|targe|foco|\bfoci\b|focus|carcaj|quiver|buckler|broquel/i, 'offhand'],
  [/armadura|pechera|body armour/i, 'body'],
  [/bast|bácul|stave|staff|espada|sword|hacha|\baxes?\b|maza|mace|lanza|spear|arco|\bbows?\b|ballesta|crossbow|cetro|sceptre|varita|wand|garra|claw|mayal|mangual|flail|trampa|\btraps?\b|talism/i, 'weapon'],
];
const RAREZAS: Record<string, Rareza> = {
  normal: 'normal', mágico: 'magic', magico: 'magic', magic: 'magic', raro: 'rare', rare: 'rare', único: 'unique', unico: 'unique', unique: 'unique',
  divisa: 'currency', currency: 'currency', gema: 'gem', gem: 'gem',
};
const INICIO = /(Clase de objeto|Item Class)\s*:/i;

export function separarObjetos(texto: string): string[] {
  const t = limpiar(texto);
  return t.split(/\n(?=(?:Clase de objeto|Item Class)\s*:)/i).filter(p => INICIO.test(p)).map(p => p.slice(p.search(INICIO)).trim());
}

const media = (p: [number, number]) => (p[0] + p[1]) / 2;
export const esArma = (c: ClaseObjeto | null) => c === 'dagger' || c === 'weapon';
const esArmadura = (c: ClaseObjeto | null) => c === 'helm' || c === 'body' || c === 'gloves' || c === 'boots' || c === 'offhand';
export const ambitoDe = (c: ClaseObjeto | null): Ambito => esArma(c) ? 'arma' : esArmadura(c) ? 'armadura' : 'global';

function huella(o: Objeto): string {
  const s = [o.nombre, o.base, o.ilvl, ...o.mods.map(m => m.texto.replace(/\([^)]*\)/g, '').toLowerCase())].join('|');
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

export function objetoVacio(id = ''): Objeto {
  return { id, texto: '', clase: null, rareza: null, nombre: '', base: null, ilvl: null, calidad: null, req: { lvl: null, s: null, d: null, i: null },
    props: {}, mods: [], sinLeer: [], stats: {}, pdps: null, edps: null, avisos: [], sinIdentificar: false, corrupto: false, huella: '', donde: null, nota: null, fuera: null };
}

export function leerObjeto(entrada: string, id = ''): Objeto {
  const o = objetoVacio(id);
  o.texto = limpiar(entrada).trim().slice(0, 8000);
  const secciones: string[][] = [[]];
  for (const l of o.texto.split('\n').map(s => s.trim())) {
    if (/^-{4,}$/.test(l)) secciones.push([]); else if (l) secciones.at(-1)!.push(l);
  }
  const nombres: string[] = [];
  for (const l of secciones[0]!) {
    let m: RegExpMatchArray | null;
    if ((m = l.match(/^(?:Clase de objeto|Item Class)\s*:\s*(.+)$/i))) o.clase = CLASES.find(([re]) => re.test(m![1]!))?.[1] ?? 'other';
    else if ((m = l.match(/^(?:Rareza|Rarity)\s*:\s*(.+)$/i))) o.rareza = RAREZAS[m[1]!.toLowerCase().trim()] ?? null;
    else nombres.push(l);
  }
  o.nombre = nombres[0] ?? '';
  o.base = o.rareza === 'rare' || o.rareza === 'unique' ? nombres[1] ?? null : null;
  if (!o.clase) o.avisos.push('No reconozco el texto. Cópialo desde el juego con el cursor sobre el objeto.');

  const ambito = ambitoDe(o.clase);
  for (const sec of secciones.slice(1)) {
    const resto = sec.filter(l => !leerPropiedad(l, o));
    if (resto.length < sec.length && resto.every(l => !/^\{/.test(l)) && !resto.some(l => leerModificador(l, ambito).conocido)) {
      // Sección de propiedades: lo que no se entienda queda a la vista.
      for (const l of resto) o.sinLeer.push(l);
      continue;
    }
    let tipo: TipoMod = 'explícito', grado: number | null = null;
    for (const l of resto) {
      const cab = l.match(/^\{\s*(.+?)\s*\}$/);
      if (cab) {
        const g = cab[1]!.match(/\((?:Grado|Tier|Rango)\s*:?\s*(\d+)\)/i);
        grado = g ? Number(g[1]) : null;
        tipo = /impl/i.test(cab[1]!) ? 'implícito' : /prefi/i.test(cab[1]!) ? 'prefijo' : /sufi|suffi/i.test(cab[1]!) ? 'sufijo' : /únic|uniq/i.test(cab[1]!) ? 'único' : 'explícito';
        continue;
      }
      if (/^(Haz clic derecho|Right click|Solo puede|Can only|Se rellena|Refills|Coloca|Place into)/i.test(l) || /^["«“]/.test(l)) continue;
      const mod = leerModificador(l, ambito, tipo, grado);
      o.mods.push(mod);
      if (!mod.conocido) o.sinLeer.push(mod.texto);
    }
  }
  for (const m of o.mods) sumar(o.stats, m.stats);
  for (const k of ['es', 'ev', 'ar'] as const) if (o.props[k]) o.stats[k] = (o.stats[k] ?? 0) + o.props[k]!;
  if (o.props.aps) {
    if (o.props.phys) o.pdps = redondear(media(o.props.phys) * o.props.aps);
    if (o.props.ele) o.edps = redondear(o.props.ele.reduce((a, p) => a + media(p), 0) * o.props.aps);
  }
  if (o.sinIdentificar) o.avisos.push('Sin identificar: todavía no se pueden leer sus modificadores.');
  o.huella = huella(o);
  return o;
}

function leerPropiedad(l: string, o: Objeto): boolean {
  let m: RegExpMatchArray | null;
  const rango = (a: string, b: string): [number, number] => [aNumero(a), aNumero(b)];
  if ((m = l.match(/^(?:Nivel de objeto|Item Level)\s*:\s*(\d+)/i))) o.ilvl = Number(m[1]);
  else if ((m = l.match(/^(?:Calidad|Quality)[^:]*:\s*\+?(\d+)%/i))) o.calidad = Number(m[1]);
  else if (/^(Requisitos|Requirements)\s*:?\s*$/i.test(l)) { /* cabecera */ }
  else if ((m = l.match(/^(?:Requiere|Requires)\s*:?\s*(.+)$/i))) leerRequisitos(m[1]!, o.req);
  else if ((m = l.match(/^(?:Nivel|Level)\s*:\s*(\d+)/i))) o.req.lvl = Number(m[1]);
  else if ((m = l.match(/^(?:Fue|Fuerza|Str|Strength)\s*:\s*(\d+)/i))) o.req.s = Number(m[1]);
  else if ((m = l.match(/^(?:Des|Destreza|Dex|Dexterity)\s*:\s*(\d+)/i))) o.req.d = Number(m[1]);
  else if ((m = l.match(/^(?:Int|Inteligencia|Intelligence)\s*:\s*(\d+)/i))) o.req.i = Number(m[1]);
  else if ((m = l.match(/^(?:Daño físico|Physical Damage)\s*:\s*([\d.,]+)-([\d.,]+)/i))) o.props.phys = rango(m[1]!, m[2]!);
  else if (/^(Daño (elemental|de fuego|de hielo|de rayo|de caos)|(Elemental|Fire|Cold|Lightning|Chaos) Damage)\s*:/i.test(l))
    (o.props.ele ??= []).push(...[...l.matchAll(/([\d.,]*\d)-([\d.,]*\d)/g)].map(x => rango(x[1]!, x[2]!)));
  else if ((m = l.match(/^(?:Probabilidad de impacto crítico|Critical Hit Chance)\s*:\s*([\d.,]+)%/i))) o.props.crit = aNumero(m[1]!);
  else if ((m = l.match(/^(?:Ataques por segundo|Attacks per Second)\s*:\s*([\d.,]+)/i))) o.props.aps = aNumero(m[1]!);
  else if ((m = l.match(/^(?:Evasión|Evasion Rating|Evasion)\s*:\s*(\d+)/i))) o.props.ev = Number(m[1]);
  else if ((m = l.match(/^(?:Escudo de energía|Energy Shield)\s*:\s*(\d+)/i))) o.props.es = Number(m[1]);
  else if ((m = l.match(/^(?:Armadura|Armour)\s*:\s*(\d+)/i))) o.props.ar = Number(m[1]);
  else if (/^(Corrupto|Corrupted)$/i.test(l)) o.corrupto = true;
  else if (/^(Sin identificar|Unidentified)$/i.test(l)) o.sinIdentificar = true;
  else if ((m = l.match(/^(?:Engarces|Sockets)\s*:\s*(.*)$/i))) o.props.engarces = m[1]!;
  else return false;
  return true;
}
function leerRequisitos(s: string, r: Requisitos) {
  const n = (re: RegExp) => { const m = s.match(re); return m ? Number(m[1]) : null; };
  r.lvl = n(/(?:Nivel|Level)\s*(\d+)/i) ?? r.lvl;
  r.s = n(/(\d+)\s*(?:\([^)]*\)\s*)?(?:Fue|Str)/i) ?? r.s;
  r.d = n(/(\d+)\s*(?:\([^)]*\)\s*)?(?:Des|Dex)/i) ?? r.d;
  r.i = n(/(\d+)\s*(?:\([^)]*\)\s*)?Int/i) ?? r.i;
}

/** La misma pieza con esos huecos para runas, también en su texto. */
export function conHuecos(o: Objeto, n: number): Objeto {
  const ls = o.texto.split('\n').filter(l => !/^(?:Engarces|Sockets)\s*:/i.test(l)), i = ls.findIndex(l => /^-{4,}$/.test(l));
  if (n > 0) ls.splice(i < 0 ? ls.length : i, 0, '--------', `Sockets: ${Array(n).fill('S').join(' ')}`);
  return { ...leerObjeto(ls.join('\n'), o.id), base: o.base, donde: o.donde, nota: o.nota };
}

/** Cifras de la pieza comparables con la guía. Las runas no cuentan: se ponen aparte. */
export function cifrasComparables(o: Objeto): Valores {
  if (!o.mods.length) return { ...o.stats };
  const v: Valores = {};
  for (const m of o.mods) if (m.tipo !== 'runa') { sumar(v, m.stats); sumar(v, m.locales); }
  return v;
}

/** DPS físico que tendría esta misma arma con otros modificadores locales. */
export function pdpsCon(o: Objeto, meta: { ipd: number; lo: number; hi: number }): number | null {
  if (!o.props.phys || !o.props.aps) return null;
  const t: Valores = {};
  let runa = 0;
  for (const m of o.mods) { sumar(t, m.locales); if (m.tipo === 'runa') runa += m.locales.ipd ?? 0; }
  const factor = 1 + (t.ipd ?? 0) / 100;
  const baseLo = Math.max(0, o.props.phys[0] / factor - (t.wlo ?? 0));
  const baseHi = Math.max(0, o.props.phys[1] / factor - (t.whi ?? 0));
  const f2 = 1 + (meta.ipd + runa) / 100;
  return redondear(((baseLo + meta.lo) * f2 + (baseHi + meta.hi) * f2) / 2 * o.props.aps);
}
