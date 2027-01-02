// Modelo del personaje: panel medido en el juego, piezas y cálculo del antes y el después.
import { MARCA } from '../marca.ts';
import { redondear, sumar, type Clave, type Valores } from './modificadores.ts';
import { leerObjeto, objetoVacio, type ClaseObjeto, type Objeto } from './objetos.ts';

export const RANURAS = ['w1', 'w2', 'w3', 'w4', 'helm', 'body', 'gloves', 'boots', 'belt', 'ring1', 'ring2', 'amulet', 'flask1', 'flask2', 'charm1', 'charm2', 'charm3'] as const;
export type Ranura = typeof RANURAS[number];
export type Equipo = Partial<Record<Ranura, string>>;
export const NOMBRE_RANURA: Record<Ranura, string> = {
  w1: 'Arma izquierda', w2: 'Arma derecha', w3: 'Arma izquierda (set II)', w4: 'Arma derecha (set II)', helm: 'Casco', body: 'Pechera', gloves: 'Guantes',
  boots: 'Botas', belt: 'Cinturón', ring1: 'Anillo izquierdo', ring2: 'Anillo derecho', amulet: 'Amuleto', flask1: 'Frasco de vida', flask2: 'Frasco de maná',
  charm1: 'Vial 1', charm2: 'Vial 2', charm3: 'Vial 3',
};
export function ranurasPara(c: ClaseObjeto | null): Ranura[] {
  switch (c) {
    case 'dagger': case 'weapon': case 'offhand': return ['w1', 'w2'];
    case 'ring': return ['ring1', 'ring2'];
    case 'charm': return ['charm1', 'charm2', 'charm3'];
    case 'flask': return ['flask1', 'flask2'];
    case 'helm': case 'body': case 'gloves': case 'boots': case 'belt': case 'amulet': return [c];
    default: return [];
  }
}

export const CLAVES_PANEL = ['hp', 'es', 'm', 'spr', 's', 'd', 'i', 'f', 'c', 'l', 'x'] as const;
export type ClavePanel = typeof CLAVES_PANEL[number];
export type Panel = Record<ClavePanel, number>;

interface Habilidad { nombre: string; nivel: number | null; soportes: string[] }
export interface FichaGema { espiritu?: number; s?: number; d?: number; i?: number }
interface Medicion { fecha: string; habilidad: string; dps: number | null; panel: Panel; calculado: Panel; nota: string; equipo?: Equipo; pasivas?: Personaje['pasivas'] }
export interface Personaje {
  formato: 'poeta-personaje'; v: 1;
  nombre: string; nivel: number; clase: string; ascendencia: string; acto: number | null;
  panel: Panel;                 // lo que marca el juego…
  equipoPanel: Equipo;          // …con estas piezas puestas
  equipo: Equipo;               // lo que lleva ahora
  original: { panel: Panel; equipo: Equipo };
  objetos: Record<string, Objeto>;
  habilidades: Habilidad[];
  gemas: Record<string, FichaGema>;      // datos que el jugador lee en la ficha de la gema
  pasivas: Record<string, 0 | 1 | 2>;    // 0 común, 1 y 2 set de armas
  puntosLibres: number;
  /** Huella de las pasivas del perfil ya puestas: así solo se ponen una vez y lo que cambies después se respeta. */
  pasivasPerfil?: string;
  mediciones: Medicion[];
  avisos: string[];
}

export function personajeVacio(): Personaje {
  const panel = Object.fromEntries(CLAVES_PANEL.map(k => [k, 0])) as Panel;
  return { formato: 'poeta-personaje', v: 1, nombre: 'Mi personaje', nivel: 1, clase: 'Shadow', ascendencia: '', acto: null, panel, equipoPanel: {}, equipo: {},
    original: { panel: { ...panel }, equipo: {} }, objetos: {}, habilidades: [], gemas: {}, pasivas: {}, puntosLibres: 0, mediciones: [], avisos: [] };
}

// 1 de fuerza = 2 de vida; 1 de inteligencia = 2 de maná.
const aporte = (o: Objeto): Valores => {
  const v = { ...o.stats };
  if (v.s) v.hp = (v.hp ?? 0) + 2 * v.s;
  if (v.i) v.m = (v.m ?? 0) + 2 * v.i;
  return v;
};
export type Totales = Valores & Panel;

