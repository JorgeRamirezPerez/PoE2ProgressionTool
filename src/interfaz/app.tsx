import { MARCA } from '../marca.ts';
import { render } from 'preact';
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { abrirEstado, conEtapas, estadoInicial, etapaActual, importarPersonaje, nuevoPersonaje, type Estado } from '../nucleo/estado.ts';
import { leerBuild, type Etapa } from '../nucleo/build.ts';
import { guardarObjeto, NOMBRE_RANURA, ranurasPara } from '../nucleo/personaje.ts';
import { leerObjeto, separarObjetos, type Objeto } from '../nucleo/objetos.ts';
import { Aviso, Cabecera, type Contexto, type ModoAlijo, type Pantalla, Pasos, type Prueba, type Reciente } from './comunes.tsx';
import { MiBuild, SelectorEtapa } from './mibuild.tsx';
import { Probar } from './probar.tsx';
import { Numeros } from './numeros.tsx';
import { Alijo } from './alijo.tsx';
import { alLlegarImagen, arteDeGema, arteDeObjeto, imagenDe, olvidarImagenes } from './arte.ts';
import { Buscador } from './buscador.tsx';
import { Filtro } from './filtro.tsx';
import { anotar } from '../nucleo/filtro.ts';
import { valorar } from '../nucleo/veredicto.ts';
import { PanelPermisos } from './permisos.tsx';
import { sinContestar } from '../nucleo/permisos.ts';
import { Ajustes } from './ajustes.tsx';
import { MiPersonaje } from './personaje.tsx';
import { Dano } from './dano.tsx';
import { CATALOGO, DATOS } from './datos.ts';
import { apuntarPaso, historialVacio, moverse } from './historial.ts';
import { engarcesDe } from '../nucleo/runas.ts';
import { pideLaGuia, sirveA } from '../nucleo/usos.ts';
import type { DatosDelDia, EnJuego, Lectura } from '../principal/contrato.ts';
import { bisDe, cambiosBis } from '../nucleo/tiers.ts';
import { buscarBase, nombrar, nombrarTodo } from '../nucleo/catalogo.ts';
import { EXTRA, Globo, type Imagen } from './visual.tsx';

const PANTALLAS: [Pantalla, string, string, string?][] = [['personaje', 'Mi personaje', 'Lo que llevas puesto y tus estadísticas.', 'Personaje'], ['dano', 'Mi daño', 'De dónde sale tu daño y cuánto aporta cada cosa.', 'Daño'], ['mejoras', 'Qué mejorar', 'Qué cambiar primero, por qué y cuánto ganas.', 'Mejorar'], ['gemas', 'Gemas y habilidades', 'Tus habilidades y soportes frente a los de la guía.', 'Gemas'], ['arbol', 'Árbol', 'Qué pasivas tienes y cuál va después.'],
  ['probar', 'Probar un objeto', 'Lee un objeto del juego y mira si te mejora y cuánto vale.', 'Probar'], ['alijo', 'Mi alijo', 'Lo que tienes guardado, lo que te sirve y lo que has vendido.', 'Alijo'], ['buscar', 'Buscador de objetos', 'Busca cualquier objeto del juego y míralo en el mercado.', 'Buscar'], ['filtro', 'Filtro de botín', 'Qué se ve en el suelo mientras juegas.', 'Filtro'], ['numeros', 'Mis números', 'Qué significa cada cifra de tu panel.', 'Números'], ['ajustes', 'Ajustes', 'Privacidad, teclas, panel sobre el juego y tus datos.']];

const ENGARCES = new WeakMap<Objeto, ReturnType<typeof engarcesDe>>();
EXTRA.engarces = o => {
  const e = ENGARCES.get(o) ?? engarcesDe(CATALOGO, o);
  ENGARCES.set(o, e);
  return { huecos: e.huecos, vacios: e.vacios, puestas: e.puestas.map(x => ({ nombre: x.runa ? `${x.runa.en}${x.runa.es ? ` (${x.runa.es})` : ''}${x.seguro ? '' : ', o una parecida'}` : 'Runa que no reconozco', src: imagenDe(x.runa?.arte) })) };
};
/** Las demás ponen su propia cabecera. */
const TITULADAS: Pantalla[] = ['mejoras', 'gemas', 'arbol', 'probar', 'filtro', 'numeros', 'ajustes'];

const conNombres = (e: Estado): Estado => e.personaje ? { ...e, personaje: nombrarTodo(CATALOGO, e.personaje) } : e;

