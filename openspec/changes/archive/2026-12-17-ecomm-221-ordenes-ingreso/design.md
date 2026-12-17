## Context

Cada celda de la tabla registra un ingreso aparte. `warehouse_receipt.groupId` ya reunía los ingresos unidos a mano.

## Goals / Non-Goals

- Meta: trabajar por lo que entró junto y ver qué falta etiquetar.
- Fuera de alcance: confirmar que la etiqueta se pegó en la caja.

## Decisions

- **La orden es `groupId`, sin tabla nueva.** `groupName` queda solo para las unificadas a mano. La restricción de la base pasa a pedir orden cuando hay nombre, y no al revés.
- **El navegador envía una clave por guardado** y el servidor la convierte en el identificador de la orden junto con el almacén: una clave repetida en otro almacén da otra orden. Si el guardado se corta, lo que falta sigue en la misma.
- **El número es el del primer ingreso.** No cambia al ubicar o rechazar una parte. Los números no son consecutivos dentro de un almacén.
- **«Etiquetado» se calcula** con la fecha de impresión de cada código, que ya existía. No hay un estado que pueda quedar desfasado.
- **Se unifican órdenes enteras.** Rechazar y generar etiquetas sí aceptan variantes sueltas.
- **Los ingresos anteriores se agrupan en la migración** por almacén, persona, tipo y motivo, con no más de 15 segundos entre uno y el siguiente.

## Risks / Trade-offs

- Abrir la vista previa del PDF ya cuenta como etiqueta generada, igual que antes.
- El servidor conserva la impresión por variante (`pairPrint`, `labelPairStock`), que el dashboard dejó de usar.
