// A qué puede acceder la app y para qué. Nada de esto funciona hasta que el jugador lo acepta.
// El proceso principal es quien se niega; las pantallas solo lo explican.
export interface FichaPermiso { id: string; nombre: string; para: string; accede: string; sin: string }
export const PERMISOS = [
  { id: 'portapapeles', nombre: 'Leer el objeto que copias', para: 'Para decirte si una pieza te mejora y guardar tu alijo.',
    accede: 'Lee lo que tengas copiado una sola vez, cuando pulsas tu tecla o un botón. Nunca lo vigila.', sin: 'Tendrás que pegar tú los objetos en la ventana.' },
  { id: 'copiar', nombre: 'Copiar el objeto por ti al pulsar tu tecla', para: 'Para que baste con poner el ratón encima y pulsar una tecla.',
    accede: 'Cuando pulsas la tecla con Path of Exile 2 delante, envía al juego un solo Ctrl+Alt+C. Nada más, y nunca sin que pulses tú. Las normas de GGG piden que cada pulsación haga una sola acción en el juego.', sin: 'Tendrás que copiar tú con Ctrl+Alt+C y pulsar la tecla después.' },
  { id: 'registro', nombre: 'Seguir tu nivel y tu zona', para: 'Para saber tu nivel mientras juegas y avisarte de piezas mejores.',
    accede: 'Lee el registro que escribe el juego (LatestClient.txt). Ese archivo también contiene el chat, pero la app solo se queda con tu nivel y tu zona.', sin: 'Tendrás que cambiar el nivel a mano o volver a importar tu personaje.' },
  { id: 'precios', nombre: 'Bajar precios y recomendaciones', para: 'Para enseñarte precios del día y lo que aconsejan otras guías.',
    accede: 'Baja dos archivos públicos de la página de la app en GitHub al abrirse.', sin: 'Verás los últimos precios guardados, con su fecha.' },
  { id: 'imagenes', nombre: 'Bajar las imágenes de los objetos', para: 'Para enseñar los objetos con su imagen original.',
    accede: 'Baja cada imagen de repoe-fork.github.io la primera vez que la ves y la guarda en tu ordenador.', sin: 'Verás las miniaturas de tu perfil y los dibujos de la app.' },
  { id: 'filtro', nombre: 'Crear tu filtro de botín', para: 'Para ver menos cosas inútiles en el suelo mientras juegas.',
    accede: 'Lee los filtros de objetos de la carpeta del juego y guarda ahí uno aparte, POETA.filter, solo cuando pulsas el botón. Nunca cambia el tuyo.', sin: 'Seguirás con el filtro que ya usas.' },
] as const satisfies readonly FichaPermiso[];
export type Permiso = typeof PERMISOS[number]['id'];
/** Sin contestar no es lo mismo que no: lo que falte se pregunta al abrir. */
export type Permisos = Partial<Record<Permiso, boolean>>;
export const sinContestar = (p: Permisos): (typeof PERMISOS)[number][] => PERMISOS.filter(x => p[x.id] === undefined);
export function leerPermisos(x: unknown): Permisos {
  const d = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  return Object.fromEntries(PERMISOS.flatMap(p => Object.hasOwn(d, p.id) && typeof d[p.id] === 'boolean' ? [[p.id, d[p.id]]] : []));
}
