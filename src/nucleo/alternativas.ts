// Opciones por ranura para acercarse a la build: la de la guía y otras más fáciles de conseguir.
import { ATRIBUTO, calcular, conPieza, type Personaje, type Ranura } from './personaje.ts';
import { leerModificador, type Clave, type Valores } from './modificadores.ts';
import { ambitoDe, cifrasComparables, esArma, type Objeto } from './objetos.ts';
import { afijosDe, buscarBase, buscarUnico, conTirada, mejorTier, montar, type Afijo, type Base, type Catalogo, type LineaPieza, type Tier, type Unico } from './catalogo.ts';
import { filtrosDe, type FiltroAfijo } from './buscador.ts';
import { REGLAS } from './reglas.ts';
import type { Etapa, PiezaGuia } from './build.ts';

/** `mercado`: cómo pedir ese grado o uno mejor en el mercado oficial. */
interface TierElegido { texto: string; t: number | null; de: number | null; rango: string | null; nivel: number | null; mercado?: FiltroAfijo[] }
interface Donde { texto: string; zonas: { nombre: string; acto: number; nivel: number }[]; fuente: string }
interface Precio { texto: string; exaltados: number; anuncios: number; fecha: string; fuente: string }
export interface Alternativa {
  id: string; tipo: 'guia' | 'rara' | 'unica' | 'basica'; titulo: string;
  objeto: Objeto | null;      // null si la pieza de la guía no está en el catálogo
  tiers: TierElegido[];
  /** 1 fácil, 2 media, 3 difícil. Regla de la app según cuántos afijos pide y su grado: el juego no publica las probabilidades. En los únicos, según su precio. */
  facilidad: 1 | 2 | 3;
  porque: string;
  noCubre: string[];          // lo que pide la guía y esta pieza no tiene
  avisos: string[];
  /** Nivel desde el que puede existir tal cual y llevarse. null si pide más de lo que da un afijo: es un ideal y no puede ser el BIS. */
  desde: number | null;
  buscar: string[];           // términos en inglés para el mercado del juego
  donde: Donde | null; precio: Precio | null;
  /** Alguien la publica para esta build. `uso` es el % de jugadores que la lleva, si la fuente lo da. */
  recomendada?: { fuente: string; url: string; fecha: string; porque: string; uso?: number };
}
/** Recomendaciones leídas en guías públicas, resumidas a mano. `fecha` es el día en que se consultaron. */
export interface Recomendados { fecha: string; para: { habilidad: string; arma: string }; piezas: { unico: string; huecos: Ranura[]; fuente: string; url: string; publicado: string | null; porque: string; uso?: number }[] }
export interface Opciones {
  /** Incluye también las que no mejoran lo que llevas, la mejor rara posible a tu nivel y las recomendadas que aún no puedes llevar. */
  todas?: boolean;
  recomendados?: Recomendados | null;
}
/** Precios de únicos con su fecha; la clave es «nombre|base», en inglés. Los objetos raros no tienen ninguna fuente fiable. */
export interface Precios { fecha: string; fuente: string; divinoEnExaltados: number; valores: Record<string, Cotizacion & { anuncios: number }>; otros?: Record<string, Cotizacion> }
/** `cambio` es la variación reciente en % y `serie` las últimas muestras, también en % sobre la primera. */
export interface Cotizacion { texto: string; exaltados: number; cambio?: number; serie?: number[] }

/** Un archivo de precios que llega de fuera. null si no tiene el formato esperado. */
export function leerPrecios(json: string): Precios | null {
  try {
    const x = JSON.parse(json) as Precios;
    const bien = typeof x?.fecha === 'string' && !Number.isNaN(Date.parse(x.fecha)) && typeof x.fuente === 'string' && typeof x.divinoEnExaltados === 'number' && !!x.valores && typeof x.valores === 'object'
      && Object.values(x.valores).every(v => typeof v?.texto === 'string' && typeof v.exaltados === 'number' && typeof v.anuncios === 'number');
    return bien ? x : null;
  } catch { return null; }
}

