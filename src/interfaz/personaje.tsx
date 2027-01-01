import { useMemo, useRef, useState } from 'preact/hooks';
import { calcular, NOMBRE_RANURA, RANURAS, type Ranura } from '../nucleo/personaje.ts';
import { compararEquipo, type FilaPieza } from '../nucleo/comparar.ts';
import { explicar, type Explicacion } from '../nucleo/explicar.ts';
import { mejoras } from '../nucleo/mejoras.ts';
import { CATEGORIAS } from '../nucleo/reglas.ts';
import type { Contexto } from './comunes.tsx';
import { Pieza } from './pieza.tsx';
import { Prioridades, Tabla } from './niveles.tsx';
import { aguante } from '../nucleo/recomendar.ts';
import { ARBOL, HABILIDADES } from './datos.ts';
import { estimar, habilidadPrincipal } from '../nucleo/dano.ts';
import { Barra, Gema, Icono, ICONO_CATEGORIA, iconoRanura, Titulo } from './visual.tsx';

// Posición de cada hueco, con el mismo reparto que el inventario del juego: x, y, ancho y alto.
const ANCHO = 716, ALTO = 626;
const HUECO: Partial<Record<Ranura, [number, number, number, number]>> = {
  w1: [10, 30, 146, 282], w2: [560, 30, 146, 282], helm: [285, 8, 146, 146], body: [285, 166, 146, 216], amulet: [458, 148, 74, 74], ring1: [184, 236, 74, 74], ring2: [458, 236, 74, 74],
  gloves: [112, 322, 146, 146], boots: [458, 322, 146, 146], belt: [285, 394, 146, 74], flask1: [170, 482, 74, 136], flask2: [472, 482, 74, 136], charm1: [256, 514, 64, 64], charm2: [326, 514, 64, 64], charm3: [396, 514, 64, 64],
};
type Nota = 'bien' | 'medio' | 'mal';
function nota(f: FilaPieza | undefined): [Nota, string] | null {
  if (!f || f.aunNo) return null;
  if (!f.lineas.length) return /^Llevas/.test(f.resumen) ? ['bien', f.resumen] : ['medio', f.resumen];
  const leidas = f.lineas.filter(l => l.estado !== 'sin-leer'), media = leidas.reduce((a, l) => a + Math.min(1, l.proporcion), 0) / Math.max(1, leidas.length);
  return [media >= 0.8 ? 'bien' : media >= 0.25 ? 'medio' : 'mal', f.resumen];
}
const SIGNO: Record<Nota, string> = { bien: '✓', medio: '◐', mal: '!' };

