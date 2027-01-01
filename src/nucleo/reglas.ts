import datos from '../datos/reglas.json' with { type: 'json' };

export type Categoria = 'bloqueo' | 'supervivencia' | 'habilidades' | 'armas' | 'detalles';
export const CATEGORIAS: Record<Categoria, { nombre: string; porque: string }> = {
  bloqueo: { nombre: 'Lo que te bloquea', porque: 'Una pieza con requisitos sin cumplir no te da nada.' },
  supervivencia: { nombre: 'Supervivencia', porque: 'Con más resistencias y vida mueres menos, y eso vale más que un poco de daño.' },
  habilidades: { nombre: 'Habilidades', porque: 'La build funciona por cómo se combinan sus habilidades.' },
  armas: { nombre: 'Armas y daño', porque: 'Tus ataques parten del daño de la daga.' },
  detalles: { nombre: 'Detalles', porque: 'Ayudan, pero se notan menos que lo anterior.' },
};
export interface Reglas { resistenciaObjetivo: number; resistenciaPrimerPaso: number; orden: Categoria[] }
export const REGLAS: Reglas = { resistenciaObjetivo: datos.resistenciaObjetivo, resistenciaPrimerPaso: datos.resistenciaPrimerPaso, orden: datos.orden as Categoria[] };
export const COSTE_ESPIRITU: Record<string, number> = datos.espiritu.coste;
export const FUENTES = { espiritu: datos.espiritu.fuente, penalizacion: datos.penalizacion.fuente };
export const penalizacion = (acto: number | null): number | null => acto == null ? null : (datos.penalizacion.porActo as Record<string, number>)[acto] ?? null;
export const PENALIZACION_MAPAS = datos.penalizacion.mapas;
