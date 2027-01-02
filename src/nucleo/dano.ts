// Daño de un ataque, por partes: arma, daño añadido, aumentos, crítico y velocidad, con cuánto aporta cada fuente.
// Reglas comprobadas en Path of Building (PoE 2). Lo que no se sabe (otras gemas de soporte, efectos temporales) no se
// inventa: se mide contra el número que enseña el juego y se muestra como «sin identificar».
import { redondear, type Valores } from './modificadores.ts';
import { esArma, type Objeto } from './objetos.ts';
import { calcular as panelCon, NOMBRE_RANURA, RANURAS, type Equipo, type Personaje, type Ranura } from './personaje.ts';
import { nodoDe, type DatosArbol } from './arbol.ts';

export const TIPOS = ['fisico', 'fuego', 'hielo', 'rayo', 'caos'] as const;
export type TipoDano = typeof TIPOS[number];
export type Situacion = 'vida' | 'vidabaja' | 'emboscada' | 'unico' | 'alerta';
type Uso = 'area' | 'melee' | 'proyectil' | 'daga';
type Requisito = Situacion | Uso;
export type Efecto = { de: 'plano' | 'aumento' | 'mas' | 'velocidad' | 'critico' | 'bono' | 'bonoBase' | 'extra'; v: number; tipo?: TipoDano[]; si?: Requisito[] };

interface FichaHabilidad {
  nombre: string; niveles: number[]; velocidad: number; area: boolean; melee: boolean; proyectil: boolean;
  dosArmas: { dano: number; velocidad: number; emboscada: number }; porUso: boolean;
}
export interface DatosHabilidades { fuente: string; commit: string; habilidades: Record<string, FichaHabilidad> }

