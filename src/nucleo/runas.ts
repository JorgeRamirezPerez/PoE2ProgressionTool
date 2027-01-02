// Runas y huecos de una pieza. El juego copia cuántos huecos hay y qué da cada runa, pero no su nombre:
// se reconoce por lo que da. Si encaja más de una combinación, se dice que no es seguro.
import { buscarBase, type Base, type Catalogo } from './catalogo.ts';
import type { Objeto } from './objetos.ts';

export interface Runa { en: string; es: string | null; arte: string; /** Lo que da según la pieza en la que va. */ da: Record<string, { en: string; es: string | null }[]> }
export interface Engarce { runa: Runa | null; seguro: boolean }
export interface Engarces { /** Huecos que dice el juego; null si el texto copiado no lo cuenta. */ huecos: number | null; puestas: Engarce[]; vacios: number }

const SINGULAR: Record<string, string> = { Staves: 'staff', Quarterstaves: 'quarterstaff', Foci: 'focus', 'Body Armours': 'body armour' };
const DE_MAGO = new Set(['Wands', 'Staves', 'Sceptres']);
function sitiosDe(c: Catalogo, o: Objeto): string[] {
  const tipo = (o.base && buscarBase(c, o.base)?.tipo) || ({ dagger: 'Daggers', helm: 'Helmets', body: 'Body Armours', gloves: 'Gloves', boots: 'Boots' } as Record<string, string>)[o.clase ?? ''] || '';
  const suyo = SINGULAR[tipo] ?? (/^(Gloves|Boots)$/.test(tipo) ? tipo : tipo.replace(/s$/, '')).toLowerCase();
  if (o.clase === 'weapon' || o.clase === 'dagger') return [DE_MAGO.has(tipo) ? 'caster' : 'weapon', suyo, ...(/sword/.test(suyo) ? ['sword'] : [])];
  if (o.clase === 'offhand') return tipo === 'Quivers' ? [] : ['armour', suyo, ...(/shield|targe/.test(suyo) ? ['shield'] : [])];
  return o.clase === 'helm' || o.clase === 'body' || o.clase === 'gloves' || o.clase === 'boots' ? ['armour', suyo] : [];
}
const NUM = /\d+(?:[.,]\d+)?/g;
/** La línea sin sus números. Las defensas van juntas: la pieza solo nombra las que tiene. */
const plantilla = (s: string) => s.toLowerCase().replace(/\([^)]*\)/g, '').replace(NUM, '#')
  .replace(/^(?:(?:armadura|evasión|escudo de energía)(?:, | y )?)+ aumentad[oa]s? un #%$/, 'defensas #%').replace(/^#% increased (?:(?:armour|evasion rating|evasion|energy shield)(?:, | and )?)+$/, 'defensas #%').trim();
const cifras = (s: string) => [...s.replace(/\([^)]*\)/g, '').matchAll(NUM)].map(m => Number(m[0].replace(',', '.')));

export function engarcesDe(c: Catalogo, o: Objeto): Engarces {
  const dice = o.props.engarces?.split(/\s+/).filter(Boolean).length ?? null, sitios = sitiosDe(c, o);
  const lineas = o.mods.filter(m => m.tipo === 'runa').map(m => ({ p: plantilla(m.texto), n: cifras(m.texto) }));
  const fin = (puestas: Engarce[]): Engarces => ({ huecos: dice, puestas, vacios: Math.max(0, (dice ?? 0) - puestas.length) });
  if (!lineas.length) return fin([]);
  const posibles = (c.runas ?? []).flatMap(r => { const ls = sitios.flatMap(s => r.da[s] ?? []); return ls.length ? [{ r, ls: ls.map(l => ({ ps: [plantilla(l.en), ...(l.es ? [plantilla(l.es)] : [])], n: cifras(l.en) })) }] : []; })
    .filter(x => x.ls.every(l => lineas.some(y => l.ps.includes(y.p))));
  const tope = Math.min(4, dice ?? 2), casan: Runa[][] = [];
  const suma = (xs: typeof posibles) => lineas.every(y => { const t = y.n.map(() => 0); let toca = false; for (const x of xs) for (const l of x.ls) if (l.ps.includes(y.p)) { toca = true; l.n.forEach((v, i) => { t[i] = (t[i] ?? 0) + v; }); } return toca && t.every((v, i) => Math.abs(v - (y.n[i] ?? 0)) < 0.01); });
  const probar = (desde: number, xs: typeof posibles) => { if (xs.length && suma(xs)) casan.push(xs.map(x => x.r)); if (xs.length < tope) for (let i = desde; i < posibles.length; i++) probar(i, [...xs, posibles[i]!]); };
  probar(0, []);
  casan.sort((a, b) => a.length - b.length);
  // Sin saber cuántos huecos hay, lo más corto es lo probable; otra igual de corta lo deja en duda.
  const mejor = casan[0], seguro = dice === null ? casan.filter(x => x.length === mejor?.length).length === 1 : casan.length === 1;
  return fin(mejor ? mejor.map(runa => ({ runa, seguro })) : lineas.map(() => ({ runa: null, seguro: false })));
}
/** Las que se pueden poner en esa base, con lo que dan ahí. */
export function runasPara(c: Catalogo, b: Base): { en: string; da: string[] }[] {
  const sitios = sitiosDe(c, { base: b.en, clase: b.clase } as Objeto);
  return (c.runas ?? []).flatMap(r => { const da = sitios.flatMap(s => r.da[s] ?? []).map(l => l.en); return da.length ? [{ en: r.en, da }] : []; }).sort((a, b) => a.en.localeCompare(b.en));
}
