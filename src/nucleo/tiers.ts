// Tiers por hueco: cuánto vale cada pieza para esta build frente a la mejor que se puede llevar a su nivel (BIS).
// La letra puntúa la pieza, no el cambio: la tuya, las del alijo y las del catálogo van en la misma escala.
import { ATRIBUTO, calcular, conPieza, inventada, RANURAS, ranurasPara, requisitos, type Equipo, type Personaje, type Ranura } from './personaje.ts';
import type { Objeto } from './objetos.ts';
import { redondear } from './modificadores.ts';
import { dudasDe, estimarRelativo, habilidadPrincipal } from './dano.ts';
import { aguante, cercania, otraArma, type Datos } from './recomendar.ts';
import { alternativas, mejorRara, type Alternativa } from './alternativas.ts';
import { buscarBase, montar } from './catalogo.ts';
import { compararEquipo } from './comparar.ts';
import type { Etapa } from './build.ts';

export const NIVELES = ['BIS', 'S', 'A', 'B', 'C', 'D'] as const;
export type Nivel = typeof NIVELES[number];
/** Parte del BIS, en %, desde la que empieza cada letra. Es una regla de la app, no del juego. */
export const CORTES = { S: 85, A: 65, B: 45, C: 25 } as const;
export const REGLA = `El BIS es la pieza que más suma para tu build entre las que puedes llevar a tu nivel. Si es un objeto raro, cuenta con buenos afijos y una tirada media: es un objetivo, no algo que vayas a encontrar a la primera. Las demás llevan la parte del BIS que te dan: S desde el ${CORTES.S} %, A desde el ${CORTES.A} %, B desde el ${CORTES.B} %, C desde el ${CORTES.C} % y D por debajo. El BIS parte siempre de lo que pide la guía, porque el cálculo no cuenta el veneno ni el sangrado. Suman el daño, el aguante contra golpes elementales y lo que pide la guía. El precio y la dificultad no cuentan.`;
export const letraDe = (pct: number): Exclude<Nivel, 'BIS'> => pct >= CORTES.S ? 'S' : pct >= CORTES.A ? 'A' : pct >= CORTES.B ? 'B' : pct >= CORTES.C ? 'C' : 'D';

export interface Calificada {
  id: string; titulo: string; objeto: Objeto; de: 'puesta' | 'tuya' | 'catalogo'; alternativa: Alternativa | null;
  /** null: la app no sabe puntuarla. */
  nivel: Nivel | null; pct: number | null; valor: number;
  /** Lo que da frente al hueco vacío. El daño es null si la pieza tiene algo que no se sabe calcular. */
  partes: { dano: number | null; aguante: number; guia: number };
  dudas: string[];
  /** Lo que falta para poder ponérsela, como atributos. */
  falta: string[];
  /** Otras piezas que dejarías de poder usar, con lo que les faltaría. */
  rompe: string[];
}
/** nivel null: pide más de lo que puede dar un afijo, así que es un ideal. */
interface Futura { nivel: number | null; titulo: string; alternativa: Alternativa }
export interface TierHueco {
  ranura: Ranura; bis: Calificada | null; mia: Calificada | null;
  opciones: Calificada[];             // todas, de mejor a peor, con la tuya dentro
  mientras: Calificada | null;        // la más fácil de conseguir que mejora la tuya
  /** La de la guía y las recomendadas que aún no pueden salir o llevarse a tu nivel. */
  futuro: Futura[];
}
export type Valor = Pick<Calificada, 'valor' | 'partes' | 'dudas' | 'falta' | 'rompe'>;
interface Referencia { de: unknown[]; valor(o: Objeto): Valor; catalogo: Calificada[]; futuro: TierHueco['futuro'] }