// ---------- De texto a efecto ----------
const N = '\\+?(-?[\\d.,]+) ?';
const TIPO_ES: Record<string, TipoDano> = { 'físico': 'fisico', 'de fuego': 'fuego', 'de hielo': 'hielo', 'de rayo': 'rayo', 'de caos': 'caos' };
const TIPO_EN: Record<string, TipoDano> = { physical: 'fisico', fire: 'fuego', cold: 'hielo', lightning: 'rayo', chaos: 'caos' };
const ES = '(físico|de fuego|de hielo|de rayo|de caos)', EN = '(physical|fire|cold|lightning|chaos)';
const ELEMENTAL: TipoDano[] = ['fuego', 'hielo', 'rayo'];
type Lector = [RegExp, (m: string[], n: (i: number) => number) => Efecto[]];
const t = (s: string): TipoDano[] => [TIPO_ES[s.toLowerCase()] ?? TIPO_EN[s.toLowerCase()]!];
const aum = (v: number, x: Partial<Efecto> = {}): Efecto[] => [{ de: 'aumento', v, ...x }];
const L = (re: string, f: Lector[1]): Lector => [new RegExp(`^${re}$`, 'i'), f];
const LECTORES: Lector[] = [
  L(`agrega de ${N}a ${N}de daño ${ES} a los ataques`, (m, n) => [{ de: 'plano', v: (n(1) + n(2)) / 2, tipo: t(m[3]!) }]),
  L(`adds ${N}to ${N}${EN} damage to attacks`, (m, n) => [{ de: 'plano', v: (n(1) + n(2)) / 2, tipo: t(m[3]!) }]),
  L(`daño aumentado un ${N}%`, (_, n) => aum(n(1))), L(`${N}% increased damage`, (_, n) => aum(n(1))),
  L(`daño (?:de|con) (?:los )?ataques? aumentado un ${N}%`, (_, n) => aum(n(1))), L(`${N}% increased attack damage`, (_, n) => aum(n(1))),
  L(`daño ${ES} (?:global )?aumentado un ${N}%`, (m, n) => aum(n(2), { tipo: t(m[1]!) })), L(`${N}% increased (?:global )?${EN} damage`, (m, n) => aum(n(1), { tipo: t(m[2]!) })),
  L(`daño elemental (?:con|de) (?:los )?ataques aumentado un ${N}%|daño elemental aumentado un ${N}%`, (m, n) => aum(m[1] ? n(1) : n(2), { tipo: ELEMENTAL })),
  L(`${N}% increased elemental damage(?: with attacks)?`, (_, n) => aum(n(1), { tipo: ELEMENTAL })),
  L(`${N}% increased damage with daggers`, (_, n) => aum(n(1), { si: ['daga'] })),
  L(`${N}% increased (?:attack area|area) damage`, (_, n) => aum(n(1), { si: ['area'] })),
  L(`${N}% increased melee damage`, (_, n) => aum(n(1), { si: ['melee'] })), L(`${N}% increased projectile damage`, (_, n) => aum(n(1), { si: ['proyectil'] })),
  L(`${N}% increased damage with ambushing skills`, (_, n) => aum(n(1), { si: ['emboscada'] })),
  L(`${N}% increased attack damage while on full life`, (_, n) => aum(n(1), { si: ['vida'] })), L(`${N}% increased attack damage while on low life`, (_, n) => aum(n(1), { si: ['vidabaja'] })),
  L(`${N}% increased damage against high alert enemies`, (_, n) => aum(n(1), { si: ['alerta'] })),
  L(`${N}% increased damage with hits against unique enemies`, (_, n) => aum(n(1), { si: ['unico'] })),
  L(`${N}% more damage against rare and unique enemies`, (_, n) => [{ de: 'mas', v: n(1), si: ['unico'] }]),
  L(`velocidad de (?:ataque|habilidades) aumentada un ${N}%`, (_, n) => [{ de: 'velocidad', v: n(1) }]), L(`${N}% increased (?:attack|skill) speed`, (_, n) => [{ de: 'velocidad', v: n(1) }]),
  L(`${N}% increased attack speed with daggers`, (_, n) => [{ de: 'velocidad', v: n(1), si: ['daga'] }]),
  L(`probabilidad de impacto crítico aumentada un ${N}%`, (_, n) => [{ de: 'critico', v: n(1) }]), L(`${N}% increased critical hit chance(?: for attacks)?`, (_, n) => [{ de: 'critico', v: n(1) }]),
  L(`${N}% increased critical hit chance with daggers`, (_, n) => [{ de: 'critico', v: n(1), si: ['daga'] }]),
  L(`${N}% a la bonificación de daño crítico`, (_, n) => [{ de: 'bonoBase', v: n(1) }]), L(`${N}% to critical damage bonus`, (_, n) => [{ de: 'bonoBase', v: n(1) }]),
  L(`bonificación de daño crítico aumentada un ${N}%`, (_, n) => [{ de: 'bono', v: n(1) }]), L(`${N}% increased critical damage bonus(?: for attack damage)?`, (_, n) => [{ de: 'bono', v: n(1) }]),
  L(`${N}% increased critical damage bonus with daggers`, (_, n) => [{ de: 'bono', v: n(1), si: ['daga'] }]),
  L(`${N}% increased critical damage bonus with ambushing skills`, (_, n) => [{ de: 'bono', v: n(1), si: ['emboscada'] }]),
  L(`${N}% increased critical damage bonus against unique enemies`, (_, n) => [{ de: 'bono', v: n(1), si: ['unico'] }]),
  L(`gain ${N}% of (?:attack )?damage as extra ${EN} damage`, (m, n) => [{ de: 'extra', v: n(1), tipo: t(m[2]!) }]),
];
/** null: la línea no cambia el daño o la app no sabe contarla. */
export function efectosDe(texto: string): Efecto[] | null {
  const s = texto.replace(/(\d)\([^)]*\)/g, '$1').trim();
  for (const [re, f] of LECTORES) { const m = s.match(re); if (m) return f(m as unknown as string[], i => Number(m[i]!.replace(',', '.'))); }
  return null;
}
const HABLA_DE_DANO = /daño|crític|damage|critical|attack speed|velocidad de ataque/i, AJENO = /espinas|thorns|taken|recibid|infligido|se absorbe|leech|stun|shade|impale|hechizos|spell|esta arma|this weapon|minion|hit equal to/i;
/** El daño elemental propio de un arma ya está en las cifras de su ficha, si la ficha las trae. */
const enLaFicha = (o: Objeto, s: string) => (esArma(o.clase) && o.props.crit != null && /^\+[\d.]+(?:\([^)]*\))?% to critical hit chance$/i.test(s.trim())) || esArma(o.clase) && !!o.props.ele?.length && /^(?:agrega de .* de daño de (?:fuego|hielo|rayo|caos)|adds .* (?:fire|cold|lightning|chaos) damage)$/i.test(s.trim());
/** Líneas de una pieza que tocan tu daño y la app no sabe contar: con ellas, el DPS calculado no es fiable. */
export const dudasDe = (o: Objeto): string[] => o.mods.filter(m => !enLaFicha(o, m.texto) && !efectosDe(m.texto) && !Object.keys(m.locales).length && !Object.keys(m.stats).length && HABLA_DE_DANO.test(m.texto) && !AJENO.test(m.texto)).map(m => m.texto);
function deCifras(v: Valores): Efecto[] {
  const e: Efecto[] = [];
  if (v.lo || v.hi) e.push({ de: 'plano', v: ((v.lo ?? 0) + (v.hi ?? 0)) / 2, tipo: ['fisico'] });
  if (v.dmg) e.push({ de: 'aumento', v: v.dmg });
  if (v.as || v.ss) e.push({ de: 'velocidad', v: (v.as ?? 0) + (v.ss ?? 0) });
  if (v.crit) e.push({ de: 'critico', v: v.crit });
  if (v.cdb) e.push({ de: 'bono', v: v.cdb });
  return e;
}

