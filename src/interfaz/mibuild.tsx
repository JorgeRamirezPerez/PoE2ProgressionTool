import { useMemo, useState } from 'preact/hooks';
import { compararEquipo, type EstadoLinea } from '../nucleo/comparar.ts';
import { mejoras, motivoCategoria, type Mejora } from '../nucleo/mejoras.ts';
import { NOMBRE_RANURA, RANURAS } from '../nucleo/personaje.ts';
import { CATEGORIAS } from '../nucleo/reglas.ts';
import { Antes, Aviso, Nombre, type Contexto } from './comunes.tsx';
import { Gemas } from './gemas.tsx';
import { Arbol } from './arbol.tsx';

type Sub = 'equipo' | 'gemas' | 'arbol';
let ultima: Sub = 'equipo';
const SIGNO: Record<EstadoLinea, [string, string, string]> = { cumple: ['✓', 'bien', 'Cumple'], parcial: ['◐', 'medio', 'A medias'], falta: ['✕', 'mal', 'Falta'], 'sin-leer': ['?', 'suave', 'La app no sabe compararla'] };

export function MiBuild({ ctx, importar }: { ctx: Contexto; importar(): void }) {
  const [sub, setSub] = useState<Sub>(ultima);
  const { estado, etapa } = ctx;
  if (!etapa) return <div class="inicio"><h1>Falta la build</h1><p>Importa los archivos .build de la guía. Puedes elegir todas las etapas a la vez; la app usará la de tu nivel.</p><div><button class="fuerte" onClick={importar}>Importar la build</button></div></div>;
  const elegir = (s: Sub) => { ultima = s; setSub(s); };
  return <>
    <div class="sub">
      {([['equipo', 'Equipo'], ['gemas', 'Gemas y habilidades'], ['arbol', 'Árbol']] as const).map(([id, n]) => <button key={id} aria-current={sub === id ? 'page' : undefined} onClick={() => elegir(id)}>{n}</button>)}
      <span class="hueco" />
      <label class="fila peq suave">Etapa de la guía
        <select value={estado.etapaId ?? ''} onChange={e => { const v = e.currentTarget.value; ctx.cambiar(x => ({ ...x, etapaId: v || null })); }}>
          <option value="">La de mi nivel</option>{estado.etapas.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}
        </select></label>
    </div>
    {sub === 'equipo' ? <Equipo ctx={ctx} /> : sub === 'gemas' ? <Gemas ctx={ctx} /> : <Arbol ctx={ctx} />}
  </>;
}

function Equipo({ ctx }: { ctx: Contexto }) {
  const { p, etapa, estado } = ctx;
  const todas = useMemo(() => mejoras(p, etapa, estado.ajustes.reglas), [p, etapa, estado.ajustes.reglas]);
  const filas = useMemo(() => etapa ? compararEquipo(p, etapa) : [], [p, etapa]);
  const [sel, setSel] = useState<string | null>(null), [ver, setVer] = useState(false);
  const ficha = todas.find(m => m.id === sel) ?? null;
  return <>
    <section class="pila">
      <div class="fila"><h2 class="hueco">{todas.length ? 'Tus tres mejoras más importantes' : 'No hay mejoras pendientes en esta etapa'}</h2>{todas.length > 3 && <button onClick={() => setVer(!ver)}>{ver ? 'Ver solo tres' : `Ver las ${todas.length}`}</button>}</div>
      <div class="tres">{(ver ? todas : todas.slice(0, 3)).map((m, i) => <button key={m.id} class="mejora" aria-pressed={sel === m.id} onClick={() => setSel(sel === m.id ? null : m.id)}>
        <span class="orden">{i + 1}. {CATEGORIAS[m.categoria].nombre}</span><strong>{m.titulo}</strong><span class="suave">{m.corto}</span></button>)}</div>
      {ficha && <Ficha m={ficha} ctx={ctx} />}
    </section>
    <section>
      <h2>Pieza a pieza</h2>
      <p class="suave">A la izquierda, lo que llevas. A la derecha, lo que pide la guía. Sus cifras son un ideal: sirven de dirección, no de mínimo.</p>
      <div>{filas.map(f => <article class="pieza" key={f.ranura}>
        <div><div class="suave peq">{NOMBRE_RANURA[f.ranura]}</div>
          <h3>{f.tuya ? <Nombre o={f.tuya} /> : 'Vacío'}</h3>
          {f.tuya?.base && f.tuya.base !== f.tuya.nombre && <div class="suave peq">{f.tuya.base}</div>}
          {f.dps && <div class="peq">{String(f.dps.tuyo).replace('.', ',')} DPS físico</div>}</div>
        <div class="pila" style="gap:6px"><div class="suave">{f.resumen}. Guía: {f.guia.unico ?? f.guia.base}{f.aunNo ? `, desde el nivel ${f.guia.nivelMin}` : ''}</div>
          {f.lineas.length > 0 && <table><tbody>{f.lineas.map(l => { const [s, c, t] = SIGNO[l.estado]; return <tr key={l.texto}><td><span class={`signo ${c}`} title={t} aria-label={t}>{s}</span><span title={l.texto}>{l.etiqueta}</span></td><td class="n" style="width:130px">{l.estado === 'sin-leer' ? '' : l.tuyo}</td><td class="n suave" style="width:150px">{l.pide && `pide ${l.pide}`}</td></tr>; })}</tbody></table>}
          {f.guia.notas.map(n => <p class="peq suave" key={n}>Nota del autor: {n}</p>)}</div>
      </article>)}</div>
      {RANURAS.some(r => p.equipo[r] && !filas.some(f => f.ranura === r)) && <p class="suave peq">La guía no pide nada para: {RANURAS.filter(r => p.equipo[r] && !filas.some(f => f.ranura === r)).map(r => NOMBRE_RANURA[r].toLowerCase()).join(', ')}.</p>}
    </section>
    {(etapa!.avisos.length > 0 || p.avisos.length > 0) && <details><summary>Notas de la importación ({etapa!.avisos.length + p.avisos.length})</summary><ul>{[...p.avisos, ...etapa!.avisos].map(a => <li key={a}>{a}</li>)}</ul></details>}
  </>;
}

function Ficha({ m, ctx }: { m: Mejora; ctx: Contexto }) {
  return <div class="ficha">
    <h2>{m.titulo}</h2>
    <div class="cols">
      <dl><dt>Por qué te ayuda</dt><dd>{m.porque} <span class="suave">{motivoCategoria(m.categoria)}</span></dd><dt>Dónde se consigue</dt><dd>{m.donde}</dd><dt>Cuándo</dt><dd>{m.cuando}</dd>
        {m.buscar.length > 0 && <><dt>Para buscar en el mercado, en inglés</dt><dd>{m.buscar.join(' · ')}</dd></>}</dl>
      <div class="pila">{m.cuidado.map(c => <Aviso key={c}>{c}</Aviso>)}{m.cuanto.length > 0 && <Antes filas={m.cuanto} />}</div>
    </div>
    {m.equipo && <div class="fila"><button class="fuerte" onClick={() => ctx.probar({ equipo: m.equipo, objeto: null, titulo: m.titulo })}>Probar el cambio</button></div>}
  </div>;
}
