// Lo único que se saca del registro del juego: el nivel de un personaje y la zona. El chat y lo demás se descartan línea a línea.
export interface Zona { nombre: string | null; nivel: number | null }
export interface Juego { nivel: number | null; zona: Zona | null }

// Las líneas del juego empiezan por «] : ». El chat lleva un signo o un nombre delante de los dos puntos, así que nadie puede fingirlas.
const LINEA = /^\d{4}\/\d\d\/\d\d \d\d:\d\d:\d\d \d+ [0-9a-f]+ \[(?:INFO|DEBUG) Client \d+\] (.*)$/;
const SUBE = /^: (\S+) \([^()]{1,40}\) [^:]*?(\d{1,3})\.?$/, GENERA = /^Generating level (\d{1,3}) area "[\w-]+" with seed \d+$/, ESCENA = /^\[SCENE\] Set Source \[(.{1,80})\]$/;
// Nombres que no son una zona: los mapas de cada acto y las pantallas de carga.
const NO_ZONA = /^(\(.*\)|\S+ \d+)$/;

/** Lee trozos del registro en orden. `personaje` es el único nombre que se mira. */
export function lector(personaje: string): (trozo: string) => Juego {
  const estado: Juego = { nivel: null, zona: null }, niveles = new Map<string, number>(), suyo = personaje.toLowerCase();
  let resto = '', area: number | null = null;
  return trozo => {
    const lineas = (resto + trozo).split(/\r?\n/);
    resto = lineas.pop()!.slice(-2000);
    for (const l of lineas) {
      const t = LINEA.exec(l)?.[1];
      if (!t) continue;
      let m = SUBE.exec(t);
      if (m) { const n = Number(m[2]); if (m[1]!.toLowerCase() === suyo && n >= 1 && n <= 100) estado.nivel = n; continue; }
      if ((m = GENERA.exec(t))) { area = Number(m[1]); estado.zona = { nombre: null, nivel: area }; continue; }
      if ((m = ESCENA.exec(t)) && !NO_ZONA.test(m[1]!)) {
        const nombre = m[1]!;
        // Al volver a una zona ya abierta, el juego a veces no repite su nivel.
        if (area !== null) niveles.set(nombre, area);
        estado.zona = { nombre, nivel: area ?? niveles.get(nombre) ?? null }; area = null;
      }
    }
    return { nivel: estado.nivel, zona: estado.zona && { ...estado.zona } };
  };
}