// ---------- Fuentes ----------
type Grupo = 'pieza' | 'pasiva' | 'soporte';
/** Lo que hace cada soporte con el golpe que enseña el juego. Una lista vacía: no lo cambia. Datos de Path of Building, del mismo commit que habilidades.json. */
const SOPORTES: Record<string, [string, Efecto[]]> = {
  'brutality i': ['Gain 25% of Damage as Extra Physical Damage, 50% less Elemental Damage', [{ de: 'extra', v: 25, tipo: ['fisico'] }, { de: 'mas', v: -50, tipo: ELEMENTAL }]],
  'brutality ii': ['Gain 30% of Damage as Extra Physical Damage, 50% less Elemental Damage', [{ de: 'extra', v: 30, tipo: ['fisico'] }, { de: 'mas', v: -50, tipo: ELEMENTAL }]],
  'magnified area i': ['35% increased Area of Effect', []],
  'impaling blade i': ['La espada que sale del suelo pega aparte', []], 'impaling blade ii': ['La espada que sale del suelo pega aparte', []],
};
export const conoceSoporte = (n: string): boolean => Object.hasOwn(SOPORTES, n.toLowerCase());
export interface Fuente { id: string; grupo: Grupo; nombre: string; origen: string; texto: string; efectos: Efecto[]; mano?: 0 | 1 }
interface Mano { ranura: Ranura; objeto: Objeto; base: Partial<Record<TipoDano, number>>; aps: number; crit: number }
export type Opciones = { set: 1 | 2; situaciones: Situacion[] };
export const COMO_EL_JUEGO: Opciones = { set: 1, situaciones: ['vida'] };
const med = (r: [number, number]) => (r[0] + r[1]) / 2;

