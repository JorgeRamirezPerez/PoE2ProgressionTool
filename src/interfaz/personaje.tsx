// Mi personaje: cómo está cada pieza, los tiers de cada hueco y la comparación completa.
import { abrirAlternativa } from './mercado.ts';
import { Fragment } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { calcular, inventada, NOMBRE_RANURA, type Ranura } from '../nucleo/personaje.ts';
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
import { Detalle, diferencias, FACIL, TIPO, Delta, type Opcion, ponerPieza } from './pieza.tsx';
import { Editor } from './editor.tsx';
import { LineaMotivo, Regla, Tabla } from './niveles.tsx';
import { ARBOL, cuando, DATOS, HABILIDADES } from './datos.ts';
import { Barra, FichaObjeto, Icono, ICONO_CATEGORIA, iconoRanura, iconoTexto, Letra, Mini, Titulo } from './visual.tsx';

const es = (n: number, d = 1) => redondear(n, d).toLocaleString('es', { useGrouping: 'always' } as Intl.NumberFormatOptions);
const signo = (n: number, d = 1) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${es(Math.abs(n), d)}`;
// Posición de cada hueco, con el mismo reparto que el inventario del juego: x, y, ancho y alto.
const ANCHO = 602, ALTO = 525;
const HUECO: Partial<Record<Ranura, [number, number, number, number]>> = {
  w1: [9, 26, 121, 235], w2: [471, 26, 121, 235], helm: [240, 8, 122, 121], body: [240, 140, 122, 180], amulet: [384, 122, 62, 64], ring1: [152, 196, 65, 65], ring2: [384, 196, 62, 64],
  gloves: [95, 270, 122, 121], boots: [384, 270, 122, 121], belt: [240, 330, 122, 61], flask1: [144, 402, 62, 114], flask2: [396, 402, 62, 114], charm1: [215, 431, 53, 56], charm2: [274, 431, 53, 56], charm3: [333, 431, 53, 56],
};
const sinPuntos = (r: Ranura) => /^(flask|charm)/.test(r);
const PLURAL = (r: Ranura): string => /^w/.test(r) ? 'armas' : /^ring/.test(r) ? 'anillos' : /^flask/.test(r) ? 'frascos' : /^charm/.test(r) ? 'viales' : ({ helm: 'cascos', body: 'pecheras', gloves: 'guantes', boots: 'botas', belt: 'cinturones', amulet: 'amuletos' } as Record<string, string>)[r] ?? 'piezas';
const PASO: Record<Paso['que'], (n: number) => string> = { alijo: () => 'Ya la tienes en el alijo', mientras: () => 'Mientras consigues el BIS', bis: n => `La mejor a nivel ${n}` };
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
  const poner = (x: Objeto) => { ponerPieza(ctx, sel, x); setEditar(null); setOpcion(null); };
  if (editar) return <Editor ctx={ctx} r={sel} de={editar === 'actual' ? p.objetos[p.equipo[sel] ?? ''] ?? null : editar} poner={poner} cerrar={() => setEditar(null)} />;
  return <>
    <header class="heroe"><Cifras ctx={ctx} />
      <div class="heroe-d"><div class="heroe-v"><div class="interruptor" role="group" aria-label="Vista">{(['sencilla', 'avanzada'] as const).map(v => <button key={v} aria-pressed={vista === v} onClick={() => setVista(v)}>{v === 'sencilla' ? 'Sencilla' : 'Avanzada'}</button>)}</div>
        {etapa && <button class="guia-c" data-info="Tu build|La etapa de la guía que corresponde a tu nivel." onClick={() => ctx.ir('mejoras')}><span class="peq suave">Guía que sigues</span><b>{etapa.nombre}</b></button>}</div>
        <Resistencias ctx={ctx} /></div></header>
    {vista === 'sencilla' ? <>
      <div class="sencilla">
        <div class="col-eq"><EquipoLista ts={orden} sel={sel} abrir={abrir} img={ctx.img} /><CambioBis prox={prox} /></div>
        <div class="col-inv"><Inventario ctx={ctx} ts={ts} sel={sel} dos={dos} ponerDos={x => { setDos(x); setElegida(x ? 'w3' : 'w1'); setOpcion(null); }} abrir={abrir} />
          <div class="leyenda-t"><span><Letra n="BIS" t={28} /> la mejor a tu nivel</span><span><Letra n="S" t={28} /><Letra n="A" t={28} /> muy buena</span><span><Letra n="B" t={28} /><Letra n="C" t={28} /> mejorable</span><span><Letra n="D" t={28} /> cámbiala</span></div>
          <QueSube ctx={ctx} /></div>
        <Tarjeta ctx={ctx} r={sel} t={t} ver={ver} cambiar={() => setEditar('actual')} detalles={() => setVista('avanzada')} />
      </div>
      <div ref={lista}>{t && <ListaTiers key={sel} ctx={ctx} r={sel} t={t} fila={fila} abierta={opcion} abrir={setOpcion} editar={setEditar} poner={poner} prox={prox.porHueco[sel]} />}</div>
      {tres.length > 0 && <section class="pila"><Titulo i="gemas">Además, sin cambiar de pieza</Titulo>
        <div class="tres">{tres.map((m, i) => <button key={m.id} class="mejora" onClick={() => { ctx.verMejora(m.id); }}><span class="sello"><Icono n={ICONO_CATEGORIA[m.categoria]} t={24} /></span><span class="pila" style="gap:3px"><span class="orden">{i + 1}. {CATEGORIAS[m.categoria].nombre}</span><strong>{m.titulo}</strong><span class="suave">{m.corto}</span></span></button>)}</div></section>}
    </> : <Avanzada ctx={ctx} orden={orden} sel={sel} t={t} prox={prox} abrir={abrir} ver={ver} cambiar={() => setEditar('actual')} />}
  </>;
}
const lista2 = (xs: string[]) => xs.length > 3 ? `${xs.length} huecos` : xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`;

