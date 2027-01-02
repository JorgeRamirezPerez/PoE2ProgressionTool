import { BotonCopiado } from './permisos.tsx';
import { useMemo, useState } from 'preact/hooks';
import { valorar } from '../nucleo/veredicto.ts';
import { calcular, conPieza, guardados, guardarObjeto, quitarObjeto, NOMBRE_RANURA, RANURAS, ranurasPara, requisitos, ATRIBUTO, type Ranura } from '../nucleo/personaje.ts';
import { cuantoDe } from '../nucleo/mejoras.ts';
import { COLOR_FALLO, ICONO_FALLO } from './colores.ts';
import { Antes, Aviso, ComoLeer, Nombre, type Contexto } from './comunes.tsx';
import { comoEste } from '../nucleo/buscador.ts';
import { valorDe } from '../nucleo/mercado.ts';
import { CATALOGO, DATOS } from './datos.ts';
import { abrirComo } from './mercado.ts';
import { ElValor } from './valor.tsx';
import { FichaObjeto, Icono, Mini, Titulo } from './visual.tsx';

export function Probar({ ctx, abrir }: { ctx: Contexto; abrir(t: string): void }) {
  const { p, prueba, estado, recientes } = ctx, t = estado.ajustes.teclas;
  const [texto, setTexto] = useState(''), [filtro, setFiltro] = useState('');
  const mios = useMemo(() => guardados(p).filter(o => ranurasPara(o.clase).length && o.clase !== 'flask' && o.clase !== 'charm' && `${o.nombre} ${o.base ?? ''} ${o.mods.map(m => m.texto).join(' ')}`.toLowerCase().includes(filtro.toLowerCase())), [p.objetos, filtro]);
  return <div class="dos">
    <section class="tarjeta pila">
      <Titulo i="probar">Elige un objeto</Titulo>
      <p><ComoLeer ctx={ctx} tecla={t.valorar} />. Saldrá aquí y sobre el juego.</p>
      <textarea rows={5} placeholder="O pega aquí el texto copiado del juego" value={texto} onInput={e => setTexto(e.currentTarget.value)} />
      <div class="fila"><button class="fuerte" disabled={!texto.trim()} onClick={() => { abrir(texto); setTexto(''); }}>Ver si me sirve</button><BotonCopiado ctx={ctx} t="Usar lo último copiado" leer={abrir} /></div>
      {recientes.length > 0 && <><h3 style="margin-top:10px">Los últimos que has leído</h3><div class="lista recientes">{recientes.map(({ objeto: o, hora }) => <button key={o.huella} aria-pressed={prueba?.objeto?.huella === o.huella} onClick={() => ctx.probar({ objeto: o, equipo: null, titulo: o.nombre })}><Mini o={o} img={ctx.img} t={42} /><span><Nombre o={o} /><br /><span class="suave peq">{hora}</span></span></button>)}</div></>}
      <h3 style="margin-top:10px">O uno que ya tienes</h3>
      <input placeholder="Filtrar por nombre o propiedad" value={filtro} onInput={e => setFiltro(e.currentTarget.value)} />
      <div class="lista">{mios.map(o => { const r = RANURAS.find(x => p.equipo[x] === o.id); return <button key={o.id} aria-pressed={prueba?.objeto?.id === o.id} onClick={() => ctx.probar({ objeto: o, equipo: null, titulo: o.nombre })}><Mini o={o} img={ctx.img} t={42} /><span><Nombre o={o} /><br /><span class="suave peq">{r ? `puesto: ${NOMBRE_RANURA[r].toLowerCase()}` : o.donde ?? ''}</span></span></button>; })}{!mios.length && <p class="suave">Nada con ese texto.</p>}</div>
    </section>
    <section class="tarjeta">{!prueba ? <div class="vacio"><Icono n="probar" t={64} /><p>Aquí verás si el objeto te mejora, con el antes y el después.</p></div> : prueba.equipo ? <Conjunto ctx={ctx} /> : <Resultado ctx={ctx} key={prueba.objeto!.huella + prueba.objeto!.id} />}</section>
  </div>;
}
function Conjunto({ ctx }: { ctx: Contexto }) {
  const { p, prueba } = ctx, eq = prueba!.equipo!, cambian = RANURAS.filter(r => eq[r] !== p.equipo[r]);
  const rotos = requisitos(p, eq).filter(r => r.grave);
  if (!cambian.length) return <p class="bien">Hecho: ya llevas este conjunto.</p>;
  return <div class="pila"><h2>{prueba!.titulo}</h2>
    <div class="trueques">{cambian.map(r => <div key={r}><Mini o={p.objetos[p.equipo[r] ?? ''] ?? null} ranura={r} img={ctx.img} t={58} /><span class="naranja">▶</span><Mini o={p.objetos[eq[r]!]!} img={ctx.img} t={58} /><span><span class="suave peq">{NOMBRE_RANURA[r]}</span><br /><Nombre o={p.objetos[eq[r]!]!} /></span></div>)}</div>
    <Antes filas={cuantoDe(p, p.equipo, eq)} />{rotos.map(r => <Aviso mal key={r.objeto.id + r.atributo}>{r.objeto.nombre} pide {r.pide} de {ATRIBUTO[r.atributo]} y tendrías {r.tienes}.</Aviso>)}
    <p class="suave peq">Es un cálculo a partir de tu panel. Después de cambiarlas, compara la vida y las resistencias con las del juego.</p>
    <div class="fila"><button class="fuerte" onClick={() => ctx.personaje(q => ({ ...q, equipo: eq }), 'Equipo actualizado.')}>Ya me las he puesto</button><button onClick={() => ctx.probar(null)}>Descartar</button></div></div>;
}
function Resultado({ ctx }: { ctx: Contexto }) {
  const { p, prueba } = ctx, o = prueba!.objeto!;
  const [ranura, setRanura] = useState<Ranura | undefined>(undefined);
  const v = useMemo(() => valorar(p, o, ranura), [p, o, ranura]), opciones = ranurasPara(o.clase);
  const guardado = o.id && p.objetos[o.id] && !p.objetos[o.id]!.fuera ? o.id : guardados(p).find(x => x.huella && x.huella === o.huella)?.id;
  const poner = (r: Ranura) => { ctx.personaje(q => { const g = guardarObjeto(q, o), id = guardado ?? g.id; return { ...g.p, equipo: conPieza(q.equipo, r, id) }; }, `${o.nombre} puesto en: ${NOMBRE_RANURA[r].toLowerCase()}.`); };
  const t = calcular(p);
  return <div class="pila">
    <div class={`veredicto v-${COLOR_FALLO[v.fallo]}`}><span class="veredicto-i">{ICONO_FALLO[v.fallo]}</span><div><div class={`fallo ${COLOR_FALLO[v.fallo]}`}>{v.titulo}</div><div>{o.clase ? <Nombre o={o} /> : 'Texto no reconocido'}</div></div></div>
    {v.razones.map(r => <p key={r}>{r}</p>)}
    {opciones.length > 1 && v.ranura && <label class="fila">Comparar con <select value={v.ranura} onChange={e => setRanura(e.currentTarget.value as Ranura)}>{opciones.map(r => <option key={r} value={r}>{NOMBRE_RANURA[r]}: {p.objetos[p.equipo[r] ?? '']?.nombre ?? 'vacío'}</option>)}</select></label>}
    {o.clase && <div class="cara-a-cara">{v.reemplaza && v.reemplaza.id !== o.id && <div><h3 class="grupo">Lo que llevas</h3><FichaObjeto o={v.reemplaza} img={ctx.img} /></div>}<div><h3 class="grupo naranja">El que pruebas</h3><FichaObjeto o={o} img={ctx.img} /></div></div>}
    <EnElMercado o={o} nivel={p.nivel} />
    {v.cambios.length > 0 && v.equipo && <Antes filas={cuantoDe({ ...p, objetos: { ...p.objetos, ...(guardado ? {} : { __nuevo: { ...o, id: '__nuevo' } }) } }, p.equipo, v.equipo)} />}
    {v.cambios.length === 0 && v.equipo && v.fallo !== 'parecido' && <p class="suave">No cambia ninguna cifra que la app sepa calcular. Vida {t.hp}.</p>}
    {v.cuidado.map(c => <Aviso key={c}>{c}</Aviso>)}
    {o.avisos.map(c => <Aviso key={c}>{c}</Aviso>)}
    {v.ranura && p.equipo[v.ranura] !== (guardado ?? '') && <div class="fila"><button class="fuerte" onClick={() => poner(v.ranura!)}>Ya me lo he puesto</button>
      {!guardado && <button onClick={() => ctx.personaje(q => guardarObjeto(q, o).p, `${o.nombre} guardado en tu colección.`)}>Guardar en mi colección</button>}<button onClick={() => ctx.probar(null)}>Descartar</button></div>}
    {guardado && !RANURAS.some(r => p.equipo[r] === guardado) && <div><button class="enlace" onClick={() => { ctx.personaje(q => quitarObjeto(q, guardado), `${o.nombre} quitado de tu colección.`); ctx.probar(null); }}>Ya no lo tengo</button></div>}
    {o.texto && <details><summary>Texto original</summary><pre class="peq suave" style="white-space:pre-wrap">{o.texto}</pre></details>}
  </div>;
}
/** Su valor publicado, si lo hay, y las búsquedas preparadas. */
function EnElMercado({ o, nivel }: { o: NonNullable<Contexto['prueba']>['objeto'] & object; nivel: number }) {
  const x = useMemo(() => o.clase ? comoEste(CATALOGO, o, nivel) : null, [o, nivel]), v = valorDe(CATALOGO, o, DATOS.precios);
  if (!x && !v) return null;
  return <section class="en-mercado pila"><h3><Icono n="moneda" t={18} /> Cuánto vale</h3>{v ? <ElValor v={v} /> : <p class="suave">Sin precio publicado: mira por cuánto se venden los parecidos.</p>}
    {x && x.pide.length > 0 && <p class="peq suave">Busco su base con {x.busqueda.bastan && x.busqueda.bastan < x.pide.length ? `al menos ${x.busqueda.bastan} de estas` : 'esto'}: {x.pide.join(' · ')}{x.fuera.length > 0 && `. No sé buscar: ${x.fuera.join(' · ')}`}</p>}
    {x && <div class="fila"><button onClick={() => abrirComo(o, nivel)}>Ver parecidos en el mercado</button>{x.ancha && <button onClick={() => abrirComo(o, nivel, true)}>Buscar más abierto</button>}</div>}</section>;
}