export function MiPersonaje({ ctx }: { ctx: Contexto }) {
  const { p, etapa, estado, img } = ctx, reglas = estado.ajustes.reglas;
  const [sel, setSel] = useState<Ranura | null>(null), [opcion, setOpcion] = useState<string | null>(null), arriba = useRef<HTMLDivElement>(null), [dos, setDos] = useState(false);
  const t = calcular(p), filas = useMemo(() => etapa ? compararEquipo(p, etapa) : [], [p, etapa]);
  const xs = useMemo(() => Object.fromEntries(explicar(p, reglas).map(x => [x.clave, x])), [p, reglas]);
  const tres = useMemo(() => mejoras(p, etapa, reglas).filter(m => m.categoria === 'bloqueo' || m.categoria === 'habilidades').slice(0, 3), [p, etapa, reglas]);
  const real = (r: Ranura): Ranura => dos && r === 'w1' ? 'w3' : dos && r === 'w2' ? 'w4' : r;
  const puesto = new Set(RANURAS.map(r => p.equipo[r]));
  const alijo = Object.values(p.objetos).filter(o => !puesto.has(o.id));
  return <>
    <div class="ficha-personaje" ref={arriba}>
      <div class="pila"><section class="inventario" style={{ aspectRatio: `${ANCHO} / ${ALTO}` }} aria-label="Lo que llevas puesto">
        {(['w1', 'w2'] as const).map(a => <div key={a} class="sets" style={{ left: `${100 * HUECO[a]![0] / ANCHO}%`, width: `${100 * 146 / ANCHO}%` }}>{[false, true].map(x => <button key={String(x)} aria-pressed={dos === x} data-info={`Set de armas ${x ? 'II' : 'I'}|El juego te deja llevar dos parejas de armas y cambiar entre ellas.`} onClick={() => { setDos(x); setSel(null); }}>{x ? 'II' : 'I'}</button>)}</div>)}
        <div class="emblema" data-info={`${p.nombre}|${p.ascendencia || p.clase}, nivel ${p.nivel}${p.acto ? `, acto ${p.acto}` : ''}.`}><Icono n="personaje" t={58} /><b>{p.nivel}</b></div>
        {(Object.entries(HUECO) as [Ranura, [number, number, number, number]][]).map(([r0, [x, y, w, h]]) => {
          const r = real(r0), o = p.objetos[p.equipo[r] ?? ''] ?? null, src = img(o), m = nota(filas.find(f => f.ranura === r));
          return <button key={r0} class={`hueco-obj r-${o?.rareza ?? 'nada'}`} aria-pressed={sel === r} aria-label={`${NOMBRE_RANURA[r]}: ${o?.nombre ?? 'vacío'}${m ? `. ${m[1]}` : ''}`} data-objeto={o?.id} data-info={o ? undefined : `${NOMBRE_RANURA[r]}|No llevas nada aquí.`}
            style={{ left: `${100 * x / ANCHO}%`, top: `${100 * y / ALTO}%`, width: `${100 * w / ANCHO}%`, height: `${100 * h / ALTO}%` }} onClick={() => { setOpcion(null); setSel(sel === r ? null : r); }}>
            {src ? <img src={src} alt="" /> : <Icono n={iconoRanura(r)} t={w > 80 ? 62 : 38} />}{m && <span class={`marca-obj b-${m[0]} ${w < 80 ? 'chica' : ''}`}>{SIGNO[m[0]]}</span>}</button>;
        })}
        <Orbe clase="vida" v={t.hp} extra={t.es} x={xs.hp} /><Orbe clase="mana" v={t.m} />
      </section>
      <div class="leyenda-obj peq suave"><span><i class="marca-obj b-bien">✓</i> Cerca de lo que pide la guía</span><span><i class="marca-obj b-medio">◐</i> A medias</span><span><i class="marca-obj b-mal">!</i> Lejos</span><span>Pasa el cursor para ver la ficha. Pulsa un hueco para ver opciones o cambiar la pieza.</span></div>
        <ResumenDano ctx={ctx} /></div>
      <div class="pila">{sel ? <Pieza key={sel + opcion} inicial={opcion} ctx={ctx} r={sel} fila={filas.find(f => f.ranura === sel)} cerrar={() => setSel(null)} /> : <Estadisticas ctx={ctx} xs={xs} />}</div>
    </div>
    <Prioridades ctx={ctx} abrir={(r, id) => { setDos(r === 'w3' || r === 'w4'); setOpcion(id); setSel(r); arriba.current?.scrollIntoView({ block: 'start' }); }} />
    {tres.length > 0 && <section class="pila"><Titulo i="gemas">Además, sin cambiar de pieza</Titulo>
      <div class="tres">{tres.map((m, i) => <button key={m.id} class="mejora" onClick={() => { ctx.verMejora(m.id); }}><span class="sello"><Icono n={ICONO_CATEGORIA[m.categoria]} t={24} /></span><span class="pila" style="gap:3px"><span class="orden">{i + 1}. {CATEGORIAS[m.categoria].nombre}</span><strong>{m.titulo}</strong><span class="suave">{m.corto}</span></span></button>)}</div></section>}
    {alijo.length > 0 && <section class="fila"><Icono n="alijo" t={24} c="naranja" /><span class="hueco">Tienes {alijo.length} objetos guardados sin usar.</span><button onClick={() => ctx.ir('alijo')}>Ver mi alijo</button></section>}
  </>;
}