/** Recomendaciones que llegan de fuera. null si no tienen el formato esperado o algún enlace no es https. */
export function leerRecomendados(json: string): Recomendados | null {
  try {
    const x = JSON.parse(json) as Recomendados;
    const bien = typeof x?.fecha === 'string' && !Number.isNaN(Date.parse(x.fecha)) && typeof x.para?.habilidad === 'string' && typeof x.para.arma === 'string' && Array.isArray(x.piezas)
      && x.piezas.every(y => [y.unico, y.fuente, y.porque].every(z => typeof z === 'string') && /^https:\/\//.test(y.url) && Array.isArray(y.huecos));
    return bien ? x : null;
  } catch { return null; }
}

const RES = ['f', 'c', 'l'] as const;
const clavesDe = (v: Valores) => Object.keys(v) as Clave[];
const mismas = (a: (Clave | null)[], b: Clave[]) => a.length === b.length && b.every(k => a.includes(k));

/** Afijo de esa base que da justo lo que pide una línea de la guía. */
const afijoPara = (c: Catalogo, b: Base, claves: Clave[]): Afijo | null => claves.length ? afijosDe(c, b).find(a => mismas(a.tiers[0]!.claves, claves)) ?? null : null;
const daImplicito = (b: Base, claves: Clave[]) => b.implicitos.some(l => { const m = leerModificador(l.replace(/\(([\d.]+)-[\d.]+\)/g, '$1'), ambitoDe(b.clase)); return claves.length > 0 && claves.every(k => m.stats[k] || m.locales[k]); });
/** Junta dos líneas de la guía cuando en esa base salen de un único afijo, como evasión y escudo fijos en una pechera. */
function deseosDe(c: Catalogo, b: Base, guia: PiezaGuia): { textos: string[]; valores: Valores; claves: Clave[] }[] {
  const ls = guia.lineas.map(l => ({ textos: [l.texto], valores: l.valores, claves: clavesDe(l.valores) })), out: typeof ls = [];
  const usadas = new Set<number>();
  ls.forEach((l, i) => {
    if (usadas.has(i)) return;
    if (l.claves.length && !afijoPara(c, b, l.claves)) {
      const j = ls.findIndex((m, j) => j > i && !usadas.has(j) && m.claves.length > 0 && !afijoPara(c, b, m.claves) && afijoPara(c, b, [...l.claves, ...m.claves]));
      if (j > 0) { usadas.add(j); out.push({ textos: [...l.textos, ...ls[j]!.textos], valores: { ...l.valores, ...ls[j]!.valores }, claves: [...l.claves, ...ls[j]!.claves] }); return; }
    }
    out.push(l);
  });
  return out;
}
const texto = (t: Tier) => t.en;
const elegido = (a: Afijo, t: Tier): TierElegido => ({ texto: texto(t).replace(/\n/g, ' · '), t: t.t, de: a.tiers.length, rango: t.rangos.map(([x, y]) => x === y ? `${x}` : `${x}-${y}`).join(' a '), nivel: t.nivel, mercado: filtrosDe(a, t) });

const NOTA_ZONA = 'No hay una zona exclusiva: cuanto más nivel tenga la zona, más nivel puede traer el objeto.';
function dondeCae(c: Catalogo, p: Personaje, nivel: number): Donde {
  const fuente = `Niveles del juego ${c.version} (RePoE)`;
  const acto = p.acto ?? 99;
  const zonas = c.zonas.filter(z => z.nivel >= nivel && z.nivel <= Math.max(p.nivel + 2, nivel) && z.acto <= acto).sort((a, b) => b.nivel - a.nivel || a.nombre.localeCompare(b.nombre)).slice(0, 4).map(({ nombre, acto, nivel }) => ({ nombre, acto, nivel }));
  if (zonas.length) return { texto: `Puede caer en zonas de nivel ${nivel} o más. ${NOTA_ZONA}`, zonas, fuente };
  return { texto: nivel > Math.max(...c.zonas.map(z => z.nivel)) ? `Solo en mapas de nivel ${nivel} o más. ${NOTA_ZONA}` : `Pide zonas de nivel ${nivel} o más, que aún no has alcanzado. ${NOTA_ZONA}`, zonas: [], fuente };
}

interface Contexto { p: Personaje; ranura: Ranura; c: Catalogo; guia: PiezaGuia; actual: Objeto | null; faltan: (typeof RES[number])[]; precios: Precios | null; todas: boolean }

/** ¿Puede ponérsela ya? Cuenta los atributos que pierde al quitarse la pieza actual. */
function puede(x: Contexto, o: Objeto): boolean {
  return (o.req.lvl ?? 0) <= x.p.nivel && !atributosQueFaltan(x, o).length;
}
function atributosQueFaltan(x: Contexto, o: Objeto): string[] {
  const q = { ...x.p, objetos: { ...x.p.objetos, [o.id]: o } }, t = calcular(q, conPieza(x.p.equipo, x.ranura, o.id));
  return (['s', 'd', 'i'] as const).flatMap(k => o.req[k] != null && t[k] < o.req[k]! ? [`${Math.ceil(o.req[k]! - t[k])} de ${ATRIBUTO[k]}`] : []);
}
/** Cuánto se acerca a la guía, de 0 a 1 por línea, más vida y las resistencias que faltan. */
function valor(x: Contexto, o: Objeto): number {
  const v = cifrasComparables(o);
  let n = 0;
  for (const l of x.guia.lineas) { const ks = clavesDe(l.valores); if (ks.length) n += Math.max(0, Math.min(1, Math.min(...ks.map(k => (v[k] ?? 0) / l.valores[k]!)))); }
  if (!esArma(o.clase)) { n += x.faltan.reduce((a, k) => a + (v[k] ?? 0) / 40, 0); if (!x.guia.lineas.some(l => l.valores.hp)) n += (v.hp ?? 0) / 150; }
  return n;
}
const mejora = (x: Contexto, o: Objeto) => x.todas || !x.actual || (esArma(o.clase) && o.pdps != null && x.actual.pdps != null ? o.pdps > x.actual.pdps : valor(x, o) > valor(x, x.actual) + 0.05);

const noCubre = (x: Contexto, o: Objeto) => x.guia.lineas.filter(l => { const v = cifrasComparables(o), ks = clavesDe(l.valores); return !ks.length || ks.some(k => !v[k]); }).map(l => l.texto);

/** La mejor base que puede llevar ya: la de la guía si le sirve; si no, la más alta de su mismo tipo. */
function baseUsable(x: Contexto, guia: Base, conResistencia: boolean): Base | null {
  const vale = (b: Base) => puede(x, montar(b, 'Normal', b.en, [], 'prueba'));
  const defensa = (b: Base) => b.etiquetas.find(e => /^(str|dex|int)(_(dex|int))*_armour$/.test(e));
  if (conResistencia && x.faltan.length && ['ring', 'amulet'].includes(guia.clase)) {
    const b = x.faltan.map(k => x.c.bases.find(b => b.clase === guia.clase && daImplicito(b, [k]) && vale(b))).find(Boolean);
    if (b) return b;
  }
  if (vale(guia)) return guia;
  const otras = x.c.bases.filter(b => b.tipo === guia.tipo && !b.etiquetas.includes('runeforged') && !/^Rune(forged|mastered) /.test(b.en) && vale(b)).sort((a, b) => b.nivel - a.nivel);
  return otras.find(b => defensa(b) === defensa(guia)) ?? otras[0] ?? null;
}

interface Receta { id: string; titulo: string; facilidad: 1 | 2 | 3; bajar: number; max: number; porTipo: number; resistencia: boolean; porque: string }
const RECETAS: Receta[] = [
  { id: 'facil', titulo: 'Para empezar', facilidad: 1, bajar: 2, max: 2, porTipo: 1, resistencia: true, porque: 'Solo busca dos propiedades y sin exigir buen grado. Puede ser una pieza mágica.' },
  { id: 'media', titulo: 'Paso intermedio', facilidad: 2, bajar: 1, max: 4, porTipo: 3, resistencia: true, porque: 'Lo más útil de la guía, un grado por debajo del mejor que puede salirte a tu nivel.' },
  { id: 'cerca', titulo: 'Casi la de la guía', facilidad: 3, bajar: 0, max: 6, porTipo: 3, resistencia: false, porque: 'Todo lo que pide la guía con el mejor grado que puede salir a tu nivel.' },
];

const MEJOR: Receta = { id: 'mejor', titulo: 'La mejor posible', facilidad: 3, bajar: 0, max: 6, porTipo: 3, resistencia: false, porque: 'Lo que pide la guía y, en los huecos libres, lo que más te suma. Todo con el mejor grado que puede salir a tu nivel.' };
/** La base que da la mejor pieza a este nivel: más DPS en armas, más defensas de las que pide la guía en armaduras. */
function mejorBase(x: Contexto, guia: Base): Base | null {
  const vale = (b: Base) => puede(x, montar(b, 'Normal', b.en, [], 'prueba')), suya = vale(guia) ? guia : null;
  const ks = (['ar', 'ev', 'es'] as const).filter(k => guia.props[k]);
  if (!guia.props.phys && !ks.length) return suya;
  const dps = (b: Base) => b.props.phys && b.props.aps ? (b.props.phys[0] + b.props.phys[1]) * b.props.aps : 0;
  const nota = (b: Base) => guia.props.phys ? dps(b) : ks.reduce((a, k) => a + (b.props[k] ?? 0) / guia.props[k]!, 0);
  const xs = x.c.bases.filter(b => b.tipo === guia.tipo && !b.etiquetas.includes('runeforged') && !/^Rune(forged|mastered) /.test(b.en)).sort((a, b) => nota(b) - nota(a));
  return xs.find(vale) ?? suya;
}

function rara(x: Contexto, guia: Base, r: Receta, base = baseUsable(x, guia, r.resistencia)): Alternativa | null {
  if (!base) return null;
  const arma = esArma(base.clase);
  const deseos: Clave[][] = deseosDe(x.c, base, x.guia).map(d => d.claves).filter(k => k.length);
  if (!arma) {
    // Lo que la build casi no menciona pero hace falta: vida y las resistencias más bajas.
    const extra: Clave[][] = [['hp'], ...x.faltan.map((k): Clave[] => [k])];
    for (const [i, e] of extra.entries()) if (!deseos.some(d => mismas(d, e))) deseos.splice(Math.min(deseos.length, 1 + 2 * i), 0, e);
    deseos.sort((a, b) => Number(b.includes('hp')) - Number(a.includes('hp')));
  }
  const usados: { a: Afijo; t: Tier }[] = [], cuenta = { prefijo: 0, sufijo: 0 }, grupos = new Set<string>();
  for (const k of deseos) {
    const a = afijoPara(x.c, base, k);
    if (!a || usados.length >= r.max || cuenta[a.tipo] >= r.porTipo || grupos.has(a.grupo)) continue;
    const posibles = a.tiers.filter(t => t.nivel <= x.p.nivel);
    const t = posibles[Math.min(r.bajar, posibles.length - 1)];
    if (!t) continue;
    usados.push({ a, t }); cuenta[a.tipo]++; grupos.add(a.grupo);
  }
  return componer(x, base, usados, r);
}
type Elegido = { a: Afijo; t: Tier };
function componer(x: Contexto, base: Base, usados: Elegido[], r: Receta): Alternativa | null {
  if (!usados.length) return null;
  const cuenta = { prefijo: 0, sufijo: 0 }; for (const u of usados) cuenta[u.a.tipo]++;
  const lineas: LineaPieza[] = usados.map(({ a, t }) => ({ texto: conTirada(t.en), tipo: a.tipo, t: t.t }));
  const magica = usados.length <= 2 && cuenta.prefijo <= 1 && cuenta.sufijo <= 1;
  const objeto = montar(base, magica ? 'Magic' : 'Rare', base.en, lineas, `alt-${x.ranura}-${r.id}`);
  if (!puede(x, objeto) || !mejora(x, objeto)) return null;
  return {
    id: objeto.id, tipo: 'rara', titulo: `${r.titulo}: ${base.en}`, objeto, tiers: usados.map(({ a, t }) => elegido(a, t)), facilidad: r.facilidad, porque: r.porque, noCubre: noCubre(x, objeto),
    avisos: ['Cifras con una tirada media de cada rango, sin calidad ni runas.'], desde: Math.max(base.nivel, ...usados.map(u => u.t.nivel)), buscar: [base.en, ...usados.map(({ t }) => t.en.split('\n')[0]!.replace(/\([^)]*\)|\d+(\.\d+)?/g, '#').replace(/^\+/, ''))],
    donde: dondeCae(x.c, x.p, Math.max(base.cae, ...usados.map(u => u.t.nivel))), precio: null,
  };
}

