// Una ranura abierta: lo que llevas, opciones para cambiarlo con lo que ganas y pierdes, y el editor de la pieza.
import { useMemo, useState } from 'preact/hooks';
import { cambios, conPieza, guardarObjeto, inventada, NOMBRE_RANURA, ranurasPara, requisitos, ATRIBUTO, type Equipo, type Personaje, type Ranura } from '../nucleo/personaje.ts';
import { ESTADISTICAS, redondear } from '../nucleo/modificadores.ts';
import type { Objeto } from '../nucleo/objetos.ts';
import type { Alternativa } from '../nucleo/alternativas.ts';
import { dudasDe, estimar, habilidadPrincipal } from '../nucleo/dano.ts';
import type { Calificada } from '../nucleo/tiers.ts';
import type { FilaPieza } from '../nucleo/comparar.ts';
import { Aviso, LineasGuia, type Contexto } from './comunes.tsx';
import { ARBOL, HABILIDADES } from './datos.ts';
import { PorQue } from './niveles.tsx';
import { FichaObjeto, Icono, iconoClave, iconoTexto } from './visual.tsx';

const es = (n: number, d = 1) => redondear(n, d).toLocaleString('es', { useGrouping: 'always' } as Intl.NumberFormatOptions);
const signo = (n: number) => `${n > 0 ? '+' : '−'}${es(Math.abs(n))}`;
/** Personaje y equipo como quedarían con esa pieza puesta. */
function probando(p: Personaje, r: Ranura, o: Objeto): { q: Personaje; equipo: Equipo } {
  const id = o.id || '__nuevo';
  return { q: { ...p, objetos: { ...p.objetos, [id]: { ...o, id } } }, equipo: conPieza(p.equipo, r, id) };
}
export interface Dif { que: string; icono: string; antes: number; despues: number; u: string }
export function diferencias(p: Personaje, r: Ranura, o: Objeto): Dif[] {
  const { q, equipo } = probando(p, r, o), out: Dif[] = [], h = habilidadPrincipal(p);
  const a = h ? estimar(p, p.equipo, h, ARBOL, HABILIDADES) : null, b = h ? estimar(q, equipo, h, ARBOL, HABILIDADES) : null;
  const dudas = [o, p.objetos[p.equipo[r] ?? '']].some(x => x && dudasDe(x).length);
  if (a != null && b != null && !dudas && Math.round(a) !== Math.round(b)) out.push({ que: `DPS de ${h}`, icono: 'dano', antes: Math.round(a), despues: Math.round(b), u: '' });
  for (const c of cambios(q, p.equipo, equipo)) out.push({ que: ESTADISTICAS[c.clave].es, icono: iconoClave(c.clave), antes: c.antes, despues: c.despues, u: ESTADISTICAS[c.clave].u });
  return out;
}
export const Delta = ({ d }: { d: Dif }) => <b class={`delta ${d.despues > d.antes ? 'bien' : 'mal'}`}>{signo(d.despues - d.antes)}{d.u === '%' ? ' %' : d.u}</b>;
export function Diferencias({ p, r, o }: { p: Personaje; r: Ranura; o: Objeto }) {
  const ds = useMemo(() => diferencias(p, r, o), [p, r, o]), dudas = dudasDe(o), { q, equipo } = probando(p, r, o), rotos = requisitos(q, equipo).filter(x => x.grave);
  const gana = ds.filter(d => d.despues > d.antes), pierde = ds.filter(d => d.despues < d.antes);
  const Lista = ({ xs, t }: { xs: Dif[]; t: string }) => <div><h4 class="peq suave">{t}</h4>{xs.length ? xs.map(d => <div class="dif" key={d.que} data-info={`${d.que}|Pasas de ${es(d.antes)} a ${es(d.despues)}${d.u === '%' ? ' %' : d.u}.`}><Icono n={d.icono} t={17} c={`c-${d.icono}`} /><span>{d.que}</span><Delta d={d} /></div>) : <p class="peq suave">Nada</p>}</div>;
  return <div class="pila" style="gap:8px"><div class="difs"><Lista t="Ganas" xs={gana} /><Lista t="Pierdes" xs={pierde} /></div>
    {dudas.length > 0 && <Aviso>No calculo el DPS con esta pieza porque no sé contar: {dudas.join(' · ')}</Aviso>}
    {rotos.map(x => <Aviso mal key={x.objeto.id + x.atributo}>{x.objeto.nombre} pide {x.pide} de {ATRIBUTO[x.atributo]} y tendrías {x.tienes}.</Aviso>)}</div>;
}

/** Te pones una pieza. Si aún no estaba guardada, se guarda. */
export function ponerPieza(ctx: Contexto, r: Ranura, x: Objeto): void {
  ctx.personaje(q => {
    const ya = x.id && q.objetos[x.id], g = ya ? { p: q, id: x.id } : guardarObjeto(q, x), o = g.p.objetos[g.id]!, { donde: _, ...real } = o;
    return { ...g.p, objetos: inventada(o) ? { ...g.p.objetos, [g.id]: real as Objeto } : g.p.objetos, equipo: conPieza(q.equipo, r, g.id) };
  }, `${x.nombre} en: ${NOMBRE_RANURA[r].toLowerCase()}.`);
}
export const TIPO: Record<Alternativa['tipo'], string> = { guia: 'La que pide la build', rara: 'Objeto raro', unica: 'Objeto único', basica: 'Base' };
export const FACIL = { 1: ['Fácil', 'bien'], 2: ['Media', 'medio'], 3: ['Difícil', 'mal'] } as const;
export interface Opcion { id: string; titulo: string; etiqueta: string; objeto: Objeto; alt: Alternativa | null; x: Calificada | null }

