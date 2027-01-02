// Mi alijo: lees un objeto por pulsación y la app dice cuáles mejoran lo que llevas.
import { useMemo, useState } from 'preact/hooks';
import { conPieza, NOMBRE_RANURA, quitarObjeto, RANURAS, ranurasPara, sitioDe, type Ranura } from '../nucleo/personaje.ts';
import { medirEn, mejorGuardado, mejorHueco, type Conjunto, type EnHueco } from '../nucleo/tiers.ts';
import { evaluar, type Evaluacion } from '../nucleo/recomendar.ts';
import { redondear } from '../nucleo/modificadores.ts';
import type { ClaseObjeto, Objeto } from '../nucleo/objetos.ts';
import { Nombre, type Contexto } from './comunes.tsx';
import { Regla } from './niveles.tsx';
import { buscarBase } from '../nucleo/catalogo.ts';
import { CATALOGO, DATOS } from './datos.ts';
import { Editor, Efecto } from './editor.tsx';
import { diferencias, ponerPieza } from './pieza.tsx';
import { Icono, Letra, Mini, Tecla } from './visual.tsx';

interface Guardado { o: Objeto; x: EnHueco | null; r: Ranura; ev: Evaluacion | null }
const GRUPO: [ClaseObjeto, string][] = [['ring', 'Anillos'], ['amulet', 'Amuletos'], ['dagger', 'Dagas'], ['weapon', 'Armas'], ['offhand', 'Mano secundaria'], ['helm', 'Cascos'], ['body', 'Pecheras'], ['gloves', 'Guantes'], ['boots', 'Botas'], ['belt', 'Cinturones'], ['flask', 'Frascos'], ['charm', 'Viales']];
const RAREZA: Record<string, string> = { normal: 'Normal', magic: 'Mágico', rare: 'Raro', unique: 'Único' };
const conSigno = (n: number) => `${n > 0 ? '+' : '−'}${redondear(Math.abs(n), 1).toLocaleString('es')} %`;
const Cifra = ({ n, que }: { n: number; que: string }) => <span><b class={n > 0 ? 'bien' : 'mal'}>{conSigno(n)}</b> {que}</span>;
const sinPuntos = (o: Objeto) => o.clase === 'flask' || o.clase === 'charm';
/** Por qué no lleva letra. */
const sinLetra = (x: Guardado, nivel: number) => (x.o.req.lvl ?? 0) > nivel ? `Pide nivel ${x.o.req.lvl}` : !x.x ? 'No es un arma de tu build' : 'No sé puntuarlo';

