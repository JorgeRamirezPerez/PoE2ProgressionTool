// ¿Me sirve este objeto? Solo responde si mejora a este personaje; el valor de mercado es de otra etapa.
import { redondear } from './modificadores.ts';
import { esArma, type Objeto } from './objetos.ts';
import { calcular, cambios, conPieza, NOMBRE_RANURA, RANURAS, ranurasPara, requisitos, ATRIBUTO, type Cambio, type Equipo, type Personaje, type Ranura } from './personaje.ts';
import { puntuar } from './joyeria.ts';

export type Fallo = 'mejora' | 'parecido' | 'no-mejora' | 'requisito' | 'revisar';
export interface Veredicto {
  fallo: Fallo; titulo: string; razones: string[]; cuidado: string[];
  ranura: Ranura | null; reemplaza: Objeto | null; equipo: Equipo | null; cambios: Cambio[];
  dps: { antes: number; despues: number } | null;
}
const sin = (fallo: Fallo, titulo: string, razones: string[]): Veredicto => ({ fallo, titulo, razones, cuidado: [], ranura: null, reemplaza: null, equipo: null, cambios: [], dps: null });

/** Efectos sin cifra que se pierden al quitar una pieza. */
export const efectosPerdidos = (o: Objeto | null): string[] => o ? o.sinLeer.filter(l => !/^(Consume|Recupera|Consumes|Recovers)\b/i.test(l)) : [];

export function valorar(p: Personaje, o: Objeto, forzar?: Ranura): Veredicto {
  if (!o.clase) return sin('revisar', 'No lo reconozco', ['Pon el cursor sobre el objeto, cópialo en el juego y vuelve a pulsar la tecla.']);
  if (o.sinIdentificar) return sin('revisar', 'Identifícalo primero', ['Sin identificar no se ven sus propiedades.']);
  const ranuras = forzar ? [forzar] : ranurasPara(o.clase);
  if (!ranuras.length || o.clase === 'flask' || o.clase === 'charm') return sin('revisar', 'Todavía no sé valorarlo', ['Esta versión compara armas, armadura, cinturón y joyería.']);
  if (o.clase === 'weapon' || o.clase === 'offhand') {
    const armas = ['w1', 'w2'].map(r => p.objetos[p.equipo[r as Ranura] ?? '']?.clase).filter(Boolean);
    if (armas.length && !armas.includes(o.clase)) return sin('no-mejora', 'No es para esta build', ['No es el tipo de arma que llevas. Puede valer para otro personaje.']);
  }
  const igual = p.objetos[o.id] ?? Object.values(p.objetos).find(x => x.huella && x.huella === o.huella);
  const puesto = igual && RANURAS.find(r => p.equipo[r] === igual.id);
  if (puesto && (!forzar || forzar === puesto)) return { ...sin('parecido', 'Ya lo llevas puesto', [`Está en: ${NOMBRE_RANURA[puesto].toLowerCase()}.`]), ranura: puesto };
  const conId = igual ?? { ...o, id: '__nuevo' };
  const q: Personaje = { ...p, objetos: { ...p.objetos, [conId.id]: conId } };
  const base = puntuar(calcular(q));
  const graves = new Set(requisitos(q).filter(r => r.grave).map(r => r.objeto.id + r.atributo));
  const opciones = ranuras.map(ranura => {
    const equipo = conPieza(p.equipo, ranura, conId.id), reemplaza = q.objetos[p.equipo[ranura] ?? ''] ?? null;
    const dps = esArma(o.clase) && o.pdps != null ? { antes: reemplaza?.pdps ?? 0, despues: o.pdps } : null;
    // En armas, +10 % de DPS físico pesa como 10 puntos.
    const gana = puntuar(calcular(q, equipo)) - base + (dps ? Math.min(100, 100 * (dps.despues - dps.antes) / Math.max(dps.antes, 1)) : 0);
    return { ranura, equipo, reemplaza, dps, gana, rotos: requisitos(q, equipo).filter(r => r.grave && !graves.has(r.objeto.id + r.atributo)) };
  }).sort((a, b) => (a.rotos.length - b.rotos.length) || b.gana - a.gana);
  const m = opciones[0]!;
  const v: Veredicto = { fallo: 'no-mejora', titulo: '', razones: [], cuidado: [], ranura: m.ranura, reemplaza: m.reemplaza, equipo: m.equipo, cambios: cambios(q, p.equipo, m.equipo), dps: m.dps };
  const donde = NOMBRE_RANURA[m.ranura].toLowerCase();
  if (m.rotos.length) {
    v.fallo = 'requisito'; v.titulo = m.gana > 2 ? 'Te mejoraría, pero aún no' : 'Ahora no';
    for (const r of m.rotos) v.razones.push(`${r.objeto.nombre} pide ${r.pide} de ${ATRIBUTO[r.atributo]} y tendrías ${r.tienes}.`);
  } else if (m.gana > 2) { v.fallo = 'mejora'; v.titulo = `Te mejora: ${donde}`; v.razones.push(m.reemplaza ? `Es mejor que ${m.reemplaza.nombre} para lo que te falta ahora.` : 'Esa ranura está vacía.'); }
  else if (m.gana > -2) { v.fallo = 'parecido'; v.titulo = 'Casi igual que lo tuyo'; v.razones.push('Cámbialo solo si prefieres alguna de las diferencias.'); }
  else { v.titulo = 'No te mejora ahora'; v.razones.push(`${m.reemplaza?.nombre ?? 'Lo que llevas'} te da más en lo que necesitas.`); }
  if (m.dps) v.razones.push(`DPS físico del arma: ${redondear(m.dps.antes)} → ${redondear(m.dps.despues)}.`);
  if (v.fallo !== 'mejora' && (o.rareza === 'rare' || o.rareza === 'unique')) v.cuidado.push('Que no te sirva no significa que no valga nada. El precio llegará en otra etapa.');
  const pierde = efectosPerdidos(m.reemplaza);
  if (pierde.length && v.fallo === 'mejora') v.cuidado.push(`Pierdes efectos que la app no calcula: ${pierde.slice(0, 3).join(' · ')}${pierde.length > 3 ? '…' : ''}`);
  if (o.sinLeer.length) v.cuidado.push(`No cuento ${o.sinLeer.length} propiedad(es) que no sé calcular: ${o.sinLeer.slice(0, 3).join(' · ')}${o.sinLeer.length > 3 ? '…' : ''}`);
  return v;
}
