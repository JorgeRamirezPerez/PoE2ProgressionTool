// Para qué sirve cada estadística en esta build: qué da, qué la usa de lo que llevas y cuánto la pide la guía.
import { nodoDe } from './arbol.ts';
import type { Etapa } from './build.ts';
import { ambos } from './catalogo.ts';
import { habilidadPrincipal, probarEfectos, type Efecto } from './dano.ts';
import { ESTADISTICAS, redondear, type Clave } from './modificadores.ts';
import { NOMBRE_RANURA, RANURAS, type Personaje } from './personaje.ts';
import type { DatosDano } from './recomendar.ts';
import { traducir } from './traducir.ts';

/** Las defensas y el daño propios de una pieza ayudan a lo mismo que su cifra general. */
const IGUAL: Partial<Record<Clave, Clave>> = { les: 'es', lev: 'ev', lar: 'ar', hi: 'lo', whi: 'wlo' };
/** Las estadísticas que la guía busca en sus piezas, de la que más veces a la que menos. */
export function pideLaGuia(e: Etapa | null): Map<Clave, string[]> {
  const m = new Map<Clave, string[]>();
  for (const r of RANURAS) for (const l of e?.equipo[r]?.lineas ?? []) for (const k0 of Object.keys(l.valores) as Clave[]) {
    const k = IGUAL[k0] ?? k0, sitio = NOMBRE_RANURA[r].toLowerCase(), ya = m.get(k) ?? [];
    if (!ya.includes(sitio)) m.set(k, [...ya, sitio]);
  }
  return new Map([...m].sort((a, b) => b[1].length - a[1].length));
}
/** Si una propiedad ayuda a esta build. «def» sube las defensas de la pieza, así que vale si la guía busca alguna. */
export const sirveA = (pide: Map<Clave, string[]>, k: Clave): boolean => k === 'def' ? pide.has('es') || pide.has('ev') || pide.has('ar') : pide.has(IGUAL[k] ?? k);

