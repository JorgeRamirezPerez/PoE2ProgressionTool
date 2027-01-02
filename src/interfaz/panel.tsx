// Los dos recuadros sobre el juego. Cada ventana enseña uno, según su dirección: el objeto leído o lo siguiente.
import { MARCA } from '../marca.ts';
import { render } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { ESTADISTICAS, redondear } from '../nucleo/modificadores.ts';
import type { EnMercado, Leido, PuentePanel, VistaPanel } from '../principal/contrato.ts';
import { COLOR_FALLO, ICONO_FALLO } from './colores.ts';
import { ElValor } from './valor.tsx';
import { Icono, iconoClave, Letra, Tecla } from './visual.tsx';

declare global { interface Window { poetaPanel: PuentePanel } }
const QUE = new URLSearchParams(location.search).get('que');
const n = (x: number) => String(redondear(x)).replace('.', ',');

const Objeto = ({ r }: { r: Leido }) => <>
  <div class={`fallo ${COLOR_FALLO[r.v.fallo]}`}>{ICONO_FALLO[r.v.fallo]} {r.v.titulo}</div>
  {r.nota && <div class="fila"><Letra n={r.nota.nivel} /><span class="peq">{r.nota.frase}</span></div>}
  {r.v.razones.slice(0, 2).map(x => <div key={x}>{x}</div>)}
  {r.v.cambios.length > 0 && <table><tbody>{r.v.cambios.slice(0, 6).map(c => <tr key={c.clave}><td><Icono n={iconoClave(c.clave)} t={16} c={`c-${iconoClave(c.clave)}`} /> {ESTADISTICAS[c.clave].en}</td><td class="n">{n(c.antes)} a <span class={c.despues > c.antes ? 'bien' : 'mal'}>{c.despues > c.antes ? '▲' : '▼'} {n(c.despues)}{ESTADISTICAS[c.clave].u}</span></td></tr>)}</tbody></table>}
</>;
const Mercado = ({ m, tecla }: { m: EnMercado; tecla: string }) => <>
  {m.valor ? <ElValor v={m.valor} /> : <div class="suave peq">{m.busca ? 'Sin precio publicado: mira los parecidos en el mercado.' : 'No tengo su precio.'}</div>}
  {m.pide.length > 0 && <><div class="suave peq">{m.bastan && m.bastan < m.pide.length ? `Buscaré parecidos con ${m.bastan} de estas` : 'Buscaré parecidos con esto'}</div>{m.pide.map(x => <div key={x} class="peq">{x}</div>)}</>}
  {m.sinBuscar.length > 0 && <div class="suave peq">No sé buscar: {m.sinBuscar.join(' · ')}</div>}
  {m.busca && <div><Tecla>{tecla.replace('Shift', 'Mayús')}</Tecla> lo abre en el navegador.</div>}
</>;

function Panel() {
  const [v, setV] = useState<VistaPanel | null>(null), caja = useRef<HTMLDivElement>(null);
  useEffect(() => { window.poetaPanel.alPintar(setV); window.poetaPanel.listo(); }, []);
  // La ventana mide lo que su contenido: lo que sobra taparía el juego y lo que falta no se vería.
  useLayoutEffect(() => { const c = caja.current; if (!c) return; const o = new ResizeObserver(() => window.poetaPanel.alto(c.offsetHeight + 12)); o.observe(c); return () => o.disconnect(); }, [v !== null]);
  if (!v) return null;
  const objeto = QUE === 'objeto', x = objeto ? v.aviso ? { nombre: v.aviso.titulo, hora: v.aviso.hora } : v.mercado ?? v.leido : null, coge = (f: 'coge' | 'mueve' | 'suelta') => { if (v.movible) window.poetaPanel.arrastrar(f); };
  return <div ref={caja} class={`sobre ${v.movible ? 'mover' : ''}`} style={{ opacity: v.movible ? 1 : v.opacidad }}
    onPointerDown={e => { if ((e.target as Element).closest('button')) return; e.currentTarget.setPointerCapture(e.pointerId); coge('coge'); }} onPointerMove={e => { if (e.buttons & 1) coge('mueve'); }} onPointerUp={() => coge('suelta')}>
    {v.movible && <div class="mover-a"><b>Arrástrame</b><button onClick={() => window.poetaPanel.dejar()}>Dejar aquí</button></div>}
    <div class="sobre-t"><span class="naranja peq"><Icono n={objeto ? v.aviso ? 'alijo' : v.mercado ? 'moneda' : 'probar' : 'mejoras'} t={16} /> {objeto ? v.aviso ? 'Alijo' : v.mercado ? 'Mercado' : '¿Me sirve?' : 'Lo siguiente'}</span>{x && <span class="suave peq">{x.hora}</span>}</div>
    {objeto ? <>{x && <strong class={v.aviso?.bien ? 'bien' : ''}>{x.nombre}</strong>}
      {v.aviso ? <div>{v.aviso.texto}</div> : v.mercado ? <Mercado m={v.mercado} tecla={v.teclas.web} /> : v.leido ? <>{v.leido.base && !v.leido.nombre.includes(v.leido.base) && <div class="suave peq">{v.leido.base}</div>}<Objeto r={v.leido} /></>
        : <div>Ratón encima de un objeto{v.copia ? ' y ' : <>, <Tecla>Ctrl+Alt+C</Tecla> y luego </>}<Tecla>{v.teclas.valorar}</Tecla>.</div>}</>
      : v.accion ? <><strong>{v.accion.titulo}</strong><div class="suave">{v.accion.corto}</div></> : <div class="suave">Abre {MARCA} e importa tu personaje.</div>}
  </div>;
}
render(<Panel />, document.getElementById('raiz')!);
