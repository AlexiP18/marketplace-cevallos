## Context

`PairPlacementCard` (ECOMM-200 y 205) reunía la elección de percha y posición con la lectura de cajas. El detalle de la percha (ECOMM-209) ya tiene la posición elegida en su diagrama.

## Goals / Non-Goals

- Meta: ubicar cajas sin salir del detalle de la percha.
- Fuera de alcance: cambiar las reglas de ubicación del servidor o quitar la pestaña «Ubicar cajas escaneando».

## Decisions

- **Un solo lector.** La lectura, la cámara, el error y las últimas lecturas pasan a `PairScanner`, que recibe el destino. Lo usan la pestaña y el detalle.
- **Lecturas en cola.** Antes, una caja leída mientras se guardaba la anterior se perdía. Ahora espera su turno con el destino que tenía al leerse.
- **La cámara se cierra al cambiar de destino.** Si siguiera abierta frente a la última caja, la leería otra vez y la movería al lugar nuevo.
- **El campo recibe el foco solo con puntero fino.** En el celular, el foco abriría el teclado sobre el diagrama.

## Risks / Trade-offs

- Con la cámara hay que volver a abrirla en cada cuadro. Es preferible a mover una caja sin querer.
