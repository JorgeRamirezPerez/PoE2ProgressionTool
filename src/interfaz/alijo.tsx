// Modo alijo: lees un objeto por pulsación y la app los ordena por lo que ayudan a tu build.
import { useMemo, useState } from 'preact/hooks';
import { NOMBRE_RANURA, quitarObjeto, RANURAS, ranurasPara } from '../nucleo/personaje.ts';
import { mejorHueco } from '../nucleo/tiers.ts';
import { Aviso, Nombre, type Contexto } from './comunes.tsx';
import { Regla } from './niveles.tsx';
import { DATOS } from './datos.ts';
import { Icono, Letra, Mini, Tecla, Titulo } from './visual.tsx';

export function Alijo({ ctx, leer }: { ctx: Contexto; leer(t: string): void }) {
  const { p, etapa, alijo } = ctx, [donde, setDonde] = useState(''), [solo, setSolo] = useState(false);
  const todos = useMemo(() => { const puesto = new Set(RANURAS.map(r => p.equipo[r])); return Object.values(p.objetos).filter(o => !puesto.has(o.id) && ranurasPara(o.clase).length).map(o => ({ o, x: mejorHueco(p, etapa, o, DATOS) })).sort((a, b) => Number(b.x?.mejora ?? false) - Number(a.x?.mejora ?? false) || (b.x?.x.pct ?? -1) - (a.x?.x.pct ?? -1)); }, [p, etapa]);
  const sitios = [...new Set(todos.map(x => x.o.donde).filter(x => x != null))].sort(), util = (x: typeof todos[number]) => !!x.x?.mejora;
  const ver = todos.filter(x => (!donde || x.o.donde === donde) && (!solo || util(x)));
  return <>
    <section class="pila"><Titulo i="alijo" sub="GGG no deja leer el alijo de PoE 2 entero. Aquí pasas los objetos uno a uno, con una pulsación cada uno.">Mi alijo</Titulo>
      <div class={`modo-alijo ${alijo.activo ? 'activo' : ''}`}><div class="fila"><button class={alijo.activo ? '' : 'fuerte'} aria-pressed={alijo.activo} onClick={() => ctx.ponerAlijo({ activo: !alijo.activo, ...(alijo.activo ? {} : { leidos: 0, ultimo: null }) })}>{alijo.activo ? 'Terminar' : 'Empezar a leer'}</button>
        <label class="marca">Pestaña <input value={alijo.pestana} placeholder="Opcional" onInput={e => ctx.ponerAlijo({ pestana: e.currentTarget.value })} /></label>{alijo.activo && <b class="naranja">{alijo.leidos} leídos</b>}</div>
        {alijo.activo && <><ol class="pasos"><li><Icono n="precision" t={24} /><span>Pon el cursor sobre el objeto</span></li><li><Tecla>Ctrl+C</Tecla><span>Cópialo</span></li><li><Tecla>{ctx.estado.ajustes.teclas.valorar}</Tecla><span>Queda guardado. Pasa al siguiente</span></li></ol>
          <div class="fila"><button onClick={async () => leer(await window.vigia.leerPortapapeles())}>Guardar lo último copiado</button><span role="status">{alijo.ultimo ?? 'El panel sobre el juego te enseña la letra de cada uno.'}</span></div></>}</div></section>
    <section class="pila"><div class="fila"><h2 class="hueco">{todos.length} objetos guardados, {todos.filter(util).length} mejoran lo que llevas</h2>
      {sitios.length > 1 && <select aria-label="Dónde está" value={donde} onChange={e => setDonde(e.currentTarget.value)}><option value="">En todas partes</option>{sitios.map(s => <option key={s} value={s}>{s}</option>)}</select>}
      <label class="marca"><input type="checkbox" checked={solo} onChange={e => setSolo(e.currentTarget.checked)} /> Solo los que mejoran lo que llevo</label></div>
      <Regla />
      {!ver.length && <Aviso>{todos.length ? 'Nada con ese filtro.' : 'Todavía no has leído ninguno.'}</Aviso>}
      <div class="lista-alijo">{ver.map(({ o, x }) => <div key={o.id}><Letra n={x?.x.nivel ?? null} duda={!!x?.x.dudas.length} t={34} />
        <button class="obj-alijo" onClick={() => ctx.probar({ objeto: o, equipo: null, titulo: o.nombre })}><Mini o={o} img={ctx.img} t={42} /><span><Nombre o={o} /><span class="peq suave">{x ? <>{NOMBRE_RANURA[x.ranura]}. {x.x.pct == null ? 'No es la que pide la guía.' : <>Da el {x.x.pct} % del BIS{x.mia?.pct != null && ` y la tuya, el ${x.mia.pct} %`}.</>} {x.x.falta.length > 0 ? <span class="medio">Te falta {x.x.falta.join(' y ')}.</span> : x.mejora && <span class="bien">Mejora lo que llevas.</span>}</> : (o.req.lvl ?? 0) > p.nivel ? `Pide nivel ${o.req.lvl}.` : 'No es el tipo de arma que usa tu build.'}</span>{o.donde && <span class="peq suave">{o.donde}</span>}</span></button>
        <button aria-label={`Quitar ${o.nombre}`} data-info="Quitar|Ya no lo tienes. Solo lo borra de esta lista." onClick={() => ctx.personaje(q => quitarObjeto(q, o.id), `${o.nombre} quitado de la lista.`)}>✕</button></div>)}</div></section>
  </>;
}
