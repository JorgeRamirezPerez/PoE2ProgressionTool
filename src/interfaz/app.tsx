import { render } from 'preact';
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { abrirEstado, conEtapas, estadoInicial, etapaActual, importarPersonaje, nuevoPersonaje, type Estado } from '../nucleo/estado.ts';
import { leerBuild, type Etapa } from '../nucleo/build.ts';
import { leerObjeto, separarObjetos } from '../nucleo/objetos.ts';
import { Aviso, type Contexto, type Pantalla, type Prueba } from './comunes.tsx';
import { MiBuild } from './mibuild.tsx';
import { Probar } from './probar.tsx';
import { Numeros } from './numeros.tsx';
import { Ajustes } from './ajustes.tsx';

const PANTALLAS: [Pantalla, string][] = [['build', 'Mi build'], ['probar', 'Probar un objeto'], ['numeros', 'Mis números'], ['ajustes', 'Ajustes']];

function App() {
  const [estado, setEstado] = useState<Estado | null>(null);
  const [pantalla, setPantalla] = useState<Pantalla>('build');
  const [prueba, setPrueba] = useState<Prueba | null>(null);
  const [aviso, setAviso] = useState<string[]>([]);
  const [teclas, setTeclas] = useState<string[]>([]);
  const [version, setVersion] = useState('');
  const [tostada, setTostada] = useState<{ texto: string; volver: Estado | null } | null>(null);
  const actual = useRef<Estado | null>(null), guardado = useRef('');
  actual.current = estado;

  useEffect(() => {
    void window.vigia.arrancar().then(a => {
      const e = a.estado ? abrirEstado(a.estado) : estadoInicial();
      guardado.current = JSON.stringify(e);
      setEstado(e); setTeclas(a.teclasFallidas); setVersion(a.version);
      if (a.aviso) setAviso([a.aviso]);
    });
    window.vigia.alLeerObjeto(t => abrirObjeto(t));
    window.vigia.alCambiarPanel((panelVisible, panelPos) => setEstado(e => e && { ...e, ajustes: { ...e.ajustes, panelVisible, panelPos } }));
    const pegar = (ev: ClipboardEvent) => {
      if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLTextAreaElement) return;
      const t = ev.clipboardData?.getData('text/plain');
      if (t) abrirObjeto(t);
    };
    document.addEventListener('paste', pegar);
    return () => document.removeEventListener('paste', pegar);
  }, []);
  useEffect(() => {
    if (!estado) return;
    const s = JSON.stringify(estado);
    if (s === guardado.current) return;
    const r = setTimeout(() => { guardado.current = s; void window.vigia.guardar(estado).then(x => { setTeclas(x.teclasFallidas); if (x.error) setAviso([x.error]); }); }, 200);
    return () => clearTimeout(r);
  }, [estado]);
  useEffect(() => { if (!tostada) return; const r = setTimeout(() => setTostada(null), 7000); return () => clearTimeout(r); }, [tostada]);

  const cambiar = useCallback((f: (e: Estado) => Estado, mensaje?: string) => {
    const antes = actual.current;
    if (!antes) return;
    setEstado(f(antes));
    if (mensaje) setTostada({ texto: mensaje, volver: antes });
  }, []);
  function abrirObjeto(t: string) {
    const primero = separarObjetos(t)[0];
    const o = leerObjeto(primero ?? t);
    setPrueba({ objeto: o, equipo: null, titulo: o.nombre }); setPantalla('probar');
  }
  async function importar() {
    const errores: string[] = [], etapas: Etapa[] = [];
    let p: Estado['personaje'] = null;
    for (const a of await window.vigia.abrirArchivos()) {
      try {
        if (!a.texto) throw new Error('Está vacío o es demasiado grande.');
        if (/\.build$/i.test(a.nombre)) etapas.push(leerBuild(a.texto, a.nombre)); else p = importarPersonaje(a.texto);
      } catch (e) { errores.push(`${a.nombre}: ${(e as Error).message}`); }
    }
    setAviso(errores);
    if (!p && !etapas.length) return;
    const partes = [p && `personaje ${p.nombre}`, etapas.length && `${etapas.length} etapa${etapas.length > 1 ? 's' : ''} de la build`].filter(Boolean);
    cambiar(e => ({ ...conEtapas(e, etapas), personaje: p ?? e.personaje }), `Importado: ${partes.join(' y ')}.`);
  }
  const ctx = useMemo<Contexto | null>(() => estado?.personaje ? {
    estado, p: estado.personaje, etapa: etapaActual(estado), cambiar, prueba,
    personaje: (f, m) => cambiar(e => e.personaje ? { ...e, personaje: f(e.personaje) } : e, m),
    ir: setPantalla, probar: x => { setPrueba(x); if (x) setPantalla('probar'); },
  } : null, [estado, prueba]);

  if (!estado) return null;
  const avisos = aviso.length > 0 && <Aviso mal><div class="fila"><div class="hueco">{aviso.map(a => <p key={a}>{a}</p>)}</div><button onClick={() => setAviso([])}>Cerrar</button></div></Aviso>;
  return <>
    {!ctx ? <div class="cuerpo"><div class="inicio">
      <h1>Compara tu personaje con tu build</h1>
      <p>Vigía te dice qué cambiar primero, por qué y cuánto mejora.</p>
      <ol><li>Importa tu personaje (.json) y los archivos .build de la guía. Puedes elegirlos todos a la vez.</li>
        <li>En el juego, copia un objeto y pulsa <b>{estado.ajustes.teclas.valorar}</b> para saber si te mejora.</li></ol>
      <div class="fila"><button class="fuerte" onClick={importar}>Importar archivos</button>
        <button onClick={() => cambiar(e => ({ ...e, personaje: nuevoPersonaje() }))}>Empezar sin archivo</button></div>
      {estado.etapas.length > 0 && <p class="bien">Build importada: {estado.etapas.length} etapas. Falta tu personaje.</p>}
      {avisos}
      <Legal /></div></div>
      : <div class="app">
        <header class="cab">
          <div class="quien"><h1>{ctx.p.nombre}</h1><span class="suave peq">Nivel {ctx.p.nivel} · {ctx.p.ascendencia || ctx.p.clase}</span></div>
          <nav>{PANTALLAS.map(([id, n]) => <button key={id} aria-current={pantalla === id ? 'page' : undefined} onClick={() => setPantalla(id)}>{n}</button>)}</nav>
          <span class="hueco" />
          <label class="marca"><input type="checkbox" checked={estado.ajustes.panelVisible} onChange={e => window.vigia.panel(e.currentTarget.checked)} /> Panel sobre el juego</label>
          <button onClick={importar}>Importar</button>
        </header>
        <main class="cuerpo"><div class="ancho">
          {avisos}
          {teclas.length > 0 && <Aviso mal>Otro programa ya usa estas teclas: {teclas.join(', ')}. <button class="enlace" onClick={() => setPantalla('ajustes')}>Elegir otras</button></Aviso>}
          {pantalla === 'build' ? <MiBuild ctx={ctx} importar={importar} /> : pantalla === 'probar' ? <Probar ctx={ctx} abrir={abrirObjeto} /> : pantalla === 'numeros' ? <Numeros ctx={ctx} /> : <Ajustes ctx={ctx} version={version} />}
          {pantalla === 'ajustes' && <Legal />}
        </div></main>
      </div>}
    {tostada && <div class="tostada" role="status"><span>{tostada.texto}</span>{tostada.volver && <button onClick={() => { const v = tostada.volver!, a = estado.ajustes; setEstado({ ...v, ajustes: { ...v.ajustes, panelVisible: a.panelVisible, panelPos: a.panelPos } }); setTostada(null); }}>Deshacer</button>}</div>}
  </>;
}
const Legal = () => <p class="suave peq">Herramienta no oficial. This product isn't affiliated with or endorsed by Grinding Gear Games in any way.</p>;
render(<App />, document.getElementById('raiz')!);
