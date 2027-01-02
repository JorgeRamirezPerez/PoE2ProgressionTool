// Pieza a pieza y habilidad a habilidad: lo que tienes frente a lo que pide la guía.
import { ESTADISTICAS, redondear, type Clave, type Valores, nombreCifra } from './modificadores.ts';
import { cifrasComparables, esArma, pdpsCon, type Objeto } from './objetos.ts';
import { RANURAS, type Equipo, type FichaGema, type Personaje, type Ranura } from './personaje.ts';
import { COSTE_ESPIRITU } from './reglas.ts';
import { clavesDe, type Etapa, type HabilidadGuia, type LineaGuia, type PiezaGuia } from './build.ts';

export type EstadoLinea = 'cumple' | 'parcial' | 'falta' | 'sin-leer';
export interface FilaLinea { texto: string; etiqueta: string; claves: Clave[]; tuyo: string; pide: string; estado: EstadoLinea; proporcion: number }
export interface FilaPieza {
  ranura: Ranura; tuya: Objeto | null; guia: PiezaGuia; lineas: FilaLinea[];
  dps: { tuyo: number; conGuia: number | null } | null;
  aunNo: boolean;  // la guía la pide a un nivel que todavía no tienes
  resumen: string;
}
const fmt = (n: number) => String(redondear(n, 2)).replace('.', ',');

export function compararLinea(l: LineaGuia, v: Valores): FilaLinea {
  const claves = clavesDe(l.valores);
  if (!l.conocida) return { texto: l.texto, etiqueta: l.texto, claves, tuyo: '?', pide: '', estado: 'sin-leer', proporcion: 0 };
  const rango = claves.length === 2 && ((claves.includes('lo') && claves.includes('hi')) || (claves.includes('wlo') && claves.includes('whi')));
  let pideN: number, tuyoN: number, tuyo: string, pide: string, etiqueta: string;
  const u = ESTADISTICAS[claves[0]!].u;
  if (rango) {
    const [a, b] = claves as [Clave, Clave];
    pideN = (l.valores[a]! + l.valores[b]!) / 2; tuyoN = ((v[a] ?? 0) + (v[b] ?? 0)) / 2;
    tuyo = tuyoN ? `${fmt(v[a] ?? 0)} a ${fmt(v[b] ?? 0)}` : '0'; pide = `${fmt(l.valores[a]!)} a ${fmt(l.valores[b]!)}`;
    etiqueta = a === 'lo' ? 'Physical Damage to Attacks (físico añadido a ataques)' : 'Weapon Physical Damage (físico añadido al arma)';
  } else {
    pideN = l.valores[claves[0]!]!; tuyoN = Math.min(...claves.map(k => v[k] ?? 0));
    tuyo = `${fmt(tuyoN)}${u}`; pide = `${fmt(pideN)}${u}`;
    etiqueta = claves.length === 3 && claves.includes('s') ? 'All Attributes (todos los atributos)' : claves.length === 3 ? 'Elemental Resistances (resistencias elementales)' : nombreCifra(claves[0]!);
  }
  const proporcion = pideN ? Math.max(0, tuyoN / pideN) : 1;
  return { texto: l.texto, etiqueta, claves, tuyo, pide, proporcion, estado: proporcion >= 1 ? 'cumple' : proporcion > 0 ? 'parcial' : 'falta' };
}

function comparar(ranura: Ranura, tuya: Objeto | null, guia: PiezaGuia, nivel: number): FilaPieza {
  const v = tuya ? cifrasComparables(tuya) : {};
  const lineas = guia.lineas.map(l => compararLinea(l, v));
  const junta = Object.assign({}, ...guia.lineas.map(l => l.valores)) as Valores;
  const dps = tuya && esArma(tuya.clase) && tuya.pdps != null
    ? { tuyo: tuya.pdps, conGuia: junta.ipd || junta.whi ? pdpsCon(tuya, { ipd: junta.ipd ?? 0, lo: junta.wlo ?? 0, hi: junta.whi ?? 0 }) : null } : null;
  const n = (e: EstadoLinea) => lineas.filter(l => l.estado === e).length;
  const resumen = !tuya ? 'No llevas nada aquí'
    : guia.unico ? (tuya.nombre.toLowerCase() === guia.unico.toLowerCase() ? 'Llevas el único que pide la guía' : `La guía usa el único ${guia.unico}`)
      : !lineas.length ? (mismaBase(tuya, guia) ? 'Llevas la base que pide' : `La guía usa ${guia.base}`)
        : n('cumple') === lineas.length ? 'Cumple lo que pide la guía'
          : n('cumple') + n('parcial') === 0 ? 'No tiene nada de lo que pide la guía'
            : `${n('cumple')} de ${lineas.length} propiedades al nivel de la guía` + (n('parcial') ? `, ${n('parcial')} a medias` : '');
  return { ranura, tuya, guia, lineas, dps, aunNo: guia.nivelMin > nivel, resumen };
}
const mismaBase = (o: Objeto, g: PiezaGuia) => `${o.base ?? ''} ${o.nombre}`.toLowerCase().includes(g.base.toLowerCase());