/** Daño elemental suelto: sube la cifra del golpe, pero no el veneno ni el sangrado, que aquí no se calculan. Solo vale si lo pide la guía. */
export const ELEMENTAL = /(fire|cold|lightning|elemental) damage/i;
/** La mejor pieza de la build a este nivel: conserva lo que pide la guía y llena los afijos libres, y elige la base, con lo que más suma según `puntua`.
 *  No prueba todas las mezclas: parte de los mejores sueltos y luego cambia uno a uno. */
export function mejorRara(p: Personaje, etapa: Etapa, ranura: Ranura, c: Catalogo, puntua: (o: Objeto) => number): Alternativa | null {
  const guia = etapa.equipo[ranura], suya = guia && buscarBase(c, guia.unico ? buscarUnico(c, guia.unico)?.base ?? guia.base : guia.base);
  if (!guia || !suya || suya.clase === 'flask' || suya.clase === 'charm') return null;
  const x: Contexto = { p, ranura, c, guia, actual: null, precios: null, todas: true, faltan: [] };
  const pieza = (b: Base, us: Elegido[]) => montar(b, us.length ? 'Rare' : 'Normal', b.en, us.map(({ a, t }) => ({ texto: conTirada(t.en), tipo: a.tipo, t: t.t })), '__prueba');
  // Los afijos no piden atributos: basta con mirar la base.
  const llevable = (b: Base) => puede(x, pieza(b, [])), nota = (b: Base, us: Elegido[]) => puntua(pieza(b, us));
  const primera = mejorBase(x, suya), vistas = new Set<string>();
  // En armas y armaduras manda la base de la guía: la evasión no entra en la nota y una base de escudo ganaría sin razón.
  const bases = [...(primera ? [primera] : []), ...(esArma(suya.clase) || suya.props.ar || suya.props.ev || suya.props.es ? [] : c.bases).filter(b => b.tipo === suya.tipo && b.nivel <= p.nivel && !b.etiquetas.includes('runeforged') && !/^Rune(forged|mastered) /.test(b.en) && llevable(b)).map(b => ({ b, n: nota(b, []) })).sort((a, b) => b.n - a.n).map(y => y.b)]
    .filter(b => !vistas.has(b.en) && vistas.add(b.en)).slice(0, 3);
  let mejor: { b: Base; us: Elegido[]; n: number } | null = null;
  for (const b of bases) {
    const cabe = (us: Elegido[], u: Elegido) => us.filter(y => y.a.tipo === u.a.tipo).length < 3 && !us.some(y => y.a.grupo === u.a.grupo);
    const fijos: Elegido[] = [];
    for (const d of deseosDe(c, b, guia)) { const a = afijoPara(c, b, d.claves), t = a && mejorTier(a, p.nivel); if (a && t && cabe(fijos, { a, t })) fijos.push({ a, t }); }
    const nada = nota(b, fijos);
    const sueltos = afijosDe(c, b).flatMap(a => { const t = mejorTier(a, p.nivel); return t && !ELEMENTAL.test(t.en) && cabe(fijos, { a, t }) ? [{ a, t }] : []; }).map(u => ({ u, n: nota(b, [...fijos, u]) - nada })).filter(y => y.n > 0).sort((y, z) => z.n - y.n);
    const buenos = (['prefijo', 'sufijo'] as const).flatMap(k => sueltos.filter(y => y.u.a.tipo === k).slice(0, 7).map(y => y.u));
    let us = fijos, n = nada;
    const prueba = (ya: Elegido[]) => { let gana: Elegido[] | null = null; for (const u of buenos) if (cabe(ya, u)) { const y = [...ya, u], v = nota(b, y); if (v > n + 1e-9) { n = v; gana = y; } } return gana; };
    for (let i = 0; i < 6; i++) { const y = prueba(us); if (!y) break; us = y; }
    for (let i = fijos.length; i < us.length; i++) us = prueba(us.filter((_, j) => j !== i)) ?? us;
    if (us.length && (!mejor || n > mejor.n)) mejor = { b, us, n };
  }
  return mejor && componer(x, mejor.b, mejor.us, MEJOR);
}