// ---------- Próximo nivel en que cambia el BIS ----------
interface Proximo { nivel: number | null; huecos: Ranura[]; porHueco: Partial<Record<Ranura, { nivel: number; titulo: string }>> }
const NADA: Proximo = { nivel: null, huecos: [], porHueco: {} };
/** Mira los próximos seis niveles poco a poco, para no frenar la pantalla. Lo ya mirado se guarda: son unas sesenta búsquedas. */
const mirado: { de: unknown[]; x: Proximo } = { de: [], x: NADA };
function useProximo(ctx: Contexto, ts: TierHueco[]): Proximo {
  const { p, etapa } = ctx, de = [p, etapa, DATOS.precios, DATOS.recomendados], sirve = () => mirado.de.length > 0 && de.every((y, i) => y === mirado.de[i]), [x, setX] = useState(() => sirve() ? mirado.x : NADA);
  useEffect(() => {
    if (sirve()) { setX(mirado.x); return; }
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
      mirado.de = de; mirado.x = { nivel: Number.isFinite(nivel) ? nivel : null, huecos: rs.filter(r => por[r]?.nivel === nivel), porHueco: por };
      setX(mirado.x);
    };
    const reloj = setTimeout(paso, 500);
    return () => { vivo = false; clearTimeout(reloj); };
  }, de);
  return x;
}

