# Datos del juego

`npm run datos` genera lo que falte en `src/datos/`. Nada de esto se sube al repositorio: el código de las fuentes es MIT, pero los datos son de Grinding Gear Games.

| Archivo | Contenido | Fuente | Versión |
|---|---|---|---|
| `catalogo.json` | Bases, prefijos, sufijos, rangos, grados, zonas y textos en español | [repoe-fork/poe2](https://github.com/repoe-fork/poe2) (MIT) | 1.0.1, commit fijo y SHA-256 |
| `catalogo.json` | Objetos únicos, su origen y el daño elemental de las bases | [Path of Building PoE2](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2) (MIT) | 1.0.1, commit fijo y SHA-256 |
| `catalogo.json` | Ruta de la imagen de cada objeto y gema, y número de cada afijo en el mercado | Las dos anteriores | 1.0.1. Solo la ruta: la imagen no se sube |
| `habilidades.json` | Multiplicador de daño, velocidad y reglas con dos armas de los ataques de daga | [Path of Building PoE2](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2) (MIT) | 1.0.1, commit fijo y SHA-256 |
| `precios.json` | Precio y variación reciente de únicos, divisas, runas, gemas y fragmentos | [API de economía de poe.ninja](https://poe.ninja/docs/api) | Se guarda la hora de la descarga |
| `recomendados.json` | Piezas que recomiendan guías públicas para esta build, resumidas a mano | Cada pieza lleva su enlace | Fecha de consulta y de publicación. Este sí está en el repositorio |

Para pasar a otro parche, cambia los commits, las sumas y la versión en `scripts/catalogo.mjs`.

## Actualización diaria

`.github/workflows/precios.yml`, en `main`, se ejecuta cada día a las 6:17 UTC y guarda `precios.json` en la rama [`datos`](https://github.com/JorgeRamirezPerez/PoE2ProgressionTool/tree/datos). Esa rama lleva también `recomendados.json`, que se revisa a mano. Si la descarga falla, queda el archivo del día anterior con su fecha. `precios.mjs` es copia de `scripts/precios.mjs`: si cambias uno, cambia el otro.

## Imágenes

El arte es de Grinding Gear Games y no se sube a este repositorio. `arte` es la ruta de la imagen en el juego, y `urlImagen` la convierte en su dirección en `https://repoe-fork.github.io/poe2/`, la [exportación de RePoE](https://github.com/repoe-fork/repoe-fork.github.io) para autores de herramientas. El servidor de GGG (`web.poecdn.com`) solo da estas imágenes con direcciones firmadas, así que no sirve. El 2027-01-02 se probó una de cada doce imágenes (166 de 1981) y estaban todas.

## Mercado

GGG no ofrece una API del mercado y prohíbe usar las direcciones internas de su web. La app no lo consulta: `enlaceMercado` crea un enlace con la búsqueda dentro (JSON comprimido con gzip en base64url, como hace la propia web) y lo abre el navegador del jugador.

`comoEste` busca piezas parecidas a una copiada: su base y cada propiedad con al menos el 85 % de su valor, sin runas ni implícitos. Hasta tres propiedades se piden todas; con más, el 60 % y nunca menos de tres. `ancha` es la misma búsqueda con cualquier base de su tipo.

`valorDe` da el precio y la tendencia de lo que publica poe.ninja. Es su estimación, no la oferta más barata. Su documentación no dice cuántos días abarca la tendencia.

## Qué no se sabe

- **Precio de objetos raros.** No hay ninguna fuente publicada. La API oficial de GGG solo cubre el intercambio de divisas, y sus normas prohíben usar las direcciones internas del mercado. poeprices.info, el estimador que usaban otras herramientas, ya no existe.
- **Probabilidad de cada afijo.** En la fuente todos los pesos valen 1. La dificultad de las alternativas es una regla de la app: cuántos afijos pide la pieza y de qué grado.
- **Dónde cae cada único.** Solo consta para los que suelta un jefe concreto. En el resto la app dice «desconocido».

- **Qué llevan otros jugadores.** poe.ninja lo enseña en su web, pero [no permite](https://poe.ninja/docs/api) que otras aplicaciones lean sus builds. Tampoco se copian guías de forma automática: las condiciones de Mobalytics lo prohíben.

## Cómo se calculan las alternativas

- Se usan los afijos que admite la base y que pueden salir a tu nivel, con la tirada media, sin calidad ni runas.
- Se añaden vida y las resistencias elementales que tengas por debajo del objetivo, porque la guía casi no las menciona.
- Un único es fácil hasta 5 exaltados, medio hasta 100 y difícil por encima; el precio es el de su base exacta.
- Solo aparecen piezas que puedes llevar ya y que mejoran algo. La base blanca para fabricar es la excepción, y lo dice.
- El nivel de zona es orientativo: el objeto puede traer un afijo cuando su nivel de objeto llega al del afijo.
