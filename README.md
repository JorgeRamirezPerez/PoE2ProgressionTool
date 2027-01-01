# Vigía para Path of Exile 2

Compara tu personaje con la build que sigues y te dice qué cambiar primero, por qué y cuánto mejora. Es una app de Windows con una ventana completa, pensada para la segunda pantalla, y un panel pequeño sobre el juego.

> This product isn't affiliated with or endorsed by Grinding Gear Games in any way.

## Qué hace

- **Mi personaje:** tu inventario como en el juego, con estadísticas, habilidades y lo que tienes guardado.
- **Equipo:** cada pieza tuya frente a la de la guía, con las mejoras ordenadas y explicadas.
- **Gemas:** cuáles tienes, cuáles te faltan y qué debes comprobar antes de cambiarlas.
- **Árbol:** el árbol oficial con tu ruta, los siguientes puntos y lo que no va en la build.
- **Probar un objeto:** vida, resistencias, atributos y daño de arma, antes y después.
- **Panel sobre el juego:** copias un objeto, pulsas F6 y ves si te mejora.

Todavía no lee capturas ni da precios, filtros o rutas de farmeo.

## Usarla

1. Abre `Vigia.exe`. Windows puede avisar de que el programa no está firmado.
2. Pulsa **Importar archivos** y elige tu personaje (`.json`) y los `.build` de la guía, todos a la vez.
3. Pon el juego en ventana sin bordes.
4. Cursor sobre un objeto, cópialo con Ctrl+C y pulsa **F6**. **F7** muestra u oculta el panel y **F8** permite moverlo. Se cambian en Ajustes.

## Abrirla con un perfil ya cargado

Crea una carpeta `perfil` junto a `Vigia.exe`. Solo se usa para lo que falte: nunca pisa lo que ya tengas guardado.

```
perfil/
  personaje.json        tu personaje, exportado desde Ajustes
  *.build               las etapas de la guía
  imagenes/<id>.webp    opcional: miniatura de cada objeto, con su id dentro de personaje.json
```

## Reglas que respeta

- Lee el portapapeles una sola vez por cada pulsación tuya. No lo vigila.
- No envía teclas al juego, no lee su memoria ni toca sus archivos.
- No se conecta a internet. Tus datos se guardan en `%APPDATA%\Vigia\vigia.json`, con una copia anterior al lado.

## Desarrollo

Requiere Node 22.18 o posterior.

```
npm ci
npm run arbol     # descarga el árbol oficial en una versión fija
npm start
npm run tipos     # comprobación de tipos
npm test          # pruebas del núcleo
npm run humo      # abre la app de verdad y la recorre
npm run windows   # genera el .exe portable en salida/
```

| Carpeta | Contenido |
|---|---|
| `src/nucleo` | Lectura, comparación, prioridades y árbol. Sin interfaz ni Electron |
| `src/datos` | Reglas con su fuente y fecha. El árbol se genera y no se sube |
| `src/principal` | Ventanas, teclas globales y archivo de datos |
| `src/interfaz` | Pantallas y panel |
| `tests` | Pruebas con un personaje inventado |

Las decisiones están en [docs/decisiones.md](docs/decisiones.md) y los cambios en [CHANGELOG.md](CHANGELOG.md).

**Nunca subas** capturas, personajes reales ni archivos `.build`: `.gitignore` ya los excluye. Guárdalos en `privado/`.

Los iconos son de Lorc, Delapouite y otros autores de [game-icons.net](https://game-icons.net), con licencia [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). La letra Cinzel usa la [OFL](src/interfaz/fuentes/OFL.txt).

Aún no se ha elegido licencia, así que de momento se reservan todos los derechos.
