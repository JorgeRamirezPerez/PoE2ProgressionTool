// Qué cambia al ponerte una pieza y por qué le sirve a esta build: motivos y con qué se combina cada estadística.
// La letra de cada pieza está en tiers.ts.
// Todo sale de números del personaje o de lo que pide la guía. Lo que no se sabe se dice y no baja la nota.
import { ESTADISTICAS, redondear, type Clave, nombreCifra } from './modificadores.ts';
import { ATRIBUTO, calcular, conPieza, NOMBRE_RANURA, RANURAS, requisitos, type Equipo, type Personaje, type Ranura, type Totales } from './personaje.ts';
import { cifrasComparables, type Objeto } from './objetos.ts';
import { compararHabilidades, compararLinea } from './comparar.ts';
import { analizar, dudasDe, efectosDe, estimar, fuentes, habilidadPrincipal, probarEfectos, TIPOS, type Dano, type DatosHabilidades, type Efecto, type Fuente, type TipoDano } from './dano.ts';
import type { Precios, Recomendados } from './alternativas.ts';
import { nodoDe, type DatosArbol } from './arbol.ts';
import { efectosPerdidos } from './veredicto.ts';
import { traducir } from './traducir.ts';
import { ambos, type Catalogo } from './catalogo.ts';
import type { Etapa } from './build.ts';

export interface Enlace { tipo: 'pasiva' | 'pieza' | 'soporte' | 'habilidad' | 'guia' | 'tu'; nombre: string; detalle: string }
export interface Motivo {
  clave: string; que: string; icono: string; antes: string; despues: string; bueno: boolean;
  uso: 'mucho' | 'algo' | 'nada';   // cuánto lo aprovecha esta build
  dano: number | null;              // lo que mueve esta línea sola, en % de daño
  porque: string; con: Enlace[];
}
export interface Evaluacion {
  puntos: number; dano: number | null; aguante: number; guia: number;
  cuando: 'ya' | 'futuro'; bloqueos: string[]; frase: string; motivos: Motivo[]; ganas: string[]; pierdes: string[]; sinDatos: string[];
  /** No se sabe calcular el daño: el cambio puede valer más o menos de lo que dice. */
  incompleta: boolean;
}
export interface DatosDano { arbol: DatosArbol; habilidades: DatosHabilidades }
export interface Datos extends DatosDano { catalogo: Catalogo; precios: Precios | null; recomendados?: Recomendados | null }

