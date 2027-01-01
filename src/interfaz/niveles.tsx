// Tiers de cada pieza, por qué ayuda un cambio a esta build y la tabla con todas las estadísticas.
// Motivos: por qué ayuda cada uno a esta build y la tabla con todas las estadísticas.
import { useMemo, useState } from 'preact/hooks';
import { evaluar, tabla, type Enlace, type FilaTabla, type Motivo } from '../nucleo/recomendar.ts';
import { REGLA, type Calificada, type TierHueco } from '../nucleo/tiers.ts';
import { NOMBRE_RANURA, type Ranura } from '../nucleo/personaje.ts';
import { redondear } from '../nucleo/modificadores.ts';
import type { Objeto } from '../nucleo/objetos.ts';
import { Aviso, type Contexto } from './comunes.tsx';
import { cuando, DATOS } from './datos.ts';
import { Icono, Letra, Mini, Titulo } from './visual.tsx';

const es = (n: number, d = 2) => redondear(n, d).toLocaleString('es', { useGrouping: 'always' } as Intl.NumberFormatOptions);
const conSigno = (n: number) => `${n > 0 ? '+' : '−'}${es(Math.abs(n), 1)} %`;
const FACIL = { 1: ['fácil de conseguir', 'bien'], 2: ['dificultad media', 'medio'], 3: ['difícil de conseguir', 'mal'] } as const;
const DE: Record<Enlace['tipo'], [string, string]> = { pasiva: ['Tu pasiva', 'arbol'], pieza: ['Tu pieza', 'bolsa'], habilidad: ['Tu habilidad', 'gema'], guia: ['La guía', 'guia'], tu: ['Tú', 'personaje'] };

export const nombreCorto = (x: Calificada) => x.de === 'catalogo' ? x.titulo : `${x.titulo}${x.de === 'puesta' ? ', la que llevas' : ', ya la tienes'}`;
/** Cómo está cada pieza que llevas: su letra, el BIS de su hueco y qué ponerte mientras tanto. Las peores, primero. */
export function MiEquipo({ ctx, ts, abrir }: { ctx: Contexto; ts: TierHueco[]; abrir(r: Ranura, id: string | null): void }) {
  if (!ts.length) return null;
  const xs = [...ts].sort((a, b) => (a.mia ? a.mia.pct ?? 101 : -1) - (b.mia ? b.mia.pct ?? 101 : -1));
  const Celda = ({ x, r }: { x: Calificada; r: Ranura }) => <button class="pieza-tier" onClick={() => abrir(r, x.id)}><Letra n={x.nivel} duda={x.dudas.length > 0} t={26} /><Mini o={x.objeto} ranura={r} img={ctx.img} t={36} /><span><b>{x.titulo}</b>{x.alternativa ? <span class="peq suave"><span class={FACIL[x.alternativa.facilidad][1]}>{FACIL[x.alternativa.facilidad][0]}</span>{x.alternativa.precio && `, ${x.alternativa.precio.texto}`}</span> : <span class="peq bien">Ya la tienes</span>}{x.falta.length + x.rompe.length > 0 && <span class="peq medio">Te faltaría {[...x.falta, ...x.rompe].join(' y ')}</span>}</span></button>;
  return <section class="pila"><Titulo i="mejoras" sub="La letra dice lo buena que es cada pieza para tu build. Las que más conviene cambiar van primero.">Cómo está tu equipo</Titulo>
    <div class="equipo-tiers"><div class="cabecera peq suave"><span>Lo que llevas</span><span>Mientras tanto</span><span>BIS de tu nivel</span></div>
      {xs.map(t => <div class="fila-tier" key={t.ranura}><button class="pieza-tier mia" onClick={() => abrir(t.ranura, null)}><Letra n={t.mia ? t.mia.nivel : 'D'} duda={!!t.mia?.dudas.length} t={38} /><Mini o={t.mia?.objeto ?? null} ranura={t.ranura} img={ctx.img} t={42} /><span><span class="peq suave">{NOMBRE_RANURA[t.ranura]}</span><b>{t.mia?.titulo ?? 'Vacío'}</b><span class="peq suave">{t.mia?.nivel === 'BIS' ? 'Es la mejor de tu nivel' : t.mia?.pct != null ? `Da el ${t.mia.pct} % del BIS` : t.mia ? 'No es la que pide la guía' : 'No llevas nada'}</span></span></button>
        {t.mientras ? <Celda x={t.mientras} r={t.ranura} /> : <span class="suave peq vacia">{t.mia?.nivel === 'BIS' ? 'No hace falta' : 'Ve directo al BIS'}</span>}
        {t.bis && t.bis !== t.mia ? <Celda x={t.bis} r={t.ranura} /> : <span class="bien peq vacia">{t.mia?.nivel === 'BIS' ? 'Ya lo llevas' : 'Sin datos'}</span>}</div>)}</div>
    {DATOS.precios && <p class={`peq ${cuando(DATOS.precios.fecha).viejo ? 'medio' : 'suave'}`}>Precios del {cuando(DATOS.precios.fecha).texto}{cuando(DATOS.precios.fecha).viejo && '. Tienen más de dos días y pueden haber cambiado'}.</p>}
    <Regla /></section>;
}
export const Regla = () => <details><summary class="peq">Cómo se decide la letra</summary><p class="peq suave" style="margin-top:8px">{REGLA} El aguante junta vida, escudo y resistencias. Con un «?», la pieza tiene un efecto que no sé calcular y puede valer más.</p></details>;