function manoDe(ranura: Ranura, o: Objeto): Mano | null {
  if (!o.props.aps || !(o.props.phys || o.props.ele)) return null;
  const base: Mano['base'] = o.props.phys ? { fisico: med(o.props.phys) } : {};
  const con = o.mods.flatMap(m => { const s = m.texto.replace(/(\d)\([^)]*\)/g, '$1').match(new RegExp(`^(?:agrega de ${N}a ${N}de daño ${ES}|adds ${N}to ${N}${EN} damage)$`, 'i')); return s ? [{ v: [s[1] ?? s[4], s[2] ?? s[5]].map(x => Number(x!.replace(',', '.'))), t: t((s[3] ?? s[6])!)[0]! }] : []; });
  for (const r of o.props.ele ?? []) { const k = con.find(c => c.v[0] === r[0] && c.v[1] === r[1])?.t ?? 'fuego'; base[k] = (base[k] ?? 0) + med(r); }
  return { ranura, objeto: o, base, aps: o.props.aps, crit: o.props.crit ?? 0 };
}
export function fuentes(p: Personaje, equipo: Equipo, arbol: DatosArbol, set: 1 | 2): { fuentes: Fuente[]; sinContar: { origen: string; texto: string }[] } {
  const out: Fuente[] = [], sin: { origen: string; texto: string }[] = [];
  for (const r of RANURAS) {
    if (set === 1 ? r === 'w3' || r === 'w4' : r === 'w1' || r === 'w2') continue;
    const o = p.objetos[equipo[r] ?? ''];
    if (!o) continue;
    const mano = r === 'w1' || r === 'w3' ? 0 : r === 'w2' || r === 'w4' ? 1 : undefined;
    const nueva = (texto: string, efectos: Efecto[], i: number | string) => out.push({ id: `${r}/${i}`, grupo: 'pieza', nombre: o.nombre, origen: NOMBRE_RANURA[r], texto, efectos, ...(mano !== undefined ? { mano } : {}) });
    o.mods.forEach((m, i) => {
      // En un arma, el daño, la velocidad y el crítico propios ya están dentro de sus cifras.
      let e = efectosDe(m.texto);
      if (esArma(o.clase)) e = e?.filter(x => x.de === 'bonoBase' || (!Object.keys(m.locales).length && x.de !== 'velocidad' && x.de !== 'critico' && x.tipo?.[0] !== 'fisico') || /habilidades|skill/i.test(m.texto)) ?? null;
      e ??= esArma(o.clase) ? [] : deCifras(m.stats);
      if (e.length) nueva(m.texto, e, i); else if (!Object.keys(m.locales).length && HABLA_DE_DANO.test(m.texto) && !AJENO.test(m.texto) && !esArma(o.clase)) sin.push({ origen: o.nombre, texto: m.texto });
    });
    if (!o.mods.length) deCifras(o.stats).forEach((e, i) => nueva('Anotado a mano', [e], i));
  }
  for (const [id, s] of Object.entries(p.pasivas)) {
    if (s && s !== set) continue;
    const n = nodoDe(arbol, id, p.clase);
    n?.s.forEach((texto, i) => {
      const e = efectosDe(texto);
      if (e) out.push({ id: `${id}/${i}`, grupo: 'pasiva', nombre: n.n, origen: id, texto, efectos: e });
      else if (HABLA_DE_DANO.test(texto) && !AJENO.test(texto)) sin.push({ origen: n.n, texto });
    });
  }
  return { fuentes: out, sinContar: sin };
}

// ---------- Cálculo ----------
export interface Golpe { mano: Mano; porTipo: Record<TipoDano, number>; plano: Record<TipoDano, number>; multiplicador: number; aumento: Record<TipoDano, number>; critico: number; bono: number; medio: number }
interface Calculo { ficha: FichaHabilidad; nivel: number; golpes: Golpe[]; velocidad: number; velocidadBase: number; porGolpe: number; total: number; porUso: boolean }
const cero = (): Record<TipoDano, number> => ({ fisico: 0, fuego: 0, hielo: 0, rayo: 0, caos: 0 });

