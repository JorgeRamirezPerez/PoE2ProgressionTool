import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { cp, mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
process.chdir(raiz);
execFileSync(process.execPath, ['scripts/datos.mjs'], { stdio: 'inherit' });
await rm('dist', { recursive: true, force: true });
await mkdir('dist');
const comun = { bundle: true, minify: true, logLevel: 'warning', legalComments: 'none' };
await Promise.all([
  build({ ...comun, entryPoints: { main: 'src/principal/main.ts', preload: 'src/principal/preload.ts', 'preload-panel': 'src/principal/preload-panel.ts' }, outdir: 'dist', outExtension: { '.js': '.cjs' }, platform: 'node', format: 'cjs', target: 'node22', external: ['electron', 'original-fs'], logOverride: { 'empty-import-meta': 'silent' } }),
  build({ ...comun, entryPoints: { app: 'src/interfaz/app.tsx', panel: 'src/interfaz/panel.tsx' }, outdir: 'dist', platform: 'browser', format: 'iife', target: 'chrome140', jsx: 'automatic', jsxImportSource: 'preact' }),
  ...['index.html', 'panel.html', 'tema.css', 'estilo.css'].map(f => cp(`src/interfaz/${f}`, `dist/${f}`)),
  ...['fuentes', 'piezas', 'relicario'].map(d => cp(`src/interfaz/${d}`, `dist/${d}`, { recursive: true })),
  cp('recursos/icono.ico', 'dist/icono.ico'),
]);