function aportes(p: Personaje, equipo: Equipo): Valores {
  const t: Valores = {};
  for (const r of RANURAS) {
    if (r === 'w3' || r === 'w4') continue; // el set II no está activo a la vez
    const o = p.objetos[equipo[r] ?? ''];
    if (o) sumar(t, aporte(o));
  }
  return t;
}
/** Panel estimado con otro equipo: panel medido − piezas de entonces + piezas de ahora. */
export function calcular(p: Personaje, equipo: Equipo = p.equipo): Totales {
  const antes = aportes(p, p.equipoPanel), ahora = aportes(p, equipo);
  const t = { ...ahora } as Totales;
  for (const k of CLAVES_PANEL) t[k] = redondear(p.panel[k] - (antes[k] ?? 0) + (ahora[k] ?? 0), 2);
  return t;
}

export interface AvisoRequisito { ranura: Ranura; objeto: Objeto; atributo: 's' | 'd' | 'i' | 'lvl'; pide: number; tienes: number; grave: boolean }
export const ATRIBUTO = { s: 'fuerza', d: 'destreza', i: 'inteligencia', lvl: 'nivel' } as const;
export function requisitos(p: Personaje, equipo: Equipo = p.equipo, margen = 3): AvisoRequisito[] {
  const t = calcular(p, equipo), out: AvisoRequisito[] = [];
  const vistos = new Set<string>();
  for (const ranura of RANURAS) {
    const objeto = p.objetos[equipo[ranura] ?? ''];
    if (!objeto || vistos.has(objeto.id)) continue;
    vistos.add(objeto.id);
    for (const k of ['s', 'd', 'i'] as const) {
      const pide = objeto.req[k];
      if (pide != null && t[k] - pide <= margen) out.push({ ranura, objeto, atributo: k, pide, tienes: t[k], grave: t[k] < pide });
    }
    if (objeto.req.lvl != null && objeto.req.lvl > p.nivel) out.push({ ranura, objeto, atributo: 'lvl', pide: objeto.req.lvl, tienes: p.nivel, grave: true });
  }
  return out;
}

/** Devuelve el equipo con la pieza puesta. Si ya estaba en la otra mano, se intercambian. */
export function conPieza(equipo: Equipo, ranura: Ranura, id: string): Equipo {
  const nuevo = { ...equipo }, previa = equipo[ranura];
  const compartida: Partial<Record<Ranura, Ranura>> = { w1: 'w3', w2: 'w4', w3: 'w1', w4: 'w2' };
  for (const r of RANURAS) if (r !== ranura && r !== compartida[ranura] && nuevo[r] === id) { if (previa) nuevo[r] = previa; else delete nuevo[r]; }
  // Si el set II reutilizaba la misma arma, sigue haciéndolo.
  const par = compartida[ranura];
  if (par && previa && equipo[par] === previa) nuevo[par] = id;
  nuevo[ranura] = id;
  return nuevo;
}

const CAMBIOS_VISIBLES: Clave[] = ['hp', 'es', 'm', 'spr', 'f', 'c', 'l', 'x', 's', 'd', 'i', 'ev', 'ar', 'lo', 'hi', 'as', 'ss', 'crit', 'cdb', 'dmg', 'acc', 'll', 'ml', 'ms', 'rar', 'reg', 'mr', 'loh', 'lok', 'cs'];
export interface Cambio { clave: Clave; antes: number; despues: number }
export function cambios(p: Personaje, antes: Equipo, despues: Equipo): Cambio[] {
  const a = calcular(p, antes), b = calcular(p, despues);
  return CAMBIOS_VISIBLES.map(clave => ({ clave, antes: a[clave] ?? 0, despues: b[clave] ?? 0 })).filter(c => c.antes !== c.despues);
}

/** Anota lo que marca el juego y lo usa como nueva base del cálculo. */
export function medir(p: Personaje, panel: Panel, habilidad: string, dps: number | null, nota: string, fecha: string): Personaje {
  const c = calcular(p);
  const calculado = Object.fromEntries(CLAVES_PANEL.map(k => [k, c[k]])) as Panel;
  return { ...p, panel, equipoPanel: { ...p.equipo }, mediciones: [...p.mediciones, { fecha, habilidad, dps, panel, calculado, nota, equipo: { ...p.equipo }, pasivas: { ...p.pasivas } }] };
}

