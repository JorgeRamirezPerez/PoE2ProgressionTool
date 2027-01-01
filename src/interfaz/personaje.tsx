// Mi personaje: cómo está cada pieza, los tiers de cada hueco y la comparación completa.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { calcular, conPieza, guardarObjeto, NOMBRE_RANURA, type Ranura } from '../nucleo/personaje.ts';
import { ESTADISTICAS, redondear } from '../nucleo/modificadores.ts';
import type { Objeto } from '../nucleo/objetos.ts';
import { compararEquipo, type FilaPieza } from '../nucleo/comparar.ts';
import { explicar, type Explicacion } from '../nucleo/explicar.ts';
import { mejoras } from '../nucleo/mejoras.ts';
import { CATEGORIAS } from '../nucleo/reglas.ts';
import { evaluar, tabla, type FilaTabla } from '../nucleo/recomendar.ts';
import { bisEnNivel, NIVELES, pasos, tiers, type Calificada, type Nivel, type Paso, type TierHueco } from '../nucleo/tiers.ts';
import { analizar, estimar, habilidadPrincipal } from '../nucleo/dano.ts';
import type { Contexto } from './comunes.tsx';
import { Detalle, diferencias, Editor, FACIL, TIPO, Delta, type Opcion } from './pieza.tsx';
import { LineaMotivo, Regla, Tabla } from './niveles.tsx';
import { ARBOL, cuando, DATOS, HABILIDADES } from './datos.ts';
import { Barra, FichaObjeto, Icono, ICONO_CATEGORIA, iconoRanura, iconoTexto, Letra, Mini, Titulo } from './visual.tsx';

