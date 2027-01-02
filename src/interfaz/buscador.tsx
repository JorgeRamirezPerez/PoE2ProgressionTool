// Buscador de objetos del juego. Busca en el catálogo, sin conexión, y abre el mercado oficial con lo elegido.
import { useEffect, useMemo, useState } from 'preact/hooks';
import { bastantes, buscar, categoriaDe, filtrosDe, tiposDe, type Hallazgo } from '../nucleo/buscador.ts';
import { afijosDe, conTirada, montar, type Afijo, type Tier } from '../nucleo/catalogo.ts';
import { evaluar, otraArma } from '../nucleo/recomendar.ts';
import { NOMBRE_RANURA, ranurasPara } from '../nucleo/personaje.ts';
import { medirEn, mejorHueco } from '../nucleo/tiers.ts';
import type { Objeto } from '../nucleo/objetos.ts';
import { imagenDe } from './arte.ts';
import { Cabecera, type Contexto } from './comunes.tsx';
import { CATALOGO, DATOS } from './datos.ts';
import { Editor, Efecto } from './editor.tsx';
import { abrirMercado } from './mercado.ts';
import { diferencias, ponerPieza } from './pieza.tsx';
import { Icono, iconoTexto, Letra } from './visual.tsx';

const TIPOS = tiposDe(CATALOGO), TANDA = 48, MAX_PROPIEDADES = 6;
const QUE = [['', 'Todo'], ['unico', 'Únicos'], ['base', 'Bases']] as const;
const ICONO: Record<string, string> = { ring: 'anillo', amulet: 'amuleto', dagger: 'daga', weapon: 'arma', offhand: 'mano', helm: 'casco', body: 'pechera', gloves: 'guantes', boots: 'botas', belt: 'cinturon', flask: 'frasco', charm: 'vial' };
interface Filtros { texto: string; que: '' | 'unico' | 'base'; tipo: string; min: string; max: string; puedo: boolean }
const VACIO: Filtros = { texto: '', que: '', tipo: '', min: '', max: '', puedo: false };
// Se recuerda al cambiar de pantalla, no al cerrar.
const antes: { f: Filtros; sel: string | null } = { f: VACIO, sel: null };
const numero = (s: string) => s.trim() === '' || !Number.isFinite(Number(s)) ? undefined : Number(s);

/** La imagen original del objeto o, mientras no llega, el dibujo de su tipo. */
function Foto({ h, t }: { h: Hallazgo; t: number }) {
  const src = imagenDe(h.arte);
  return <span class={`mini foto r-${h.que === 'unico' ? 'unique' : 'normal'}`} style={{ height: `${t}px` }}>{src ? <img src={src} alt="" /> : <Icono n={ICONO[h.base.clase] ?? 'objeto'} t={Math.round(t * 0.45)} />}</span>;
}
/** El objeto como saldría en el juego, con una tirada media. */
const objetoDe = (h: Hallazgo): Objeto => h.unico
  ? { ...montar(h.base, 'Unique', h.en, h.unico.lineas.map(l => ({ texto: conTirada(l) })), '', h.nivel), nombre: h.nombre }
  : { ...montar(h.base, 'Normal', h.en, [], ''), nombre: h.nombre };

