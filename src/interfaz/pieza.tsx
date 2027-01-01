// Una ranura abierta: lo que llevas, opciones para cambiarlo con lo que ganas y pierdes, y el editor de la pieza.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { cambios, conPieza, guardarObjeto, NOMBRE_RANURA, ranurasPara, requisitos, ATRIBUTO, type Equipo, type Personaje, type Ranura } from '../nucleo/personaje.ts';
import { ESTADISTICAS, redondear } from '../nucleo/modificadores.ts';
import { leerObjeto, separarObjetos, type Objeto } from '../nucleo/objetos.ts';
import type { Alternativa } from '../nucleo/alternativas.ts';
import { afijosDe, buscarBase, conTirada, gradoDe, mejorTier, montar, type Afijo, type Base } from '../nucleo/catalogo.ts';
import { dudasDe, estimar, habilidadPrincipal } from '../nucleo/dano.ts';
import { NIVELES, tierDe, type Calificada } from '../nucleo/tiers.ts';
import type { FilaPieza } from '../nucleo/comparar.ts';
import { Aviso, LineasGuia, Nombre, type Contexto } from './comunes.tsx';
import { ARBOL, CATALOGO, DATOS, HABILIDADES } from './datos.ts';
import { PorQue, Regla } from './niveles.tsx';
import { FichaObjeto, Icono, iconoClave, iconoTexto, Letra, Mini } from './visual.tsx';

const es = (n: number, d = 1) => redondear(n, d).toLocaleString('es', { useGrouping: 'always' } as Intl.NumberFormatOptions);
const signo = (n: number) => `${n > 0 ? '+' : '−'}${es(Math.abs(n))}`;
/** Personaje y equipo como quedarían con esa pieza puesta. */
function probando(p: Personaje, r: Ranura, o: Objeto): { q: Personaje; equipo: Equipo } {
  const id = o.id || '__nuevo';
  return { q: { ...p, objetos: { ...p.objetos, [id]: { ...o, id } } }, equipo: conPieza(p.equipo, r, id) };
}
interface Dif { que: string; icono: string; antes: number; despues: number; u: string }
function diferencias(p: Personaje, r: Ranura, o: Objeto): Dif[] {
  const { q, equipo } = probando(p, r, o), out: Dif[] = [], h = habilidadPrincipal(p);
  const a = h ? estimar(p, p.equipo, h, ARBOL, HABILIDADES) : null, b = h ? estimar(q, equipo, h, ARBOL, HABILIDADES) : null;
  const dudas = [o, p.objetos[p.equipo[r] ?? '']].some(x => x && dudasDe(x).length);
  if (a != null && b != null && !dudas && Math.round(a) !== Math.round(b)) out.push({ que: `DPS de ${h}`, icono: 'dano', antes: Math.round(a), despues: Math.round(b), u: '' });
  for (const c of cambios(q, p.equipo, equipo)) out.push({ que: ESTADISTICAS[c.clave].es, icono: iconoClave(c.clave), antes: c.antes, despues: c.despues, u: ESTADISTICAS[c.clave].u });
  return out;
}
const Delta = ({ d }: { d: Dif }) => <b class={`delta ${d.despues > d.antes ? 'bien' : 'mal'}`}>{signo(d.despues - d.antes)}{d.u === '%' ? ' %' : d.u}</b>;
export function Diferencias({ p, r, o }: { p: Personaje; r: Ranura; o: Objeto }) {
  const ds = useMemo(() => diferencias(p, r, o), [p, r, o]), dudas = dudasDe(o), { q, equipo } = probando(p, r, o), rotos = requisitos(q, equipo).filter(x => x.grave);
  const gana = ds.filter(d => d.despues > d.antes), pierde = ds.filter(d => d.despues < d.antes);
  const Lista = ({ xs, t }: { xs: Dif[]; t: string }) => <div><h4 class="peq suave">{t}</h4>{xs.length ? xs.map(d => <div class="dif" key={d.que} data-info={`${d.que}|Pasas de ${es(d.antes)} a ${es(d.despues)}${d.u === '%' ? ' %' : d.u}.`}><Icono n={d.icono} t={17} c={`c-${d.icono}`} /><span>{d.que}</span><Delta d={d} /></div>) : <p class="peq suave">Nada</p>}</div>;
  return <div class="pila" style="gap:8px"><div class="difs"><Lista t="Ganas" xs={gana} /><Lista t="Pierdes" xs={pierde} /></div>
    {dudas.length > 0 && <Aviso>No calculo el DPS con esta pieza porque no sé contar: {dudas.join(' · ')}</Aviso>}
    {rotos.map(x => <Aviso mal key={x.objeto.id + x.atributo}>{x.objeto.nombre} pide {x.pide} de {ATRIBUTO[x.atributo]} y tendrías {x.tienes}.</Aviso>)}</div>;
}