export const encaja = (o: Objeto, r: Ranura) => { const x = r === 'w3' ? 'w1' : r === 'w4' ? 'w2' : r; return ranurasPara(o.clase).includes(x); };

export function Detalle({ x, ctx, r, fila, editar, poner }: { x: Opcion; ctx: Contexto; r: Ranura; fila: FilaPieza | undefined; editar(o: Objeto): void; poner(o: Objeto): void }) {
  const a = x.alt, [copiado, setCopiado] = useState(false);
  return <div class="opcion-detalle">
    {a && <p>{a.porque}</p>}
    {a?.recomendada && <p><Icono n="guia" t={16} c="guia" /> <b>Recomendada por {a.recomendada.fuente}.</b> {a.recomendada.porque} <button class="enlace" onClick={() => window.vigia.abrirEnlace(a.recomendada!.url)}>Ver la fuente</button> <span class="suave peq">Consultada el {a.recomendada.fecha.slice(0, 10).split('-').reverse().join('/')}.</span></p>}
    {x.x && x.x.dudas.length > 0 && <p class="peq medio">La letra no cuenta esto, porque no sé calcularlo: {x.x.dudas.join(' · ')}</p>}
    {x.x?.de === 'puesta' ? <FichaObjeto o={x.objeto} img={ctx.img} /> : <PorQue ctx={ctx} r={r} o={x.objeto} />}
    {a && a.tiers.length > 0 && <div><h4 class="peq suave">Propiedades que buscas</h4>{a.tiers.map((t, i) => { const k = iconoTexto(t.texto); return <div class="tier" key={i}><Icono n={k} t={16} c={`c-${k}`} /><span>{t.texto}</span>{t.t && <span class="grado" data-info={`Grado ${t.t} de ${t.de}|El 1 es el mejor. Puede salir en objetos de nivel ${t.nivel} o más.`}>T{t.t}</span>}</div>; })}</div>}
    {a?.tipo === 'guia' && fila && fila.lineas.length > 0 && <details><summary>Lo tuyo frente a lo que pide la build</summary><div style="margin-top:10px"><LineasGuia f={fila} /></div>{fila.guia.notas.map(n => <p class="peq suave" key={n}>Nota del autor: {n}</p>)}</details>}
    {a && a.noCubre.length > 0 && <p class="peq suave">No tiene esto de la build: {a.noCubre.map(n => (fila?.lineas.find(l => l.texto === n)?.etiqueta ?? n).toLowerCase()).join(', ')}</p>}
    {!a && x.objeto?.donde && <p class="suave">{x.objeto.donde}</p>}
    {a && <div class="conseguir"><div><h4 class="peq suave"><Icono n="precision" t={15} /> Dónde farmearla</h4>{a.donde ? <>{a.donde.zonas.length > 0 && <ol class="zonas">{a.donde.zonas.map(z => <li key={z.nombre}><b>{z.nombre}</b><span class="suave peq">acto {z.acto} · nivel {z.nivel}</span></li>)}</ol>}<p class="peq suave">{a.donde.texto} Fuente: {a.donde.fuente}.</p></> : <p class="peq suave">No consta qué la suelta.</p>}</div>
      <div><h4 class="peq suave"><Icono n="moneda" t={15} /> Mercado</h4>{a.precio ? <><p><b>{a.precio.texto}</b></p><p class="peq suave">{a.precio.anuncios} anuncios en {a.precio.fuente}, a {a.precio.fecha.slice(0, 10).split('-').reverse().join('/')}. Puede haber cambiado.</p></> : <p class="peq suave">{a.tipo === 'unica' || (a.tipo === 'guia' && fila?.guia.unico) ? 'No tengo precio de este único.' : 'Nadie publica precios fiables de objetos raros. Búscala con estos términos.'}</p>}
        <p class="peq">{a.buscar.join(' · ')}</p><div class="fila"><button onClick={() => { void navigator.clipboard.writeText(a.buscar[0] ?? ''); setCopiado(true); }}>{copiado ? 'Copiado' : 'Copiar nombre'}</button><button onClick={() => window.vigia.abrirEnlace('https://www.pathofexile.com/trade2')}>Abrir el mercado oficial</button></div></div></div>}
    {a && a.avisos.length > 0 && <p class="peq suave">{a.avisos.join(' ')}</p>}
    {x.x?.de !== 'puesta' && <div class="fila">{a ? <button class="fuerte" onClick={() => editar(x.objeto!)}>Ya la tengo: anotar sus cifras</button> : <button class="fuerte" onClick={() => poner(x.objeto!)}>Ya me la he puesto</button>}</div>}
  </div>;
}
