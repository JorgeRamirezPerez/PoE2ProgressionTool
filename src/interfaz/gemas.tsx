import { calcular } from '../nucleo/personaje.ts';
import { cambioDeEtapa, compararHabilidades, costeEspiritu, espiritu, type EstadoHabilidad, type FilaHabilidad } from '../nucleo/comparar.ts';
import type { Contexto } from './comunes.tsx';

const TXT: Record<EstadoHabilidad, [string, string, string]> = {
  tienes: ['✓', 'bien', 'La tienes'], puedes: ['▲', 'info', 'Puedes usarla ya'], comprobar: ['?', 'medio', 'Te falta; comprueba su ficha'],
  nivel: ['◷', 'suave', 'Todavía no: te falta nivel'], espiritu: ['✕', 'mal', 'Te falta espíritu'], atributos: ['✕', 'mal', 'Te faltan atributos'],
};
export function Gemas({ ctx }: { ctx: Contexto }) {
  const { p, etapa, estado } = ctx, t = calcular(p), { filas, fuera } = compararHabilidades(p, etapa!, t), e = espiritu(p, t.spr);
  const i = estado.etapas.findIndex(x => x.id === etapa!.id), sig = estado.etapas[i + 1], cambio = sig && cambioDeEtapa(etapa!, sig);
  const tener = (nombre: string, si: boolean) => ctx.personaje(q => ({ ...q, habilidades: si ? [...q.habilidades, { nombre, nivel: null, soportes: [] }] : q.habilidades.filter(h => h.nombre.toLowerCase() !== nombre.toLowerCase()) }), si ? undefined : `${nombre} ya no está entre tus habilidades.`);
  return <>
    <section><div class="fila"><h2 class="hueco">Habilidades de esta etapa</h2><span class={e.libre < 0 ? 'mal' : 'suave'}>Espíritu: usas {e.usado} de {e.total}</span></div>
      <p class="suave">Los nombres salen del archivo de la guía y pueden variar un poco respecto al juego.</p>
      <div>{filas.map(f => <Fila key={f.guia.id} f={f} ctx={ctx} tener={tener} />)}</div></section>
    {fuera.length > 0 && <section class="pila"><h2>Las que usas y no están en esta etapa</h2>
      <p class="suave">No las quites todavía. Cambia una cuando tengas su sustituta, la hayas probado y mates igual o más rápido.</p>
      <table><tbody>{fuera.map(h => <tr key={h.nombre}><td>{h.nombre}{h.nivel ? <span class="suave"> nivel {h.nivel}</span> : null}{costeEspiritu(p, h.nombre) ? <span class="suave"> · reserva {costeEspiritu(p, h.nombre)} de espíritu</span> : null}</td><td class="n"><button onClick={() => tener(h.nombre, false)}>Ya no la uso</button></td></tr>)}</tbody></table></section>}
    {sig && cambio && <section class="pila"><h2>Qué cambiará después</h2><p>Siguiente etapa: {sig.nombre}{sig.desde > p.nivel ? `, desde el nivel ${sig.desde}` : ''}.</p>
      <p>{cambio.entran.length ? `Entran ${cambio.entran.join(', ')}.` : 'No entra ninguna habilidad nueva.'} {cambio.salen.length ? `Salen ${cambio.salen.join(', ')}.` : 'No sale ninguna.'}</p></section>}
  </>;
}
function Fila({ f, ctx, tener }: { f: FilaHabilidad; ctx: Contexto; tener(n: string, si: boolean): void }) {
  const [s, c, txt] = TXT[f.estado], nombre = f.guia.nombre, ficha = ctx.p.gemas[nombre] ?? {};
  const anotar = (k: 'espiritu' | 's' | 'd' | 'i', v: string) => ctx.personaje(p => { const g = { ...p.gemas[nombre] }; if (v === '') delete g[k]; else g[k] = Math.max(0, Number(v) || 0); return { ...p, gemas: { ...p.gemas, [nombre]: g } }; });
  const soporte = (n: string, si: boolean) => ctx.personaje(p => ({ ...p, habilidades: p.habilidades.map(h => h.nombre.toLowerCase() === nombre.toLowerCase() ? { ...h, soportes: si ? [...h.soportes, n] : h.soportes.filter(x => x !== n) } : h) }));
  return <article class="hab">
    <div class="pila" style="gap:6px"><h3>{nombre}</h3><div class={c}><span class="signo">{s}</span>{txt}</div>
      <label class="marca peq"><input type="checkbox" checked={f.tienes} onChange={e => tener(nombre, e.currentTarget.checked)} /> La tengo</label></div>
    <div class="pila" style="gap:6px"><div class="suave peq">Soportes que pide la guía{f.tienes ? '; marca los que tienes' : ''}</div>
      <div class="soportes">{f.soportes.length ? f.soportes.map(x => <label key={x.nombre} class={x.tienes ? '' : 'suave'}><input type="checkbox" disabled={!f.tienes} checked={x.tienes} onChange={e => soporte(x.nombre, e.currentTarget.checked)} />{x.nombre}</label>) : <span class="suave">Ninguno</span>}</div></div>
    <div class="peq pila" style="gap:5px">{f.comprobaciones.filter(x => !f.tienes || (x.ok !== null && x.que !== 'Nivel')).map(x => <div key={x.que}><span class={`signo ${x.ok === null ? 'medio' : x.ok ? 'bien' : 'mal'}`}>{x.ok === null ? '?' : x.ok ? '✓' : '✕'}</span><b>{x.que}.</b> {x.detalle}</div>)}
      <details><summary>Anotar lo que pide su ficha</summary><div class="campos" style="grid-template-columns:1fr 1fr;margin-top:6px">{([['espiritu', 'Espíritu'], ['s', 'Fuerza'], ['d', 'Destreza'], ['i', 'Inteligencia']] as const).map(([k, n]) => <label key={k}>{n}<input type="number" min="0" value={ficha[k] ?? ''} onChange={e => anotar(k, e.currentTarget.value)} /></label>)}</div></details></div>
  </article>;
}