// ---------- Vista sencilla ----------
function Cifras({ ctx }: { ctx: Contexto }) {
  const { p } = ctx, z = ctx.enJuego.zona, t = calcular(p), h = habilidadPrincipal(p), dps = h ? estimar(p, p.equipo, h, ARBOL, HABILIDADES) : null, med = p.mediciones.some(m => m.dps != null && m.habilidad === h);
  return <div><h1>{p.nombre}</h1><p class="suave">{p.ascendencia || p.clase}, nivel {p.nivel}{p.acto ? `, acto ${p.acto}` : ''}</p>{z?.nombre && <p class="suave peq">Última zona: {z.nombre}{z.nivel !== null && `, nivel ${z.nivel}`}</p>}<div class="heroe-c">
    <button onClick={() => ctx.ir('dano')} data-info={`Daño|DPS calculado con lo que llevas${med ? ' y ajustado a lo que mediste en el juego' : ''}.|Púlsalo para ver de dónde sale.`}><span class="peq suave">Daño por segundo</span><b>{dps == null ? '?' : es(dps, 0)}</b><span class="peq suave">{h ? `${h}${med ? '' : ', sin medir'}` : 'Anota tu habilidad'}</span></button>
    <div tabIndex={0} data-info={`Vida y escudo|${t.hp} de vida y ${t.es} de escudo. El escudo se gasta antes que la vida.|El aguante que ves al comparar piezas junta esto con tus resistencias a fuego, hielo y rayo.`}><span class="peq suave">Vida y escudo</span><b>{es(t.hp + t.es, 0)}</b><span class="peq suave">{es(t.hp, 0)} + {es(t.es, 0)}</span></div></div></div>;
}
function Resistencias({ ctx }: { ctx: Contexto }) {
  const { p, estado } = ctx, g = estado.ajustes.reglas, t = calcular(p), xs = Object.fromEntries(explicar(p, g).map(x => [x.clave, x]));
  return <><div class="resis">{(['f', 'c', 'l', 'x'] as const).map(k => { const falta = g.resistenciaPrimerPaso - t[k], i = iconoEstadistica(k), x = xs[k]!; return <div key={k} tabIndex={0} data-info={`${x.titulo}: ${x.valor}|${x.lectura}|${x.quees}`}><Icono n={i} t={24} /><div><div class="cifra"><span>{{ f: 'Fuego', c: 'Hielo', l: 'Rayo', x: 'Caos' }[k]}</span><b class={falta <= 0 ? 'bien' : k === 'x' ? '' : 'mal'}>{t[k]} %</b></div><Barra v={t[k]} max={g.resistenciaObjetivo} marca={g.resistenciaPrimerPaso} c={i} /></div></div>; })}</div>
    <p class="peq suave nota">La marca es el {g.resistenciaPrimerPaso} %, tu primera meta.</p></>;
}
/** El próximo nivel en que alguna pieza tiene un BIS nuevo. */
const CambioBis = ({ prox }: { prox: Proximo }) => prox.nivel ? <section class="panel proximo"><Icono n="nivel" t={28} /><p class="hueco"><b>En el nivel {prox.nivel} cambia el BIS</b> de {lista2(prox.huecos.map(r => NOMBRE_RANURA[r].toLowerCase()))}. Te avisaré en cuanto subas.</p></section> : null;
function EquipoLista({ ts, sel, abrir, img }: { ts: TierHueco[]; sel: Ranura; abrir(r: Ranura): void; img: Contexto['img'] }) {
  return <section class="panel"><h2>Tu equipo</h2><p class="peq suave">Cuánto da cada pieza frente a la mejor</p>
    <div class="equipo-l">{[...ts].reverse().map(t => { const n = t.mia?.nivel ?? null; return <button key={t.ranura} aria-pressed={sel === t.ranura} onClick={() => abrir(t.ranura)}><Mini o={t.mia?.objeto ?? null} ranura={t.ranura} img={img} t={42} /><span><span class="cifra"><span>{NOMBRE_RANURA[t.ranura]}</span><span>{t.mia?.pct != null ? `${t.mia.pct} %` : t.mia ? '?' : ''}</span></span><span class="barra"><i class={`b-${n ?? 'nada'}`} style={{ width: `${t.mia?.pct ?? 0}%` }} /></span><span class="peq suave">{t.mia?.titulo ?? 'Vacío'}</span></span><Letra n={n} t={30} duda={!!t.mia?.dudas.length} /></button>; })}</div></section>;
}
function Inventario({ ctx, ts, sel, dos, ponerDos, abrir }: { ctx: Contexto; ts: TierHueco[]; sel: Ranura; dos: boolean; ponerDos(x: boolean): void; abrir(r: Ranura): void }) {
  const { p, img } = ctx, t = calcular(p), vida = explicar(p, ctx.estado.ajustes.reglas).find(x => x.clave === 'hp');
  const real = (r: Ranura): Ranura => dos && r === 'w1' ? 'w3' : dos && r === 'w2' ? 'w4' : r;
  const letra = (r: Ranura): Nivel | null => (ts.find(t => t.ranura === r) ?? (r === 'w3' || r === 'w4' ? ts.find(t => t.ranura === (r === 'w3' ? 'w1' : 'w2')) : undefined))?.mia?.nivel ?? null;
  return <section class="panel inventario" aria-label="Lo que llevas puesto"><div class="caja-inv" style={{ aspectRatio: `${ANCHO} / ${ALTO}` }}>
    {(['w1', 'w2'] as const).map(a => <div key={a} class="sets" style={{ left: `${100 * HUECO[a]![0] / ANCHO}%`, width: `${100 * 121 / ANCHO}%` }}>{[false, true].map(x => <button key={String(x)} aria-pressed={dos === x} data-info={`Set de armas ${x ? 'II' : 'I'}|El juego te deja llevar dos parejas de armas y cambiar entre ellas.`} onClick={() => ponerDos(x)}>{x ? 'II' : 'I'}</button>)}</div>)}
    {(Object.entries(HUECO) as [Ranura, [number, number, number, number]][]).map(([r0, [x, y, w, h]]) => {
      const r = real(r0), o = p.objetos[p.equipo[r] ?? ''] ?? null, src = img(o), m = letra(r);
      return <button key={r0} class={`hueco-obj r-${o?.rareza ?? 'nada'}`} aria-pressed={sel === r} aria-label={`${NOMBRE_RANURA[r]}: ${o?.nombre ?? 'vacío'}${m ? `. Tier ${m}` : ''}`} data-objeto={o?.id} data-info={o ? undefined : `${NOMBRE_RANURA[r]}|No llevas nada aquí.`}
        style={{ left: `${100 * x / ANCHO}%`, top: `${100 * y / ALTO}%`, width: `${100 * w / ANCHO}%`, height: `${100 * h / ALTO}%` }} onClick={() => abrir(r)}>
        {src ? <img src={src} alt="" /> : <Icono n={iconoRanura(r)} t={w > 80 ? 56 : 30} />}{m && <Letra n={m} t={w < 80 ? 31 : 36} />}</button>;
    })}
    <Orbe clase="vida" v={t.hp} extra={t.es} x={vida} /><Orbe clase="mana" v={t.m} />
  </div></section>;
}
function Orbe({ clase, v, extra, x }: { clase: 'vida' | 'mana'; v: number; extra?: number; x?: Explicacion | undefined }) {
  return <div class={`orbe total ${clase}`} data-info={clase === 'vida' ? `Vida ${v} · Escudo ${extra}|${x?.lectura}|Tu escudo de energía se gasta antes que la vida.` : `Maná ${v}|Lo gastas al usar habilidades. Cada punto de inteligencia da 2.`}><img src={`piezas/orbe-${clase}-vacio.webp`} alt="" /><img src={`piezas/orbe-${clase}-lleno.webp`} alt="" /><b>{es(v, 0)}</b><span>{clase === 'vida' ? 'Vida' : 'Maná'}</span></div>;
}
function QueSube({ ctx }: { ctx: Contexto }) {
  const h = habilidadPrincipal(ctx.p), d = useMemo(() => h ? analizar(ctx.p, h, ARBOL, HABILIDADES) : null, [ctx.p, h]);
  if (!d || typeof d === 'string' || !d.pruebas.length) return null;
  const xs = d.pruebas.slice(0, 4);
  return <section class="panel que-sube"><h2>Lo que más sube tu daño</h2><p class="peq suave">En cualquier pieza</p><div>{xs.map(x => <div key={x.nombre}><Icono n={x.icono} t={28} /><span><b class="bien grande">+{es(x.pct)} %</b><span>{x.nombre}</span><Barra v={x.pct} max={xs[0]!.pct} c="bien" /></span></div>)}</div></section>;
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
const opcionDe = (x: Calificada): Opcion => ({ id: x.id, titulo: x.titulo, etiqueta: x.de === 'puesta' ? 'La tuya, la llevas puesta' : x.de === 'tuya' ? inventada(x.objeto) ? 'La escribiste tú, para comparar' : 'En tu alijo' : TIPO[x.alternativa!.tipo], objeto: x.objeto, alt: x.alternativa, x });
function Tarjeta({ ctx, r, t, ver, cambiar, detalles }: { ctx: Contexto; r: Ranura; t: TierHueco | null; ver(id: string): void; cambiar(): void; detalles(): void }) {
  const o = ctx.p.objetos[ctx.p.equipo[r] ?? ''] ?? null, ps = useMemo(() => t ? pasos(t) : [], [t]), [ficha, setFicha] = useState(false), meta = ps.find(x => x.que === 'mientras') ?? ps.at(-1), hoy = ps.find(x => x.que === 'alijo');
  const porque = useMemo(() => meta && !sinPuntos(r) ? evaluar(ctx.p, ctx.etapa, r, meta.x.objeto, DATOS).motivos.filter(m => m.bueno && m.uso === 'mucho').slice(0, 2) : [], [ctx.p, ctx.etapa, r, meta]);
  // Lo que cambia hoy con la del alijo. Las filas que repiten otra cifra sobran aquí.
  const hoyCambia = useMemo(() => hoy ? tabla(ctx.p, r, hoy.x.objeto, DATOS).flatMap(g => g.filas).filter(f => redondear(f.despues - f.antes, 2) && !/^(golpe|recibe-|reserva|aumento|w\d)/.test(f.clave)).slice(0, 5) : [], [ctx.p, r, hoy]);
  const n = t?.mia?.nivel ?? null, v = (x: number, u: string) => `${es(x)}${u === '%' ? ' %' : u}`;
  return <section class="tarjeta elige">
    <div class="cabeza"><Mini o={o} ranura={r} img={ctx.img} t={88} /><div><span class="peq suave">{NOMBRE_RANURA[r]}</span><h2>{o?.nombre ?? 'Vacío'}</h2><p>{o ? n ? `${OPINION[n][0]!.toUpperCase()}${OPINION[n].slice(1)}.` : sinPuntos(r) ? 'No es la que pide la guía.' : 'No la sé puntuar.' : 'No llevas nada aquí.'} {o && <button class="enlace" aria-expanded={ficha} onClick={() => setFicha(!ficha)}>{ficha ? 'Ocultar ficha' : 'Ver ficha'}</button>}</p></div><Letra n={n} t={58} duda={!!t?.mia?.dudas.length} /></div>
    {ficha && o && <FichaObjeto o={o} img={ctx.img} />}
    <div class="separador" />
    {ps.length > 0 ? <div class="pasos-t">{ps.map(({ que, x }) => <button key={que} onClick={() => ver(x.id)}><Mini o={x.objeto} ranura={r} img={ctx.img} t={62} /><span><span class="peq suave">{PASO[que](ctx.p.nivel)}</span><b class={`rareza-${x.objeto.rareza ?? 'normal'}`}>{x.titulo}</b>{sinPuntos(r) ? null : <Resumen ctx={ctx} r={r} x={opcionDe(x)} />}{x.rompe.length + x.falta.length > 0 && <span class="peq medio">Te faltaría {[...x.falta, ...x.rompe].join(' y ')}</span>}</span><Letra n={x.nivel} t={42} duda={x.dudas.length > 0} /></button>)}</div>
      : <p>{n === 'BIS' ? 'No hay nada mejor a tu nivel. Puedes dejar este hueco.' : ctx.etapa ? 'No tengo una opción mejor para este hueco.' : 'Importa la build para ver opciones.'}</p>}
    {porque.length > 0 && <div class="por-que"><h4>Por qué le sirve a tu build</h4>{porque.map(m => <p key={m.clave}><b>{m.que}.</b> {m.porque}</p>)}</div>}
    {hoy && hoyCambia.length > 0 && <div class="si-pones"><h4>Si te pones hoy {hoy.x.titulo}</h4>{hoyCambia.map(f => <div class="cifra" key={f.clave}><span>{f.que}</span><span><span class="suave">{v(f.antes, f.u)} a </span><b class={f.despues > f.antes !== !!f.menos ? 'bien' : 'mal'}>{v(f.despues, f.u)}</b></span></div>)}</div>}
    <div class="botones"><button class="fuerte" aria-label="Ver todos los detalles" onClick={detalles}>Ver los detalles</button><button onClick={cambiar}>Cambiar pieza</button></div>
  </section>;
}

// ---------- Lista de tiers ----------
type Filtro = 'todos' | 'farmear' | 'comprar' | 'alijo';
const FILTRO: Record<Filtro, [string, (x: Opcion) => boolean]> = { todos: ['Todos', () => true], farmear: ['Para farmear', x => !!x.alt?.donde], comprar: ['Para comprar', x => !!x.alt && (x.alt.tipo !== 'unica' || !!x.alt.precio)], alijo: ['En mi alijo', x => !x.alt] };
const VISIBLES = 12;
function ListaTiers({ ctx, r, t, fila, abierta, abrir, editar, poner, prox }: { prox: { nivel: number; titulo: string } | undefined; ctx: Contexto; r: Ranura; t: TierHueco; fila: FilaPieza | undefined; abierta: string | null; abrir(id: string | null): void; editar(o: Objeto): void; poner(o: Objeto): void }) {
  const [filtro, setFiltro] = useState<Filtro>('todos'), [todas, setTodas] = useState(false), xs = t.opciones.map(opcionDe).filter(FILTRO[filtro][1]);
  const corta = xs.filter((x, i) => todas || i < VISIBLES || x.x?.de === 'puesta' || x.id === abierta), grupos = [...NIVELES, null].map(n => ({ n, xs: corta.filter(x => x.x!.nivel === n) })), sigue = grupos.slice(2).find(g => g.n && g.xs.length)?.n;
  const futuras = t.futuro.map(({ nivel, titulo, alternativa: a }): Opcion => ({ id: a.id, titulo, etiqueta: nivel == null ? 'Ideal de la guía: pide más de lo que da un afijo' : nivel > ctx.p.nivel ? `Desde el nivel ${nivel}` : 'Más adelante', objeto: a.objeto!, alt: a, x: null }));
  const carta = (x: Opcion) => <Carta key={x.id} ctx={ctx} r={r} x={x} ancha={x.x?.nivel === 'BIS'} abierta={abierta === x.id} pulsar={() => abrir(abierta === x.id ? null : x.id)} />;
  const detalle = (ys: Opcion[]) => { const x = ys.find(y => y.id === abierta); return x && <div class="detalle-t"><Detalle x={x} ctx={ctx} r={r} fila={fila} editar={editar} poner={poner} /></div>; };
  const f = DATOS.precios && cuando(DATOS.precios.fecha);
  // Dos letras seguidas con una sola pieza caben en la misma fila.
  const llenos = grupos.filter(g => g.xs.length), media = new Set<Nivel | null>();
  for (let i = 0; i + 1 < llenos.length; i++) { const [a, b] = [llenos[i]!, llenos[i + 1]!]; if ([a, b].every(g => g.n && g.n !== 'BIS' && g.xs.length === 1 && g.xs[0]!.id !== abierta && !media.has(g.n))) { media.add(a.n); media.add(b.n); } }
  const sinS = filtro === 'todos' && !sinPuntos(r) && sigue && !grupos[1]!.xs.length;
  return <section class="panel lista-tiers pila"><div class="fila"><div class="hueco"><h2>{PLURAL(r)[0]!.toUpperCase() + PLURAL(r).slice(1)} para tu build</h2><p class="suave">La letra compara cada pieza con la mejor de tu nivel. Pulsa una para ver el detalle.</p></div>
    <div class="filtros" role="group" aria-label="Filtrar">{(Object.keys(FILTRO) as Filtro[]).map(k => <button key={k} aria-pressed={filtro === k} onClick={() => setFiltro(k)}>{FILTRO[k][0]}</button>)}</div></div>
    <div class="tiers-r">{llenos.map(g => <div class={`tier-g l-${g.n ?? 'nada'} ${media.has(g.n) ? 'media' : ''}`} key={g.n ?? 'x'}><div class="tier-l" role="heading" aria-level={3} aria-label={g.n ? `Tier ${g.n}` : 'Sin puntuar'}><Letra n={g.n} t={50} /></div><div class="cartas">{g.xs.map(carta)}{detalle(g.xs)}</div></div>)}</div>
    {!xs.length && <p class="suave">{filtro === 'alijo' ? 'No tienes ninguna guardada para este hueco. Añádelas en Alijo.' : 'No hay ninguna con este filtro.'}</p>}
    {futuras.length > 0 && filtro === 'todos' && <><h4>Para más adelante</h4><div class="cartas">{futuras.map(carta)}{detalle(futuras)}</div></>}
    <div class="pie-t">{sinS && <span>Ahora mismo no hay ninguna de nivel S.</span>}{prox && <span><Icono n="nivel" t={20} /> A nivel {prox.nivel} cambia la mejor: {prox.titulo === t.bis?.titulo ? 'puede salir con mejores cifras.' : `pasa a ser ${prox.titulo}.`}</span>}{f && <span class={f.viejo ? 'medio' : ''}>Precios del {f.texto}{f.viejo && '. Tienen más de dos días y pueden haber cambiado'}.</span>}<span class="hueco" />{corta.length < xs.length && <div class="fila"><button onClick={() => setTodas(true)}>Ver {xs.length - corta.length} más</button></div>}</div>
    <Regla /></section>;
}
function Carta({ ctx, r, x, ancha, abierta, pulsar }: { ctx: Contexto; r: Ranura; x: Opcion; ancha: boolean; abierta: boolean; pulsar(): void }) {
  const a = x.alt, f = a && FACIL[a.facilidad], mia = x.x?.de === 'puesta';
  return <button class={`carta ${ancha ? 'ancha' : ''} ${mia ? 'puesta-op' : ''} ${a?.tipo === 'guia' || a?.recomendada ? 'de-guia' : ''}`} aria-expanded={abierta} onClick={pulsar}><Mini o={x.objeto} ranura={r} img={ctx.img} t={62} />
    <span class="carta-t"><b class={`rareza-${x.objeto.rareza ?? 'normal'}`}>{x.titulo}</b><span class="peq suave"><span class={a?.tipo === 'guia' ? 'guia' : a ? '' : 'naranja'}>{x.etiqueta}</span>{a?.recomendada && <span class="guia">. De internet, {a.recomendada.fuente.replace(/ \(.*\)$/, '')}</span>}{f && <>. <span class={f[1]}>{f[0]}</span></>}{a?.precio && `, ${a.precio.texto}`}</span>
      {!sinPuntos(r) && <Resumen ctx={ctx} r={r} x={x} sueltas={ancha ? 4 : 0} />}{x.x && x.x.falta.length + x.x.rompe.length > 0 && <span class="peq medio">Te faltaría {[...x.x.falta, ...x.x.rompe].join(' y ')}</span>}</span>
    {x.x?.pct != null && <span class="peq suave num" data-info="Parte del BIS|Cuánto te da esta pieza frente a la mejor de tu nivel.">{x.x.pct} %{x.x.dudas.length ? ' ?' : ''}</span>}</button>;
}

// ---------- Vista avanzada ----------
function Avanzada({ ctx, orden, sel, t, prox, abrir, ver, cambiar }: { prox: Proximo; ctx: Contexto; orden: TierHueco[]; sel: Ranura; t: TierHueco | null; abrir(r: Ranura): void; ver(id: string): void; cambiar(): void }) {
  const { p, etapa, img } = ctx, ps = useMemo(() => t ? pasos(t) : [], [t]), [cual, setCual] = useState<string | null>(null), foco = ps.find(x => x.x.id === cual) ?? ps.find(x => x.que === 'mientras') ?? ps[0];
  const cols = useMemo(() => ps.map(x => ({ ...x, filas: new Map(tabla(p, sel, x.x.objeto, DATOS).flatMap(g => g.filas.map(f => [f.clave, f] as const))) })), [p, sel, ps]);
  const mias = useMemo(() => tabla(p, sel, null, DATOS), [p, sel]), v = (n: number, u: string) => `${es(n, 2)}${u === '%' ? ' %' : u}`;
  const todas = useMemo(() => { const m = new Map<string, FilaTabla & { grupo: string }>(); for (const g of mias) for (const f of g.filas) m.set(f.clave, { ...f, grupo: g.nombre }); for (const c of cols) for (const f of c.filas.values()) if (!m.has(f.clave)) m.set(f.clave, { ...f, grupo: 'Otros' }); return [...m.values()]; }, [mias, cols]);
  const dif = (f: FilaTabla | undefined) => f ? redondear(f.despues - f.antes, 2) : 0, cambia = todas.filter(f => cols.some(c => dif(c.filas.get(f.clave)))), igual = todas.filter(f => !cambia.includes(f) && !(f.clave === 'w3' && p.equipo.w3 === p.equipo.w1) && !(f.clave === 'w4' && p.equipo.w4 === p.equipo.w2)), grupos = [...new Set(igual.map(f => f.grupo))], cuantas = (g: string) => igual.filter(f => f.grupo === g).length, corto = grupos.filter(g => g !== 'Otros').sort((x, y) => cuantas(x) - cuantas(y))[0];
  const ev = useMemo(() => foco && evaluar(p, etapa, sel, foco.x.objeto, DATOS), [p, etapa, sel, foco]), a = foco?.x.alternativa, o = p.objetos[p.equipo[sel] ?? ''] ?? null;
  return <>
    <div class="avanzada"><div class="col-eq"><EquipoLista ts={orden} sel={sel} abrir={x => { abrir(x); setCual(null); }} img={img} /><CambioBis prox={prox} /><QueSube ctx={ctx} /></div>
      <div class="col-tab"><section class="panel"><div class="fila"><div class="hueco"><h2>{NOMBRE_RANURA[sel]}</h2><p class="suave">Lo que ganas o pierdes con cada opción, y en cuánto te quedas</p></div><button onClick={cambiar}>Cambiar pieza</button></div>
      <div class="compara-c"><table class="compara"><thead><tr><th /><th><div><Mini o={o} ranura={sel} img={img} t={64} /><Letra n={t?.mia?.nivel ?? null} t={32} duda={!!t?.mia?.dudas.length} /><b class={`rareza-${o?.rareza ?? 'normal'}`}>{o?.nombre ?? 'Vacío'}</b><span class="peq suave">La tuya</span></div></th>
        {cols.map(c => <th key={c.que} class={foco?.que === c.que ? 'foco' : ''}><button onClick={() => setCual(c.x.id)} aria-pressed={foco?.x.id === c.x.id} data-info={`${c.x.titulo}|Pulsa para ver cómo encaja con tu build.`}><Mini o={c.x.objeto} ranura={sel} img={img} t={64} /><Letra n={c.x.nivel} t={32} duda={c.x.dudas.length > 0} /><b class={`rareza-${c.x.objeto.rareza ?? 'normal'}`}>{c.x.titulo}</b><span class="peq suave">{PASO[c.que](p.nivel)}</span></button></th>)}</tr></thead>
        <tbody>{[...new Set(cambia.map(f => f.grupo))].flatMap(g => [<tr key={g} class="gt"><th colSpan={2 + cols.length}>{g}</th></tr>, ...cambia.filter(f => f.grupo === g).map(f => <tr key={f.clave}><th><Icono n={f.icono} t={20} c={`c-${f.icono}`} /> {f.que}</th><td>{v(f.antes, f.u)}</td>{cols.map(c => { const y = c.filas.get(f.clave), d = dif(y); return <td key={c.que} class={foco?.que === c.que ? 'foco' : ''}>{!y ? <span data-info="Sin calcular|Esta pieza tiene un efecto que no sé calcular.">?</span> : d ? <><b class={d > 0 !== !!f.menos ? 'bien' : 'mal'}>{signo(d, 2)}{f.u === '%' ? ' %' : f.u}</b> <span>{v(y.despues, f.u)}</span></> : <span class="sin">igual</span>}</td>; })}</tr>)])}
          {!sinPuntos(sel) && <tr class="fin"><th><Icono n="nivel" t={20} /> Comparado con el BIS</th>{[t?.mia ?? null, ...cols.map(c => c.x)].map((x, i) => <td key={i} class={i && foco?.que === cols[i - 1]!.que ? 'foco' : ''}>{x?.pct != null ? <><span>{x.pct} %</span><span class="barra"><i class={`b-${x.nivel}`} style={{ width: `${x.pct}%` }} /></span></> : '–'}</td>)}</tr>}</tbody></table></div>
      {!ps.length && <p class="bien">No tengo nada mejor para este hueco a tu nivel.</p>}</section>
      {a && a.tiers.length > 0 && <section class="panel"><h2>Qué buscar</h2><p class="suave">{foco!.x.titulo}</p><div class="busca" style="margin-top:12px">{a.tiers.map((y, i) => <div class="tier" key={i}><Icono n={iconoTexto(y.texto)} t={22} c={`c-${iconoTexto(y.texto)}`} /><span>{y.texto}</span>{y.t && <span class="grado" data-info={`Grado ${y.t} de ${y.de}|El 1 es el mejor. Puede salir en objetos de nivel ${y.nivel} o más.`}>T{y.t}</span>}</div>)}</div></section>}</div>
      <div>{ev && foco && <section class="panel"><h2>Cómo encaja con tu build</h2><p class="suave">{foco.x.titulo}</p><div class="separador" style="margin:14px 0 4px" />{ev.motivos.map(m => <LineaMotivo key={m.clave} m={m} />)}
        {ev.ganas.length > 0 && <div class="ojo"><b>También trae, y no lo sé medir</b>{ev.ganas.join(' · ')}</div>}{ev.pierdes.length > 0 && <div class="ojo"><b>Dejas de tener, y no lo sé medir</b>{ev.pierdes.join(' · ')}</div>}{ev.sinDatos.map(s => <p class="peq suave" key={s} style="margin-top:8px">{s}</p>)}</section>}
        {a && <section class="panel pila"><h2>Dónde conseguirla</h2><p class="suave">{a.donde ? a.donde.texto : 'No consta qué la suelta.'}{a.precio && ` Ronda ${a.precio.texto}.`}</p><div class="botones"><button class="fuerte" onClick={() => ver(foco!.x.id)}>Ver zonas y precio</button><button onClick={() => abrirAlternativa(foco!.x.alternativa, foco!.x.objeto, p.nivel)}>Abrir el mercado</button><button onClick={() => ctx.ir('alijo')}>Ver mi alijo</button></div></section>}</div></div>
    <section class="panel igual"><h2>{ps.length ? 'Se queda igual con todas' : 'Tus cifras'}</h2><div>{grupos.filter(g => g !== 'Otros' || grupos.length === 1).map(g => g === corto && grupos.includes('Otros') ? [g, 'Otros'] : [g]).map(gs => <div key={gs[0]} class={igual.filter(f => f.grupo === gs[0]).length > 6 ? 'larga' : ''}>{gs.map(g => <Fragment key={g}><h4>{g}</h4>{igual.filter(f => f.grupo === g).map(f => <p key={f.clave}><b>{v(f.antes, f.u)}</b> {/^DPS/.test(f.que) ? f.que : f.que[0]!.toLowerCase() + f.que.slice(1)}</p>)}</Fragment>)}</div>)}</div>
    <details><summary>Tabla con todas tus cifras</summary><div style="margin-top:10px"><Tabla ctx={ctx} r="w1" o={null} /></div></details></section>
  </>;
}

const ICO: Record<string, string> = { s: 'fuerza', d: 'destreza', i: 'inteligencia', f: 'fuego', c: 'hielo', l: 'rayo', x: 'caos', es: 'escudo', ev: 'evasion', ar: 'armadura', spr: 'espiritu', hp: 'vida', dps: 'dagas' };
export const MARCAS: Record<Explicacion['estado'], [string, string, string]> = { bien: ['✓', 'bien', 'Bien'], justo: ['!', 'medio', 'Justo'], falta: ['✕', 'mal', 'Te falta'], info: ['', 'suave', ''] };
export const iconoEstadistica = (k: string): string => ICO[k] ?? 'libro';
