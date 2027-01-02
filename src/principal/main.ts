// Proceso principal: ventana, panel sobre el juego, teclas y archivo de datos.
// Normas de GGG: se lee el portapapeles una vez por pulsación y no se envía nada al juego.
import { CARPETA_DATOS, MARCA } from '../marca.ts';
import { app, BrowserWindow, clipboard, dialog, globalShortcut, ipcMain, Menu, screen, shell, type IpcMainInvokeEvent } from 'electron';
import { copyFile, mkdir, open, readdir, readFile, rename, stat } from 'node:fs/promises';
import path from 'node:path';
import { leerBuild } from '../nucleo/build.ts';
import { abrirEstado, conEtapas, estadoInicial, etapaActual, importarPersonaje, type Estado } from '../nucleo/estado.ts';
import { completar } from '../nucleo/personaje.ts';
import { mejoras } from '../nucleo/mejoras.ts';
import { leerObjeto, separarObjetos } from '../nucleo/objetos.ts';
import { mejorHueco } from '../nucleo/tiers.ts';
import type { Datos } from '../nucleo/recomendar.ts';
import { actualizar, leerGuardados, usar } from './diarios.ts';
import { buscarNeverSink, escribirFiltro, leerMio } from './filtros.ts';
import { hacerFiltro, montarFiltro, planDe, reglas } from '../nucleo/filtro.ts';
import { almacen } from './imagenes.ts';
import { buscarRegistro, esRegistro, seguir } from './registro.ts';
import type { Permiso } from '../nucleo/permisos.ts';
import catalogo from '../datos/catalogo.json';
import precios from '../datos/precios.json';
import recomendados from '../datos/recomendados.json';
import arbol from '../datos/arbol.json';
import habilidades from '../datos/habilidades.json';
import { valorar } from '../nucleo/veredicto.ts';
import type { Arranque, ArchivoAbierto, DatosDelDia, EnJuego, EstadoDelFiltro, VistaPanel } from './contrato.ts';

const DATOS = { arbol, habilidades, catalogo, precios, recomendados } as unknown as Datos;
let falloDatos = false;
const delDia = (): DatosDelDia => ({ precios: DATOS.precios, recomendados: DATOS.recomendados ?? null, fallo: falloDatos });
// Sin diccionarios, componentes ni ninguna otra descarga en segundo plano.
for (const x of ['disable-component-update', 'disable-background-networking']) app.commandLine.appendSwitch(x);
// Las ventanas solo abren archivos propios: Chromium no resuelve ningún nombre de internet.
// Los datos del día y las imágenes los baja este proceso aparte, en diarios.ts e imagenes.ts.
app.commandLine.appendSwitch('host-resolver-rules', 'MAP * ~NOTFOUND');
app.commandLine.appendSwitch('no-proxy-server');
app.setPath('userData', process.env.VIGIA_DATOS ?? path.join(app.getPath('appData'), CARPETA_DATOS));
const archivo = () => path.join(app.getPath('userData'), 'vigia.json');
const aqui = (f: string) => path.join(import.meta.dirname ?? __dirname, f);
let ventana: BrowserWindow | null = null, panel: BrowserWindow | null = null;
let estado: Estado = estadoInicial();
let movible = false, temporal = false, veredicto: VistaPanel['veredicto'] = null, reloj: NodeJS.Timeout | undefined;