const marco = (p: Personaje, e: Etapa | null, d: Datos): unknown[] => [p.equipo, p.panel, p.pasivas, p.mediciones, p.habilidades, p.nivel, p.acto, e, d, d.precios, d.recomendados];
/** Arma sin daño propio: con la mano vacía la habilidad cambiaría y la comparación no valdría. */
function armaCero(p: Personaje, e: Etapa | null, r: Ranura, d: Datos): Objeto | null {
  const base = buscarBase(d.catalogo, e?.equipo[r]?.base ?? '') ?? buscarBase(d.catalogo, p.objetos[p.equipo[r] ?? '']?.base ?? '');
  if (!base) return null;
  const o = montar(base, 'Normal', base.en, [], '__cero');
  return { ...o, props: { ...o.props, phys: [0, 0], ele: [] }, pdps: 0, mods: [], stats: {}, req: { lvl: null, s: null, d: null, i: null }, sinLeer: [] };
}
function medidor(p: Personaje, e: Etapa | null, r: Ranura, d: Datos): { puntos(o: Objeto): number; medir(o: Objeto): Valor } {
  const arma = /^w/.test(r), cero = arma ? armaCero(p, e, r, d) : null, h = habilidadPrincipal(p), op = { set: r === 'w3' || r === 'w4' ? 2 as const : 1 as const, situaciones: ['vida' as const] };
  const q0: Personaje = cero ? { ...p, objetos: { ...p.objetos, [cero.id]: cero } } : p;
  const vacio: Equipo = cero ? conPieza(p.equipo, r, cero.id) : { ...p.equipo };
  if (!cero) delete vacio[r];
  const a0 = aguante(calcular(q0, vacio)), d0 = h ? estimarRelativo(q0, vacio, h, d.arbol, d.habilidades, op) : null;
  const ya = new Set(requisitos(p).filter(y => y.grave).map(y => `${y.objeto.id}/${y.atributo}`));
  const medir = (o: Objeto) => {
    const id = o.id || '__nuevo', q = { ...q0, objetos: { ...q0.objetos, [id]: { ...o, id } } }, equipo = { ...vacio, [r]: id }, t = calcular(q, equipo), dudas = dudasDe(o);
    const db = d0 != null && !dudas.length ? estimarRelativo(q, equipo, h!, d.arbol, d.habilidades, op) : null;
    // Sin otra arma ni habilidad medible no hay porcentaje: entre armas basta con comparar su DPS.
    const dano = d0 && db != null ? redondear(100 * (db / d0 - 1)) : arma && !dudas.length ? o.pdps ?? null : null;
    const resiste = redondear(100 * (aguante(t) / a0 - 1)), guia = redondear(10 * (cercania(e, r, o) ?? 0));
    return { id, q, equipo, t, dudas, partes: { dano, aguante: resiste, guia }, valor: redondear((dano ?? 0) + resiste + guia) };
  };
  return { puntos: o => medir(o).valor, medir: o => {
    const { id, q, equipo, t, dudas, partes, valor } = medir(o);
    const falta = (['s', 'd', 'i'] as const).flatMap(k => o.req[k] != null && t[k] < o.req[k]! ? [`${Math.ceil(o.req[k]! - t[k])} de ${ATRIBUTO[k]}`] : []);
    const rompe = requisitos(q, equipo).filter(y => y.grave && y.objeto.id !== id && !ya.has(`${y.objeto.id}/${y.atributo}`)).map(y => `${Math.ceil(y.pide - y.tienes)} de ${ATRIBUTO[y.atributo]} para ${y.objeto.nombre}`);
    return { valor, partes, dudas, falta, rompe };
  } };
}
const RECETA: Record<string, string> = { mejor: 'con los mejores grados', cerca: 'con los mejores grados de la guía', media: 'con grados medios', facil: 'con dos propiedades' };
/** Nombre corto: la base y cómo de buena tiene que ser. */
const nombreDe = (a: Alternativa): string => { const r = RECETA[a.id.split('-').at(-1)!]; return a.tipo === 'rara' && r ? `${a.titulo.replace(/^[^:]*: /, '')} ${r}` : a.tipo === 'guia' ? `${a.titulo} de la guía` : a.titulo; };
/** Los viales se pueden poner en cualquier orden: cada uno se compara con el suyo de la guía. */
let vistos: { equipo: Equipo; e: Etapa; x: Etapa } | null = null;
function conViales(p: Personaje, e: Etapa | null): Etapa | null {
  if (!e) return null;
  if (vistos?.equipo === p.equipo && vistos.e === e) return vistos.x;
  const equipo = { ...e.equipo };
  for (const f of compararEquipo(p, e)) if (f.ranura.startsWith('charm')) equipo[f.ranura] = f.guia;
  vistos = { equipo: p.equipo, e, x: { ...e, equipo } };
  return vistos.x;
}

