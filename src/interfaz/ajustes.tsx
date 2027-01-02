import { MARCA } from '../marca.ts';
import { useState } from 'preact/hooks';
import { CATEGORIAS, FUENTES, REGLAS } from '../nucleo/reglas.ts';
import { TECLAS, type Ajustes as TAjustes, type Teclas } from '../nucleo/estado.ts';
import type { DatosDelDia } from '../principal/contrato.ts';
import { cuando } from './datos.ts';
import type { Contexto } from './comunes.tsx';
import { Privacidad } from './permisos.tsx';
import { Icono, ICONO_CATEGORIA, Tecla, Titulo } from './visual.tsx';

const NOMBRE: Record<keyof Teclas, [string, string]> = {
  valorar: ['¿Me sirve?', 'Con el ratón encima del objeto. Otra vez sobre el mismo lo quita.'], mercado: ['Su mercado', 'Precio si se conoce y qué se va a buscar. Otra vez lo quita.'],
  web: ['Abrir esa búsqueda en el navegador', 'Busca el último objeto que has leído.'], guardar: ['Guardarlo en tu alijo', 'En la pestaña que hayas escrito en Mi alijo.'],
  siguiente: ['Lo siguiente que te conviene', 'Otra vez lo quita.'], quitar: ['Quitar todos los paneles', ''], mover: ['Mover los paneles', 'Salen los dos. Arrástralos y vuelve a pulsarla, o pulsa «Dejar aquí».'],
};
const PANELES = [['objeto', 'Objeto leído'], ['siguiente', 'Lo siguiente']] as const;
function combinacion(e: KeyboardEvent): string | null {
  const m = [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift'].filter(Boolean);
  const k = /^F\d{1,2}$/.test(e.code) ? e.code : /^Key[A-Z]$/.test(e.code) ? e.code.slice(3) : /^Digit\d$/.test(e.code) ? e.code.slice(5) : ['Insert', 'Home', 'End', 'PageUp', 'PageDown'].includes(e.code) ? e.code : null;
  // Una letra o un número solos dejarían de funcionar en el juego.
  return !k || (!m.length && k.length === 1) ? null : [...m, k].join('+');
}
export function Ajustes({ ctx, version, datos }: { ctx: Contexto; version: string; datos: DatosDelDia | null }) {
  const { estado, p } = ctx, a = estado.ajustes, [oye, setOye] = useState<keyof Teclas | null>(null), [donde, setDonde] = useState<string | null>(null);
  const poner = (x: Partial<TAjustes>, m?: string) => ctx.cambiar(e => ({ ...e, ajustes: { ...e.ajustes, ...x } }), m);
  const mover = (i: number, d: number) => { const o = [...a.reglas.orden], [x] = o.splice(i, 1); o.splice(i + d, 0, x!); poner({ reglas: { ...a.reglas, orden: o } }); };
  return <>
    <Privacidad ctx={ctx} poner={poner} />
    <section class="pila"><Titulo i="teclado" sub={`${ctx.copia ? 'Pon el ratón encima del objeto y pulsa una sola vez: la app lo copia y lo lee.' : 'Copia el objeto con Ctrl+Alt+C y luego pulsa la tecla.'} Mientras ${MARCA} está abierta, los demás programas no reciben estas teclas.`}>Teclas</Titulo>
      <table><tbody>{(Object.keys(NOMBRE) as (keyof Teclas)[]).map(k => <tr key={k}><td>{NOMBRE[k][0]}<div class="suave peq">{NOMBRE[k][1]}</div></td><td class="n"><button onClick={() => setOye(k)} onBlur={() => setOye(null)} onKeyDown={e => { if (oye !== k || e.key === 'Tab') return; e.preventDefault(); if (e.key === 'Escape') { setOye(null); return; } const c = combinacion(e); if (c && !Object.entries(a.teclas).some(([o, t]) => o !== k && t === c)) { poner({ teclas: { ...a.teclas, [k]: c } }); setOye(null); } }}>{oye === k ? 'Pulsa la nueva tecla…' : <Tecla>{a.teclas[k]}</Tecla>}</button></td></tr>)}</tbody></table>
      <div><button class="enlace" onClick={() => poner({ teclas: { ...TECLAS } })}>Volver a las teclas de siempre, de F5 a F10</button></div></section>
    <section class="pila"><Titulo i="panel" sub="Son dos: el objeto que lees y lo siguiente que te conviene. Usa el juego en ventana sin bordes. Los clics los atraviesan, salvo mientras los mueves.">Paneles sobre el juego</Titulo>
      <div class="fila">{PANELES.map(([k, n]) => <label key={k} class="marca"><input type="checkbox" checked={a.paneles[k].visible} onChange={e => window.poeta.panel(k, e.currentTarget.checked)} /> {n}</label>)}<button onClick={() => window.poeta.recolocarPaneles()}>Devolverlos a su sitio</button></div>
      <div class="fila"><label class="marca">Quitar el objeto solo <select value={a.segundos} onChange={e => poner({ segundos: Number(e.currentTarget.value) })}>{[0, 10, 20, 30, 60].map(s => <option key={s} value={s}>{s ? `a los ${s} segundos` : `nunca, hasta pulsar ${a.teclas.quitar}`}</option>)}</select></label>
        <label class="marca">Opacidad <input type="range" min="40" max="100" value={a.opacidad * 100} onChange={e => poner({ opacidad: Number(e.currentTarget.value) / 100 })} /></label></div></section>
    <section class="pila"><Titulo i="orden" sub="Va de arriba abajo. Cámbialo si no estás de acuerdo.">Cómo ordena las mejoras</Titulo>
      <table><tbody>{a.reglas.orden.map((c, i) => <tr key={c}><td><Icono n={ICONO_CATEGORIA[c]} t={20} c="naranja" /> {i + 1}. {CATEGORIAS[c].nombre}<div class="suave peq">{CATEGORIAS[c].porque}</div></td><td class="n"><button aria-label={`Subir ${CATEGORIAS[c].nombre}`} disabled={i === 0} onClick={() => mover(i, -1)}>▲</button> <button aria-label={`Bajar ${CATEGORIAS[c].nombre}`} disabled={i === 4} onClick={() => mover(i, 1)}>▼</button></td></tr>)}</tbody></table>
      <div class="fila"><label class="marca">Primer objetivo de resistencia <input type="number" min="0" max="90" value={a.reglas.resistenciaPrimerPaso} onChange={e => poner({ reglas: { ...a.reglas, resistenciaPrimerPaso: Number(e.currentTarget.value) || 0 } })} /> %</label>
        <label class="marca">Objetivo final <input type="number" min="0" max="90" value={a.reglas.resistenciaObjetivo} onChange={e => poner({ reglas: { ...a.reglas, resistenciaObjetivo: Number(e.currentTarget.value) || 0 } })} /> %</label>
        <button class="enlace" onClick={() => poner({ reglas: structuredClone(REGLAS) })}>Valores iniciales</button></div>
      <p class="suave peq">Fuentes: <button class="enlace" onClick={() => window.poeta.abrirEnlace(FUENTES.penalizacion)}>resistencias por acto</button> y <button class="enlace" onClick={() => window.poeta.abrirEnlace(FUENTES.espiritu)}>coste de espíritu</button>, guías de la versión 1.0 del 13 de diciembre de 2026.</p></section>
    <section class="pila"><Titulo i="disco" sub={`Se guardan solo en este ordenador. ${MARCA} no los envía a internet.`}>Tus datos</Titulo>
      {datos?.precios && <p class={cuando(datos.precios.fecha).viejo ? 'medio' : 'suave'}>Precios del {cuando(datos.precios.fecha).texto}{cuando(datos.precios.fecha).viejo && '. Tienen más de dos días'}.{datos.fallo && a.permisos.precios && ' No se pudo actualizar todo: uso lo último guardado.'}</p>}
      <div class="fila"><button onClick={async () => setDonde(await window.poeta.exportar(`${p.nombre}.poeta.json`, JSON.stringify(p, null, 1)))}>Guardar una copia del personaje</button>{donde && <span class="bien">Guardado en {donde}</span>}</div>
      <div class="fila"><button onClick={() => ctx.personaje(q => ({ ...q, equipo: { ...q.original.equipo }, equipoPanel: { ...q.original.equipo }, panel: { ...q.original.panel } }), 'Equipo y panel del día de la importación.')}>Volver al equipo importado</button>
        {estado.etapas.length > 0 && <button onClick={() => ctx.cambiar(e => ({ ...e, etapas: [], etapaId: null }), 'Build quitada.')}>Quitar la build</button>}</div>
      {ctx.etapa?.enlace && <p>Build de {ctx.etapa.autor || 'autor desconocido'}: <button class="enlace" onClick={() => window.poeta.abrirEnlace(ctx.etapa!.enlace!)}>{new URL(ctx.etapa.enlace).hostname}</button></p>}
      <p class="suave peq">{MARCA} {version}</p></section>
  </>;
}
