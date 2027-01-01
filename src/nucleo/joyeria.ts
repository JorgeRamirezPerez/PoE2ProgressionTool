// Prueba todas las combinaciones de anillos y amuleto que ya tienes.
import { calcular, conPieza, requisitos, type Equipo, type Personaje, type Totales } from './personaje.ts';
import type { Objeto } from './objetos.ts';

/** Valor de un conjunto: manda la resistencia elemental más baja; después cuentan vida, daño físico y caos. */
export function puntuar(t: Totales, tope = 75): number {
  const e = [t.f, t.c, t.l].map(x => Math.min(x, tope));
  return 4 * Math.min(...e) + 0.5 * (e[0]! + e[1]! + e[2]!) + 0.25 * t.hp + ((t.lo ?? 0) + (t.hi ?? 0)) + 0.5 * Math.min(t.x, tope) + 0.1 * t.es;
}
export interface Conjunto { ids: [string, string, string]; equipo: Equipo; totales: Totales; puntos: number; roto: boolean }
export function joyasDisponibles(p: Personaje): { anillos: string[]; amuletos: string[] } {
  const util = (o: Objeto) => !o.sinIdentificar && (o.req.lvl ?? 0) <= p.nivel;
  const de = (c: string) => Object.values(p.objetos).filter(o => o.clase === c && util(o)).map(o => o.id);
  return { anillos: de('ring'), amuletos: de('amulet') };
}
export function combinarJoyas(p: Personaje, tope = 75): Conjunto[] {
  const { anillos, amuletos } = joyasDisponibles(p), out: Conjunto[] = [];
  // Con un alijo enorme se limita el trabajo: los 40 anillos y 20 amuletos más recientes.
  const an = anillos.slice(-40), am = amuletos.slice(-20);
  for (const o of ['ring1', 'ring2'] as const) { const id = p.equipo[o]; if (id && !an.includes(id)) an.push(id); }
  if (p.equipo.amulet && !am.includes(p.equipo.amulet)) am.push(p.equipo.amulet);
  const yaRoto = requisitos(p).filter(r => r.grave).length;
  for (let a = 0; a < an.length; a++) for (let b = a + 1; b < an.length; b++) for (const m of am) {
    const par: [string, string] = p.equipo.ring1 === an[b] || p.equipo.ring2 === an[a] ? [an[b]!, an[a]!] : [an[a]!, an[b]!];
    const equipo: Equipo = { ...p.equipo, ring1: par[0], ring2: par[1], amulet: m };
    const totales = calcular(p, equipo);
    const roto = requisitos(p, equipo).filter(r => r.grave).length > yaRoto;
    out.push({ ids: [par[0], par[1], m], equipo, totales, puntos: puntuar(totales, tope) - (roto ? 1e6 : 0), roto });
  }
  return out.sort((x, y) => y.puntos - x.puntos);
}
/** Mejor pieza suelta que ya tienes para una ranura de armadura o cinturón. */
export function mejorGuardada(p: Personaje, ranura: 'helm' | 'body' | 'gloves' | 'boots' | 'belt', tope = 75) {
  const base = puntuar(calcular(p), tope), yaRoto = requisitos(p).filter(r => r.grave).length;
  return Object.values(p.objetos).filter(o => o.clase === ranura && o.id !== p.equipo[ranura] && !o.sinIdentificar).map(o => {
    const equipo = conPieza(p.equipo, ranura, o.id);
    return { objeto: o, equipo, gana: puntuar(calcular(p, equipo), tope) - base, roto: requisitos(p, equipo).filter(r => r.grave).length > yaRoto };
  }).filter(x => !x.roto && x.gana > 2).sort((a, b) => b.gana - a.gana)[0] ?? null;
}