const TIPO: Record<Alternativa['tipo'], string> = { guia: 'La que pide la build', rara: 'Objeto raro', unica: 'Objeto único', basica: 'Base' };
const FACIL = { 1: ['Fácil', 'bien'], 2: ['Media', 'medio'], 3: ['Difícil', 'mal'] } as const;
interface Opcion { id: string; titulo: string; etiqueta: string; objeto: Objeto; alt: Alternativa | null; x: Calificada | null }

export function Pieza({ ctx, r, fila, cerrar, inicial = null }: { ctx: Contexto; r: Ranura; fila: FilaPieza | undefined; cerrar(): void; inicial?: string | null }) {
  const { p, img, etapa } = ctx, o = p.objetos[p.equipo[r] ?? ''] ?? null;
  const [ver, setVer] = useState<string | null>(inicial), [editar, setEditar] = useState<Objeto | 'actual' | null>(null), [fichaMia, setFichaMia] = useState(false);
  const t = useMemo(() => tierDe(p, etapa, r, DATOS), [p, etapa, r, DATOS.precios, DATOS.recomendados]);
  const de = (x: Calificada): Opcion => ({ id: x.id, titulo: x.titulo, etiqueta: x.de === 'puesta' ? 'Lo que llevas' : x.de === 'tuya' ? 'Ya la tienes' : TIPO[x.alternativa!.tipo], objeto: x.objeto, alt: x.alternativa, x });
  const grupos = [...NIVELES, null].map(n => ({ n, xs: t.opciones.filter(x => x.nivel === n).map(de) })).filter(g => g.xs.length);
  const futuras = t.futuro.map(({ nivel, titulo, alternativa: a }): Opcion => ({ id: a.id, titulo, etiqueta: nivel == null ? 'Ideal de la guía: pide más de lo que da un afijo' : nivel > p.nivel ? `Desde el nivel ${nivel}` : 'Más adelante', objeto: a.objeto!, alt: a, x: null }));
  const fila1 = (x: Opcion) => <Fila key={x.id} x={x} ctx={ctx} r={r} sel={ver === x.id} pulsar={() => setVer(ver === x.id ? null : x.id)}>{ver === x.id && <Detalle x={x} ctx={ctx} r={r} fila={fila} editar={setEditar} poner={poner} />}</Fila>;
  const poner = (x: Objeto) => { ctx.personaje(q => { const g = guardarObjeto(q, x), id = x.id && q.objetos[x.id] ? x.id : g.id; return { ...(x.id && q.objetos[x.id] ? q : g.p), equipo: conPieza(q.equipo, r, id) }; }, `${x.nombre} puesto en: ${NOMBRE_RANURA[r].toLowerCase()}.`); setEditar(null); setVer(null); };
  if (editar) return <Editor ctx={ctx} r={r} de={editar === 'actual' ? o : editar} poner={poner} cerrar={() => setEditar(null)} />;
  return <div class="pila pieza-sel"><div class="fila"><h2 class="hueco">{NOMBRE_RANURA[r]}</h2><button onClick={cerrar}>Ver estadísticas</button></div>
    <div class="puesta"><Mini o={o} ranura={r} img={img} t={52} /><div class="hueco"><span class="peq suave">Llevas puesto</span><br />{o ? <Nombre o={o} /> : 'Nada'}</div>{o && <button aria-expanded={fichaMia} onClick={() => setFichaMia(!fichaMia)}>{fichaMia ? 'Ocultar ficha' : 'Ver ficha'}</button>}<button class="fuerte" onClick={() => setEditar('actual')}>Cambiar pieza</button></div>
    {fichaMia && o && <FichaObjeto o={o} img={img} />}
    {t.mia?.nivel && <div class="mi-letra"><Letra n={t.mia.nivel} duda={t.mia.dudas.length > 0} t={40} /><span>{t.mia.nivel === 'BIS' ? 'Llevas el BIS de tu nivel para tu build.' : <>La tuya da el <b>{t.mia.pct} %</b> de lo que da el BIS de tu nivel{t.bis && <>: {t.bis.titulo}</>}.</>}</span></div>}
    {grupos.length > 0 && <><h3 class="grupo">Tiers para este hueco, nivel {p.nivel} <span class="suave peq">pulsa uno para ver el cambio</span></h3>
      {grupos.map(g => <div class="tier-g" key={g.n ?? 'x'}><Letra n={g.n} t={34} /><div class="opciones">{g.xs.map(fila1)}</div></div>)}</>}
    {futuras.length > 0 && <><h3 class="grupo guia">Más adelante</h3><div class="opciones">{futuras.map(fila1)}</div></>}
    {grupos.length > 0 ? <Regla /> : <p class="suave">{etapa ? 'La guía no pide nada para este hueco.' : 'Importa la build para ver opciones.'}</p>}
  </div>;
}
const encaja = (o: Objeto, r: Ranura) => { const x = r === 'w3' ? 'w1' : r === 'w4' ? 'w2' : r; return ranurasPara(o.clase).includes(x); };

