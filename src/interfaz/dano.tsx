// De dónde sale tu daño: armas, piezas, pasivas y crítico, con lo que aporta cada cosa.
import { useMemo, useState } from 'preact/hooks';
import { analizar, COMO_EL_JUEGO, habilidadPrincipal, SITUACIONES, TIPOS, type Aporte, type Opciones, type Situacion, type TipoDano } from '../nucleo/dano.ts';
import { redondear } from '../nucleo/modificadores.ts';
import { NOMBRE_RANURA } from '../nucleo/personaje.ts';
import { traducir } from '../nucleo/traducir.ts';
import { Aviso, type Contexto } from './comunes.tsx';
import { ARBOL, HABILIDADES } from './datos.ts';
import { Gema, Icono, Mini, Titulo } from './visual.tsx';

const es = (n: number, d = 0) => redondear(n, d).toLocaleString('es', { useGrouping: 'always' } as Intl.NumberFormatOptions);
const TIPO: Record<TipoDano, string> = { fisico: 'Físico', fuego: 'Fuego', hielo: 'Hielo', rayo: 'Rayo', caos: 'Caos' };
const Medida = ({ v, max, c, children }: { v: number; max: number; c: string; children: preact.ComponentChildren }) => <div class="medida"><div>{children}</div><span class="barra"><i class={`f-${c}`} style={{ width: `${Math.max(0, Math.min(100, 100 * v / (max || 1)))}%` }} /></span></div>;