const ranuraDe = (m: 0 | 1): Ranura[] => m ? ['w2', 'w4'] : ['w1', 'w3'];

function resolver(ficha: FichaHabilidad, nivel: number, manos: Mano[], fs: Fuente[], situaciones: Situacion[]): Calculo {
  const dos = manos.length > 1, daga = (m: Mano) => m.objeto.clase === 'dagger';
  const vale = (e: Efecto, m: Mano) => (e.si ?? []).every(c => c === 'area' ? ficha.area : c === 'melee' ? ficha.melee : c === 'proyectil' ? ficha.proyectil : c === 'daga' ? daga(m) : situaciones.includes(c));
  const multiplicador = ficha.niveles[Math.min(ficha.niveles.length, Math.max(1, nivel)) - 1]! * (dos ? (1 + ficha.dosArmas.dano / 100) * (situaciones.includes('emboscada') ? 1 + ficha.dosArmas.emboscada / 100 : 1) : 1);
  const golpes = manos.map((mano): Golpe => {
    const es = fs.flatMap(f => f.efectos.filter(e => e.de !== 'bonoBase' || f.mano === undefined || ranuraDe(f.mano).includes(mano.ranura))).filter(e => vale(e, mano));
    const suma = (de: Efecto['de'], tipo?: TipoDano) => es.reduce((a, e) => a + (e.de === de && (!e.tipo || !tipo || e.tipo.includes(tipo)) ? e.v : 0), 0);
    const extra = (k: TipoDano) => es.reduce((a, e) => a + (e.de === 'extra' && e.tipo?.[0] === k ? e.v : 0), 0);
    const plano = cero(), aumento = cero(), porTipo = cero();
    for (const k of TIPOS) plano[k] = (mano.base[k] ?? 0) + es.reduce((a, e) => a + (e.de === 'plano' && e.tipo?.[0] === k ? e.v : 0), 0);
    const base = TIPOS.reduce((a, k) => a + plano[k], 0), mas = (k: TipoDano) => es.reduce((a, e) => a * (e.de === 'mas' && (!e.tipo || e.tipo.includes(k)) ? 1 + e.v / 100 : 1), 1);
    for (const k of TIPOS) { aumento[k] = suma('aumento', k); porTipo[k] = (plano[k] + base * extra(k) / 100) * multiplicador * (1 + aumento[k] / 100) * mas(k); }
    const critico = Math.min(100, mano.crit * (1 + suma('critico') / 100)), bono = (100 + suma('bonoBase')) * (1 + suma('bono') / 100);
    return { mano, porTipo, plano, multiplicador, aumento, critico, bono, medio: TIPOS.reduce((a, k) => a + porTipo[k], 0) * (1 + critico / 100 * bono / 100) };
  });
  const velocidadBase = manos.length / manos.reduce((a, m) => a + 1 / m.aps, 0);
  const inc = fs.flatMap(f => f.efectos).reduce((a, e) => a + (e.de === 'velocidad' && manos.every(m => vale(e, m)) ? e.v : 0), 0);
  const velocidad = velocidadBase * (1 + inc / 100) * (1 + ficha.velocidad / 100) * (dos ? 1 + ficha.dosArmas.velocidad / 100 : 1);
  const porGolpe = golpes.reduce((a, g) => a + g.medio, 0) / golpes.length;
  return { ficha, nivel, golpes, velocidad, velocidadBase, porGolpe, total: ficha.porUso ? porGolpe : porGolpe * velocidad, porUso: ficha.porUso };
}

export interface Aporte { fuente: Fuente; activa: boolean; pct: number }
interface Prueba { nombre: string; icono: string; pct: number }
export interface Dano {
  calculo: Calculo; factor: number | null; estimado: number | null; medido: { dps: number; fecha: string } | null;
  grupos: Record<Grupo, number>;   // qué parte del daño perderías sin ninguna de esas fuentes
  aportes: Aporte[]; pruebas: Prueba[]; sinContar: { origen: string; texto: string }[];
}
export type Fallo = 'sin-ficha' | 'sin-arma';
const clave = (ficha: string, manos: number) => ficha === 'Dagger Stab' && manos === 1 ? 'Dagger Stab (una daga)' : ficha;

