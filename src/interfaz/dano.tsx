// De dónde sale tu daño: cada golpe paso a paso y lo que ponen tus pasivas y tus piezas.
import { useMemo, useState } from 'preact/hooks';
import { analizar, COMO_EL_JUEGO, conoceSoporte, estimar, habilidadPrincipal, TIPOS, type Aporte, type Efecto, type Golpe, type Opciones, type Situacion, type TipoDano } from '../nucleo/dano.ts';
import { redondear } from '../nucleo/modificadores.ts';
import { NOMBRE_RANURA, RANURAS } from '../nucleo/personaje.ts';
import { Aviso, type Contexto } from './comunes.tsx';
import { ARBOL, HABILIDADES } from './datos.ts';
import { Barra, Gema, Icono, iconoTexto, Mini } from './visual.tsx';

const es = (n: number, d = 0) => redondear(n, d).toLocaleString('es', { useGrouping: 'always' } as Intl.NumberFormatOptions);
const TIPO: Record<TipoDano, string> = { fisico: 'físico', fuego: 'fuego', hielo: 'hielo', rayo: 'rayo', caos: 'caos' };
const suma = (x: Partial<Record<TipoDano, number>>) => TIPOS.reduce((a, t) => a + (x[t] ?? 0), 0);
const MOMENTO: Record<Exclude<Situacion, 'vida'>, [string, string, string]> = { emboscada: ['Al emboscar', 'manto', 'guia'], alerta: ['Enemigos en alerta máxima', 'precision', 'naranja'], unico: ['Contra un enemigo único', 'matar', 'naranja'], vidabaja: ['Con poca vida', 'vida', 'mal'] };