export function Buscador({ ctx }: { ctx: Contexto }) {
  const { p } = ctx, [f, setF] = useState(antes.f), [sel, setSel] = useState(antes.sel), [tope, setTope] = useState(TANDA), [editar, setEditar] = useState<Objeto | null>(null);
  const poner = (x: Partial<Filtros>) => { setF(y => ({ ...y, ...x })); setTope(TANDA); };
  useEffect(() => { antes.f = f; antes.sel = sel; }, [f, sel]);
  const { total, hallazgos } = useMemo(() => {
    const min = numero(f.min), max = f.puedo ? Math.min(p.nivel, numero(f.max) ?? p.nivel) : numero(f.max);
    return buscar(CATALOGO, { texto: f.texto, tope, ...(f.que && { que: f.que }), ...(f.tipo && { tipo: f.tipo }), ...(min !== undefined && { nivelMin: min }), ...(max !== undefined && { nivelMax: max }) });
  }, [f, tope, p.nivel]);
  const uno = hallazgos.find(h => h.id === sel) ?? hallazgos[0] ?? null, filtrado = JSON.stringify(f) !== JSON.stringify(VACIO);
  if (editar) { const r = ranurasPara(editar.clase)[0]!; return <Editor ctx={ctx} r={r} de={editar} poner={o => { ponerPieza(ctx, r, o); setEditar(null); }} cerrar={() => setEditar(null)} />; }
  return <>
    <Cabecera sobre={`${CATALOGO.unicos.length} únicos y ${CATALOGO.bases.length} bases del juego`} t="Buscador de objetos"><div class="lema"><p>Busca cualquier objeto y míralo en el mercado oficial.</p></div></Cabecera>
    <section class="pila">
      <div class="busca-a"><Icono n="probar" t={26} /><input type="search" aria-label="Buscar objetos" placeholder="Nombre o propiedad, en español o inglés. Por ejemplo: daga crítico" value={f.texto} onInput={e => poner({ texto: e.currentTarget.value })} /></div>
      <div class="filtros-b"><div class="interruptor" role="group" aria-label="Qué buscar">{QUE.map(([k, n]) => <button key={k} aria-pressed={f.que === k} onClick={() => poner({ que: k })}>{n}</button>)}</div>
        <select aria-label="Tipo de objeto" value={f.tipo} onChange={e => poner({ tipo: e.currentTarget.value })}><option value="">Todos los tipos</option>{TIPOS.map(t => <option key={t.tipo} value={t.tipo}>{t.nombre}</option>)}</select>
        <label class="marca">Nivel <input type="number" min="0" max="100" aria-label="Nivel mínimo" placeholder="de" value={f.min} onInput={e => poner({ min: e.currentTarget.value })} /></label><input type="number" min="0" max="100" aria-label="Nivel máximo" placeholder="a" value={f.max} onInput={e => poner({ max: e.currentTarget.value })} />
        <label class="marca"><input type="checkbox" checked={f.puedo} onChange={e => poner({ puedo: e.currentTarget.checked })} /> Solo hasta mi nivel, {p.nivel}</label>
        {filtrado && <button class="enlace" onClick={() => poner(VACIO)}>Quitar filtros</button>}</div></section>
    <div class="alijo-z"><div class="pila">
      <p class="suave" role="status">{total === 0 ? 'No hay ningún objeto así. Prueba con menos palabras o quita algún filtro.' : total === 1 ? '1 objeto' : `${total.toLocaleString('es')} objetos`}</p>
      <div class="cosas cosas-b">{hallazgos.map(h => <button key={h.id} class="cosa" aria-pressed={uno === h} onClick={() => setSel(h.id)}><Foto h={h} t={92} /><span class={`rareza-${h.que === 'unico' ? 'unique' : 'normal'}`}>{h.nombre}</span><span class="suave peq">{h.base.tipoEs ?? h.base.tipo}, nivel {h.nivel}</span></button>)}</div>
      {total > hallazgos.length && <div class="fila"><button onClick={() => setTope(tope + TANDA)}>Ver más</button><span class="suave peq">Ves {hallazgos.length} de {total.toLocaleString('es')}</span></div>}</div>
      <aside class="pila">{uno && <Elegido key={uno.id} ctx={ctx} h={uno} editar={setEditar} />}</aside></div>
  </>;
}

