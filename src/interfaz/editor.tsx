// Cambiar una pieza: copiada del juego, del alijo o hecha a mano, con lo que suma cada propiedad.
import { BotonCopiado } from './permisos.tsx';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { guardados, INVENTADA, NOMBRE_RANURA, RANURAS, type Personaje, type Ranura } from '../nucleo/personaje.ts';
import { redondear } from '../nucleo/modificadores.ts';
import { otraArma } from '../nucleo/recomendar.ts';
import { conHuecos, leerObjeto, separarObjetos, type Objeto } from '../nucleo/objetos.ts';
import { afijosDe, ambos, buscarBase, nombrar, sinCifras, conTirada, gradoDe, mejorTier, montar, type Afijo, type Base, type Tier } from '../nucleo/catalogo.ts';
import { ELEMENTAL } from '../nucleo/alternativas.ts';
import { medirEn, tierDe, type Valor } from '../nucleo/tiers.ts';
import { evaluar, type Evaluacion } from '../nucleo/recomendar.ts';
import { Aviso, type Contexto } from './comunes.tsx';
import { CATALOGO, DATOS } from './datos.ts';
import { Delta, diferencias, encaja, type Dif } from './pieza.tsx';
import { runasPara } from '../nucleo/runas.ts';
import { abrirComo } from './mercado.ts';
import { FichaObjeto, Icono, iconoTexto, Letra, Mini } from './visual.tsx';