function Orbe({ clase, v, extra, x }: { clase: 'vida' | 'mana'; v: number; extra?: number; x?: Explicacion }) {
  return <div class={`orbe ${clase}`} data-info={clase === 'vida' ? `Vida ${v} · Escudo ${extra}|${x?.lectura}|El borde claro es tu escudo de energía: se gasta antes que la vida.` : `Maná ${v}|Lo gastas al usar habilidades. Cada punto de inteligencia da 2.`}>
    <b>{v}</b><span>{clase === 'vida' ? 'Vida' : 'Maná'}</span>{extra ? <small>+{extra} escudo</small> : null}</div>;
}
const ICO: Record<string, string> = { s: 'fuerza', d: 'destreza', i: 'inteligencia', f: 'fuego', c: 'hielo', l: 'rayo', x: 'caos', es: 'escudo', ev: 'evasion', ar: 'armadura', spr: 'espiritu', hp: 'vida', dps: 'dagas' };
export const MARCA: Record<Explicacion['estado'], [string, string, string]> = { bien: ['✓', 'bien', 'Bien'], justo: ['!', 'medio', 'Justo'], falta: ['✕', 'mal', 'Te falta'], info: ['', 'suave', ''] };
export const iconoEstadistica = (k: string): string => ICO[k] ?? 'aviso';
function Tarjeta({ x, children, corto }: { x: Explicacion; children?: preact.ComponentChildren; corto?: string }) {
  const [s, c, txt] = MARCA[x.estado], i = iconoEstadistica(x.clave);
  return <div class="est" tabIndex={0} data-info={`${x.titulo}: ${x.valor}|${x.lectura}|${x.quees}`}><Icono n={i} t={26} c={`c-${i}`} /><div class="est-txt"><span class="suave peq">{corto ?? x.titulo}</span><b>{x.valor}</b></div>{s && <span class={`estado ${c}`} title={txt} aria-label={txt}>{s}</span>}{children}</div>;
}
const CORTO = { f: 'Fuego', c: 'Hielo', l: 'Rayo', x: 'Caos' } as const;
/** Lo principal a la vista; el botón abre todas las cifras. */
function Estadisticas({ ctx, xs }: { ctx: Contexto; xs: Record<string, Explicacion> }) {
  const [todas, setTodas] = useState(false), { p, estado } = ctx, t = calcular(p), g = estado.ajustes.reglas, boton = <div><button aria-expanded={todas} onClick={() => setTodas(!todas)}>{todas ? 'Ver solo lo principal' : 'Ver todas las estadísticas'}</button></div>;
  if (todas) return <>{boton}<Completas ctx={ctx} xs={xs} /><details><summary>Tabla con todas las cifras</summary><div style="margin-top:10px"><Tabla ctx={ctx} r="w1" o={null} /></div></details></>;
  return <><h3 class="grupo">Lo principal</h3>
    <div class="ests"><Tarjeta x={xs.hp!} /><Tarjeta x={xs.es!} /></div>
    <div class="est ancha" tabIndex={0} data-info="Aguante|Cuánto daño elemental puedes recibir antes de morir, si viene repartido entre fuego, hielo y rayo.|Junta tu vida, tu escudo y tus tres resistencias. No cuenta la evasión."><Icono n="escudo" t={26} c="c-escudo" /><div class="est-txt"><span class="suave peq">Aguante contra golpes elementales</span><b>{Math.round(aguante(t)).toLocaleString('es', { useGrouping: 'always' } as Intl.NumberFormatOptions)}</b></div></div>
    <h3 class="grupo">Resistencias <span class="suave peq">la raya marca tu primer objetivo, {g.resistenciaPrimerPaso} %</span></h3>
    <div class="ests">{(['f', 'c', 'l', 'x'] as const).map(k => <Tarjeta key={k} x={xs[k]!} corto={CORTO[k]}><Barra v={t[k]} max={g.resistenciaObjetivo} marca={g.resistenciaPrimerPaso} c={iconoEstadistica(k)} /></Tarjeta>)}</div>{boton}</>;
}
function Completas({ ctx, xs }: { ctx: Contexto; xs: Record<string, Explicacion> }) {
  const { p, estado } = ctx, t = calcular(p), g = estado.ajustes.reglas;
  return <>
    <h3 class="grupo">Atributos</h3>
    <div class="ests tres-col">{['s', 'd', 'i'].map(k => <Tarjeta key={k} x={xs[k]!} />)}</div>
    <h3 class="grupo">Resistencias <span class="suave peq">la raya marca tu primer objetivo, {g.resistenciaPrimerPaso} %</span></h3>
    <div class="ests">{(['f', 'c', 'l', 'x'] as const).map(k => <Tarjeta key={k} x={xs[k]!} corto={CORTO[k]}><Barra v={t[k]} max={g.resistenciaObjetivo} marca={g.resistenciaPrimerPaso} c={iconoEstadistica(k)} /></Tarjeta>)}</div>
    <h3 class="grupo">Defensas y espíritu</h3>
    <div class="ests">{['es', 'ev', 'ar', 'spr'].map(k => <Tarjeta key={k} x={xs[k]!} />)}</div>
    {p.habilidades.length > 0 && <><h3 class="grupo">Tus habilidades</h3>
      <div class="habs">{p.habilidades.map(h => { const va = ctx.etapa?.habilidades.some(g => g.nombre.toLowerCase() === h.nombre.toLowerCase()); return <button key={h.nombre} aria-label={h.nombre} data-info={`${h.nombre}${h.nivel ? `, nivel ${h.nivel}` : ''}|${va ? 'Está en esta etapa de la guía.' : 'No está en esta etapa de la guía.'}|Púlsala para ver tus gemas.`} onClick={() => ctx.ir('gemas')}><span class={`gema-c chica ${va ? 'va' : ''}`}><Gema n={h.nombre} src={ctx.gema(h.nombre)} t={40} /></span>{h.nivel && <small>{h.nivel}</small>}</button>; })}</div>
      <p class="peq suave">En morado, las que pide la guía en esta etapa.</p></>}
  </>;
}
function ResumenDano({ ctx }: { ctx: Contexto }) {
  const { p } = ctx, h = habilidadPrincipal(p), med = p.mediciones.findLast(m => m.dps != null && m.habilidad === h), dps = h ? estimar(p, p.equipo, h, ARBOL, HABILIDADES) : null;
  const armas = (['w1', 'w2'] as const).map(r => p.objetos[p.equipo[r] ?? '']).filter(o => o?.pdps != null);
  const maxArma = Math.max(1, ...armas.map(o => o!.pdps!));
  return <>
    <h3 class="grupo">Daño</h3>
    <div class="ests">{armas.map((o, i) => <div class="est" key={i} data-objeto={o!.id} tabIndex={0}><Icono n="daga" t={26} c="c-fisico" /><div class="est-txt"><span class="suave peq">{o!.nombre}</span><b>{String(o!.pdps).replace('.', ',')} <small class="suave">DPS físico</small></b></div><Barra v={o!.pdps!} max={maxArma} c="fisico" /></div>)}
      {h && dps != null && <button class="est ancha" data-info={`DPS de ${h}|Calculado con lo que llevas ahora${med ? ` y ajustado a los ${med.dps!.toLocaleString('es')} que marcaba el juego el ${med.fecha.split('-').reverse().join('/')}` : ''}.|Púlsalo para ver de dónde sale.`} onClick={() => ctx.ir('dano')}><Icono n="dano" t={26} c="c-dano" /><span class="est-txt"><span class="suave peq">{h}{med ? '' : ', sin medir'}</span><b>{Math.round(dps).toLocaleString('es', { useGrouping: 'always' } as Intl.NumberFormatOptions)} <small class="suave">DPS</small></b></span><span class="naranja peq">De dónde sale ▸</span></button>}</div>
  </>;
}