const es = (n: number, d = 1) => redondear(n, d).toLocaleString('es', { useGrouping: 'always' } as Intl.NumberFormatOptions);
const signo = (n: number, d = 1) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${es(Math.abs(n), d)}`;
// Posición de cada hueco, con el mismo reparto que el inventario del juego: x, y, ancho y alto.
const ANCHO = 716, ALTO = 626;
const HUECO: Partial<Record<Ranura, [number, number, number, number]>> = {
  w1: [10, 30, 146, 282], w2: [560, 30, 146, 282], helm: [285, 8, 146, 146], body: [285, 166, 146, 216], amulet: [458, 148, 74, 74], ring1: [184, 236, 74, 74], ring2: [458, 236, 74, 74],
  gloves: [112, 322, 146, 146], boots: [458, 322, 146, 146], belt: [285, 394, 146, 74], flask1: [170, 482, 74, 136], flask2: [472, 482, 74, 136], charm1: [256, 514, 64, 64], charm2: [326, 514, 64, 64], charm3: [396, 514, 64, 64],
};
const sinPuntos = (r: Ranura) => /^(flask|charm)/.test(r);
const PLURAL = (r: Ranura): string => /^w/.test(r) ? 'armas' : /^ring/.test(r) ? 'anillos' : /^flask/.test(r) ? 'frascos' : /^charm/.test(r) ? 'viales' : ({ helm: 'cascos', body: 'pecheras', gloves: 'guantes', boots: 'botas', belt: 'cinturones', amulet: 'amuletos' } as Record<string, string>)[r] ?? 'piezas';
const PASO: Record<Paso['que'], (n: number) => string> = { alijo: () => 'Ya la tienes', mientras: () => 'Mientras consigues el BIS', bis: n => `La mejor a nivel ${n}` };
/** Lo que se dice de la pieza puesta según su letra. */
const OPINION: Record<Nivel, string> = { BIS: 'es la mejor de tu nivel', S: 'es casi la mejor', A: 'es muy buena para esta build', B: 'cumple, pero es mejorable', C: 'se queda corta', D: 'ayuda poco a esta build' };
type Vista = 'sencilla' | 'avanzada';
// Se recuerda al cambiar de pantalla, no al cerrar.
const antes: { vista: Vista; sel: Ranura | null } = { vista: 'sencilla', sel: null };

export function MiPersonaje({ ctx }: { ctx: Contexto }) {
  const { p, etapa, estado } = ctx, reglas = estado.ajustes.reglas;
  const ts = useMemo(() => tiers(p, etapa, DATOS), [p, etapa, DATOS.precios, DATOS.recomendados]);
  const orden = useMemo(() => [...ts].filter(t => !sinPuntos(t.ranura)).sort((a, b) => (a.mia?.pct ?? -1) - (b.mia?.pct ?? -1)), [ts]);
  const [vista, setVista] = useState<Vista>(antes.vista), [elegida, setElegida] = useState<Ranura | null>(antes.sel), [dos, setDos] = useState(elegida === 'w3' || elegida === 'w4'), [opcion, setOpcion] = useState<string | null>(null);
  const [editar, setEditar] = useState<Objeto | 'actual' | null>(null), lista = useRef<HTMLDivElement>(null);
  const sel = elegida ?? orden[0]?.ranura ?? 'w1', gemela = sel === 'w3' ? 'w1' : sel === 'w4' ? 'w2' : sel, t = ts.find(x => x.ranura === sel) ?? ts.find(x => x.ranura === gemela) ?? null;
  const filas = useMemo(() => etapa ? compararEquipo(p, etapa) : [], [p, etapa]), fila = filas.find(f => f.ranura === sel), prox = useProximo(ctx, ts);
  const tres = useMemo(() => mejoras(p, etapa, reglas).filter(m => m.categoria === 'bloqueo' || m.categoria === 'habilidades').slice(0, 3), [p, etapa, reglas]);
  antes.vista = vista; antes.sel = elegida;
  const abrir = (r: Ranura) => { setElegida(r); setDos(r === 'w3' || r === 'w4'); setOpcion(null); setEditar(null); };
  const ver = (id: string) => { setVista('sencilla'); setOpcion(id); setTimeout(() => lista.current?.scrollIntoView({ block: 'start' }), 0); };
  const poner = (x: Objeto) => { ctx.personaje(q => { const ya = x.id && q.objetos[x.id], g = guardarObjeto(q, x), id = ya ? x.id : g.id; return { ...(ya ? q : g.p), equipo: conPieza(q.equipo, sel, id) }; }, `${x.nombre} en: ${NOMBRE_RANURA[sel].toLowerCase()}.`); setEditar(null); setOpcion(null); };
  const editor = editar && <section class="tarjeta"><Editor ctx={ctx} r={sel} de={editar === 'actual' ? p.objetos[p.equipo[sel] ?? ''] ?? null : editar} poner={poner} cerrar={() => setEditar(null)} /></section>;
  return <>
    <header class="quien"><h1>{p.nombre}</h1><span class="suave">{p.ascendencia || p.clase}, nivel {p.nivel}{p.acto ? `, acto ${p.acto}` : ''}</span><span class="hueco" />
      <div class="interruptor" role="group" aria-label="Vista">{(['sencilla', 'avanzada'] as const).map(v => <button key={v} aria-pressed={vista === v} onClick={() => setVista(v)}>{v === 'sencilla' ? 'Sencilla' : 'Avanzada'}</button>)}</div>
      {etapa && <button class="guia-c" data-info="Tu build|La etapa de la guía que corresponde a tu nivel." onClick={() => ctx.ir('mejoras')}><Icono n="guia" t={24} c="guia" /><span><span class="peq suave">Guía que sigues</span><b class="guia">{etapa.nombre}</b></span></button>}</header>
    {vista === 'sencilla' ? <>
      {prox.nivel && <div class="proximo"><Icono n="nivel" t={22} c="guia" /><b>En el nivel {prox.nivel} cambia el BIS de {lista2(prox.huecos.map(r => NOMBRE_RANURA[r].toLowerCase()))}</b><span class="suave">Te avisaré en cuanto subas</span></div>}
      <Cifras ctx={ctx} />
      <div class="tres-zonas">
        <EquipoLista ts={orden} sel={sel} abrir={abrir} />
        <div class="pila"><Inventario ctx={ctx} ts={ts} sel={sel} dos={dos} ponerDos={x => { setDos(x); setElegida(x ? 'w3' : 'w1'); setOpcion(null); }} abrir={abrir} />
          <p class="peq suave centro">La letra dice lo buena que es la pieza que llevas para tu build. Pulsa una para ver sus tiers.</p>
          <div class="leyenda-t peq suave"><span><Letra n="BIS" t={18} /> la mejor a tu nivel</span><span><Letra n="S" t={18} /><Letra n="A" t={18} /> muy buena</span><span><Letra n="B" t={18} /><Letra n="C" t={18} /> mejorable</span><span><Letra n="D" t={18} /> cámbiala</span></div>
          <QueSube ctx={ctx} /></div>
        {editor || <Tarjeta ctx={ctx} r={sel} t={t} ver={ver} cambiar={() => setEditar('actual')} detalles={() => setVista('avanzada')} prox={prox.porHueco[sel]} />}
      </div>
      <div ref={lista}>{t && <ListaTiers key={sel} ctx={ctx} r={sel} t={t} fila={fila} abierta={opcion} abrir={setOpcion} editar={x => { setEditar(x); document.querySelector('.cuerpo')?.scrollTo(0, 0); }} poner={poner} />}</div>
      {tres.length > 0 && <section class="pila"><Titulo i="gemas">Además, sin cambiar de pieza</Titulo>
        <div class="tres">{tres.map((m, i) => <button key={m.id} class="mejora" onClick={() => { ctx.verMejora(m.id); }}><span class="sello"><Icono n={ICONO_CATEGORIA[m.categoria]} t={24} /></span><span class="pila" style="gap:3px"><span class="orden">{i + 1}. {CATEGORIAS[m.categoria].nombre}</span><strong>{m.titulo}</strong><span class="suave">{m.corto}</span></span></button>)}</div></section>}
    </> : <Avanzada ctx={ctx} orden={orden} sel={sel} t={t} abrir={abrir} ver={ver} editor={editor} cambiar={() => setEditar('actual')} />}
  </>;
}
const lista2 = (xs: string[]) => xs.length > 3 ? `${xs.length} huecos` : xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`;

