// La lista ordenada: qué cambiar, por qué, cuánto mejora, dónde se consigue y cuándo.
import { ESTADISTICAS, redondear, type Clave, nombreCifra } from './modificadores.ts';
import { ATRIBUTO, calcular, cambios, NOMBRE_RANURA, requisitos, type Equipo, type Personaje, type Ranura, type Totales } from './personaje.ts';
import { combinarJoyas, mejorGuardada, puntuar } from './joyeria.ts';
import { compararEquipo, compararHabilidades, espiritu } from './comparar.ts';
import { efectosPerdidos } from './veredicto.ts';
import type { Etapa } from './build.ts';
import { CATEGORIAS, penalizacion, PENALIZACION_MAPAS, type Categoria, type Reglas } from './reglas.ts';

type Certeza = 'calculado' | 'medido' | 'desconocido';
export interface Cuanto { que: string; antes: string; despues: string; certeza: Certeza; bueno: boolean | null }
export interface Mejora {
  id: string; categoria: Categoria; titulo: string; corto: string;
  porque: string; cuanto: Cuanto[]; donde: string; cuando: string; cuidado: string[];
  peso: number;                 // orden dentro de la categoría
  equipo: Equipo | null;        // si se puede probar ya
  buscar: string[];             // términos en inglés para el mercado
}
const pct = (n: number) => `${redondear(n)} %`.replace('.', ',');
const num = (n: number) => String(redondear(n)).replace('.', ',');
const conUnidad = (k: Clave, n: number) => ESTADISTICAS[k].u === '%' ? pct(n) : num(n) + ESTADISTICAS[k].u;
const lista = (xs: string[]) => xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`;

export function cuantoDe(p: Personaje, antes: Equipo, despues: Equipo): Cuanto[] {
  return cambios(p, antes, despues).map(c => ({ que: nombreCifra(c.clave), antes: conUnidad(c.clave, c.antes), despues: conUnidad(c.clave, c.despues), certeza: 'calculado', bueno: c.despues > c.antes }));
}
/** Daño que recibes de un golpe elemental de 100. */
export const golpe = (res: number, tope = 75) => redondear(100 * (1 - Math.min(res, tope) / 100), 0);

function avisoDaño(a: Totales, b: Totales): string[] {
  const baja = ([['dmg', 'daño'], ['ss', 'velocidad de habilidades'], ['as', 'velocidad de ataque'], ['crit', 'crítico']] as const).filter(([k]) => (b[k] ?? 0) < (a[k] ?? 0)).map(([, x]) => x);
  return baja.length ? [`A cambio pierdes ${lista(baja)}. Mide tu DPS en el juego antes y después; si te cuesta matar, vuelve atrás.`] : [];
}
const DONDE_COMPRAR = 'Mira a los vendedores de armaduras y joyas del pueblo cada vez que subas de nivel, y el mercado. Precios y zonas de farmeo llegarán en otra etapa.';

export function mejoras(p: Personaje, e: Etapa | null, reglas: Reglas): Mejora[] {
  const t = calcular(p), out: Mejora[] = [];
  // 1. Requisitos sin cumplir
  for (const r of requisitos(p).filter(x => x.grave)) out.push({
    id: `req-${r.objeto.id}-${r.atributo}`, categoria: 'bloqueo', titulo: `Cumple lo que pide ${r.objeto.nombre}`, corto: `Te falta ${r.pide - r.tienes} de ${ATRIBUTO[r.atributo]}`,
    porque: `Pide ${r.pide} de ${ATRIBUTO[r.atributo]} y tienes ${r.tienes}. Hasta que lo cumplas, la pieza no funciona.`,
    cuanto: [{ que: ATRIBUTO[r.atributo], antes: num(r.tienes), despues: num(r.pide), certeza: 'calculado', bueno: true }],
    donde: r.atributo === 'lvl' ? 'Sube de nivel o usa otra pieza mientras tanto.' : `Busca ${ATRIBUTO[r.atributo]} en anillos, amuleto o casco, o usa un nodo de atributo del árbol.`,
    cuando: 'Ahora', cuidado: [], peso: 100, equipo: null, buscar: [],
  });

  // 2a. Lo que ya tienes guardado
  const joyas = combinarJoyas(p, reglas.resistenciaObjetivo)[0], base = puntuar(t, reglas.resistenciaObjetivo);
  if (joyas && !joyas.roto && joyas.puntos - base > 2) {
    const cambian = (['ring1', 'ring2', 'amulet'] as const).filter(r => joyas.equipo[r] !== p.equipo[r]);
    const nuevas = cambian.map(r => p.objetos[joyas.equipo[r]!]!), viejas = cambian.map(r => p.objetos[p.equipo[r] ?? ''] ?? null);
    const pierde = viejas.flatMap(efectosPerdidos);
    const resUp = (['f', 'c', 'l'] as const).filter(k => joyas.totales[k] > t[k]).length;
    out.push({
      id: 'joyas-guardadas', categoria: 'supervivencia', titulo: `Ponte ${lista(nuevas.map(o => o.nombre))}`, corto: 'Joyas que ya tienes guardadas',
      porque: `Ya las tienes y no cuestan nada.${resUp ? ` Suben ${resUp === 3 ? 'tus tres resistencias elementales' : 'tus resistencias'}` : ' Mejoran el conjunto'}${joyas.totales.hp > t.hp ? ` y te dan ${num(joyas.totales.hp - t.hp)} de vida` : ''}.`,
      cuanto: cuantoDe(p, p.equipo, joyas.equipo), donde: nuevas.map(o => `${o.nombre}: ${o.donde ?? 'en tu colección'}`).join('. ') + '.', cuando: 'Ahora',
      cuidado: [...avisoDaño(t, joyas.totales), ...(pierde.length ? [`Dejas de tener: ${pierde.join(' · ')}`] : [])], peso: 100, equipo: joyas.equipo, buscar: [],
    });
  }
  for (const r of ['helm', 'body', 'gloves', 'boots', 'belt'] as const) {
    const m = mejorGuardada(p, r, reglas.resistenciaObjetivo);
    if (!m) continue;
    const pierde = efectosPerdidos(p.objetos[p.equipo[r] ?? ''] ?? null);
    out.push({ id: `guardada-${r}`, categoria: 'supervivencia', titulo: `Ponte ${m.objeto.nombre}`, corto: `${NOMBRE_RANURA[r]} que ya tienes`, porque: 'Ya la tienes y mejora lo que te falta.',
      cuanto: cuantoDe(p, p.equipo, m.equipo), donde: m.objeto.donde ?? 'En tu colección', cuando: 'Ahora', cuidado: pierde.length ? [`Dejas de tener: ${pierde.join(' · ')}`] : [], peso: 90, equipo: m.equipo, buscar: [] });
  }

  const filas = e ? compararEquipo(p, e) : [];
  // 2b. Resistencias
  const bajas = (['f', 'c', 'l'] as const).filter(k => t[k] < reglas.resistenciaObjetivo);
  if (bajas.length) {
    const meta = Math.min(...bajas.map(k => t[k])) < reglas.resistenciaPrimerPaso ? reglas.resistenciaPrimerPaso : reglas.resistenciaObjetivo;
    const quedan = bajas.filter(k => t[k] < meta);
    const huecos = (['helm', 'body', 'gloves', 'boots', 'belt', 'ring1', 'ring2', 'amulet'] as Ranura[]).filter(r => { const s = p.objetos[p.equipo[r] ?? '']?.stats; return !s || ((s.f ?? 0) <= 0 && (s.c ?? 0) <= 0 && (s.l ?? 0) <= 0); });
    const pen = penalizacion(p.acto), extra = pen == null ? 0 : pen - PENALIZACION_MAPAS;
    out.push({
      id: 'resistencias', categoria: 'supervivencia', titulo: `Sube las resistencias a ${meta} %`, corto: `Tienes ${quedan.map(k => `${ESTADISTICAS[k].es.split(' ').at(-1)} ${num(t[k])}`).join(', ')}`,
      porque: `La resistencia quita una parte de cada golpe de ese elemento. ${meta === reglas.resistenciaObjetivo ? '' : `El máximo normal es 75 %; ${meta} % es un primer paso que fija la app. `}El archivo de la build apenas las menciona, pero las necesitas.`,
      cuanto: quedan.map(k => ({ que: `Golpe de ${ESTADISTICAS[k].es.split(' ').at(-1)} de 100`, antes: `recibes ${golpe(t[k])}`, despues: `recibes ${golpe(meta)}`, certeza: 'calculado', bueno: true })),
      donde: `${huecos.length ? `No te da ninguna: ${lista(huecos.map(r => NOMBRE_RANURA[r].toLowerCase()))}. Empieza por ahí. ` : ''}${DONDE_COMPRAR}`,
      cuando: 'Ahora, pieza a pieza', cuidado: extra > 0 ? [`Según la guía de resistencias consultada, al llegar a mapas perderás otro ${extra} % en cada elemento.`] : [],
      peso: Math.min(95, 60 + (meta - Math.min(...quedan.map(k => t[k])))), equipo: null, buscar: quedan.map(k => `to ${{ f: 'Fire', c: 'Cold', l: 'Lightning' }[k]} Resistance`),
    });
  }
  // 2c. Vida
  const sinVida = filas.filter(f => !f.aunNo && f.lineas.some(l => l.claves[0] === 'hp' && l.estado !== 'cumple'));
  const vacias = sinVida.filter(f => f.lineas.some(l => l.claves[0] === 'hp' && l.estado === 'falta'));
  if (vacias.length) {
    const ej = 50;
    out.push({
      id: 'vida', categoria: 'supervivencia', titulo: `Busca vida en ${lista(vacias.map(f => NOMBRE_RANURA[f.ranura].toLowerCase()))}`, corto: `${vacias.length} piezas sin vida`,
      porque: `La guía pide vida en ${vacias.length === 1 ? 'esa pieza y la tuya no da' : 'esas piezas y las tuyas no dan'} ninguna. Su cifra es un ideal: cualquier cantidad ya ayuda.`,
      cuanto: [{ que: `Vida con +${ej} en una pieza`, antes: num(t.hp), despues: `${num(t.hp + ej)} (+${pct(100 * ej / Math.max(1, t.hp))})`, certeza: 'calculado', bueno: true },
        { que: `Vida con +${ej} en ${vacias.length === 1 ? 'ella' : `las ${vacias.length}`}`, antes: num(t.hp), despues: num(t.hp + ej * vacias.length), certeza: 'calculado', bueno: true }],
      donde: DONDE_COMPRAR, cuando: 'Cuando cambies esas piezas', cuidado: ['Intenta que la misma pieza traiga también resistencias.'], peso: 55 + vacias.length * 5, equipo: null, buscar: ['to maximum Life'],
    });
  }

  if (e) {
    // 3. Habilidades
    const { filas: habs } = compararHabilidades(p, e, t);
    const libre = espiritu(p, t.spr).libre;
    habs.forEach((h, i) => {
      if (h.tienes || h.estado === 'nivel') return;
      const nombre = h.guia.nombre, dudas = h.comprobaciones.filter(c => c.ok === null).map(c => c.que.toLowerCase());
      if (h.estado === 'espiritu') {
        const am = e.equipo.amulet?.lineas.find(l => l.valores.spr);
        out.push({ id: `hab-${nombre}`, categoria: 'habilidades', titulo: `Consigue ${h.faltaEspiritu} de espíritu para ${nombre}`, corto: 'No te alcanza el espíritu',
          porque: h.comprobaciones[1]!.detalle + ' Sin ese espíritu no se puede activar.', cuanto: [{ que: 'Espíritu libre', antes: num(libre), despues: num(libre + h.faltaEspiritu), certeza: 'calculado', bueno: true }],
          donde: am ? `La guía lo saca del amuleto: ${am.texto}.` : 'Amuleto, pechera o recompensas de campaña.', cuando: 'Cuando tengas el espíritu, o si desactivas otra habilidad que lo reserve', cuidado: [], peso: 40 - i, equipo: null, buscar: ['to Spirit'] });
      } else if (h.estado === 'atributos') {
        out.push({ id: `hab-${nombre}`, categoria: 'habilidades', titulo: `Sube atributos para ${nombre}`, corto: 'Te faltan atributos', porque: h.comprobaciones[2]!.detalle, cuanto: [], donde: 'Anillos, amuleto o un nodo de atributo del árbol.', cuando: 'Antes de cambiar la habilidad', cuidado: [], peso: 39 - i, equipo: null, buscar: [] });
      } else {
        out.push({ id: `hab-${nombre}`, categoria: 'habilidades', titulo: `Añade ${nombre}`, corto: 'Habilidad de la build que te falta',
          porque: `Es una de las ${e.habilidades.length} habilidades de esta etapa. ${h.comprobaciones[0]!.detalle}`,
          cuanto: [{ que: 'Daño total', antes: 'tu medición actual', despues: 'mídelo en el juego', certeza: 'desconocido', bueno: null }],
          donde: 'Talla una gema de habilidad sin tallar y elige esta. Si no aparece, tu gema es de un nivel demasiado bajo.', cuando: dudas.length ? `Ahora, tras mirar en su ficha: ${lista(dudas)}` : 'Ahora',
          cuidado: ['Prueba la rotación antes de quitar la que usas.'], peso: 60 - i, equipo: null, buscar: [nombre] });
      }
    });
    // 4. Armas
    for (const f of filas) {
      if (!f.dps?.conGuia || f.aunNo || f.ranura === 'w3' || f.ranura === 'w4') continue;
      const gana = 100 * (f.dps.conGuia - f.dps.tuyo) / Math.max(1, f.dps.tuyo);
      if (gana < 5) continue;
      const flojas = f.lineas.filter(l => l.estado !== 'cumple' && l.estado !== 'sin-leer');
      out.push({ id: `arma-${f.ranura}`, categoria: 'armas', titulo: `Mejora ${f.tuya!.nombre} (${NOMBRE_RANURA[f.ranura].toLowerCase()})`, corto: `${num(f.dps.tuyo)} DPS físico`,
        porque: `Se queda corta en ${lista(flojas.map(l => `${l.etiqueta.toLowerCase()} (${l.tuyo}; la guía, ${l.pide})`))}.`,
        cuanto: [{ que: 'DPS físico de esta misma base con lo que pide la guía', antes: num(f.dps.tuyo), despues: `${num(f.dps.conGuia)} (+${pct(gana)})`, certeza: 'calculado', bueno: true }],
        donde: `La guía usa ${f.guia.base}. Compara siempre el DPS físico de la ficha con tus ${num(f.dps.tuyo)}.`, cuando: 'Cuando encuentres una con más DPS físico',
        cuidado: ['Es el daño del arma, no el de toda tu rotación. Las cifras de la guía son un ideal.'], peso: gana, equipo: null, buscar: [f.guia.base, 'increased Physical Damage'] });
    }
    // 5. Detalles
    for (const f of filas) {
      if (f.aunNo || !f.tuya || f.ranura.startsWith('w') || !f.lineas.length) continue;
      const otras = f.lineas.filter(l => l.claves[0] !== 'hp' && (l.estado === 'falta' || l.estado === 'parcial') && !l.claves.includes('f'));
      if (!otras.length) continue;
      out.push({ id: `detalle-${f.ranura}`, categoria: 'detalles', titulo: `${NOMBRE_RANURA[f.ranura]}: ${lista(otras.slice(0, 3).map(l => l.etiqueta.toLowerCase()))}`, corto: f.tuya.nombre,
        porque: 'La guía las busca en esta pieza. Míralas al elegir entre dos piezas con vida y resistencias parecidas.', cuanto: otras.map(l => ({ que: l.etiqueta, antes: l.tuyo, despues: l.pide, certeza: 'calculado', bueno: true })),
        donde: `La guía usa ${f.guia.base}.`, cuando: 'Después de lo anterior', cuidado: [], peso: otras.length, equipo: null, buscar: [f.guia.base] });
    }
  }
  const pos = (c: Categoria) => { const i = reglas.orden.indexOf(c); return i < 0 ? 9 : i; };
  return out.sort((a, b) => pos(a.categoria) - pos(b.categoria) || b.peso - a.peso);
}
export const motivoCategoria = (c: Categoria) => CATEGORIAS[c].porque;
