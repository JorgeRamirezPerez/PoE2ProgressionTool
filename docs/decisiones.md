# Decisiones

| Fecha | Decisión | Motivo |
|---|---|---|
| 2027-01-01 | Electron y TypeScript | Ventana transparente, teclas globales y el mismo lenguaje que el prototipo. El núcleo no depende de Electron, así que se puede cambiar |
| 2027-01-01 | Personaje, build y reglas en archivos separados | Permite otros personajes y builds sin tocar el código |
| 2027-01-01 | Árbol fijado a la exportación 1.0.1 de GGG y comprobado con SHA-256 | No mezclar parches. No se sube al repositorio porque GGG no indica licencia |
| 2027-01-01 | Las cifras de la guía son dirección, no mínimo | Parecen valores ideales |
| 2027-01-01 | Reglas propias de resistencias y vida | El archivo de la build casi no las menciona |
| 2027-01-01 | No se recomienda devolver pasivas | La app aún no conoce su coste |
| 2027-01-01 | Un dato desconocido se muestra como desconocido | No se inventan costes de gemas, daño de rotación ni precios |
| 2027-01-01 | Iconos de game-icons.net y no los del juego | El repositorio es público y el arte es de GGG. Las miniaturas reales van solo en la carpeta `perfil` de cada jugador |
| 2027-01-01 | Sin importar desde la cuenta por ahora | La API oficial ya devuelve personajes de PoE 2, pero GGG no acepta aplicaciones nuevas (consultado en pathofexile.com/developer/docs). No se usará la cookie de sesión |
| 2027-01-01 | Daño calculado con las reglas de Path of Building y contrastado con el juego | En cuatro habilidades de un personaje real el error fue del 1,4 % o menos. Lo que falta en las demás, quizá por los soportes, se enseña como diferencia sin identificar |
| 2027-01-01 | Los porcentajes de «qué aporta cada cosa» no se reparten hasta sumar 100 | Los efectos se multiplican: cada cifra es cuánto sube el daño esa fuente con todo lo demás puesto |
| 2027-01-01 | Sin DPS cuando una pieza trae un efecto de daño que la app no entiende | Es mejor no dar cifra que dar una falsa |

## Copiar con una tecla (0.14)