// ---------- Próximo nivel en que cambia el BIS ----------
interface Proximo { nivel: number | null; huecos: Ranura[]; porHueco: Partial<Record<Ranura, { nivel: number; titulo: string }>> }
const NADA: Proximo = { nivel: null, huecos: [], porHueco: {} };
/** Mira los próximos seis niveles poco a poco, para no frenar la pantalla. */
function useProximo(ctx: Contexto, ts: TierHueco[]): Proximo {
  const { p, etapa } = ctx, [x, setX] = useState(NADA);
  useEffect(() => {
    setX(NADA);
    if (!etapa) return;
    let vivo = true; const rs = ts.filter(t => !sinPuntos(t.ranura) && etapa.equipo[t.ranura]).map(t => t.ranura), por: Proximo['porHueco'] = {}, base: Partial<Record<Ranura, string>> = {};
    const firma = (r: Ranura, n: number) => { const b = bisEnNivel(p, etapa, r, DATOS, n); return b ? { clave: b.titulo + b.grados, titulo: b.titulo } : null; };
    const cola = [p.nivel, ...Array.from({ length: 6 }, (_, i) => p.nivel + i + 1)].filter(n => n <= 100).flatMap(n => rs.map(r => [n, r] as const));
    const paso = () => {
      if (!vivo) return;
      const y = cola.shift();
      if (y) { const [n, r] = y; if (!por[r]) { const f = firma(r, n); if (n === p.nivel) base[r] = f?.clave ?? ''; else if (f && f.clave !== base[r]) por[r] = { nivel: n, titulo: f.titulo }; } }
      if (y && cola.length) { setTimeout(paso, 25); return; }
      const nivel = Math.min(...Object.values(por).map(z => z.nivel));
      setX({ nivel: Number.isFinite(nivel) ? nivel : null, huecos: rs.filter(r => por[r]?.nivel === nivel), porHueco: por });
    };
    const reloj = setTimeout(paso, 500);
    return () => { vivo = false; clearTimeout(reloj); };
  }, [p, etapa, DATOS.precios, DATOS.recomendados]);
  return x;
}

