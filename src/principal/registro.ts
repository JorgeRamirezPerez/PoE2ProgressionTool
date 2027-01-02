// Sigue el registro que escribe el juego, solo para leer. Mira cada dos segundos si ha crecido y lee lo nuevo.
import { open, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { lector, type Juego } from '../nucleo/registro.ts';

const CADA = 2000, TROZO = 1 << 20, TOPE = 8 << 20, ARCHIVO = 'LatestClient.txt', JUEGO = ['steamapps', 'common', 'Path of Exile 2', 'logs', ARCHIVO];
export const esRegistro = (f: string) => /^(Latest)?Client\.txt$/i.test(path.basename(f));
const existe = (f: string) => stat(f).then(s => s.isFile(), () => false);

/** El registro en los sitios donde se instala el juego: las bibliotecas de Steam y el instalador de GGG. */
export async function buscarRegistro(raices: string[]): Promise<string | null> {
  for (const r of raices) {
    const steam = path.join(r, 'Steam'), vdf = await readFile(path.join(steam, 'steamapps', 'libraryfolders.vdf'), 'utf8').catch(() => '');
    const otras = [...vdf.matchAll(/"path"\s+"([^"]+)"/g)].map(m => m[1]!.replace(/\\\\/g, '\\'));
    for (const f of [...[steam, ...otras].map(b => path.join(b, ...JUEGO)), path.join(r, 'Grinding Gear Games', 'Path of Exile 2', 'logs', ARCHIVO)]) if (await existe(f)) return f;
  }
  return null;
}
/** Devuelve cómo parar. Si el juego empieza un registro nuevo, se lee desde el principio. */
export function seguir(archivo: string, personaje: string, avisar: (j: Juego) => void, cada = CADA): () => void {
  let leer = lector(personaje), decodifica = new TextDecoder(), pos = -1, nacido = 0, antes = '', parado = false, reloj: NodeJS.Timeout | undefined;
  const mirar = async () => {
    const h = await open(archivo, 'r');
    try {
      const s = await h.stat();
      if (pos < 0 || s.size < pos || s.birthtimeMs !== nacido) { leer = lector(personaje); decodifica = new TextDecoder(); pos = Math.max(0, s.size - TOPE); nacido = s.birthtimeMs; }
      let j: Juego | null = null;
      while (pos < s.size && !parado) {
        const { bytesRead, buffer } = await h.read(Buffer.alloc(Math.min(TROZO, s.size - pos)), 0, null, pos);
        if (!bytesRead) break;
        pos += bytesRead; j = leer(decodifica.decode(buffer.subarray(0, bytesRead), { stream: true }));
      }
      const firma = JSON.stringify(j);
      if (j && !parado && firma !== antes) { antes = firma; avisar(j); }
    } finally { await h.close(); }
  };
  const vuelta = async () => { await mirar().catch(() => {}); if (!parado) reloj = setTimeout(() => void vuelta(), cada); };
  void vuelta();
  return () => { parado = true; clearTimeout(reloj); };
}
