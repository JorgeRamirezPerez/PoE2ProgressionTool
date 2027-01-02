// Precios y recomendaciones del día: dos archivos públicos del repositorio de la app. La otra conexión está en imagenes.ts.
// Se piden sin enviar nada del jugador y se comprueban antes de usarlos.
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { leerPrecios, leerRecomendados } from '../nucleo/alternativas.ts';
import type { Datos } from '../nucleo/recomendar.ts';

const BASE = 'https://raw.githubusercontent.com/JorgeRamirezPerez/PoE2ProgressionTool/datos/';
export const DIARIOS = { precios: BASE + 'precios.json', recomendados: BASE + 'recomendados.json' } as const;
type Cual = keyof typeof DIARIOS;
const LEER = { precios: leerPrecios, recomendados: leerRecomendados } as const;
const TOPE = 2_000_000, ESPERA = 10_000, DIA = 86_400_000;

/** Usa el archivo solo si es válido y más nuevo que lo que ya hay. */
export function usar(d: Datos, cual: Cual, texto: string, ahora = Date.now()): 'nuevo' | 'igual' | 'mal' {
  const x = LEER[cual](texto), t = x ? Date.parse(x.fecha) : NaN;
  // Una fecha futura impediría recibir los siguientes.
  if (!x || t > ahora + DIA) return 'mal';
  const ya = d[cual];
  if (ya && Date.parse(ya.fecha) >= t) return 'igual';
  Object.assign(d, { [cual]: x });
  return 'nuevo';
}
/** Baja un archivo con tope de tamaño, sin credenciales ni redirecciones. */
export async function bajarBytes(url: string, tope: number, pedir: typeof fetch = fetch): Promise<Buffer> {
  const r = await pedir(url, { redirect: 'error', credentials: 'omit', signal: AbortSignal.timeout(ESPERA) });
  if (!r.ok || !r.body) throw new Error(`Respuesta ${r.status}`);
  const trozos: Uint8Array[] = []; let n = 0;
  for await (const t of r.body as unknown as AsyncIterable<Uint8Array>) { n += t.length; if (n > tope) throw new Error('Demasiado grande'); trozos.push(t); }
  return Buffer.concat(trozos);
}
export const bajar = async (url: string, pedir: typeof fetch = fetch): Promise<string> => (await bajarBytes(url, TOPE, pedir)).toString('utf8');
/** La última copia buena que se bajó. */
export async function leerGuardados(d: Datos, dir: string): Promise<void> {
  for (const k of Object.keys(DIARIOS) as Cual[]) { const t = await readFile(path.join(dir, `${k}.json`), 'utf8').catch(() => null); if (t) usar(d, k, t); }
}
/** Baja los dos archivos. Si uno falla, se queda el que había. */
export async function actualizar(d: Datos, dir: string, pedir: typeof fetch = fetch): Promise<{ cambia: boolean; fallo: boolean }> {
  const xs = await Promise.all((Object.keys(DIARIOS) as Cual[]).map(async k => {
    try {
      const t = await bajar(DIARIOS[k], pedir), x = usar(d, k, t);
      if (x === 'nuevo') { await mkdir(dir, { recursive: true }); const f = path.join(dir, `${k}.json`); await writeFile(f + '.tmp', t); await rename(f + '.tmp', f); }
      return x;
    } catch { return 'mal' as const; }
  }));
  return { cambia: xs.includes('nuevo'), fallo: xs.includes('mal') };
}
