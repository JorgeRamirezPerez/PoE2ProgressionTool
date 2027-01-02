// Los dos recuadros sobre el juego. Cada ventana enseña uno, según su dirección: el objeto leído o lo siguiente.
import { MARCA } from '../marca.ts';
import { render } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { ESTADISTICAS, redondear } from '../nucleo/modificadores.ts';
import type { EnMercado, Leido, PuentePanel, VistaPanel } from '../principal/contrato.ts';
import { COLOR_FALLO, ICONO_FALLO } from './colores.ts';
import { Icono, iconoClave, Letra, Tecla } from './visual.tsx';

declare global { interface Window { vigiaPanel: PuentePanel } }
const QUE = new URLSearchParams(location.search).get('que');
const n = (x: number) => String(redondear(x)).replace('.', ',');

const Objeto = ({ r }: { r: Leido }) => <>
  <div class={`fallo ${COLOR_FALLO[r.v.fallo]}`}>{ICONO_FALLO[r.v.fallo]} {r.v.titulo}</div>
  {r.nota && <div class="fila"><Letra n={r.nota.nivel} /><span class="peq">{r.nota.frase}</span></div>}
  {r.v.razones.slice(0, 2).map(x => <div key={x}>{x}</div>)}
  {r.v.cambios.length > 0 && <table><tbody>{r.v.cambios.slice(0, 6).map(c => <tr key={c.clave}><td><Icono n={iconoClave(c.clave)} t={16} c={`c-${iconoClave(c.clave)}`} /> {ESTADISTICAS[c.clave].en}</td><td class="n">{n(c.antes)} a <span class={c.despues > c.antes ? 'bien' : 'mal'}>{c.despues > c.antes ? '▲' : '▼'} {n(c.despues)}{ESTADISTICAS[c.clave].u}</span></td></tr>)}</tbody></table>}
</>;
const Mercado = ({ m, tecla }: { m: EnMercado; tecla: string }) => m.fallo ? <div>{m.fallo}</div> : <>
  {m.precio && <div><b class="naranja">{m.precio.texto}</b> <span class="suave peq">precio guardado el {m.precio.fecha.slice(0, 10).split('-').reverse().join('/')}</span></div>}
  {m.pide.length > 0 && <><div class="suave peq">{m.bastan && m.bastan < m.pide.length ? `Buscaré una con ${m.bastan} de estas, o mejor` : 'Buscaré una con esto, o mejor'}</div>{m.pide.map(x => <div key={x} class="peq">{x}</div>)}</>}
  {!m.precio && <div class="suave peq">Los precios los verás en la web oficial.</div>}
  <div>Pulsa <Tecla>{tecla}</Tecla> otra vez para abrirlo en el mercado.</div>
</>;

function Panel() {
  const [v, setV] = useState<VistaPanel | null>(null), caja = useRef<HTMLDivElement>(null);
  useEffect(() => { window.vigiaPanel.alPintar(setV); window.vigiaPanel.listo(); }, []);
  // La ventana mide lo que su contenido: lo que sobra taparía el juego y lo que falta no se vería.
  useLayoutEffect(() => { const c = caja.current; if (!c) return; const o = new ResizeObserver(() => window.vigiaPanel.alto(c.offsetHeight + 12)); o.observe(c); return () => o.disconnect(); }, [v !== null]);
  if (!v) return null;
  const objeto = QUE === 'objeto', x = objeto ? v.mercado ?? v.leido : null, coge = (f: 'coge' | 'mueve' | 'suelta') => { if (v.movible) window.vigiaPanel.arrastrar(f); };
  return <div ref={caja} class={`sobre ${v.movible ? 'mover' : ''}`} style={{ opacity: v.movible ? 1 : v.opacidad }}
    onPointerDown={e => { if ((e.target as Element).closest('button')) return; e.currentTarget.setPointerCapture(e.pointerId); coge('coge'); }} onPointerMove={e => { if (e.buttons & 1) coge('mueve'); }} onPointerUp={() => coge('suelta')}>
    {v.movible && <div class="mover-a"><b>Arrástrame</b><button onClick={() => window.vigiaPanel.dejar()}>Dejar aquí</button></div>}
    <div class="sobre-t"><span class="naranja peq"><Icono n={objeto ? v.mercado ? 'moneda' : 'probar' : 'mejoras'} t={16} /> {objeto ? v.mercado ? 'Mercado' : 'Objeto leído' : 'Lo siguiente'}</span>{x && <span class="suave peq">{x.hora}</span>}</div>
    {objeto ? <>{x && <strong>{x.nombre}</strong>}
      {v.mercado ? <Mercado m={v.mercado} tecla={v.teclas.mercado} /> : v.leido ? <>{v.leido.base && !v.leido.nombre.includes(v.leido.base) && <div class="suave peq">{v.leido.base}</div>}<Objeto r={v.leido} /></>
        : <div>Ratón sobre un objeto, <Tecla>Ctrl+Alt+C</Tecla> y luego <Tecla>{v.teclas.valorar}</Tecla>.</div>}</>
      : v.accion ? <><strong>{v.accion.titulo}</strong><div class="suave">{v.accion.corto}</div></> : <div class="suave">Abre {MARCA} e importa tu personaje.</div>}
  </div>;
}
render(<Panel />, document.getElementById('raiz')!);