// ---------- Datos ----------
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
  const dir = process.env.VIGIA_PERFIL ?? path.join(process.env.PORTABLE_EXECUTABLE_DIR ?? path.dirname(app.getPath('exe')), 'perfil');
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
const puede = (p: Permiso) => estado.ajustes.permisos[p] === true;
const dirDatos = () => path.join(app.getPath('userData'), 'datos');
async function datosDelDia() {
  if (!puede('precios') || process.env.VIGIA_SIN_DESCARGAS) return;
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
  const raices = process.env.VIGIA_JUEGO ? [process.env.VIGIA_JUEGO] : [process.env['ProgramFiles(x86)'], process.env.ProgramFiles].filter(x => x !== undefined);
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
const TAM = { width: 380, height: 300 };
function crearPanel() {
  const zona = screen.getPrimaryDisplay().workArea, p = estado.ajustes.panelPos;
  const cabe = p && screen.getAllDisplays().some(d => p.x >= d.bounds.x - 50 && p.x < d.bounds.x + d.bounds.width - 50 && p.y >= d.bounds.y - 10 && p.y < d.bounds.y + d.bounds.height - 50);
  const pos = cabe ? p : { x: zona.x + zona.width - TAM.width - 16, y: zona.y + 120 };
  panel = new BrowserWindow({ ...TAM, ...pos, transparent: true, frame: false, resizable: false, maximizable: false, minimizable: false, fullscreenable: false, skipTaskbar: true, hasShadow: false,
    focusable: false, show: false, title: `${MARCA}: panel`, webPreferences: { ...WEB, preload: aqui('preload-panel.cjs'), backgroundThrottling: false } });
  proteger(panel);
  panel.setAlwaysOnTop(true, 'screen-saver');
  panel.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  panel.setIgnoreMouseEvents(true);
  panel.on('moved', () => { const [x, y] = panel!.getPosition(); estado.ajustes.panelPos = { x: x!, y: y! }; avisarPanel(); });
  panel.on('closed', () => { panel = null; });
  void panel.loadFile(aqui('panel.html'));
}
const avisarPanel = () => ventana?.webContents.send('panel', estado.ajustes.panelVisible, estado.ajustes.panelPos);
function pintar() {
  if (!panel) return;
  const p = estado.personaje, m = p ? mejoras(p, etapaActual(estado), estado.ajustes.reglas)[0] : undefined;
  const v: VistaPanel = { accion: m ? { titulo: m.titulo, corto: m.corto, cuanto: m.cuanto.slice(0, 3) } : null, veredicto, movible, opacidad: estado.ajustes.opacidad, teclas: estado.ajustes.teclas };
  panel.webContents.send('pintar', v);
  const ver = estado.ajustes.panelVisible || temporal || movible;
  // showInactive: aparece sin quitar el foco al juego.
  if (ver && !panel.isVisible()) panel.showInactive(); else if (!ver && panel.isVisible()) panel.hide();
  if (ver) panel.moveTop();
}

// ---------- Teclas ----------
let fallidas: string[] = [];
const NOMBRES = { valorar: 'Valorar objeto', panel: 'Mostrar u ocultar el panel', mover: 'Mover el panel' } as const;
function registrarTeclas() {
  globalShortcut.unregisterAll();
  fallidas = [];
  const acciones = { valorar: () => void valorarCopiado(), panel: () => verPanel(!estado.ajustes.panelVisible), mover: moverPanel };
  for (const k of ['valorar', 'panel', 'mover'] as const) {
    let ok = false;
    try { ok = globalShortcut.register(estado.ajustes.teclas[k], acciones[k]); } catch { /* combinación no válida */ }
    if (!ok) fallidas.push(`${NOMBRES[k]} (${estado.ajustes.teclas[k]})`);
  }
}
function verPanel(visible: boolean) { estado.ajustes.panelVisible = visible; if (!visible) { temporal = false; veredicto = null; } avisarPanel(); pintar(); }
function moverPanel() {
  movible = !movible;
  panel?.setIgnoreMouseEvents(!movible);
  pintar();
}
async function valorarCopiado() {
  const textos = puede('portapapeles') ? separarObjetos((await clipboard.readText()).slice(0, 20_000)) : [];
  const o = leerObjeto(textos[0] ?? ''), p = estado.personaje;
  const sitio = p && o.clase && !o.sinIdentificar ? mejorHueco(p, etapaActual(estado), o, DATOS) : null;
  veredicto = p ? { nombre: o.nombre || 'Sin objeto copiado', v: valorar(p, o), ...(sitio?.x.nivel ? { nota: { nivel: sitio.x.nivel, frase: `Da el ${sitio.x.pct} % del BIS. ${sitio.mia?.pct != null ? `La tuya, el ${sitio.mia.pct} %.` : ''}` } } : {}) }
    : { nombre: o.nombre || 'Sin objeto copiado', v: { fallo: 'revisar', titulo: 'Falta tu personaje', razones: [`Impórtalo en la ventana de ${MARCA}.`], cuidado: [], ranura: null, reemplaza: null, equipo: null, cambios: [], dps: null } };
  if (!puede('portapapeles')) veredicto = { nombre: 'Sin permiso', v: { fallo: 'revisar', titulo: 'No puedo leer lo copiado', razones: [`Permítelo en ${MARCA}, en Ajustes.`], cuidado: [], ranura: null, reemplaza: null, equipo: null, cambios: [], dps: null } };
  if (textos[0]) ventana?.webContents.send('objeto', textos[0]);
  temporal = true;
  clearTimeout(reloj);
  reloj = setTimeout(() => { veredicto = null; temporal = false; pintar(); }, estado.ajustes.segundos * 1000);
  pintar();
}

// ---------- Mensajes de la ventana ----------
const deVentana = (e: { sender: Electron.WebContents }) => !!ventana && e.sender === ventana.webContents;
function atender<T>(canal: string, f: (...a: unknown[]) => Promise<T> | T) {
  ipcMain.handle(canal, (e: IpcMainInvokeEvent, ...a: unknown[]) => { if (!deVentana(e)) throw new Error('Origen no permitido.'); return f(...a); });
}
atender('arrancar', (): Arranque => ({ estado: JSON.stringify(estado), aviso: avisoCarga, version: app.getVersion(), teclasFallidas: fallidas, imagenes, datos: delDia(), enJuego }));
atender('guardar', async (texto) => {
  let nuevo: Estado;
  try { nuevo = abrirEstado(String(texto)); } catch (e) { return { teclasFallidas: fallidas, error: (e as Error).message }; }
  const activa = nuevo.ajustes.permisos.precios === true && !puede('precios');
  const cambian = JSON.stringify(nuevo.ajustes.teclas) !== JSON.stringify(estado.ajustes.teclas);
  // El panel lo gobierna este proceso: un guardado en camino no puede volver a mostrarlo ni moverlo.
  nuevo.ajustes.panelVisible = estado.ajustes.panelVisible;
  nuevo.ajustes.panelPos = estado.ajustes.panelPos;
  estado = nuevo;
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
  artes ??= new Set([...c.bases.map(b => b.arte), ...c.unicos.map(u => u.arte), ...Object.values(c.gemas)].filter(x => x !== null));
  pedirImagen ??= almacen(path.join(dirDatos(), 'imagenes'), x => artes!.has(x));
  return puede('imagenes') ? pedirImagen(String(arte), !process.env.VIGIA_SIN_DESCARGAS) : null;
});
const dirJuego = () => process.env.VIGIA_CARPETA_POE2 ?? path.join(app.getPath('documents'), 'My Games', 'Path of Exile 2');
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
ipcMain.on('ver-panel', (e, v) => { if (deVentana(e)) verPanel(v === true); });
ipcMain.on('panel-listo', e => { if (panel && e.sender === panel.webContents) pintar(); });

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (ventana?.isMinimized()) ventana.restore(); ventana?.focus(); });
  void app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);
    await cargar();
    await leerGuardados(DATOS, dirDatos());
    await cargarPerfil();
    registrarTeclas();
    crearVentana();
    crearPanel();
    void datosDelDia();
    void seguirJuego();
  });
  app.on('will-quit', () => parar?.());
  app.on('will-quit', () => globalShortcut.unregisterAll());
  let cerrando = false;
  app.on('before-quit', e => { if (!cerrando) { e.preventDefault(); cerrando = true; void cola.finally(() => { panel?.destroy(); app.quit(); }); } });
  app.on('window-all-closed', () => app.quit());
}