export function Alijo({ ctx, leer }: { ctx: Contexto; leer(t: string): void }) {
  const { p, etapa, alijo, img } = ctx, [filtro, setFiltro] = useState(''), [sel, setSel] = useState<string | null>(null), [editar, setEditar] = useState<Guardado | null>(null);
  const todos = useMemo(() => {
    const puesto = new Set(RANURAS.map(r => p.equipo[r]));
    return Object.values(p.objetos).filter(o => !puesto.has(o.id) && ranurasPara(o.clase).length).map((o): Guardado => { const x = mejorHueco(p, etapa, o, DATOS), r = x?.ranura ?? ranurasPara(o.clase)[0]!; return { o, x, r, ev: x && !sinPuntos(o) ? evaluar(p, etapa, r, o, DATOS) : null }; })
      .sort((a, b) => Number(b.x?.mejora ?? false) - Number(a.x?.mejora ?? false) || (b.x?.x.pct ?? -1) - (a.x?.x.pct ?? -1));
  }, [p, etapa]);
  const mejores = useMemo(() => mejorGuardado(p, DATOS), [p]), util = (x: Guardado) => !!x.x?.mejora, utiles = todos.filter(util).length;
  const sitios = [...new Set(todos.map(x => sitioDe(x.o)).filter(Boolean))].sort(), elegido = filtro === '+' || sitios.includes(filtro) ? filtro : '';
  const ver = todos.filter(x => !elegido || (elegido === '+' ? util(x) : sitioDe(x.o) === elegido));
  const grupos = GRUPO.map(([c, n]) => ({ n, xs: ver.filter(x => x.o.clase === c) })).filter(g => g.xs.length), uno = ver.find(x => x.o.id === sel) ?? grupos[0]?.xs[0] ?? null;
  const poner = (c: Conjunto) => ctx.personaje(q => ({ ...q, equipo: c.piezas.reduce((e, x) => conPieza(e, x.ranura, x.objeto.id), q.equipo) }), `Te has puesto ${c.piezas.map(x => x.objeto.nombre).join(' y ')}.`);
  if (editar) return <Editor ctx={ctx} r={editar.r} de={editar.o} poner={o => { ponerPieza(ctx, editar.r, o); setEditar(null); }} cerrar={() => setEditar(null)} />;
  const igual = mejores.aguantar && mejores.pegar && mejores.aguantar.piezas.map(x => x.objeto.id).sort().join() === mejores.pegar.piezas.map(x => x.objeto.id).sort().join();
  const filtros: [string, string, number][] = [['', 'Todo', todos.length], ['+', 'Solo lo que mejora', utiles], ...(sitios.length > 1 ? sitios.map((s): [string, string, number] => [s, s === 'Inventario' || s === 'Para comparar' ? s : `Pestaña ${s}`, todos.filter(x => sitioDe(x.o) === s).length]) : [])];
  return <>
    <header class="quien"><div><span class="suave">{todos.length === 1 ? '1 objeto leído' : `${todos.length} objetos leídos`}, {utiles === 1 ? '1 mejora' : `${utiles} mejoran`} lo que llevas</span><h1>Mi alijo</h1></div><span class="hueco" />
      <button onClick={() => ctx.ir('personaje')}>Volver a mi personaje</button><button class={alijo.activo ? '' : 'fuerte'} aria-pressed={alijo.activo} onClick={() => ctx.ponerAlijo({ activo: !alijo.activo, ...(alijo.activo ? {} : { leidos: 0, ultimo: null }) })}><Icono n="alijo" t={18} /> {alijo.activo ? 'Terminar' : 'Leer más objetos'}</button></header>
    {alijo.activo && <div class="modo-alijo activo"><div class="fila"><label class="marca">Pestaña <input value={alijo.pestana} placeholder="Opcional" onInput={e => ctx.ponerAlijo({ pestana: e.currentTarget.value })} /></label><b class="naranja">{alijo.leidos === 1 ? '1 leído' : `${alijo.leidos} leídos`}</b><span class="hueco" role="status">{alijo.ultimo ?? `Copia un objeto en el juego con Ctrl+C y pulsa ${ctx.estado.ajustes.teclas.valorar}.`}</span><button onClick={async () => leer(await window.vigia.leerPortapapeles())}>Guardar lo último copiado</button></div></div>}
    {(mejores.aguantar || mejores.pegar) && <section class="pila"><h2>Lo mejor que ya tienes guardado</h2><div class="mejores">
      {igual ? <Mejor ctx={ctx} c={mejores.aguantar!} t="Para aguantar y pegar más" fuerte poner={poner} /> : <>{mejores.aguantar && <Mejor ctx={ctx} c={mejores.aguantar} t="Para aguantar más" fuerte poner={poner} />}{mejores.pegar && <Mejor ctx={ctx} c={mejores.pegar} t="Para pegar más" fuerte={!mejores.aguantar} poner={poner} />}</>}</div></section>}
    <div class="alijo-z"><div class="pila">
      {todos.length > 0 && <div class="fila">{filtros.map(([k, n, c]) => <button key={k} aria-pressed={elegido === k} class="filtro" onClick={() => setFiltro(k)}>{n}, {c}</button>)}</div>}
      {!todos.length ? <div class="libre"><b>Todavía no has leído ninguno</b><p class="suave">Pulsa «Leer más objetos» y sigue los pasos. Aquí saldrán con su letra, de mejor a peor.</p></div> : !ver.length && <p class="suave">Nada de lo que has leído mejora lo que llevas.</p>}
      <div class="grupos-a">{grupos.map(g => { const r = g.xs[0]!.r, mia = p.objetos[p.equipo[r] ?? ''], misma = g.xs.every(x => x.r === r), letra = g.xs[0]!.x?.mia?.nivel, nada = !g.xs.some(util);
        return <section key={g.n} style={{ '--n': Math.min(6, g.xs.length) }}><div class="fila"><h2 class="hueco">{g.n}, {g.xs.length}</h2>{misma && mia && g.xs.length > 2 && <span class="suave peq">Comparados con tu {mia.nombre}{letra && `, ${letra}`}</span>}</div>
          <div class="cosas">{g.xs.map(x => <button key={x.o.id} class="cosa" aria-pressed={uno === x} onClick={() => setSel(x.o.id)}><span class="cosa-i"><Mini o={x.o} img={img} t={84} />{x.x?.x.nivel && <Letra n={x.x.x.nivel} duda={x.x.x.dudas.length > 0} t={24} />}</span><Nombre o={x.o} />
            {x.x?.x.nivel ? <span class="cosa-c">{x.ev?.dano ? <Cifra n={x.ev.dano} que="daño" /> : null}{x.ev?.aguante ? <Cifra n={x.ev.aguante} que="aguante" /> : null}{x.ev?.dano == null && !sinPuntos(x.o) && <span class="suave">? daño sin calcular</span>}{(sinPuntos(x.o) || (x.ev?.dano === 0 && !x.ev.aguante)) && <span class="suave">{util(x) ? 'Más de lo que pide la guía' : 'No mejora nada'}</span>}{x.x.x.falta.length > 0 && <span class="medio">Te falta {x.x.x.falta.join(' y ')}</span>}</span> : <span class="suave peq">{sinLetra(x, p.nivel)}</span>}</button>)}</div>
          {nada && mia && misma && <p class="suave peq">Quédate con tu {mia.nombre}{letra && `, ${letra}`}: ninguno de estos lo mejora.</p>}{nada && !misma && <p class="suave peq">Lo que llevas es mejor.</p>}</section>; })}</div>
      {todos.length > 0 && <Regla />}</div>
      <aside class="pila">{uno && <Elegido ctx={ctx} x={uno} editar={() => setEditar(uno)} />}
        <section class="tarjeta pila"><h2>Cómo se lee</h2><ol class="pasos-a"><li>Pulsa «Leer más objetos» y escribe en qué pestaña estás</li><li>En el juego, pon el ratón encima de un objeto y pulsa <Tecla>Ctrl+C</Tecla></li><li>Pulsa <Tecla>{ctx.estado.ajustes.teclas.valorar}</Tecla> y aparece aquí con su letra</li></ol><p class="peq suave">Va de uno en uno: el juego no deja leer la pestaña entera.</p></section></aside></div>
  </>;
}
function Mejor({ ctx, c, t, fuerte, poner }: { ctx: Contexto; c: Conjunto; t: string; fuerte?: boolean; poner(c: Conjunto): void }) {
  const { p, etapa, img } = ctx, n = c.piezas.length;
  return <div class={`mejor ${fuerte ? 'primera' : ''}`}><div class="mejor-i">{c.piezas.map(x => { const k = mejorHueco(p, etapa, x.objeto, DATOS); return <span class="cosa-i" key={x.objeto.id}><Mini o={x.objeto} img={img} t={66} />{k?.x.nivel && <Letra n={k.x.nivel} duda={k.x.dudas.length > 0} t={21} />}</span>; })}</div>
    <div class="hueco"><b>{t}</b><span class="suave peq">{c.piezas.map(x => x.objeto.nombre).join(', ').replace(/, ([^,]*)$/, ' y $1')}</span><span class="cambia">{[[c.aguante, 'aguante'] as const, [c.dano ?? 0, 'daño'] as const].sort((a, b) => b[0] - a[0]).filter(([v]) => v).map(([v, que]) => <Cifra key={que} n={v} que={que} />)}</span></div>
    <button class={fuerte ? 'fuerte' : ''} onClick={() => poner(c)}>{n === 1 ? 'Ya me lo he puesto' : n === 2 ? 'Ya me he puesto los dos' : `Ya me he puesto los ${n}`}</button></div>;
}
/** El objeto elegido: dónde está, qué cambia y qué hacer con él. */
function Elegido({ ctx, x, editar }: { ctx: Contexto; x: Guardado; editar(): void }) {
  const { p, etapa, img } = ctx, { o, r } = x, mia = p.objetos[p.equipo[r] ?? ''], sitio = sitioDe(o), y = x.x?.x, base = o.base && (buscarBase(CATALOGO, o.base)?.es ?? o.base);
  const e = useMemo(() => ({ ev: x.ev ?? evaluar(p, etapa, r, o, DATOS), ds: diferencias(p, r, o), v: medirEn(p, etapa, r, DATOS)(o) }), [x, p, etapa]);
  return <section class="tarjeta pila elegido"><div class="cabeza"><span class="cosa-i"><Mini o={o} img={img} t={84} />{y?.nivel && <Letra n={y.nivel} duda={y.dudas.length > 0} t={24} />}</span><div><h2><Nombre o={o} /></h2><p class="suave peq">{RAREZA[o.rareza ?? 'normal']}{base && base !== o.nombre ? `, ${base.toLowerCase()}` : ''}. {y?.pct != null ? `Te da el ${y.pct} % del BIS de tu nivel.` : `${sinLetra(x, p.nivel)}.`}</p></div></div>
    {(sitio || o.donde) && <p class="donde-a"><Icono n="alijo" t={18} c="naranja" /> {sitio === 'Para comparar' ? 'La escribiste tú para comparar' : sitio === 'Inventario' ? 'En tu inventario' : sitio ? `Está en la pestaña ${sitio}` : 'Está en tu alijo'}</p>}
    {x.x || (o.req.lvl ?? 0) > p.nivel ? <><p class="suave peq">{mia ? `Si lo cambias por tu ${mia.nombre}` : `En ${NOMBRE_RANURA[r].toLowerCase()}, que llevas vacío`}</p><Efecto p={p} x={e} o={o} /></> : <p class="suave">Tu build usa otro tipo de arma.</p>}
    <div class="botones">{x.x && <button class="fuerte" onClick={() => ponerPieza(ctx, r, o)}>Ya me lo he puesto</button>}<button onClick={editar}>Abrirlo en el editor</button><button class="enlace" aria-label={`Quitar ${o.nombre}`} onClick={() => ctx.personaje(q => quitarObjeto(q, o.id), `${o.nombre} quitado de la lista.`)}>Ya no lo tengo, quitarlo</button></div></section>;
}
