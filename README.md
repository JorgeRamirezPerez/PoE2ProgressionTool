# POETA, Path of Exile Tool Analysis

Compara tu personaje con la build que sigues y te dice qué cambiar primero, por qué y cuánto mejora. Es una app de Windows con una ventana completa, pensada para la segunda pantalla, y un panel pequeño sobre el juego.

> This product isn't affiliated with or endorsed by Grinding Gear Games in any way.

## Qué hace

- **Mi personaje:** tu inventario como en el juego, con estadísticas, habilidades y lo que tienes guardado.
- **Opciones por hueco:** la pieza de la build y otras más fáciles, con lo que ganas, lo que pierdes, dónde caen y el precio de los únicos.
- **Mi daño:** de dónde sale tu DPS y cuánto aporta cada pieza, pasiva y propiedad.
- **Qué cambiar primero:** cambios en niveles de S a D, con por qué ayudan a tu build y con qué se combinan.
- **Mi alijo:** lees los objetos uno a uno, con una pulsación cada uno, y salen ordenados por lo que te ayudan.
- **Qué mejorar:** cada pieza tuya frente a la de la guía, con las mejoras ordenadas y explicadas.
- **Gemas:** cuáles tienes, cuáles te faltan y qué debes comprobar antes de cambiarlas.
- **Árbol:** el árbol oficial con tu ruta, los siguientes puntos y lo que no va en la build.
- **Probar un objeto:** vida, resistencias, atributos y daño de arma, antes y después.
- **Filtro de botín:** crea un filtro a partir del de NeverSink que sigues, con lo que usa tu build y lo que has ido descartando.
- **Panel sobre el juego:** pones el ratón encima de un objeto, pulsas F6 y ves si te mejora.

Todavía no lee capturas. No hay precios de objetos raros porque ninguna fuente fiable los publica, y el cálculo de daño no incluye venenos, sangrados ni efectos temporales.

## Usarla

1. Abre `POETA.exe`. Windows puede avisar de que el programa no está firmado.
2. Pulsa **Importar archivos** y elige tu personaje (`.json`) y los `.build` de la guía, todos a la vez.
3. Pon el juego en ventana sin bordes.
4. Pon el cursor sobre un objeto y pulsa **F6** para saber si te mejora, **F7** para buscarlo en el mercado o **F5** para guardarlo en el alijo de la app. Cada pulsación envía un solo Ctrl+Alt+C al juego, si lo has permitido; si no, cópialo tú antes de pulsar.
5. **F8** enseña lo siguiente que te conviene. La misma tecla lo quita y **F9** quita todo. **F10** deja mover los dos paneles. Se cambian en Ajustes.

## Abrirla con un perfil ya cargado

Crea una carpeta `perfil` junto a `POETA.exe`. Solo se usa para lo que falte y no pisa lo que ya tengas guardado, salvo las pasivas: las de un `personaje.json` nuevo se ponen una vez.

```
perfil/
  personaje.json        tu personaje, exportado desde Ajustes
  *.build               las etapas de la guía
  imagenes/<id>.webp    opcional: miniatura de cada objeto, con su id dentro de personaje.json
  imagenes/gema-<nombre>.webp   opcional: icono de una habilidad, por ejemplo gema-viper-strike.webp
```

## Reglas que respeta

- Lee el portapapeles una sola vez por cada pulsación tuya. No lo vigila.
- No envía teclas al juego ni lee su memoria.
- La primera vez, un panel explica cada acceso y pide permiso: leer lo copiado, seguir el registro del juego, bajar precios, bajar imágenes y crear tu filtro de botín. Sin aceptar no se hace nada, y se cambia en Ajustes.
- Con permiso, baja dos archivos públicos de la rama `datos` de este repositorio y las imágenes de los objetos que enseña, desde `repoe-fork.github.io`. No envía nada tuyo ni hace ninguna otra conexión.
- Con permiso, lee `LatestClient.txt`, el registro que escribe el juego. Solo se queda con el nivel de tu personaje y la zona; descarta el chat.
- Con permiso, lee los filtros de objetos de la carpeta del juego y escribe ahí `POETA.filter`, solo cuando pulsas el botón y nunca encima de un archivo que no haya creado ella.
- El buscador usa el catálogo que lleva la app. El mercado oficial se abre en tu navegador con la búsqueda hecha: la app no lo consulta ni usa tu cuenta.
- Tus datos se guardan en `%APPDATA%\POETA\poeta.json`, con una copia anterior al lado.

## Desarrollo

Requiere Node 22.18 o posterior.

```
npm ci
npm run datos     # descarga árbol, objetos y habilidades en una versión fija
npm run precios   # actualiza los precios de los únicos
npm start
npm run tipos     # comprobación de tipos
npm test          # pruebas del núcleo
npm run humo      # abre la app de verdad y la recorre
npm run windows   # genera el .exe portable en salida/
```

| Carpeta | Contenido |
|---|---|
| `src/nucleo` | Lectura, comparación, prioridades y árbol. Sin interfaz ni Electron |
| `src/datos` | Reglas con su fuente y fecha. Los datos del juego se generan y no se suben: [docs/datos.md](docs/datos.md) |
| `src/principal` | Ventanas, teclas globales y archivo de datos |
| `src/interfaz` | Pantallas y panel |
| `tests` | Pruebas con un personaje inventado |

### Versiones y ramas

- `main`: solo versiones aprobadas.
- `idea/…`: versiones guardadas para comparar o volver atrás, como `idea/0.2-interfaz`.
- Cada versión sube el número de `package.json` y se anota en el registro de cambios.

Las decisiones están en [docs/decisiones.md](docs/decisiones.md) y los cambios en [CHANGELOG.md](CHANGELOG.md).

**Nunca subas** capturas, personajes reales ni archivos `.build`: `.gitignore` ya los excluye. Guárdalos en `privado/`.

Los iconos son de Lorc, Delapouite y otros autores de [game-icons.net](https://game-icons.net), con licencia [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Las letras Marcellus SC y Source Sans 3 usan la [OFL](src/interfaz/fuentes/OFL.txt).

Aún no se ha elegido licencia, así que de momento se reservan todos los derechos.