// ---------- Vista sencilla ----------
function Cifras({ ctx }: { ctx: Contexto }) {
  const { p, estado } = ctx, g = estado.ajustes.reglas, t = calcular(p), xs = Object.fromEntries(explicar(p, g).map(x => [x.clave, x])), h = habilidadPrincipal(p), dps = h ? estimar(p, p.equipo, h, ARBOL, HABILIDADES) : null, med = p.mediciones.some(m => m.dps != null && m.habilidad === h), total = Math.max(1, t.hp + t.es);
  const ayuda = (x: Explicacion) => `${x.titulo}: ${x.valor}|${x.lectura}|${x.quees}`;
  return <div class="cifras">
    <div tabIndex={0} data-info={`Vida y escudo|${t.hp} de vida y ${t.es} de escudo. El escudo se gasta antes que la vida.|El aguante que ves al comparar piezas junta esto con tus resistencias a fuego, hielo y rayo.`}><div class="cifra"><span>Vida y escudo</span><b class="grande">{es(t.hp + t.es, 0)}</b></div><span class="barra doble"><i class="f-mal" style={{ width: `${100 * t.hp / total}%` }} /><i class="f-escudo" style={{ left: `${100 * t.hp / total}%`, width: `${100 * t.es / total}%` }} /></span><span class="peq suave">{t.hp} de vida y {t.es} de escudo</span></div>
    {(['f', 'c', 'l', 'x'] as const).map(k => { const falta = g.resistenciaPrimerPaso - t[k], i = iconoEstadistica(k); return <div key={k} class="con-ico" tabIndex={0} data-info={ayuda(xs[k]!)}><Icono n={i} t={28} c={`c-${i}`} /><div><div class="cifra"><span>{{ f: 'Fuego', c: 'Hielo', l: 'Rayo', x: 'Caos' }[k]}</span><b class={falta <= 0 ? 'bien' : k === 'x' ? '' : 'mal'}>{t[k]} %</b></div><Barra v={t[k]} max={g.resistenciaObjetivo} marca={g.resistenciaPrimerPaso} c={i} /><span class="peq suave">{falta <= 0 ? t[k] >= g.resistenciaObjetivo ? 'Al máximo' : `Objetivo final, ${g.resistenciaObjetivo} %` : k === 'x' ? 'Aún no corre prisa' : `Faltan ${falta} para ${g.resistenciaPrimerPaso} %`}</span></div></div>; })}
    <button class="con-ico" onClick={() => ctx.ir('dano')} data-info={`Daño|DPS calculado con lo que llevas${med ? ' y ajustado a lo que mediste en el juego' : ''}.|Púlsalo para ver de dónde sale.`}><Icono n="dano" t={28} /><div><div class="cifra"><span>Daño</span><b>{dps == null ? '?' : es(dps, 0)}</b></div><span class="peq suave">{h ? `${h}${med ? '' : ', sin medir'}` : 'Anota tu habilidad'}</span></div></button>
  </div>;
}
function EquipoLista({ ts, sel, abrir }: { ts: TierHueco[]; sel: Ranura; abrir(r: Ranura): void }) {
  return <section><h2>Cómo está tu equipo</h2><p class="peq suave">Cuánto te da cada pieza de lo que da el BIS</p>
    <div class="equipo-l">{[...ts].reverse().map(t => { const n = t.mia?.nivel ?? null; return <button key={t.ranura} aria-pressed={sel === t.ranura} onClick={() => abrir(t.ranura)}><Icono n={iconoRanura(t.ranura)} t={26} /><span><span class="cifra"><b>{NOMBRE_RANURA[t.ranura]}</b><b class={`t-${n ?? 'nada'}`}>{n ?? (t.mia ? '?' : '–')}</b></span><span class="barra"><i class={`b-${n ?? 'nada'}`} style={{ width: `${t.mia?.pct ?? 0}%` }} /></span><span class="peq suave">{t.mia ? `${t.mia.pct == null ? 'Sin puntuar' : `${t.mia.pct} %`}, ${t.mia.titulo}` : 'Vacío'}</span></span></button>; })}</div></section>;
}
function Inventario({ ctx, ts, sel, dos, ponerDos, abrir }: { ctx: Contexto; ts: TierHueco[]; sel: Ranura; dos: boolean; ponerDos(x: boolean): void; abrir(r: Ranura): void }) {
  const { p, img } = ctx, t = calcular(p), vida = explicar(p, ctx.estado.ajustes.reglas).find(x => x.clave === 'hp');
  const real = (r: Ranura): Ranura => dos && r === 'w1' ? 'w3' : dos && r === 'w2' ? 'w4' : r;
  const letra = (r: Ranura): Nivel | null => (ts.find(t => t.ranura === r) ?? (r === 'w3' || r === 'w4' ? ts.find(t => t.ranura === (r === 'w3' ? 'w1' : 'w2')) : undefined))?.mia?.nivel ?? null;
  return <section class="inventario" style={{ aspectRatio: `${ANCHO} / ${ALTO}` }} aria-label="Lo que llevas puesto">
    {(['w1', 'w2'] as const).map(a => <div key={a} class="sets" style={{ left: `${100 * HUECO[a]![0] / ANCHO}%`, width: `${100 * 146 / ANCHO}%` }}>{[false, true].map(x => <button key={String(x)} aria-pressed={dos === x} data-info={`Set de armas ${x ? 'II' : 'I'}|El juego te deja llevar dos parejas de armas y cambiar entre ellas.`} onClick={() => ponerDos(x)}>{x ? 'II' : 'I'}</button>)}</div>)}
    <div class="emblema" data-info={`${p.nombre}|${p.ascendencia || p.clase}, nivel ${p.nivel}${p.acto ? `, acto ${p.acto}` : ''}.`}><Icono n="personaje" t={50} /><b>{p.nivel}</b></div>
    {(Object.entries(HUECO) as [Ranura, [number, number, number, number]][]).map(([r0, [x, y, w, h]]) => {
      const r = real(r0), o = p.objetos[p.equipo[r] ?? ''] ?? null, src = img(o), m = letra(r);
      return <button key={r0} class={`hueco-obj r-${o?.rareza ?? 'nada'}`} aria-pressed={sel === r} aria-label={`${NOMBRE_RANURA[r]}: ${o?.nombre ?? 'vacío'}${m ? `. Tier ${m}` : ''}`} data-objeto={o?.id} data-info={o ? undefined : `${NOMBRE_RANURA[r]}|No llevas nada aquí.`}
        style={{ left: `${100 * x / ANCHO}%`, top: `${100 * y / ALTO}%`, width: `${100 * w / ANCHO}%`, height: `${100 * h / ALTO}%` }} onClick={() => abrir(r)}>
        {src ? <img src={src} alt="" /> : <Icono n={iconoRanura(r)} t={w > 80 ? 56 : 34} />}{m && <Letra n={m} t={w < 80 ? 17 : 21} />}</button>;
    })}
    <Orbe clase="vida" v={t.hp} extra={t.es} x={vida} /><Orbe clase="mana" v={t.m} />
  </section>;
}
function Orbe({ clase, v, extra, x }: { clase: 'vida' | 'mana'; v: number; extra?: number; x?: Explicacion | undefined }) {
  return <div class={`orbe ${clase}`} data-info={clase === 'vida' ? `Vida ${v} · Escudo ${extra}|${x?.lectura}|El borde claro es tu escudo de energía: se gasta antes que la vida.` : `Maná ${v}|Lo gastas al usar habilidades. Cada punto de inteligencia da 2.`}><b>{v}</b><span>{clase === 'vida' ? 'Vida' : 'Maná'}</span></div>;
}
function QueSube({ ctx, barras }: { ctx: Contexto; barras?: boolean }) {
  const h = habilidadPrincipal(ctx.p), d = useMemo(() => h ? analizar(ctx.p, h, ARBOL, HABILIDADES) : null, [ctx.p, h]);
  if (!d || typeof d === 'string' || !d.pruebas.length) return null;
  const xs = d.pruebas.slice(0, barras ? 4 : 3);
  return <section class="que-sube"><h3 class="guia">Lo que más sube tu daño en cualquier pieza</h3><div class={barras ? 'en-barras' : ''}>{xs.map(x => <div key={x.nombre}><Icono n={x.icono} t={26} c="naranja" /><span><b class="bien grande">+{es(x.pct)} %</b><span class="peq suave">{x.nombre}</span>{barras && <Barra v={x.pct} max={xs[0]!.pct} c="bien" />}</span></div>)}</div></section>;
}
/** Lo que cambia al ponértela, en daño y aguante; si no hay nada de eso, las cifras sueltas. */
function Resumen({ ctx, r, x, n = 2, sueltas = 0 }: { ctx: Contexto; r: Ranura; x: Opcion; n?: number; sueltas?: number }) {
  const { p, etapa } = ctx, v = useMemo(() => { const e = evaluar(p, etapa, r, x.objeto, DATOS); return { e, ds: diferencias(p, r, x.objeto).filter(d => !/^DPS/.test(d.que)) }; }, [p, etapa, r, x.objeto]);
  if (x.x?.de === 'puesta') return <span class="cambia"><span class="suave">Con ella se comparan las demás</span></span>;
  const peso = (q: string) => q === ESTADISTICAS.hp.es ? 0 : /resistencia/i.test(q) ? 1 : 2, partes = [v.e.dano, v.e.aguante].filter(Boolean).length;
  const otras = [...v.ds].sort((a, b) => peso(a.que) - peso(b.que)).slice(0, sueltas || Math.max(0, n - partes));
  return <span class="cambia">{v.e.dano ? <span><b class={v.e.dano > 0 ? 'bien' : 'mal'}>{signo(v.e.dano)} %</b> daño</span> : null}{v.e.aguante ? <span><b class={v.e.aguante > 0 ? 'bien' : 'mal'}>{signo(v.e.aguante)} %</b> aguante</span> : null}
    {otras.map(d => <span key={d.que}><Delta d={d} /> {d.que.toLowerCase()}</span>)}{v.e.dano == null && <span class="suave">? daño sin calcular</span>}{v.e.dano === 0 && !v.e.aguante && !otras.length && <span class="suave">Sin cambios que sepa calcular</span>}</span>;
}
const opcionDe = (x: Calificada): Opcion => ({ id: x.id, titulo: x.titulo, etiqueta: x.de === 'puesta' ? 'La tuya, la llevas puesta' : x.de === 'tuya' ? 'En tu alijo' : TIPO[x.alternativa!.tipo], objeto: x.objeto, alt: x.alternativa, x });
function Tarjeta({ ctx, r, t, ver, cambiar, detalles, prox }: { ctx: Contexto; r: Ranura; t: TierHueco | null; ver(id: string): void; cambiar(): void; detalles(): void; prox: { nivel: number; titulo: string } | undefined }) {
  const o = ctx.p.objetos[ctx.p.equipo[r] ?? ''] ?? null, ps = useMemo(() => t ? pasos(t) : [], [t]), [ficha, setFicha] = useState(false), meta = ps.find(x => x.que === 'mientras') ?? ps.at(-1);
  const porque = useMemo(() => meta && !sinPuntos(r) ? evaluar(ctx.p, ctx.etapa, r, meta.x.objeto, DATOS).motivos.filter(m => m.bueno && m.uso === 'mucho').slice(0, 2) : [], [ctx.p, ctx.etapa, r, meta]);
  const n = t?.mia?.nivel ?? null;
  return <section class="tarjeta pila">
    <div class="cabeza"><Letra n={n} t={54} duda={!!t?.mia?.dudas.length} /><div><h2>{NOMBRE_RANURA[r]}</h2><p class="suave">{o ? <>Tu {o.nombre} {n ? OPINION[n] : sinPuntos(r) ? 'no es la que pide la guía' : 'no la sé puntuar'}</> : 'No llevas nada aquí'}</p></div></div>
    {ps.length > 0 ? <div class="pasos-t">{ps.map(({ que, x }) => <button key={que} onClick={() => ver(x.id)}><Mini o={x.objeto} ranura={r} img={ctx.img} t={48} /><span><span class={`peq ${que === 'bis' ? 'guia' : 'naranja'}`}>{PASO[que](ctx.p.nivel)}</span><b class={`rareza-${x.objeto.rareza ?? 'normal'}`}>{x.titulo}</b>{sinPuntos(r) ? null : <Resumen ctx={ctx} r={r} x={opcionDe(x)} />}{x.rompe.length + x.falta.length > 0 && <span class="peq medio">Te faltaría {[...x.falta, ...x.rompe].join(' y ')}</span>}</span><Letra n={x.nivel} t={30} duda={x.dudas.length > 0} /></button>)}</div>
      : <p>{n === 'BIS' ? 'No hay nada mejor a tu nivel. Puedes dejar este hueco.' : ctx.etapa ? 'No tengo una opción mejor para este hueco.' : 'Importa la build para ver opciones.'}</p>}
    {porque.length > 0 && <div class="por-que"><h3 class="guia">Por qué le sirve a tu build</h3>{porque.map(m => <p key={m.clave}><b>{m.que}.</b> {m.porque}</p>)}</div>}
    <div class="fila"><button class="fuerte" onClick={detalles}>Ver todos los detalles</button><button onClick={cambiar}>Cambiar pieza</button>{o && <button aria-expanded={ficha} onClick={() => setFicha(!ficha)}>{ficha ? 'Ocultar ficha' : 'Ver ficha'}</button>}</div>
    {ficha && o && <FichaObjeto o={o} img={ctx.img} />}
    {prox && <p class="suave aparte"><Icono n="nivel" t={18} c="guia" /> A nivel {prox.nivel} cambia este BIS: {prox.titulo === t?.bis?.titulo ? 'puede salir con mejores cifras.' : `pasa a ser ${prox.titulo}.`}</p>}
  </section>;
}

