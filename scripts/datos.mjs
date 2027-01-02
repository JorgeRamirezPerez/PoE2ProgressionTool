// Prepara los datos que no se suben al repositorio. Solo genera lo que falte.
import { execFileSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ruta = r => fileURLToPath(new URL(r, import.meta.url));
for (const n of ['arbol', 'catalogo', 'habilidades']) if (!existsSync(ruta(`../src/datos/${n}.json`))) execFileSync(process.execPath, [ruta(`${n}.mjs`)], { stdio: 'inherit' });
// Sin precios la app dice «desconocido». Se descargan aparte con «npm run precios».
if (!existsSync(ruta('../src/datos/precios.json'))) writeFileSync(ruta('../src/datos/precios.json'), 'null');