function Elegido({ ctx, h, editar }: { ctx: Contexto; h: Hallazgo; editar(o: Objeto): void }) {
  const { p, etapa } = ctx, { base, unico: u } = h;
  const o = useMemo(() => objetoDe(h), [h]), otra = otraArma(p, o), lineas = u ? u.lineas.map((l, i) => u.lineasEs[i] ?? l) : [], precio = u && DATOS.precios?.valores[`${u.en}|${u.base}`];
  const x = useMemo(() => {
    if (!u || otra || h.nivel > p.nivel || /^(flask|charm)$/.test(base.clase)) return null;
    const y = mejorHueco(p, etapa, o, DATOS), r = y?.ranura ?? ranurasPara(base.clase)[0];
    return r ? { r, y, ev: evaluar(p, etapa, r, o, DATOS), ds: diferencias(p, r, o), v: medirEn(p, etapa, r, DATOS)(o) } : null;
  }, [o, p, etapa]);
  const pide = ([['s', 'fuerza'], ['d', 'destreza'], ['i', 'inteligencia']] as const).flatMap(([k, n]) => base.req[k] ? [`${base.req[k]} de ${n}`] : []), mia = x && p.objetos[p.equipo[x.r] ?? ''];
  return <section class="tarjeta pila elegido">
    <Foto h={h} t={170} />
    <div class="cabeza"><div class="hueco"><h2 class={u ? 'rareza-unique' : ''}>{h.nombre}</h2><p class="suave peq">{h.en !== h.nombre && `${h.en}. `}{u ? `${base.es ?? base.en}, ` : ''}{u ? (base.tipoEs ?? base.tipo).toLowerCase() : base.tipoEs ?? base.tipo}. Pide nivel {h.nivel}{pide.length > 0 && `, ${pide.join(' y ')}`}.</p></div>{x?.y?.x.nivel && <Letra n={x.y.x.nivel} duda={x.v.dudas.length > 0} t={46} />}</div>
    {[...base.implicitos.map((l, i) => base.implicitosEs[i] ?? l), ...lineas].length > 0 && <div class="props-b">{base.implicitos.map((l, i) => <Linea key={`i${i}`} t={base.implicitosEs[i] ?? l} />)}{base.implicitos.length > 0 && lineas.length > 0 && <div class="separador" />}{lineas.map((l, i) => <Linea key={i} t={l} />)}</div>}
    {u && <p class="peq suave">{precio ? <><b class="naranja">{precio.texto}</b> en el último precio guardado. </> : 'No tengo precio. '}{!u.obtenible ? 'Ya no se puede conseguir.' : u.origen ? `${u.origen}.` : 'No consta que lo suelte un jefe concreto.'}{u.variantes && ' Tiene varias versiones; ves la primera.'}</p>}
    {x && <><p class="suave peq">{mia ? `Si lo cambias por tu ${mia.nombre}, con una tirada media` : `En ${NOMBRE_RANURA[x.r].toLowerCase()}, que llevas vacío`}</p><Efecto p={p} x={x} o={o} /></>}
    {otra && <p class="suave">Tu build usa otro tipo de arma.</p>}{u && !otra && h.nivel > p.nivel && <p class="medio">Te faltan {h.nivel - p.nivel} niveles para llevarlo.</p>}
    {u ? <div class="botones"><button class="fuerte" onClick={() => abrirMercado({ unico: { en: u.en, base: u.base } })}>Verlo en el mercado oficial</button>{!otra && <button onClick={() => editar(o)}>Abrirlo en el editor</button>}</div>
      : <AlMercado ctx={ctx} h={h} editar={otra ? null : () => editar(o)} />}
    <p class="peq suave">Se abre en tu navegador con la búsqueda hecha.</p></section>;
}
const Linea = ({ t }: { t: string }) => <>{t.split('\n').map(l => { const i = iconoTexto(l); return <p key={l} class="lin"><Icono n={i} t={18} c={`c-${i}`} /><span>{l}</span></p>; })}</>;