let contador = 0;
const nuevoId = () => 'o' + Date.now().toString(36) + (contador++).toString(36);
export function guardarObjeto(p: Personaje, o: Objeto): { p: Personaje; id: string; repetido: boolean } {
  const igual = Object.values(p.objetos).find(x => x.huella && x.huella === o.huella);
  if (igual) {
    // Si vuelve a aparecer es que lo tienes; y si lo lees en otra pestaña, es que lo has movido.
    const donde = o.donde && o.donde !== 'Alijo' && !RANURAS.some(r => p.equipo[r] === igual.id) ? o.donde : igual.donde;
    const q = igual.fuera || donde !== igual.donde ? { ...p, objetos: { ...p.objetos, [igual.id]: { ...igual, donde, fuera: null } } } : p;
    return { p: q, id: igual.id, repetido: !igual.fuera };
  }
  const id = nuevoId();
  return { p: { ...p, objetos: { ...p.objetos, [id]: { ...o, id } } }, id, repetido: false };
}

/** Piezas escritas a mano para compararlas: no se tienen, así que nunca cuentan como guardadas. */
export const INVENTADA = 'Hecha a mano, para comparar';
export const inventada = (o: Objeto): boolean => o.donde === INVENTADA;
/** La pestaña o el sitio donde está un objeto. Vacío si no consta. */
export const sitioDe = (o: Objeto): string => inventada(o) ? 'Para comparar' : /pestaña ([^(·]+)/.exec(o.donde ?? '')?.[1]?.trim() ?? /^Alijo · ([^·(]+)/.exec(o.donde ?? '')?.[1]?.trim() ?? (/^Inventario/.test(o.donde ?? '') ? 'Inventario' : '');

/** Lo que tienes de verdad: sin lo vendido ni lo quitado. */
export const guardados = (p: Personaje): Objeto[] => Object.values(p.objetos).filter(o => !o.fuera);
const puesto = (p: Personaje, id: string) => RANURAS.some(r => p.equipo[r] === id);
const conObjeto = (p: Personaje, id: string, x: Partial<Objeto>): Personaje => p.objetos[id] ? { ...p, objetos: { ...p.objetos, [id]: { ...p.objetos[id]!, ...x, id } } } : p;
const hoy = () => new Date().toISOString().slice(0, 10);
/** Quita un objeto que ya no tienes. Si hace falta para el cálculo de tu panel o de una medición, deja de verse pero se conserva. */
export function quitarObjeto(p: Personaje, id: string): Personaje {
  if (puesto(p, id)) return p;
  const enUso = [p.equipoPanel, p.original.equipo, ...p.mediciones.map(m => m.equipo ?? {})].some(e => Object.values(e).includes(id));
  if (enUso) return conObjeto(p, id, { fuera: { como: 'quitado', fecha: hoy(), precio: null } });
  const objetos = { ...p.objetos };
  delete objetos[id];
  return { ...p, objetos };
}

/** Apunta que lo has vendido. El juego no avisa de las ventas: lo dices tú. */
export const venderObjeto = (p: Personaje, id: string, precio: string): Personaje => puesto(p, id) ? p : conObjeto(p, id, { fuera: { como: 'vendido', fecha: hoy(), precio: precio.trim().slice(0, 60) || null } });
export const devolverObjeto = (p: Personaje, id: string): Personaje => conObjeto(p, id, { fuera: null });
/** Cambia dónde está, su nota o la pieza entera, sin perder su sitio en la lista. */
export const cambiarObjeto = (p: Personaje, id: string, x: Partial<Objeto>): Personaje => conObjeto(p, id, x);

// ---------- Importación ----------
type Dic = Record<string, unknown>;
const dic = (x: unknown): Dic => (x && typeof x === 'object' && !Array.isArray(x) ? x as Dic : {});
const num = (x: unknown, d = 0): number => (typeof x === 'number' && Number.isFinite(x) ? x : d);
const txt = (x: unknown, d = ''): string => (typeof x === 'string' ? x.slice(0, 400) : d);
function equipoDe(x: unknown, objetos: Record<string, Objeto>): Equipo {
  const e: Equipo = {}, o = dic(x);
  for (const r of RANURAS) { const id = o[r]; if (typeof id === 'string' && Object.hasOwn(objetos, id)) e[r] = id; }
  return e;
}
const panelDe = (x: unknown): Panel => { const o = dic(x); return Object.fromEntries(CLAVES_PANEL.map(k => [k, num(o[k])])) as Panel; };
function statsDe(x: unknown): Valores { return sumar({}, Object.fromEntries(Object.entries(dic(x)).filter(([, v]) => typeof v === 'number')) as Valores); }

function objetoDe(id: string, x: unknown): Objeto {
  const o = dic(x), src = dic(o.src);
  const texto = typeof o.texto === 'string' ? o.texto : typeof o.raw === 'string' ? o.raw : '';
  // Siempre se vuelve a leer el texto original: así una regla nueva mejora lo ya guardado.
  const r = /(Clase de objeto|Item Class)\s*:/i.test(texto) ? leerObjeto(texto, id) : objetoVacio(id);
  if (!r.clase) {
    const clase = txt(o.clase ?? o.cls);
    const validas: ClaseObjeto[] = ['ring', 'amulet', 'dagger', 'weapon', 'offhand', 'helm', 'body', 'gloves', 'boots', 'belt', 'flask', 'charm', 'jewel', 'gem'];
    r.clase = validas.find(c => c === clase) ?? 'other';
    const rareza = txt(o.rareza ?? o.rarity);
    r.rareza = (['normal', 'magic', 'rare', 'unique', 'currency', 'gem'] as const).find(c => c === rareza) ?? null;
    r.nombre = txt(o.nombre ?? o.name, 'Sin nombre'); r.base = txt(o.base) || null;
    r.ilvl = typeof o.ilvl === 'number' ? o.ilvl : null;
    r.stats = statsDe(o.stats);
    r.avisos = ['Anotado a mano, sin el texto del juego. Cópialo de nuevo para completarlo.'];
    r.huella = '';
  }
  r.donde = txt(o.donde ?? src.where) || null;
  r.nota = txt(o.nota ?? o.note) || null;
  const f = dic(o.fuera);
  r.fuera = f.como === 'vendido' || f.como === 'quitado' ? { como: f.como, fecha: txt(f.fecha), precio: txt(f.precio) || null } : null;
  return r;
}

export function importarPersonaje(json: string): Personaje {
  if (json.length > 20_000_000) throw new Error('El archivo es demasiado grande.');
  let raiz: Dic;
  try { raiz = dic(JSON.parse(json.replace(/^\uFEFF/, ''))); } catch { throw new Error('El archivo no es un JSON válido.'); }
  if (raiz.formato === 'poeta-personaje' || raiz.formato === 'vigia-personaje') return leerPropio(raiz);
  if (raiz.app === 'grollono-vigia') return leerPrototipo(raiz);
  throw new Error(`No es un personaje de ${MARCA} ni una copia del prototipo.`);
}
function objetosDe(x: unknown): Record<string, Objeto> {
  return Object.fromEntries(Object.entries(dic(x)).filter(([id]) => id !== '__proto__').slice(0, 5000).map(([id, v]) => [id, objetoDe(id, v)]));
}
function pasivasDe(x: unknown): Personaje['pasivas'] {
  const r: Personaje['pasivas'] = {};
  for (const [k, v] of Object.entries(dic(x))) if (v === 0 || v === 1 || v === 2) r[k] = v;
  return r;
}
const huellaDe = (x: Personaje['pasivas']) => Object.entries(x).map(([k, s]) => `${k}:${s}`).sort().join(',');
/** Añade lo que el perfil sabe: sus pasivas, una vez por cada perfil nuevo; los soportes sin apuntar y las mediciones de otras habilidades. */
export function completar(p: Personaje, perfil: Personaje): Personaje {
  if (p.nombre !== perfil.nombre) return p;
  const medidas = new Set(p.mediciones.filter(m => m.dps != null).map(m => m.habilidad.toLowerCase()));
  const nuevas = perfil.mediciones.filter(m => m.dps != null && !medidas.has(m.habilidad.toLowerCase()));
  const huella = huellaDe(perfil.pasivas), ponerPasivas = huella !== '' && p.pasivasPerfil !== huella;
  const soportesDe = (n: string) => perfil.habilidades.find(h => h.nombre.toLowerCase() === n.toLowerCase())?.soportes ?? [];
  const faltan = p.habilidades.some(h => !h.soportes.length && soportesDe(h.nombre).length);
  if (!nuevas.length && !ponerPasivas && !faltan) return p;
  return { ...p, mediciones: [...nuevas, ...p.mediciones], habilidades: p.habilidades.map(h => h.soportes.length ? h : { ...h, soportes: soportesDe(h.nombre) }),
    // La primera vez se suman a las que marcó a mano; después manda el perfil más nuevo.
    ...(ponerPasivas && { pasivas: p.pasivasPerfil ? { ...perfil.pasivas } : { ...p.pasivas, ...perfil.pasivas }, pasivasPerfil: huella }) };
}
function leerPropio(r: Dic): Personaje {
  if (r.v !== 1) throw new Error(`Este archivo es de una versión más nueva de ${MARCA}.`);
  const p = personajeVacio(), original = dic(r.original);
  p.objetos = objetosDe(r.objetos);
  Object.assign(p, { nombre: txt(r.nombre, p.nombre), nivel: num(r.nivel, 1), clase: txt(r.clase, p.clase), ascendencia: txt(r.ascendencia), acto: typeof r.acto === 'number' ? r.acto : null, puntosLibres: num(r.puntosLibres) });
  p.panel = panelDe(r.panel); p.equipo = equipoDe(r.equipo, p.objetos); p.equipoPanel = equipoDe(r.equipoPanel, p.objetos);
  p.original = { panel: panelDe(original.panel), equipo: equipoDe(original.equipo, p.objetos) };
  p.habilidades = (Array.isArray(r.habilidades) ? r.habilidades : []).map(dic).filter(h => txt(h.nombre)).map(h => ({ nombre: txt(h.nombre), nivel: typeof h.nivel === 'number' ? h.nivel : null, soportes: Array.isArray(h.soportes) ? h.soportes.map(s => txt(s)).filter(Boolean) : [] }));
  for (const [k, v] of Object.entries(dic(r.gemas))) { const g = dic(v), f: FichaGema = {}; for (const c of ['espiritu', 's', 'd', 'i'] as const) if (typeof g[c] === 'number') f[c] = g[c]; p.gemas[k] = f; }
  p.pasivas = pasivasDe(r.pasivas);
  if (typeof r.pasivasPerfil === 'string') p.pasivasPerfil = r.pasivasPerfil;
  p.mediciones = (Array.isArray(r.mediciones) ? r.mediciones : []).map(dic).map(m => ({ fecha: txt(m.fecha), habilidad: txt(m.habilidad), dps: typeof m.dps === 'number' ? m.dps : null, panel: panelDe(m.panel), calculado: panelDe(m.calculado), nota: txt(m.nota), ...(m.equipo ? { equipo: equipoDe(m.equipo, p.objetos) } : {}), ...(m.pasivas ? { pasivas: pasivasDe(m.pasivas) } : {}) }));
  p.avisos = Array.isArray(r.avisos) ? r.avisos.map(a => txt(a)).filter(Boolean) : [];
  return p;
}
function leerPrototipo(r: Dic): Personaje {
  const s = dic(r.state), f = dic(s.profile), res = dic(f.resistencias), p = personajeVacio();
  p.objetos = objetosDe(s.items);
  Object.assign(p, { nombre: txt(f.personaje, p.nombre), nivel: num(f.nivel, 1), clase: txt(f.clase, p.clase), ascendencia: txt(f.ascendencia), acto: typeof f.acto === 'number' ? f.acto : null, puntosLibres: num(f.pasivasLibres) });
  p.panel = { hp: num(f.vida), es: num(f.escudo), m: num(f.mana), spr: num(f.espiritu), s: num(f.fuerza), d: num(f.destreza), i: num(f.inteligencia), f: num(res.fuego), c: num(res.hielo), l: num(res.rayo), x: num(res.caos) };
  p.equipoPanel = equipoDe(s.original, p.objetos); p.equipo = equipoDe(s.confirmed ?? s.original, p.objetos);
  p.original = { panel: { ...p.panel }, equipo: { ...p.equipoPanel } };
  const dps = dic(f.dps);
  if (typeof dps.value === 'number') p.mediciones.push({ fecha: txt(r.exported).slice(0, 10), habilidad: txt(dps.skill), dps: dps.value, panel: { ...p.panel }, calculado: { ...p.panel }, nota: 'Medición del prototipo' });
  p.avisos.push('El archivo del prototipo no incluye tus habilidades ni tus pasivas: márcalas una vez en Gemas y en Árbol.');
  const sinUso = (['quests', 'sessions', 'prices', 'variants', 'measures'] as const).filter(k => { const v = s[k]; return Array.isArray(v) ? v.length : Object.keys(dic(v)).length; });
  if (sinUso.length) p.avisos.push(`Datos del archivo que esta versión no usa: ${sinUso.join(', ')}.`);
  return p;
}