const memoria = new Map<Ranura, Referencia>();
function referencia(p: Personaje, etapa: Etapa | null, r: Ranura, d: Datos): Referencia {
  const e = conViales(p, etapa), de = marco(p, e, d), antes = memoria.get(r);
  if (antes?.de.every((y, i) => y === de[i])) return antes;
  const x = nuevaReferencia(p, e, r, d, de); memoria.set(r, x);
  return x;
}
function nuevaReferencia(p: Personaje, e: Etapa | null, r: Ranura, d: Datos, de: unknown[] = []): Referencia {
  const { puntos, medir: valor } = medidor(p, e, r, d), catalogo: Calificada[] = [];
  const futuro: Futura[] = [];
  const top0 = e && mejorRara(p, e, r, d.catalogo, puntos);
  for (const a of e ? [...(top0 ? [top0] : []), ...alternativas(p, e, r, d.catalogo, d.precios, { todas: true, recomendados: d.recomendados ?? null })] : []) {
    if (!a.objeto) continue;
    const nivel = a.desde == null ? null : Math.max(a.desde, a.objeto.req.lvl ?? 0);
    if (nivel == null || nivel > p.nivel) { futuro.push({ nivel, titulo: nombreDe(a), alternativa: a }); continue; }
    catalogo.push({ id: a.id, titulo: nombreDe(a), objeto: a.objeto, de: 'catalogo', alternativa: a, nivel: null, pct: null, ...valor(a.objeto) });
  }
  // Si la mejor posible y la que solo sigue la guía valen lo mismo, basta con una.
  const top = catalogo.find(c => c.id.endsWith('-mejor')), i = top ? catalogo.findIndex(c => c.id.endsWith('-cerca') && c.valor >= 0.99 * top.valor) : -1;
  if (i >= 0) catalogo.splice(i, 1);
  futuro.sort((a, b) => (a.nivel ?? 999) - (b.nivel ?? 999));
  return { de, valor, catalogo, futuro };
}
const sinPuntos = (r: Ranura) => /^(flask|charm)/.test(r);
/** Frascos y viales no dan daño ni aguante: solo se compara la base con la que pide la guía. */
function letraBase(o: Objeto, r: Ranura, e: Etapa | null, d: Datos, mejor: Objeto | null): Pick<Calificada, 'nivel' | 'pct'> {
  const base = (x: Objeto | null) => x && (buscarBase(d.catalogo, x.base ?? x.nombre) ?? d.catalogo.bases.find(b => b.clase === x.clase && [b.es, b.en].some(n => n && x.nombre.includes(n))) ?? null), mia = base(o), bis = base(mejor);
  if (!mia || !bis || !e) return { nivel: null, pct: null };
  if (mia === bis) return { nivel: 'BIS', pct: 100 };
  if (r.startsWith('charm') || mia.tipo !== bis.tipo) return { nivel: null, pct: null };
  const pct = Math.min(100, Math.round(100 * mia.nivel / Math.max(1, bis.nivel)));
  return { nivel: letraDe(pct), pct };
}

