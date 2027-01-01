// Modo alijo: lees un objeto por pulsación y la app los ordena por lo que ayudan a tu build.
import { useMemo, useState } from 'preact/hooks';
import { NOMBRE_RANURA, quitarObjeto, RANURAS, ranurasPara } from '../nucleo/personaje.ts';
import { mejorHueco, NIVELES } from '../nucleo/recomendar.ts';
import { Aviso, Nombre, type Contexto } from './comunes.tsx';
import { DATOS } from './datos.ts';
import { Icono, Letra, Mini, Tecla, Titulo } from './visual.tsx';

export function Alijo({ ctx, leer }: { ctx: Contexto; leer(t: string): void }) {
  const { p, etapa, alijo } = ctx, [donde, setDonde] = useState(''), [solo, setSolo] = useState(false);
  const todos = useMemo(() => { const puesto = new Set(RANURAS.map(r => p.equipo[r])); return Object.values(p.objetos).filter(o => !puesto.has(o.id) && ranurasPara(o.clase).length).map(o => ({ o, x: mejorHueco(p, etapa, o, DATOS) })).sort((a, b) => (b.x?.nota.puntos ?? -999) - (a.x?.nota.puntos ?? -999)); }, [p, etapa]);
  const sitios = [...new Set(todos.map(x => x.o.donde).filter(x => x != null))].sort(), util = (x: typeof todos[number]) => !!x.x && x.x.nota.nivel !== 'D';
  const ver = todos.filter(x => (!donde || x.o.donde === donde) && (!solo || util(x)));
  return <>
    <section class="pila"><Titulo i="alijo" sub="GGG no deja leer el alijo de PoE 2 entero. Aquí pasas los objetos uno a uno, con una pulsación cada uno.">Mi alijo</Titulo>
      <div class={`modo-alijo ${alijo.activo ? 'activo' : ''}`}><div class="fila"><button class={alijo.activo ? '' : 'fuerte'} aria-pressed={alijo.activo} onClick={() => ctx.ponerAlijo({ activo: !alijo.activo, ...(alijo.activo ? {} : { leidos: 0, ultimo: null }) })}>{alijo.activo ? 'Terminar' : 'Empezar a leer'}</button>
        <label class="marca">Pestaña <input value={alijo.pestana} placeholder="Opcional" onInput={e => ctx.ponerAlijo({ pestana: e.currentTarget.value })} /></label>{alijo.activo && <b class="naranja">{alijo.leidos} leídos</b>}</div>
        {alijo.activo && <><ol class="pasos"><li><Icono n="precision" t={24} /><span>Pon el cursor sobre el objeto</span></li><li><Tecla>Ctrl+C</Tecla><span>Cópialo</span></li><li><Tecla>{ctx.estado.ajustes.teclas.valorar}</Tecla><span>Queda guardado. Pasa al siguiente</span></li></ol>
          <div class="fila"><button onClick={async () => leer(await window.vigia.leerPortapapeles())}>Guardar lo último copiado</button><span role="status">{alijo.ultimo ?? 'El panel sobre el juego te enseña la letra de cada uno.'}</span></div></>}</div></section>
    <section class="pila"><div class="fila"><h2 class="hueco">{todos.length} objetos guardados, {todos.filter(util).length} te sirven</h2>
      {sitios.length > 1 && <select aria-label="Dónde está" value={donde} onChange={e => setDonde(e.currentTarget.value)}><option value="">En todas partes</option>{sitios.map(s => <option key={s} value={s}>{s}</option>)}</select>}
      <label class="marca"><input type="checkbox" checked={solo} onChange={e => setSolo(e.currentTarget.checked)} /> Solo los que me sirven</label></div>
      <p class="peq suave">La letra compara cada objeto con lo que llevas ahora en ese hueco. {NIVELES[0]} es lo mejor. Si cambias una pieza, las letras se recalculan.</p>
      {!ver.length && <Aviso>{todos.length ? 'Nada con ese filtro.' : 'Todavía no has leído ninguno.'}</Aviso>}
      <div class="lista-alijo">{ver.map(({ o, x }) => <div key={o.id}>{x ? <Letra n={x.nota.nivel} duda={x.nota.incompleta} t={34} /> : <span class="letra l-nada" style="width:34px;height:34px" aria-label="Sin nota">·</span>}
        <button class="obj-alijo" onClick={() => ctx.probar({ objeto: o, equipo: null, titulo: o.nombre })}><Mini o={o} img={ctx.img} t={42} /><span><Nombre o={o} /><span class="peq suave">{x ? `${NOMBRE_RANURA[x.ranura]}. ${x.nota.bloqueos[0] ?? x.nota.frase}` : o.clase === 'flask' || o.clase === 'charm' ? 'Todavía no sé puntuar frascos ni viales.' : 'No es el tipo de arma que usa tu build.'}</span>{o.donde && <span class="peq suave">{o.donde}</span>}</span></button>
        <button aria-label={`Quitar ${o.nombre}`} data-info="Quitar|Ya no lo tienes. Solo lo borra de esta lista." onClick={() => ctx.personaje(q => quitarObjeto(q, o.id), `${o.nombre} quitado de la lista.`)}>✕</button></div>)}</div></section>
  </>;
}
