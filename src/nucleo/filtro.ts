// Filtro de botín: las reglas de POETA puestas dentro del filtro de NeverSink que sigue el jugador.
// Van después de las reglas de valor de NeverSink, así que solo deciden sobre equipo corriente de la campaña.
import { MARCA } from '../marca.ts';
import type { Etapa } from './build.ts';
import { buscarBase, buscarUnico, type Base, type Catalogo } from './catalogo.ts';
import type { Objeto } from './objetos.ts';
import type { Personaje, Ranura } from './personaje.ts';
import type { Fallo } from './veredicto.ts';

// ---------- Lo que se guarda ----------
export type RarezaFiltro = 'normal' | 'magic' | 'rare';
/** Objetos distintos leídos de una base y una rareza. `ids` evita contar dos veces el mismo. */
export interface Visto { ids: string[]; no: number; si: number }
export interface EstadoFiltro { resaltar: boolean; atenuar: boolean; ocultar: boolean; vistos: Record<string, Visto>; aceptados: string[]; rechazados: string[] }
export const filtroInicial = (): EstadoFiltro => ({ resaltar: true, atenuar: true, ocultar: true, vistos: {}, aceptados: [], rechazados: [] });
/** Descartes distintos, sin ninguno que sirva, para proponer ocultar una base. */
export const MINIMO = 3;
const TOPE_IDS = 30, TOPE_VISTOS = 1500;
const CLAVE = /^[^|"\r\n]{1,80}\|(normal|magic|rare)$/;
const dic = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' && !Array.isArray(x) ? x as Record<string, unknown> : {});
export function abrirFiltro(x: unknown): EstadoFiltro {
  const r = dic(x), e = filtroInicial(), claves = (y: unknown) => Array.isArray(y) ? [...new Set(y.filter((k): k is string => typeof k === 'string' && CLAVE.test(k)))].slice(0, TOPE_VISTOS) : [];
  for (const k of ['resaltar', 'atenuar', 'ocultar'] as const) e[k] = r[k] !== false;
  e.aceptados = claves(r.aceptados); e.rechazados = claves(r.rechazados).filter(k => !e.aceptados.includes(k));
  for (const [k, v] of Object.entries(dic(r.vistos)).slice(-TOPE_VISTOS)) {
    const d = dic(v), n = (y: unknown) => typeof y === 'number' && Number.isInteger(y) && y >= 0 ? y : 0;
    if (CLAVE.test(k)) e.vistos[k] = { ids: Array.isArray(d.ids) ? d.ids.filter((i): i is string => typeof i === 'string').slice(-TOPE_IDS) : [], no: n(d.no), si: n(d.si) };
  }
  return e;
}

// ---------- Lo que se aprende ----------
const ARMADURA = ['Body Armours', 'Boots', 'Gloves', 'Helmets'], JOYAS = ['Amulets', 'Belts', 'Rings'];
const ARMAS = ['Bows', 'Bucklers', 'Crest Shields', 'Crossbows', 'Daggers', 'Foci', 'One Hand Maces', 'One Hand Swords', 'Quarterstaves', 'Quivers', 'Sceptres', 'Spears', 'Staves', 'Talismans', 'Targes', 'Tower Shields', 'Traps', 'Two Hand Maces', 'Two Hand Swords', 'Wands'];
const EQUIPO = new Set([...ARMAS, ...ARMADURA, ...JOYAS]);
/** La base de una pieza. Los objetos normales y mágicos la llevan dentro del nombre: «Anillo de topacio corpulento». */
export function baseDe(c: Catalogo, o: Objeto): Base | null {
  if (o.base) return buscarBase(c, o.base);
  const n = ` ${o.nombre.toLowerCase()} `;
  let mejor: Base | null = null, largo = 0;
  for (const b of c.bases) for (const x of [b.en, b.es]) if (x && x.length > largo && n.includes(` ${x.toLowerCase()} `)) { mejor = b; largo = x.length; }
  return mejor;
}
const claveDe = (b: Base, r: RarezaFiltro) => `${b.en}|${r}`;
export function partes(c: Catalogo, clave: string): { base: Base; rareza: RarezaFiltro } | null {
  const [en, r] = clave.split('|'), base = c.bases.find(b => b.en === en);
  return base && EQUIPO.has(base.tipo) ? { base, rareza: r as RarezaFiltro } : null;
}
/** Apunta si un objeto leído le sirve al jugador. Los únicos y lo que no es equipo no se apuntan nunca. */
export function anotar(f: EstadoFiltro, c: Catalogo, o: Objeto, fallo: Fallo): EstadoFiltro {
  if (fallo === 'revisar' || (o.rareza !== 'normal' && o.rareza !== 'magic' && o.rareza !== 'rare')) return f;
  const b = baseDe(c, o), id = o.huella;
  if (!b || !EQUIPO.has(b.tipo) || !id) return f;
  const k = claveDe(b, o.rareza), v = f.vistos[k] ?? { ids: [], no: 0, si: 0 };
  if (v.ids.includes(id)) return f;
  const no = fallo === 'no-mejora', { [k]: _, ...resto } = f.vistos;
  return { ...f, vistos: { ...resto, [k]: { ids: [...v.ids, id].slice(-TOPE_IDS), no: v.no + Number(no), si: v.si + Number(!no) } } };
}
export interface Propuesta { clave: string; base: Base; rareza: RarezaFiltro; veces: number }
export const propuestas = (f: EstadoFiltro, c: Catalogo): Propuesta[] => Object.entries(f.vistos)
  .filter(([k, v]) => v.no >= MINIMO && !v.si && !f.aceptados.includes(k) && !f.rechazados.includes(k))
  .flatMap(([clave, v]) => { const x = partes(c, clave); return x ? [{ clave, ...x, veces: v.no }] : []; }).sort((a, b) => b.veces - a.veces);

// ---------- Las reglas ----------
const lista = (xs: string[]) => xs.map(x => `"${x}"`).join(' ');
const HASTA = 64;
const COMUN = ['Corrupted False', 'Mirrored False', `AreaLevel <= ${HASTA}`];
/** Sin calidad, huecos ni nada que pueda darle valor. */
const CORRIENTE = ['Quality 0', 'Sockets 0', 'UnidentifiedItemTier <= 2', ...COMUN];
const OCULTO = ['SetFontSize 18', 'SetBorderColor 0 0 0 0', 'SetBackgroundColor 20 20 0 0', 'DisableDropSound True'];
const TENUE = ['SetFontSize 30', 'SetBorderColor 0 0 0 0', 'SetBackgroundColor 20 20 0 180'];
const RESALTE = ['SetFontSize 45', 'SetTextColor 255 235 190 255', 'SetBorderColor 214 160 60 255', 'SetBackgroundColor 74 14 20 255', 'PlayEffect Red', 'MinimapIcon 1 Red Diamond'];
const bloque = (ver: boolean, id: string, ...l: string[]) => `${ver ? 'Show' : 'Hide'} # $type->poeta $tier->${id}\n${l.map(x => '\t' + x).join('\n')}\n`;
const DEFENSA: [keyof Base['props'], string][] = [['ar', 'BaseArmour'], ['ev', 'BaseEvasion'], ['es', 'BaseEnergyShield']];
const DE_ARMADURA: [Ranura, string][] = [['helm', 'Helmets'], ['body', 'Body Armours'], ['gloves', 'Gloves'], ['boots', 'Boots']];

export interface Plan { armas: string[]; ajenas: string[]; armadura: { clase: string; defensas: string[] }[]; desde: number }
/** Qué usa la build: el equipo puesto y el de las etapas de la guía de su nivel en adelante. */
export function planDe(p: Personaje, etapas: Etapa[], c: Catalogo): Plan {
  const suyas = etapas.filter(e => e.hasta >= p.nivel);
  const bases = (r: Ranura): Base[] => [p.objetos[p.equipo[r] ?? '']?.base, ...suyas.map(e => { const x = e.equipo[r]; return x && (x.unico ? buscarUnico(c, x.unico)?.base : x.base); })].flatMap(n => (n && buscarBase(c, n)) || []);
  const armas = [...new Set((['w1', 'w2', 'w3', 'w4'] as const).flatMap(bases).map(b => b.tipo))].filter(t => ARMAS.includes(t));
  return {
    armas, ajenas: armas.length ? ARMAS.filter(t => !armas.includes(t)) : [], desde: Math.max(1, p.nivel - 16),
    armadura: DE_ARMADURA.map(([r, clase]) => ({ clase, defensas: [...new Set(bases(r).map(b => DEFENSA.map(([k]) => b.props[k] ? '1' : '0').join('')))].filter(d => d !== '000').sort() })).filter(x => x.defensas.length),
  };
}
export function reglas(plan: Plan, f: EstadoFiltro, c: Catalogo): string {
  const raya = '#'.padEnd(112, '='), r: string[] = [raya, `# ${MARCA}: solo hasta zona ${HASTA} y después de las reglas de valor de NeverSink.`, raya, ''];
  const aceptadas = f.aceptados.flatMap(k => partes(c, k) ?? []);
  for (const [rareza, nombre] of [['normal', 'Normal'], ['magic', 'Magic'], ['rare', 'Rare']] as const) {
    const bs = aceptadas.filter(x => x.rareza === rareza).map(x => x.base);
    if (bs.length) r.push(bloque(rareza === 'rare', `aprendido-${rareza}`, `Rarity ${nombre}`, `Class == ${lista([...new Set(bs.map(b => b.tipo))].sort())}`, `BaseType == ${lista(bs.map(b => b.en).sort())}`, ...CORRIENTE, ...(rareza === 'rare' ? TENUE : OCULTO)));
  }
  if (f.resaltar) {
    const pide = ['UnidentifiedItemTier <= 2', `DropLevel >= ${plan.desde}`, 'Rarity Rare'];
    if (plan.armas.length) r.push(bloque(true, 'armas', ...pide, `Class == ${lista(plan.armas)}`, ...COMUN, ...RESALTE));
    for (const a of plan.armadura) for (const d of a.defensas) r.push(bloque(true, `${a.clase.toLowerCase().replace(' ', '-')}-${d}`, ...pide, `Class == "${a.clase}"`, ...DEFENSA.map(([, k], i) => `${k} ${d[i] === '1' ? '> 0' : '0'}`), ...COMUN, ...RESALTE));
  }
  if (f.atenuar && plan.ajenas.length) r.push(bloque(true, 'raras-ajenas', 'Rarity Rare', `Class == ${lista(plan.ajenas)}`, ...CORRIENTE, ...TENUE));
  if (f.ocultar) {
    if (plan.ajenas.length) r.push(bloque(false, 'armas-ajenas', 'Rarity Normal Magic', `Class == ${lista(plan.ajenas)}`, 'AreaLevel >= 40', ...CORRIENTE, ...OCULTO));
    // Los cortes son los de NeverSink en sus niveles más estrictos.
    for (const [cae, zona] of [[24, 40], [32, 48], [40, 56], [44, 60]]) r.push(bloque(false, `base-vieja-${zona}`, `DropLevel < ${cae}`, 'Rarity Normal Magic', `Class == ${lista([...plan.armas, ...ARMADURA])}`, `AreaLevel >= ${zona}`, ...CORRIENTE, ...OCULTO));
  }
  return r.join('\n') + '\n';
}

// ---------- El archivo ----------
const LICENCIA = `MIT License

Copyright (c) 2026 NeverSink

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`;
/** Con esto empieza todo archivo escrito por la app. Sin ello, nunca se sobrescribe. */
export const FIRMA = '# Filtro de POETA sobre NeverSink';
const ANCLA = '# [[3600]] Leveling - Rules';
export interface Origen { version: string; tipo: string; fecha: string | null }
export function origenDe(t: string): Origen | null {
  const dato = (k: string) => t.slice(0, 6000).match(new RegExp(`^# ?${k}:\\s*(\\S.*?)\\s*$`, 'm'))?.[1] ?? null;
  const version = dato('VERSION'), tipo = dato('TYPE');
  if (t.startsWith(FIRMA) || dato('AUTHOR') !== 'NeverSink' || !version || !tipo || !/Path of Exile 2/.test(t.slice(0, 2000))) return null;
  return { version, tipo, fecha: dato('lastUpdate') };
}
export function montarFiltro(base: string, mias: string): string {
  const ls = base.replace(/\r/g, '').split('\n'), ini = ls.findIndex(l => l.startsWith('#====')), o = origenDe(base);
  const en = ls.flatMap((l, i) => l === ANCLA && ls[i - 1]!.startsWith('#====') ? [i - 1] : []);
  if (!o || ini < 0 || en.length !== 1) throw new Error('NeverSink ha cambiado la estructura de su filtro. No he escrito nada.');
  const usadas = (t: string) => new Set(leerFiltro(t).flatMap(b => b.conds).filter(x => x.k === 'Class').flatMap(x => x.v)), hay = usadas(base), rara = [...usadas(mias)].find(x => !hay.has(x));
  if (rara) throw new Error(`El filtro de NeverSink no conoce la clase ${rara}. No he escrito nada.`);
  return [`${FIRMA} ${o.tipo} ${o.version}. No es un archivo oficial de NeverSink ni de FilterBlade.`, '# El filtro base es de NeverSink y conserva su licencia:', '#',
    ...LICENCIA.split('\n').map(l => `# ${l}`.trimEnd()), '', ...ls.slice(ini, en[0]), ...mias.split('\n'), ...ls.slice(en[0])].join('\r\n');
}

// ---------- Comprobación ----------
interface Cond { k: string; op: string; v: string[] }
export interface Bloque { ver: boolean; etiqueta: string; conds: Cond[]; sigue: boolean }
export type Caido = Record<string, string | number | boolean>;
export function leerFiltro(t: string): Bloque[] {
  const r: Bloque[] = [];
  for (const cruda of t.split(/\r?\n/)) {
    const cab = cruda.match(/^(Show|Hide)\b\s*(?:#\s*(.*))?$/);
    if (cab) { r.push({ ver: cab[1] === 'Show', etiqueta: cab[2] ?? '', conds: [], sigue: false }); continue; }
    const l = cruda.replace(/^((?:[^"#]|"[^"]*")*)#.*$/, '$1').trim(), b = r.at(-1);
    if (!l || /^(Set|Play|MinimapIcon|DisableDropSound|EnableDropSound|CustomAlertSound)/.test(l)) continue;
    const m = l.match(/^(\w+)\s*(==|>=|<=|!=|=|<|>|!)?\s*(.*)$/);
    if (!b || !m) throw new Error(`No entiendo esta línea del filtro: ${l.slice(0, 80)}`);
    if (l === 'Continue') b.sigue = true; else b.conds.push({ k: m[1]!, op: m[2] ?? '', v: [...m[3]!.matchAll(/"([^"]*)"|(\S+)/g)].map(x => x[1] ?? x[2]!) });
  }
  return r;
}
function cumple(c: Cond, o: Caido): boolean {
  const x = o[c.k], n = Number(c.v[0]);
  if (x === undefined) return false;
  if (typeof x === 'string') return c.v.some(v => c.op === '==' || c.k === 'Rarity' ? v === x : x.includes(v));
  if (typeof x === 'boolean') return String(x) === c.v[0]!.toLowerCase();
  return c.op === '>=' ? x >= n : c.op === '<=' ? x <= n : c.op === '>' ? x > n : c.op === '<' ? x < n : c.v.some(v => Number(v) === x);
}
/** La primera regla que cumple decide. */
export const decide = (bs: Bloque[], o: Caido): Bloque | null => bs.find(b => !b.sigue && b.conds.every(c => cumple(c, o))) ?? null;
const FIJAS = ['Class', 'BaseType', 'Rarity', 'DropLevel', 'BaseArmour', 'BaseEvasion', 'BaseEnergyShield'];
const VARIANTES: Caido[] = [{}, { Quality: 1 }, { Quality: 20 }, { Quality: 28 }, { Sockets: 1 }, { Sockets: 2 }, { Sockets: 3 }, { UnidentifiedItemTier: 2 }, { UnidentifiedItemTier: 3 }, { UnidentifiedItemTier: 5 }, { Corrupted: true }, { Mirrored: true }, { Corrupted: true, AnyEnchantment: true }];
/**
 * Compara el filtro de NeverSink con el nuestro, pieza por pieza del catálogo, y da un error si alguna regla
 * de la app decide sobre algo que NeverSink no trata como equipo corriente de la campaña.
 */
export function comprobarFiltro(base: string, nuevo: string, c: Catalogo, zonas = [1, 24, 40, 49, 56, 64, 65, 82]): { casos: number; ocultos: number } {
  const A = leerFiltro(base), B = leerFiltro(nuevo); let casos = 0, ocultos = 0;
  for (const b of c.bases) if (EQUIPO.has(b.tipo)) for (const Rarity of ['Normal', 'Magic', 'Rare', 'Unique']) {
    const fijo: Caido = { Class: b.tipo, BaseType: b.en, DropLevel: b.cae, Rarity, BaseArmour: b.props.ar ?? 0, BaseEvasion: b.props.ev ?? 0, BaseEnergyShield: b.props.es ?? 0 };
    // Lo que no cambia con la zona ni la variante se mira una vez.
    const [a, n] = [A, B].map(bs => bs.filter(x => !x.sigue && x.conds.every(y => !FIJAS.includes(y.k) || cumple(y, fijo))).map(x => ({ ...x, conds: x.conds.filter(y => !FIJAS.includes(y.k)) })));
    for (const AreaLevel of zonas) for (const v of VARIANTES) {
      const o: Caido = { AreaLevel, ItemLevel: AreaLevel, Quality: 0, Sockets: 0, UnidentifiedItemTier: 0, Corrupted: false, Mirrored: false, AnyEnchantment: false, TwiceCorrupted: false, Identified: Rarity === 'Normal', IsVaalUnique: false, HasVaalUniqueMod: false, StackSize: 1, ...v };
      const antes = decide(a!, o), ahora = decide(n!, o), mia = !!ahora?.etiqueta.startsWith('$type->poeta'); casos++;
      const corriente = !antes?.ver || /\$type->(decorators->)?leveling->/.test(antes.etiqueta) && !/salvagable|highertier/.test(antes.etiqueta);
      if (mia ? Rarity === 'Unique' || !corriente : antes?.etiqueta !== ahora?.etiqueta) throw new Error(`La comprobación ha fallado con ${b.en} en zona ${AreaLevel}. No he escrito nada.`);
      if (mia && !ahora!.ver && antes?.ver) ocultos++;
    }
  }
  return { casos, ocultos };
}
/** El filtro terminado y comprobado. */
export function hacerFiltro(base: string, p: Personaje, etapas: Etapa[], f: EstadoFiltro, c: Catalogo): string {
  const nuevo = montarFiltro(base, reglas(planDe(p, etapas, c), f, c));
  comprobarFiltro(base, nuevo, c);
  return nuevo;
}
