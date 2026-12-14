## Context

La elección vivía en el estado de la página. Eliminar variantes usa la mutación de Vendure, que no mira el stock.

## Goals / Non-Goals

- Meta: la tabla se abre como quedó y ninguna caja pierde su variante.
- Fuera de alcance: quitar variantes agotadas con historial de ventas, que sigue permitido.

## Decisions

- **Tabla propia en lugar de un campo del producto.** Guardar un campo del producto revisa los datos obligatorios de la ficha y afecta a todos los canales.
- **`null` es «todas».** Quien maneja todas las opciones no vuelve a elegir cuando agrega un color a la ficha.
- **El bloqueo se aplica en el evento de la variante.** Vale para todas las pantallas y corre en la misma transacción. Eliminar el producto entero sigue permitido: es otra decisión, con su propia confirmación.
- **«Con pares» incluye las reservas.** Un pedido pendiente también necesita la variante.
- **«Ingresado» cuenta los pares fuera de una percha.** Es la misma cifra que la tabla muestra como «sin ubicar»; incluye los pares aislados en cuarentena.

## Risks / Trade-offs

- Si dos personas editan la elección a la vez, queda la última.