function unica(x: Contexto, u: Unico, aunque = false): Alternativa | null {
  const b = buscarBase(x.c, u.base);
  if (!b) return null;
  const o = montar(b, 'Unique', u.en, u.lineas.map(l => ({ texto: conTirada(l) })), `alt-${x.ranura}-${u.en}`, u.nivel);
  const lista = puede(x, o);
  if (!aunque && (!lista || !mejora(x, o))) return null;
  const falta = [(o.req.lvl ?? 0) > x.p.nivel ? `nivel ${o.req.lvl}` : '', ...atributosQueFaltan(x, o)].filter(Boolean);
  return {
    id: o.id, tipo: 'unica', titulo: u.en, objeto: o, tiers: u.lineas.map(l => ({ texto: l, t: null, de: null, rango: null, nivel: null })), facilidad: facilidadDe(u, precioDe(x, u)),
    porque: lista ? 'Objeto único que puedes llevar ya y que cubre parte de lo que pide la guía.' : 'Objeto único para más adelante.', noCubre: noCubre(x, o),
    avisos: ['Cifras con una tirada media. Sus efectos especiales no entran en la comparación.', ...(u.variantes ? ['Este único tiene varias versiones; se muestra la primera.'] : []), ...(falta.length ? [`Aún no puedes llevarla: te falta ${falta.join(' y ')}.`] : [])],
    desde: u.nivel, buscar: [u.en], donde: u.origen ? { texto: u.origen, zonas: [], fuente: `Path of Building (${x.c.version})` } : null, precio: precioDe(x, u),
  };
}
const precioDe = (x: Contexto, u: Unico): Precio | null => {
  const k = `${u.en}|${u.base}`;
  return x.precios && Object.hasOwn(x.precios.valores, k) ? { ...x.precios.valores[k]!, fecha: x.precios.fecha, fuente: x.precios.fuente } : null;
};
/** Barato hasta 5 exaltados, medio hasta 100. Sin precio, los que suelta un jefe cuentan como difíciles. */
const facilidadDe = (u: Unico, precio: Precio | null): 1 | 2 | 3 => precio ? precio.exaltados <= 5 ? 1 : precio.exaltados <= 100 ? 2 : 3 : u.origen ? 3 : 2;

