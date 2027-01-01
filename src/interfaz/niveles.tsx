// Niveles de S a D: la lista de cambios, por qué ayuda cada uno a esta build y la tabla con todas las estadísticas.
import { useMemo, useState } from 'preact/hooks';
import { juntos, NIVELES, prioridades, REGLA, tabla, type Enlace, type Evaluacion, type Motivo, type Recomendacion } from '../nucleo/recomendar.ts';
import { NOMBRE_RANURA, type Ranura } from '../nucleo/personaje.ts';
import { redondear } from '../nucleo/modificadores.ts';
import type { Objeto } from '../nucleo/objetos.ts';
import { Aviso, type Contexto } from './comunes.tsx';
import { DATOS } from './datos.ts';
import { Icono, Letra, Mini, Titulo } from './visual.tsx';

const es = (n: number, d = 2) => redondear(n, d).toLocaleString('es', { useGrouping: 'always' } as Intl.NumberFormatOptions);
const conSigno = (n: number) => `${n > 0 ? '+' : '−'}${es(Math.abs(n), 1)} %`;
const QUE: Record<(typeof NIVELES)[number], string> = { S: 'Lo primero', A: 'Muy buenos', B: 'Buenos', C: 'Ayudan un poco', D: 'No compensan' };
const FACIL = { 1: ['fácil de conseguir', 'bien'], 2: ['dificultad media', 'medio'], 3: ['difícil de conseguir', 'mal'] } as const;
const DE: Record<Enlace['tipo'], [string, string]> = { pasiva: ['Tu pasiva', 'arbol'], pieza: ['Tu pieza', 'bolsa'], habilidad: ['Tu habilidad', 'gema'], guia: ['La guía', 'guia'], tu: ['Tú', 'personaje'] };
const Cifra = ({ n, que }: { n: number | null; que: string }) => n ? <span><b class={n > 0 ? 'bien' : 'mal'}>{conSigno(n)}</b> {que}</span> : null;

export function Prioridades({ ctx, abrir }: { ctx: Contexto; abrir(r: Ranura, id: string): void }) {
  const { p, etapa } = ctx, xs = useMemo(() => prioridades(p, etapa, DATOS), [p, etapa]);
  const ya = xs.filter((x, i) => x.cuando === 'ya' && xs.findIndex(y => y.ranura === x.ranura && y.cuando === 'ya') === i), todo = useMemo(() => juntos(p, ya.filter(x => !x.incompleta), DATOS), [xs]);
  if (!xs.length) return null;
  let i = 0;
  const Carta = ({ x, n }: { x: Recomendacion; n: number }) => <button class="cambio" onClick={() => abrir(x.ranura, x.id)}>
    <Mini o={x.objeto} ranura={x.ranura} img={ctx.img} t={44} /><span class="cambio-t"><span class="suave peq">{n}. {NOMBRE_RANURA[x.ranura]}{x.alternativa && <> · <span class={FACIL[x.alternativa.facilidad][1]}>{FACIL[x.alternativa.facilidad][0]}</span></>}{x.alternativa?.precio && ` · ${x.alternativa.precio.texto}`}</span><strong>{x.titulo}</strong>
      <span class="cambio-d"><Cifra n={x.dano} que="daño" /><Cifra n={x.aguante} que="aguante elemental" />{x.incompleta && <span class="medio">daño sin calcular</span>}</span>
      {x.cuando === 'futuro' ? <span class="peq medio">{x.antes ? `Primero ponte: ${x.antes}` : x.bloqueos[0]}</span> : !x.alternativa && <span class="peq bien">Ya la tienes</span>}</span></button>;
  return <section class="pila"><Titulo i="mejoras" sub="Pulsa un cambio para ver por qué ayuda a tu build y con qué se combina.">Qué cambiar primero</Titulo>
    <div class="niveles">{NIVELES.map(n => { const ys = xs.filter(x => x.nivel === n); return ys.length > 0 && <div class="nivel" key={n}><div class="nivel-c"><Letra n={n} t={42} /><span class="peq suave">{QUE[n]}</span></div><div class="nivel-l">{ys.map(x => <Carta key={x.ranura + x.id} x={x} n={++i} />)}</div></div>; })}</div>
    {todo && todo.puestas.length > 1 && <p>Con los mejores {todo.puestas.length} a la vez, uno por hueco: {[todo.dano && `${conSigno(todo.dano)} de daño`, todo.aguante && `${conSigno(todo.aguante)} de aguante`].filter(Boolean).join(' y ')}.{todo.fuera.length > 0 && ` Fuera de la cuenta, porque dejarían una pieza sin sus requisitos: ${todo.fuera.join(', ')}.`}</p>}
    <details><summary class="peq">Cómo se decide la letra</summary><p class="peq suave" style="margin-top:8px">{REGLA} El aguante junta vida, escudo y resistencias. Son reglas de Vigía, no del juego.</p></details></section>;
}

