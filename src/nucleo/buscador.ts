// Buscador de objetos del catálogo, imagen de cada uno y enlace al mercado oficial con la búsqueda rellenada.
// Aquí no se conecta nada: la app baja las imágenes desde el proceso principal y el mercado lo abre el navegador.
import type { Alternativa } from './alternativas.ts';
import { afijosDe, ambos, baseDe, buscarBase, buscarUnico, cifras, plantilla, sinCifras, type Afijo, type Base, type Catalogo, type Tier, type Unico } from './catalogo.ts';
import { ambitoDe, type ClaseObjeto, type Objeto } from './objetos.ts';

// ---------- Imágenes ----------
/** Único sitio del que salen las imágenes: la exportación de RePoE para autores de herramientas. El arte es de GGG. */
const IMAGENES = 'https://repoe-fork.github.io/poe2/';
/** Dirección de una imagen a partir de la ruta `arte` del catálogo. Null si falta o no tiene la forma esperada. */
export const urlImagen = (arte: string | null | undefined): string | null =>
  arte && /^Art\/[\w ./-]+$/.test(arte) && !arte.includes('..') ? IMAGENES + arte.split('/').map(encodeURIComponent).join('/') + '.webp' : null;

// ---------- Buscador ----------
export interface Filtro {
  /** Palabras en español o inglés, sin importar tildes ni orden. Busca en nombre, base, tipo y propiedades. */
  texto?: string;
  que?: 'base' | 'unico';
  clase?: ClaseObjeto;
  tipo?: string;              // el `tipo` en inglés de la base; ver `tiposDe`
  nivelMin?: number; nivelMax?: number;
  tope?: number;              // 60 si no se dice
}
export interface Hallazgo { que: 'base' | 'unico'; id: string; nombre: string; es: string | null; nivel: number; base: Base; unico: Unico | null; arte: string | null }
interface Ficha extends Hallazgo { titulo: string[]; todo: string }

