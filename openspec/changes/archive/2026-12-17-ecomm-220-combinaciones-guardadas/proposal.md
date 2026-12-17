## Why

- La elección de combinaciones de «Gestionar variantes» se pierde al salir de la página.
- Se pueden eliminar variantes con pares en el almacén, y sus cajas quedan sin variante.
- La tabla del resumen no dice cuántos pares ya ingresaron y esperan una percha.

## What Changes

- La elección se guarda por producto la primera vez, en cada edición y al quitar filas. Sin cambios, no se vuelve a guardar.
- Una combinación con pares ingresados, en stock o reservados no se puede quitar: lleva un candado en la tabla y en «Elegir combinaciones», y el servidor rechaza su eliminación.
- Cada filtro lleva un icono y los textos de «Combinaciones y stock» ocupan toda la fila.
- El resumen suma la columna «Ingresado».
- Después de un ingreso, un botón lleva a «Recepción y perchas», en lugar del enlace a Etiquetas.

## Impact

- Capacidad: `footwear-variants-inventory`.
- Código: `plugins/footwear-catalog` y `plugins/shared` (tabla de variantes).
- Admin API: `footwearCombinationChoice` y `saveFootwearCombinationChoice`.
- Migración `1791781500000-add-footwear-combination-choice`: crea una tabla; no toca datos.
