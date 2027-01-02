// Proceso principal: ventana, panel sobre el juego, teclas y archivo de datos.
// Normas de GGG: cada pulsación hace como mucho una copia en el juego y una lectura del portapapeles.
import { ARCHIVO_DATOS, MARCA } from '../marca.ts';
import { app, BrowserWindow, clipboard, dialog, globalShortcut, ipcMain, Menu, screen, shell, type IpcMainInvokeEvent } from 'electron';
import { copyFile, mkdir, open, readdir, readFile, rename, stat } from 'node:fs/promises';
// El fs de Electron mira dentro del .asar; este ve el archivo tal cual.
import { stat as originalStat } from 'original-fs';
import path from 'node:path';
import { leerBuild } from '../nucleo/build.ts';
import { abrirEstado, conEtapas, estadoInicial, etapaActual, importarPersonaje, type Estado, type NombrePanel, type Teclas } from '../nucleo/estado.ts';
import { comoEste, enlaceMercado } from '../nucleo/buscador.ts';
import { valorDe } from '../nucleo/mercado.ts';
import { nombrar, nombrarTodo } from '../nucleo/catalogo.ts';
import { completar, ranurasPara } from '../nucleo/personaje.ts';
import { mejoras } from '../nucleo/mejoras.ts';
import { leerObjeto, separarObjetos, type Objeto } from '../nucleo/objetos.ts';
import { mejorHueco } from '../nucleo/tiers.ts';
import type { Datos } from '../nucleo/recomendar.ts';
import { actualizar, leerGuardados, usar } from './diarios.ts';
import { buscarNeverSink, escribirFiltro, leerMio } from './filtros.ts';
import { hacerFiltro, montarFiltro, planDe, reglas } from '../nucleo/filtro.ts';
import { almacen } from './imagenes.ts';
import { carpetaDeDatos } from './carpeta.ts';
import { copiarDelJuego, puedeCopiar } from './copiar.ts';
import { buscarRegistro, esRegistro, seguir } from './registro.ts';
import type { Permiso } from '../nucleo/permisos.ts';
import catalogo from '../datos/catalogo.json';
import precios from '../datos/precios.json';
import recomendados from '../datos/recomendados.json';
import arbol from '../datos/arbol.json';
import habilidades from '../datos/habilidades.json';
import { valorar } from '../nucleo/veredicto.ts';
import type { Arranque, ArchivoAbierto, DatosDelDia, EnJuego, AvisoPanel, EnMercado, EstadoDelFiltro, Lectura, Leido, VistaPanel } from './contrato.ts';

const DATOS = { arbol, habilidades, catalogo, precios, recomendados } as unknown as Datos;
let falloDatos = false;
const delDia = (): DatosDelDia => ({ precios: DATOS.precios, recomendados: DATOS.recomendados ?? null, fallo: falloDatos });
// Sin diccionarios, componentes ni ninguna otra descarga en segundo plano.
for (const x of ['disable-component-update', 'disable-background-networking']) app.commandLine.appendSwitch(x);
// Las ventanas solo abren archivos propios: Chromium no resuelve ningún nombre de internet.
// Los datos del día y las imágenes los baja este proceso aparte, en diarios.ts e imagenes.ts.
app.commandLine.appendSwitch('host-resolver-rules', 'MAP * ~NOTFOUND');
app.commandLine.appendSwitch('no-proxy-server');
app.setPath('userData', process.env.POETA_DATOS ?? carpetaDeDatos(app.getPath('appData')));
const archivo = () => path.join(app.getPath('userData'), ARCHIVO_DATOS);
const aqui = (f: string) => path.join(import.meta.dirname ?? __dirname, f);
let ventana: BrowserWindow | null = null;
let estado: Estado = estadoInicial();
let movible = false, leido: Leido | null = null, mercado: EnMercado | null = null, aviso: AvisoPanel | null = null, reloj: NodeJS.Timeout | undefined;