/** Los tiers de un hueco: el BIS de tu nivel, tu pieza, lo que tienes guardado y lo que puedes conseguir. */
export function tierDe(p: Personaje, e: Etapa | null, r: Ranura, d: Datos, usadas: string[] = []): TierHueco {
  const ref = referencia(p, e, r, d), puesto = new Set(RANURAS.map(y => p.equipo[y])), hueco = r === 'w3' ? 'w1' : r === 'w4' ? 'w2' : r, actual = p.objetos[p.equipo[r] ?? ''] ?? null;
  const propia = (o: Objeto, de: 'puesta' | 'tuya'): Calificada => ({ id: o.id, titulo: o.nombre, objeto: o, de, alternativa: null, nivel: null, pct: null, ...ref.valor(o) });
  const mias = Object.values(p.objetos).filter(o => !puesto.has(o.id) && !otraArma(p, o) && ranurasPara(o.clase).includes(hueco) && (o.req.lvl ?? 0) <= p.nivel).map(o => propia(o, 'tuya'));
  const xs = [...ref.catalogo, ...mias, ...(actual ? [propia(actual, 'puesta')] : [])];
  // A igualdad de puntos gana la que ya tienes.
  const orden = { puesta: 0, tuya: 1, catalogo: 2 };
  if (sinPuntos(r)) {
    const mejor = ref.catalogo[0] ?? null;
    for (const x of xs) if (x.alternativa?.tipo !== 'unica') Object.assign(x, letraBase(x.objeto, r, e, d, mejor?.objeto ?? null));
    xs.sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1) || orden[a.de] - orden[b.de]);
  } else {
    xs.sort((a, b) => b.valor - a.valor || orden[a.de] - orden[b.de]);
    // El BIS tiene que poder ponerse ya. Otra a la que le faltan atributos se queda en S, aunque sume más.
    const mejor = xs.find(x => !x.falta.length && x.valor > 0 && !inventada(x.objeto));
    // Un arma cuyo daño no se sabe calcular no se puede puntuar: el daño es casi todo lo que da.
    if (mejor) for (const x of xs) { if (/^w/.test(r) && x.partes.dano == null) continue; x.pct = Math.min(100, Math.round(Math.max(0, 100 * x.valor / mejor.valor))); x.nivel = x === mejor ? 'BIS' : letraDe(x.pct); }
  }
  const mia = xs.find(x => x.de === 'puesta') ?? null, bis = xs.find(x => x.nivel === 'BIS') ?? null, suma = (x: Calificada) => sinPuntos(r) ? x.pct ?? 0 : x.valor, facil = (x: Calificada) => x.alternativa?.facilidad ?? 0;
  // «Mientras tanto»: sube al menos un 5 % del BIS y es más fácil de conseguir que él.
  const mejoran = xs.filter(x => !inventada(x.objeto) && !usadas.includes(x.id) && x.de !== 'puesta' && x !== bis && !x.falta.length && !x.rompe.length && x.pct != null && x.pct >= (mia?.pct ?? 0) + 5 && suma(x) > (mia ? suma(mia) : 0) && facil(x) <= (bis ? facil(bis) : 3));
  const mientras = mejoran.sort((a, b) => Number(a.dudas.length > 0) - Number(b.dudas.length > 0) || facil(a) - facil(b) || suma(b) - suma(a))[0] ?? null;
  return { ranura: r, bis, mia, opciones: xs, mientras, futuro: ref.futuro };
}
/** Mide una pieza cualquiera en ese hueco, con la misma regla que los tiers. */
export const medirEn = (p: Personaje, e: Etapa | null, r: Ranura, d: Datos): (o: Objeto) => Valor => referencia(p, e, r, d).valor;
export interface Paso { que: 'alijo' | 'mientras' | 'bis'; x: Calificada }
/** El camino de un hueco: lo mejor que ya tienes, algo asequible que lo supere y el BIS. Solo salen los pasos que mejoran al anterior. */
export function pasos(t: TierHueco): Paso[] {
  const sirve = (x: Calificada) => x !== t.bis && !x.falta.length && !x.rompe.length && x.pct != null, out: Paso[] = [], f = (x: Calificada) => x.alternativa!.facilidad;
  let de = t.mia?.pct ?? 0;
  const tuya = t.opciones.filter(x => x.de === 'tuya' && !inventada(x.objeto) && sirve(x) && x.pct! >= de + 5).sort((a, b) => b.pct! - a.pct!)[0];
  if (tuya) { out.push({ que: 'alijo', x: tuya }); de = tuya.pct!; }
  // A igual dificultad, la mejor. Una difícil no vale como paso: para eso está el BIS.
  const otra = t.opciones.filter(x => x.de === 'catalogo' && sirve(x) && x.pct! >= de + 5 && f(x) < 3).sort((a, b) => Number(a.dudas.length > 0) - Number(b.dudas.length > 0) || f(a) - f(b) || b.pct! - a.pct!)[0];
  if (otra) out.push({ que: 'mientras', x: otra });
  if (t.bis && t.bis !== t.mia) out.push({ que: 'bis', x: t.bis });
  return out;
}
// Volver a la pantalla con lo mismo puesto no repite el cálculo.
let ultimos: { de: unknown[]; ts: TierHueco[] } | null = null;
/** Todos los huecos que pide la guía o que llevas ocupados, sin repetir el set II si usa las mismas armas. */
export function tiers(p: Personaje, e: Etapa | null, d: Datos): TierHueco[] {
  const de = [p, e, d, d.precios, d.recomendados];
  if (ultimos?.de.every((y, i) => y === de[i])) return ultimos.ts;
  const ts = RANURAS.filter(r => (e?.equipo[r] || p.equipo[r]) && !((r === 'w3' || r === 'w4') && (!p.equipo[r] || p.equipo[r] === p.equipo[r === 'w3' ? 'w1' : 'w2']))).reduce<TierHueco[]>((out, r) => [...out, tierDe(p, e, r, d, out.flatMap(t => t.mientras?.de === 'tuya' ? [t.mientras.id] : []))], []);
  ultimos = { de, ts };
  return ts;
}
export interface EnHueco { ranura: Ranura; x: Calificada; mia: Calificada | null; mejora: boolean }
/** El hueco donde más ayuda un objeto suelto, por ejemplo uno del alijo. null si no es equipo de esta build. */
export function mejorHueco(p: Personaje, e: Etapa | null, o: Objeto, d: Datos): EnHueco | null {
  if (otraArma(p, o)) return null;
  const id = o.id || '__suelto', q = p.objetos[id] ? p : { ...p, objetos: { ...p.objetos, [id]: { ...o, id } } };
  const xs = ranurasPara(o.clase).filter(r => p.equipo[r] !== id).flatMap((ranura): EnHueco[] => { const t = enTier(q, e, ranura, d), x = t.opciones.find(y => y.id === id); return x ? [{ ranura, x, mia: t.mia, mejora: !x.falta.length && !x.rompe.length && (x.pct ?? -1) > (t.mia?.pct ?? 0) }] : []; });
  const gana = (y: EnHueco) => (y.x.pct ?? -1) - (y.mia?.pct ?? 0);
  return xs.sort((a, b) => gana(b) - gana(a))[0] ?? null;
}
// Una lista larga del alijo pregunta muchas veces por el mismo hueco.
const hechos = new Map<Ranura, { de: unknown[]; t: TierHueco }>();
function enTier(p: Personaje, e: Etapa | null, r: Ranura, d: Datos): TierHueco {
  const de = [p, e, d, d.precios, d.recomendados], a = hechos.get(r);
  if (a?.de.every((y, i) => y === de[i])) return a.t;
  const t = tierDe(p, e, r, d); hechos.set(r, { de, t });
  return t;
}

