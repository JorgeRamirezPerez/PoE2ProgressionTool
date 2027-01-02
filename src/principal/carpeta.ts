// La carpeta de datos, y la mudanza desde el nombre antiguo.
import { cpSync, existsSync, mkdirSync, renameSync } from 'node:fs';
import path from 'node:path';
import { ANTES, ARCHIVO_DATOS, CARPETA_DATOS } from '../marca.ts';

/** Devuelve dónde están los datos. Si algo impide la mudanza, copia; y si tampoco puede, sigue en la carpeta antigua: nunca se empieza de cero. */
export function carpetaDeDatos(base: string): string {
  const nueva = path.join(base, CARPETA_DATOS), vieja = path.join(base, ANTES.carpeta), de = (d: string, f: string) => path.join(d, f);
  if (existsSync(de(nueva, ARCHIVO_DATOS)) || existsSync(de(nueva, `${ARCHIVO_DATOS}.bak`))) return nueva;
  const nombres = (d: string) => { for (const x of ['.bak', '']) if (existsSync(de(d, ANTES.archivo + x)) && !existsSync(de(d, ARCHIVO_DATOS + x))) renameSync(de(d, ANTES.archivo + x), de(d, ARCHIVO_DATOS + x)); };
  try {
    if (existsSync(vieja)) {
      if (!existsSync(nueva)) try { renameSync(vieja, nueva); } catch { /* otro programa la tiene abierta: se copia */ }
      if (existsSync(vieja)) {
        mkdirSync(nueva, { recursive: true });
        // Solo lo del jugador y lo descargado; lo demás lo rehace el navegador interno.
        for (const f of ['datos', `${ANTES.archivo}.bak`, ANTES.archivo]) if (existsSync(de(vieja, f))) cpSync(de(vieja, f), de(nueva, f), { recursive: true });
      }
    }
    nombres(nueva);
    return nueva;
  } catch (e) {
    console.error('No se pudo cambiar el nombre de la carpeta de datos:', (e as Error).message);
    try { nombres(vieja); return vieja; } catch { return nueva; }
  }
}
