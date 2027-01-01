import { useMemo, useState } from 'preact/hooks';
import { calcular, CLAVES_PANEL, medir, type ClavePanel, type Panel } from '../nucleo/personaje.ts';
import { ESTADISTICAS } from '../nucleo/modificadores.ts';
import { explicar } from '../nucleo/explicar.ts';
import { hoy, type Contexto } from './comunes.tsx';
import { Barra, Icono, iconoClave, Titulo } from './visual.tsx';
import { iconoEstadistica, MARCAS } from './personaje.tsx';

export function Numeros({ ctx }: { ctx: Contexto }) {
  const { p, estado } = ctx, xs = useMemo(() => explicar(p, estado.ajustes.reglas), [p, estado.ajustes.reglas]);
  return <><section class="pila"><Titulo i="numeros" sub="Calculado con tu último panel medido y lo que llevas puesto.">Qué significa cada número</Titulo>
    <div class="expl">{xs.map(x => { const [s, c, t] = MARCAS[x.estado], i = iconoEstadistica(x.clave), res = 'fclx'.includes(x.clave); return <article key={x.clave}><div class="fila"><Icono n={i} t={30} c={`c-${i}`} /><h3 class="hueco">{x.titulo}</h3><span class={`num ${c === 'suave' ? '' : c}`} style="font-size:18px">{s && <span aria-label={t} title={t}>{s} </span>}{x.valor}</span></div>{res && <Barra v={parseFloat(x.valor.replace(',', '.'))} max={estado.ajustes.reglas.resistenciaObjetivo} marca={estado.ajustes.reglas.resistenciaPrimerPaso} c={i} />}<p>{x.lectura}</p><p class="suave peq">{x.quees}</p></article>; })}</div></section>
    <Medir ctx={ctx} /></>;
}
function Medir({ ctx }: { ctx: Contexto }) {
  const { p } = ctx, t = calcular(p);
  const [v, setV] = useState<Partial<Record<ClavePanel, string>>>({}), [dps, setDps] = useState(''), [hab, setHab] = useState(p.mediciones.at(-1)?.habilidad ?? ''), [nivel, setNivel] = useState('');
  const guardar = () => {
    const panel = Object.fromEntries(CLAVES_PANEL.map(k => { const n = v[k]?.trim() ? Number(v[k]) : NaN; return [k, Number.isFinite(n) ? n : t[k]]; })) as Panel;
    ctx.personaje(q => ({ ...medir(q, panel, hab.trim(), dps.trim() ? Number(dps) || null : null, '', hoy()), nivel: Math.min(100, Math.max(1, Number(nivel) || q.nivel)) }), 'Medición guardada.');
    setV({}); setDps(''); setNivel('');
  };
  const dif = (a: Panel, b: Panel) => CLAVES_PANEL.filter(k => a[k] !== b[k]).map(k => `${ESTADISTICAS[k].es}: ${a[k]} (calculaba ${b[k]})`).join(' · ');
  return <section class="pila"><Titulo i="probar" sub="En gris ves lo que calcula la app. Escribe solo lo que sea distinto en tu panel del juego y la app partirá de esas cifras.">Anota lo que marca el juego</Titulo>
    <div class="campos">{CLAVES_PANEL.map(k => <label key={k}><span><Icono n={iconoClave(k)} t={16} c={`c-${iconoClave(k)}`} /> {ESTADISTICAS[k].es}</span><input type="number" placeholder={String(t[k])} value={v[k] ?? ''} onInput={e => { const x = e.currentTarget.value; setV(s => ({ ...s, [k]: x })); }} /></label>)}
      <label>Nivel<input type="number" min="1" max="100" placeholder={String(p.nivel)} value={nivel} onInput={e => setNivel(e.currentTarget.value)} /></label>
      <label>Habilidad medida<input value={hab} onInput={e => setHab(e.currentTarget.value)} /></label><label>Su DPS en el juego<input type="number" value={dps} onInput={e => setDps(e.currentTarget.value)} /></label></div>
    <div><button class="fuerte" onClick={guardar}>Guardar medición</button></div>
    {p.mediciones.length > 0 && <table><thead><tr><th>Fecha</th><th>Habilidad</th><th style="text-align:right">DPS medido</th><th>Diferencias con el cálculo</th></tr></thead><tbody>{p.mediciones.toReversed().map((m, i) => <tr key={i}><td>{m.fecha}</td><td>{m.habilidad || '—'}</td><td class="n">{m.dps?.toLocaleString('es') ?? '—'}</td><td class="suave">{dif(m.panel, m.calculado) || 'Ninguna'}</td></tr>)}</tbody></table>}
  </section>;
}