const llano = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const fichas = new WeakMap<Catalogo, Ficha[]>();
function indice(c: Catalogo): Ficha[] {
  const ya = fichas.get(c);
  if (ya) return ya;
  const porNombre = new Map<string, Base>();
  for (const b of c.bases) if (!porNombre.has(b.en)) porNombre.set(b.en, b);
  const ficha = (h: Hallazgo, extra: (string | null)[]): Ficha => {
    const titulo = [h.nombre, h.es].filter(x => x !== null).map(llano);
    return { ...h, titulo, todo: [...titulo, ...[h.base.tipo, h.base.tipoEs, ...extra].filter(x => x !== null).map(llano)].join('\n') };
  };
  const out = [
    ...c.unicos.flatMap(u => { const base = porNombre.get(u.base); return base ? [ficha({ que: 'unico', id: `${u.en}|${u.base}`, nombre: u.en, es: u.es, nivel: u.nivel, base, unico: u, arte: u.arte ?? base.arte }, [base.en, base.es, ...u.lineas, ...u.lineasEs])] : []; }),
    ...c.bases.map(b => ficha({ que: 'base', id: b.id, nombre: b.en, es: b.es, nivel: b.nivel, base: b, unico: null, arte: b.arte }, [...b.implicitos, ...b.implicitosEs])),
  ];
  fichas.set(c, out);
  return out;
}
/** Primero lo que empieza por el texto, luego lo que lo lleva en el nombre y al final lo que lo lleva en sus propiedades. */
export function buscar(c: Catalogo, f: Filtro = {}): { total: number; hallazgos: Hallazgo[] } {
  const t = llano(f.texto ?? '').trim(), palabras = t.split(/\s+/).filter(Boolean);
  const puntos = (x: Ficha) => x.titulo.some(n => n.startsWith(t)) ? 0 : x.titulo.some(n => palabras.every(p => n.includes(p))) ? 1 : 2;
  const xs = indice(c).filter(x => (!f.que || x.que === f.que) && (!f.clase || x.base.clase === f.clase) && (!f.tipo || x.base.tipo === f.tipo)
    && x.nivel >= (f.nivelMin ?? 0) && x.nivel <= (f.nivelMax ?? Infinity) && palabras.every(p => x.todo.includes(p)))
    .map(x => ({ x, n: puntos(x) })).sort((a, b) => a.n - b.n || Number(a.x.que === 'base') - Number(b.x.que === 'base') || (t ? 0 : b.x.nivel - a.x.nivel) || a.x.nombre.localeCompare(b.x.nombre, 'en'));
  return { total: xs.length, hallazgos: xs.slice(0, f.tope ?? 60).map(({ x: { titulo: _t, todo: _d, ...h } }) => h) };
}
/** Tipos de objeto para el desplegable, con su nombre en inglés y en español. */
export const tiposDe = (c: Catalogo): { tipo: string; nombre: string; clase: ClaseObjeto }[] =>
  [...new Map(c.bases.map(b => [b.tipo, { tipo: b.tipo, nombre: ambos(b.tipo, b.tipoEs), clase: b.clase }])).values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

// ---------- Mercado ----------
const LIGA = 'Conquerors of Wraeclast';
/** Nombres que usa el mercado para cada tipo. Son los de Path of Building, que abre las búsquedas igual. */
const CATEGORIA: Record<string, string> = {
  Rings: 'accessory.ring', Amulets: 'accessory.amulet', Belts: 'accessory.belt', Helmets: 'armour.helmet', 'Body Armours': 'armour.chest', Gloves: 'armour.gloves', Boots: 'armour.boots',
  'Tower Shields': 'armour.towershield', 'Crest Shields': 'armour.crestshield', Targes: 'armour.targe', Bucklers: 'armour.buckler', Foci: 'armour.focus', Quivers: 'armour.quiver',
  Daggers: 'weapon.dagger', Claws: 'weapon.claw', Bows: 'weapon.bow', Crossbows: 'weapon.crossbow', Talismans: 'weapon.talisman', Traps: 'weapon.trap', Quarterstaves: 'weapon.warstaff', Staves: 'weapon.staff',
  Spears: 'weapon.spear', Flails: 'weapon.flail', Sceptres: 'weapon.sceptre', Wands: 'weapon.wand', 'One Hand Swords': 'weapon.onesword', 'Two Hand Swords': 'weapon.twosword',
  'One Hand Axes': 'weapon.oneaxe', 'Two Hand Axes': 'weapon.twoaxe', 'One Hand Maces': 'weapon.onemace', 'Two Hand Maces': 'weapon.twomace', 'Life Flasks': 'flask.life', 'Mana Flasks': 'flask.mana',
};
export const categoriaDe = (b: Base): string | null => CATEGORIA[b.tipo] ?? null;

export interface FiltroAfijo { id: string; min?: number }
const NUMERO = /\((-?[\d.]+)-(-?[\d.]+)\)|(?<![\w.(])(\d+(?:\.\d+)?)/g;
/**
 * Lo que hay que pedir en el mercado para encontrar ese grado o uno mejor, línea a línea.
 * En «de # a #» el mercado compara la media. Si no está claro qué número mira, se pide el afijo sin mínimo.
 */
export function filtrosDe(a: Afijo, t: Tier): FiltroAfijo[] {
  return t.en.split('\n').flatMap((l, i) => {
    const id = a.mercado[i];
    if (!id) return [];
    const n = [...l.matchAll(NUMERO)].map(m => Math.min(Number(m[1] ?? m[3]), Number(m[2] ?? m[3])));
    const claro = !/\breduced\b|\badditional (bolts|Projectiles)\b/i.test(l) && (n.length === 1 || n.length === 2 && /\d\)? to \(?\d/.test(l));
    return [claro ? { id, min: Math.round(n.reduce((x, y) => x + y, 0) / n.length * 100) / 100 } : { id }];
  });
}
export interface Busqueda {
  unico?: { en: string; base: string };
  base?: string;              // nombre exacto en inglés
  categoria?: string | null;  // ver `categoriaDe`; para buscar cualquier base del tipo
  rareza?: 'unique';          // si no se dice, todo menos únicos
  afijos?: FiltroAfijo[];
  /** Cuántos de esos afijos bastan. Si no se dice, todos. */
  bastan?: number;
  nivelMax?: number;          // nivel que pide para llevarlo
  liga?: string;
}
/** Cuántos afijos pedir de esos: hasta tres, todos; con más, algo más de la mitad, porque casi nadie vende la pieza exacta. */
export const bastantes = (n: number): number => n <= 3 ? n : Math.max(3, Math.ceil(n * 0.6));
/**
 * La búsqueda de una alternativa, para quien la va a llevar a ese nivel. Si la pieza pide más nivel, vale el suyo.
 * En las raras sirve cualquier base del mismo tipo.
 */
export function busquedaDe(c: Catalogo, a: Alternativa, nivel: number): Busqueda | null {
  const en = a.buscar[0] ?? '', nivelMax = Math.max(nivel, a.desde ?? 0), u = a.tipo === 'unica' || a.tipo === 'guia' ? buscarUnico(c, en) : null;
  if (u) return { unico: { en: u.en, base: u.base }, nivelMax: Math.max(nivelMax, u.nivel) };
  const b = buscarBase(c, a.objeto?.base ?? en);
  if (!b) return null;
  const afijos = [...new Map(a.tiers.flatMap(t => t.mercado ?? []).map(f => [f.id, f])).values()], n = afijos.length, categoria = categoriaDe(b);
  return n && categoria ? { categoria, afijos, bastan: bastantes(n), nivelMax } : { base: b.en, afijos, nivelMax: Math.max(nivelMax, b.nivel) };
}
/** Cada línea que puede llevar una pieza, con su número en el mercado. Una evasión de pechera y una de anillo no son la misma: por eso va por ámbito. */
const porLinea = new WeakMap<Catalogo, Map<string, string>>();
function numeroDe(c: Catalogo, b: Base, linea: string): string | null {
  const k = plantilla(linea), suya = (a: Afijo) => { for (const t of a.tiers) for (const s of [t.en, t.es]) { const i = s?.split('\n').findIndex(l => plantilla(l) === k) ?? -1; if (i >= 0 && a.mercado[i]) return a.mercado[i]!; } return null; };
  let m = porLinea.get(c);
  if (!m) porLinea.set(c, m = new Map());
  const ambito = ambitoDe(b.clase), clave = `${b.grupo}|${k}`, ya = m.get(clave);
  if (ya !== undefined) return ya || null;
  let id: string | null = null;
  // Primero los afijos de esa base; después, los de piezas parecidas, por si viene de una esencia o de otra fuente.
  for (const a of [...afijosDe(c, b), ...c.afijos.filter(x => x.id.endsWith(`:${ambito}`))]) if ((id = suya(a))) break;
  m.set(clave, id ?? '');
  return id;
}
/** Un poco menos que el valor propio, para que entren las parecidas: 85 %. Los números pequeños se piden enteros. */
const parecido = (n: number) => n < 5 ? n : Number.isInteger(n) ? Math.floor(n * 0.85) : Math.floor(n * 85) / 100;

export interface ComoEste {
  busqueda: Busqueda;
  /** La misma con cualquier base de su tipo, por si la primera sale vacía. Null si no aporta nada. */
  ancha: Busqueda | null;
  unico: Unico | null;
  pide: string[];             // lo que se busca, ya escrito
  fuera: string[];            // propiedades suyas que no sé buscar
}
/**
 * Piezas como esa, para hacerse una idea de su precio: el único por su nombre; las demás, por su base y sus propiedades con al menos el 85 % de su valor.
 * Las runas y los implícitos no se piden. Null si no es equipo que conozca.
 */
export function comoEste(c: Catalogo, o: Objeto, nivel: number): ComoEste | null {
  const b = baseDe(c, o), unico = o.rareza === 'unique' ? buscarUnico(c, o.nombre) : null, nivelMax = Math.max(nivel, o.req.lvl ?? 0, b?.nivel ?? 0);
  if (unico) return { busqueda: { unico: { en: unico.en, base: unico.base }, nivelMax: Math.max(nivelMax, unico.nivel) }, ancha: null, unico, pide: [], fuera: [] };
  if (!b) return null;
  // Un único que no está en el catálogo: los únicos de su base.
  if (o.rareza === 'unique') return { busqueda: { base: b.en, rareza: 'unique', nivelMax }, ancha: null, unico: null, pide: [], fuera: [] };
  const suma = new Map<string, { n: number | null; texto: string }>(), fuera: string[] = [];
  for (const m of o.mods) {
    if (m.tipo === 'implícito' || m.tipo === 'runa') continue;
    const id = numeroDe(c, b, m.texto), n = cifras(m.texto), linea = sinCifras(m.texto);
    if (!id) { fuera.push(m.texto); continue; }
    const claro = !/\b(reduced|reducid[oa]s?)\b|\badditional (bolts|Projectiles)\b/i.test(m.texto) && (n.length === 1 || n.length === 2 && /# (?:to|a) #/.test(linea));
    // Dos afijos pueden dar lo mismo; el mercado compara la suma.
    const ya = suma.get(id), valor = claro ? n.reduce((x, y) => x + y, 0) / n.length : null;
    suma.set(id, { texto: m.texto, n: ya ? ya.n === null || valor === null ? null : ya.n + valor : valor });
  }
  const afijos = [...suma].map(([id, x]): FiltroAfijo => x.n === null ? { id } : { id, min: parecido(x.n) });
  const pide = [...suma.values()].map(x => x.n === null ? x.texto : `${x.texto} (${/# (?:to|a) #/.test(sinCifras(x.texto)) ? 'media de ' : ''}${parecido(x.n)} o más)`);
  const comun = { afijos, ...(afijos.length && { bastan: bastantes(afijos.length) }), nivelMax }, categoria = categoriaDe(b);
  return { busqueda: { base: b.en, ...comun }, ancha: categoria && afijos.length ? { categoria, ...comun } : null, unico: null, pide, fuera };
}
/** La búsqueda en el formato del mercado. */
export function consulta(b: Busqueda): Record<string, unknown> {
  const filtros: Record<string, unknown> = {}, n = b.afijos?.length ?? 0;
  const tipo = { ...(b.categoria && { category: { option: b.categoria } }), ...(!b.unico && { rarity: { option: b.rareza ?? 'nonunique' } }) };
  if (Object.keys(tipo).length) filtros.type_filters = { filters: tipo };
  if (b.nivelMax !== undefined) filtros.req_filters = { filters: { lvl: { max: b.nivelMax } } };
  const pide = (b.afijos ?? []).map(a => ({ id: a.id, ...(a.min !== undefined && { value: { min: a.min } }) }));
  return {
    status: { option: 'available' },
    ...(b.unico && { name: b.unico.en }), ...((b.unico || b.base) && { type: b.unico?.base ?? b.base }),
    stats: [n && b.bastan !== undefined && b.bastan < n ? { type: 'count', value: { min: b.bastan }, filters: pide } : { type: 'and', filters: pide }],
    ...(Object.keys(filtros).length && { filters: filtros }),
  };
}
/** Enlace de trade2 con la búsqueda dentro, comprimida como lo hace la propia web. */
export async function enlaceMercado(b: Busqueda): Promise<string> {
  const flujo = new Blob([JSON.stringify(consulta(b))]).stream().pipeThrough(new CompressionStream('gzip'));
  const bytes = new Uint8Array(await new Response(flujo).arrayBuffer());
  const q = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `https://www.pathofexile.com/trade2/search/poe2/${encodeURIComponent(b.liga ?? LIGA)}/${q}`;
}