function App() {
  const [estado, setEstado] = useState<Estado | null>(null);
  const [pantalla, setPantalla] = useState<Pantalla>('personaje');
  const [imagenes, setImagenes] = useState<Record<string, string>>({}), [mejora, setMejora] = useState<string | null>(null), [llegadas, setLlegadas] = useState(0);
  const [prueba, setPrueba] = useState<Prueba | null>(null);
  const [aviso, setAviso] = useState<string[]>([]);
  const [teclas, setTeclas] = useState<string[]>([]);
  const [version, setVersion] = useState('');
  const [tostada, setTostada] = useState<{ texto: string; volver: Estado | 'paso' | null } | null>(null);
  const [alijo, setAlijo] = useState<ModoAlijo>({ pestana: '', ultimo: null, id: null, leidos: 0, repaso: null }), modo = useRef(alijo);
  modo.current = alijo;
  const [recientes, setRecientes] = useState<Reciente[]>([]), [historial, setHistorial] = useState(historialVacio), pasos = useRef(historial), [puedeCopiar, setPuedeCopiar] = useState(false);
  const actual = useRef<Estado | null>(null), guardado = useRef(''), imagenesDe = useRef<boolean | undefined>(undefined), [vieja, setVieja] = useState(false);

  const [datos, setDatos] = useState<DatosDelDia | null>(null);
  const [enJuego, setEnJuego] = useState<EnJuego>({ nivel: null, zona: null, archivo: null });
  const ponerDatos = (d: DatosDelDia) => { DATOS.precios = d.precios; DATOS.recomendados = d.recomendados; setDatos(d); };

  useEffect(() => {
    window.vigia.alCambiarDatos(ponerDatos);
    window.vigia.alCambiarJuego(setEnJuego);
    alLlegarImagen(() => setLlegadas(n => n + 1));
    void window.vigia.arrancar().then(a => {
      const e = conNombres(a.estado ? abrirEstado(a.estado) : estadoInicial());
      imagenesDe.current = e.ajustes.permisos.imagenes;
      ponerDatos(a.datos); setEnJuego(a.enJuego);
      guardado.current = JSON.stringify(e);
      actual.current = e; setEstado(e); setPuedeCopiar(a.puedeCopiar); setTeclas(a.teclasFallidas); setVersion(a.version); setImagenes(a.imagenes);
      if (a.aviso) setAviso([a.aviso]);
    });
    window.vigia.alLeerObjeto((t, con: Lectura) => con === 'guardar' ? guardarEnAlijo(t, true) : abrirObjeto(t, con === 'valorar'));
    window.vigia.alCambiarPanel(paneles => cambiar(e => ({ ...e, ajustes: { ...e.ajustes, paneles } })));
    window.vigia.alCambiarVersion(() => setVieja(true));
    const pegar = (ev: ClipboardEvent) => {
      if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLTextAreaElement) return;
      const t = ev.clipboardData?.getData('text/plain');
      if (t) abrirObjeto(t);
    };
    const teclear = (ev: KeyboardEvent) => {
      if (!ev.ctrlKey || ev.altKey || ev.target instanceof HTMLInputElement || ev.target instanceof HTMLTextAreaElement) return;
      const k = ev.key.toLowerCase(), hacia = k === 'z' && !ev.shiftKey ? 'atras' : k === 'y' || k === 'z' ? 'adelante' : null;
      if (hacia) { ev.preventDefault(); volver(hacia); }
    };
    document.addEventListener('paste', pegar); document.addEventListener('keydown', teclear);
    return () => { document.removeEventListener('paste', pegar); document.removeEventListener('keydown', teclear); };
  }, []);
  useEffect(() => {
    if (!estado) return;
    const s = JSON.stringify(estado);
    if (s === guardado.current) return;
    const r = setTimeout(() => { guardado.current = s; void window.vigia.guardar(estado).then(x => {
      // El proceso principal ya conoce el permiso nuevo: lo que negó antes se vuelve a pedir.
      if (imagenesDe.current !== estado.ajustes.permisos.imagenes) { imagenesDe.current = estado.ajustes.permisos.imagenes; olvidarImagenes(); setLlegadas(n => n + 1); }
      setTeclas(x.teclasFallidas); if (x.error) setAviso([x.error]); }); }, 200);
    return () => clearTimeout(r);
  }, [estado]);
  // El BIS solo se vuelve a mirar si cambian tu nivel, la etapa de la guía o los datos.
  const etapa = estado && etapaActual(estado), nivel = estado?.personaje?.nivel;
  useEffect(() => {
    if (!estado?.personaje || !etapa) return;
    const ahora = bisDe(estado.personaje, etapa, DATOS), nuevos = cambiosBis(estado.bis, ahora);
    if (nuevos) cambiar(e => ({ ...e, bis: ahora, avisosBis: nuevos.length ? nuevos : e.avisosBis }));
  }, [nivel, etapa?.id, estado?.personaje?.nombre, datos]);
  useEffect(() => { if (!tostada) return; const r = setTimeout(() => setTostada(null), 7000); return () => clearTimeout(r); }, [tostada]);

  const cambiar = useCallback((f: (e: Estado) => Estado, mensaje?: string) => {
    const antes = actual.current;
    if (!antes) return;
    const despues = f(antes), h = apuntarPaso(pasos.current, antes, despues, mensaje);
    // Se guarda ya: dos cambios seguidos no se pisan.
    actual.current = despues; setEstado(despues);
    if (mensaje) setTostada({ texto: mensaje, volver: h === pasos.current ? antes : 'paso' });
    pasos.current = h; setHistorial(h);
  }, []);
  const volver = useCallback((hacia: 'atras' | 'adelante', veces = 1) => {
    const x = actual.current && moverse(pasos.current, actual.current, hacia, veces);
    if (!x) return;
    pasos.current = x.h; actual.current = x.e; setHistorial(x.h); setEstado(x.e);
    setTostada({ texto: `${hacia === 'atras' ? 'Deshecho' : 'Rehecho'}: ${x.texto}`, volver: null });
  }, []);
  /** Para el filtro: si lo leído le sirve o no, según lo que lleva ahora. */
  const apuntar = (xs: Objeto[]) => cambiar(e => e.personaje ? { ...e, filtro: xs.reduce((f, o) => anotar(f, CATALOGO, o, valorar(e.personaje!, o).fallo), e.filtro) } : e);
  // El juego solo puede subir el nivel: una línea vieja del registro no lo baja.
  useEffect(() => {
    const p = actual.current?.personaje, n = enJuego.nivel;
    if (p && n !== null && n > p.nivel) cambiar(e => e.personaje ? { ...e, personaje: { ...e.personaje, nivel: n } } : e, `Has subido al nivel ${n}.`);
  }, [enJuego, estado?.personaje?.nombre]);
  /** Una pulsación, una lectura: guarda lo leído y lo enseña en el alijo. */
  function guardarEnAlijo(t: string, abrir = false) {
    const m = modo.current, xs = separarObjetos(t).map(x => nombrar(CATALOGO, leerObjeto(x))), sirven = xs.filter(o => ranurasPara(o.clase).length && !o.sinIdentificar);
    if (abrir) setPantalla('alijo');
    if (!sirven.length) { setAlijo(a => ({ ...a, ultimo: `${xs[0]?.sinIdentificar ? 'Está sin identificar' : 'No es una pieza de equipo'}. No lo guardo.` })); return; }
    const pestana = (m.repaso?.pestana ?? m.pestana).trim(), ids: string[] = [], nombres = sirven.map(o => o.nombre).join(', ');
    let nuevos = 0;
    const guardar = (e: Estado): Estado => { let p = e.personaje; if (!p) return e; for (const o of sirven) { const g = guardarObjeto(p, { ...o, donde: pestana ? `Alijo, pestaña ${pestana}` : 'Alijo' }); p = g.p; ids.push(g.id); if (!g.repetido) nuevos++; } return { ...e, personaje: p, filtro: sirven.reduce((f, o) => anotar(f, CATALOGO, o, valorar(e.personaje!, o).fallo), e.filtro) }; };
    const antes = actual.current; if (!antes?.personaje) return;
    const despues = guardar(antes);
    cambiar(() => despues, nuevos ? `${nombres}: guardado en tu alijo.` : undefined);
    setAlijo(a => ({ ...a, id: ids.at(-1) ?? null, leidos: a.leidos + nuevos, ultimo: nuevos ? `Guardado: ${nombres}.` : `${sirven[0]!.nombre} ya estaba guardado.`, repaso: a.repaso && { ...a.repaso, vistos: [...new Set([...a.repaso.vistos, ...ids])] } }));
  }
  function abrirObjeto(t: string, cuenta = true) {
    const primero = separarObjetos(t)[0];
    const o = nombrar(CATALOGO, leerObjeto(primero ?? t));
    if (cuenta) apuntar([o]);
    if (o.clase) setRecientes(xs => [{ objeto: o, hora: new Date().toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' }) }, ...xs.filter(x => x.objeto.huella !== o.huella)].slice(0, 12));
    setPrueba({ objeto: o, equipo: null, titulo: o.nombre }); setPantalla('probar');
  }
  async function importar() {
    const errores: string[] = [], etapas: Etapa[] = [];
    let p: Estado['personaje'] = null;
    for (const a of await window.vigia.abrirArchivos()) {
      try {
        if (!a.texto) throw new Error('Está vacío o es demasiado grande.');
        if (/\.build$/i.test(a.nombre)) etapas.push(leerBuild(a.texto, a.nombre)); else p = nombrarTodo(CATALOGO, importarPersonaje(a.texto));
      } catch (e) { errores.push(`${a.nombre}: ${(e as Error).message}`); }
    }
    setAviso(errores);
    if (!p && !etapas.length) return;
    const partes = [p && `personaje ${p.nombre}`, etapas.length && `${etapas.length} etapa${etapas.length > 1 ? 's' : ''} de la build`].filter(Boolean);
    cambiar(e => ({ ...conEtapas(e, etapas), personaje: p ?? e.personaje }), `Importado: ${partes.join(' y ')}.`);
  }
  const img = useCallback<Imagen>(o => {
    if (!o) return null;
    const original = imagenDe(arteDeObjeto(o));
    if (original) return original;
    if (imagenes[o.id]) return imagenes[o.id]!;
    // Dos piezas no únicas con la misma base se dibujan igual en el juego.
    if (o.rareza === 'unique' || !o.base) return null;
    const id = (b: string | null) => b && (buscarBase(CATALOGO, b)?.id ?? b), suya = id(o.base);
    const igual = Object.values(actual.current?.personaje?.objetos ?? {}).find(x => imagenes[x.id] && id(x.base) === suya && x.rareza !== 'unique' && imagenes[x.id]);
    return igual ? imagenes[igual.id]! : null;
  }, [imagenes, llegadas]);
  const gema = useCallback((n: string) => imagenDe(arteDeGema(n)) ?? imagenes[`gema-${n.toLowerCase().replace(/[^a-z]+/g, '-')}`] ?? null, [imagenes, llegadas]);
  const cuerpo = useRef<HTMLElement>(null);
  useEffect(() => { cuerpo.current?.scrollTo(0, 0); }, [pantalla]);
  const ctx = useMemo<Contexto | null>(() => estado?.personaje ? {
    estado, p: estado.personaje, etapa: etapaActual(estado), cambiar, prueba, img, gema, mejora, alijo, enJuego, ponerAlijo: x => setAlijo(a => ({ ...a, ...x })), verMejora: id => { setMejora(id); if (id) setPantalla('mejoras'); },
    personaje: (f, m) => cambiar(e => e.personaje ? { ...e, personaje: f(e.personaje) } : e, m),
    recientes, historial, volver, copia: puedeCopiar && !!estado.ajustes.permisos.copiar && !!estado.ajustes.permisos.portapapeles,
    ir: setPantalla, probar: x => { setPrueba(x); if (x) setPantalla('probar'); },
  } : null, [estado, prueba, img, gema, mejora, alijo, enJuego, recientes, historial, puedeCopiar]);
  const pide = useMemo(() => pideLaGuia(ctx?.etapa ?? null), [ctx?.etapa]);
  EXTRA.sirve = k => sirveA(pide, k);

  if (!estado) return null;
  if (sinContestar(estado.ajustes.permisos).length) return <PanelPermisos permisos={estado.ajustes.permisos} responder={x => cambiar(e => ({ ...e, ajustes: { ...e.ajustes, permisos: { ...e.ajustes.permisos, ...x } } }))} />;
  const avisos = aviso.length > 0 && <Aviso mal><div class="fila"><div class="hueco">{aviso.map(a => <p key={a}>{a}</p>)}</div><button onClick={() => setAviso([])}>Cerrar</button></div></Aviso>;
  return <>
    {!ctx ? <div class="cuerpo portada"><div class="inicio panel">
      <h1>Compara tu personaje con tu build</h1>
      <p>{MARCA} te dice qué cambiar primero, por qué y cuánto mejora.</p>
      <ol><li>Importa tu personaje (.json) y los archivos .build de la guía. Puedes elegirlos todos a la vez.</li>
        <li>En el juego, pon el ratón encima de un objeto y pulsa <b>{estado.ajustes.teclas.valorar}</b> para saber si te mejora.</li></ol>
      <div class="fila"><button class="fuerte" onClick={importar}>Importar archivos</button>
        <button onClick={() => cambiar(e => ({ ...e, personaje: nuevoPersonaje() }))}>Empezar sin archivo</button></div>
      {estado.etapas.length > 0 && <p class="bien">Build importada: {estado.etapas.length} etapas. Falta tu personaje.</p>}
      {avisos}
      <Legal /></div></div>
      : <div class="app">
        <header class="barra-app">
          <div class="marca-app"><img src="piezas/emblema-diablo.webp" alt="" /><b>{MARCA}</b></div>
          <nav>{PANTALLAS.map(([id, n, que, corto]) => <button key={id} aria-label={n} aria-current={pantalla === id ? 'page' : undefined} data-info={`${n}|${que}`} onClick={() => setPantalla(id)}>{corto ?? n}</button>)}</nav>
          <label class="marca peq" data-info={`Panel sobre el juego|Muestra u oculta lo siguiente que te conviene mientras juegas. También con ${estado.ajustes.teclas.siguiente}.|El del objeto sale con ${estado.ajustes.teclas.valorar} o ${estado.ajustes.teclas.mercado}, y todo se quita con ${estado.ajustes.teclas.quitar}.`}><input type="checkbox" aria-label="Panel sobre el juego" checked={estado.ajustes.paneles.siguiente.visible} onChange={e => window.vigia.panel('siguiente', e.currentTarget.checked)} /> <span>Panel</span></label>
          {ctx && <Pasos ctx={ctx} />}
          <button class="importar fuerte" aria-label="Importar" onClick={importar} data-info="Importar|Añade tu personaje (.json) o las etapas de la guía (.build).">Importar</button>
        </header>
        <main class="cuerpo" ref={cuerpo}><div class={`ancho p-${pantalla}`}>
          {TITULADAS.includes(pantalla) && <Cabecera sobre={`${ctx.p.nombre}, nivel ${ctx.p.nivel}`} t={PANTALLAS.find(x => x[0] === pantalla)![1]}><div class="lema"><p>{PANTALLAS.find(x => x[0] === pantalla)![2]}</p>{['mejoras', 'gemas', 'arbol'].includes(pantalla) && <SelectorEtapa ctx={ctx} />}</div></Cabecera>}
          {vieja && <Aviso mal><div class="fila"><div class="hueco"><b>Hay una versión nueva instalada</b><p>Hasta que reinicies puedes ver imágenes rotas.</p></div><button class="fuerte" onClick={() => window.vigia.reiniciar()}>Reiniciar {MARCA}</button></div></Aviso>}
          {avisos}
          {estado.avisosBis.length > 0 && <Aviso><div class="fila"><div class="hueco"><b>Ha cambiado el BIS de tu nivel</b>{estado.avisosBis.map(c => <p key={c.ranura}>{NOMBRE_RANURA[c.ranura]}: {c.soloGrados ? `${c.ahora}, que ya puede salir mejor.` : `antes ${c.antes}; ahora ${c.ahora}.`}</p>)}</div><button onClick={() => cambiar(e => ({ ...e, avisosBis: [] }))}>Entendido</button></div></Aviso>}
          {teclas.length > 0 && <Aviso mal>Otro programa ya usa estas teclas: {teclas.join(', ')}. <button class="enlace" onClick={() => setPantalla('ajustes')}>Elegir otras</button></Aviso>}
          {pantalla === 'personaje' ? <MiPersonaje ctx={ctx} /> : pantalla === 'dano' ? <Dano ctx={ctx} /> : pantalla === 'probar' ? <Probar ctx={ctx} abrir={abrirObjeto} /> : pantalla === 'alijo' ? <Alijo ctx={ctx} leer={guardarEnAlijo} /> : pantalla === 'buscar' ? <Buscador ctx={ctx} /> : pantalla === 'filtro' ? <Filtro ctx={ctx} /> : pantalla === 'numeros' ? <Numeros ctx={ctx} /> : pantalla === 'ajustes' ? <Ajustes ctx={ctx} version={version} datos={datos} /> : <MiBuild ctx={ctx} sub={pantalla} importar={importar} />}
          {pantalla === 'ajustes' && <Legal />}
        </div></main>
      </div>}
    <Globo p={estado.personaje} img={img} />
    {tostada && <div class="tostada" role="status"><span>{tostada.texto}</span>{tostada.volver && <button onClick={() => { const v = tostada.volver!, a = estado.ajustes; if (v === 'paso') { volver('atras'); return; } cambiar(() => ({ ...v, ajustes: { ...v.ajustes, paneles: a.paneles, permisos: a.permisos, registro: a.registro } })); setTostada(null); }}>Deshacer</button>}</div>}
  </>;
}
const Legal = () => <p class="suave peq">Herramienta no oficial. This product isn't affiliated with or endorsed by Grinding Gear Games in any way. Iconos de Lorc, Delapouite y otros autores de game-icons.net (CC BY 3.0). Letras Cinzel, Alegreya y Alegreya Sans (OFL).</p>;
render(<App />, document.getElementById('raiz')!);