function Fila({ x, ctx, r, sel, pulsar, children }: { x: Opcion; ctx: Contexto; r: Ranura; sel: boolean; pulsar(): void; children?: preact.ComponentChildren }) {
  const ds = useMemo(() => x.x?.de === 'puesta' ? [] : diferencias(ctx.p, r, x.objeto), [ctx.p, r, x.id]), f = x.alt && FACIL[x.alt.facilidad];
  // Lo primero que interesa: daño, vida y resistencias.
  const peso = (d: Dif) => /^DPS/.test(d.que) ? 0 : d.que === ESTADISTICAS.hp.es ? 1 : /resistencia/i.test(d.que) ? 2 : 3;
  const resumen = [...ds].sort((a, b) => peso(a) - peso(b)).slice(0, 4);
  return <article class={`opcion ${x.alt?.tipo === 'guia' ? 'de-guia' : ''} ${x.x?.de === 'puesta' ? 'puesta-op' : ''}`}><button class="opcion-c" aria-expanded={sel} onClick={pulsar}>
    <Mini o={x.objeto} ranura={r} img={ctx.img} t={46} />
    <span class="opcion-t"><span class={`peq ${x.alt?.tipo === 'guia' ? 'guia' : x.alt ? 'suave' : 'bien'}`}>{x.etiqueta}{x.alt?.recomendada && <span class="guia"> · Recomendada</span>}</span><strong>{x.titulo}</strong>
      <span class="opcion-d">{resumen.length ? resumen.map(d => <span key={d.que}><Delta d={d} /> {/^DPS/.test(d.que) ? 'DPS' : d.que.toLowerCase()}</span>) : <span class="suave">{x.x?.de === 'puesta' ? 'Es tu pieza' : 'Sin cambios que sepa calcular'}</span>}</span>{x.x?.falta.length ? <span class="peq medio">Te falta {x.x.falta.join(' y ')}</span> : null}</span>
    <span class="opcion-f peq">{x.x?.pct != null && <b class="num" data-info="Parte del BIS|Cuánto te da esta pieza frente a la mejor de tu nivel.">{x.x.pct} %</b>}{f && <span class={f[1]} data-info="Dificultad|Regla de la app: cuántas propiedades pide y lo altas que son. El juego no publica las probabilidades.">{f[0]}</span>}<span class="suave">{x.alt?.precio?.texto ?? (x.alt ? 'Precio desconocido' : '')}</span></span></button>{children}</article>;
}
function Detalle({ x, ctx, r, fila, editar, poner }: { x: Opcion; ctx: Contexto; r: Ranura; fila: FilaPieza | undefined; editar(o: Objeto): void; poner(o: Objeto): void }) {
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

// ---------- Editor ----------
interface Linea { texto: string; tipo?: 'prefijo' | 'sufijo' }
const RAREZA = [['Normal', 'Normal'], ['Magic', 'Mágico'], ['Rare', 'Raro'], ['Unique', 'Único']] as const;
type Rareza = typeof RAREZA[number][0];
const sinRango = (s: string) => s.replace(/(\d)\([^)]*\)/g, '$1');
const visible = (a: Afijo) => (a.tiers[0]!.es ?? a.tiers[0]!.en).replace(/\n/g, ' · ').replace(/\([^)]*\)|\d+(?:[.,]\d+)?/g, '#');
function Editor({ ctx, r, de, poner, cerrar }: { ctx: Contexto; r: Ranura; de: Objeto | null; poner(o: Objeto): void; cerrar(): void }) {
  const [modo, setModo] = useState<'pegar' | 'mano'>(de && !ctx.p.objetos[de.id] ? 'mano' : 'pegar'), [texto, setTexto] = useState('');
  const pegado = useMemo(() => texto.trim() ? leerObjeto(separarObjetos(texto)[0] ?? texto) : null, [texto]);
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => { caja.current?.closest('.cuerpo')?.scrollTo(0, 0); }, []);
  return <div class="pila pieza-sel" ref={caja}><div class="fila"><h2 class="hueco">Cambiar: {NOMBRE_RANURA[r].toLowerCase()}</h2><button onClick={cerrar}>Volver</button></div>
    <div class="pestanas" role="tablist">{([['pegar', 'Pegar desde el juego'], ['mano', 'Escribirla a mano']] as const).map(([k, n]) => <button key={k} role="tab" aria-selected={modo === k} onClick={() => setModo(k)}>{n}</button>)}</div>
    {modo === 'pegar' ? <>
      <p class="suave">En el juego, pon el cursor sobre la pieza y pulsa Ctrl+Alt+C, que copia también los grados. Ctrl+C también sirve.</p>
      <textarea rows={6} aria-label="Texto de la pieza" placeholder="Pega aquí el texto" value={texto} onInput={e => setTexto(e.currentTarget.value)} />
      <div><button onClick={async () => setTexto(await window.vigia.leerPortapapeles())}>Usar lo último copiado</button></div>
      {pegado && (!pegado.clase ? <Aviso mal>No reconozco el texto. Cópialo desde el juego con el cursor sobre el objeto.</Aviso> : !encaja(pegado, r) ? <Aviso mal>Esa pieza no va en este hueco.</Aviso> : <Resultado ctx={ctx} r={r} o={pegado} poner={poner} />)}</>
      : <AMano ctx={ctx} r={r} de={de} poner={poner} />}
  </div>;
}
function Resultado({ ctx, r, o, poner }: { ctx: Contexto; r: Ranura; o: Objeto; poner(o: Objeto): void }) {
  return <><FichaObjeto o={o} img={ctx.img} /><h3 class="grupo">Frente a lo que llevas</h3><Diferencias p={ctx.p} r={r} o={o} /><div><button class="fuerte" onClick={() => poner(o)}>Ya me la he puesto</button></div></>;
}
function AMano({ ctx, r, de, poner }: { ctx: Contexto; r: Ranura; de: Objeto | null; poner(o: Objeto): void }) {
  const baseDe = de ? buscarBase(CATALOGO, de.base ?? de.nombre) ?? CATALOGO.bases.find(b => b.clase === de.clase && [b.es, b.en].some(n => n && de.nombre.includes(n))) ?? null : null;
  const real = !!de && !!ctx.p.objetos[de.id];
  const [nombreBase, setNombreBase] = useState(baseDe ? baseDe.es ?? baseDe.en : ''), [nombre, setNombre] = useState(de && real ? de.nombre : '');
  const [calidad, setCalidad] = useState(de?.calidad ?? 0);
  const [rareza, setRareza] = useState<Rareza>(({ magic: 'Magic', rare: 'Rare', unique: 'Unique' } as Record<string, Rareza>)[de?.rareza ?? ''] ?? 'Rare');
  const [lineas, setLineas] = useState<Linea[]>(() => (de?.mods ?? []).filter(m => m.tipo !== 'implícito').map(m => ({ texto: sinRango(m.texto), ...(m.tipo === 'prefijo' || m.tipo === 'sufijo' ? { tipo: m.tipo } : {}) })));
  const bases = useMemo(() => CATALOGO.bases.filter(b => encaja({ clase: b.clase } as Objeto, r) && !/^Rune(forged|mastered) /.test(b.en)), [r]);
  const base = buscarBase(CATALOGO, nombreBase.trim()), vale = base && bases.includes(base) ? base : null;
  const o = useMemo(() => vale ? montar(vale, rareza, nombre.trim() || (vale.es ?? vale.en), rareza === 'Normal' ? [] : lineas.map(l => ({ texto: l.texto })), '', undefined, calidad) : null, [vale, rareza, nombre, lineas, calidad]);
  const poner1 = (i: number, l: Linea | null) => setLineas(ls => l ? ls.map((x, j) => j === i ? l : x) : ls.filter((_, j) => j !== i));
  return <div class="pila">
    <div class="campos dos-c"><label>Base<input list="bases" value={nombreBase} placeholder="Escribe para buscar" onInput={e => setNombreBase(e.currentTarget.value)} /></label><label>Rareza<select value={rareza} onChange={e => setRareza(e.currentTarget.value as Rareza)}>{RAREZA.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
      <label>Nombre, si lo tiene<input value={nombre} onInput={e => setNombre(e.currentTarget.value)} /></label><label>Calidad, en %<input type="number" min="0" max="30" value={calidad} onInput={e => setCalidad(Math.min(30, Math.max(0, Number(e.currentTarget.value) || 0)))} /></label></div>
    <datalist id="bases">{bases.map(b => <option key={b.id} value={b.es ?? b.en}>{b.en}, nivel {b.nivel}</option>)}</datalist>
    {nombreBase && !vale && <p class="peq medio">No encuentro esa base para este hueco. Elige una de la lista.</p>}
    {vale && rareza !== 'Normal' && <><h3 class="grupo">Propiedades</h3>
      <div class="editor-l">{lineas.map((l, i) => <LineaEditable key={i} l={l} base={vale} cambiar={x => poner1(i, x)} />)}{!lineas.length && <p class="suave peq">Todavía ninguna.</p>}</div>
      {rareza !== 'Unique' && <Anadir base={vale} lineas={lineas} max={rareza === 'Magic' ? 1 : 3} nivel={Math.max(ctx.p.nivel, de?.ilvl ?? 0)} poner={l => setLineas(ls => [...ls, l])} />}</>}
    {o && <Resultado ctx={ctx} r={r} o={o} poner={poner} />}
  </div>;
}
/** El texto de la propiedad con cada número editable y, si se reconoce, su grado. */
function LineaEditable({ l, base, cambiar }: { l: Linea; base: Base; cambiar(l: Linea | null): void }) {
  const g = gradoDe(CATALOGO, base, l.texto), trozos = l.texto.split(/(\d+(?:[.,]\d+)?)/), k = iconoTexto(l.texto);
  return <div class="linea-e"><Icono n={k} t={17} c={`c-${k}`} /><span class="linea-t">{trozos.map((t, i) => i % 2 ? <input key={i} inputMode="decimal" aria-label={`Número de ${l.texto}`} style={{ width: `${Math.max(3, t.length + 2)}ch` }} value={t} onChange={e => { const v = e.currentTarget.value.trim(); if (/^\d+(?:[.,]\d+)?$/.test(v)) cambiar({ ...l, texto: trozos.map((x, j) => j === i ? v : x).join('') }); else e.currentTarget.value = t; }} /> : <span key={i}>{t}</span>)}</span>
    {g ? <select aria-label="Grado" value={g.tier.t} onChange={e => { const t = g.afijo.tiers.find(x => x.t === Number(e.currentTarget.value))!; cambiar({ tipo: g.afijo.tipo, texto: conTirada(t.es ?? t.en) }); }}>{g.afijo.tiers.map(t => <option key={t.t} value={t.t}>T{t.t}</option>)}</select> : <span class="suave peq">—</span>}
    <button aria-label={`Quitar ${l.texto}`} onClick={() => cambiar(null)}>✕</button></div>;
}
function Anadir({ base, lineas, max, nivel, poner }: { base: Base; lineas: Linea[]; max: number; nivel: number; poner(l: Linea): void }) {
  const puestos = lineas.map(l => gradoDe(CATALOGO, base, l.texto)?.afijo), todos = useMemo(() => afijosDe(CATALOGO, base).map(a => ({ a, n: visible(a) })).sort((x, y) => x.n.localeCompare(y.n)), [base]);
  return <div class="fila">{(['prefijo', 'sufijo'] as const).map(tipo => { const n = lineas.filter((l, i) => (puestos[i]?.tipo ?? l.tipo) === tipo).length; return <select key={tipo} class="hueco" disabled={n >= max} value="" aria-label={`Añadir ${tipo}`} onChange={e => { const a = todos.find(x => x.a.id === e.currentTarget.value)?.a; e.currentTarget.value = ''; if (a) { const t = mejorTier(a, nivel) ?? a.tiers.at(-1)!; poner({ tipo, texto: conTirada(t.es ?? t.en) }); } }}>
    <option value="">Añadir {tipo} ({n} de {max})</option>{todos.filter(x => x.a.tipo === tipo && !puestos.some(q => q?.grupo === x.a.grupo)).map(x => <option key={x.a.id} value={x.a.id}>{x.n}</option>)}</select>; })}</div>;
}
