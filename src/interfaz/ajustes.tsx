import { MARCA } from '../marca.ts';
import { useState } from 'preact/hooks';
import { CATEGORIAS, FUENTES, REGLAS } from '../nucleo/reglas.ts';
import { TECLAS, type Ajustes as TAjustes, type Teclas } from '../nucleo/estado.ts';
import type { DatosDelDia } from '../principal/contrato.ts';
import { cuando } from './datos.ts';
import type { Contexto } from './comunes.tsx';
import { Icono, ICONO_CATEGORIA, Tecla, Titulo } from './visual.tsx';

const NOMBRE: Record<keyof Teclas, [string, string]> = { valorar: ['Valorar el objeto copiado', 'Lee el portapapeles una sola vez, al pulsarla.'], panel: ['Mostrar u ocultar el panel', ''], mover: ['Mover el panel', 'Púlsala, arrastra el panel y vuelve a pulsarla.'] };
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
    <section class="pila"><Titulo i="teclado" sub="Funcionan mientras juegas. El juego no recibe la tecla que elijas, así que usa una que no necesites.">Teclas</Titulo>
      <table><tbody>{(['valorar', 'panel', 'mover'] as const).map(k => <tr key={k}><td>{NOMBRE[k][0]}<div class="suave peq">{NOMBRE[k][1]}</div></td><td class="n"><button onClick={() => setOye(k)} onBlur={() => setOye(null)} onKeyDown={e => { if (oye !== k || e.key === 'Tab') return; e.preventDefault(); if (e.key === 'Escape') { setOye(null); return; } const c = combinacion(e); if (c && !Object.entries(a.teclas).some(([o, t]) => o !== k && t === c)) { poner({ teclas: { ...a.teclas, [k]: c } }); setOye(null); } }}>{oye === k ? 'Pulsa la nueva tecla…' : <Tecla>{a.teclas[k]}</Tecla>}</button></td></tr>)}</tbody></table>
      <div><button class="enlace" onClick={() => poner({ teclas: { ...TECLAS } })}>Volver a F6, F7 y F8</button></div></section>
    <section class="pila"><Titulo i="panel" sub="Usa el juego en ventana sin bordes. Los clics atraviesan el panel, salvo mientras lo mueves.">Panel sobre el juego</Titulo>
      <div class="fila"><label class="marca">El resultado se ve durante <input type="number" min="3" max="60" value={a.segundos} onChange={e => poner({ segundos: Math.min(60, Math.max(3, Number(e.currentTarget.value) || 12)) })} /> segundos</label>
        <label class="marca">Opacidad <input type="range" min="40" max="100" value={a.opacidad * 100} onChange={e => poner({ opacidad: Number(e.currentTarget.value) / 100 })} /></label></div></section>
    <section class="pila"><Titulo i="orden" sub="Va de arriba abajo. Cámbialo si no estás de acuerdo.">Cómo ordena las mejoras</Titulo>
      <table><tbody>{a.reglas.orden.map((c, i) => <tr key={c}><td><Icono n={ICONO_CATEGORIA[c]} t={20} c="naranja" /> {i + 1}. {CATEGORIAS[c].nombre}<div class="suave peq">{CATEGORIAS[c].porque}</div></td><td class="n"><button aria-label={`Subir ${CATEGORIAS[c].nombre}`} disabled={i === 0} onClick={() => mover(i, -1)}>▲</button> <button aria-label={`Bajar ${CATEGORIAS[c].nombre}`} disabled={i === 4} onClick={() => mover(i, 1)}>▼</button></td></tr>)}</tbody></table>
      <div class="fila"><label class="marca">Primer objetivo de resistencia <input type="number" min="0" max="90" value={a.reglas.resistenciaPrimerPaso} onChange={e => poner({ reglas: { ...a.reglas, resistenciaPrimerPaso: Number(e.currentTarget.value) || 0 } })} /> %</label>
        <label class="marca">Objetivo final <input type="number" min="0" max="90" value={a.reglas.resistenciaObjetivo} onChange={e => poner({ reglas: { ...a.reglas, resistenciaObjetivo: Number(e.currentTarget.value) || 0 } })} /> %</label>
        <button class="enlace" onClick={() => poner({ reglas: structuredClone(REGLAS) })}>Valores iniciales</button></div>
      <p class="suave peq">Fuentes: <button class="enlace" onClick={() => window.vigia.abrirEnlace(FUENTES.penalizacion)}>resistencias por acto</button> y <button class="enlace" onClick={() => window.vigia.abrirEnlace(FUENTES.espiritu)}>coste de espíritu</button>, guías de la versión 1.0 del 13 de diciembre de 2026.</p></section>
    <section class="pila"><Titulo i="guia" sub={`Al abrirse, ${MARCA} baja dos archivos públicos de su página de GitHub. No envía nada tuyo.`}>Precios, recomendaciones e imágenes</Titulo>
      <label class="marca"><input type="checkbox" checked={a.datosDiarios} onChange={e => poner({ datosDiarios: e.currentTarget.checked })} /> Actualizar al abrir {MARCA}</label>
      {datos?.precios && <p class={cuando(datos.precios.fecha).viejo ? 'medio' : 'suave'}>Precios del {cuando(datos.precios.fecha).texto}{cuando(datos.precios.fecha).viejo && '. Tienen más de dos días'}.</p>}
      {datos?.fallo && a.datosDiarios && <p class="medio">No se pudo actualizar todo. Uso lo último guardado.</p>}
      <label class="marca"><input type="checkbox" checked={a.imagenes} onChange={e => poner({ imagenes: e.currentTarget.checked })} /> Usar las imágenes originales de los objetos</label>
      <p class="peq suave">Las baja de repoe-fork.github.io según las ves y las guarda en tu ordenador. Si lo apagas, verás las miniaturas de tu perfil y los dibujos de la app.</p></section>
    <section class="pila"><Titulo i="disco" sub={`Se guardan solo en este ordenador. ${MARCA} no los envía a internet.`}>Tus datos</Titulo>
      <div class="fila"><button onClick={async () => setDonde(await window.vigia.exportar(`${p.nombre}.vigia.json`, JSON.stringify(p, null, 1)))}>Guardar una copia del personaje</button>{donde && <span class="bien">Guardado en {donde}</span>}</div>
      <div class="fila"><button onClick={() => ctx.personaje(q => ({ ...q, equipo: { ...q.original.equipo }, equipoPanel: { ...q.original.equipo }, panel: { ...q.original.panel } }), 'Equipo y panel del día de la importación.')}>Volver al equipo importado</button>
        {estado.etapas.length > 0 && <button onClick={() => ctx.cambiar(e => ({ ...e, etapas: [], etapaId: null }), 'Build quitada.')}>Quitar la build</button>}</div>
      {ctx.etapa?.enlace && <p>Build de {ctx.etapa.autor || 'autor desconocido'}: <button class="enlace" onClick={() => window.vigia.abrirEnlace(ctx.etapa!.enlace!)}>{new URL(ctx.etapa.enlace).hostname}</button></p>}
      <p class="suave peq">{MARCA} {version}</p></section>
  </>;
}
