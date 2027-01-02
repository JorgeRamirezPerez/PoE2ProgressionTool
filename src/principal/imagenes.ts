// Imágenes originales de los objetos. Se bajan de un único sitio, solo las que se enseñan, y se guardan en la carpeta de datos.
// El arte es de Grinding Gear Games: no va en el repositorio ni en el programa.
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { urlImagen } from '../nucleo/buscador.ts';
import { bajarBytes } from './diarios.ts';

const TOPE = 500_000, A_LA_VEZ = 4;
const esWebp = (b: Buffer) => b.length > 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP';
/** El parámetro «de» distingue estas imágenes, que son transparentes, de las miniaturas recortadas del perfil. */
const enDatos = (b: Buffer) => `data:image/webp;de=juego;base64,${b.toString('base64')}`;

/** `vale` dice qué rutas existen en el catálogo; lo demás no se pide. Con `red` en falso solo usa lo ya guardado. */
export function almacen(dir: string, vale: (arte: string) => boolean, pedir: typeof fetch = fetch): (arte: string, red: boolean) => Promise<string | null> {
  const enCurso = new Map<string, Promise<string | null>>(), fallidas = new Set<string>(), espera: (() => void)[] = [];
  let activas = 0;
  const turno = async <T>(f: () => Promise<T>): Promise<T> => {
    if (activas >= A_LA_VEZ) await new Promise<void>(r => espera.push(r)); else activas++;
    try { return await f(); } finally { const sigue = espera.shift(); if (sigue) sigue(); else activas--; }
  };
  const traer = async (arte: string, url: string, red: boolean): Promise<string | null> => {
    const f = path.join(dir, `${arte.replace(/[^\w-]/g, '_')}.webp`), ya = await readFile(f).catch(() => null);
    if (ya && esWebp(ya)) return enDatos(ya);
    if (!red || fallidas.has(arte)) return null;
    try {
      const b = await turno(() => bajarBytes(url, TOPE, pedir));
      if (!esWebp(b)) throw new Error('No es una imagen webp');
      await mkdir(dir, { recursive: true });
      // Si no se puede guardar, se enseña igual.
      await writeFile(f + '.tmp', b).then(() => rename(f + '.tmp', f)).catch(() => {});
      return enDatos(b);
    } catch { fallidas.add(arte); return null; }
  };
  return (arte, red) => {
    const url = vale(arte) ? urlImagen(arte) : null, ya = enCurso.get(arte);
    if (!url) return Promise.resolve(null);
    if (ya) return ya;
    const x = traer(arte, url, red).finally(() => enCurso.delete(arte));
    enCurso.set(arte, x);
    return x;
  };
}