function preparar(p: Personaje, equipo: Equipo, habilidad: string, arbol: DatosArbol, datos: DatosHabilidades, set: 1 | 2) {
  const mia = p.habilidades.find(h => h.nombre.toLowerCase() === habilidad.toLowerCase());
  const manos = (set === 1 ? ['w1', 'w2'] as const : ['w3', 'w4'] as const).flatMap(r => { const o = p.objetos[equipo[r] ?? '']; const m = o && esArma(o.clase) ? manoDe(r, o) : null; return m ? [m] : []; });
  const nombre = Object.keys(datos.habilidades).find(k => k.toLowerCase() === (mia?.nombre ?? habilidad).toLowerCase());
  const ficha = nombre ? datos.habilidades[clave(nombre, manos.length)] : undefined;
  if (!ficha) return 'sin-ficha' as const;
  if (!manos.length) return 'sin-arma' as const;
  // El nivel que enseña el juego ya incluye tu equipo de entonces: solo cuenta la diferencia.
  const a = panelCon(p, p.equipoPanel), b = panelCon(p, equipo), claves = ['lva', ...(ficha.melee ? ['lvm'] : []), ...(ficha.proyectil ? ['lvp'] : [])] as ('lva' | 'lvm' | 'lvp')[];
  const nivel = (mia?.nivel ?? 1) + claves.reduce((s, k) => s + (b[k] ?? 0) - (a[k] ?? 0), 0);
  const suyas = fuentes(p, equipo, arbol, set);
  for (const s of mia?.soportes ?? []) { const x = Object.hasOwn(SOPORTES, s.toLowerCase()) ? SOPORTES[s.toLowerCase()] : undefined; if (x) suyas.fuentes.push({ id: `soporte/${s}`, grupo: 'soporte', nombre: s, origen: mia!.nombre, texto: x[0], efectos: x[1] }); }
  return { ficha, manos, nivel, ...suyas };
}

/** La habilidad con la que se comparan las piezas: la última que se midió en el juego. */
export const habilidadPrincipal = (p: Personaje): string | null => p.mediciones.findLast(m => m.dps != null && m.habilidad)?.habilidad ?? p.habilidades[0]?.nombre ?? null;

/** Cifra que enseñaría el juego con otro equipo. Sirve para comparar piezas; usa la última medición para lo que no se sabe. */
export function estimar(p: Personaje, equipo: Equipo, habilidad: string, arbol: DatosArbol, datos: DatosHabilidades, op: Opciones = COMO_EL_JUEGO): number | null {
  const x = preparar(p, equipo, habilidad, arbol, datos, op.set);
  if (typeof x === 'string') return null;
  return resolver(x.ficha, x.nivel, x.manos, x.fuentes, op.situaciones).total * (factorDe(p, habilidad, arbol, datos)?.factor ?? 1);
}
/** Como estimar, sin ajustar a lo medido. Vale para comparar: el ajuste es el mismo en los dos lados. */
export function estimarRelativo(p: Personaje, equipo: Equipo, habilidad: string, arbol: DatosArbol, datos: DatosHabilidades, op: Opciones = COMO_EL_JUEGO): number | null {
  const x = preparar(p, equipo, habilidad, arbol, datos, op.set);
  return typeof x === 'string' ? null : resolver(x.ficha, x.nivel, x.manos, x.fuentes, op.situaciones).total;
}
function factorDe(p: Personaje, habilidad: string, arbol: DatosArbol, datos: DatosHabilidades): { factor: number; dps: number; fecha: string } | null {
  const m = p.mediciones.findLast(x => x.dps != null && x.habilidad.toLowerCase() === habilidad.toLowerCase());
  if (!m?.dps) return null;
  const x = preparar({ ...p, pasivas: m.pasivas ?? p.pasivas }, m.equipo ?? p.original.equipo, habilidad, arbol, datos, 1);
  if (typeof x === 'string') return null;
  return { factor: m.dps / resolver(x.ficha, x.nivel, x.manos, x.fuentes, COMO_EL_JUEGO.situaciones).total, dps: m.dps, fecha: m.fecha };
}

