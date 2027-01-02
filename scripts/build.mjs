import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { cp, mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
process.chdir(raiz);
execFileSync(process.execPath, ['scripts/datos.mjs'], { stdio: 'inherit' });
await rm('dist', { recursive: true, force: true });
await mkdir('dist');
const KOFFI = 'node_modules/@koromix/koffi-win32-x64/win32_x64/koffi.node';
if (process.platform === 'win32' && !existsSync(KOFFI)) throw new Error('Falta koffi para Windows: ejecuta npm ci.');
const comun = { bundle: true, minify: true, logLevel: 'warning', legalComments: 'none' };
await Promise.all([
  build({ ...comun, entryPoints: { main: 'src/principal/main.ts', preload: 'src/principal/preload.ts', 'preload-panel': 'src/principal/preload-panel.ts' }, outdir: 'dist', outExtension: { '.js': '.cjs' }, platform: 'node', format: 'cjs', target: 'node22', external: ['electron', 'original-fs', './koffi.node'], logOverride: { 'empty-import-meta': 'silent' } }),
  build({ ...comun, entryPoints: { app: 'src/interfaz/app.tsx', panel: 'src/interfaz/panel.tsx' }, outdir: 'dist', platform: 'browser', format: 'iife', target: 'chrome140', jsx: 'automatic', jsxImportSource: 'preact' }),
  ...['index.html', 'panel.html', 'tema.css', 'estilo.css'].map(f => cp(`src/interfaz/${f}`, `dist/${f}`)),
  ...['fuentes', 'piezas', 'relicario'].map(d => cp(`src/interfaz/${d}`, `dist/${d}`, { recursive: true })),
  cp('recursos/icono.ico', 'dist/icono.ico'),
  // Para llamar a Windows y copiar el objeto con una tecla. En otros sistemas no está y se copia a mano.
  existsSync(KOFFI) ? cp(KOFFI, 'dist/koffi.node') : null, cp('node_modules/koffi/LICENSE.txt', 'dist/koffi-LICENSE.txt'),
]);
