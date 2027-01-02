// Mi filtro: qué enseña y qué esconde el juego en el suelo, y lo que la app ha aprendido de los objetos leídos.
import { useEffect, useState } from 'preact/hooks';
import { MARCA } from '../marca.ts';
import { MINIMO, partes, planDe, propuestas, type EstadoFiltro, type RarezaFiltro } from '../nucleo/filtro.ts';
import type { EstadoDelFiltro } from '../principal/contrato.ts';
import { Aviso, type Contexto } from './comunes.tsx';
import { ConPermiso } from './permisos.tsx';
import { CATALOGO, cuando } from './datos.ts';
import { Tecla, Titulo } from './visual.tsx';

const TIPO: Record<string, string> = { 'Body Armours': 'pecheras', Boots: 'botas', Gloves: 'guantes', Helmets: 'cascos', Daggers: 'dagas' };
const RAREZA: Record<RarezaFiltro, string> = { normal: 'normal', magic: 'mágico', rare: 'raro' };
const NIVEL: Record<string, string> = { '0-SOFT': 'suave', '1-REGULAR': 'normal', '2-SEMI-STRICT': 'semiestricto', '3-STRICT': 'estricto', '4-VERY-STRICT': 'muy estricto' };
const unir = (xs: string[]) => xs.join(', ').replace(/, ([^,]*)$/, ' y $1');
const nombre = (k: string) => { const x = partes(CATALOGO, k); return x ? `${x.base.es ?? x.base.en} (${RAREZA[x.rareza]})` : k; };

export function Filtro({ ctx }: { ctx: Contexto }) {
  const f = ctx.estado.filtro, plan = planDe(ctx.p, ctx.estado.etapas, CATALOGO), ideas = propuestas(f, CATALOGO);
  const [hay, setHay] = useState<EstadoDelFiltro | null>(null), [ocupado, setOcupado] = useState(false), [hecho, setHecho] = useState(false);
  const poner = (x: Partial<EstadoFiltro>, m?: string) => ctx.cambiar(e => ({ ...e, filtro: { ...e.filtro, ...x } }), m);
  const permitido = ctx.estado.ajustes.permisos.filtro === true;
  const sello = JSON.stringify([permitido, f.resaltar, f.atenuar, f.ocultar, f.aceptados, plan]);
  // El proceso principal guarda los cambios 200 ms después; se le pregunta cuando ya los tiene.
  useEffect(() => { if (!permitido) { setHay(null); return; } let vivo = true; const r = setTimeout(() => void window.vigia.verFiltro().then(x => { if (vivo) setHay(x); }), 500); return () => { vivo = false; clearTimeout(r); }; }, [sello]);
  const hacer = async () => { setOcupado(true); const x = await window.vigia.hacerFiltro(); setHay(x); setHecho(!x.error); setOcupado(false); };
  const suyas = unir([...plan.armas.map(t => TIPO[t] ?? t), ...plan.armadura.map(a => TIPO[a.clase]!)]);
  const MODOS: ['resaltar' | 'atenuar' | 'ocultar', string, string][] = [
    ['resaltar', 'Resaltar lo que puede servirte', suyas ? `Piezas raras de tu build: ${suyas}, desde el nivel ${plan.desde}.` : 'Importa tu build para saber qué resaltar.'],
    ['atenuar', 'Atenuar las armas raras que no usas', 'Se ven en pequeño y sin fondo. No se ocultan.'],
    ['ocultar', 'Ocultar lo blanco y azul que no usas', 'Armas de otras builds y bases viejas. Si traen calidad o huecos, se ven.'],
  ];
  return <>
    <section class="pila"><Titulo i="bolsa" sub="Parte del filtro de NeverSink que sigues en el juego. El suyo no se toca.">Tu filtro</Titulo>
      <ConPermiso ctx={ctx} p="filtro">{!hay ? <p class="suave">Mirando la carpeta del juego…</p> : <>
        {hay.error && <Aviso mal>{hay.error}</Aviso>}
        {!hay.origen ? <p>No encuentro un filtro de NeverSink. Síguelo desde la página de Path of Exile, elígelo una vez en el juego y vuelve aquí.</p>
          : <p class="suave">NeverSink {hay.origen.version}, {NIVEL[hay.origen.tipo] ?? hay.origen.tipo.toLowerCase()}{hay.origen.fecha && `, del ${cuando(hay.origen.fecha).texto}`}.</p>}
        {hay.origen && <div class="fila"><button class={hay.estado === 'al-dia' ? '' : 'fuerte'} disabled={ocupado} onClick={hacer}>{ocupado ? 'Comprobando…' : hay.estado === 'falta' ? 'Crear mi filtro' : 'Rehacer mi filtro'}</button>
          <span role="status" class={hay.estado === 'al-dia' ? 'bien' : 'medio'}>{hay.estado === 'al-dia' ? 'Está al día.' : hay.estado === 'cambia' ? 'Hay cambios sin aplicar, tuyos o de NeverSink.' : hay.estado === 'ajeno' ? 'Ya hay un POETA.filter que no ha hecho la app.' : 'Todavía no lo has creado.'}</span></div>}
        {(hecho || hay.estado === 'al-dia') && <p>En el juego abre Opciones, recarga la lista de filtros de objetos y elige <b>{MARCA}</b>. Hazlo cada vez que lo rehagas.</p>}</>}</ConPermiso></section>
    <section class="pila"><Titulo i="lupa" sub="Solo actúa hasta zona 64. Los únicos, las monedas y las gemas se quedan como en NeverSink.">Qué hace</Titulo>
      {MODOS.map(([k, n, que]) => <div key={k}><label class="marca"><input type="checkbox" checked={f[k]} onChange={e => poner({ [k]: e.currentTarget.checked })} /> <b>{n}</b></label><p class="suave peq">{que}</p></div>)}</section>
    <section class="pila"><Titulo i="libro" sub={`Cada objeto que lees con ${ctx.estado.ajustes.teclas.valorar} cuenta. Si ${MINIMO} distintos del mismo tipo no te sirven, te propongo quitarlo del medio.`}>Lo que va aprendiendo</Titulo>
      {ideas.length ? <table><tbody>{ideas.slice(0, 30).map(x => <tr key={x.clave}><td>{nombre(x.clave)}<div class="suave peq">{x.veces} leídos y ninguno te servía</div></td><td class="n"><button onClick={() => poner({ aceptados: [...f.aceptados, x.clave] }, `${nombre(x.clave)}: ${x.rareza === 'rare' ? 'se atenuará' : 'se ocultará'} al rehacer el filtro.`)}>{x.rareza === 'rare' ? 'Atenuar' : 'Ocultar'}</button> <button class="enlace" onClick={() => poner({ rechazados: [...f.rechazados, x.clave] })}>Seguir viéndolo</button></td></tr>)}</tbody></table>
        : <p class="suave">Nada que proponer todavía. Copia objetos con <Tecla>Ctrl+C</Tecla> y pulsa <Tecla>{ctx.estado.ajustes.teclas.valorar}</Tecla>.</p>}
      {f.aceptados.length > 0 && <><h3>Ya quitados del medio</h3><table><tbody>{f.aceptados.map(k => <tr key={k}><td>{nombre(k)}</td><td class="n"><button class="enlace" aria-label={`Volver a ver ${nombre(k)}`} onClick={() => poner({ aceptados: f.aceptados.filter(x => x !== k), rechazados: [...f.rechazados, k] })}>Volver a verlo</button></td></tr>)}</tbody></table></>}</section>
  </>;
}