function deLaGuia(x: Contexto): Alternativa {
  const u = x.guia.unico ? buscarUnico(x.c, x.guia.unico) : null, b = buscarBase(x.c, u?.base ?? x.guia.base), id = `alt-${x.ranura}-guia`;
  const avisos: string[] = [], tiers: TierElegido[] = [];
  let objeto: Objeto | null = null, nivel = b?.cae ?? 1, posible = !!b;
  if (b && u) { objeto = montar(b, 'Unique', u.en, u.lineas.map(l => ({ texto: conTirada(l) })), id, u.nivel); u.lineas.forEach(l => tiers.push({ texto: l, t: null, de: null, rango: null, nivel: null })); }
  else if (b) {
    const suyas = x.guia.lineas.filter(l => !daImplicito(b, clavesDe(l.valores)) || afijoPara(x.c, b, clavesDe(l.valores)));
    objeto = montar(b, suyas.length ? 'Rare' : 'Normal', b.en, suyas.map(l => ({ texto: l.texto })), id);
    for (const l of deseosDe(x.c, b, x.guia)) {
      const ks = l.claves, a = afijoPara(x.c, b, ks);
      // El grado más bajo que ya llega a la cifra de la guía.
      const t = a && [...a.tiers].reverse().find(t => t.rangos[0] && Math.max(...t.rangos[0]) >= Math.abs(l.valores[ks[0]!]!));
      if (a && t) { tiers.push(elegido(a, t)); nivel = Math.max(nivel, t.nivel); continue; }
      for (const texto of l.textos) tiers.push({ texto, t: null, de: null, rango: null, nivel: null });
      if (a) posible = false;
      if (a) avisos.push(`«${l.textos.join(' · ')}» pasa de lo que da un solo afijo en esta base: el mejor grado es ${texto(a.tiers[0]!).replace(/\n/g, ' · ')}.`);
    }
  } else avisos.push('Esta pieza no está en el catálogo.');
  if (x.guia.nivelMin > x.p.nivel || (objeto?.req.lvl ?? 0) > x.p.nivel) avisos.push(`Aún no puedes llevarla: pide nivel ${Math.max(x.guia.nivelMin, objeto?.req.lvl ?? 0)}.`);
  if (objeto) {
    const f = atributosQueFaltan(x, objeto);
    if (f.length) avisos.push(`Te falta ${f.join(' y ')} para poder llevarla.`);
  }
  const nombre = u ? u.en : b?.en ?? x.guia.unico ?? x.guia.base;
  return { id, tipo: 'guia', titulo: nombre, objeto, tiers, facilidad: x.guia.lineas.length > 1 || u ? 3 : 1, porque: 'Es la que recomienda la build. Sus cifras son un ideal, no un mínimo.', noCubre: [], avisos, desde: posible ? Math.max(nivel, x.guia.nivelMin, objeto?.req.lvl ?? 0) : null, buscar: [u?.en ?? x.guia.base],
    donde: u ? (u.origen ? { texto: u.origen, zonas: [], fuente: `Path of Building (${x.c.version})` } : null) : b ? dondeCae(x.c, x.p, nivel) : null, precio: u ? precioDe(x, u) : null };
}

