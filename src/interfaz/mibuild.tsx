import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { compararEquipo } from '../nucleo/comparar.ts';
import { mejoras, motivoCategoria, type Mejora } from '../nucleo/mejoras.ts';
import { NOMBRE_RANURA, RANURAS } from '../nucleo/personaje.ts';
import { CATEGORIAS } from '../nucleo/reglas.ts';
import { Antes, Aviso, LineasGuia, Nombre, type Contexto } from './comunes.tsx';
import { Icono, ICONO_CATEGORIA, Mini, Titulo } from './visual.tsx';
import { Gemas } from './gemas.tsx';
import { Arbol } from './arbol.tsx';

const CABECERA = { mejoras: ['mejoras', 'Qué mejorar'], gemas: ['gemas', 'Gemas y habilidades'], arbol: ['arbol', 'Árbol de pasivas'] } as const;
export function MiBuild({ ctx, sub, importar }: { ctx: Contexto; sub: 'mejoras' | 'gemas' | 'arbol'; importar(): void }) {
  const { estado, etapa } = ctx;
  if (!etapa) return <div class="inicio"><h1>Falta la build</h1><p>Importa los archivos .build de la guía. Puedes elegir todas las etapas a la vez; la app usará la de tu nivel.</p><div><button class="fuerte" onClick={importar}>Importar la build</button></div></div>;
  return <>
    <div class="fila"><div class="hueco"><Titulo i={CABECERA[sub][0]}>{CABECERA[sub][1]}</Titulo></div>
      <label class="fila peq guia" data-info="Etapa de la guía|La guía cambia según tu nivel. La app elige sola la que te toca; cámbiala si quieres mirar otra."><Icono n="guia" t={18} />Etapa de la guía
        <select value={estado.etapaId ?? ''} onChange={e => { const v = e.currentTarget.value; ctx.cambiar(x => ({ ...x, etapaId: v || null })); }}>
          <option value="">La de mi nivel</option>{estado.etapas.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}
        </select></label></div>
    {sub === 'mejoras' ? <Equipo ctx={ctx} /> : sub === 'gemas' ? <Gemas ctx={ctx} /> : <Arbol ctx={ctx} />}
  </>;
}

function Equipo({ ctx }: { ctx: Contexto }) {
  const { p, etapa, estado, img, mejora: sel, verMejora: setSel } = ctx;
  const todas = useMemo(() => mejoras(p, etapa, estado.ajustes.reglas), [p, etapa, estado.ajustes.reglas]);
  const filas = useMemo(() => etapa ? compararEquipo(p, etapa) : [], [p, etapa]);
  const [ver, setVer] = useState(false), ficha = todas.find(m => m.id === sel) ?? null;
  return <>
    <section class="pila">
      <div class="fila"><h3 class="hueco">{todas.length ? 'Tus tres mejoras más importantes' : 'No hay mejoras pendientes en esta etapa'}</h3>{todas.length > 3 && <button onClick={() => setVer(!ver)}>{ver ? 'Ver solo tres' : `Ver las ${todas.length}`}</button>}</div>
      <div class="tres">{(ver ? todas : todas.slice(0, 3)).map((m, i) => <button key={m.id} class="mejora" aria-pressed={sel === m.id} onClick={() => setSel(sel === m.id ? null : m.id)}>
        <span class="sello"><Icono n={ICONO_CATEGORIA[m.categoria]} t={24} /></span><span class="pila" style="gap:3px"><span class="orden">{i + 1}. {CATEGORIAS[m.categoria].nombre}</span><strong>{m.titulo}</strong><span class="suave">{m.corto}</span></span></button>)}</div>
      {ficha && <Ficha m={ficha} ctx={ctx} key={ficha.id} />}
    </section>
    <section class="pila">
      <Titulo i="pechera" sub="Cada barra es lo que tienes sobre lo que pide la guía. Sus cifras son un ideal: sirven de dirección, no de mínimo.">Pieza a pieza</Titulo>
      <div class="piezas">{filas.map(f => <article class="pieza" key={f.ranura}>
        <div class="fila" style="flex-wrap:nowrap"><Mini o={f.tuya} ranura={f.ranura} img={img} t={64} />
          <div><div class="suave peq">{NOMBRE_RANURA[f.ranura]}</div><h3>{f.tuya ? <Nombre o={f.tuya} /> : 'Vacío'}</h3>
            <div class="guia peq"><Icono n="guia" t={14} /> {f.guia.unico ?? f.guia.base}{f.aunNo ? `, desde el nivel ${f.guia.nivelMin}` : ''}</div></div></div>
        {f.lineas.length > 0 ? <LineasGuia f={f} /> : <p class="suave">{f.resumen}.</p>}
        {f.guia.notas.map(n => <p class="peq suave" key={n}>Nota del autor: {n}</p>)}
      </article>)}</div>
      {RANURAS.some(r => p.equipo[r] && !filas.some(f => f.ranura === r)) && <p class="suave peq">La guía no pide nada para: {RANURAS.filter(r => p.equipo[r] && !filas.some(f => f.ranura === r)).map(r => NOMBRE_RANURA[r].toLowerCase()).join(', ')}.</p>}
    </section>
    {(etapa!.avisos.length > 0 || p.avisos.length > 0) && <details><summary>Notas de la importación ({etapa!.avisos.length + p.avisos.length})</summary><ul>{[...p.avisos, ...etapa!.avisos].map(a => <li key={a}>{a}</li>)}</ul></details>}
  </>;
}

function Ficha({ m, ctx }: { m: Mejora; ctx: Contexto }) {
  const caja = useRef<HTMLDivElement>(null), { p, img } = ctx;
  useEffect(() => { caja.current?.scrollIntoView({ block: 'nearest' }); }, []);
  const cambian = m.equipo ? RANURAS.filter(r => m.equipo![r] !== p.equipo[r]) : [];
  return <div class="ficha" ref={caja}>
    <h2>{m.titulo}</h2>
    {cambian.length > 0 && <div class="trueques">{cambian.map(r => <div key={r}><Mini o={p.objetos[p.equipo[r] ?? ''] ?? null} ranura={r} img={img} t={58} /><span class="naranja">▶</span><Mini o={p.objetos[m.equipo![r] ?? ''] ?? null} ranura={r} img={img} t={58} /><span class="suave peq">{NOMBRE_RANURA[r]}</span></div>)}</div>}
    <div class="cols">
      <dl class="razones"><dt><Icono n="aviso" /> Por qué te ayuda</dt><dd>{m.porque} <span class="suave">{motivoCategoria(m.categoria)}</span></dd><dt><Icono n="alijo" /> Dónde se consigue</dt><dd>{m.donde}</dd><dt><Icono n="reloj" /> Cuándo</dt><dd>{m.cuando}</dd>
        {m.buscar.length > 0 && <><dt><Icono n="moneda" /> Para buscar en el mercado, en inglés</dt><dd>{m.buscar.join(' · ')}</dd></>}</dl>
      <div class="pila">{m.cuanto.length > 0 && <Antes filas={m.cuanto} />}{m.cuidado.map(c => <Aviso key={c}>{c}</Aviso>)}</div>
    </div>
    {m.equipo && <div class="fila"><button class="fuerte" onClick={() => ctx.probar({ equipo: m.equipo, objeto: null, titulo: m.titulo })}>Probar el cambio</button></div>}
  </div>;
}