- Las [normas de GGG para programas de terceros](https://www.pathofexile.com/developer/docs) piden que cada macro la lance el usuario a mano, que tenga siempre la misma función, que haga una sola acción en el juego y que el portapapeles se lea una vez por pulsación.
- Por eso cada pulsación envía un solo Ctrl+Alt+C y lee una vez. Solo ocurre con Path of Exile 2 delante y con el permiso «Copiar el objeto por ti» aceptado. Ninguna otra tecla envía nada al juego.
- La app no abre el mercado del juego: sería otra acción. Mayús+F7 abre la búsqueda oficial en el navegador.
- F4 no se usa para guardar: con el Alt de la copia, el juego recibiría Alt+F4.
- Las llamadas a Windows van con [koffi](https://koffi.dev) (MIT), con la versión fijada.
- El juego no avisa de lo que vendes. Lo vendido se apunta a mano o repasando una pestaña.

## Sin verificar

- Que el panel se vea sobre PoE 2 sin quitarle el foco en Windows.
- Algunos textos en español del cliente: las líneas que no se reconozcan aparecen en el veredicto.
- Los nombres de las gemas se deducen de su identificador y pueden variar.
- El coste de espíritu y la penalización por acto vienen de guías de terceros, con enlace en `src/datos/reglas.json`.

## Teclas globales en Linux

La versión que se entrega es la de Windows, donde la prueba de humo pulsa de F5 a F10 de verdad.
En Linux la misma prueba pasa en Ubuntu 24.04 y falla en la imagen Ubuntu 26.04 de GitHub: la primera tecla global llega y las siguientes no, también con un gestor de ventanas. No se conoce la causa. Por eso la comprobación de Linux usa 24.04. Hay que resolverlo antes de ofrecer una versión para Linux.

## Tiers de cada pieza (0.5)

- La letra puntúa la pieza, no el cambio. En la 0.4 era al revés y una S junto a un anillo parecía decir que el anillo era bueno.
- Valor de una pieza: % de daño, más % de aguante, más hasta 10 por parecerse a la guía, todo frente al hueco vacío. En armas, frente a una daga sin daño propio.
- El BIS es la pieza de más valor que se puede llevar ya. Las demás se miden en % del BIS: S desde 85, A desde 65, B desde 45, C desde 25.
- El BIS raro se busca probando: conserva los afijos que pide la guía y llena los libres con los que más suman. En joyas también prueba otras bases. No recorre todas las mezclas: parte de los mejores sueltos y los cambia uno a uno.
- El daño elemental suelto no entra en esa búsqueda. Sube la cifra del golpe, pero no el veneno, que no se calcula, y llevaría a piezas que no son de la build.
- Un raro cuenta con una tirada media de los grados que pueden salir a ese nivel. Si la guía pide más de lo que da un afijo, se enseña como ideal y sin letra.
- El aguante es la vida y el escudo divididos entre la parte media que se recibe de fuego, hielo y rayo, con tope de 75 %.
- La dificultad y el precio se enseñan aparte y no cambian la letra.
- Cada hueco se mide con el resto del equipo actual. Si el BIS deja a otra pieza sin atributos, se avisa. «Mientras tanto» nunca propone una así.
- Lo que no se sabe calcular se marca con «?» y no resta. Un arma cuyo daño no se sabe calcular no lleva letra. La evasión no entra, porque depende del enemigo.
- En frascos y viales solo se compara la base con la de la guía.
- Los cortes son una regla de la app. Están en `src/nucleo/tiers.ts`.

## Mi alijo (0.8)

- Las piezas que se recomiendan a la vez se miden puestas juntas. Sumar cada una por su lado falla, porque el daño se multiplica y las resistencias tienen tope.
- Un conjunto nunca baja el daño ni el aguante, ni deja otra pieza sin atributos. Lo que no es el objetivo cuenta una décima parte.
- La búsqueda prueba cada hueco y todas las parejas de anillos, se queda con el mejor cambio y repite. No recorre todas las mezclas.
- Lo escrito a mano para comparar no cuenta como guardado.

## Editor, daño y tema (0.7)

- Lo que suma una propiedad es la diferencia entre la pieza entera y la misma pieza sin esa línea, medida como en los tiers.
- Las sugerencias para un hueco libre usan el mejor grado del nivel del objeto con tirada media. Primero va lo que pide la guía y al final el daño elemental, que no ayuda al veneno.
- Los soportes de las gemas no se calculan. La diferencia con lo medido en el juego se enseña como tal.
- El nombre visible sale de `src/marca.ts` y el aspecto de `src/interfaz/tema.css`. Desde la 0.14.1 los identificadores internos y la carpeta de datos también se llaman POETA: la app trae sola lo guardado en `Vigia` y sigue abriendo los archivos antiguos. Antes de cambiar `productName` hay que fijar la carpeta `userData`, o se perderían los datos guardados.

## Permisos y registro del juego (0.11)

- Cada acceso se explica y se acepta antes. Nada viene marcado. El proceso principal es quien se niega; la pantalla solo lo enseña. La lista está en `src/nucleo/permisos.ts` y un permiso nuevo se pregunta solo al abrir.
- El registro se lee cada dos segundos, sin escribir en él, y solo `Client.txt` o `LatestClient.txt`. GGG lo acepta si el jugador sabe para qué se usa.
- Se usa el registro de la última partida, no el antiguo, porque guarda personajes viejos que pueden llamarse igual.
- Solo valen las líneas que escribe el juego. El chat lleva el nombre de quien habla delante de los dos puntos y no puede fingirlas.
- El registro solo sube el nivel, nunca lo baja.

## Imágenes y buscador (0.10)

- El arte es de Grinding Gear Games. No va en el repositorio ni en el programa: cada ordenador baja de `repoe-fork.github.io` solo lo que enseña y lo guarda en `datos/imagenes`.
- Solo se pide una ruta que esté en el catálogo, desde el proceso principal, sin redirecciones ni credenciales, con 500 KB como máximo, cuatro a la vez, y se comprueba que sea webp. Si falla, queda la miniatura del perfil o el dibujo de la app.
- El mercado no tiene API pública para aplicaciones nuevas. La app escribe la búsqueda en el enlace y la abre el navegador; no lee resultados ni usa la sesión del jugador.
- De una pieza rara se piden hasta tres propiedades; con más, basta el 60 %, porque casi nadie vende la pieza exacta.

## Precios del día (0.5.1)

- GitHub baja los precios una vez al día y los deja en la rama `datos`. La app los recoge al abrirse, así no hace falta tener el ordenador encendido.
- Solo se piden dos direcciones fijas, desde el proceso principal, sin redirecciones, con 10 segundos de espera y 2 MB como máximo. Las ventanas siguen sin poder conectarse.
- El archivo se comprueba antes de usarlo y solo vale si es más nuevo. Si falla, se usa la última copia buena y, si no hay, la incluida.
- Con más de dos días se avisa de que los precios pueden haber cambiado.

## Alijo objeto a objeto (0.4)

La API oficial de alijos solo cubre PoE 1 y GGG no acepta aplicaciones nuevas (consultado el 1 de enero de 2027).
Por eso el modo alijo guarda un objeto por pulsación, con el texto que copia el propio juego. No hay lectura automática.

## Filtro de botín

- FilterBlade no admite filtros hechos fuera (consultado en filterblade.xyz/FAQ el 2 de enero de 2027) y sus condiciones no permiten reutilizar su código. El filtro de NeverSink es MIT, así que se parte de él y el archivo lleva su licencia.
- La base es la copia que el juego guarda en `OnlineFilters` al seguir a NeverSink. Lleva los precios al día; la de GitHub no.
- Las reglas de la app van justo antes de la sección `[[3600]] Leveling - Rules`. Lo que puede valer ya lo ha decidido NeverSink antes. Si esa sección no está, no se escribe nada.
- Antes de escribir se comparan los dos filtros con todo el equipo del catálogo. Si una regla de la app decide sobre algo que NeverSink no trata como equipo corriente de la campaña, tampoco se escribe.
- Solo actúa hasta zona 64. Lo raro se atenúa y nunca se oculta. Los únicos no entran en ninguna regla.
- Aprende de objetos distintos: tres descartes y ninguno útil. Solo propone; acepta el jugador.
- Sin verificar: que el juego siga actualizando la copia de NeverSink cuando el filtro elegido es el de la app. La pantalla enseña la fecha de la copia.
