// El valor publicado de un objeto, con su tendencia. Es una estimación de poe.ninja, no la oferta más barata.
import type { Valor } from '../nucleo/mercado.ts';

const SENTIDO = { sube: ['▲', 'bien', 'Sube'], baja: ['▼', 'mal', 'Baja'], estable: ['▸', 'suave', 'Estable'] } as const;
function Linea({ xs }: { xs: number[] }) {
  const min = Math.min(...xs), alto = Math.max(...xs) - min || 1;
  return <svg class="tendencia" viewBox="0 0 90 26" width="90" height="26" aria-hidden="true"><polyline fill="none" stroke="currentColor" stroke-width="2" points={xs.map((x, i) => `${(2 + 86 * i / (xs.length - 1)).toFixed(1)},${(23 - 20 * (x - min) / alto).toFixed(1)}`).join(' ')} /></svg>;
}
export function ElValor({ v }: { v: Valor }) {
  const t = v.tendencia, [signo, color, nombre] = SENTIDO[t?.sentido ?? 'estable'];
  return <div class="valor"><div class="fila"><b class="naranja num">{v.texto}</b>{t && <span class={`fila ${color}`}><Linea xs={t.serie} /><span class="peq">{signo} {nombre}{t.sentido !== 'estable' && ` un ${Math.abs(Math.round(t.cambio))} %`}</span></span>}</div>
    <div class="suave peq">Estimación y variación reciente según poe.ninja, del {v.fecha.slice(0, 10).split('-').reverse().join('/')}{v.anuncios !== null && `. ${v.anuncios} anuncios`}.</div></div>;
}