/** Lo que suman unos efectos sueltos, en %, sin cambiar nada más. Sirve para saber cuánto vale cada línea de una pieza. */
export function probarEfectos(p: Personaje, habilidad: string, arbol: DatosArbol, datos: DatosHabilidades, efectos: Efecto[], niveles = 0, op: Opciones = COMO_EL_JUEGO): number | null {
  const x = preparar(p, p.equipo, habilidad, arbol, datos, op.set);
  if (typeof x === 'string') return null;
  const con = (fs: Fuente[], nivel: number) => resolver(x.ficha, nivel, x.manos, fs, op.situaciones).total;
  return redondear(100 * (con([...x.fuentes, { id: 'prueba', grupo: 'pieza', nombre: '', origen: '', texto: '', efectos }], x.nivel + niveles) / con(x.fuentes, x.nivel) - 1), 1);
}

const PRUEBAS: [string, string, Efecto][] = [
  ['10 de daño físico añadido', 'fisico', { de: 'plano', v: 10, tipo: ['fisico'] }], ['10 % de daño físico aumentado', 'dano', { de: 'aumento', v: 10, tipo: ['fisico'] }],
  ['10 % de velocidad de ataque', 'velocidad', { de: 'velocidad', v: 10 }], ['10 % de probabilidad de crítico', 'critico', { de: 'critico', v: 10 }], ['10 % de daño crítico', 'critico', { de: 'bono', v: 10 }],
];
export function analizar(p: Personaje, habilidad: string, arbol: DatosArbol, datos: DatosHabilidades, op: Opciones = COMO_EL_JUEGO, equipo: Equipo = p.equipo): Dano | Fallo {
  const x = preparar(p, equipo, habilidad, arbol, datos, op.set);
  if (typeof x === 'string') return x;
  const con = (fs: Fuente[], nivel = x.nivel) => resolver(x.ficha, nivel, x.manos, fs, op.situaciones), calculo = con(x.fuentes), pct = (n: number) => redondear(100 * n, 1);
  const aportes = x.fuentes.map(fuente => { const q = pct(calculo.total / con(x.fuentes.filter(f => f !== fuente)).total - 1); return { fuente, pct: q, activa: q !== 0 }; }).sort((a, b) => b.pct - a.pct);
  const suelta = (e: Efecto): Fuente => ({ id: 'prueba', grupo: 'pieza', nombre: '', origen: '', texto: '', efectos: [e] });
  const pruebas: Prueba[] = [...PRUEBAS.map(([nombre, icono, e]) => ({ nombre, icono, pct: pct(con([...x.fuentes, suelta(e)]).total / calculo.total - 1) })),
    { nombre: '1 nivel más de la gema', icono: 'gema', pct: pct(con(x.fuentes, x.nivel + 1).total / calculo.total - 1) }].sort((a, b) => b.pct - a.pct);
  const sin = (g: Grupo) => pct(1 - con(x.fuentes.filter(f => f.grupo !== g)).total / calculo.total);
  const f = factorDe(p, habilidad, arbol, datos);
  return { calculo, grupos: { pieza: sin('pieza'), pasiva: sin('pasiva'), soporte: sin('soporte') }, aportes, pruebas, sinContar: x.sinContar, factor: f?.factor ?? null, medido: f ? { dps: f.dps, fecha: f.fecha } : null, estimado: f ? calculo.total * f.factor : null };
}
