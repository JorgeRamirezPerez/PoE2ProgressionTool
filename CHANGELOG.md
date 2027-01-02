# Cambios

Formato de [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y [versionado semántico](https://semver.org/lang/es/).

## [Sin publicar]

## 0.14.1 - 2027-01-02

### Cambiado

- Todo se llama POETA: la carpeta de datos pasa de `Vigia` a `POETA` la primera vez que se abre, con lo que hubiera dentro. Los archivos antiguos se siguen pudiendo abrir.

### Eliminado

- Cálculos del prototipo que ninguna pantalla usaba (precio medio de una lista pegada, beneficio por hora y niveles de cambio) y estilos sin uso.

## 0.14.0 - 2027-01-02

### Añadido

- Una sola tecla con el ratón encima del objeto: F6 dice si te sirve, F7 lo busca en el mercado y F5 lo guarda en el alijo de la app. Pide un permiso nuevo, porque la app envía un Ctrl+Alt+C al juego.
- Alijo editable: añadir a mano, cambiar, mover de pestaña, apuntar ventas y repasar una pestaña para ver qué falta.
- Deshacer y rehacer, con la lista de movimientos.
- Runas y huecos sobre las piezas.
- Valor aproximado y tendencia de los objetos con precio publicado.
- «Mis números» explica qué da cada estadística, quién la usa y si la busca la guía. Las fichas marcan las propiedades que busca la build.

### Cambiado

- Teclas: F7 mercado, F8 lo siguiente, F9 quita todo, F10 mueve los paneles y Mayús+F7 abre el mercado. La misma tecla quita lo que enseña.
- El mercado busca objetos parecidos, con su base y sus propiedades. Antes buscaba solo el tipo.
- Lo que lees con F6 sale también en «Probar».

## 0.13.0 - 2027-01-02

### Añadido

- Dos paneles sobre el juego, cada uno con su tecla: el objeto que lees (F7) y lo siguiente que te conviene (F10).
- Tecla para el mercado (F9): enseña la búsqueda del objeto copiado y, con otra pulsación, la abre en el navegador.
- Árbol: ver solo tus puntos, resaltar los que se salen de la build y proteger tus puntos de clics sin querer.
- El daño cuenta Brutality I y II y enseña lo que pone cada soporte que conoce.
- Aviso para reiniciar si el programa cambia mientras está abierto.

### Cambiado

- Nombres de objetos, propiedades y pasivas en inglés, como en el juego. El español va al lado donde ayuda.
- El panel del objeto se queda hasta que lo quitas. Antes se iba a los pocos segundos.
- Las instrucciones dicen Ctrl+Alt+C, que copia también los grados.
- Las pasivas de un perfil nuevo se ponen solas, una vez.

### Corregido

- Los objetos seguían con sus recortes después de permitir las imágenes, y los mágicos no encontraban la suya.
- F7 a veces enseñaba lo siguiente en vez de quitar el objeto.
- Las teclas no respondían con Ctrl o Alt aún apretados después de copiar.
- Mover el panel dependía de una función de Windows que podía no responder.

## 0.12.0 - 2027-01-02

### Añadido

- Filtro de botín: parte del filtro de NeverSink que sigues en el juego, resalta lo raro de tu build, atenúa las armas raras que no usas y oculta lo blanco y azul que no te sirve.
- La app apunta si cada objeto leído te sirve. Con tres distintos del mismo tipo descartados, propone quitarlo del medio y tú decides.
- Avisa si el filtro se ha quedado viejo, por un cambio tuyo o de NeverSink.

### Cambiado

- Por debajo de 1010 px de ancho, el menú enseña solo el emblema y no el nombre.

## 0.11.0 - 2027-01-02

### Añadido

- Panel de permisos al abrir: explica a qué accede la app, para qué, y no hace nada hasta que lo aceptas.
- Apartado de privacidad en Ajustes para cambiar cada permiso cuando quieras.
- Tu nivel y tu zona se siguen mientras juegas, leyendo el registro del juego.

### Cambiado

- Leer lo copiado y bajar precios o imágenes necesitan ahora tu permiso.

## 0.10.0 - 2027-01-02

### Añadido

- Buscador de objetos: todos los únicos y bases del juego, por nombre, propiedad, tipo y nivel, con su ficha, su letra y lo que ganarías.
- En una base eliges qué propiedades quieres y con qué grado, y el mercado oficial se abre con esa búsqueda.
- Imágenes originales de objetos, habilidades y soportes, bajadas al usarlas y guardadas en tu ordenador. Se apagan en Ajustes.

### Cambiado

- Los botones del mercado abren la búsqueda de esa pieza, no la página vacía.
- Nombres más cortos en el menú.

## 0.9.2 - 2027-01-02

### Cambiado

- Mi personaje ya no repite los cálculos de los próximos niveles cada vez que vuelves a la pantalla.

### Corregido

- Las letras de tu alijo se recalculan cuando llegan los precios y las recomendaciones del día.

### Eliminado

- Estilos, funciones e imágenes que quedaban de versiones anteriores.

## 0.9.1 - 2027-01-02

### Cambiado

- Más iconos pintados en lugar de los planos: pasivas, críticos, emboscada, alijo, requisitos y avisos.

### Corregido

- Letras de tier cortadas en «Lo mejor que ya tienes guardado» y huecos vacíos en la vista avanzada.

## 0.9.0 - 2027-01-02

### Cambiado

- La app pasa a llamarse POETA, Path of Exile Tool Analysis. La carpeta de datos no cambia, así que nada de lo guardado se pierde.
- Aspecto nuevo en todas las pantallas: biblioteca en sombras, marcos y botones labrados, letras de tier en relieve e iconos pintados.
- Mi personaje en tres columnas: tu equipo, el inventario como en el juego y la pieza elegida.
- El selector de etapa de la guía está en la cabecera de las pantallas que lo usan.

## 0.8.0 - 2027-01-02

### Añadido

- Diseño nuevo de «Mi alijo»: objetos por tipo, de mejor a peor, con filtros por pestaña y el elegido al lado.
- Lo mejor que ya tienes guardado, para aguantar y para pegar más, con las piezas medidas juntas.
- Abrir un objeto del alijo en el editor.

### Corregido

- Una pieza escrita a mano para comparar ya no sale como si la tuvieras.

## 0.7.0 - 2027-01-02

### Añadido

- Editor de piezas nuevo: copiar del juego, coger del alijo o hacerla a mano, con la letra y el resultado al lado.
- Barra de tirada y grado en cada propiedad, con lo que suma de daño y aguante.
- Sugerencias para los huecos libres, primero lo que pide la guía.
- Guardar una pieza inventada para compararla.
- Daño detallado: cómo crece cada golpe, lo que pone cada pieza y pasiva, y botones para vida llena, emboscada y otros momentos.

### Cambiado

- Colores, fuentes y marcos en `src/interfaz/tema.css`, y el nombre en `src/marca.ts`, para poder cambiarlos por tema.

## 0.6.0 - 2027-01-02

### Añadido

- Diseño nuevo de «Mi personaje», con vista sencilla y avanzada.
- Los pasos de cada hueco: lo que ya tienes, qué llevar mientras tanto y el BIS.
- Lista de tiers con filtros para farmear, comprar o ver tu alijo.
- Tabla que compara tu pieza con cada paso.
- Próximo nivel en que cambia el BIS.

### Cambiado

- El BIS se busca entre las bases y los afijos posibles a tu nivel. Conserva lo que pide la guía y llena los huecos libres con lo que más suma.
- El menú pasa arriba. Letras y colores nuevos.

## 0.5.1 - 2027-01-02

### Añadido

- Precios y recomendaciones del día al abrir Vigía, con su fecha y un interruptor en Ajustes.
- Aviso si los precios tienen más de dos días.

## 0.5.0 - 2027-01-02

### Añadido

- Tiers por hueco: BIS, S, A, B, C y D, con tu pieza colocada entre las demás opciones de la build.
- BIS de tu nivel y una opción «mientras tanto» en cada hueco, también sin objetos guardados.
- Aviso cuando cambia el BIS por el nivel, la etapa o los datos.
- Recomendaciones de otras guías, con fuente, enlace y fecha.
- Aviso si una pieza deja a otra sin los atributos que pide.
- Más estadísticas: daño por tipo, vida y escudo juntos y lo que recibes de un golpe.
- Lectura de precios y recomendaciones más nuevos desde `perfil/datos`.

### Cambiado

- La letra puntúa la pieza frente al BIS de su hueco. Antes puntuaba el cambio y se entendía mal.
- «Cómo está tu equipo» sustituye a «Qué cambiar primero».
- El detalle enseña lo que cambia y pliega lo que queda igual.

### Corregido

- El crítico añadido por un arma única cuenta en su ficha.

## 0.4.0 - 2027-01-01

### Añadido

- «Qué cambiar primero»: cambios numerados en niveles S, A, B, C y D, con una regla visible y varios por nivel.
- Cada cambio explica por qué ayuda a esta build y con qué pasivas, piezas y habilidades se combina.
- Modo alijo: cada objeto copiado se guarda con una pulsación y se ordena por su nivel. Admite el nombre de la pestaña.
- El panel sobre el juego enseña el nivel del objeto copiado.
- Aguante contra golpes elementales: vida, escudo y resistencias en una sola cifra.

### Cambiado

- «Mi personaje» abre con lo principal. Un botón enseña todas las estadísticas.
- Cada opción enseña lo más importante. El detalle trae la tabla completa, antes y después.

### Corregido

- El daño elemental propio de un arma ya no impide calcular el DPS.
- Las armas de otro tipo ya no salen como opción.

## 0.3.0 - 2027-01-01

### Añadido

- Cada hueco del inventario se abre con opciones: primero la de la build, después lo que ya tienes y otras más fáciles de conseguir.
- Cada opción enseña lo que ganas en verde y lo que pierdes en rojo, con el DPS calculado.
- Base de datos del juego: bases, afijos con sus grados, objetos únicos y zonas.
- Zonas donde puede caer cada opción y precio de los objetos únicos, con su fecha.
- Cambiar una pieza pegando su texto o escribiéndola a mano, con base, calidad, afijos y grados.
- Pantalla «Mi daño»: armas, piezas, pasivas, crítico y velocidad, con lo que aporta cada propiedad y qué conviene subir.
- El perfil completa las pasivas y las mediciones que falten, sin pisar las anotadas.

### Cambiado

- Las mediciones recuerdan el equipo y las pasivas de ese momento.
- Las habilidades enseñan su icono si el perfil lo trae.

## 0.2.0 - 2027-01-01

- Pantalla «Mi personaje»: inventario con el reparto del juego, estadísticas, habilidades y objetos guardados.
- Aspecto nuevo en negro, gris y blanco, con naranja para acciones, verde para lo que va bien y morado para la guía.
- Iconos en todas las pantallas, ficha del objeto al pasar el cursor y barras frente a la guía.
- Carpeta `perfil` junto al programa: se abre con el personaje y la build ya cargados.
- El globo del árbol vuelve a salir junto al cursor.

## 0.1.0 - 2027-01-01

- Importa personajes, copias del prototipo y archivos `.build`.
- Compara equipo, gemas y árbol con la etapa de la guía.
- Ordena las mejoras y explica motivo, efecto, origen y momento.
- Prueba objetos copiados y guarda mediciones del juego.
- Panel sobre el juego con teclas configurables.
