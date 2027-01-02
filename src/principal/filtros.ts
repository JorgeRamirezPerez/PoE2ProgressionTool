// La carpeta de PoE 2: lee el filtro de NeverSink que sigue el jugador y escribe POETA.filter al lado.
// Solo escribe ese archivo, y nunca encima de uno que no haya hecho la app.
import { open, readdir, readFile, rename, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { FIRMA, origenDe, type Origen } from '../nucleo/filtro.ts';

export const ARCHIVO = 'POETA.filter';
const TOPE = 5_000_000;
/** El filtro de NeverSink más reciente: los que el juego baja al seguirlos y los que se ponen a mano. */
export async function buscarNeverSink(dir: string): Promise<{ texto: string; origen: Origen } | null> {
  const nombres = async (d: string, vale: (f: string) => boolean) => (await readdir(d, { withFileTypes: true }).catch(() => [])).filter(f => f.isFile() && vale(f.name)).slice(0, 200).map(f => path.join(d, f.name));
  const hallados: { texto: string; origen: Origen; t: number }[] = [];
  for (const f of [...await nombres(path.join(dir, 'OnlineFilters'), () => true), ...await nombres(dir, n => /\.filter$/i.test(n))]) {
    const s = await stat(f).catch(() => null);
    if (!s || s.size > TOPE) continue;
    const texto = await readFile(f, 'utf8').catch(() => ''), origen = origenDe(texto);
    if (origen) hallados.push({ texto, origen, t: s.mtimeMs });
  }
  return hallados.sort((a, b) => b.t - a.t)[0] ?? null;
}
/** Lo que hay en POETA.filter: null si no existe. `mio` dice si lo hizo la app. */
export async function leerMio(dir: string): Promise<{ texto: string; mio: boolean } | null> {
  try { const texto = await readFile(path.join(dir, ARCHIVO), 'utf8'); return { texto, mio: texto.startsWith(FIRMA) }; }
  catch (e) { if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null; throw e; }
}
export async function escribirFiltro(dir: string, texto: string): Promise<void> {
  if (!texto.startsWith(FIRMA)) throw new Error('El filtro no lleva la firma de la app.');
  const ya = await leerMio(dir), tmp = path.join(dir, `${ARCHIVO}.tmp`);
  if (ya && !ya.mio) throw new Error(`Ya hay un archivo ${ARCHIVO} que no ha hecho la app. Cámbiale el nombre y vuelve a probar.`);
  const h = await open(tmp, 'w');
  try { await h.writeFile(texto); await h.sync(); } finally { await h.close(); }
  try { await rename(tmp, path.join(dir, ARCHIVO)); } catch (e) { await rm(tmp, { force: true }); throw e; }
}