// ---------- Datos ----------
const conNombres = (e: Estado): Estado => e.personaje ? { ...e, personaje: nombrarTodo(DATOS.catalogo, e.personaje) } : e;
let avisoCarga: string | null = null;
async function cargar() {
  for (const [f, respaldo] of [[archivo(), false], [archivo() + '.bak', true]] as const) {
    let texto: string;
    try { texto = await readFile(f, 'utf8'); } catch { continue; }
    try {
      estado = abrirEstado(texto);
      if (respaldo) avisoCarga = 'Tus datos no se podían leer y se ha usado la copia anterior.';
      return;
    } catch (e) {
      // Nunca se pisa un archivo que no se entiende: queda apartado.
      await copyFile(f, `${f}.ilegible-${Date.now()}`).catch(() => {});
      avisoCarga = `No se pudieron leer tus datos: ${(e as Error).message} El archivo original queda guardado junto al nuevo.`;
    }
  }
}
// Carpeta «perfil» junto al programa: personaje.json, los .build y las miniaturas de los objetos en imagenes/<id>.webp.
// Solo rellena lo que falte; nunca pisa lo que el jugador ya tiene guardado.
const imagenes: Record<string, string> = {};
async function cargarPerfil() {
  const dir = process.env.POETA_PERFIL ?? path.join(process.env.PORTABLE_EXECUTABLE_DIR ?? path.dirname(app.getPath('exe')), 'perfil');
  const lista = async (d: string) => (await readdir(d).catch((): string[] => [])).sort().slice(0, 300);
  const fallos: string[] = [], conPersonaje = !!estado.personaje, conBuild = estado.etapas.length > 0;
  for (const f of await lista(dir)) {
    const build = /\.build$/i.test(f);
    if (!build && !/\.json$/i.test(f) || (build && conBuild)) continue;
    try {
      const texto = await readFile(path.join(dir, f), 'utf8');
      if (build) estado = conEtapas(estado, [leerBuild(texto, f)]); else { const q = importarPersonaje(texto); estado = { ...estado, personaje: conPersonaje ? completar(estado.personaje!, q) : q }; }
    } catch (e) { fallos.push(`${f}: ${(e as Error).message}`); }
  }
  // Precios y recomendaciones más nuevos que los incluidos, si alguien los deja en perfil/datos.
  for (const k of ['precios', 'recomendados'] as const) { const t = await readFile(path.join(dir, 'datos', `${k}.json`), 'utf8').catch(() => null); if (t && usar(DATOS, k, t) === 'mal') fallos.push(`datos/${k}.json: no tiene el formato esperado.`); }
  for (const f of await lista(path.join(dir, 'imagenes'))) {
    const m = f.match(/^([\w-]{1,60})\.(webp|png|jpg)$/i), ruta = path.join(dir, 'imagenes', f);
    if (!m || (await stat(ruta)).size > 300_000) continue;
    imagenes[m[1]!] = `data:image/${m[2]!.toLowerCase().replace('jpg', 'jpeg')};base64,${(await readFile(ruta)).toString('base64')}`;
  }
  if (fallos.length) avisoCarga = [avisoCarga, `No se pudo leer parte del perfil. ${fallos.join(' ')}`].filter(Boolean).join(' ');
}
/** Una tecla basta: la app copia el objeto en el juego. */
const copiaSola = () => puede('portapapeles') && puede('copiar') && puedeCopiar();
const puede = (p: Permiso) => estado.ajustes.permisos[p] === true;
const dirDatos = () => path.join(app.getPath('userData'), 'datos');
async function datosDelDia() {
  if (!puede('precios') || process.env.POETA_SIN_DESCARGAS) return;
  falloDatos = (await actualizar(DATOS, dirDatos())).fallo;
  ventana?.webContents.send('datos', delDia());
}
// El registro del juego, solo con permiso y solo para el personaje abierto.
const SIN_JUEGO: EnJuego = { nivel: null, zona: null, archivo: null };
let enJuego = SIN_JUEGO, parar: (() => void) | null = null, siguiendo = '';
const avisarJuego = (j: EnJuego) => { enJuego = j; ventana?.webContents.send('juego', j); };
async function seguirJuego() {
  const nombre = estado.personaje?.nombre, clave = puede('registro') && nombre ? JSON.stringify([nombre, estado.ajustes.registro]) : '';
  if (clave === siguiendo) return;
  siguiendo = clave; parar?.(); parar = null; avisarJuego(SIN_JUEGO);
  if (!clave) return;
  const raices = process.env.POETA_JUEGO ? [process.env.POETA_JUEGO] : [process.env['ProgramFiles(x86)'], process.env.ProgramFiles].filter(x => x !== undefined);
  const archivo = estado.ajustes.registro ?? await buscarRegistro(raices);
  // Mientras se buscaba ha podido cambiar el permiso o el personaje.
  if (clave !== siguiendo) return;
  avisarJuego({ ...SIN_JUEGO, archivo });
  if (archivo && esRegistro(archivo)) parar = seguir(archivo, nombre!, j => avisarJuego({ ...j, archivo }));
}
let cola: Promise<unknown> = Promise.resolve();
function escribir(texto: string): Promise<void> {
  const tarea = cola.then(async () => {
    const f = archivo(), tmp = f + '.tmp';
    await mkdir(path.dirname(f), { recursive: true });
    const h = await open(tmp, 'w');
    try { await h.writeFile(texto); await h.sync(); } finally { await h.close(); }
    await copyFile(f, f + '.bak').catch(() => {});
    await rename(tmp, f);
  });
  cola = tarea.catch(() => {});
  return tarea;
}

