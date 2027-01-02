import { MARCA } from '../marca.ts';
import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { ESTADISTICAS, redondear } from '../nucleo/modificadores.ts';
import type { PuentePanel, VistaPanel } from '../principal/contrato.ts';
import { COLOR_FALLO, ICONO_FALLO } from './colores.ts';
import { Icono, iconoClave, Letra } from './visual.tsx';

declare global { interface Window { vigiaPanel: PuentePanel } }
const n = (x: number) => String(redondear(x)).replace('.', ',');
function Panel() {
  const [v, setV] = useState<VistaPanel | null>(null);
  useEffect(() => { window.vigiaPanel.alPintar(setV); window.vigiaPanel.listo(); }, []);
  if (!v) return null;
  const r = v.veredicto;
  return <div class={`sobre ${v.movible ? 'mover' : ''}`} style={{ opacity: v.opacidad }}>
    {v.movible && <div class="peq medio">Arrástrame. Pulsa {v.teclas.mover} para dejarme aquí.</div>}
    {r ? <>
      <div class="suave peq">{r.nombre}</div><div class={`fallo ${COLOR_FALLO[r.v.fallo]}`}>{ICONO_FALLO[r.v.fallo]} {r.v.titulo}</div>
      {r.nota && <div class="fila"><Letra n={r.nota.nivel} /><span class="peq">{r.nota.frase}</span></div>}
      {r.v.razones.slice(0, 2).map(x => <div key={x}>{x}</div>)}
      {r.v.cambios.length > 0 && <table><tbody>{r.v.cambios.slice(0, 5).map(c => <tr key={c.clave}><td><Icono n={iconoClave(c.clave)} t={16} c={`c-${iconoClave(c.clave)}`} /> {ESTADISTICAS[c.clave].es}</td><td class="n">{n(c.antes)} → <span class={c.despues > c.antes ? 'bien' : 'mal'}>{c.despues > c.antes ? '▲' : '▼'} {n(c.despues)}{ESTADISTICAS[c.clave].u}</span></td></tr>)}</tbody></table>}
    </> : v.accion ? <><div class="naranja peq"><Icono n="mejoras" t={16} /> Lo siguiente</div><strong>{v.accion.titulo}</strong><div class="suave">{v.accion.corto}</div></> : <div class="suave">Abre {MARCA} e importa tu personaje.</div>}
  </div>;
}
render(<Panel />, document.getElementById('raiz')!);