// ---------- Lista de tiers ----------
type Filtro = 'todos' | 'farmear' | 'comprar' | 'alijo';
const FILTRO: Record<Filtro, [string, (x: Opcion) => boolean]> = { todos: ['Todos', () => true], farmear: ['Para farmear', x => !!x.alt?.donde], comprar: ['Para comprar', x => !!x.alt && (x.alt.tipo !== 'unica' || !!x.alt.precio)], alijo: ['En mi alijo', x => !x.alt] };
const VISIBLES = 12;
function ListaTiers({ ctx, r, t, fila, abierta, abrir, editar, poner }: { ctx: Contexto; r: Ranura; t: TierHueco; fila: FilaPieza | undefined; abierta: string | null; abrir(id: string | null): void; editar(o: Objeto): void; poner(o: Objeto): void }) {
  const [filtro, setFiltro] = useState<Filtro>('todos'), [todas, setTodas] = useState(false), xs = t.opciones.map(opcionDe).filter(FILTRO[filtro][1]);
  const corta = xs.filter((x, i) => todas || i < VISIBLES || x.x?.de === 'puesta' || x.id === abierta), grupos = [...NIVELES, null].map(n => ({ n, xs: corta.filter(x => x.x!.nivel === n) })), sigue = grupos.slice(2).find(g => g.n && g.xs.length)?.n;
  const futuras = t.futuro.map(({ nivel, titulo, alternativa: a }): Opcion => ({ id: a.id, titulo, etiqueta: nivel == null ? 'Ideal de la guía: pide más de lo que da un afijo' : nivel > ctx.p.nivel ? `Desde el nivel ${nivel}` : 'Más adelante', objeto: a.objeto!, alt: a, x: null }));
  const carta = (x: Opcion) => <Carta key={x.id} ctx={ctx} r={r} x={x} ancha={x.x?.nivel === 'BIS'} abierta={abierta === x.id} pulsar={() => abrir(abierta === x.id ? null : x.id)} />;
  const detalle = (ys: Opcion[]) => { const x = ys.find(y => y.id === abierta); return x && <div class="detalle-t"><Detalle x={x} ctx={ctx} r={r} fila={fila} editar={editar} poner={poner} /></div>; };
  const f = DATOS.precios && cuando(DATOS.precios.fecha);
  return <section class="pila lista-tiers"><div class="fila"><div class="hueco"><h2>Tiers de {PLURAL(r)} para tu build</h2><p class="suave">La letra compara cada pieza con el BIS de tu nivel. La tuya también está. Pulsa una para ver el detalle.</p></div>
    <div class="filtros" role="group" aria-label="Filtrar">{(Object.keys(FILTRO) as Filtro[]).map(k => <button key={k} aria-pressed={filtro === k} onClick={() => setFiltro(k)}>{FILTRO[k][0]}</button>)}</div></div>
    {grupos.map(g => g.xs.length ? <div class="tier-g" key={g.n ?? 'x'}><div class={`tier-l l-${g.n ?? 'nada'}`} role="heading" aria-level={3} aria-label={g.n ? `Tier ${g.n}` : 'Sin puntuar'}>{g.n ?? '?'}</div><div class="cartas">{g.xs.map(carta)}{detalle(g.xs)}</div></div>
      : g.n === 'S' && sigue && filtro === 'todos' && !sinPuntos(r) ? <div class="tier-g" key="S"><div class="tier-l l-S">S</div><p class="vacia-t suave">Ahora mismo no hay ninguna en medio: lo que más se acerca al BIS es un {sigue}.</p></div> : null)}
    {!xs.length && <p class="suave">{filtro === 'alijo' ? 'No tienes ninguna guardada para este hueco. Añádelas en Alijo.' : 'No hay ninguna con este filtro.'}</p>}
    {corta.length < xs.length && <div><button onClick={() => setTodas(true)}>Ver {xs.length - corta.length} más</button></div>}
    {futuras.length > 0 && filtro === 'todos' && <><h3 class="guia">Para más adelante</h3><div class="cartas">{futuras.map(carta)}{detalle(futuras)}</div></>}
    {f && <p class={`peq ${f.viejo ? 'medio' : 'suave'}`}>Precios del {f.texto}{f.viejo && '. Tienen más de dos días y pueden haber cambiado'}.</p>}
    <Regla /></section>;
}
function Carta({ ctx, r, x, ancha, abierta, pulsar }: { ctx: Contexto; r: Ranura; x: Opcion; ancha: boolean; abierta: boolean; pulsar(): void }) {
  const a = x.alt, f = a && FACIL[a.facilidad], mia = x.x?.de === 'puesta';
  return <button class={`carta ${ancha ? 'ancha' : ''} ${mia ? 'puesta-op' : ''} ${a?.tipo === 'guia' || a?.recomendada ? 'de-guia' : ''}`} aria-expanded={abierta} onClick={pulsar}><Mini o={x.objeto} ranura={r} img={ctx.img} t={ancha ? 60 : 52} />
    <span class="carta-t"><b class={`rareza-${x.objeto.rareza ?? 'normal'}`}>{x.titulo}</b><span class="peq suave"><span class={a?.tipo === 'guia' ? 'guia' : a ? '' : 'naranja'}>{x.etiqueta}</span>{a?.recomendada && <span class="guia">. De internet, {a.recomendada.fuente.replace(/ \(.*\)$/, '')}</span>}{f && <>. <span class={f[1]}>{f[0]}</span></>}{a?.precio && `, ${a.precio.texto}`}</span>
      {!sinPuntos(r) && <Resumen ctx={ctx} r={r} x={x} sueltas={ancha ? 4 : 0} />}{x.x && x.x.falta.length + x.x.rompe.length > 0 && <span class="peq medio">Te faltaría {[...x.x.falta, ...x.x.rompe].join(' y ')}</span>}</span>
    {x.x?.pct != null && <span class="peq suave num" data-info="Parte del BIS|Cuánto te da esta pieza frente a la mejor de tu nivel.">{x.x.pct} %{x.x.dudas.length ? ' ?' : ''}</span>}</button>;
}