export function compararEquipo(p: Personaje, e: Etapa, equipo: Equipo = p.equipo): FilaPieza[] {
  const guia = { ...e.equipo };
  const pieza = (r: Ranura) => p.objetos[equipo[r] ?? ''] ?? null;
  const puntos = (a: Ranura, b: PiezaGuia | undefined) => b ? comparar(a, pieza(a), b, p.nivel).lineas.reduce((t, l) => t + Math.min(1, l.proporcion), 0) : 0;
  // Los dos anillos son intercambiables: se emparejan como más se parezcan.
  if (puntos('ring1', guia.ring2) + puntos('ring2', guia.ring1) > puntos('ring1', guia.ring1) + puntos('ring2', guia.ring2)) [guia.ring1, guia.ring2] = [guia.ring2, guia.ring1];
  // Los viales también: cada uno con su base.
  const viales = (['charm1', 'charm2', 'charm3'] as const), pedidos = viales.map(r => guia[r]).filter(x => x !== undefined);
  for (const r of viales) delete guia[r];
  for (const r of viales) { const i = pedidos.findIndex(g => pieza(r) && mismaBase(pieza(r)!, g)); if (i >= 0) guia[r] = pedidos.splice(i, 1)[0]!; }
  for (const r of viales) if (!guia[r] && pedidos.length) guia[r] = pedidos.shift()!;
  return RANURAS.filter(r => guia[r]).map(r => comparar(r, pieza(r), guia[r]!, p.nivel));
}

// ---------- Habilidades ----------
export type EstadoHabilidad = 'tienes' | 'puedes' | 'comprobar' | 'nivel' | 'espiritu' | 'atributos';
interface Comprobacion { que: string; ok: boolean | null; detalle: string }
export interface FilaHabilidad {
  guia: HabilidadGuia; tienes: boolean; estado: EstadoHabilidad; comprobaciones: Comprobacion[];
  soportes: { nombre: string; tienes: boolean }[]; faltaEspiritu: number;
}
const igual = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
export const costeEspiritu = (p: Personaje, nombre: string): number | null => p.gemas[nombre]?.espiritu ?? COSTE_ESPIRITU[nombre] ?? null;

export function espiritu(p: Personaje, total: number): { total: number; usado: number; libre: number; detalle: { nombre: string; coste: number }[] } {
  const detalle = p.habilidades.map(h => ({ nombre: h.nombre, coste: costeEspiritu(p, h.nombre) ?? 0 })).filter(x => x.coste > 0);
  const usado = detalle.reduce((a, x) => a + x.coste, 0);
  return { total, usado, libre: total - usado, detalle };
}

export function compararHabilidades(p: Personaje, e: Etapa, t: Valores): { filas: FilaHabilidad[]; fuera: Personaje['habilidades'] } {
  const esp = espiritu(p, t.spr ?? 0);
  const filas = e.habilidades.map((guia): FilaHabilidad => {
    const mia = p.habilidades.find(h => igual(h.nombre, guia.nombre));
    const ficha: FichaGema = p.gemas[guia.nombre] ?? {};
    const coste = costeEspiritu(p, guia.nombre);
    const faltaEspiritu = mia || coste == null ? 0 : Math.max(0, coste - esp.libre);
    const atr = (['s', 'd', 'i'] as const).filter(k => ficha[k] != null);
    const faltan = atr.filter(k => (t[k] ?? 0) < ficha[k]!);
    const nombres = { s: 'Fue', d: 'Des', i: 'Int' };
    const comprobaciones: Comprobacion[] = [
      { que: 'Nivel', ok: p.nivel >= guia.nivelMin, detalle: guia.nivelMin > 1 ? `La guía la usa desde el nivel ${guia.nivelMin}; tienes ${p.nivel}.` : 'La guía la usa desde el principio.' },
      { que: 'Espíritu', ok: coste == null ? null : faltaEspiritu === 0, detalle: coste == null ? 'La app no sabe si reserva espíritu. Mira la ficha de la gema.' : coste === 0 ? 'No reserva espíritu.' : mia ? `Reserva ${coste}.` : `Reserva ${coste} y te quedan ${esp.libre} libres de ${esp.total}.` },
      { que: 'Atributos', ok: atr.length ? faltan.length === 0 : null, detalle: atr.length ? atr.map(k => `${nombres[k]} ${ficha[k]} (tienes ${t[k] ?? 0})`).join(', ') : 'La guía no dice qué pide la gema. Anótalo desde su ficha.' },
    ];
    const estado: EstadoHabilidad = mia ? 'tienes' : p.nivel < guia.nivelMin ? 'nivel' : faltan.length ? 'atributos' : faltaEspiritu ? 'espiritu' : comprobaciones.some(c => c.ok === null) ? 'comprobar' : 'puedes';
    return { guia, tienes: !!mia, estado, comprobaciones, faltaEspiritu, soportes: guia.soportes.map(s => ({ nombre: s.nombre, tienes: !!mia?.soportes.some(x => igual(x, s.nombre)) })) };
  });
  return { filas, fuera: p.habilidades.filter(h => !e.habilidades.some(g => igual(g.nombre, h.nombre))) };
}

/** Qué entra y qué sale al pasar de una etapa de la guía a la siguiente. */
export function cambioDeEtapa(a: Etapa, b: Etapa): { entran: string[]; salen: string[] } {
  const A = a.habilidades.map(h => h.nombre), B = b.habilidades.map(h => h.nombre);
  return { entran: B.filter(x => !A.includes(x)), salen: A.filter(x => !B.includes(x)) };
}