// ---------- Varias piezas a la vez ----------
export interface Conjunto { piezas: { ranura: Ranura; objeto: Objeto }[]; equipo: Equipo; /** null: alguna pieza lleva algo que no se sabe calcular. */ dano: number | null; aguante: number; rompe: string[] }
/** Lo que cambia al ponerse varias piezas juntas. No es la suma de cada una: se multiplican entre sí y las resistencias tienen tope. */
export function juntos(p: Personaje, piezas: [Ranura, Objeto][], d: Datos): Conjunto {
  const op = { set: 1 as const, situaciones: ['vida' as const] }, h = habilidadPrincipal(p), equipo = piezas.reduce((q, [r, o]) => conPieza(q, r, o.id), p.equipo);
  const dudas = piezas.some(([r, o]) => [o, p.objetos[p.equipo[r] ?? '']].some(x => x && dudasDe(x).length));
  const a = h && !dudas ? estimarRelativo(p, p.equipo, h, d.arbol, d.habilidades, op) : null, b = a ? estimarRelativo(p, equipo, h!, d.arbol, d.habilidades, op) : null;
  const ya = new Set(requisitos(p).filter(y => y.grave).map(y => `${y.objeto.id}/${y.atributo}`)), rompe = requisitos(p, equipo).filter(y => y.grave && !ya.has(`${y.objeto.id}/${y.atributo}`)).map(y => `${Math.ceil(y.pide - y.tienes)} de ${ATRIBUTO[y.atributo]} para ${y.objeto.nombre}`);
  return { piezas: piezas.map(([ranura, objeto]) => ({ ranura, objeto })), equipo, dano: a && b != null ? redondear(100 * (b / a - 1)) : null, aguante: redondear(100 * (aguante(calcular(p, equipo)) / aguante(calcular(p)) - 1)), rompe };
}
/**
 * Lo mejor que ya tienes guardado, para aguantar más y para pegar más, sin perder de lo otro ni dejar piezas sin atributos.
 * Prueba cada hueco y todas las parejas de anillos, se queda con el mejor cambio y repite mientras gane al menos un 1 %.
 */
