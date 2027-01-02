// Copia el objeto que hay bajo el cursor: una pulsación del jugador, un Ctrl+Alt+C al juego y una lectura.
// Solo en Windows, solo con el juego delante y solo con permiso. No escucha el teclado ni vigila el portapapeles.
import { setTimeout as esperar } from 'node:timers/promises';

interface Biblioteca { func(firma: string): (...a: unknown[]) => unknown }
interface Nativo { load(f: string): Biblioteca }
const JUEGO = 'Path of Exile 2', CTRL = 0x11, ALT = 0x12, C = 0x43, SUELTA = 2, TECLADO = 1, TAM = 40;

interface Sistema { titulo(): string; marca(): number; teclas(xs: [tecla: number, suelta: boolean][]): boolean }
let sistema: Sistema | null | undefined;
function abrir(): Sistema | null {
  if (process.platform !== 'win32' || process.arch !== 'x64') return null;
  try {
    const u = (require('./koffi.node') as Nativo).load('user32.dll');
    const delante = u.func('intptr_t GetForegroundWindow()'), texto = u.func('int GetWindowTextW(intptr_t ventana, void *donde, int tope)'), numero = u.func('uint32_t GetClipboardSequenceNumber()');
    const enviar = u.func('uint32_t SendInput(uint32_t cuantas, void *cuales, int tam)'), fisica = u.func('uint32_t MapVirtualKeyW(uint32_t tecla, uint32_t modo)');
    return {
      titulo() { const b = Buffer.alloc(512), n = Number(texto(delante(), b, 255)); return b.toString('utf16le', 0, 2 * n); },
      // Cambia cada vez que alguien copia algo. No dice qué.
      marca: () => Number(numero()),
      teclas(xs) {
        const b = Buffer.alloc(TAM * xs.length);
        xs.forEach(([tecla, suelta], i) => { const d = TAM * i; b.writeUInt32LE(TECLADO, d); b.writeUInt16LE(tecla, d + 8); b.writeUInt16LE(Number(fisica(tecla, 0)), d + 10); b.writeUInt32LE(suelta ? SUELTA : 0, d + 12); });
        return Number(enviar(xs.length, b, TAM)) === xs.length;
      },
    };
  } catch (e) { console.error('No se puede copiar con una tecla:', (e as Error).message); return null; }
}
/** «copiado»: el juego ha copiado algo. «nada»: no había un objeto debajo. «no»: hay que copiarlo a mano. */
export async function copiarDelJuego(): Promise<'copiado' | 'nada' | 'no'> {
  const s = sistema ??= abrir();
  if (!s || s.titulo() !== JUEGO) return 'no';
  const antes = s.marca();
  const puestas = s.teclas([[CTRL, false], [ALT, false], [C, false]]);
  await esperar(25);
  // Pase lo que pase se sueltan: una tecla que se quede puesta estorbaría en el juego.
  s.teclas([[C, true], [ALT, true], [CTRL, true]]);
  if (!puestas) return 'no';
  for (let i = 0; i < 40; i++) { if (s.marca() !== antes) { await esperar(15); return 'copiado'; } await esperar(10); }
  return 'nada';
}
/** Si este ordenador puede hacerlo. */
export const puedeCopiar = (): boolean => (sistema ??= abrir()) !== null;