export function Dano({ ctx }: { ctx: Contexto }) {
  const { p, img, gema } = ctx;
  const lista = p.habilidades.filter(h => typeof analizar(p, h.nombre, ARBOL, HABILIDADES) !== 'string');
  const [hab, setHab] = useState(habilidadPrincipal(p) ?? ''), [op, setOp] = useState<Opciones>(COMO_EL_JUEGO);
  const d = useMemo(() => analizar(p, hab, ARBOL, HABILIDADES, op), [p, hab, op]);
  const elegir = <div class="habs-dano">{lista.map(h => <button key={h.nombre} aria-pressed={h.nombre === hab} onClick={() => setHab(h.nombre)}><Gema n={h.nombre} src={gema(h.nombre)} t={34} /><span>{h.nombre}</span></button>)}</div>;
  const cab = <Titulo i="dano" sub="Cada número sale de tus armas, tus piezas y tus pasivas. Elige una habilidad para desmontarla.">De dónde sale tu daño</Titulo>;
  if (typeof d === 'string') return <section class="pila">{cab}{elegir}<Aviso>{d === 'sin-arma' ? 'Necesito las cifras de tus armas. Pégalas desde Mi personaje.' : lista.length ? 'Elige una de estas habilidades. Las que no usan el daño del arma todavía no sé calcularlas.' : 'Anota tus habilidades y su nivel para calcular su daño.'}</Aviso></section>;
  const { calculo: c } = d, u = c.porUso ? 'por uso' : 'DPS', k = d.factor ?? 1, comoJuego = op.set === 1 && op.situaciones.join() === 'vida';
  const activos = d.aportes.filter(a => a.activa), apagados = d.aportes.filter(a => !a.activa), max = Math.max(1, ...activos.map(a => a.pct));
  const tipos = TIPOS.map(t => ({ t, v: c.golpes.reduce((a, g) => a + g.porTipo[t], 0) / c.golpes.length })).filter(x => x.v > 0), suma = tipos.reduce((a, x) => a + x.v, 0);
  const dosSets = p.equipo.w3 !== p.equipo.w1 || p.equipo.w4 !== p.equipo.w2 || Object.values(p.pasivas).some(s => s > 0);
  const alternar = (s: Situacion) => setOp(o => ({ ...o, situaciones: o.situaciones.includes(s) ? o.situaciones.filter(x => x !== s) : [...o.situaciones, s] }));
  return <>
    <section class="pila">{cab}{elegir}
      <div class="dano-total"><div><span class="suave">{comoJuego ? 'Lo que deberías ver en el juego' : 'En esta situación'}</span><strong>{es(c.total * k)}</strong><span>{u}</span></div>
        <dl><div><dt>Calculado con tus datos</dt><dd>{es(c.total)}</dd></div>{d.medido ? <><div><dt>Medido en el juego el {d.medido.fecha.split('-').reverse().join('/')}</dt><dd>{es(d.medido.dps)}</dd></div>
          <div><dt>Diferencia sin identificar</dt><dd class={Math.abs(k - 1) < 0.03 ? 'bien' : 'medio'}>{k >= 1 ? '+' : '−'}{es(Math.abs(100 * (k - 1)), 1)} %</dd></div></> : <div><dt>Sin medir todavía</dt><dd><button class="enlace" onClick={() => ctx.ir('numeros')}>Anotar lo que marca el juego</button></dd></div>}</dl>
        <p class="peq suave">{d.medido ? Math.abs(k - 1) < 0.03 ? 'El cálculo coincide con el juego.' : 'Seguramente son tus gemas de soporte: aún no sé cuáles llevas. La app aplica esa misma diferencia al comparar piezas.' : 'Sin una medición no sé qué añaden tus soportes.'}</p></div>
      <div class="fila situaciones"><span class="suave">Situación:</span>{(Object.entries(SITUACIONES) as [Situacion, string][]).map(([s, n]) => <label class="marca peq" key={s}><input type="checkbox" checked={op.situaciones.includes(s)} onChange={() => alternar(s)} /> {n}</label>)}
        {dosSets && ([1, 2] as const).map(s => <button key={s} aria-pressed={op.set === s} onClick={() => setOp(o => ({ ...o, set: s }))}>Set {s === 1 ? 'I' : 'II'}</button>)}</div>
    </section>
    <div class="dano-cols">
      <section class="pila"><Titulo i="dagas" sub={c.golpes.length > 1 ? 'El daño que se enseña es la media de tus dos armas.' : undefined}>Tus armas</Titulo>
        {c.golpes.map(g => <div class="arma-d" key={g.mano.ranura}><Mini o={g.mano.objeto} img={img} t={54} /><div class="hueco"><span class="peq suave">{NOMBRE_RANURA[g.mano.ranura]}</span><h3 class={`rareza-${g.mano.objeto.rareza}`}>{g.mano.objeto.nombre}</h3></div><div class="num" style="text-align:right"><b>{es(g.medio)}</b><br /><span class="suave peq">por golpe</span></div>
          <ol class="cuenta">{[
            ['daga', 'Daño base del arma', es(TIPOS.reduce((a, t) => a + (g.mano.base[t] ?? 0), 0), 1)], ['fisico', 'Con el daño añadido de tus piezas', es(TIPOS.reduce((a, t) => a + g.plano[t], 0), 1)],
            ['gema', `La habilidad a nivel ${c.nivel} usa el`, `${es(100 * g.multiplicador)} %`], ['dano', 'Aumento de daño físico', `+${es(g.aumento.fisico)} %`],
            ['critico', `Crítico el ${es(g.critico, 1)} % de las veces, con`, `+${es(g.bono)} % de daño`]].map(([i, t, v]) => <li key={t}><Icono n={i!} t={16} /><span>{t}</span><b>{v}</b></li>)}</ol></div>)}
        {!c.porUso && <p><Icono n="velocidad" t={18} /> Atacas <b>{es(c.velocidad, 2)}</b> veces por segundo. Tus armas dan {es(c.velocidadBase, 2)}.</p>}</section>
      <section class="pila"><Titulo i="fisico">Tipo de daño</Titulo><div class="medidas">{tipos.map(x => <Medida key={x.t} v={x.v} max={suma} c={x.t}><span><Icono n={x.t} t={17} c={`c-${x.t}`} /> {TIPO[x.t]}</span><b>{es(100 * x.v / suma)} %</b></Medida>)}</div>
        <Titulo i="mejoras" sub="Cuánto subiría tu daño si consiguieras esto.">Qué te renta más ahora</Titulo><div class="medidas">{d.pruebas.map(x => <Medida key={x.nombre} v={x.pct} max={d.pruebas[0]!.pct} c="bien"><span><Icono n={x.icono} t={17} /> {x.nombre}</span><b class="bien">+{es(x.pct, 1)} %</b></Medida>)}</div></section>
    </div>
    <section class="pila"><Titulo i="numeros" sub="Lo que sube tu daño cada propiedad. Como se multiplican entre sí, los porcentajes no suman 100.">Qué aporta cada cosa</Titulo>
      <div class="dano-cols">{(['pieza', 'pasiva'] as const).map(g => <div class="pila" key={g} style="gap:10px"><h3 class="grupo">{g === 'pieza' ? 'Tus piezas' : 'Tus pasivas'} <span class="suave peq">sin ellas perderías el {es(d.grupos[g])} % del daño</span></h3><div class="medidas">{juntar(activos.filter(a => a.fuente.grupo === g)).map(x => <Medida key={x.clave} v={x.pct} max={max} c={g === 'pieza' ? 'naranja' : 'guia'}><span><span class="peq suave">{x.nombre}{x.n > 1 ? ` ×${x.n}` : ''}</span><br />{x.texto}</span><b>+{es(x.pct, 1)} %</b></Medida>)}{!activos.some(a => a.fuente.grupo === g) && <p class="suave">{g === 'pasiva' ? 'Marca tus pasivas en Árbol.' : 'Ninguna.'}</p>}</div></div>)}</div>
      {apagados.length > 0 && <details><summary>Ahora mismo no cuentan ({apagados.length})</summary><ul>{juntar(apagados).map(x => <li key={x.clave}>{x.nombre}{x.n > 1 ? ` ×${x.n}` : ''}: {x.texto}</li>)}</ul><p class="peq suave">Dependen de la situación o del tipo de habilidad. Cambia la situación arriba para verlas.</p></details>}
      {d.sinContar.length > 0 && <details><summary>Lo que no sé contar ({d.sinContar.length})</summary><ul>{d.sinContar.map(x => <li key={x.origen + x.texto}>{x.origen}: {traducir(x.texto) ?? x.texto}</li>)}</ul></details>}
      <p class="peq suave">Reglas y multiplicadores de Path of Building para PoE 2 (MIT). No incluye venenos, sangrados, sombras ni efectos temporales, y cada medición se compara con la vida al máximo.</p></section>
  </>;
}
/** Une las fuentes idénticas, como cuatro pasivas menores iguales. */
function juntar(as: Aporte[]): { clave: string; nombre: string; texto: string; pct: number; n: number }[] {
  const m = new Map<string, { clave: string; nombre: string; texto: string; pct: number; n: number }>();
  for (const a of as) { const f = a.fuente, clave = f.nombre + f.texto, x = m.get(clave); if (x) { x.n++; x.pct += a.pct; } else m.set(clave, { clave, nombre: f.nombre, texto: f.grupo === 'pasiva' ? traducir(f.texto) ?? f.texto : f.texto, pct: a.pct, n: 1 }); }
  return [...m.values()].sort((a, b) => b.pct - a.pct);
}