const cifras = (t: Tier) => t.rangos.map(([x, y]) => x === y ? `${x}` : `${x} a ${y}`).join(' y ') || texto(t);
const texto = (t: Tier) => (t.es ?? t.en).replace(/\n/g, ' · '), visible = (a: Afijo) => texto(a.tiers[0]!).replace(/\([^)]*\)|\d+(?:[.,]\d+)?/g, '#');
/** Propiedades que quieres en una pieza de esa base, con su grado mínimo, para pedirlas en el mercado. */
function AlMercado({ ctx, h, editar }: { ctx: Contexto; h: Hallazgo; editar: (() => void) | null }) {
  const nivel = ctx.p.nivel, { base } = h, afijos = useMemo(() => afijosDe(CATALOGO, base).filter(a => a.mercado.some(Boolean)).sort((a, b) => visible(a).localeCompare(visible(b), 'es')), [base]);
  const [xs, setXs] = useState<{ afijo: string; t: number }[]>([]), [bastan, setBastan] = useState<number | null>(null), categoria = categoriaDe(base), [exacta, setExacta] = useState(false);
  const cuantas = Math.min(bastan ?? bastantes(xs.length), xs.length), deAfijo = (id: string) => afijos.find(a => a.id === id)!;
  const anadir = (id: string) => { const a = deAfijo(id); if (!a) return; setXs(y => [...y, { afijo: id, t: (a.tiers.find(t => t.nivel <= nivel) ?? a.tiers.at(-1)!).t }]); setBastan(null); };
  const grupos = (['prefijo', 'sufijo'] as const).map(k => ({ k, as: afijos.filter(a => a.tipo === k && !xs.some(x => x.afijo === a.id)) })).filter(g => g.as.length);
  const abrir = () => { const fs = xs.flatMap(x => { const a = deAfijo(x.afijo); return filtrosDe(a, a.tiers.find(t => t.t === x.t)!); }); abrirMercado({ ...(categoria && !exacta && xs.length ? { categoria } : { base: base.en }), afijos: fs, bastan: Math.min(cuantas, fs.length), nivelMax: Math.max(nivel, base.nivel) }); };
  return <>
    {grupos.length > 0 && <div class="pila quiero"><h3>Qué le pides</h3>
      {xs.map(x => { const a = deAfijo(x.afijo); return <div key={x.afijo} class="quiero-l"><span>{visible(a)}</span><select aria-label={`Grado mínimo de ${visible(a)}`} value={x.t} onChange={e => { const t = Number(e.currentTarget.value); setXs(y => y.map(z => z.afijo === x.afijo ? { ...z, t } : z)); }}>{a.tiers.map(t => <option key={t.t} value={t.t}>T{t.t}: {cifras(t)}</option>)}</select><button aria-label={`Quitar ${visible(a)}`} onClick={() => { setXs(y => y.filter(z => z.afijo !== x.afijo)); setBastan(null); }}>✕</button></div>; })}
      {xs.length < MAX_PROPIEDADES && <select aria-label="Añadir propiedad" value="" onChange={e => { anadir(e.currentTarget.value); e.currentTarget.value = ''; }}><option value="">Añadir una propiedad</option>{grupos.map(g => <optgroup key={g.k} label={g.k === 'prefijo' ? 'Prefijos' : 'Sufijos'}>{g.as.map(a => <option key={a.id} value={a.id}>{visible(a)}</option>)}</optgroup>)}</select>}
      {xs.length > 1 && <label class="marca peq">Que tenga al menos <select value={cuantas} onChange={e => setBastan(Number(e.currentTarget.value))}>{xs.map((_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select> de {xs.length}</label>}
      {xs.length > 0 && categoria && <label class="marca peq"><input type="checkbox" checked={exacta} onChange={e => setExacta(e.currentTarget.checked)} /> Solo con esta base</label>}</div>}
    <div class="botones"><button class="fuerte" onClick={abrir}>Buscar en el mercado oficial</button>{editar && <button onClick={editar}>Abrirla en el editor</button>}</div>
  </>;
}