// ---------- Ventanas ----------
const WEB = { contextIsolation: true, sandbox: true, nodeIntegration: false, webviewTag: false, spellcheck: false } as const;
function proteger(w: BrowserWindow) {
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  w.webContents.on('will-navigate', e => e.preventDefault());
}
function crearVentana() {
  const zona = screen.getPrimaryDisplay().workArea;
  ventana = new BrowserWindow({ width: Math.min(1620, zona.width), height: Math.min(980, zona.height), minWidth: 940, minHeight: 600, backgroundColor: '#080706', icon: aqui(process.platform === 'win32' ? 'icono.ico' : 'piezas/icono.png'), title: `${MARCA}`, show: false, webPreferences: { ...WEB, preload: aqui('preload.cjs') } });
  proteger(ventana);
  ventana.once('ready-to-show', () => ventana?.show());
  ventana.on('closed', () => { ventana = null; app.quit(); });
  void ventana.loadFile(aqui('index.html'));
}
const ANCHO = 380, PANELES = ['objeto', 'siguiente'] as const;
const paneles: Partial<Record<NombrePanel, BrowserWindow>> = {};
const ajustesDe = (k: NombrePanel) => estado.ajustes.paneles[k];
/** Su sitio de siempre: a la derecha, el del objeto arriba y el de lo siguiente más abajo. */
function sitioDe(k: NombrePanel): { x: number; y: number } {
  const zona = screen.getPrimaryDisplay().workArea, p = ajustesDe(k).pos;
  const cabe = p && screen.getAllDisplays().some(d => p.x >= d.bounds.x - 50 && p.x < d.bounds.x + d.bounds.width - 50 && p.y >= d.bounds.y - 10 && p.y < d.bounds.y + d.bounds.height - 50);
  return cabe ? p : { x: zona.x + zona.width - ANCHO - 16, y: Math.round(zona.y + (k === 'objeto' ? 90 : zona.height * 0.62)) };
}
function crearPanel(k: NombrePanel) {
  const w = new BrowserWindow({ width: ANCHO, height: 200, ...sitioDe(k), transparent: true, frame: false, resizable: false, maximizable: false, minimizable: false, fullscreenable: false, skipTaskbar: true, hasShadow: false,
    focusable: false, show: false, title: `${MARCA}: ${k === 'objeto' ? 'objeto' : 'lo siguiente'}`, webPreferences: { ...WEB, preload: aqui('preload-panel.cjs'), backgroundThrottling: false } });
  paneles[k] = w;
  proteger(w);
  w.on('page-title-updated', e => e.preventDefault());
  w.setAlwaysOnTop(true, 'screen-saver');
  w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  w.setIgnoreMouseEvents(true);
  w.on('closed', () => { delete paneles[k]; });
  void w.loadFile(aqui('panel.html'), { query: { que: k } });
}
const avisarPanel = () => ventana?.webContents.send('panel', estado.ajustes.paneles);
function pintar() {
  const p = estado.personaje, m = p ? mejoras(p, etapaActual(estado), estado.ajustes.reglas)[0] : undefined;
  for (const k of PANELES) {
    const w = paneles[k];
    if (!w) continue;
    const v: VistaPanel = { que: k, accion: m ? { titulo: m.titulo, corto: m.corto, cuanto: m.cuanto.slice(0, 3) } : null, leido, mercado, aviso, copia: copiaSola(), movible, opacidad: estado.ajustes.opacidad, teclas: estado.ajustes.teclas };
    w.webContents.send('pintar', v);
    const ver = ajustesDe(k).visible || movible;
    // showInactive: aparece sin quitar el foco al juego.
    if (ver && !w.isVisible()) w.showInactive(); else if (!ver && w.isVisible()) w.hide();
    if (ver) w.moveTop();
  }
}