/** La de la guía siempre primero; después, de la más fácil de conseguir a la más difícil. Solo salen las que mejoran lo que llevas. */
export function alternativas(p: Personaje, etapa: Etapa, ranura: Ranura, c: Catalogo, precios: Precios | null = null, { todas = false, recomendados = null }: Opciones = {}): Alternativa[] {
  const guia = etapa.equipo[ranura];
  if (!guia) return [];
  // Para comparar piezas entre sí, las resistencias que faltan se miran con el hueco vacío.
  const t = calcular(p, todas ? { ...p.equipo, [ranura]: undefined } : p.equipo), actual = p.objetos[p.equipo[ranura] ?? ''] ?? null;
  const x: Contexto = { p, ranura, c, guia, actual, precios, todas, faltan: RES.filter(k => t[k] < REGLAS.resistenciaObjetivo).sort((a, b) => t[a] - t[b]) };
  const out = [deLaGuia(x)], base = buscarBase(c, guia.unico ? buscarUnico(c, guia.unico)?.base ?? guia.base : guia.base);
  if (!base) return out;
  const otras: Alternativa[] = [], recs = new Map<string, NonNullable<Alternativa['recomendada']>>();
  if (recomendados && etapa.habilidades.some(h => h.nombre === recomendados.para.habilidad) && buscarBase(c, etapa.equipo.w1?.base ?? '')?.clase === recomendados.para.arma)
    for (const y of recomendados.piezas) if (y.huecos.includes(ranura)) recs.set(y.unico, { fuente: y.publicado ? `${y.fuente} (${y.publicado})` : y.fuente, url: y.url, fecha: recomendados.fecha, porque: y.porque, ...(y.uso == null ? {} : { uso: y.uso }) });
  const marcar = (xs: Alternativa[]) => xs.map(a => { const y = a.tipo === 'unica' || a.tipo === 'guia' ? recs.get(a.buscar[0]!) : undefined; return y ? { ...a, recomendada: y } : a; });
  const publicadas = () => { for (const n of recs.keys()) { const u = buscarUnico(c, n), a = u && n !== guia.unico && !otras.some(o => o.buscar[0] === n) ? unica(x, u, todas) : null; if (a) otras.push(a); } };
  if (base.clase === 'flask' || base.clase === 'charm') {
    const b = baseUsable(x, base, false);
    if (b && b !== base) { const o = montar(b, 'Normal', b.en, [], `alt-${ranura}-basica`); otras.push({ id: o.id, tipo: 'basica', titulo: b.en, objeto: o, tiers: [], facilidad: 1, porque: 'La más alta de su tipo que puedes llevar ya.', noCubre: [], avisos: [], desde: b.nivel, buscar: [b.en], donde: dondeCae(c, p, b.cae), precio: null }); }
    publicadas();
    return marcar([...out, ...otras]);
  }
  for (const r of RECETAS) { const a = rara(x, base, r); if (a) otras.push(a); }
  const unicos = c.unicos.filter(u => u.obtenible && u.nivel <= p.nivel && (todas || u.en !== actual?.nombre) && u.en !== guia.unico && buscarBase(c, u.base)?.tipo === base.tipo)
    .map(u => unica(x, u)).filter(a => a !== null).sort((a, b) => valor(x, b.objeto!) - valor(x, a.objeto!));
  // Dos asequibles y, si ayuda más que ellos, el mejor de los caros.
  const baratos = unicos.filter(a => a.facilidad < 3).slice(0, 2);
  otras.push(...baratos, ...unicos.slice(0, 1).filter(a => !baratos.includes(a)));
  publicadas();
  const b = baseUsable(x, base, false);
  if (b && b.nivel > (buscarBase(c, actual?.base ?? '')?.nivel ?? 0)) {
    const o = montar(b, 'Normal', b.en, [], `alt-${ranura}-basica`);
    otras.push({ id: o.id, tipo: 'basica', titulo: `Base para fabricar: ${b.en}`, objeto: o, tiers: [], facilidad: 1, porque: 'Blanca y barata. Por sí sola no mejora lo que llevas: sirve para ponerle afijos tú.', noCubre: noCubre(x, o), avisos: [], desde: b.nivel, buscar: [b.en], donde: dondeCae(c, p, b.cae), precio: null });
  }
  return marcar([...out, ...otras.sort((a, b) => a.facilidad - b.facilidad)]);
}

/** Niveles en los que puede cambiar la mejor pieza de un hueco: se abre una base, un grado de afijo o una recomendada. */
export function nivelesDeCambio(etapas: Etapa[], ranura: Ranura, c: Catalogo, desde: number, hasta = 100): number[] {
  const out = new Set<number>();
  for (const e of etapas) {
    const b = buscarBase(c, e.equipo[ranura]?.base ?? '');
    out.add(e.desde);
    if (!b) continue;
    for (const y of c.bases) if (y.tipo === b.tipo) out.add(y.nivel);
    for (const a of afijosDe(c, b)) if (a.tiers[0]!.claves.some(k => k && e.equipo[ranura]!.lineas.some(l => l.valores[k]) || k === 'hp' || k === 'f' || k === 'c' || k === 'l')) for (const t of a.tiers) out.add(t.nivel);
  }
  return [...out].filter(n => n > desde && n <= hasta).sort((a, b) => a - b);
}
