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

## Sin verificar

- Que el panel se vea sobre PoE 2 sin quitarle el foco en Windows.
- Algunos textos en español del cliente: las líneas que no se reconozcan aparecen en el veredicto.
- Los nombres de las gemas se deducen de su identificador y pueden variar.
- El coste de espíritu y la penalización por acto vienen de guías de terceros, con enlace en `src/datos/reglas.json`.

## Teclas globales en Linux

La versión que se entrega es la de Windows, donde la prueba de humo pulsa F6 y F7 de verdad.
En Linux la misma prueba pasa en Ubuntu 24.04 y falla en la imagen Ubuntu 26.04 de GitHub: la primera tecla global llega y las siguientes no, también con un gestor de ventanas. No se conoce la causa. Por eso la comprobación de Linux usa 24.04. Hay que resolverlo antes de ofrecer una versión para Linux.