const RES = ['f', 'c', 'l'] as const, ELEMENTO = { f: 'fuego', c: 'hielo', l: 'rayo' } as const, TOPE = 75;
const n = (x: number, d = 1) => String(redondear(x, d)).replace('.', ',').replace('-', '−');
const signo = (x: number) => `${x > 0 ? '+' : ''}${n(x)}`;
/** En inglés, como en el juego, con el español al lado si se sabe. */
const conEs = (s: string) => ambos(s, traducir(s));
const lista = (xs: string[]) => xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`;
const recibe = (r: number) => 1 - Math.min(r, TOPE) / 100;

const reciben = (t: Totales) => RES.reduce((a, k) => a + recibe(t[k]), 0) / 3;
/** Cuánto daño aguantas antes de morir si viene repartido entre fuego, hielo y rayo. */
export const aguante = (t: Totales): number => (t.hp + t.es) / reciben(t);
/** De 0 a 1: cuánto cumple una pieza de lo que pide la guía para ese hueco. */
export function cercania(e: Etapa | null, r: Ranura, o: Objeto | null): number | null {
  const g = e?.equipo[r], ls = g?.lineas.filter(l => l.conocida) ?? [];
  if (!g || !o || (!ls.length && !g.unico)) return g && !o ? 0 : null;
  if (g.unico) return o.nombre.toLowerCase() === g.unico.toLowerCase() ? 1 : 0;
  const v = cifrasComparables(o);
  return ls.reduce((a, l) => a + Math.min(1, compararLinea(l, v).proporcion), 0) / ls.length;
}

// ---------- Con qué se combina ----------
const TIPO_ES: Record<TipoDano, string> = { fisico: 'físico', fuego: 'de fuego', hielo: 'de hielo', rayo: 'de rayo', caos: 'de caos' };
const DANO: Record<string, [string, string]> = { aumento: ['Daño aumentado', 'dano'], mas: ['Más daño', 'dano'], velocidad: ['Velocidad de ataque', 'velocidad'], critico: ['Probabilidad de crítico', 'critico'], bono: ['Daño crítico', 'critico'], bonoBase: ['Daño crítico base', 'critico'] };
const nombreEfecto = (e: Efecto): [string, string] => e.de === 'plano' ? [`Daño ${TIPO_ES[e.tipo![0]!]} añadido`, e.tipo![0]!] : e.de === 'extra' ? [`Daño extra ${TIPO_ES[e.tipo![0]!]}`, e.tipo![0]!] : e.de === 'aumento' && e.tipo?.length === 1 ? [`Daño ${TIPO_ES[e.tipo[0]!]} aumentado`, e.tipo[0]!] : DANO[e.de]!;
/** Qué efectos multiplican a cada uno. Los del mismo grupo solo se suman entre sí. */
const MULTIPLICA: Record<Efecto['de'], Efecto['de'][]> = {
  plano: ['aumento', 'mas', 'velocidad', 'extra'], extra: ['plano', 'aumento', 'velocidad'], aumento: ['plano', 'velocidad', 'bono'], mas: ['plano', 'aumento', 'velocidad'],
  velocidad: ['plano', 'aumento'], critico: ['bono', 'bonoBase'], bono: ['critico', 'bonoBase'], bonoBase: ['critico', 'bono'],
};
interface Ctx { p: Personaje; e: Etapa | null; d: DatosDano; h: string | null; a: Totales; b: Totales; q: Personaje; equipo: Equipo; r: Ranura; activas: Fuente[]; textos: { nombre: string; texto: string; tengo: boolean }[] }

function enlacesDano(x: Ctx, e: Efecto): Enlace[] {
  const sirve = (f: Fuente) => f.efectos.some(g => MULTIPLICA[e.de].includes(g.de) && (!g.tipo || !e.tipo || g.de !== 'aumento' || g.tipo.some(t => e.tipo!.includes(t))));
  const out: Enlace[] = [], vistos = new Set<string>();
  for (const f of x.activas.filter(sirve)) {
    if (vistos.has(f.nombre) || f.origen === NOMBRE_RANURA[x.r]) continue;
    vistos.add(f.nombre); out.push({ tipo: f.grupo, nombre: f.nombre, detalle: conEs(f.texto) });
    if (out.length === 3) break;
  }
  return out;
}
/** Pasivas que hablan de algo, separando las que ya llevas de las que pide la guía en esta etapa. */
function pasivasDe(x: Ctx, re: RegExp, max = 2): Enlace[] {
  const vistos = new Set<string>(), out: Enlace[] = [];
  // «Item Energy Shield on Equipped Helmet» solo mira esa pieza.
  const ajena = (s: string) => (/Equipped Helmet/.test(s) && x.r !== 'helm') || (/Equipped Body Armour/.test(s) && x.r !== 'body');
  for (const t of x.textos) if (re.test(t.texto) && !ajena(t.texto) && !vistos.has(t.nombre)) { vistos.add(t.nombre); out.push({ tipo: t.tengo ? 'pasiva' : 'guia', nombre: t.nombre, detalle: t.tengo ? conEs(t.texto) : `${conEs(t.texto)} (la guía la coge en esta etapa)` }); if (out.length === max) break; }
  return out;
}
/** El daño físico también alimenta el veneno: solo cuenta si la build usa venenos. */
function veneno(x: Ctx): Enlace[] {
  const h = x.e?.habilidades.find(h => /viper|poison|plague/i.test([h.nombre, ...h.soportes.map(s => s.nombre)].join(' ')));
  if (!h) return [];
  const mia = x.p.habilidades.some(m => m.nombre.toLowerCase() === h.nombre.toLowerCase());
  return [{ tipo: mia ? 'habilidad' : 'guia', nombre: h.nombre, detalle: `La magnitud del veneno sale del daño físico y de caos del golpe${mia ? '' : '; la guía usa esta habilidad en esta etapa'}.` }];
}
function motivosDano(x: Ctx): Motivo[] {
  if (!x.h) return [];
  const out: Motivo[] = [], arma = /^w/.test(x.r), set = x.r === 'w3' || x.r === 'w4' ? 2 as const : 1 as const, lado = NOMBRE_RANURA[x.r];
  const suyas = (p: Personaje, eq: Equipo) => { const m = new Map<string, { e: Efecto; v: number }>(); for (const f of fuentes(p, eq, x.d.arbol, set).fuentes) if (f.grupo === 'pieza' && f.origen === lado) for (const e of f.efectos) { const k = `${e.de}/${e.tipo?.join()}/${e.si?.join()}`, y = m.get(k); if (y) y.v += e.v; else m.set(k, { e, v: e.v }); } return m; };
  const a = suyas(x.p, x.p.equipo), b = suyas(x.q, x.equipo);
  if (arma) {
    const A = x.p.objetos[x.p.equipo[x.r] ?? '']?.pdps ?? 0, B = x.q.objetos[x.equipo[x.r]!]?.pdps ?? 0;
    if (A !== B) out.push({ clave: 'arma', que: 'DPS físico del arma', icono: 'daga', antes: n(A), despues: n(B), bueno: B > A, uso: 'mucho', dano: null,
      porque: `${x.h} parte del daño de tus dagas: lo que pone el arma lo multiplican todas tus pasivas de daño.`, con: [...enlacesDano(x, { de: 'plano', v: 1, tipo: ['fisico'] }), ...veneno(x)] });
  }
  for (const k of new Set([...a.keys(), ...b.keys()])) {
    const e = (b.get(k) ?? a.get(k))!.e, va = a.get(k)?.v ?? 0, vb = b.get(k)?.v ?? 0;
    if (redondear(va, 2) === redondear(vb, 2)) continue;
    const pct = probarEfectos(x.p, x.h, x.d.arbol, x.d.habilidades, [{ ...e, v: vb - va }]), [que, icono] = nombreEfecto(e), u = e.de === 'plano' ? '' : ' %';
    const porque = pct === 0 ? `Solo funciona en otra situación o con otro tipo de habilidad: con ${x.h} no cambia nada.` : {
      plano: 'Se suma a cada golpe de tus dos manos, y después lo multiplican tus aumentos, tu velocidad y tus críticos.', extra: 'Añade a cada golpe una parte de todo tu daño, de otro tipo.',
      aumento: 'Se suma a los demás aumentos que ya tienes: cuanto más daño añadido lleves, más rinde.', mas: 'Multiplica todo lo demás.',
      velocidad: 'Repites más veces todo lo que hace cada golpe, incluidos los efectos al impactar.', critico: 'Cuántos de tus golpes son críticos. Rinde más cuanto mayor sea tu daño crítico.', bono: 'Cuánto más pega cada crítico. Rinde más cuanta más probabilidad de crítico tengas.', bonoBase: 'Cuánto más pega cada crítico. Tus aumentos de daño crítico lo multiplican.',
    }[e.de];
    out.push({ clave: k, que, icono, antes: n(va) + u, despues: n(vb) + u, bueno: vb > va, uso: pct == null || pct === 0 ? 'nada' : Math.abs(pct) >= 3 ? 'mucho' : 'algo', dano: pct, porque, con: pct === 0 ? [] : [...enlacesDano(x, e), ...(e.de === 'plano' && e.tipo![0] === 'fisico' ? veneno(x) : [])] });
  }
  return out;
}
const YA_EN_DANO = new Set<Clave>(['lo', 'hi', 'as', 'ss', 'crit', 'cdb', 'dmg']);
const ICONO: Partial<Record<Clave, string>> = { hp: 'vida', es: 'escudo', m: 'mana', ev: 'evasion', ar: 'armadura', s: 'fuerza', d: 'destreza', i: 'inteligencia', f: 'fuego', c: 'hielo', l: 'rayo', x: 'caos', spr: 'espiritu', ll: 'absorber', ml: 'absorber', ms: 'mover', rar: 'rareza', acc: 'precision', lvm: 'nivel', lvp: 'nivel', lva: 'nivel' };

function pideAtributo(x: Ctx, k: 's' | 'd' | 'i'): { pide: number; nombre: string; tipo: Enlace['tipo'] }[] {
  const out: { pide: number; nombre: string; tipo: Enlace['tipo'] }[] = [];
  for (const r of RANURAS) { const o = x.q.objetos[x.equipo[r] ?? '']; if (o?.req[k] != null && !out.some(y => y.nombre === o.nombre)) out.push({ pide: o.req[k]!, nombre: o.nombre, tipo: 'pieza' }); }
  for (const h of x.p.habilidades) { const v = x.p.gemas[h.nombre]?.[k]; if (v != null) out.push({ pide: v, nombre: h.nombre, tipo: 'habilidad' }); }
  for (const h of x.e?.habilidades ?? []) { const v = x.p.gemas[h.nombre]?.[k]; if (v != null && !out.some(y => y.nombre === h.nombre)) out.push({ pide: v, nombre: h.nombre, tipo: 'guia' }); }
  return out.sort((a, b) => b.pide - a.pide);
}
function motivoClave(x: Ctx, k: Clave): Motivo {
  const { a, b } = x, va = a[k] ?? 0, vb = b[k] ?? 0, sube = vb > va, u = ESTADISTICAS[k].u === '%' ? ' %' : ESTADISTICAS[k].u;
  const m = (uso: Motivo['uso'], porque: string, con: Enlace[] = [], dano: number | null = null): Motivo => ({ clave: k, que: nombreCifra(k), icono: ICONO[k] ?? 'nivel', antes: n(va) + u, despues: n(vb) + u, bueno: sube, uso, dano, porque, con });
  const enGuia = (): Enlace[] => { const l = x.e?.equipo[x.r]?.lineas.find(l => l.valores[k] != null); return l ? [{ tipo: 'guia', nombre: 'La guía lo pide en este hueco', detalle: conEs(l.texto) }] : []; };
  if (k === 'f' || k === 'c' || k === 'l') {
    const ra = Math.round(100 * recibe(va)), rb = Math.round(100 * recibe(vb)), baja = va === Math.min(...RES.map(r => a[r]));
    return m(ra === rb ? 'nada' : 'mucho', ra === rb ? `Ya estás en el máximo normal de ${TOPE} %: lo que pase de ahí no cuenta.` : `De un golpe de ${ELEMENTO[k]} de 100 pasas de recibir ${ra} a ${rb}.${baja ? ' Es tu resistencia más baja.' : ''}`,
      ra === rb ? [] : [{ tipo: 'tu', nombre: 'Tu vida y tu escudo', detalle: `Contra el ${ELEMENTO[k]}, tus ${n(b.hp + b.es, 0)} aguantan como ${n((b.hp + b.es) / recibe(vb), 0)}.` }]);
  }
  if (k === 'x') return m('algo', 'Reduce el daño de caos. Es la última de las cuatro que conviene subir.', [...enGuia(), ...pasivasDe(x, /Chaos Resistance/, 1)]);
  if (k === 'hp') return m('mucho', `Cambia tu vida un ${n(100 * (vb - va) / Math.max(1, va))} %. Vale contra cualquier golpe.`, [{ tipo: 'tu', nombre: 'Tus resistencias', detalle: `Por ellas, 10 de vida equivalen a ${n(10 / reciben(b))} contra golpes elementales.` }, ...enGuia()]);
  if (k === 'es') return m('mucho', 'Se gasta antes que la vida y se recarga solo si pasas un momento sin recibir daño.', [...pasivasDe(x, /Energy Shield/), ...enGuia()]);
  if (k === 'ev') return m('mucho', 'Hace que parte de los golpes falle del todo. El porcentaje exacto lo da tu panel del juego.', [...pasivasDe(x, /Evasion/), ...enGuia()]);
  if (k === 'ar') { const c = [...pasivasDe(x, /^\d+% increased Armour\b/), ...enGuia()]; return m(c.length ? 'algo' : 'nada', c.length ? 'Reduce golpes físicos.' : 'Tu build se defiende con evasión y escudo. Nada de lo que llevas aprovecha la armadura.', c); }
  if (k === 's' || k === 'd' || k === 'i') {
    const quien = pideAtributo(x, k), corto = quien.filter(y => vb < y.pide), abre = quien.filter(y => va < y.pide && vb >= y.pide), top = quien[0], margen = top ? vb - top.pide : null;
    const base = k === 's' ? `Da 2 de vida por punto: ${signo(2 * (vb - va))}.` : k === 'i' ? `Da 2 de maná por punto: ${signo(2 * (vb - va))}.` : 'Da precisión.';
    const con = (abre.length ? abre : quien.slice(0, 2)).map((y): Enlace => ({ tipo: y.tipo, nombre: y.nombre, detalle: `Pide ${y.pide} de ${ATRIBUTO[k]}.` }));
    if (abre.length) return m('mucho', `${base} Con ${n(vb)} ya llegas a lo que pide ${lista(abre.map(y => y.nombre))}.`, con);
    if (corto.length) return m('mucho', `${base} ${corto[0]!.nombre} pide ${corto[0]!.pide}: te faltan ${n(corto[0]!.pide - vb)}.`, con);
    if (margen == null) return m('nada', `${base} Nada de lo que llevas ni de lo que conozco de la guía pide ${ATRIBUTO[k]}.`);
    return m(margen < 10 ? 'algo' : 'nada', `${base} ${margen < 10 ? `Te deja ${n(margen)} de margen sobre lo que pide ${top!.nombre}.` : `Lo que más pide es ${top!.nombre}, con ${top!.pide}: te sobran ${n(margen)}.`}`, con);
  }
  if (k === 'spr') {
    if (!x.e) return m('algo', 'Mantiene activos heraldos y otros efectos permanentes.');
    const antes = compararHabilidades(x.p, x.e, a).filas.filter(f => f.faltaEspiritu > 0), luego = compararHabilidades(x.p, x.e, b).filas, abre = antes.filter(f => !luego.find(y => y.guia.nombre === f.guia.nombre)?.faltaEspiritu);
    const con = antes.map((f): Enlace => ({ tipo: 'guia', nombre: f.guia.nombre, detalle: abre.includes(f) ? 'Ya tendrías espíritu para activarla.' : `Le faltarían ${luego.find(y => y.guia.nombre === f.guia.nombre)?.faltaEspiritu ?? f.faltaEspiritu} de espíritu.` }));
    return m(con.length || !sube ? 'mucho' : 'algo', abre.length ? `Te deja activar ${lista(abre.map(f => f.guia.nombre))}, que pide la guía.` : 'Se reserva para mantener activos heraldos y otros efectos permanentes.', [...con, ...enGuia()].slice(0, 3));
  }
  if (k === 'm') return m('algo', 'Lo gastas al usar habilidades.', pasivasDe(x, /maximum Mana/, 1));
  if (k === 'll' || k === 'ml') return m('algo', `Recuperas ${k === 'll' ? 'vida' : 'maná'} según el daño físico que haces: cuanto más físico pegues, más recuperas.`, [...(k === 'ml' ? pasivasDe(x, /Mana Leeched/, 1) : []), ...enGuia()]);
  if (k === 'lvm' || k === 'lvp' || k === 'lva') {
    const ficha = x.h ? x.d.habilidades.habilidades[Object.keys(x.d.habilidades.habilidades).find(y => y.toLowerCase() === x.h!.toLowerCase()) ?? ''] : undefined, toca = k === 'lva' || (k === 'lvm' ? ficha?.melee : ficha?.proyectil);
    const pct = toca && x.h ? probarEfectos(x.p, x.h, x.d.arbol, x.d.habilidades, [], vb - va) : 0;
    return m(toca ? 'mucho' : enGuia().length ? 'algo' : 'nada', toca ? `Sube el nivel de ${x.h}, y con él su daño.` : `${x.h ?? 'Tu habilidad principal'} no es de ese tipo.`, enGuia(), pct);
  }
  if (k === 'cbl') return m('algo', 'Al atacar desde el sigilo, deja sangre corrupta que hace daño con el tiempo. No entra en tu DPS.', pasivasDe(x, /Ambush/i));
  const g = enGuia();
  return m(g.length || k === 'ms' ? 'algo' : 'nada', k === 'ms' ? 'Esquivas mejor y recorres antes las zonas. No entra en los puntos de daño ni de aguante.' : g.length ? 'La guía lo busca en esta pieza.' : 'La guía no lo pide en este hueco.', g);
}

// ---------- Nota ----------
function contexto(p: Personaje, e: Etapa | null, r: Ranura, o: Objeto, d: DatosDano): Ctx {
  const { h, activas, textos, a } = baseDe(p, e, d), id = o.id || '__nuevo', q = { ...p, objetos: { ...p.objetos, [id]: { ...o, id } } }, equipo = conPieza(p.equipo, r, id);
  return { p, e, d, h, a, b: calcular(q, equipo), q, equipo, r, activas, textos };
}
type Base = Pick<Ctx, 'h' | 'activas' | 'textos' | 'a'>;
let guardada: { p: Personaje; e: Etapa | null; d: DatosDano; base: Base } | null = null;
/** Lo que no depende de la pieza que se prueba. Se guarda lo último, porque se evalúan muchas piezas seguidas. */
function baseDe(p: Personaje, e: Etapa | null, d: DatosDano): Base {
  if (guardada?.p === p && guardada.e === e && guardada.d === d) return guardada.base;
  const h = habilidadPrincipal(p), dano = h ? analizar(p, h, d.arbol, d.habilidades) : null, mias = Object.keys(p.pasivas);
  const textos = [...mias.map(i => [i, true] as const), ...(e?.pasivas ?? []).filter(y => !(y.id in p.pasivas)).map(y => [y.id, false] as const)]
    .flatMap(([i, tengo]) => { const nodo = nodoDe(d.arbol, i, p.clase); return nodo && nodo.t !== 'atributo' ? nodo.s.map(texto => ({ nombre: nodo.n, texto, tengo })) : []; });
  const base: Base = { h, a: calcular(p), activas: dano && typeof dano !== 'string' ? dano.aportes.filter(y => y.activa).map(y => y.fuente) : [], textos };
  guardada = { p, e, d, base };
  return base;
}
export function evaluar(p: Personaje, e: Etapa | null, r: Ranura, o: Objeto, d: DatosDano): Evaluacion {
  const x = contexto(p, e, r, o, d), actual = p.objetos[p.equipo[r] ?? ''] ?? null, set2 = r === 'w3' || r === 'w4', sinDatos: string[] = [];
  const dudas = [...dudasDe(o), ...(actual ? dudasDe(actual) : [])], op = { set: set2 ? 2 as const : 1 as const, situaciones: ['vida' as const] };
  const da = x.h && !dudas.length ? estimar(p, p.equipo, x.h, d.arbol, d.habilidades, op) : null, db = da != null ? estimar(x.q, x.equipo, x.h!, d.arbol, d.habilidades, op) : null;
  const dano = da && db != null ? redondear(100 * (db / da - 1)) : null;
  if (dano == null) sinDatos.push(dudas.length ? `No sé calcular el daño con: ${lista(dudas)}.` : 'No puedo calcular el daño de tu habilidad principal.');
  const resiste = redondear(100 * (aguante(x.b) / aguante(x.a) - 1)), ca = cercania(e, r, actual), cb = cercania(e, r, o), guia = ca != null && cb != null ? redondear(10 * (cb - ca)) : 0;
  if (x.a.ev !== x.b.ev) sinDatos.push('La evasión cambia, pero su efecto depende del enemigo y no entra en la letra.');
  const puntos = redondear((dano ?? 0) + resiste + guia), rotos = requisitos(x.q, x.equipo).filter(y => y.grave), ya = requisitos(p).filter(y => y.grave).map(y => `${y.objeto.id}/${y.atributo}`);
  const bloqueos = rotos.filter(y => !ya.includes(`${y.objeto.id}/${y.atributo}`)).map(y => `${y.objeto.nombre} pide ${y.pide} de ${ATRIBUTO[y.atributo]} y tendrías ${n(y.tienes)}.`);
  const claves = (Object.keys(ESTADISTICAS) as Clave[]).filter(k => !YA_EN_DANO.has(k) && (x.a[k] ?? 0) !== (x.b[k] ?? 0));
  const peso = { mucho: 0, algo: 1, nada: 2 };
  const motivos = [...motivosDano(x), ...claves.map(k => motivoClave(x, k))].sort((a, b) => Number(b.bueno) - Number(a.bueno) || peso[a.uso] - peso[b.uso] || Math.abs(b.dano ?? 0) - Math.abs(a.dano ?? 0));
  for (const m of motivos) if (m.clave === 'arma') m.dano = dano;
  const partes = [dano ? `${signo(dano)} % de daño` : '', resiste ? `${signo(resiste)} % de aguante` : '', guia ? guia > 0 ? 'te acerca a la guía' : 'te aleja de la guía' : ''].filter(Boolean);
  return { puntos, dano, aguante: resiste, guia, cuando: bloqueos.length ? 'futuro' : 'ya', bloqueos, motivos, incompleta: dano == null, ganas: efectosPerdidos(o).filter(l => !efectosDe(l)), pierdes: efectosPerdidos(actual).filter(l => !efectosDe(l)), sinDatos, frase: partes.length ? `${lista(partes)}.` : 'No cambia ni tu daño ni tu aguante.' };
}

/** Un arma de otro tipo no sirve para las habilidades que usa la build. */
export const otraArma = (p: Personaje, o: Objeto): boolean => {
  const mias = (['w1', 'w2'] as const).flatMap(r => p.objetos[p.equipo[r] ?? '']?.clase ?? []);
  return ['dagger', 'weapon', 'offhand'].includes(o.clase ?? '') && mias.length > 0 && !mias.includes(o.clase!);
};

// ---------- Tabla completa ----------
export interface FilaTabla { clave: string; que: string; icono: string; antes: number; despues: number; u: string; /** Mejor cuanto más baja. */ menos?: true }
export interface GrupoTabla { nombre: string; filas: FilaTabla[] }
const GRUPOS: [string, Clave[]][] = [
  ['Defensa', ['hp', 'es', 'ev', 'ar']], ['Resistencias', ['f', 'c', 'l', 'x']], ['Atributos', ['s', 'd', 'i', 'spr', 'm']],
  ['Recuperación', ['ll', 'ml', 'loh', 'lok', 'reg', 'mr']], ['Otros', ['ms', 'acc', 'rar', 'cs', 'lvm', 'lvp', 'lva', 'defl', 'ail']],
];
/** Todas las estadísticas, antes y después, también las que no cambian. Las que no tienes en ningún caso se omiten, salvo las principales. */
export function tabla(p: Personaje, r: Ranura, o: Objeto | null, d: DatosDano): GrupoTabla[] {
  const id = o?.id || '__nuevo', q = o ? { ...p, objetos: { ...p.objetos, [id]: { ...o, id } } } : p, equipo = o ? conPieza(p.equipo, r, id) : p.equipo, a = calcular(p), b = calcular(q, equipo), h = habilidadPrincipal(p), dano: FilaTabla[] = [];
  const dudas = o && [o, p.objetos[p.equipo[r] ?? '']].some(y => y && dudasDe(y).length);
  const op = { set: r === 'w3' || r === 'w4' ? 2 as const : 1 as const, situaciones: ['vida' as const] }, da = h && !dudas ? analizar(p, h, d.arbol, d.habilidades, op) : null, db = h && !dudas ? analizar(q, h, d.arbol, d.habilidades, op, equipo) : null;
  if (da && db && typeof da !== 'string' && typeof db !== 'string') {
    const A = da, B = db, medio = (x: Dano, f: (g: Dano['calculo']['golpes'][number]) => number) => x.calculo.golpes.reduce((s, g) => s + f(g), 0) / x.calculo.golpes.length;
    const pon = (clave: string, que: string, icono: string, f: (x: Dano) => number, u = '', dec = 1) => dano.push({ clave, que, icono, antes: redondear(f(A), dec), despues: redondear(f(B), dec), u });
    pon('dps', `DPS de ${h}`, 'dano', x => x.estimado ?? x.calculo.total, '', 0); pon('golpe', 'Daño por golpe', 'dano', x => x.calculo.porGolpe * (x.factor ?? 1), '', 0);
    if (!A.calculo.porUso) pon('aps', 'Ataques por segundo', 'velocidad', x => x.calculo.velocidad, '', 2);
    pon('critico', 'Probabilidad de crítico', 'critico', x => medio(x, g => g.critico), '%'); pon('bono', 'Daño crítico', 'critico', x => medio(x, g => g.bono), '%');
    for (const k of TIPOS) if (medio(A, g => g.porTipo[k]) || medio(B, g => g.porTipo[k])) pon(`golpe-${k}`, `Daño ${TIPO_ES[k]} por golpe, sin crítico`, k, x => medio(x, g => g.porTipo[k]) * (x.factor ?? 1), '', 0);
    pon('aumento', 'Daño físico aumentado, en total', 'dano', x => medio(x, g => g.aumento.fisico), '%');
  }
  for (const w of ['w1', 'w2', 'w3', 'w4'] as const) { const x = p.objetos[p.equipo[w] ?? '']?.pdps ?? 0, y = q.objetos[equipo[w] ?? '']?.pdps ?? 0; if (x || y) dano.push({ clave: w, que: `DPS físico: ${NOMBRE_RANURA[w].replace(/^A/, 'a')}`, icono: 'daga', antes: x, despues: y, u: '' }); }
  dano.push({ clave: 'aguante', que: 'Daño elemental que aguantas', icono: 'escudo', antes: Math.round(aguante(a)), despues: Math.round(aguante(b)), u: '' });
  const resto = GRUPOS.map(([nombre, ks]): GrupoTabla => ({ nombre, filas: ks.filter((k, i) => a[k] || b[k] || (i < 4 && /Def|Res|Atr/.test(nombre))).map(k => ({ clave: k, que: nombreCifra(k), icono: ICONO[k] ?? 'nivel', antes: a[k] ?? 0, despues: b[k] ?? 0, u: ESTADISTICAS[k].u })) })).filter(g => g.filas.length);
  const total = dano.pop()!;
  resto[0]!.filas.unshift(total, { clave: 'reserva', que: 'Vida y escudo juntos', icono: 'vida', antes: a.hp + a.es, despues: b.hp + b.es, u: '' });
  for (const k of RES) resto[0]!.filas.push({ clave: `recibe-${k}`, que: `Recibes de un golpe de ${ELEMENTO[k]} de 100`, icono: ELEMENTO[k], antes: Math.round(100 * recibe(a[k])), despues: Math.round(100 * recibe(b[k])), u: '', menos: true });
  return [{ nombre: 'Daño', filas: dano }, ...resto].filter(g => g.filas.length);
}