export function mejorGuardado(p: Personaje, d: Datos): { aguantar: Conjunto | null; pegar: Conjunto | null } {
  const puesto = new Set(RANURAS.map(r => p.equipo[r])), libres = Object.values(p.objetos).filter(o => !puesto.has(o.id) && !inventada(o) && !otraArma(p, o) && (o.req.lvl ?? 0) <= p.nivel && ranurasPara(o.clase).some(r => !sinPuntos(r)));
  const anillos = libres.filter(o => o.clase === 'ring'), cambios: [Ranura, Objeto][][] = [...libres.flatMap(o => ranurasPara(o.clase).map((r): [Ranura, Objeto][] => [[r, o]])), ...anillos.flatMap((a, i) => anillos.slice(i + 1).map((b): [Ranura, Objeto][] => [['ring1', a], ['ring2', b]]))];
  const hechos = new Map<string, Conjunto>(), medir = (xs: [Ranura, Objeto][]) => { const k = xs.map(([r, o]) => `${r}/${o.id}`).sort().join(), y = hechos.get(k) ?? juntos(p, xs, d); hechos.set(k, y); return y; };
  const buscar = (puntos: (c: Conjunto) => number): Conjunto | null => {
    let mejor: Conjunto | null = null, xs: [Ranura, Objeto][] = [];
    for (let i = 0; i < 6; i++) {
      let gana: [Ranura, Objeto][] | null = null, n = (mejor ? puntos(mejor) : 0) + 1;
      for (const c of cambios) {
        const ids = new Set(c.map(([, o]) => o.id)), rs = new Set(c.map(([r]) => r)), todo = [...xs.filter(([r, o]) => !rs.has(r) && !ids.has(o.id)), ...c], y = medir(todo);
        if (y.dano != null && y.dano >= 0 && y.aguante >= 0 && !y.rompe.length && puntos(y) >= n) { n = puntos(y); gana = todo; }
      }
      if (!gana) break;
      xs = gana; mejor = medir(xs);
    }
    return mejor;
  };
  // Lo otro cuenta una décima parte: compensa ceder un 1 % de daño si trae más de un 10 % de aguante, y al revés.
  return { aguantar: buscar(c => c.aguante + c.dano! / 10), pegar: buscar(c => c.dano! + c.aguante / 10) };
}

// ---------- Aviso de BIS nuevo ----------
/** Lo visto con los nombres en español, antes de la 0.13, no se puede comparar. */
const IDIOMA = '/en';
export interface BisVisto { nivel: number; etapa: string | null; datos: string; bis: Partial<Record<Ranura, { titulo: string; grados: string }>> }
export interface CambioBis { ranura: Ranura; antes: string; ahora: string; soloGrados: boolean }
const visto = (r: Ranura, catalogo: Calificada[]): { titulo: string; grados: string } | null => {
  const x = sinPuntos(r) ? catalogo[0] : catalogo.filter(y => !y.falta.length).sort((a, b) => b.valor - a.valor)[0];
  return x ? { titulo: x.titulo, grados: x.alternativa!.tiers.map(t => t.texto).join(' · ') } : null;
};
/** El BIS del catálogo de cada hueco, sin contar lo que tienes: así no cambia solo por mover piezas. */
export function bisDe(p: Personaje, e: Etapa | null, d: Datos): BisVisto {
  const bis: BisVisto['bis'] = {};
  for (const r of RANURAS) {
    // Los viales, en el orden de la guía: moverlos de sitio no cambia el BIS.
    if (r.startsWith('charm')) { const g = e?.equipo[r], b = g && buscarBase(d.catalogo, g.base); if (g) bis[r] = { titulo: b?.en ?? g.base, grados: '' }; continue; }
    const x = e?.equipo[r] && visto(r, referencia(p, e, r, d).catalogo); if (x) bis[r] = x;
  }
  return { nivel: p.nivel, etapa: e?.id ?? null, datos: `${d.catalogo.version}/${d.precios?.fecha ?? ''}/${d.recomendados?.fecha ?? ''}${IDIOMA}`, bis };
}
/** El BIS que tendrá un hueco al llegar a ese nivel, con lo demás igual. Lento: conviene pedirlo de uno en uno. */
export const bisEnNivel = (p: Personaje, e: Etapa, r: Ranura, d: Datos, nivel: number) => visto(r, nuevaReferencia({ ...p, nivel }, e, r, d).catalogo);
/** null si no toca mirar: solo se compara cuando cambian tu nivel, la etapa o los datos. */
export function cambiosBis(antes: BisVisto | null, ahora: BisVisto): CambioBis[] | null {
  if (!antes?.datos.endsWith(IDIOMA)) return [];
  if (antes.nivel === ahora.nivel && antes.etapa === ahora.etapa && antes.datos === ahora.datos) return null;
  return (Object.keys(ahora.bis) as Ranura[]).flatMap(ranura => { const x = ahora.bis[ranura]!, y = antes.bis[ranura]; return y && (y.titulo !== x.titulo || y.grados !== x.grados) ? [{ ranura, antes: y.titulo, ahora: x.titulo, soloGrados: y.titulo === x.titulo }] : []; });
}