// ---------- Teclas ----------
let fallidas: string[] = [];
const NOMBRES: Record<keyof Teclas, string> = { valorar: 'Ver si me sirve', mercado: 'Ver su mercado', siguiente: 'Lo siguiente', quitar: 'Quitar todo', guardar: 'Guardar en el alijo', web: 'Abrir el mercado', mover: 'Mover los paneles' };
/** Tras copiar con Ctrl+Alt+C es fácil seguir apretando Ctrl o Alt: una tecla F sola también responde así. */
const conRestos = (t: string) => !copiaSola() && /^F\d+$/.test(t) ? ['Ctrl+', 'Alt+', 'Ctrl+Alt+'].map(m => m + t).filter(x => x !== 'Alt+F4') : [];
function registrarTeclas() {
  globalShortcut.unregisterAll();
  fallidas = [];
  const t = estado.ajustes.teclas, usadas = new Set<string>(Object.values(t));
  const acciones: Record<keyof Teclas, () => void> = { valorar: () => void leerCopiado('valorar'), mercado: () => void leerCopiado('mercado'), guardar: () => void leerCopiado('guardar'), web: () => void abrirWeb(), siguiente: () => verPanel('siguiente', !ajustesDe('siguiente').visible), quitar: quitarTodo, mover: () => moverPaneles(!movible) };
  const registrar = (tecla: string, f: () => void) => { let antes = 0; try { return globalShortcut.register(tecla, () => { const ahora = Date.now(), repite = ahora - antes < 150; antes = ahora; if (!repite) f(); }); } catch { return false; } }; // Mantenerla apretada cuenta como una vez.
  for (const k of Object.keys(NOMBRES) as (keyof Teclas)[]) {
    if (!registrar(t[k], acciones[k])) fallidas.push(`${NOMBRES[k]} (${t[k]})`);
    // Si otro programa ya usa una de estas, se le deja.
    for (const x of conRestos(t[k])) if (!usadas.has(x)) registrar(x, acciones[k]);
  }
}
function verPanel(k: NombrePanel, visible: boolean) {
  ajustesDe(k).visible = visible;
  if (k === 'objeto') clearTimeout(reloj);
  avisarPanel(); pintar();
}
let cogido: { dx: number; dy: number } | null = null;
function moverPaneles(si: boolean) {
  movible = si; cogido = null;
  for (const k of PANELES) paneles[k]?.setIgnoreMouseEvents(!si);
  pintar();
}
const hora = () => new Date().toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const sinVeredicto = (nombre: string, titulo: string, razon: string): Leido => ({ nombre, base: null, hora: hora(), v: { fallo: 'revisar', titulo, razones: [razon], cuidado: [], ranura: null, reemplaza: null, equipo: null, cambios: [], dps: null } });
const avisar = (titulo: string, texto: string, bien = false) => { leido = null; mercado = null; aviso = { titulo, texto, hora: hora(), bien }; };
const sinObjeto = () => avisar('No hay un objeto', copiaSola() ? 'Pon el ratón encima de un objeto del juego y pulsa otra vez.' : 'Pon el ratón encima del objeto, pulsa Ctrl+Alt+C y después esta tecla.');
/** Lo que enseña el panel: con qué tecla y qué objeto. La misma tecla sobre el mismo objeto lo quita. */
let visto: { con: Lectura; huella: string } | null = null, ultimo: { texto: string; o: Objeto } | null = null, ocupado = false;
function quitarTodo() {
  leido = null; mercado = null; aviso = null; visto = null;
  ajustesDe('siguiente').visible = false; moverPaneles(false); verPanel('objeto', false);
}
/** Cada pulsación: como mucho una copia en el juego y una lectura. Pase lo que pase, el panel sale y dice qué ha leído. */
async function leerCopiado(con: Lectura) {
  if (ocupado) return;
  ocupado = true;
  const visible = ajustesDe('objeto').visible;
  let segundos = estado.ajustes.segundos;
  try {
    if (!puede('portapapeles')) avisar('No puedo leer lo copiado', `Permítelo en ${MARCA}, en Ajustes.`);
    else {
      const copia = copiaSola() ? await copiarDelJuego() : 'no';
      const texto = copia === 'nada' ? '' : separarObjetos((await clipboard.readText()).slice(0, 20_000))[0] ?? '';
      let x = texto ? { texto, o: nombrar(DATOS.catalogo, leerObjeto(texto)) } : null;
      // Sin nada debajo: la misma tecla quita el panel y otra sigue con el objeto que ya se ve.
      if (!x && visible && visto && visto.con !== con) x = ultimo;
      if (visible && con !== 'guardar' && visto?.con === con && (!x || visto.huella === x.o.huella)) { visto = null; verPanel('objeto', false); return; }
      if (!x) sinObjeto();
      else {
        ultimo = x; aviso = null;
        if (con === 'valorar') valorarCopiado(x.o); else if (con === 'mercado') alMercado(x.o); else { guardarCopiado(x.o); segundos ||= 4; }
        ventana?.webContents.send('objeto', x.texto, con);
      }
      visto = { con, huella: x?.o.huella ?? '' };
    }
  } catch (e) { avisar('No he podido leerlo', (e as Error).message); } finally { ocupado = false; }
  ajustesDe('objeto').visible = true;
  clearTimeout(reloj);
  if (segundos) reloj = setTimeout(() => verPanel('objeto', false), segundos * 1000);
  if (!visible) avisarPanel();
  pintar();
}
function valorarCopiado(o: Objeto) {
  const p = estado.personaje, sitio = p && o.clase && !o.sinIdentificar ? mejorHueco(p, etapaActual(estado), o, DATOS) : null;
  mercado = null;
  leido = !p ? sinVeredicto(o.nombre, 'Falta tu personaje', `Impórtalo en la ventana de ${MARCA}.`)
    : { nombre: o.nombre, base: o.base, hora: hora(), v: valorar(p, o), ...(sitio?.x.nivel ? { nota: { nivel: sitio.x.nivel, frase: `Da el ${sitio.x.pct} % del BIS. ${sitio.mia?.pct != null ? `La tuya, el ${sitio.mia.pct} %.` : ''}` } } : {}) };
}
/** Lo guarda la ventana; aquí solo se cuenta qué va a pasar. */
function guardarCopiado(o: Objeto) {
  const p = estado.personaje, ya = p && Object.values(p.objetos).find(x => x.huella && x.huella === o.huella && !x.fuera);
  if (!p) avisar('Falta tu personaje', `Impórtalo en la ventana de ${MARCA}.`);
  else if (o.sinIdentificar || !ranurasPara(o.clase).length) avisar('No lo guardo', o.sinIdentificar ? 'Está sin identificar.' : 'No es una pieza de equipo.');
  else avisar(ya ? 'Ya lo tenías guardado' : 'Guardado en tu alijo', o.nombre, true);
}
/** Enseña la búsqueda preparada. La app no consulta el mercado: lo abre el navegador. */
const comoSeBusca = (o: Objeto) => o.clase ? comoEste(DATOS.catalogo, o, estado.personaje?.nivel ?? 1) : null;
function alMercado(o: Objeto) {
  const x = comoSeBusca(o);
  leido = null;
  mercado = { nombre: o.nombre, hora: hora(), pide: x?.pide ?? [], sinBuscar: x?.fuera ?? [], bastan: x?.busqueda.bastan ?? null, valor: valorDe(DATOS.catalogo, o, DATOS.precios), busca: !!x };
}
async function abrirWeb() {
  const x = ultimo && comoSeBusca(ultimo.o);
  if (x) { await shell.openExternal(await enlaceMercado(x.busqueda)); return; }
  if (ultimo) avisar('Esto no sé buscarlo', 'Solo preparo búsquedas de piezas de equipo.'); else avisar('Todavía no has leído un objeto', `Pulsa antes ${estado.ajustes.teclas.mercado} con el ratón encima.`);
  visto = null; verPanel('objeto', true);
}

