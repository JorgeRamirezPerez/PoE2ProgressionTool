// Mi alijo: lees un objeto por pulsación y la app dice cuáles mejoran lo que llevas.
import { BotonCopiado } from './permisos.tsx';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { cambiarObjeto, conPieza, devolverObjeto, guardados, guardarObjeto, NOMBRE_RANURA, quitarObjeto, venderObjeto, RANURAS, ranurasPara, sitioDe, type Ranura } from '../nucleo/personaje.ts';
import { medirEn, mejorGuardado, mejorHueco, type Conjunto, type EnHueco } from '../nucleo/tiers.ts';
import { evaluar, type Evaluacion } from '../nucleo/recomendar.ts';
import { redondear } from '../nucleo/modificadores.ts';
import type { ClaseObjeto, Objeto } from '../nucleo/objetos.ts';
import { ComoLeer, Nombre, type Contexto } from './comunes.tsx';
import { Regla } from './niveles.tsx';
import { buscarBase } from '../nucleo/catalogo.ts';
import { CATALOGO, DATOS } from './datos.ts';
import { Editor, Efecto } from './editor.tsx';
import { diferencias, ponerPieza } from './pieza.tsx';
import { abrirComo } from './mercado.ts';
import { Icono, Letra, Mini, Tecla } from './visual.tsx';

interface Guardado { o: Objeto; x: EnHueco | null; r: Ranura; ev: Evaluacion | null }
const GRUPO: [ClaseObjeto, string][] = [['ring', 'Anillos'], ['amulet', 'Amuletos'], ['dagger', 'Dagas'], ['weapon', 'Armas'], ['offhand', 'Mano secundaria'], ['helm', 'Cascos'], ['body', 'Pecheras'], ['gloves', 'Guantes'], ['boots', 'Botas'], ['belt', 'Cinturones'], ['flask', 'Frascos'], ['charm', 'Viales']];
const RAREZA: Record<string, string> = { normal: 'Normal', magic: 'Magic', rare: 'Rare', unique: 'Unique' };
const conSigno = (n: number) => `${n > 0 ? '+' : '−'}${redondear(Math.abs(n), 1).toLocaleString('es')} %`;
const Cifra = ({ n, que }: { n: number; que: string }) => <span><b class={n > 0 ? 'bien' : 'mal'}>{conSigno(n)}</b> {que}</span>;
const sinPuntos = (o: Objeto) => o.clase === 'flask' || o.clase === 'charm';
/** Por qué no lleva letra. */
const sinLetra = (x: Guardado, nivel: number) => (x.o.req.lvl ?? 0) > nivel ? `Pide nivel ${x.o.req.lvl}` : !x.x ? 'No es un arma de tu build' : 'No sé puntuarlo';