function LineaMotivo({ m }: { m: Motivo }) {
  return <div class={`motivo uso-${m.uso}`}><Icono n={m.icono} t={20} c={`c-${m.icono}`} /><div class="motivo-t"><div class="fila" style="gap:8px"><b>{m.que}</b><span class="num suave">{m.antes} ▸ <b class={m.bueno ? 'bien' : 'mal'}>{m.despues}</b></span>{m.dano ? <span class={`peq ${m.dano > 0 ? 'bien' : 'mal'}`}>{conSigno(m.dano)} de daño</span> : null}{m.uso === 'nada' && <span class="peq suave">{m.bueno ? 'apenas te sirve' : 'no la echarás en falta'}</span>}</div>
    <p class="peq suave">{m.porque}</p>
    {m.con.length > 0 && <div class="enlaces">{m.con.map(c => <span key={c.tipo + c.nombre} class={c.tipo === 'guia' ? 'guia' : ''} data-info={`${DE[c.tipo][0]}: ${c.nombre}|${c.detalle}`}><Icono n={DE[c.tipo][1]} t={14} /> {c.nombre}</span>)}</div>}</div></div>;
}
/** Vista sencilla: la letra, lo más importante y con qué se combina. El botón abre todo lo demás. */
export function PorQue({ ctx, r, o, x }: { ctx: Contexto; r: Ranura; o: Objeto; x: Evaluacion }) {
  const [todo, setTodo] = useState(false), gana = x.motivos.filter(m => m.bueno), pierde = x.motivos.filter(m => !m.bueno), corta = <T,>(xs: T[], n: number) => todo ? xs : xs.slice(0, n);
  const faltan = x.motivos.length - corta(gana, 3).length - corta(pierde, 2).length;
  return <div class="pila" style="gap:10px"><div class="fila nota"><Letra n={x.nivel} duda={x.incompleta} t={38} /><span class="hueco">{x.frase}</span></div>
    {x.bloqueos.map(b => <Aviso mal key={b}>{b}</Aviso>)}
    {gana.length > 0 && <div><h4 class="peq suave">Qué ganas y con qué se combina</h4>{corta(gana, 3).map(m => <LineaMotivo key={m.clave} m={m} />)}</div>}
    {pierde.length > 0 && <div><h4 class="peq suave">Qué pierdes</h4>{corta(pierde, 2).map(m => <LineaMotivo key={m.clave} m={m} />)}</div>}
    {x.ganas.length > 0 && <p class="peq info">Además trae estos efectos, que no sé medir: {corta(x.ganas, 2).join(' · ')}{!todo && x.ganas.length > 2 ? ` y ${x.ganas.length - 2} más` : ''}</p>}
    {x.pierdes.length > 0 && <p class="peq medio">Dejas de tener estos efectos, que no sé medir: {corta(x.pierdes, 2).join(' · ')}{!todo && x.pierdes.length > 2 ? ` y ${x.pierdes.length - 2} más` : ''}</p>}
    {x.sinDatos.map(s => <p class="peq suave" key={s}>{s}</p>)}
    <div><button aria-expanded={todo} onClick={() => setTodo(!todo)}>{todo ? 'Ver solo lo principal' : `Ver el detalle completo${faltan > 0 ? ` (${faltan} cambios más)` : ''}`}</button></div>
    {todo && <Tabla ctx={ctx} r={r} o={o} />}</div>;
}
export function Tabla({ ctx, r, o }: { ctx: Contexto; r: Ranura; o: Objeto | null }) {
  const gs = useMemo(() => tabla(ctx.p, r, o, DATOS), [ctx.p, r, o]), v = (n: number, u: string) => `${es(n)}${u === '%' ? ' %' : u}`;
  return <table class="tabla-est"><thead><tr><th>Estadística</th><th class="n">{o ? 'Ahora' : 'Tienes'}</th>{o && <><th class="n">Con el cambio</th><th class="n">Diferencia</th></>}</tr></thead>
    {gs.map(g => <tbody key={g.nombre}><tr><th class="suave" colSpan={o ? 4 : 2}>{g.nombre}</th></tr>{g.filas.map(f => { const d = redondear(f.despues - f.antes, 2); return <tr key={f.clave} class={o && !d ? 'igual' : ''}><td><Icono n={f.icono} t={16} c={`c-${f.icono}`} /> {f.que}</td><td class="n">{v(f.antes, f.u)}</td>{o && <><td class="n">{v(f.despues, f.u)}</td><td class={`n ${d > 0 ? 'bien' : d < 0 ? 'mal' : 'suave'}`}>{d ? `${d > 0 ? '▲ +' : '▼ −'}${v(Math.abs(d), f.u)}` : 'igual'}</td></>}</tr>; })}</tbody>)}</table>;
}