// ---------- Mensajes de la ventana ----------
const deVentana = (e: { sender: Electron.WebContents }) => !!ventana && e.sender === ventana.webContents;
function atender<T>(canal: string, f: (...a: unknown[]) => Promise<T> | T) {
  ipcMain.handle(canal, (e: IpcMainInvokeEvent, ...a: unknown[]) => { if (!deVentana(e)) throw new Error('Origen no permitido.'); return f(...a); });
}
atender('arrancar', (): Arranque => ({ estado: JSON.stringify(estado), aviso: avisoCarga, version: app.getVersion(), teclasFallidas: fallidas, puedeCopiar: puedeCopiar(), imagenes, datos: delDia(), enJuego }));
atender('guardar', async (texto) => {
  let nuevo: Estado;
  try { nuevo = abrirEstado(String(texto)); } catch (e) { return { teclasFallidas: fallidas, error: (e as Error).message }; }
  const activa = nuevo.ajustes.permisos.precios === true && !puede('precios');
  const cambian = JSON.stringify(nuevo.ajustes.teclas) !== JSON.stringify(estado.ajustes.teclas) || nuevo.ajustes.permisos.copiar !== estado.ajustes.permisos.copiar || nuevo.ajustes.permisos.portapapeles !== estado.ajustes.permisos.portapapeles;
  // El panel lo gobierna este proceso: un guardado en camino no puede volver a mostrarlo ni moverlo.
  nuevo.ajustes.paneles = estado.ajustes.paneles;
  estado = conNombres(nuevo);
  if (cambian) registrarTeclas();
  if (activa) void datosDelDia();
  void seguirJuego();
  pintar();
  try { await escribir(JSON.stringify(estado)); } catch (e) { return { teclasFallidas: fallidas, error: `No se pudo guardar en el disco: ${(e as Error).message}` }; }
  return { teclasFallidas: fallidas, error: null };
});
atender('abrir', async (): Promise<ArchivoAbierto[]> => {
  const r = await dialog.showOpenDialog(ventana!, { title: 'Elige tu personaje y tus archivos .build', properties: ['openFile', 'multiSelections'], filters: [{ name: 'Personaje o build', extensions: ['json', 'build'] }, { name: 'Todos', extensions: ['*'] }] });
  return Promise.all(r.filePaths.slice(0, 50).map(async f => ({ nombre: path.basename(f), texto: (await stat(f)).size > 20_000_000 ? '' : await readFile(f, 'utf8') })));
});
atender('exportar', async (nombre, texto) => {
  const r = await dialog.showSaveDialog(ventana!, { defaultPath: path.join(app.getPath('documents'), String(nombre).replace(/[^\p{L}\p{N}._ -]/gu, '')), filters: [{ name: `Personaje de ${MARCA}`, extensions: ['json'] }] });
  if (!r.filePath) return null;
  const h = await open(r.filePath, 'w');
  try { await h.writeFile(String(texto)); } finally { await h.close(); }
  return r.filePath;
});
let artes: Set<string> | null = null, pedirImagen: ReturnType<typeof almacen> | null = null;
atender('imagen', arte => {
  const c = DATOS.catalogo;
  artes ??= new Set([...c.bases.map(b => b.arte), ...c.unicos.map(u => u.arte), ...Object.values(c.gemas), ...(c.runas ?? []).map(r => r.arte)].filter(x => x !== null));
  pedirImagen ??= almacen(path.join(dirDatos(), 'imagenes'), x => artes!.has(x));
  return puede('imagenes') ? pedirImagen(String(arte), !process.env.POETA_SIN_DESCARGAS) : null;
});
const dirJuego = () => process.env.POETA_CARPETA_POE2 ?? path.join(app.getPath('documents'), 'My Games', 'Path of Exile 2');
/** Escribe solo cuando el jugador pulsa el botón. */
async function filtro(escribir: boolean): Promise<EstadoDelFiltro> {
  const p = estado.personaje, r: EstadoDelFiltro = { origen: null, estado: 'falta', error: null };
  if (!puede('filtro')) return { ...r, error: 'Falta tu permiso para usar la carpeta del juego.' };
  try {
    const base = await buscarNeverSink(dirJuego()), c = DATOS.catalogo;
    r.origen = base?.origen ?? null;
    const ya = await leerMio(dirJuego());
    r.estado = !ya ? 'falta' : ya.mio ? 'cambia' : 'ajeno';
    if (!base || !p) return r;
    if (escribir) { await escribirFiltro(dirJuego(), hacerFiltro(base.texto, p, estado.etapas, estado.filtro, c)); r.estado = 'al-dia'; }
    else if (ya?.mio && ya.texto === montarFiltro(base.texto, reglas(planDe(p, estado.etapas, c), estado.filtro, c))) r.estado = 'al-dia';
  } catch (e) { r.error = (e as Error).message; }
  return r;
}
atender('ver-filtro', () => filtro(false));
atender('hacer-filtro', () => filtro(true));
atender('elegir-registro', async () => {
  const r = await dialog.showOpenDialog(ventana!, { title: 'Elige LatestClient.txt, en la carpeta logs del juego', properties: ['openFile'], filters: [{ name: 'Registro del juego', extensions: ['txt'] }] }), f = r.filePaths[0];
  return f && esRegistro(f) ? f : null;
});
atender('portapapeles', async () => !puede('portapapeles') ? null : (await clipboard.readText()).slice(0, 20_000));
ipcMain.on('enlace', (e, url) => { if (deVentana(e) && /^https:\/\//i.test(String(url))) void shell.openExternal(String(url)); });
const cualPanel = (e: { sender: Electron.WebContents }) => PANELES.find(k => paneles[k]?.webContents === e.sender);
ipcMain.on('ver-panel', (e, k, v) => { if (deVentana(e) && PANELES.includes(k)) verPanel(k, v === true); });
ipcMain.on('recolocar', e => { if (!deVentana(e)) return; for (const k of PANELES) { ajustesDe(k).pos = null; const { x, y } = sitioDe(k); paneles[k]?.setPosition(x, y); } avisarPanel(); });
ipcMain.on('reiniciar', e => { if (deVentana(e)) { app.relaunch(); app.quit(); } });
ipcMain.on('panel-listo', e => { if (cualPanel(e)) pintar(); });
ipcMain.on('panel-alto', (e, px) => { const k = cualPanel(e), w = k && paneles[k]; if (w && Number.isFinite(px)) { const b = w.getBounds(); w.setBounds({ ...b, width: ANCHO, height: Math.round(Math.min(900, Math.max(60, px))) }); } });
ipcMain.on('panel-dejar', e => { if (cualPanel(e) && movible) moverPaneles(false); });
// Se arrastra siguiendo el ratón desde aquí: así no depende de que Windows deje mover una ventana sin foco.
ipcMain.on('panel-arrastrar', (e, fase) => {
  const k = cualPanel(e), w = k && paneles[k];
  if (!w || !movible) return;
  const c = screen.getCursorScreenPoint(), b = w.getBounds();
  if (fase === 'coge') cogido = { dx: c.x - b.x, dy: c.y - b.y };
  else if (cogido) { const x = c.x - cogido.dx, y = c.y - cogido.dy; w.setBounds({ ...b, x, y }); if (fase === 'suelta') { cogido = null; ajustesDe(k).pos = { x, y }; avisarPanel(); } }
});

/** Si alguien cambia el programa con la app abierta, lo que lee después sale mezclado: se avisa para reiniciar. */
function vigilarVersion() {
  const f = process.env.POETA_PROGRAMA ?? app.getAppPath();
  if (!process.env.POETA_PROGRAMA && !f.endsWith('.asar')) return;
  const nacio = process.getCreationTime() ?? Date.now();
  let primera: number | null = null;
  const mirar = () => originalStat(f, (error, x) => {
    if (error) return;
    primera ??= x.mtimeMs;
    if (x.mtimeMs <= nacio && x.mtimeMs === primera) return;
    clearInterval(cada); ventana?.webContents.send('version');
  });
  const cada = setInterval(mirar, 4000);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (ventana?.isMinimized()) ventana.restore(); ventana?.focus(); });
  void app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);
    await cargar();
    await leerGuardados(DATOS, dirDatos());
    await cargarPerfil();
    estado = conNombres(estado);
    registrarTeclas();
    crearVentana();
    PANELES.forEach(crearPanel);
    vigilarVersion();
    void datosDelDia();
    void seguirJuego();
  });
  app.on('will-quit', () => parar?.());
  app.on('will-quit', () => globalShortcut.unregisterAll());
  let cerrando = false;
  app.on('before-quit', e => { if (!cerrando) { e.preventDefault(); cerrando = true; void cola.finally(() => { for (const k of PANELES) paneles[k]?.destroy(); app.quit(); }); } });
  app.on('window-all-closed', () => app.quit());
}