export function Dano({ ctx }: { ctx: Contexto }) {
  const { p, img, gema } = ctx, [hab, setHab] = useState(habilidadPrincipal(p) ?? ''), [op, setOp] = useState<Opciones>(COMO_EL_JUEGO), [todas, setTodas] = useState(false);
  const lista = useMemo(() => p.habilidades.flatMap(h => { const v = estimar(p, p.equipo, h.nombre, ARBOL, HABILIDADES, op); return v == null ? [] : [{ n: h.nombre, v }]; }).sort((a, b) => b.v - a.v), [p, op]);
  const d = useMemo(() => analizar(p, hab, ARBOL, HABILIDADES, op), [p, hab, op]), conVida = op.situaciones.includes('vida');
  const sinVida = useMemo(() => estimar(p, p.equipo, hab, ARBOL, HABILIDADES, { ...op, situaciones: op.situaciones.filter(s => s !== 'vida') }), [p, hab, op]);
  const poner = (s: Situacion, si: boolean) => setOp(o => ({ ...o, situaciones: [...o.situaciones.filter(x => x !== s), ...(si ? [s] : [])] }));
  const dosSets = p.equipo.w3 !== p.equipo.w1 || p.equipo.w4 !== p.equipo.w2 || Object.values(p.pasivas).some(s => s > 0);
  const cab = <header class="quien"><div><span class="suave">{p.nombre}, nivel {p.nivel}</span><h1>De dónde sale tu daño</h1></div><span class="hueco" />
    {dosSets && <div><span class="peq suave">Armas</span><div class="interruptor" role="group" aria-label="Armas">{([1, 2] as const).map(s => <button key={s} aria-pressed={op.set === s} onClick={() => setOp(o => ({ ...o, set: s }))}>Set {s === 1 ? 'I' : 'II'}</button>)}</div></div>}
    <div><span class="peq suave">Con la vida</span><div class="interruptor" role="group" aria-label="Con la vida"><button aria-pressed={conVida} onClick={() => poner('vida', true)}>Llena</button><button aria-pressed={!conVida} onClick={() => poner('vida', false)}>A medias</button></div></div></header>;
  const elegir = lista.length > 0 && <div class="tira">{lista.map(h => <button key={h.n} aria-pressed={h.n === hab} onClick={() => setHab(h.n)}><Gema n={h.n} src={gema(h.n)} t={42} /><span class="peq">{h.n}</span><b>{es(h.v)}</b></button>)}</div>;
  if (typeof d === 'string') return <>{cab}{elegir}<Aviso>{d === 'sin-arma' ? 'Necesito las cifras de tus armas. Pégalas desde Mi personaje.' : lista.length ? 'Elige una de estas habilidades. Las que no usan el daño del arma todavía no sé calcularlas.' : 'Anota tus habilidades y su nivel para calcular su daño.'}</Aviso></>;
  const { calculo: c } = d, k = d.factor ?? 1, comoJuego = op.set === 1 && op.situaciones.join() === 'vida', total = c.total * k, activos = d.aportes.filter(a => a.activa);
  const pasivas = juntar(activos.filter(a => a.fuente.grupo === 'pasiva'), a => a.fuente.nombre), piezas = juntar(activos.filter(a => a.fuente.grupo === 'pieza'), a => a.fuente.id.split('/')[0]!);
  const armas = op.set === 1 ? ['w1', 'w2'] : ['w3', 'w4'], puestas = RANURAS.filter(r => p.equipo[r] && !/^(flask|charm)/.test(r) && (!/^w/.test(r) || (armas.includes(r) && piezas.some(x => x.clave === r)))).map(r => ({ r, o: p.objetos[p.equipo[r]!]!, x: piezas.find(y => y.clave === r) })).filter(y => y.o).sort((a, b) => (b.x?.pct ?? 0) - (a.x?.pct ?? 0));
  const momentos = (Object.keys(MOMENTO) as (keyof typeof MOMENTO)[]).map(s => ({ s, xs: d.aportes.filter(a => a.fuente.efectos.some(e => e.si?.includes(s))) })).filter(x => x.xs.length);
  const soportes = d.aportes.filter(a => a.fuente.grupo === 'soporte'), sinSaber = (p.habilidades.find(h => h.nombre === hab)?.soportes ?? []).filter(s => !conoceSoporte(s)), otras = d.aportes.filter(a => !a.activa && a.fuente.grupo !== 'soporte' && !momentos.some(m => m.xs.includes(a)) && !a.fuente.efectos.some(e => e.si?.includes('vida')));
  return <>{cab}{elegir}
    <div class="totales"><div><strong>{es(total)}</strong><span class="suave">{c.porUso ? 'Daño por uso' : 'Daño por segundo'}{d.medido && comoJuego ? ', ajustado a lo que mediste' : ''}</span></div>
      <div><b class="grande">{es(c.porGolpe * k)}</b><span class="suave">de media por golpe, contando críticos</span></div>
      {!c.porUso && <div><b class="grande">{es(c.velocidad, 2)}</b><span class="suave">golpes por segundo{c.golpes.length > 1 ? ', alternando armas' : ''}</span></div>}
      {conVida && sinVida != null && Math.round(sinVida) !== Math.round(total) && <div><b class="grande mal">−{es(total - sinVida)}</b><span class="suave">de daño si pierdes la vida llena</span></div>}</div>
    <section class="pila"><div><h2>Cómo crece cada golpe</h2><p class="suave">Cada paso parte del anterior, del arma sola al golpe final</p></div>
      <div class="compara-c"><table class="compara crece"><thead><tr><th /><th><Icono n="daga" t={34} /> El arma sola</th><th><Icono n="anillo" t={34} c="naranja" /> + tus piezas</th><th><Icono n="gema" t={34} c="bien" /> × la gema</th><th><Icono n="arbol" t={34} c="guia" /> × tus aumentos{soportes.some(x => x.activa) && ' y soportes'}</th><th><Icono n="critico" t={34} c="medio" /> × los críticos</th></tr></thead>
        <tbody>{c.golpes.map(g => <Crece key={g.mano.ranura} g={g} nivel={c.nivel} img={img} />)}</tbody></table></div>
      {d.medido ? <div class="proximo"><Icono n="numeros" t={22} c="guia" /><span class="hueco">{Math.abs(k - 1) < 0.03 ? `El cálculo coincide con lo que mediste en el juego, ${es(d.medido.dps)}.` : <>Cuando lo mediste, el juego marcaba {es(d.medido.dps)}, un {es(Math.abs(100 * (k - 1)))} % {k > 1 ? 'más' : 'menos'} de lo que me sale a mí. {sinSaber.length ? `Seguramente es ${sinSaber.join(' y ')}, que aún no sé calcular.` : soportes.length ? 'No sé de dónde sale.' : 'Puede que te falte anotar sus soportes en Gemas.'} Aplico esa misma diferencia al comparar piezas.</>}</span><button onClick={() => ctx.ir('gemas')}>Ver mis gemas</button></div>
        : <div class="proximo"><Icono n="numeros" t={22} c="guia" /><span class="hueco">Sin una medición no puedo comprobar la cifra con la del juego.</span><button onClick={() => ctx.ir('numeros')}>Anotar lo que marca el juego</button></div>}</section>
    {soportes.length > 0 && <section class="pila aparte"><div><h2>Lo que ponen tus soportes</h2><p class="suave">En el golpe de {hab} que enseña el juego</p></div>{soportes.map(a => <Aporta key={a.fuente.id} icono={<Gema n={a.fuente.nombre} src={gema(a.fuente.nombre)} t={34} />} nombre={a.fuente.nombre} pct={a.pct} max={soportes[0]!.pct || 1} c="bien" sub={a.fuente.texto} />)}</section>}
    <div class="dano-cols aparte">
      <section class="pila"><div><h2>Lo que ponen tus pasivas</h2><p class="suave">Sin ellas perderías el {es(d.grupos.pasiva)} % del daño</p></div>{(todas ? pasivas : pasivas.slice(0, 6)).map(x => <Aporta key={x.clave} icono={<Icono n={iconoTexto(x.textos[0]!)} t={28} />} nombre={`${x.nombre}${x.n > 1 ? `, ${x.n} pasivas` : ''}`} pct={x.pct} max={pasivas[0]!.pct} c="guia" sub={x.textos.join(' · ')} />)}
        {!pasivas.length && <p class="suave">Marca tus pasivas en Árbol.</p>}{pasivas.length > 6 && <div><button class="enlace" onClick={() => setTodas(!todas)}>{todas ? 'Ver solo las principales' : `Ver las demás pasivas (${pasivas.length - 6})`}</button></div>}</section>
      <section class="pila"><div><h2>Lo que ponen tus piezas</h2><p class="suave">Sin ellas perderías el {es(d.grupos.pieza)} %, sin contar el daño propio de las armas</p></div>{puestas.map(({ r, o, x }) => <Aporta key={r} icono={<Mini o={o} ranura={r} img={img} t={36} />} nombre={`${NOMBRE_RANURA[r]}, ${o.nombre}`} pct={x?.pct ?? 0} max={puestas[0]!.x?.pct ?? 1} c="naranja" sub={x ? x.textos.join(' · ') : 'No sube tu daño'} />)}</section></div>
    <p class="peq suave">Como unas cosas multiplican a otras, los porcentajes no suman 100.</p>
    {momentos.length > 0 && <section class="pila aparte"><div><h2>Solo en ciertos momentos</h2><p class="suave">Pulsa uno para contarlo arriba</p></div><div class="momentos">{momentos.map(({ s, xs }) => { const [n, i, col] = MOMENTO[s]; return <button key={s} aria-pressed={op.situaciones.includes(s)} onClick={() => poner(s, !op.situaciones.includes(s))}><Icono n={i} t={26} c={col} /><span><b>{n}</b><span class="peq suave">{resumen(xs, s)}</span></span></button>; })}</div></section>}
    {otras.length > 0 && <details><summary>No cuentan para esta habilidad ({otras.length})</summary><ul>{juntar(otras, a => a.fuente.nombre + a.fuente.texto).map(x => <li key={x.clave}>{x.nombre}{x.n > 1 ? ` ×${x.n}` : ''}: {x.textos.join(' · ')}</li>)}</ul></details>}
    {d.sinContar.length > 0 && <details><summary>Lo que no sé contar ({d.sinContar.length})</summary><ul>{d.sinContar.map(x => <li key={x.origen + x.texto}>{x.origen}: {x.texto}</li>)}</ul></details>}
    <p class="peq suave">Aún no cuento venenos, sangrados, sombras ni efectos temporales. Reglas y multiplicadores de Path of Building para PoE 2 (MIT).</p>
  </>;
}
function Crece({ g, nivel, img }: { g: Golpe; nivel: number; img: Contexto['img'] }) {
  const o = g.mano.objeto, base = suma(g.mano.base), plano = suma(g.plano), final = suma(g.porTipo), tipos = TIPOS.filter(t => g.plano[t]), mas = TIPOS.map(t => [t, redondear(g.plano[t] - (g.mano.base[t] ?? 0), 1)] as const).filter(([, n]) => n);
  const Paso = ({ v, sub, c = '' }: { v: number; sub: string; c?: string }) => <td><b class={`grande ${c}`}>{es(v, v < 100 ? 1 : 0)}</b><br /><span class="peq suave">{sub}</span></td>;
  const aum = [...new Set(tipos.map(t => g.aumento[t]))];
  return <tr><th><span class="fila"><Mini o={o} ranura={g.mano.ranura} img={img} t={44} /><span><b class={`rareza-${o.rareza ?? 'normal'}`}>{o.nombre}</b><br /><span class="peq suave">{NOMBRE_RANURA[g.mano.ranura]}</span></span></span></th>
    <Paso v={base} sub={TIPOS.filter(t => g.mano.base[t]).map(t => `${es(g.mano.base[t]!, 1)} ${TIPO[t]}`).join(', ')} /><Paso v={plano} sub={mas.map(([t, n]) => `+${es(n, 1)} ${TIPO[t]}`).join(', ') || 'No añaden nada'} /><Paso v={plano * g.multiplicador} sub={`${es(100 * g.multiplicador)} % a nivel ${nivel}`} />
    <Paso v={final} sub={aum.length === 1 ? `+${es(aum[0]!)} %` : tipos.map(t => `+${es(g.aumento[t])} % ${TIPO[t]}`).join(', ')} /><Paso v={g.medio} c="naranja" sub={`${es(g.critico, 1)} % con +${es(g.bono, 1)} %`} /></tr>;
}
const Aporta = ({ icono, nombre, pct, max, c, sub }: { icono: preact.ComponentChildren; nombre: string; pct: number; max: number; c: string; sub: string }) => <div class="aporta">{icono}<div><div class="cifra"><span>{nombre}</span><b class={pct ? '' : 'mal'}>{es(pct, 1)} %</b></div><Barra v={pct} max={max} c={c} /><span class="peq suave">{sub}</span></div></div>;
/** Une las fuentes que son la misma cosa: pasivas repetidas o las líneas de una pieza. */
function juntar(as: Aporte[], de: (a: Aporte) => string): { clave: string; nombre: string; textos: string[]; pct: number; n: number }[] {
  const m = new Map<string, { clave: string; nombre: string; textos: string[]; pct: number; n: number; ids: Set<string> }>();
  for (const a of as) {
    const f = a.fuente, clave = de(a), t = f.texto, x = m.get(clave) ?? { clave, nombre: f.nombre, textos: [], pct: 0, n: 0, ids: new Set<string>() };
    x.pct += a.pct; if (!x.textos.includes(t)) x.textos.push(t); x.ids.add(f.id.split('/')[0]!); x.n = x.ids.size; m.set(clave, x);
  }
  return [...m.values()].sort((a, b) => b.pct - a.pct);
}
const QUE: Partial<Record<Efecto['de'], string>> = { aumento: 'de daño', mas: 'más de daño, multiplicado', critico: 'de prob. de crítico', bono: 'de daño crítico', velocidad: 'de velocidad' };
function resumen(as: Aporte[], s: Situacion): string {
  const m = new Map<Efecto['de'], number>();
  for (const a of as) for (const e of a.fuente.efectos) if (e.si?.includes(s)) m.set(e.de, (m.get(e.de) ?? 0) + e.v);
  return [...m].map(([k, v]) => `+${es(v, 1)} % ${QUE[k] ?? 'de daño'}`).join(' y ');
}