// ---------- Vista avanzada ----------
function Avanzada({ ctx, orden, sel, t, abrir, ver, editor, cambiar }: { ctx: Contexto; orden: TierHueco[]; sel: Ranura; t: TierHueco | null; abrir(r: Ranura): void; ver(id: string): void; editor: preact.ComponentChildren; cambiar(): void }) {
  const { p, etapa, img } = ctx, ps = useMemo(() => t ? pasos(t) : [], [t]), [cual, setCual] = useState<string | null>(null), foco = ps.find(x => x.x.id === cual) ?? ps.find(x => x.que === 'mientras') ?? ps[0];
  const cols = useMemo(() => ps.map(x => ({ ...x, filas: new Map(tabla(p, sel, x.x.objeto, DATOS).flatMap(g => g.filas.map(f => [f.clave, f] as const))) })), [p, sel, ps]);
  const mias = useMemo(() => tabla(p, sel, null, DATOS), [p, sel]), v = (n: number, u: string) => `${es(n, 2)}${u === '%' ? ' %' : u}`;
  const todas = useMemo(() => { const m = new Map<string, FilaTabla & { grupo: string }>(); for (const g of mias) for (const f of g.filas) m.set(f.clave, { ...f, grupo: g.nombre }); for (const c of cols) for (const f of c.filas.values()) if (!m.has(f.clave)) m.set(f.clave, { ...f, grupo: 'Otros' }); return [...m.values()]; }, [mias, cols]);
  const dif = (f: FilaTabla | undefined) => f ? redondear(f.despues - f.antes, 2) : 0, cambia = todas.filter(f => cols.some(c => dif(c.filas.get(f.clave)))), igual = todas.filter(f => !cambia.includes(f)), grupos = [...new Set(igual.map(f => f.grupo))];
  const ev = useMemo(() => foco && evaluar(p, etapa, sel, foco.x.objeto, DATOS), [p, etapa, sel, foco]), a = foco?.x.alternativa, o = p.objetos[p.equipo[sel] ?? ''] ?? null;
  return <>
    <div class="tira">{orden.map(y => <button key={y.ranura} aria-pressed={sel === y.ranura} onClick={() => { abrir(y.ranura); setCual(null); }}><Mini o={y.mia?.objeto ?? null} ranura={y.ranura} img={img} t={46} /><span class="peq">{NOMBRE_RANURA[y.ranura]}</span><b class={`t-${y.mia?.nivel ?? 'nada'}`}>{y.mia?.nivel ?? '–'}</b></button>)}</div>
    {editor}
    <div class="avanzada"><section class="pila">
      <div class="fila"><div class="hueco"><h2>{NOMBRE_RANURA[sel]}</h2><p class="suave">Lo que ganas o pierdes con cada opción, y en cuánto te quedas. Pulsa una columna para ver cómo encaja.</p></div><button onClick={cambiar}>Cambiar pieza</button></div>
      <div class="compara-c"><table class="compara"><thead><tr><th /><th class={`r-${o?.rareza ?? 'nada'}`}><div><Mini o={o} ranura={sel} img={img} t={64} /><Letra n={t?.mia?.nivel ?? null} t={26} /><b class={`rareza-${o?.rareza ?? 'normal'}`}>{o?.nombre ?? 'Vacío'}</b><span class="peq suave">La tuya</span></div></th>
        {cols.map(c => <th key={c.que} class={`r-${c.x.objeto.rareza ?? 'nada'} ${foco === ps.find(x => x.que === c.que) ? 'foco' : ''}`}><button onClick={() => setCual(c.x.id)} aria-pressed={foco?.x.id === c.x.id}><Mini o={c.x.objeto} ranura={sel} img={img} t={64} /><Letra n={c.x.nivel} t={26} duda={c.x.dudas.length > 0} /><b class={`rareza-${c.x.objeto.rareza ?? 'normal'}`}>{c.x.titulo}</b><span class={`peq ${c.que === 'bis' ? 'guia' : 'naranja'}`}>{PASO[c.que](p.nivel)}</span></button></th>)}</tr></thead>
        <tbody>{cambia.map(f => <tr key={f.clave}><th><Icono n={f.icono} t={18} c={`c-${f.icono}`} /> {f.que}</th><td>{v(f.antes, f.u)}</td>{cols.map(c => { const y = c.filas.get(f.clave), d = dif(y); return <td key={c.que} class={foco?.que === c.que ? 'foco' : ''}>{!y ? <span class="suave" data-info="Sin calcular|Esta pieza tiene un efecto que no sé calcular.">?</span> : d ? <><b class={d > 0 !== !!f.menos ? 'bien' : 'mal'}>{signo(d, 2)}{f.u === '%' ? ' %' : f.u}</b> <span class="peq">{v(y.despues, f.u)}</span></> : <span class="suave">=</span>}</td>; })}</tr>)}
          {!sinPuntos(sel) && <tr><th><Icono n="nivel" t={18} c="guia" /> Comparado con el BIS</th><td>{t?.mia?.pct != null ? `${t.mia.pct} %` : '–'}</td>{cols.map(c => <td key={c.que} class={foco?.que === c.que ? 'foco' : ''}>{c.x.pct != null ? `${c.x.pct} %` : '–'}</td>)}</tr>}</tbody></table></div>
      {!ps.length && <p class="bien">No tengo nada mejor para este hueco a tu nivel.</p>}
      <div class="igual"><h3>{ps.length ? 'Esto se queda igual con todas' : 'Tus cifras'}</h3><div>{grupos.map(g => <div key={g}><h4 class="guia">{g}</h4>{igual.filter(f => f.grupo === g).map(f => <p key={f.clave}><b>{v(f.antes, f.u)}</b> <span class="peq suave">{/^DPS/.test(f.que) ? f.que : f.que[0]!.toLowerCase() + f.que.slice(1)}</span></p>)}</div>)}</div></div>
      {a && <div class="conseguir aparte"><div><h3>Qué buscar en {foco!.x.titulo.toLowerCase()}</h3>{a.tiers.map((y, i) => <div class="tier" key={i}><Icono n={iconoTexto(y.texto)} t={16} c={`c-${iconoTexto(y.texto)}`} /><span>{y.texto}</span>{y.t && <span class="grado" data-info={`Grado ${y.t} de ${y.de}|El 1 es el mejor. Puede salir en objetos de nivel ${y.nivel} o más.`}>T{y.t}</span>}</div>)}</div>
        <div><h3>Dónde conseguirla</h3><p class="suave">{a.donde ? a.donde.texto : 'No consta qué la suelta.'}{a.precio && ` Ronda ${a.precio.texto}.`}</p><div class="fila"><button onClick={() => ver(foco!.x.id)}>Ver zonas y precio</button><button onClick={() => window.vigia.abrirEnlace('https://www.pathofexile.com/trade2')}>Abrir el mercado</button><button onClick={() => ctx.ir('alijo')}>Ver mi alijo</button></div></div></div>}
      <QueSube ctx={ctx} barras /></section>
      {ev && foco && <section class="tarjeta encaja"><h2>Cómo encaja con tu build</h2><p class="suave">Qué aprovecha tu personaje de {foco.x.titulo.toLowerCase()}</p>{ev.motivos.map(m => <LineaMotivo key={m.clave} m={m} />)}
        {ev.ganas.length > 0 && <p class="peq info">También trae, y no lo sé medir: {ev.ganas.join(' · ')}</p>}{ev.pierdes.length > 0 && <p class="peq medio">Dejas de tener, y no lo sé medir: {ev.pierdes.join(' · ')}</p>}{ev.sinDatos.map(s => <p class="peq suave" key={s}>{s}</p>)}</section>}</div>
    <details><summary>Tabla con todas tus cifras</summary><div style="margin-top:10px"><Tabla ctx={ctx} r="w1" o={null} /></div></details>
  </>;
}

const ICO: Record<string, string> = { s: 'fuerza', d: 'destreza', i: 'inteligencia', f: 'fuego', c: 'hielo', l: 'rayo', x: 'caos', es: 'escudo', ev: 'evasion', ar: 'armadura', spr: 'espiritu', hp: 'vida', dps: 'dagas' };
export const MARCA: Record<Explicacion['estado'], [string, string, string]> = { bien: ['✓', 'bien', 'Bien'], justo: ['!', 'medio', 'Justo'], falta: ['✕', 'mal', 'Te falta'], info: ['', 'suave', ''] };
export const iconoEstadistica = (k: string): string => ICO[k] ?? 'aviso';
