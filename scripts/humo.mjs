// Abre la app de verdad, importa un personaje, recorre las pantallas y comprueba que se guarda.
// Uso: npm run humo [-- carpeta-de-capturas [personaje.json carpeta-de-builds]]
import { gunzipSync } from 'node:zlib';
import { _electron } from 'playwright-core';
import assert from 'node:assert/strict';
import { appendFile, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { BUILD, ejemplo, NEVERSINK, TEXTOS } from '../tests/ejemplo.ts';

const [capturas, personaje, builds] = process.argv.slice(2);
const datos = await mkdtemp(path.join(os.tmpdir(), 'poeta-'));
const propio = path.join(datos, 'ejemplo.json'), laBuild = path.join(datos, 'prueba.build');
await writeFile(propio, JSON.stringify(ejemplo())); await writeFile(laBuild, BUILD);
const archivos = personaje ? [personaje, ...(await readdir(builds)).map(f => path.join(builds, f))] : [propio, laBuild];
if (capturas) await mkdir(capturas, { recursive: true });
const filtros = path.join(datos, 'juego'); await mkdir(path.join(filtros, 'OnlineFilters'), { recursive: true }); await writeFile(path.join(filtros, 'OnlineFilters', 'abc'), NEVERSINK);
const errores = [];
async function abrir(extra = {}) {
  const app = await _electron.launch({ args: [...(process.platform === 'linux' ? ['--no-sandbox'] : []), '.'], env: { ...process.env, NODE_OPTIONS: '', POETA_DATOS: datos, POETA_JUEGO: path.join(datos, 'programas'), POETA_CARPETA_POE2: filtros, POETA_SIN_DESCARGAS: '1', POETA_PERFIL: path.join(datos, 'sin-perfil'), ...extra } });
  const esperar = async t => { for (let i = 0; i < 100; i++) { const w = app.windows().find(x => x.url().endsWith(t)); if (w) return w; await new Promise(r => setTimeout(r, 100)); } throw new Error(`No se abrió ${t}`); };
  const w = await esperar('index.html'), panel = await esperar('panel.html?que=objeto'), siguiente = await esperar('panel.html?que=siguiente');
  for (const x of [w, panel, siguiente]) { x.setDefaultTimeout(8000); x.on('pageerror', e => errores.push(e.message)); x.on('console', m => m.type() === 'error' && errores.push(m.text())); }
  return { app, w, panel, siguiente };
}
const foto = async (x, n) => { if (capturas) await x.screenshot({ path: path.join(capturas, n + '.png') }); };
const juego = path.join(datos, 'programas'), registro = path.join(juego, 'Steam', 'steamapps', 'common', 'Path of Exile 2', 'logs', 'LatestClient.txt');
const linea = (t, tipo = 'INFO') => `2027/01/01 15:54:16 18953484 2caa061b [${tipo} Client 37508] ${t}\r\n`;
await mkdir(path.dirname(registro), { recursive: true }); await writeFile(registro, linea('Generating level 47 area "G4_2_2" with seed 6', 'DEBUG') + linea('[SCENE] Set Source [El final del viaje]'));
let { app, w, panel, siguiente } = await abrir();
try {
  // Sin aceptar nada, la app no lee lo copiado. Luego se permite en el panel y ya no se vuelve a preguntar.
  await w.getByRole('heading', { name: /Tú decides a qué accede/ }).waitFor(); await foto(w, '0-permisos');
  assert.equal(await w.locator('.permiso input:checked').count(), 0); assert.equal(await w.evaluate(() => window.poeta.leerPortapapeles()), null);
  // El primer arranque en una máquina recién creada puede tardar en pintar.
  await w.getByRole('button', { name: 'Permitir todo' }).click({ timeout: 40000 }); await w.getByRole('button', { name: 'Importar archivos' }).waitFor();
  await foto(w, '0-inicio');
  await app.evaluate(({ dialog }, f) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: f }); }, archivos);
  await w.getByRole('button', { name: 'Importar archivos' }).click();
  await w.getByText('Tu equipo').waitFor();
  assert.ok(await w.locator('.equipo-l button').count() > 2); assert.ok(await w.locator('.mejora').count() > 0);
  await foto(w, '1-personaje');
  await w.getByRole('button', { name: /^Casco/ }).last().hover(); await w.locator('.globo-app .objeto').waitFor(); await foto(w, '1b-ficha');
  await w.getByRole('button', { name: /^Casco/ }).last().click(); await w.getByRole('button', { name: 'Ver ficha' }).click(); await w.locator('.tarjeta .objeto').waitFor(); await w.mouse.move(5, 5); await foto(w, '1c-pieza');
  // Los tiers de un hueco: el BIS primero, la tuya dentro y, al pulsar una, qué cambia y por qué.
  await w.getByRole('button', { name: /^Anillo derecho/ }).last().click(); assert.ok(await w.locator('.carta').count() > 1); assert.equal(await w.locator('.tier-l').first().getAttribute('aria-label'), 'Tier BIS'); assert.equal(await w.locator('.carta.puesta-op').count(), 1);
  await w.getByRole('button', { name: 'En mi alijo' }).click(); await w.getByRole('button', { name: 'Todos', exact: true }).click();
  await w.locator('.carta').first().click(); await w.locator('.detalle-t .motivo').first().waitFor(); assert.equal(await w.locator('.tabla-est').count(), 0);
  await w.getByRole('button', { name: /Ver el detalle completo/ }).click(); await w.locator('.tabla-est').waitFor(); await foto(w, '1a-detalle');
  // La vista avanzada compara la tuya con cada paso.
  await w.getByRole('button', { name: 'Avanzada' }).click(); await w.locator('.compara tbody tr').first().waitFor(); assert.ok(await w.locator('.compara thead th').count() > 2); await w.locator('.avanzada .motivo').first().waitFor(); await foto(w, '1e-avanzada');
  await w.getByRole('button', { name: 'Sencilla' }).click();
  await w.getByRole('button', { name: 'Cambiar pieza' }).click(); await w.getByRole('tab', { name: 'Hacerla a mano' }).click();
  await w.getByLabel('Base', { exact: true }).fill('Topaz Ring'); await w.getByRole('button', { name: 'Rare', exact: true }).click(); await w.getByLabel('Añadir prefijo').selectOption({ label: '+# to maximum Life (+# a la vida máxima)' });
  await w.locator('.resultado-e .dif', { hasText: 'Life (vida)' }).waitFor(); await w.locator('.libres button').first().click(); await foto(w, '1f-editor');
  await w.getByRole('tab', { name: 'Cogerla de mi alijo' }).click(); await w.getByRole('tab', { name: 'Copiarla del juego' }).click(); await w.getByLabel('Texto de la pieza').fill(TEXTOS.mejorAnillo); await w.locator('.editor-z .objeto').waitFor(); await w.getByRole('button', { name: 'Volver a mi personaje' }).click();
  await w.getByRole('button', { name: 'Mi daño' }).click(); await w.locator('.totales strong').waitFor(); assert.match(await w.locator('.totales strong').textContent(), /^[1-9]/); await foto(w, '1g-dano');
  await w.getByRole('button', { name: 'Mi personaje' }).click();
  await w.locator('.mejora').first().click(); await w.locator('.ficha').waitFor(); await foto(w, '1d-mejoras');
  // En una ventana estrecha el menú solo enseña iconos, pero cada botón conserva su nombre.
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find(x => x.getTitle() === 'POETA').setContentSize(1000, 720)); await w.waitForTimeout(300);
  await w.getByRole('button', { name: 'Gemas y habilidades' }).click(); await foto(w, '2-gemas');
  await w.getByRole('button', { name: 'Árbol', exact: true }).click(); await w.waitForTimeout(400); await foto(w, '3-arbol');
  if (personaje) {
    await w.getByRole('button', { name: /Marcar las de la guía/ }).click(); await w.waitForTimeout(300); await foto(w, '3b-arbol-marcado');
  }
  await w.getByRole('button', { name: 'Probar un objeto' }).click();
  await w.locator('textarea').fill(TEXTOS.mejorAnillo); await w.getByRole('button', { name: 'Ver si me sirve' }).click();
  await w.locator('.fallo').waitFor(); await foto(w, '4-probar');
  await w.getByRole('button', { name: 'Ya me lo he puesto' }).click(); await w.getByText('Ya lo llevas puesto').waitFor();
  // El alijo: lo leído se guarda sin salir de la lista, no se duplica, y se puede mover, vender, deshacer y rehacer.
  await w.getByRole('button', { name: 'Mi alijo', exact: true }).click(); const cosas = () => w.locator('.cosa').count(), habia = await cosas();
  await w.getByLabel('Pestaña').first().fill('Joyas');
  await app.evaluate(({ clipboard }, t) => clipboard.writeText(t), TEXTOS.otroAmuleto.replace('Colgante de prueba', 'Colgante del alijo').replace('+8 a la destreza', '+90 a la vida máxima'));
  for (let i = 0; i < 2; i++) { await w.getByRole('button', { name: 'Guardar lo último copiado' }).click(); await w.getByText(i ? /ya estaba guardado/ : /Guardado: Colgante del alijo/).waitFor(); }
  assert.equal(await cosas(), habia + 1); await w.getByText('Está en la pestaña Joyas').waitFor(); await foto(w, '4b-alijo');
  const elegido = w.locator('.elegido');
  await elegido.getByRole('button', { name: 'Lo he vendido' }).click(); await elegido.getByLabel('Precio de venta').fill('2 exaltados'); await elegido.getByRole('button', { name: 'Apuntar la venta' }).click();
  await w.getByText('Vendidos y quitados, 1').click(); await w.getByText('Vendido por 2 exaltados', { exact: false }).first().waitFor(); assert.equal(await cosas(), habia);
  await w.getByRole('button', { name: 'Deshacer', exact: true }).first().click(); await w.getByText('Está en la pestaña Joyas').waitFor(); assert.equal(await cosas(), habia + 1);
  await w.keyboard.press('Control+y'); await w.getByText('Vendidos y quitados, 1').waitFor(); await w.keyboard.press('Control+z'); await w.getByText('Vendidos y quitados').waitFor({ state: 'detached' });
  // Repasar una pestaña: lo que no vuelves a leer es lo que falta.
  await w.getByRole('button', { name: 'Repasar Joyas' }).click(); await w.getByText('has visto 0 de 1').waitFor(); await w.getByRole('button', { name: 'Guardar lo último copiado' }).click(); await w.getByText('No falta nada.').waitFor(); await w.getByRole('button', { name: 'Terminar el repaso' }).click();
  await w.getByRole('button', { name: /Colgante del alijo/ }).first().click(); await elegido.getByRole('button', { name: 'Cambiar sus propiedades' }).click(); await w.getByLabel('Nombre, si lo tiene').fill('Colgante cambiado'); await foto(w, '4f-editar'); await w.getByRole('button', { name: 'Guardar los cambios' }).click();
  await w.getByRole('button', { name: /Colgante cambiado/ }).first().waitFor(); assert.equal(await cosas(), habia + 1);
  // El buscador encuentra por nombre y abre el mercado con la búsqueda dentro del enlace.
  await app.evaluate(({ shell }) => { globalThis.abiertos = []; shell.openExternal = async u => { globalThis.abiertos.push(u); }; });
  const mercado = async boton => { await w.getByRole('button', { name: boton }).click(); for (let i = 0; i < 30; i++) { const [u] = await app.evaluate(() => globalThis.abiertos.splice(0)); if (u) return JSON.parse(gunzipSync(Buffer.from(new URL(u).pathname.split('/').at(-1), 'base64url')).toString()); await w.waitForTimeout(100); } assert.fail('no se abrió el mercado'); };
  await w.getByRole('button', { name: 'Buscador de objetos' }).click(); await w.getByLabel('Buscar objetos').fill("berek's respite"); await w.getByText('1 objeto', { exact: true }).waitFor();
  assert.equal((await mercado('Verlo en el mercado oficial')).name, "Berek's Respite");
  await w.getByRole('button', { name: 'Quitar filtros' }).click(); await w.getByLabel('Buscar objetos').fill('topaz ring'); await w.getByRole('button', { name: 'Bases', exact: true }).click(); await w.getByLabel('Añadir propiedad').selectOption({ label: '+# to maximum Life (+# a la vida máxima)' });
  const pedida = await mercado('Buscar en el mercado oficial'); assert.equal(pedida.filters.type_filters.filters.category.option, 'accessory.ring'); assert.equal(pedida.stats[0].filters.length, 1); await foto(w, '4c-buscador');
  // El filtro de botín se escribe al pulsar, avisa si queda viejo y no toca el de NeverSink.
  await w.getByRole('button', { name: 'Filtro de botín' }).click(); await w.getByText('Todavía no lo has creado.').waitFor(); await foto(w, '4d-filtro');
  await w.getByRole('button', { name: 'Crear mi filtro' }).click(); await w.getByText('Está al día.').waitFor();
  assert.match(await readFile(path.join(filtros, 'POETA.filter'), 'utf8'), /armas-ajenas/); assert.equal(await readFile(path.join(filtros, 'OnlineFilters', 'abc'), 'utf8'), NEVERSINK);
  await w.getByLabel('Ocultar lo blanco y azul que no usas').uncheck(); await w.getByText(/Hay cambios sin aplicar/).waitFor();
  await w.getByRole('button', { name: 'Rehacer mi filtro' }).click(); await w.getByText('Está al día.').waitFor(); assert.doesNotMatch(await readFile(path.join(filtros, 'POETA.filter'), 'utf8'), /armas-ajenas/); await foto(w, '4e-filtro-hecho');
  await w.getByRole('button', { name: 'Mis números' }).click(); await foto(w, '5-numeros');
  await w.getByRole('button', { name: 'Ajustes' }).click(); await w.getByText(/^Leyendo .*LatestClient\.txt/).waitFor(); await foto(w, '6-ajustes');
  // El registro del juego: la zona y el nivel se siguen; sin permiso, se dejan de leer al momento.
  await w.getByRole('button', { name: 'Mi personaje' }).click(); await w.getByText('Última zona: El final del viaje, nivel 47').waitFor();
  const suyo = JSON.parse(await readFile(path.join(datos, 'poeta.json'), 'utf8')).personaje, sube = async n => appendFile(registro, linea(`: ${suyo.nombre} (Monje) es ahora nivel ${n}`));
  await sube(suyo.nivel + 1); await w.getByText(`Has subido al nivel ${suyo.nivel + 1}.`).waitFor();
  await w.getByRole('button', { name: 'Ajustes' }).click(); await w.getByLabel('Seguir tu nivel y tu zona').uncheck(); await w.waitForTimeout(600); await sube(suyo.nivel + 2); await w.waitForTimeout(2500);
  await w.getByRole('button', { name: 'Mi personaje' }).click(); assert.equal(await w.getByText(/Última zona/).count(), 0); assert.equal(await w.getByText(`nivel ${suyo.nivel + 2}`).count(), 0);
  // Teclas globales pulsadas de verdad: en Windows con la API del sistema y en Linux con xdotool.
  let hayTecla = process.platform === 'win32';
  if (process.platform === 'linux') try { execFileSync('which', ['xdotool']); hayTecla = true; } catch { /* sin xdotool */ }
  const pulsar = async t => {
    if (process.platform === 'win32') {
      const k = 0x6f + Number(t.slice(1));
      const ps = `Add-Type -Name K -Namespace V -MemberDefinition '[DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, int f, int e);'; [V.K]::keybd_event(${k},0,0,0); Start-Sleep -Milliseconds 80; [V.K]::keybd_event(${k},0,2,0)`;
      execFileSync('powershell', ['-NoProfile', '-EncodedCommand', Buffer.from(ps, 'utf16le').toString('base64')], { stdio: 'ignore' });
    } else { execFileSync('xdotool', ['keydown', t]); await w.waitForTimeout(80); execFileSync('xdotool', ['keyup', t]); }
  };
  // Ni la ventana ni Chromium pueden salir a internet. Los datos del día van aparte y aquí están apagados.
  assert.equal(await app.evaluate(({ net }) => net.fetch('https://example.com').then(() => 'salió', () => 'bloqueado')), 'bloqueado');
  if (hayTecla) {
    await app.evaluate(({ clipboard }, t) => clipboard.writeText(t), TEXTOS.otroAnillo);
    const foco = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getFocusedWindow()?.getTitle() ?? null), antes = await foco();
    await pulsar('F6');
    await panel.getByText('Lazo de prueba').waitFor(); await foto(panel, '7-panel-veredicto');
    assert.equal(await foco(), antes, 'el panel no debe cambiar el foco');
    const copiar = t => app.evaluate(({ clipboard }, x) => clipboard.writeText(x), t);
    const ve = t => app.evaluate(({ BrowserWindow }, t) => BrowserWindow.getAllWindows().find(x => x.getTitle() === t).isVisible(), t), hasta = async (t, q, que = t) => { for (let i = 0; i < 30 && await ve(t) !== q; i++) await w.waitForTimeout(100); await w.waitForTimeout(300); assert.equal(await ve(t), q, que); };
    const OBJ = 'POETA: objeto', SIG = 'POETA: lo siguiente';
    // Lo leído con la tecla sale también en la ventana, en «Probar un objeto».
    await w.locator('.recientes').getByText('Lazo de prueba').waitFor(); await w.locator('.veredicto').waitFor(); await foto(w, '7b-probar-leido');
    // Un guardado de la ventana en camino no debe volver a mostrar el panel.
    await w.getByRole('button', { name: 'Ajustes', exact: true }).click();
    await w.getByRole('button', { name: 'Subir Detalles' }).click();
    await pulsar('F6'); await hasta(OBJ, false, 'F6 otra vez sobre el mismo objeto lo quita');
    await pulsar('F6'); await hasta(OBJ, true);
    // Otro objeto lo cambia sin quitar antes el panel.
    await copiar(TEXTOS.mejorAnillo); await pulsar('F6'); await panel.getByText('Topaz Ring').first().waitFor();
    // El mercado: F7 enseña la búsqueda, Mayús+F7 la abre y F7 otra vez la quita.
    await app.evaluate(() => globalThis.abiertos.splice(0)); const abiertos = () => app.evaluate(() => globalThis.abiertos);
    await pulsar('F7'); await panel.getByText('lo abre en el navegador').waitFor(); await foto(panel, '8b-panel-mercado'); assert.equal((await abiertos()).length, 0);
    assert.ok(await app.evaluate(({ globalShortcut }) => globalShortcut.isRegistered('Shift+F7')));
    if (process.platform === 'linux') { execFileSync('xdotool', ['key', 'shift+F7']); for (let i = 0; i < 30 && !(await abiertos()).length; i++) await w.waitForTimeout(100); assert.match((await abiertos())[0], /^https:\/\/www\.pathofexile\.com\/trade2\/search\/poe2\//); }
    await w.waitForTimeout(300); await pulsar('F7'); await hasta(OBJ, false, 'F7 otra vez lo quita');
    // F5 lo guarda en el alijo y F8 enseña lo siguiente en su propia ventana. F9 quita los dos.
    await copiar(TEXTOS.otroAmuleto.replace('Colgante de prueba', 'Colgante de la tecla').replace('+8 a la destreza', '+77 a la vida máxima')); await pulsar('F5'); await panel.getByText('Guardado en tu alijo').waitFor(); await foto(panel, '8d-panel-guardado'); await w.getByRole('button', { name: /Colgante de la tecla/ }).first().waitFor();
    const habiaS = await ve(SIG); await pulsar('F8'); await hasta(SIG, !habiaS); if (habiaS) { await pulsar('F8'); await hasta(SIG, true); } await foto(siguiente, '8-panel-accion');
    await pulsar('F6'); await hasta(OBJ, true); await pulsar('F9'); await hasta(OBJ, false); await hasta(SIG, false);
    // Mover: salen los dos, se arrastran y se quedan donde se dejan.
    await pulsar('F10'); await panel.getByText('Arrástrame').waitFor(); await hasta(SIG, true); await foto(panel, '8c-panel-mover');
    if (process.platform === 'linux') {
      const sitio = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find(x => x.getTitle() === 'POETA: objeto').getBounds()), a = await sitio(), raton = (...x) => execFileSync('xdotool', x.map(String));
      // Sin gestor de ventanas, Xvfb no respeta «siempre encima» y en 1280 de ancho la principal tapa el borde izquierdo: se coge por la derecha.
      raton('mousemove', a.x + 200, a.y + 60); await w.waitForTimeout(200); raton('mousedown', 1); await w.waitForTimeout(150); for (const d of [20, 80, 150]) { raton('mousemove', a.x + 200 - d, a.y + 60 + d); await w.waitForTimeout(120); } raton('mouseup', 1); await w.waitForTimeout(300);
      const b = await sitio(); assert.deepEqual([b.x - a.x, b.y - a.y], [-150, 150], 'el panel sigue al ratón');
    }
    await panel.getByRole('button', { name: 'Dejar aquí' }).click(); await panel.getByText('Arrástrame').waitFor({ state: 'detached' });
    const registradas = async () => app.evaluate(({ globalShortcut }) => ['Ctrl+F7', 'Alt+F7', 'Ctrl+Alt+F7'].every(k => globalShortcut.isRegistered(k)));
    if (process.platform === 'linux') {
      // Sin poder copiar por ti, la tecla también responde con Ctrl o Alt aún apretados.
      assert.ok(await registradas()); await copiar(TEXTOS.otroAnillo); execFileSync('xdotool', ['key', 'ctrl+F6']); await panel.getByText('Lazo de prueba').waitFor(); // Ctrl+Alt+F6 se lo queda Linux
    } else {
      // Un juego de mentira que copia lo que hay bajo el ratón cuando recibe Ctrl+Alt+C, como el de verdad.
      assert.equal(await registradas(), false);
      await app.evaluate(async ({ BrowserWindow, clipboard }) => {
        const j = new BrowserWindow({ width: 500, height: 300, title: 'Path of Exile 2' }); globalThis.copias = 0; globalThis.debajo = null;
        j.webContents.on('before-input-event', (_e, i) => { if (i.type === 'keyDown' && i.control && i.alt && i.code === 'KeyC') { globalThis.copias++; if (globalThis.debajo) clipboard.writeText(globalThis.debajo); } });
        await j.loadURL('data:text/html,<title>Path of Exile 2</title>'); j.show(); j.focus(); globalThis.juego = j;
      });
      const debajo = t => app.evaluate(({}, x) => { globalThis.debajo = x; globalThis.copias = 0; }, t), copias = () => app.evaluate(() => globalThis.copias);
      await w.waitForTimeout(500); await copiar('esto no es un objeto');
      await debajo(TEXTOS.otroAnillo); await pulsar('F6'); await panel.getByText('Lazo de prueba').waitFor(); assert.equal(await copias(), 1, 'una pulsación, una copia');
      await debajo(TEXTOS.mejorAnillo); await pulsar('F7'); await panel.getByText('lo abre en el navegador').waitFor(); assert.equal(await copias(), 1);
      await debajo(null); await pulsar('F7'); await hasta(OBJ, false, 'sin nada debajo, la misma tecla quita el panel'); assert.equal(await copias(), 1);
      assert.equal(await app.evaluate(() => globalThis.juego.isFocused()), true, 'el juego no pierde el foco');
      await app.evaluate(() => globalThis.juego.destroy());
      console.log('Copia con una sola tecla comprobada.');
    }
    console.log('Teclas de F5 a F10 comprobadas.');
  }
  await w.waitForTimeout(500);
  const guardado = JSON.parse(await readFile(path.join(datos, 'poeta.json'), 'utf8'));
  assert.ok(Object.values(guardado.personaje.objetos).some(o => o.base === 'Topaz Ring'));
  await app.close();
  ({ app, w, panel, siguiente } = await abrir());
  await w.getByText('Tu equipo').waitFor(); // los cambios siguen tras reiniciar
  if (capturas) for (const [a, h] of [[1366, 768], [960, 700]]) { await app.evaluate(({ BrowserWindow }, t) => BrowserWindow.getAllWindows().find(x => x.getTitle() === 'POETA').setContentSize(t[0], t[1]), [a, h]); await w.waitForTimeout(300); await foto(w, `9-equipo-${a}`); }
  await app.close();
  // Si cambian el programa con la app abierta, avisa.
  const programa = path.join(datos, 'programa'); await writeFile(programa, '1'); ({ app, w, panel, siguiente } = await abrir({ POETA_PROGRAMA: programa })); await w.getByText('Hay una versión nueva instalada').waitFor({ state: 'detached' });
  await w.waitForTimeout(4500); await writeFile(programa, '2'); await w.getByText('Hay una versión nueva instalada').waitFor(); await app.close();
  // Con una carpeta «perfil», la primera vez se abre con el personaje y la build puestos.
  const perfil = path.join(datos, 'perfil'); await mkdir(path.join(perfil, 'imagenes'), { recursive: true });
  await writeFile(path.join(perfil, 'personaje.json'), JSON.stringify(ejemplo())); await writeFile(path.join(perfil, 'prueba.build'), BUILD);
  await writeFile(path.join(perfil, 'imagenes', 'casco.png'), Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'));
  ({ app, w, panel, siguiente } = await abrir({ POETA_DATOS: path.join(datos, 'nuevo'), POETA_PERFIL: perfil }));
  await w.getByRole('button', { name: 'Seguir sin permitir nada' }).click();
  await w.getByText('Tu equipo').waitFor();
  assert.equal(await w.getByRole('heading', { level: 1 }).textContent(), 'Ejemplo');
  assert.equal(await w.locator('.hueco-obj img[src^="data:"]').count(), 1);
  await app.close();
  // Quien viene de una versión con el nombre anterior encuentra lo suyo, y la carpeta pasa a llamarse POETA. En Windows esa carpeta es la real, así que solo se prueba en Linux.
  if (process.platform === 'linux') {
    const casa = path.join(datos, 'casa'); await mkdir(path.join(casa, 'Vigia'), { recursive: true });
    await writeFile(path.join(casa, 'Vigia', 'vigia.json'), JSON.stringify({ ...guardado, formato: 'vigia-estado', personaje: { ...guardado.personaje, nombre: 'Veterano' } }));
    ({ app, w, panel, siguiente } = await abrir({ POETA_DATOS: undefined, XDG_CONFIG_HOME: casa }));
    await w.getByRole('heading', { level: 1, name: 'Veterano' }).waitFor();
    assert.equal(await app.evaluate(({ app: a }) => a.getPath('userData')), path.join(casa, 'POETA'));
    assert.deepEqual(await readdir(casa), ['POETA']);
  }
  assert.deepEqual(errores, []);
  console.log('Prueba de humo correcta.');
} finally { await app.close().catch(() => {}); await rm(datos, { recursive: true, force: true }); }
