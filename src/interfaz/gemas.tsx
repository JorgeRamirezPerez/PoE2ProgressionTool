import { calcular } from '../nucleo/personaje.ts';
import { cambioDeEtapa, compararHabilidades, costeEspiritu, espiritu, type EstadoHabilidad, type FilaHabilidad } from '../nucleo/comparar.ts';
import type { Contexto } from './comunes.tsx';
import { Barra, Gema, Icono, Titulo } from './visual.tsx';

const TXT: Record<EstadoHabilidad, [string, string, string]> = {
  tienes: ['✓', 'bien', 'La tienes'], puedes: ['▲', 'naranja', 'Puedes usarla ya'], comprobar: ['?', 'naranja', 'Te falta; comprueba su ficha'],
  nivel: ['◷', 'suave', 'Todavía no: te falta nivel'], espiritu: ['✕', 'mal', 'Te falta espíritu'], atributos: ['✕', 'mal', 'Te faltan atributos'],
};
const ICO = { Nivel: 'nivel', Espíritu: 'espiritu', Atributos: 'inteligencia' } as Record<string, string>;
export function Gemas({ ctx }: { ctx: Contexto }) {
  const { p, etapa, estado } = ctx, t = calcular(p), { filas, fuera } = compararHabilidades(p, etapa!, t), e = espiritu(p, t.spr);
  const i = estado.etapas.findIndex(x => x.id === etapa!.id), sig = estado.etapas[i + 1], cambio = sig && cambioDeEtapa(etapa!, sig);
  const tener = (nombre: string, si: boolean) => ctx.personaje(q => ({ ...q, habilidades: si ? [...q.habilidades, { nombre, nivel: null, soportes: [] }] : q.habilidades.filter(h => h.nombre.toLowerCase() !== nombre.toLowerCase()) }), si ? undefined : `${nombre} ya no está entre tus habilidades.`);
  const Fichas = ({ xs }: { xs: string[] }) => <div class="fichas">{xs.map(x => <span key={x}><Gema n={x} src={ctx.gema(x)} t={24} /> {x}</span>)}</div>;
  return <>
    <section class="pila">
      <div class="espiritu" data-info={`Espíritu|${e.detalle.length ? e.detalle.map(x => `${x.nombre} reserva ${x.coste}`).join('. ') + '.' : 'No tienes nada que lo reserve.'}|Los efectos permanentes reservan una parte mientras están activos.`}><Icono n="espiritu" t={26} c="c-espiritu" /><b>Espíritu</b><Barra v={e.usado} max={Math.max(e.total, e.usado)} c={e.libre < 0 ? 'mal' : 'espiritu'} /><span class={e.libre < 0 ? 'mal' : ''}>{e.usado} de {e.total}{e.libre > 0 ? ` · libres ${e.libre}` : ''}</span></div>
      <p class="suave">El círculo grande es la habilidad. Los pequeños son los soportes que pide la guía: pulsa los que ya tengas puestos.</p>
      <div class="gemas">{filas.map(f => <Fila key={f.guia.id} f={f} ctx={ctx} tener={tener} />)}</div>
      <p class="suave peq">Donde no hay imagen original verás un símbolo de la app. Los nombres salen del archivo de la guía y pueden variar un poco.</p></section>
    {fuera.length > 0 && <section class="pila"><Titulo i="bolsa" sub="No las quites todavía. Cambia una cuando tengas su sustituta, la hayas probado y mates igual o más rápido.">Las que usas y no están en esta etapa</Titulo>
      <div class="fueras">{fuera.map(h => <div key={h.nombre}><span class="gema-c chica"><Gema n={h.nombre} src={ctx.gema(h.nombre)} t={40} /></span><div class="hueco"><b>{h.nombre}</b><div class="suave peq">{h.nivel ? `Nivel ${h.nivel}` : 'Nivel sin anotar'}{costeEspiritu(p, h.nombre) ? ` · reserva ${costeEspiritu(p, h.nombre)}` : ''}</div>{h.soportes.length > 0 && <div class="peq suave">Con {h.soportes.join(', ')}</div>}</div><button onClick={() => tener(h.nombre, false)} aria-label={`Ya no uso ${h.nombre}`}>Quitar</button></div>)}</div></section>}
    {sig && cambio && <section class="pila"><Titulo i="orden" sub={`Siguiente etapa: ${sig.nombre}${sig.desde > p.nivel ? `, desde el nivel ${sig.desde}` : ''}`}>Qué cambiará después</Titulo>
      <div class="dos-iguales"><div class="pila" style="gap:8px"><h3 class="bien">Entran</h3>{cambio.entran.length ? <Fichas xs={cambio.entran} /> : <p class="suave">Ninguna nueva.</p>}</div><div class="pila" style="gap:8px"><h3 class="mal">Salen</h3>{cambio.salen.length ? <Fichas xs={cambio.salen} /> : <p class="suave">Ninguna.</p>}</div></div></section>}
  </>;
}
function Fila({ f, ctx, tener }: { f: FilaHabilidad; ctx: Contexto; tener(n: string, si: boolean): void }) {
  const [s, c, txt] = TXT[f.estado], nombre = f.guia.nombre, ficha = ctx.p.gemas[nombre] ?? {}, mia = ctx.p.habilidades.find(h => h.nombre.toLowerCase() === nombre.toLowerCase());
  const anotar = (k: 'espiritu' | 's' | 'd' | 'i', v: string) => ctx.personaje(p => { const g = { ...p.gemas[nombre] }; if (v === '') delete g[k]; else g[k] = Math.max(0, Number(v) || 0); return { ...p, gemas: { ...p.gemas, [nombre]: g } }; });
  const soporte = (n: string, si: boolean) => ctx.personaje(p => ({ ...p, habilidades: p.habilidades.map(h => h.nombre.toLowerCase() === nombre.toLowerCase() ? { ...h, soportes: si ? [...h.soportes, n] : h.soportes.filter(x => x !== n) } : h) }));
  return <article class={`gema ${f.tienes ? 'mia' : ''}`}>
    <div class="fila" style="flex-wrap:nowrap"><span class="gema-c"><Gema n={nombre} src={ctx.gema(nombre)} t={56} /></span><div class="hueco"><h3>{nombre}</h3><div class={`peq ${c}`}><span class="signo">{s}</span>{txt}{mia?.nivel ? ` · nivel ${mia.nivel}` : ''}</div></div>
      <label class="marca peq"><input type="checkbox" checked={f.tienes} onChange={e => tener(nombre, e.currentTarget.checked)} /> La tengo</label></div>
    {f.soportes.length > 0 && <div class="sockets">{f.soportes.map(x => <button key={x.nombre} disabled={!f.tienes} aria-pressed={x.tienes} data-info={`${x.nombre}|${!f.tienes ? 'Marca antes que tienes la habilidad.' : x.tienes ? 'Lo tienes puesto. Pulsa si ya no.' : 'Lo pide la guía y te falta. Pulsa cuando lo tengas.'}`} onClick={() => soporte(x.nombre, !x.tienes)}><span class="soporte-c"><Gema n={x.nombre} src={ctx.gema(x.nombre)} t={32} />{x.tienes && <i>✓</i>}</span><span>{x.nombre}</span></button>)}</div>}
    <div class="peq comprueba">{f.comprobaciones.filter(x => !f.tienes || (x.ok !== null && x.que !== 'Nivel')).map(x => <span key={x.que} tabIndex={0} data-info={`${x.que}|${x.detalle}`} class={x.ok === null ? 'naranja' : x.ok ? 'bien' : 'mal'}><Icono n={ICO[x.que] ?? 'aviso'} t={16} /> {x.que} {x.ok === null ? '?' : x.ok ? '✓' : '✕'}</span>)}
      <details><summary>Anotar lo que pide su ficha</summary><div class="campos" style="grid-template-columns:repeat(4,1fr);margin-top:6px">{([['espiritu', 'Espíritu'], ['s', 'Fuerza'], ['d', 'Destreza'], ['i', 'Intelig.']] as const).map(([k, n]) => <label key={k}>{n}<input type="number" min="0" value={ficha[k] ?? ''} onChange={e => anotar(k, e.currentTarget.value)} /></label>)}</div></details></div>
  </article>;
}
