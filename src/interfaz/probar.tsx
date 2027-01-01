import { useMemo, useState } from 'preact/hooks';
import { valorar } from '../nucleo/veredicto.ts';
import { calcular, conPieza, guardarObjeto, NOMBRE_RANURA, RANURAS, ranurasPara, requisitos, ATRIBUTO, type Ranura } from '../nucleo/personaje.ts';
import { cuantoDe } from '../nucleo/mejoras.ts';
import { COLOR_FALLO } from './colores.ts';
import { Antes, Aviso, Nombre, type Contexto } from './comunes.tsx';

export function Probar({ ctx, abrir }: { ctx: Contexto; abrir(t: string): void }) {
  const { p, prueba, estado } = ctx;
  const [texto, setTexto] = useState(''), [filtro, setFiltro] = useState('');
  const guardados = useMemo(() => Object.values(p.objetos).filter(o => ranurasPara(o.clase).length && o.clase !== 'flask' && o.clase !== 'charm' && `${o.nombre} ${o.base ?? ''} ${o.mods.map(m => m.texto).join(' ')}`.toLowerCase().includes(filtro.toLowerCase())), [p.objetos, filtro]);
  return <div class="dos">
    <section class="pila">
      <h2>Elige un objeto</h2>
      <p class="suave">En el juego, pon el cursor encima y cópialo con Ctrl+C. Después pulsa {estado.ajustes.teclas.valorar}, o pégalo aquí.</p>
      <textarea rows={5} placeholder="Texto copiado del juego" value={texto} onInput={e => setTexto(e.currentTarget.value)} />
      <div class="fila"><button class="fuerte" disabled={!texto.trim()} onClick={() => { abrir(texto); setTexto(''); }}>Ver si me sirve</button><button onClick={async () => abrir(await window.vigia.leerPortapapeles())}>Usar lo último copiado</button></div>
      <h3 style="margin-top:10px">O uno que ya tienes</h3>
      <input placeholder="Filtrar por nombre o propiedad" value={filtro} onInput={e => setFiltro(e.currentTarget.value)} />
      <div class="lista">{guardados.map(o => { const r = RANURAS.find(x => p.equipo[x] === o.id); return <button key={o.id} aria-pressed={prueba?.objeto?.id === o.id} onClick={() => ctx.probar({ objeto: o, equipo: null, titulo: o.nombre })}><Nombre o={o} /> <span class="suave peq">{r ? `puesto: ${NOMBRE_RANURA[r].toLowerCase()}` : o.donde ?? ''}</span></button>; })}{!guardados.length && <p class="suave">Nada con ese texto.</p>}</div>
    </section>
    <section>{!prueba ? <p class="suave">Aquí verás el antes y el después.</p> : prueba.equipo ? <Conjunto ctx={ctx} /> : <Resultado ctx={ctx} key={prueba.objeto!.huella + prueba.objeto!.id} />}</section>
  </div>;
}
function Conjunto({ ctx }: { ctx: Contexto }) {
  const { p, prueba } = ctx, eq = prueba!.equipo!, cambian = RANURAS.filter(r => eq[r] !== p.equipo[r]);
  const rotos = requisitos(p, eq).filter(r => r.grave);
  if (!cambian.length) return <p class="bien">Hecho: ya llevas este conjunto.</p>;
  return <div class="pila"><h2>{prueba!.titulo}</h2>
    <table><tbody>{cambian.map(r => <tr key={r}><td class="suave">{NOMBRE_RANURA[r]}</td><td>{p.objetos[p.equipo[r] ?? '']?.nombre ?? 'Vacío'} → <Nombre o={p.objetos[eq[r]!]!} /></td></tr>)}</tbody></table>
    <Antes filas={cuantoDe(p, p.equipo, eq)} />{rotos.map(r => <Aviso mal key={r.objeto.id + r.atributo}>{r.objeto.nombre} pide {r.pide} de {ATRIBUTO[r.atributo]} y tendrías {r.tienes}.</Aviso>)}
    <p class="suave peq">Es un cálculo a partir de tu panel. Después de cambiarlas, compara la vida y las resistencias con las del juego.</p>
    <div class="fila"><button class="fuerte" onClick={() => ctx.personaje(q => ({ ...q, equipo: eq }), 'Equipo actualizado.')}>Ya me las he puesto</button><button onClick={() => ctx.probar(null)}>Descartar</button></div></div>;
}
function Resultado({ ctx }: { ctx: Contexto }) {
  const { p, prueba } = ctx, o = prueba!.objeto!;
  const [ranura, setRanura] = useState<Ranura | undefined>(undefined);
  const v = useMemo(() => valorar(p, o, ranura), [p, o, ranura]), opciones = ranurasPara(o.clase);
  const guardado = o.id && p.objetos[o.id] ? o.id : Object.values(p.objetos).find(x => x.huella && x.huella === o.huella)?.id;
  const poner = (r: Ranura) => { ctx.personaje(q => { const g = guardarObjeto(q, o), id = guardado ?? g.id; return { ...g.p, equipo: conPieza(q.equipo, r, id) }; }, `${o.nombre} puesto en: ${NOMBRE_RANURA[r].toLowerCase()}.`); };
  const t = calcular(p);
  return <div class="pila">
    <div><div class={`fallo ${COLOR_FALLO[v.fallo]}`}>{v.titulo}</div><h3>{o.clase ? <Nombre o={o} /> : 'Texto no reconocido'}</h3></div>
    {v.razones.map(r => <p key={r}>{r}</p>)}
    {opciones.length > 1 && v.ranura && <label class="fila">Comparar con <select value={v.ranura} onChange={e => setRanura(e.currentTarget.value as Ranura)}>{opciones.map(r => <option key={r} value={r}>{NOMBRE_RANURA[r]}: {p.objetos[p.equipo[r] ?? '']?.nombre ?? 'vacío'}</option>)}</select></label>}
    {v.cambios.length > 0 && v.equipo && <Antes filas={cuantoDe({ ...p, objetos: { ...p.objetos, ...(guardado ? {} : { __nuevo: { ...o, id: '__nuevo' } }) } }, p.equipo, v.equipo)} />}
    {v.cambios.length === 0 && v.equipo && v.fallo !== 'parecido' && <p class="suave">No cambia ninguna cifra que la app sepa calcular. Vida {t.hp}.</p>}
    {v.cuidado.map(c => <Aviso key={c}>{c}</Aviso>)}
    {o.avisos.map(c => <Aviso key={c}>{c}</Aviso>)}
    {v.ranura && p.equipo[v.ranura] !== (guardado ?? '') && <div class="fila"><button class="fuerte" onClick={() => poner(v.ranura!)}>Ya me lo he puesto</button>
      {!guardado && <button onClick={() => ctx.personaje(q => guardarObjeto(q, o).p, `${o.nombre} guardado en tu colección.`)}>Guardar en mi colección</button>}<button onClick={() => ctx.probar(null)}>Descartar</button></div>}
    {guardado && !RANURAS.some(r => p.equipo[r] === guardado) && <div><button class="enlace" onClick={() => { ctx.personaje(q => { const objetos = { ...q.objetos }; const enUso = [...Object.values(q.equipoPanel), ...Object.values(q.original.equipo)].includes(guardado); if (!enUso) delete objetos[guardado]; return { ...q, objetos }; }, `${o.nombre} quitado de tu colección.`); ctx.probar(null); }}>Ya no lo tengo</button></div>}
    {o.texto && <details><summary>Texto original</summary><pre class="peq suave" style="white-space:pre-wrap">{o.texto}</pre></details>}
  </div>;
}