/** Marca que lleva la línea de una runa en el texto del objeto. */
const RUNA = / \((?:rune|runa)\)$/;
interface Linea { texto: string; tipo?: 'prefijo' | 'sufijo' }
const RAREZA = [['Normal', 'Normal'], ['Magic', 'Magic'], ['Rare', 'Rare'], ['Unique', 'Unique']] as const;
type Rareza = typeof RAREZA[number][0];
type Modo = 'copiar' | 'alijo' | 'mano';
const es = (n: number, d = 1) => redondear(n, d).toLocaleString('es', { useGrouping: 'always' } as Intl.NumberFormatOptions);
const conSigno = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${es(Math.abs(n))} %`;
const sinRango = (s: string) => s.replace(/(\d)\([^)]*\)/g, '$1');
const texto = (t: Tier) => t.en;
const enLinea = (s: string) => s.replace(/\n/g, ' · ');
const visible = (a: Afijo) => sinCifras(a.tiers[0]!.en);
/** «De 80 a 99» o «De 4 a 6 hasta 8 a 11». */
const rango = (t: Tier) => t.rangos.length ? `De ${t.rangos.map(([a, b]) => a === b ? es(a) : `${es(a)} a ${es(b)}`).join(' hasta ')}` : '';

/** Con `guardar`, edita una pieza del alijo en vez de cambiar la que llevas. */
export function Editor({ ctx, r, de, poner, guardar, cerrar }: { ctx: Contexto; r: Ranura; de: Objeto | null; poner(o: Objeto): void; guardar?(o: Objeto): void; cerrar(): void }) {
  const { p, etapa, img } = ctx, actual = p.objetos[p.equipo[r] ?? ''] ?? null;
  const [modo, setModo] = useState<Modo>('mano'), [partida, setPartida] = useState<Objeto | null>(de), [o, setO] = useState<Objeto | null>(null), [pegado, setPegado] = useState('');
  useEffect(() => { document.querySelector('.cuerpo')?.scrollTo(0, 0); }, []);
  const medir = useMemo(() => medirEn(p, etapa, r, DATOS), [p, etapa, r]);
  const suyas = useMemo(() => { const puesto = new Set(RANURAS.map(x => p.equipo[x])); return guardados(p).filter(x => !puesto.has(x.id) && encaja(x, r) && !otraArma(p, x)).map(x => ({ x, v: medir(x) })).sort((a, b) => b.v.valor - a.v.valor); }, [p, r, medir]);
  const leido = useMemo(() => pegado.trim() ? nombrar(CATALOGO, leerObjeto(separarObjetos(pegado)[0] ?? pegado)) : null, [pegado]);
  const ir = (m: Modo) => { setModo(m); if (m !== 'mano') setO(null); };
  useEffect(() => { if (modo === 'copiar') setO(leido?.clase && encaja(leido, r) ? leido : null); }, [leido, modo]);
  const retocar = () => { setPartida(o); setModo('mano'); };
  const MODOS: [Modo, string, string, string][] = [['copiar', 'precision', 'Copiarla del juego', 'Ctrl+Alt+C sobre el objeto'], ['alijo', 'alijo', 'Cogerla de mi alijo', suyas.length ? `Tienes ${suyas.length} para este hueco` : 'No tienes ninguna guardada'], ['mano', 'probar', 'Hacerla a mano', 'Elige base y propiedades con sus tiers']];
  return <>
    <header class="quien"><div><span class="suave">{guardar ? 'Mi alijo' : `${p.nombre}, ${NOMBRE_RANURA[r].toLowerCase()}`}</span><h1>{!guardar ? 'Cambiar una pieza' : de ? `Editar ${de.nombre}` : 'Añadir a mi alijo'}</h1></div><span class="hueco" /><button onClick={cerrar}>{guardar ? 'Volver sin guardar' : 'Volver a mi personaje'}</button></header>
    <div class="modos" role="tablist">{MODOS.filter(x => !guardar || x[0] !== 'alijo').map(([k, i, n, sub]) => <button key={k} role="tab" aria-label={n} aria-selected={modo === k} onClick={() => ir(k)}><Icono n={i} t={28} /><span><b>{n}</b><span class="peq suave">{sub}</span></span></button>)}</div>
    <div class="editor-z"><div class="pila">
      {modo === 'copiar' && <section class="tarjeta pila"><p>En el juego, pon el cursor sobre la pieza y pulsa Ctrl+Alt+C. Así se copian también los grados (Tier) de cada propiedad.</p>
        <textarea rows={7} aria-label="Texto de la pieza" placeholder="Pega aquí el texto" value={pegado} onInput={e => setPegado(e.currentTarget.value)} />
        <div class="fila"><BotonCopiado ctx={ctx} t="Usar lo último copiado" leer={setPegado} />{o && <button onClick={retocar}>Retocarla a mano</button>}</div>
        {leido && !o && <Aviso mal>{leido.clase ? 'Esa pieza no va en este hueco.' : 'No reconozco el texto. Cópialo desde el juego con el cursor sobre el objeto.'}</Aviso>}{o && <FichaObjeto o={o} img={img} />}</section>}
      {modo === 'alijo' && (suyas.length ? <div class="cartas dos-c">{suyas.map(({ x, v }) => <button key={x.id} class="carta" aria-pressed={o?.id === x.id} onClick={() => setO(x)}><Mini o={x} img={img} t={52} /><span class="carta-t"><b class={`rareza-${x.rareza ?? 'normal'}`}>{x.nombre}</b><span class="cambia">{v.partes.dano ? <span><b>{conSigno(v.partes.dano)}</b> daño</span> : null}{v.partes.aguante ? <span><b>{conSigno(v.partes.aguante)}</b> aguante</span> : null}{!v.partes.dano && !v.partes.aguante && <span class="suave">Ni daño ni aguante</span>}</span>{x.donde && <span class="peq suave">{x.donde}</span>}</span></button>)}</div>
        : <p class="suave">No tienes ninguna guardada para este hueco. Añádelas en Alijo.</p>)}
      {modo === 'mano' && <AMano key={partida?.id ?? 'nueva'} ctx={ctx} r={r} de={partida} medir={medir} dar={setO} />}
    </div>
    <Resultado ctx={ctx} r={r} o={o} actual={actual} medir={medir} poner={poner} dar={guardar} nuevo={!de} /></div>
  </>;
}

/** Lo que cambia al ponerse una pieza: daño, aguante, cifras, requisitos y lo que no se sabe calcular. */
export function Efecto({ p, x, o }: { p: Personaje; x: { ev: Evaluacion; ds: Dif[]; v: Valor }; o: Objeto }) {
  const dps = x.ds.find(d => /^DPS/.test(d.que)), falta = [...x.v.falta, ...x.v.rompe], tono = (n: number | null) => !n ? 'suave' : n < 0 ? 'mal' : 'bien';
  return <>
    <div class="dos-cifras"><div><b class={tono(x.ev.dano)}>{x.ev.dano == null ? '?' : x.ev.dano ? conSigno(x.ev.dano) : 'Igual'}</b><span class="peq suave">Daño{dps ? `, ${es(dps.despues, 0)}` : x.ev.dano == null ? ', sin calcular' : ''}</span></div><div><b class={tono(x.ev.aguante)}>{x.ev.aguante ? conSigno(x.ev.aguante) : 'Igual'}</b><span class="peq suave">Aguante elemental</span></div></div>
    <div>{x.ds.filter(d => d !== dps).map(d => <div class="dif" key={d.que}><Icono n={d.icono} t={18} c={`c-${d.icono}`} /><span>{d.que}</span><span><Delta d={d} /> <span class="peq">{es(d.despues, 2)}{d.u === '%' ? ' %' : d.u}</span></span></div>)}{!x.ds.length && <p class="suave">No cambia ninguna cifra.</p>}</div>
    {x.v.dudas.length > 0 && <Aviso>No sé calcular esto, así que la letra no lo cuenta: {x.v.dudas.join(' · ')}</Aviso>}
    {falta.length || (o.req.lvl ?? 0) > p.nivel ? <Aviso mal>{(o.req.lvl ?? 0) > p.nivel ? `Pide nivel ${o.req.lvl}. ` : ''}{falta.length > 0 && `Te faltaría ${falta.join(' y ')}.`}</Aviso> : <p class="suave aparte"><Icono n="subir" t={18} c="guia" /> Cumples los requisitos{o.req.lvl ? `: pide nivel ${o.req.lvl}` : ''} y ninguna otra pieza se queda sin atributos.</p>}
  </>;
}
/** La letra de la pieza y lo que cambia frente a la que llevas. */
function Resultado({ ctx, r, o, actual, medir, poner, dar, nuevo }: { dar: ((o: Objeto) => void) | undefined; nuevo: boolean; ctx: Contexto; r: Ranura; o: Objeto | null; actual: Objeto | null; medir(o: Objeto): Valor; poner(o: Objeto): void }) {
  const { p, etapa } = ctx, id = o?.id || '__nuevo';
  const x = useMemo(() => {
    if (!o) return null;
    const t = tierDe({ ...p, objetos: { ...p.objetos, [id]: { ...o, id } } }, etapa, r, DATOS);
    return { t, yo: t.opciones.find(y => y.id === id) ?? null, ev: evaluar(p, etapa, r, o, DATOS), ds: diferencias(p, r, o), v: medir(o) };
  }, [o, p, etapa, r, medir]);
  if (!o || !x) return <section class="tarjeta pila"><h2>Así te quedarías</h2><p class="suave">Elige o escribe una pieza y verás su letra, lo que ganas y lo que pierdes.</p></section>;
  const igual = actual?.id === o.id && !!o.id, mia = x.t.mia;
  const guardar = () => ctx.personaje(q => { const nuevo = `mano-${Date.now().toString(36)}`; return { ...q, objetos: { ...q.objetos, [nuevo]: { ...o, id: nuevo, donde: INVENTADA } } }; }, `${o.nombre} guardada en tu alijo.`);
  return <section class="tarjeta pila resultado-e">
    <div class="cabeza"><Letra n={x.yo?.nivel ?? null} t={54} duda={x.v.dudas.length > 0} /><div><h2>Así te quedarías</h2><p class="suave">{actual ? <>Frente a tu {actual.nombre}{mia?.nivel && `, que es ${mia.nivel === 'BIS' ? 'el BIS' : `una ${mia.nivel}`}`}</> : 'Ahora no llevas nada aquí'}</p></div></div>
    <Efecto p={p} x={x} o={o} />
    <div class="botones">{dar ? <button class="fuerte" onClick={() => dar(o)}>{nuevo ? 'Añadirla a mi alijo' : 'Guardar los cambios'}</button> : <><button class="fuerte" disabled={igual} onClick={() => poner(o)}>{igual ? 'Ya la llevas' : 'Ya me la he puesto'}</button>{!o.id && <button onClick={guardar}>Guardarla para comparar</button>}</>}
      <button onClick={() => abrirComo(o, p.nivel)} data-info="Mercado oficial|Abre tu navegador con la búsqueda hecha: el mismo tipo de pieza y la mayoría de estas propiedades, con ese grado o mejor.">Buscar una así en el mercado</button></div>
    <p class="peq suave">Siempre puedes deshacerlo.</p></section>;
}

function AMano({ ctx, r, de, medir, dar }: { ctx: Contexto; r: Ranura; de: Objeto | null; medir(o: Objeto): Valor; dar(o: Objeto | null): void }) {
  const { p, etapa, img } = ctx, real = !!de && !!p.objetos[de.id], guia = etapa?.equipo[r];
  const baseDe = de ? buscarBase(CATALOGO, de.base ?? de.nombre) ?? CATALOGO.bases.find(b => b.clase === de.clase && [b.es, b.en].some(n => n && de.nombre.includes(n))) ?? null : null;
  const [nombreBase, setNombreBase] = useState(baseDe ? baseDe.en : ''), [nombre, setNombre] = useState(real ? de!.nombre : ''), [calidad, setCalidad] = useState(de?.calidad ?? 0), [nivel, setNivel] = useState(Math.max(1, de?.ilvl ?? p.nivel));
  const [rareza, setRareza] = useState<Rareza>(({ normal: 'Normal', magic: 'Magic', rare: 'Rare', unique: 'Unique' } as Record<string, Rareza>)[de?.rareza ?? ''] ?? 'Rare');
  const [lineas, setLineas] = useState<Linea[]>(() => (de?.mods ?? []).filter(m => m.tipo !== 'implícito').map(m => ({ texto: sinRango(m.texto) + (m.tipo === 'runa' ? ' (rune)' : ''), ...(m.tipo === 'prefijo' || m.tipo === 'sufijo' ? { tipo: m.tipo } : {}) })));
  const [huecos, setHuecos] = useState(de?.props.engarces?.split(/\s+/).filter(Boolean).length ?? 0);
  const bases = useMemo(() => CATALOGO.bases.filter(b => encaja({ clase: b.clase } as Objeto, r) && !/^Rune(forged|mastered) /.test(b.en)), [r]);
  const base = buscarBase(CATALOGO, nombreBase.trim()), vale = base && bases.includes(base) ? base : null;
  const hacer = (b: Base, ls: Linea[]) => montar(b, rareza, nombre.trim() || b.en, rareza === 'Normal' ? ls.filter(l => RUNA.test(l.texto)).map(l => ({ texto: l.texto })) : ls.map(l => ({ texto: l.texto })), '', undefined, calidad), conSitio = (b: Base, ls: Linea[]) => conHuecos(hacer(b, ls), huecos);
  const o = useMemo(() => vale ? conSitio(vale, lineas) : null, [vale, rareza, nombre, lineas, calidad, huecos]);
  // Sin tocar nada sigue siendo la misma pieza, no una copia.
  const inicio = useMemo(() => JSON.stringify([nombreBase, nombre, calidad, rareza, lineas, huecos]), []), intacta = real && inicio === JSON.stringify([nombreBase, nombre, calidad, rareza, lineas, huecos]);
  useEffect(() => dar(intacta ? de : o), [o, intacta]);
  const grados = vale ? lineas.map(l => rareza === 'Unique' ? null : gradoDe(CATALOGO, vale, l.texto)) : [], total = o && medir(o);
  const cambiar = (i: number, l: Linea | null) => setLineas(ls => l ? ls.map((x, j) => j === i ? l : x) : ls.filter((_, j) => j !== i));
  /** Lo que mueve una pieza frente a otra, en daño y aguante. */
  const entre = (a: Valor, b: Valor) => ({ dano: a.partes.dano == null || b.partes.dano == null ? null : redondear(100 * ((100 + b.partes.dano) / (100 + a.partes.dano) - 1), 1), aguante: redondear(100 * ((100 + b.partes.aguante) / (100 + a.partes.aguante) - 1), 1) });
  const sin = useMemo(() => vale && total ? lineas.map((_, i) => entre(medir(hacer(vale, lineas.filter((_, j) => j !== i))), total)) : [], [o, medir]);
  const pideGuia = (a: Afijo) => !!guia?.lineas.some(l => { const ks = Object.keys(l.valores); return ks.length > 0 && ks.every(k => (a.tiers[0]!.claves as (string | null)[]).includes(k)); });
  const max = rareza === 'Magic' ? 1 : 3, tipoDe = (i: number) => grados[i]?.afijo.tipo ?? lineas[i]!.tipo;
  // Al dejar de ser única se van su nombre y sus propiedades propias: ninguna otra pieza puede llevarlas.
  const ponerRareza = (k: Rareza) => { if (rareza === 'Unique' && k !== 'Unique' && vale) { setLineas(ls => ls.filter(l => gradoDe(CATALOGO, vale, l.texto))); setNombre(''); } setRareza(k); };
  const fila = (i: number) => <Propiedad key={i} l={lineas[i]!} g={grados[i] ?? null} nivel={nivel} suma={sin[i] ?? null} guia={!!grados[i] && pideGuia(grados[i]!.afijo)} cambiar={x => cambiar(i, x)} />;
  const esRuna = (i: number) => RUNA.test(lineas[i]!.texto), sueltas = lineas.map((_, i) => i).filter(i => !esRuna(i) && (rareza === 'Unique' || !tipoDe(i))), runas = lineas.map((_, i) => i).filter(esRuna);
  const caben = useMemo(() => vale ? runasPara(CATALOGO, vale) : [], [vale]);
  return <div class="pila">
    <div class="base-e"><Mini o={de && vale === baseDe ? { ...de, rareza: o?.rareza ?? de.rareza } : o} ranura={r} img={img} t={84} />
      <label>Base<input list="bases" aria-label="Base" value={nombreBase} placeholder="Escribe para buscar" onInput={e => setNombreBase(e.currentTarget.value)} /></label>
      <div><span class="peq suave">Rareza</span><div class="interruptor" role="group" aria-label="Rareza">{RAREZA.map(([k, n]) => <button key={k} aria-pressed={rareza === k} onClick={() => ponerRareza(k)}>{n}</button>)}</div></div>
      <div><span class="peq suave" data-info="Nivel del objeto|Decide qué grados pueden salir. Lo ves en el juego con Alt sobre la pieza.">Nivel del objeto</span><Mas v={nivel} menos={nivel > 1 ? () => setNivel(nivel - 1) : null} mas={nivel < 100 ? () => setNivel(nivel + 1) : null} que="nivel" /></div>
      <label>Nombre, si lo tiene<input value={nombre} onInput={e => setNombre(e.currentTarget.value)} /></label><label>Calidad, %<input type="number" min="0" max="30" value={calidad} onInput={e => setCalidad(Math.min(30, Math.max(0, Number(e.currentTarget.value) || 0)))} /></label>
      {vale && vale.implicitos.length > 0 && <p class="peq suave">Ya trae: {(o?.mods.filter(m => m.tipo === 'implícito').map(m => { const x = sinRango(m.texto).replace(/ \((?:implícito|implicit)\)$/, ''); return x; }) ?? []).join(' · ')}</p>}</div>
    <datalist id="bases">{bases.map(b => <option key={b.id} value={b.en}>{b.es && `${b.es}, `}nivel {b.nivel}</option>)}</datalist>
    {!vale && <p class="medio">{nombreBase ? 'No encuentro esa base para este hueco. Elige una de la lista.' : 'Elige una base para empezar.'}</p>}
    {vale && caben.length > 0 && <section class="pila" style="gap:9px"><div class="fila"><h2 class="hueco">Runas</h2><span class="peq suave">Huecos</span><Mas v={huecos} que="huecos" menos={huecos > 0 ? () => setHuecos(huecos - 1) : null} mas={huecos < 4 ? () => setHuecos(huecos + 1) : null} /></div>
      {runas.map(i => <div class="runa-e" key={i}><span>{lineas[i]!.texto.replace(RUNA, '')}</span><button aria-label={`Quitar ${lineas[i]!.texto}`} onClick={() => cambiar(i, null)}>✕</button></div>)}
      <select value="" aria-label="Añadir runa" onChange={e => { const x = caben.find(y => y.en === e.currentTarget.value); e.currentTarget.value = ''; if (x) { setLineas(ls => [...ls, ...x.da.map(t => ({ texto: `${t} (rune)` }))]); setHuecos(Math.max(huecos, runas.length + 1)); } }}><option value="">Añadir una runa</option>{caben.map(x => <option key={x.en} value={x.en}>{x.en}: {x.da.join(' · ')}</option>)}</select></section>}
    {vale && rareza !== 'Normal' && <>
      {rareza !== 'Unique' && (['prefijo', 'sufijo'] as const).map(tipo => { const is = lineas.map((_, i) => i).filter(i => tipoDe(i) === tipo); return <section class="pila" key={tipo} style="gap:9px"><div class="fila"><h2 class="hueco">{tipo === 'prefijo' ? 'Prefijos' : 'Sufijos'}</h2><span class={is.length > max ? 'mal' : 'suave'}>{is.length} de {max}{is.length > max && ', sobran'}</span></div>
        {is.map(fila)}{is.length < max && total && o && <Libre base={vale} tipo={tipo} nivel={nivel} puestos={grados.flatMap(g => g ? [g.afijo.grupo] : [])} probar={t => entre(total, medir(hacer(vale, [...lineas, { tipo, texto: conTirada(texto(t)) }])))} pideGuia={pideGuia} poner={t => setLineas(ls => [...ls, { tipo, texto: conTirada(texto(t)) }])} />}</section>; })}
      {sueltas.length > 0 && <section class="pila" style="gap:9px"><h2>{rareza === 'Unique' ? 'Propiedades' : 'Sin reconocer'}</h2>{sueltas.map(fila)}</section>}
      <p class="peq suave">Cada cifra dice cuánto perderías sin esa propiedad. El daño no cuenta el veneno ni el sangrado.</p></>}
  </div>;
}
const Mas = ({ v, menos, mas, que }: { v: number | string; menos: (() => void) | null; mas: (() => void) | null; que: string }) => <span class="mas"><button aria-label={`Bajar ${que}`} disabled={!menos} onClick={() => menos?.()}>−</button><b>{v}</b><button aria-label={`Subir ${que}`} disabled={!mas} onClick={() => mas?.()}>+</button></span>;
type Suma = { dano: number | null; aguante: number };
const Sumas = ({ s }: { s: Suma }) => <>{s.dano ? <span><b class={s.dano > 0 ? 'bien' : 'mal'}>{conSigno(s.dano)}</b> daño</span> : null}{s.aguante ? <span><b class={s.aguante > 0 ? 'bien' : 'mal'}>{conSigno(s.aguante)}</b> aguante</span> : null}</>;

/** Una propiedad con su barra de tirada y su grado. Si no es un afijo conocido, sus números se editan en el propio texto. */
function Propiedad({ l, g, nivel, suma, guia, cambiar }: { l: Linea; g: { afijo: Afijo; tier: Tier } | null; nivel: number; suma: Suma | null; guia: boolean; cambiar(l: Linea | null): void }) {
  const k = iconoTexto(l.texto), ts = g?.afijo.tiers ?? [], i = g ? ts.indexOf(g.tier) : -1, mejor = g && mejorTier(g.afijo, nivel), trozos = l.texto.split(/(\d+(?:[.,]\d+)?)/);
  const nums = trozos.filter((_, j) => j % 2).map(x => Number(x.replace(',', '.'))), [a, b] = g?.tier.rangos[0] ?? [0, 0], tirada = a === b ? 1 : Math.max(0, Math.min(1, (Math.abs(nums[0] ?? 0) - Math.abs(a)) / (Math.abs(b) - Math.abs(a))));
  const a1 = (t: Tier, x = 0.5) => cambiar({ ...(g ? { tipo: g.afijo.tipo } : {}), texto: conTirada(texto(t), x) });
  return <div class="prop"><Icono n={k} t={26} c={`c-${k}`} />
    <div><b class="linea-t">{g ? enLinea(l.texto) : trozos.map((t, j) => j % 2 ? <input key={j} inputMode="decimal" aria-label={`Número de ${l.texto}`} style={{ width: `${Math.max(3, t.length + 2)}ch` }} value={t} onChange={e => { const v = e.currentTarget.value.trim(); if (/^\d+(?:[.,]\d+)?$/.test(v)) cambiar({ ...l, texto: trozos.map((x, z) => z === j ? v : x).join('') }); else e.currentTarget.value = t; }} /> : <span key={j}>{t}</span>)}</b>{g && <span class="peq suave">{rango(g.tier)}</span>}</div>
    {g ? <input type="range" class="tirada" min="0" max="1" step="0.01" value={tirada} disabled={a === b} aria-label={`Tirada de ${l.texto}`} style={{ '--v': `${100 * tirada}%` }} onInput={e => a1(g.tier, Number(e.currentTarget.value))} /> : <span />}
    {g ? <Mas v={`T${g.tier.t}`} que="grado" menos={ts[i + 1] ? () => a1(ts[i + 1]!) : null} mas={i > 0 && ts[i - 1]!.nivel <= nivel ? () => a1(ts[i - 1]!) : null} /> : <span />}
    <div class="prop-s">{suma && <span class="cambia"><Sumas s={suma} />{!suma.dano && !suma.aguante && <span class="suave">{suma.dano == null ? '? sin calcular' : 'No suma daño ni aguante'}</span>}</span>}<span class="peq">{guia && <span class="guia">La pide la guía</span>}{g && mejor && mejor.t !== g.tier.t && <span class="suave">{guia ? '. ' : ''}{mejor.t < g.tier.t ? `Puede ser T${mejor.t}` : `No sale a nivel ${nivel}`}</span>}</span></div>
    <button aria-label={`Quitar ${l.texto}`} onClick={() => cambiar(null)}>✕</button></div>;
}
/** Un hueco libre: lo que pide la guía primero y después lo que más suma. */
function Libre({ base, tipo, nivel, puestos, probar, pideGuia, poner }: { base: Base; tipo: 'prefijo' | 'sufijo'; nivel: number; puestos: string[]; probar(t: Tier): Suma; pideGuia(a: Afijo): boolean; poner(t: Tier): void }) {
  const xs = afijosDe(CATALOGO, base).filter(a => a.tipo === tipo && !puestos.includes(a.grupo)).flatMap(a => { const t = mejorTier(a, nivel); return t ? [{ a, t, n: visible(a) }] : []; });
  const mejores = xs.map(x => ({ ...x, s: probar(x.t), guia: pideGuia(x.a) })).filter(x => x.guia || (x.s.dano ?? 0) + x.s.aguante > 0).sort((x, y) => Number(y.guia) - Number(x.guia) || Number(ELEMENTAL.test(x.t.en)) - Number(ELEMENTAL.test(y.t.en)) || (y.s.dano ?? 0) + y.s.aguante - (x.s.dano ?? 0) - x.s.aguante).slice(0, 3);
  return <div class="libre"><div class="fila"><b class="hueco">{tipo === 'prefijo' ? 'Prefijo' : 'Sufijo'} libre: lo que más te ayudaría</b>
    <select value="" aria-label={`Añadir ${tipo}`} onChange={e => { const x = xs.find(y => y.a.id === e.currentTarget.value); e.currentTarget.value = ''; if (x) poner(x.t); }}><option value="">Buscar otra propiedad</option>{[...xs].sort((x, y) => x.n.localeCompare(y.n)).map(x => <option key={x.a.id} value={x.a.id}>{ambos(x.n, x.a.tiers[0]!.es && sinCifras(x.a.tiers[0]!.es))}</option>)}</select></div>
    <div class="libres">{mejores.map(x => { const k = iconoTexto(texto(x.t)); return <button key={x.a.id} onClick={() => poner(x.t)}><Icono n={k} t={22} c={`c-${k}`} /><span><span>{enLinea(conTirada(texto(x.t)))}, T{x.t.t}</span><span class="cambia"><Sumas s={x.s} />{x.guia && <span class="guia">La pide la guía</span>}</span></span></button>; })}{!mejores.length && <p class="suave">Nada de lo que queda sube tu daño ni tu aguante.</p>}</div></div>;
}
