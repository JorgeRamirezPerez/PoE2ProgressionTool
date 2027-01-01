// Cada estadística, explicada con los números del personaje.
import { redondear } from './modificadores.ts';
import { ATRIBUTO, calcular, NOMBRE_RANURA, RANURAS, type Personaje } from './personaje.ts';
import { espiritu } from './comparar.ts';
import { golpe } from './mejoras.ts';
import type { Reglas } from './reglas.ts';

export interface Explicacion { clave: string; titulo: string; valor: string; estado: 'bien' | 'justo' | 'falta' | 'info'; lectura: string; quees: string }
const n = (x: number) => String(redondear(x)).replace('.', ',');

export function explicar(p: Personaje, reglas: Reglas): Explicacion[] {
  const t = calcular(p), out: Explicacion[] = [];
  const queDa = {
    s: `Cada punto da 2 de vida: tus ${n(t.s)} aportan ${n(t.s * 2)}.`,
    d: 'Da precisión. Casi todas tus dagas y armaduras la piden.',
    i: `Cada punto da 2 de maná: tus ${n(t.i)} aportan ${n(t.i * 2)}.`,
  };
  for (const k of ['s', 'd', 'i'] as const) {
    let mayor: { pide: number; quien: string } | null = null;
    for (const r of RANURAS) { const o = p.objetos[p.equipo[r] ?? ''], pide = o?.req[k]; if (o && pide != null && (!mayor || pide > mayor.pide)) mayor = { pide, quien: `${o.nombre} (${NOMBRE_RANURA[r].toLowerCase()})` }; }
    for (const [gema, f] of Object.entries(p.gemas)) if (f[k] != null && p.habilidades.some(h => h.nombre === gema) && (!mayor || f[k]! > mayor.pide)) mayor = { pide: f[k]!, quien: `la gema ${gema}` };
    const sobra = mayor ? t[k] - mayor.pide : null;
    out.push({ clave: k, titulo: ATRIBUTO[k].replace(/^./, c => c.toUpperCase()), valor: n(t[k]), estado: sobra == null ? 'info' : sobra < 0 ? 'falta' : sobra <= 3 ? 'justo' : 'bien',
      lectura: !mayor ? `Nada de lo que llevas pide ${ATRIBUTO[k]}. No la subas a propósito.` : sobra! < 0 ? `${mayor.quien} pide ${mayor.pide}: te faltan ${n(-sobra!)}.`
        : sobra! <= 3 ? `${mayor.quien} pide ${mayor.pide}. Vas justo: si te quitas una pieza con ${ATRIBUTO[k]}, puede dejar de funcionar.` : `Lo que más pide es ${mayor.quien}, con ${mayor.pide}. Te sobran ${n(sobra!)}; no necesitas más por ahora.`,
      quees: queDa[k] });
  }
  for (const [k, nombre] of [['f', 'fuego'], ['c', 'hielo'], ['l', 'rayo'], ['x', 'caos']] as const) {
    const v = t[k], caos = k === 'x';
    out.push({ clave: k, titulo: `Resistencia al ${nombre}`, valor: `${n(v)} %`, estado: v >= reglas.resistenciaObjetivo ? 'bien' : caos && v >= 0 ? 'info' : v >= reglas.resistenciaPrimerPaso ? 'justo' : 'falta',
      lectura: `De un golpe de ${nombre} de 100 recibes ${golpe(v)}. Con ${reglas.resistenciaObjetivo} % recibirías ${golpe(reglas.resistenciaObjetivo)}.`,
      quees: caos ? 'No baja con la campaña. Es la última de las cuatro que conviene subir.' : 'Quita una parte fija de cada golpe de ese elemento, antes de tocar tu escudo y tu vida.' });
  }
  const fis = (t.lo ?? 0) + (t.hi ?? 0);
  out.push(
    { clave: 'hp', titulo: 'Vida', valor: n(t.hp), estado: 'info', lectura: `Cada +50 de vida te hace un ${n(5000 / Math.max(1, t.hp))} % más resistente, sea cual sea el tipo de daño.`, quees: 'Lo que pierdes cuando se acaba el escudo. Si llega a cero, mueres.' },
    { clave: 'es', titulo: 'Escudo de energía', valor: n(t.es), estado: 'info', lectura: `Absorbe ${n(t.es)} de daño antes que la vida. Es un ${n(100 * t.es / Math.max(1, t.es + t.hp))} % de tu aguante total.`, quees: 'Se recarga solo si pasas un momento sin recibir daño.' },
    { clave: 'ev', titulo: 'Evasión', valor: n(t.ev ?? 0), estado: 'info', lectura: `Tus piezas suman ${n(t.ev ?? 0)}. El porcentaje real de esquivar está en tu panel del juego, porque depende del nivel y del árbol.`, quees: 'Probabilidad de que un golpe falle del todo. Cuando no falla, lo recibes entero: por eso necesitas también vida y resistencias.' },
    { clave: 'ar', titulo: 'Armadura', valor: n(t.ar ?? 0), estado: 'info', lectura: (t.ar ?? 0) > 0 ? `Tus piezas dan ${n(t.ar!)}.` : 'Tus piezas no dan armadura, y es normal: esta build se defiende con evasión y escudo.', quees: 'Reduce golpes físicos. Funciona mejor contra muchos golpes pequeños que contra uno grande.' },
  );
  const e = espiritu(p, t.spr);
  out.push({ clave: 'spr', titulo: 'Espíritu', valor: n(t.spr), estado: e.libre < 0 ? 'falta' : 'info',
    lectura: e.detalle.length ? `Usas ${e.usado}: ${e.detalle.map(x => `${x.nombre} ${x.coste}`).join(', ')}. ${e.libre < 0 ? `Te pasas por ${-e.libre}: no puedes activarlas todas.` : `Te quedan ${e.libre}.`}` : 'No has marcado habilidades que lo reserven.', quees: 'Se reserva para mantener activos heraldos y otros efectos permanentes.' });
  const armas = (['w1', 'w2'] as const).map(r => p.objetos[p.equipo[r] ?? '']).filter(o => o?.pdps != null);
  const med = p.mediciones.findLast(m => m.dps != null);
  out.push({ clave: 'dps', titulo: 'Daño', valor: armas.map(o => n(o!.pdps!)).join(' / ') || '—', estado: 'info',
    lectura: `${armas.map(o => `${o!.nombre} hace ${n(o!.pdps!)} de DPS físico`).join(' y ')}${armas.length ? '. ' : ''}${fis ? `Otras piezas añaden ${n(t.lo ?? 0)} a ${n(t.hi ?? 0)} de daño físico a tus ataques. ` : ''}${med ? `Lo último que mediste: ${n(med.dps!)} con ${med.habilidad}.` : 'Mide tu DPS en el juego para tener una referencia.'}`,
    quees: 'El DPS físico del arma se calcula: daño medio por ataques por segundo. El de toda tu rotación solo se sabe midiéndolo.' });
  return out;
}