export interface Uso {
  clave: Clave; titulo: string;
  /** Lo que da, con cifras: «Cada 10 de destreza te dan 60 de precisión». */
  da: string[];
  /** Quién la usa o la pide de lo que llevas. */
  usan: string[];
  /** En cuántas piezas la busca la guía. */
  guia: string[];
}
const lista = (xs: string[]) => xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`;
const n = (x: number) => String(redondear(x, 1)).replace('.', ',');
/** Qué texto del árbol habla de cada una. */
const HABLA: Partial<Record<Clave, RegExp>> = {
  s: /\bStrength\b/, d: /\bDexterity\b/, i: /\bIntelligence\b/, hp: /\bmaximum Life\b/, es: /\bEnergy Shield\b/, m: /\bmaximum Mana\b/, ev: /\bEvasion\b/, spr: /\bSpirit\b/,
  crit: /Critical Hit Chance/, cdb: /Critical Damage/, as: /Attack Speed/, acc: /Accuracy/, lo: /Physical Damage/, ll: /Leech/, ms: /Movement Speed/, f: /Fire Resistance|Elemental Resistances/, c: /Cold Resistance|Elemental Resistances/, l: /Lightning Resistance|Elemental Resistances/, x: /Chaos Resistance/,
};
const TABLA: [Clave, (p: Personaje) => string[], Efecto | null][] = [
  // Path of Building PoE2, CalcPerform.lua y Data.lua: 2 de vida, 6 de precisión y 2 de maná por punto.
  ['s', () => ['Cada 10 de fuerza dan 20 de vida.', 'Hace falta para llevar piezas y gemas que la piden.'], null],
  ['d', () => ['Cada 10 de destreza dan 60 de precisión: fallas menos ataques.', 'Hace falta para llevar piezas y gemas que la piden.'], null],
  ['i', () => ['Cada 10 de inteligencia dan 20 de maná.', 'Hace falta para llevar piezas y gemas que la piden.'], null],
  ['lo', () => ['Se suma a cada ataque y después lo multiplica el resto de tu daño.'], { de: 'plano', v: 10, tipo: ['fisico'] }],
  ['as', () => ['Atacas más veces por segundo.'], { de: 'velocidad', v: 10 }],
  ['crit', () => ['Más golpes son críticos.'], { de: 'critico', v: 10 }],
  ['cdb', () => ['Cada golpe crítico pega más.'], { de: 'bono', v: 10 }],
  ['dmg', () => ['Sube todo tu daño. Se suma a los demás aumentos que ya tienes.'], { de: 'aumento', v: 10 }],
  ['acc', () => ['Sube la probabilidad de acertar. La destreza también la da.'], null],
  ['ll', () => ['Recuperas vida con parte del daño físico que haces.'], null],
  ['ms', () => ['Te mueves más rápido.'], null],
  ['wlo', () => ['Se suma al daño base del arma, y después lo sube su propio porcentaje.'], null],
  ['ipd', () => ['Multiplica el daño base del arma y el que lleva añadido: es lo que más cambia un arma física.'], null],
  ['wcr', () => ['Sube la probabilidad de crítico base del arma. El resto de tus aumentos de crítico la multiplican.'], null],
  ['was', () => ['Multiplica los ataques por segundo del arma.'], null],
  ['def', () => ['Sube la evasión, el escudo o la armadura de esa pieza, no los de las demás.'], null],
];
export function usos(p: Personaje, e: Etapa | null, d: DatosDano): Uso[] {
  const pide = pideLaGuia(e), h = habilidadPrincipal(p), claves = new Set(TABLA.map(x => x[0]));
  const nodos = Object.keys(p.pasivas).flatMap(id => { const x = nodoDe(d.arbol, id, p.clase); return x ? [x] : []; });
  const uno = (k: Clave, da: string[], ef: Efecto | null): Uso => {
    const usan: string[] = [];
    if (k === 's' || k === 'd' || k === 'i') {
      const vistos = new Set<string>();
      for (const r of RANURAS) { const o = p.objetos[p.equipo[r] ?? '']; if (o?.req[k] && !vistos.has(o.id)) { vistos.add(o.id); usan.push(`${o.nombre} pide ${o.req[k]}`); } }
      for (const x of p.habilidades) { const v = p.gemas[x.nombre]?.[k]; if (v) usan.push(`La gema ${x.nombre} pide ${v}`); }
    }
    const pct = ef && h ? probarEfectos(p, h, d.arbol, d.habilidades, [ef]) : null;
    if (pct) da = [...da, ef!.de === 'plano' ? `Con ${h}, 10 de media suben tu daño un ${n(pct)} %.` : `Con ${h}, un 10 % más sube tu daño un ${n(pct)} %.`];
    const re = HABLA[k], vistas = new Set<string>();
    if (re) for (const x of nodos) { const t = x.s.find(s => re.test(s) && !/\b(Shades|Minions|Allies|Enemies|Companions|Totems) have\b/.test(s) && !/^\+\d+ to (Strength|Dexterity|Intelligence|any Attribute)$/.test(s)); if (t && !vistas.has(x.n) && vistas.size < 3) { vistas.add(x.n); usan.push(`Tu pasiva ${x.n}: ${ambos(t, traducir(t))}`); } }
    return { clave: k, titulo: ESTADISTICAS[k].en, da, usan, guia: pide.get(k) ?? [] };
  };
  return [...TABLA.map(([k, da, ef]) => uno(k, da(p), ef)), ...[...new Set([...pide.keys(), ...Object.keys(HABLA) as Clave[]])].filter(k => !claves.has(k)).map(k => uno(k, [], null))];
}
/** «La guía la busca en 4 piezas: casco, guantes, botas y cinturón.» */
export const fraseGuia = (u: Uso): string => u.guia.length ? `La guía la busca en ${u.guia.length === 1 ? 'una pieza' : `${u.guia.length} piezas`}: ${lista(u.guia)}.` : 'La guía no la busca en sus piezas.';