function LineaMotivo({ m }: { m: Motivo }) {
  return <div class={`motivo uso-${m.uso}`}><Icono n={m.icono} t={20} c={`c-${m.icono}`} /><div class="motivo-t"><div class="fila" style="gap:8px"><b>{m.que}</b><span class="num suave">{m.antes} ▸ <b class={m.bueno ? 'bien' : 'mal'}>{m.despues}</b></span>{m.dano ? <span class={`peq ${m.dano > 0 ? 'bien' : 'mal'}`}>{conSigno(m.dano)} de daño</span> : null}{m.uso === 'nada' && <span class="peq suave">{m.bueno ? 'apenas te sirve' : 'no la echarás en falta'}</span>}</div>
    <p class="peq suave">{m.porque}</p>
    {m.con.length > 0 && <div class="enlaces">{m.con.map(c => <span key={c.tipo + c.nombre} class={c.tipo === 'guia' ? 'guia' : ''} data-info={`${DE[c.tipo][0]}: ${c.nombre}|${c.detalle}`}><Icono n={DE[c.tipo][1]} t={14} /> {c.nombre}</span>)}</div>}</div></div>;
}
/** Vista sencilla: lo más importante y con qué se combina. El botón abre todo lo demás. */
export function PorQue({ ctx, r, o }: { ctx: Contexto; r: Ranura; o: Objeto }) {
  const x = useMemo(() => evaluar(ctx.p, ctx.etapa, r, o, DATOS), [ctx.p, ctx.etapa, r, o]);
  const [todo, setTodo] = useState(false), gana = x.motivos.filter(m => m.bueno), pierde = x.motivos.filter(m => !m.bueno), corta = <T,>(xs: T[], n: number) => todo ? xs : xs.slice(0, n);
  const faltan = x.motivos.length - corta(gana, 3).length - corta(pierde, 2).length;
  return <div class="pila" style="gap:10px"><p><b>Frente a la que llevas:</b> {x.frase}</p>
    {x.bloqueos.map(b => <Aviso mal key={b}>{b}</Aviso>)}
    {gana.length > 0 && <div><h4 class="peq suave">Qué ganas y con qué se combina</h4>{corta(gana, 3).map(m => <LineaMotivo key={m.clave} m={m} />)}</div>}
    {pierde.length > 0 && <div><h4 class="peq suave">Qué pierdes</h4>{corta(pierde, 2).map(m => <LineaMotivo key={m.clave} m={m} />)}</div>}
    {x.ganas.length > 0 && <p class="peq info">Además trae estos efectos, que no sé medir: {corta(x.ganas, 2).join(' · ')}{!todo && x.ganas.length > 2 ? ` y ${x.ganas.length - 2} más` : ''}</p>}
    {x.pierdes.length > 0 && <p class="peq medio">Dejas de tener estos efectos, que no sé medir: {corta(x.pierdes, 2).join(' · ')}{!todo && x.pierdes.length > 2 ? ` y ${x.pierdes.length - 2} más` : ''}</p>}
    {x.sinDatos.map(s => <p class="peq suave" key={s}>{s}</p>)}
    <div><button aria-expanded={todo} onClick={() => setTodo(!todo)}>{todo ? 'Ver solo lo principal' : `Ver el detalle completo${faltan > 0 ? ` (${faltan} cambios más)` : ''}`}</button></div>
    {todo && <Tabla ctx={ctx} r={r} o={o} />}</div>;
}
/** Lo que cambia, a la vista. Lo que queda igual, resumido y plegado. */
export function Tabla({ ctx, r, o }: { ctx: Contexto; r: Ranura; o: Objeto | null }) {
  const gs = useMemo(() => tabla(ctx.p, r, o, DATOS), [ctx.p, r, o]), v = (n: number, u: string) => `${es(n)}${u === '%' ? ' %' : u}`;
  const cambia = (f: FilaTabla) => !o || redondear(f.despues - f.antes, 2) !== 0, igual = gs.flatMap(g => g.filas).filter(f => !cambia(f));
  return <div class="pila" style="gap:10px"><table class="tabla-est"><thead><tr><th>Estadística</th><th class="n">{o ? 'Ahora' : 'Tienes'}</th>{o && <><th class="n">Con el cambio</th><th class="n">Diferencia</th></>}</tr></thead>
    {gs.filter(g => g.filas.some(cambia)).map(g => <tbody key={g.nombre}><tr><th class="suave" colSpan={o ? 4 : 2}>{g.nombre}</th></tr>{g.filas.filter(cambia).map(f => { const d = redondear(f.despues - f.antes, 2); return <tr key={f.clave}><td><Icono n={f.icono} t={16} c={`c-${f.icono}`} /> {f.que}</td><td class="n">{v(f.antes, f.u)}</td>{o && <><td class="n">{v(f.despues, f.u)}</td><td class={`n ${d > 0 !== !!f.menos ? 'bien' : 'mal'}`}>{d > 0 ? '▲ +' : '▼ −'}{v(Math.abs(d), f.u)}</td></>}</tr>; })}</tbody>)}</table>
    {igual.length > 0 && <details><summary class="peq suave">{igual.length} estadísticas quedan igual</summary><p class="peq suave iguales">{igual.map(f => <span key={f.clave}><Icono n={f.icono} t={14} c={`c-${f.icono}`} /> {f.que} {v(f.antes, f.u)}</span>)}</p></details>}</div>;
}
