// Permisos: se explican y se aceptan al abrir, y se cambian en Ajustes. Quien se niega de verdad es el proceso principal.
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { MARCA } from '../marca.ts';
import type { Ajustes } from '../nucleo/estado.ts';
import { PERMISOS, sinContestar, type Permiso, type Permisos } from '../nucleo/permisos.ts';
import type { EnJuego } from '../principal/contrato.ts';
import type { Contexto } from './comunes.tsx';
import { Icono, Titulo } from './visual.tsx';

const ICONO: Record<Permiso, string> = { portapapeles: 'probar', copiar: 'teclado', registro: 'nivel', precios: 'guia', imagenes: 'alijo', filtro: 'bolsa' };
const NUNCA = ['Enviar tus datos, tu personaje o tu alijo a internet.', 'Entrar en tu cuenta de Path of Exile o pedirte la contraseña.', 'Jugar por ti, modificar el juego o enviarle algo más que esa copia.', 'Guardar o enseñar el chat.'];

function Uno({ id, si, poner, children }: { id: Permiso; si: boolean; poner(x: boolean): void; children?: ComponentChildren }) {
  const x = PERMISOS.find(y => y.id === id)!;
  return <div class="permiso"><Icono n={ICONO[id]} t={34} /><div class="pila"><b>{x.nombre}</b><p>{x.para}</p><p class="suave peq">{x.accede}</p><p class="suave peq">Si no lo permites: {x.sin.charAt(0).toLowerCase() + x.sin.slice(1)}</p>{children}</div>
    <label class="marca"><input type="checkbox" aria-label={x.nombre} checked={si} onChange={e => poner(e.currentTarget.checked)} /> {si ? 'Permitido' : 'No permitido'}</label></div>;
}
const Nunca = () => <div class="nunca"><h3>Lo que {MARCA} nunca hace</h3><ul>{NUNCA.map(x => <li key={x}>{x}</li>)}</ul></div>;

/** Lo primero que se ve mientras quede algo por contestar. Nada viene marcado. */
export function PanelPermisos({ permisos, responder }: { permisos: Permisos; responder(p: Permisos): void }) {
  const faltan = sinContestar(permisos), [xs, setXs] = useState<Permisos>({});
  const cerrar = (f: (id: Permiso) => boolean) => responder(Object.fromEntries(faltan.map(x => [x.id, f(x.id)])));
  const marcados = faltan.filter(x => xs[x.id]).length;
  return <div class="cuerpo portada"><div class="inicio panel panel-permisos">
    <h1>Tú decides a qué accede {MARCA}</h1>
    <p>Todo se queda en tu ordenador. Permite lo que quieras usar; puedes cambiarlo después en Ajustes.</p>
    {faltan.map(x => <Uno key={x.id} id={x.id} si={xs[x.id] === true} poner={si => setXs(y => ({ ...y, [x.id]: si }))} />)}
    <div class="fila"><button class="fuerte" onClick={() => cerrar(() => true)}>Permitir todo</button><button onClick={() => cerrar(id => xs[id] === true)}>{marcados ? `Permitir solo lo marcado (${marcados})` : 'Seguir sin permitir nada'}</button></div>
    <Nunca />
  </div></div>;
}
export function Privacidad({ ctx, poner }: { ctx: Contexto; poner(x: Partial<Ajustes>): void }) {
  const a = ctx.estado.ajustes;
  return <section class="pila"><Titulo i="escudo" sub={`Lo que apagues deja de funcionar al momento. Tus datos se guardan solo en este ordenador.`}>Privacidad y permisos</Titulo>
    {PERMISOS.map(x => <Uno key={x.id} id={x.id} si={a.permisos[x.id] === true} poner={si => poner({ permisos: { ...a.permisos, [x.id]: si } })}>
      {x.id === 'registro' && a.permisos.registro && <Registro j={ctx.enJuego} elegir={async () => { const f = await window.vigia.elegirRegistro(); if (f) poner({ registro: f }); }} />}</Uno>)}
    <Nunca />
    <p class="suave peq">Al bajar algo, GitHub recibe tu dirección de internet, como al abrir cualquier página.</p></section>;
}
const Registro = ({ j, elegir }: { j: EnJuego; elegir(): void }) => <p class={`peq ${j.archivo ? 'bien' : 'medio'}`}>{j.archivo ? `Leyendo ${j.archivo}. ` : 'No encuentro el registro del juego. Está en la carpeta logs de Path of Exile 2. '}<button class="enlace" onClick={elegir}>Elegir otro archivo</button></p>;

/** Para una función que necesita un permiso que falta: lo explica y deja darlo ahí mismo. */
function Pedir({ ctx, p }: { ctx: Contexto; p: Permiso }) {
  const x = PERMISOS.find(y => y.id === p)!;
  return <div class="pide-permiso"><p>{x.accede}</p><button onClick={() => ctx.cambiar(e => ({ ...e, ajustes: { ...e.ajustes, permisos: { ...e.ajustes.permisos, [p]: true } } }))}>Permitir: {x.nombre.charAt(0).toLowerCase() + x.nombre.slice(1)}</button></div>;
}
/** Lo de dentro, o la petición del permiso si aún no se ha dado. */
export const ConPermiso = ({ ctx, p, children }: { ctx: Contexto; p: Permiso; children: ComponentChildren }) => ctx.estado.ajustes.permisos[p] ? <>{children}</> : <Pedir ctx={ctx} p={p} />;
export const BotonCopiado = ({ ctx, t, leer }: { ctx: Contexto; t: string; leer(texto: string): void }) => <ConPermiso ctx={ctx} p="portapapeles"><button onClick={async () => { const x = await window.vigia.leerPortapapeles(); if (x !== null) leer(x); }}>{t}</button></ConPermiso>;