export function Alijo({ ctx, leer }: { ctx: Contexto; leer(t: string): void }) {
  const { p, etapa, alijo, img } = ctx, [filtro, setFiltro] = useState(''), [sel, setSel] = useState<string | null>(null), [editar, setEditar] = useState<{ o: Objeto | null; r: Ranura } | null>(null), t = ctx.estado.ajustes.teclas;
  // Lo último que guardas con la tecla se abre solo.
  useEffect(() => { if (alijo.id) { setSel(alijo.id); setFiltro(''); } }, [alijo.id, alijo.leidos]);
  const todos = useMemo(() => {
    const puesto = new Set(RANURAS.map(r => p.equipo[r]));
    return guardados(p).filter(o => !puesto.has(o.id) && ranurasPara(o.clase).length).map((o): Guardado => { const x = mejorHueco(p, etapa, o, DATOS), r = x?.ranura ?? ranurasPara(o.clase)[0]!; return { o, x, r, ev: x && !sinPuntos(o) ? evaluar(p, etapa, r, o, DATOS) : null }; })
      .sort((a, b) => Number(b.x?.mejora ?? false) - Number(a.x?.mejora ?? false) || (b.x?.x.pct ?? -1) - (a.x?.x.pct ?? -1));
  }, [p, etapa]);
  const mejores = useMemo(() => mejorGuardado(p, DATOS), [p]), util = (x: Guardado) => !!x.x?.mejora, utiles = todos.filter(util).length;
  const sitios = [...new Set(todos.map(x => sitioDe(x.o)).filter(Boolean))].sort(), elegido = filtro === '+' || sitios.includes(filtro) ? filtro : '';
  const ver = todos.filter(x => !elegido || (elegido === '+' ? util(x) : sitioDe(x.o) === elegido));
  const grupos = GRUPO.map(([c, n]) => ({ n, xs: ver.filter(x => x.o.clase === c) })).filter(g => g.xs.length), uno = ver.find(x => x.o.id === sel) ?? grupos[0]?.xs[0] ?? null;
  const idos = useMemo(() => Object.values(p.objetos).filter(o => o.fuera).sort((a, b) => b.fuera!.fecha.localeCompare(a.fuera!.fecha)), [p]);
  const poner = (c: Conjunto) => ctx.personaje(q => ({ ...q, equipo: c.piezas.reduce((e, x) => conPieza(e, x.ranura, x.objeto.id), q.equipo) }), `Te has puesto ${c.piezas.map(x => x.objeto.nombre).join(' y ')}.`);
  const cambiada = (o: Objeto) => { const de = editar?.o; ctx.personaje(q => de ? cambiarObjeto(q, de.id, { ...o, donde: de.donde, nota: de.nota }) : guardarObjeto(q, { ...o, donde: alijo.pestana.trim() ? `Alijo, pestaña ${alijo.pestana.trim()}` : 'Alijo' }).p, de ? `${o.nombre}: cambiado.` : `${o.nombre}: añadido a tu alijo.`); setEditar(null); };
  if (editar) return <Editor ctx={ctx} r={editar.r} de={editar.o} poner={o => { ponerPieza(ctx, editar.r, o); setEditar(null); }} guardar={cambiada} cerrar={() => setEditar(null)} />;
  const repaso = alijo.repaso, enRepaso = repaso ? todos.filter(x => sitioDe(x.o) === repaso.pestana) : [], sinVer = enRepaso.filter(x => !repaso!.vistos.includes(x.o.id));
  const igual = mejores.aguantar && mejores.pegar && mejores.aguantar.piezas.map(x => x.objeto.id).sort().join() === mejores.pegar.piezas.map(x => x.objeto.id).sort().join();
  const filtros: [string, string, number][] = [['', 'Todo', todos.length], ['+', 'Solo lo que mejora', utiles], ...(sitios.length > 1 ? sitios.map((s): [string, string, number] => [s, s === 'Inventario' || s === 'Para comparar' ? s : `Pestaña ${s}`, todos.filter(x => sitioDe(x.o) === s).length]) : [])];
  return <>
    <header class="quien"><div><span class="suave">{todos.length === 1 ? '1 objeto leído' : `${todos.length} objetos leídos`}, {utiles === 1 ? '1 mejora' : `${utiles} mejoran`} lo que llevas</span><h1>Mi alijo</h1></div><span class="hueco" />
      <select value="" aria-label="Añadir a mano" onChange={e => { const r = e.currentTarget.value as Ranura; e.currentTarget.value = ''; if (r) setEditar({ o: null, r }); }}><option value="">Añadir a mano…</option>{A_MANO.map(([r, n]) => <option key={r} value={r}>{n}</option>)}</select></header>
    <div class="modo-alijo"><div class="fila"><span class="hueco"><ComoLeer ctx={ctx} tecla={t.guardar} /> para guardarlo aquí.</span><label class="marca">Pestaña <input value={repaso?.pestana ?? alijo.pestana} disabled={!!repaso} placeholder="Opcional" onInput={e => ctx.ponerAlijo({ pestana: e.currentTarget.value })} /></label><BotonCopiado ctx={ctx} t="Guardar lo último copiado" leer={leer} /></div>
      {alijo.ultimo && <p role="status"><b class="naranja">{alijo.leidos === 1 ? '1 nuevo' : `${alijo.leidos} nuevos`}</b> {alijo.ultimo}</p>}</div>
    {repaso ? <section class="tarjeta pila"><div class="fila"><h2 class="hueco">Repasando {repaso.pestana}: has visto {enRepaso.length - sinVer.length} de {enRepaso.length}</h2><button class="fuerte" onClick={() => ctx.ponerAlijo({ repaso: null })}>Terminar el repaso</button></div>
      <p class="suave">Ve leyendo con <Tecla>{t.guardar}</Tecla> lo que sigue en esa pestaña. Lo que quede aquí abajo es lo que ya no está: di si lo vendiste o lo quitaste.</p>
      {sinVer.map(x => <div class="sin-ver" key={x.o.id}><Mini o={x.o} img={img} t={42} /><span class="hueco"><Nombre o={x.o} /></span><Salida ctx={ctx} o={x.o} /><button onClick={() => ctx.ponerAlijo({ repaso: { ...repaso, vistos: [...repaso.vistos, x.o.id] } })}>Sigue ahí</button></div>)}{!sinVer.length && <p class="bien">No falta nada.</p>}</section>
      : sitios.some(s => s !== 'Inventario' && s !== 'Para comparar') && <div class="fila"><span class="suave">¿Has vendido o movido cosas? El juego no lo cuenta, pero puedes repasar una pestaña y ver qué falta:</span>{sitios.filter(s => s !== 'Inventario' && s !== 'Para comparar').map(s => <button key={s} onClick={() => ctx.ponerAlijo({ repaso: { pestana: s, vistos: [] } })}>Repasar {s}</button>)}</div>}
    {(mejores.aguantar || mejores.pegar) && <section class="pila"><h2>Lo mejor que ya tienes guardado</h2><div class="mejores">
      {igual ? <Mejor ctx={ctx} c={mejores.aguantar!} t="Para aguantar y pegar más" fuerte poner={poner} /> : <>{mejores.aguantar && <Mejor ctx={ctx} c={mejores.aguantar} t="Para aguantar más" fuerte poner={poner} />}{mejores.pegar && <Mejor ctx={ctx} c={mejores.pegar} t="Para pegar más" fuerte={!mejores.aguantar} poner={poner} />}</>}</div></section>}
    <div class="alijo-z"><div class="pila">
      {todos.length > 0 && <div class="fila">{filtros.map(([k, n, c]) => <button key={k} aria-pressed={elegido === k} class="filtro" onClick={() => setFiltro(k)}>{n}, {c}</button>)}</div>}
      {!todos.length ? <div class="libre"><b>Todavía no has leído ninguno</b><p class="suave">Guarda el primero y saldrá aquí con su letra, de mejor a peor.</p></div> : !ver.length && <p class="suave">Nada de lo que has leído mejora lo que llevas.</p>}
      <div class="grupos-a">{grupos.map(g => { const r = g.xs[0]!.r, mia = p.objetos[p.equipo[r] ?? ''], misma = g.xs.every(x => x.r === r), letra = g.xs[0]!.x?.mia?.nivel, nada = !g.xs.some(util);
        return <section key={g.n} style={{ '--n': Math.min(6, g.xs.length) }}><div class="fila"><h2 class="hueco">{g.n}, {g.xs.length}</h2>{misma && mia && g.xs.length > 2 && <span class="suave peq">Comparados con tu {mia.nombre}{letra && `, ${letra}`}</span>}</div>
          <div class="cosas">{g.xs.map(x => <button key={x.o.id} class="cosa" aria-pressed={uno === x} onClick={() => setSel(x.o.id)}><span class="cosa-i"><Mini o={x.o} img={img} t={84} />{x.x?.x.nivel && <Letra n={x.x.x.nivel} duda={x.x.x.dudas.length > 0} t={24} />}</span><Nombre o={x.o} />
            {x.x?.x.nivel ? <span class="cosa-c">{x.ev?.dano ? <Cifra n={x.ev.dano} que="daño" /> : null}{x.ev?.aguante ? <Cifra n={x.ev.aguante} que="aguante" /> : null}{x.ev?.dano == null && !sinPuntos(x.o) && <span class="suave">? daño sin calcular</span>}{(sinPuntos(x.o) || (x.ev?.dano === 0 && !x.ev.aguante)) && <span class="suave">{util(x) ? 'Más de lo que pide la guía' : 'No mejora nada'}</span>}{x.x.x.falta.length > 0 && <span class="medio">Te falta {x.x.x.falta.join(' y ')}</span>}</span> : <span class="suave peq">{sinLetra(x, p.nivel)}</span>}</button>)}</div>
          {nada && mia && misma && <p class="suave peq">Quédate con tu {mia.nombre}{letra && `, ${letra}`}: ninguno de estos lo mejora.</p>}{nada && !misma && <p class="suave peq">Lo que llevas es mejor.</p>}</section>; })}</div>
      {idos.length > 0 && <details class="idos"><summary>Vendidos y quitados, {idos.length}</summary>{idos.map(o => <div class="sin-ver" key={o.id}><Mini o={o} img={img} t={42} /><span class="hueco"><Nombre o={o} /><br /><span class="suave peq">{o.fuera!.como === 'vendido' ? `Vendido${o.fuera!.precio ? ` por ${o.fuera!.precio}` : ''}` : 'Quitado'}, {o.fuera!.fecha.split('-').reverse().join('/')}</span></span><button onClick={() => ctx.personaje(q => devolverObjeto(q, o.id), `${o.nombre}: de vuelta en tu alijo.`)}>Lo sigo teniendo</button></div>)}</details>}
      {todos.length > 0 && <Regla />}</div>
      <aside class="pila">{uno && <Elegido ctx={ctx} x={uno} editar={() => setEditar(uno)} />}
        <Movimientos ctx={ctx} /></aside></div>
  </>;
}
function Mejor({ ctx, c, t, fuerte, poner }: { ctx: Contexto; c: Conjunto; t: string; fuerte?: boolean; poner(c: Conjunto): void }) {
  const { p, etapa, img } = ctx, n = c.piezas.length;
  return <div class={`mejor ${fuerte ? 'primera' : ''}`}><div class="mejor-i">{c.piezas.map(x => { const k = mejorHueco(p, etapa, x.objeto, DATOS); return <span class="cosa-i" key={x.objeto.id}><Mini o={x.objeto} img={img} t={66} />{k?.x.nivel && <Letra n={k.x.nivel} duda={k.x.dudas.length > 0} t={21} />}</span>; })}</div>
    <div class="hueco"><b>{t}</b><span class="suave peq">{c.piezas.map(x => x.objeto.nombre).join(', ').replace(/, ([^,]*)$/, ' y $1')}</span><span class="cambia">{[[c.aguante, 'aguante'] as const, [c.dano ?? 0, 'daño'] as const].sort((a, b) => b[0] - a[0]).filter(([v]) => v).map(([v, que]) => <Cifra key={que} n={v} que={que} />)}</span></div>
    <button class={fuerte ? 'fuerte' : ''} onClick={() => poner(c)}>{n === 1 ? 'Ya lo llevo' : 'Ya los llevo'}</button></div>;
}
/** El objeto elegido: dónde está, qué cambia y qué hacer con él. */
function Elegido({ ctx, x, editar }: { ctx: Contexto; x: Guardado; editar(): void }) {
  const { p, etapa, img } = ctx, { o, r } = x, mia = p.objetos[p.equipo[r] ?? ''], sitio = sitioDe(o), y = x.x?.x, base = o.base && (buscarBase(CATALOGO, o.base)?.en ?? o.base);
  const e = useMemo(() => ({ ev: x.ev ?? evaluar(p, etapa, r, o, DATOS), ds: diferencias(p, r, o), v: medirEn(p, etapa, r, DATOS)(o) }), [x, p, etapa]);
  return <section class="tarjeta pila elegido"><div class="cabeza"><span class="cosa-i"><Mini o={o} img={img} t={84} />{y?.nivel && <Letra n={y.nivel} duda={y.dudas.length > 0} t={24} />}</span><div><h2><Nombre o={o} /></h2><p class="suave peq">{RAREZA[o.rareza ?? 'normal']}{base && base !== o.nombre ? `, ${base}` : ''}. {y?.pct != null ? `Te da el ${y.pct} % del BIS de tu nivel.` : `${sinLetra(x, p.nivel)}.`}</p></div></div>
    {(sitio || o.donde) && <p class="donde-a"><Icono n="alijo" t={18} c="naranja" /> {sitio === 'Para comparar' ? 'La escribiste tú para comparar' : sitio === 'Inventario' ? 'En tu inventario' : sitio ? `Está en la pestaña ${sitio}` : 'Está en tu alijo'}</p>}
    {x.x || (o.req.lvl ?? 0) > p.nivel ? <><p class="suave peq">{mia ? `Si lo cambias por tu ${mia.nombre}` : `En ${NOMBRE_RANURA[r].toLowerCase()}, que llevas vacío`}</p><Efecto p={p} x={e} o={o} /></> : <p class="suave">Tu build usa otro tipo de arma.</p>}
    <div class="dos-campos"><label>Pestaña<input key={`p${o.id}`} value={sitio === 'Inventario' || sitio === 'Para comparar' ? '' : sitio} placeholder={sitio || 'Sin apuntar'} onChange={e => { const v = e.currentTarget.value.trim().replace(/[(·]/g, ''); ctx.personaje(q => cambiarObjeto(q, o.id, { donde: v ? `Alijo, pestaña ${v}` : 'Alijo' }), `${o.nombre}: ${v ? `en la pestaña ${v}` : 'sin pestaña'}.`); }} /></label>
      <label>Nota<input key={`n${o.id}`} value={o.nota ?? ''} placeholder="Lo que quieras recordar" onChange={e => { const v = e.currentTarget.value.trim(); ctx.personaje(q => cambiarObjeto(q, o.id, { nota: v || null }), `Nota de ${o.nombre} guardada.`); }} /></label></div>
    <div class="botones">{x.x && <button class="fuerte" onClick={() => ponerPieza(ctx, r, o)}>Ya me lo he puesto</button>}<button onClick={editar}>Cambiar sus propiedades</button><button onClick={() => abrirComo(o, p.nivel)}>Ver parecidos en el mercado</button><Salida key={o.id} ctx={ctx} o={o} /></div></section>;
}
const A_MANO: [Ranura, string][] = [['w1', 'Arma'], ['helm', 'Casco'], ['body', 'Pechera'], ['gloves', 'Guantes'], ['boots', 'Botas'], ['belt', 'Cinturón'], ['ring1', 'Anillo'], ['amulet', 'Amuleto'], ['flask1', 'Frasco'], ['charm1', 'Vial']];
/** Lo has vendido o ya no lo tienes. La app no puede saberlo sola. */
function Salida({ ctx, o }: { ctx: Contexto; o: Objeto }) {
  const [vende, setVende] = useState(false), [precio, setPrecio] = useState('');
  if (vende) return <form class="fila" onSubmit={e => { e.preventDefault(); ctx.personaje(q => venderObjeto(q, o.id, precio), `${o.nombre}: vendido${precio.trim() ? ` por ${precio.trim()}` : ''}.`); }}><input autofocus aria-label="Precio de venta" placeholder="Por cuánto, si quieres" value={precio} onInput={e => setPrecio(e.currentTarget.value)} /><button class="fuerte" type="submit">Apuntar la venta</button><button type="button" onClick={() => setVende(false)}>Cancelar</button></form>;
  return <><button onClick={() => setVende(true)}>Lo he vendido</button><button aria-label={`Quitar ${o.nombre}`} onClick={() => ctx.personaje(q => quitarObjeto(q, o.id), `${o.nombre}: quitado.`)}>Quitarlo</button></>;
}
/** Los últimos cambios, para volver a cualquier punto. */
function Movimientos({ ctx }: { ctx: Contexto }) {
  const { atras, adelante } = ctx.historial;
  return <section class="tarjeta pila movimientos"><h2>Movimientos</h2>{!atras.length && !adelante.length && <p class="suave peq">Aquí saldrá lo que añadas, cambies, vendas o quites, para volver atrás.</p>}
    {adelante.map((x, i) => ({ x, n: adelante.length - i })).slice(-5).map(({ x, n }) => { return <button key={`d${n}`} class="suave" onClick={() => ctx.volver('adelante', n)}><span>{x.hora}</span><s>{x.texto}</s><b>Rehacer</b></button>; })}
    {atras.slice(-10).reverse().map((x, i) => <button key={`a${atras.length - i}`} onClick={() => ctx.volver('atras', i + 1)}><span class="suave">{x.hora}</span><span>{x.texto}</span><b>{i ? 'Deshacer hasta aquí' : 'Deshacer'}</b></button>)}
    <p class="suave peq">También con Ctrl+Z y Ctrl+Y. La lista empieza de cero al cerrar la app; lo guardado se queda.</p></section>;
}
