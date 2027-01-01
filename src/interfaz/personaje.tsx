import { useMemo, useState } from 'preact/hooks';
import { calcular, conPieza, NOMBRE_RANURA, RANURAS, ranurasPara, type Ranura } from '../nucleo/personaje.ts';
import { compararEquipo, type FilaPieza } from '../nucleo/comparar.ts';
import { explicar, type Explicacion } from '../nucleo/explicar.ts';
import { cuantoDe, mejoras } from '../nucleo/mejoras.ts';
import { CATEGORIAS } from '../nucleo/reglas.ts';
import { Antes, LineasGuia, type Contexto } from './comunes.tsx';
import { Barra, FichaObjeto, Icono, ICONO_CATEGORIA, iconoGema, iconoRanura, Titulo } from './visual.tsx';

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
  const [sel, setSel] = useState<Ranura | null>(null), [dos, setDos] = useState(false);
  const t = calcular(p), filas = useMemo(() => etapa ? compararEquipo(p, etapa) : [], [p, etapa]);
  const xs = useMemo(() => Object.fromEntries(explicar(p, reglas).map(x => [x.clave, x])), [p, reglas]);
  const tres = useMemo(() => mejoras(p, etapa, reglas).slice(0, 3), [p, etapa, reglas]);
  const real = (r: Ranura): Ranura => dos && r === 'w1' ? 'w3' : dos && r === 'w2' ? 'w4' : r;
  const puesto = new Set(RANURAS.map(r => p.equipo[r]));
  const alijo = Object.values(p.objetos).filter(o => !puesto.has(o.id));
  return <>
    <div class="ficha-personaje">
      <div class="pila"><section class="inventario" style={{ aspectRatio: `${ANCHO} / ${ALTO}` }} aria-label="Lo que llevas puesto">
        {(['w1', 'w2'] as const).map(a => <div key={a} class="sets" style={{ left: `${100 * HUECO[a]![0] / ANCHO}%`, width: `${100 * 146 / ANCHO}%` }}>{[false, true].map(x => <button key={String(x)} aria-pressed={dos === x} data-info={`Set de armas ${x ? 'II' : 'I'}|El juego te deja llevar dos parejas de armas y cambiar entre ellas.`} onClick={() => { setDos(x); setSel(null); }}>{x ? 'II' : 'I'}</button>)}</div>)}
        <div class="emblema" data-info={`${p.nombre}|${p.ascendencia || p.clase}, nivel ${p.nivel}${p.acto ? `, acto ${p.acto}` : ''}.`}><Icono n="personaje" t={58} /><b>{p.nivel}</b></div>
        {(Object.entries(HUECO) as [Ranura, [number, number, number, number]][]).map(([r0, [x, y, w, h]]) => {
          const r = real(r0), o = p.objetos[p.equipo[r] ?? ''] ?? null, src = img(o), m = nota(filas.find(f => f.ranura === r));
          return <button key={r0} class={`hueco-obj r-${o?.rareza ?? 'nada'}`} aria-pressed={sel === r} aria-label={`${NOMBRE_RANURA[r]}: ${o?.nombre ?? 'vacío'}${m ? `. ${m[1]}` : ''}`} data-objeto={o?.id} data-info={o ? undefined : `${NOMBRE_RANURA[r]}|No llevas nada aquí.`}
            style={{ left: `${100 * x / ANCHO}%`, top: `${100 * y / ALTO}%`, width: `${100 * w / ANCHO}%`, height: `${100 * h / ALTO}%` }} onClick={() => setSel(sel === r ? null : r)}>
            {src ? <img src={src} alt="" /> : <Icono n={iconoRanura(r)} t={w > 80 ? 62 : 38} />}{m && <span class={`marca-obj b-${m[0]} ${w < 80 ? 'chica' : ''}`}>{SIGNO[m[0]]}</span>}</button>;
        })}
        <Orbe clase="vida" v={t.hp} extra={t.es} x={xs.hp} /><Orbe clase="mana" v={t.m} />
      </section>
      <div class="leyenda-obj peq suave"><span><i class="marca-obj b-bien">✓</i> Cerca de lo que pide la guía</span><span><i class="marca-obj b-medio">◐</i> A medias</span><span><i class="marca-obj b-mal">!</i> Lejos</span><span>Pasa el cursor para ver la ficha. Pulsa una pieza para compararla.</span></div>
        <Dano ctx={ctx} /></div>
      <div class="pila">{sel ? <Pieza ctx={ctx} r={sel} fila={filas.find(f => f.ranura === sel)} cerrar={() => setSel(null)} /> : <Estadisticas ctx={ctx} xs={xs} />}</div>
    </div>
    {tres.length > 0 && <section class="pila"><Titulo i="mejoras">Lo siguiente que te conviene</Titulo>
      <div class="tres">{tres.map((m, i) => <button key={m.id} class="mejora" onClick={() => { ctx.verMejora(m.id); }}><span class="sello"><Icono n={ICONO_CATEGORIA[m.categoria]} t={24} /></span><span class="pila" style="gap:3px"><span class="orden">{i + 1}. {CATEGORIAS[m.categoria].nombre}</span><strong>{m.titulo}</strong><span class="suave">{m.corto}</span></span></button>)}</div></section>}
    {alijo.length > 0 && <section class="pila"><Titulo i="alijo" sub="Lo que la app conoce de tu alijo. Pulsa uno para ver si te mejora.">Lo que tienes guardado</Titulo>
      <div class="alijo">{alijo.map(o => { const src = img(o); return <button key={o.id} class={`celda r-${o.rareza ?? 'normal'}`} data-objeto={o.id} aria-label={o.nombre} onClick={() => ctx.probar({ objeto: o, equipo: null, titulo: o.nombre })}>{src ? <img src={src} alt="" /> : <Icono n={iconoRanura(ranurasPara(o.clase)[0] ?? 'ring1')} t={36} />}</button>; })}</div></section>}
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
function Estadisticas({ ctx, xs }: { ctx: Contexto; xs: Record<string, Explicacion> }) {
  const { p, estado } = ctx, t = calcular(p), g = estado.ajustes.reglas;
  return <>
    <h3 class="grupo">Atributos</h3>
    <div class="ests tres-col">{['s', 'd', 'i'].map(k => <Tarjeta key={k} x={xs[k]!} />)}</div>
    <h3 class="grupo">Resistencias <span class="suave peq">la raya marca tu primer objetivo, {g.resistenciaPrimerPaso} %</span></h3>
    <div class="ests">{(['f', 'c', 'l', 'x'] as const).map(k => <Tarjeta key={k} x={xs[k]!} corto={{ f: 'Fuego', c: 'Hielo', l: 'Rayo', x: 'Caos' }[k]}><Barra v={t[k]} max={g.resistenciaObjetivo} marca={g.resistenciaPrimerPaso} c={iconoEstadistica(k)} /></Tarjeta>)}</div>
    <h3 class="grupo">Defensas y espíritu</h3>
    <div class="ests">{['es', 'ev', 'ar', 'spr'].map(k => <Tarjeta key={k} x={xs[k]!} />)}</div>
    {p.habilidades.length > 0 && <><h3 class="grupo">Tus habilidades</h3>
      <div class="habs">{p.habilidades.map(h => { const va = ctx.etapa?.habilidades.some(g => g.nombre.toLowerCase() === h.nombre.toLowerCase()); return <button key={h.nombre} aria-label={h.nombre} data-info={`${h.nombre}${h.nivel ? `, nivel ${h.nivel}` : ''}|${va ? 'Está en esta etapa de la guía.' : 'No está en esta etapa de la guía.'}|Púlsala para ver tus gemas.`} onClick={() => ctx.ir('gemas')}><span class={`gema-c chica ${va ? 'va' : ''}`}><Icono n={iconoGema(h.nombre)} t={22} /></span>{h.nivel && <small>{h.nivel}</small>}</button>; })}</div>
      <p class="peq suave">En morado, las que pide la guía en esta etapa.</p></>}
  </>;
}
function Dano({ ctx }: { ctx: Contexto }) {
  const { p } = ctx, med = p.mediciones.findLast(m => m.dps != null);
  const armas = (['w1', 'w2'] as const).map(r => p.objetos[p.equipo[r] ?? '']).filter(o => o?.pdps != null);
  const maxArma = Math.max(1, ...armas.map(o => o!.pdps!));
  return <>
    <h3 class="grupo">Daño</h3>
    <div class="ests">{armas.map((o, i) => <div class="est" key={i} data-objeto={o!.id} tabIndex={0}><Icono n="daga" t={26} c="c-fisico" /><div class="est-txt"><span class="suave peq">{o!.nombre}</span><b>{String(o!.pdps).replace('.', ',')} <small class="suave">DPS físico</small></b></div><Barra v={o!.pdps!} max={maxArma} c="fisico" /></div>)}
      {med && <div class="est ancha" tabIndex={0} data-info={`DPS medido|Es el que marcaba el juego el ${med.fecha.split('-').reverse().join('/')}. Actualízalo en «Mis números» cuando cambies algo.`}><Icono n={'dano'} t={26} c="c-dano" /><div class="est-txt"><span class="suave peq">{med.habilidad}, medido en el juego</span><b>{med.dps!.toLocaleString('es')} <small class="suave">DPS</small></b></div></div>}</div>
  </>;
}
function Pieza({ ctx, r, fila, cerrar }: { ctx: Contexto; r: Ranura; fila: FilaPieza | undefined; cerrar(): void }) {
  const { p, img } = ctx, o = p.objetos[p.equipo[r] ?? ''] ?? null, puesto = new Set(RANURAS.map(x => p.equipo[x]));
  const otras = o ? Object.values(p.objetos).filter(x => x.clase === o.clase && !puesto.has(x.id) && ranurasPara(x.clase).includes(r)) : [];
  const [ver, setVer] = useState<string | null>(null), otra = ver ? p.objetos[ver] : null;
  return <div class="pila pieza-sel"><div class="fila"><h2 class="hueco">{NOMBRE_RANURA[r]}</h2><button onClick={cerrar}>Ver estadísticas</button></div>
    {o ? <FichaObjeto o={o} img={img} /> : <p class="suave">No llevas nada aquí.</p>}
    {fila && <div class="pila" style="gap:8px"><h3 class="grupo guia"><Icono n="guia" t={18} /> Lo que pide la guía: {fila.guia.unico ?? fila.guia.base}</h3><p class="suave">{fila.resumen}{fila.aunNo ? `. La pide desde el nivel ${fila.guia.nivelMin}` : ''}.</p><LineasGuia f={fila} />{fila.guia.notas.map(x => <p class="peq suave" key={x}>Nota del autor: {x}</p>)}</div>}
    {otras.length > 0 && <div class="pila" style="gap:8px"><h3 class="grupo">Cámbiala por una guardada</h3><div class="alijo chica">{otras.map(x => { const s = img(x); return <button key={x.id} class={`celda r-${x.rareza ?? 'normal'}`} data-objeto={x.id} aria-label={x.nombre} aria-pressed={ver === x.id} onClick={() => setVer(ver === x.id ? null : x.id)}>{s ? <img src={s} alt="" /> : <Icono n={iconoRanura(r)} t={30} />}</button>; })}</div>
      {otra && <><p>Si te pones <span class={`rareza-${otra.rareza}`}>{otra.nombre}</span>:</p><Antes filas={cuantoDe(p, p.equipo, conPieza(p.equipo, r, otra.id))} /><div><button onClick={() => ctx.probar({ objeto: otra, equipo: null, titulo: otra.nombre })}>Ver si me conviene</button></div></>}</div>}
  </div>;
}
