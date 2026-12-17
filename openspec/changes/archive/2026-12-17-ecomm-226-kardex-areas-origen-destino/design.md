## Context

El Kardex lee `stock_movement` con sus notas de Bodega (`warehouse_movement_note.operation`). Los saldos se calculan con ventanas por variante y ubicación (ECOMM-129 y ECOMM-188).

## Decisions

- **Clave del tipo.** La operación de la nota o, sin nota, el tipo de Vendure. `kardex-movements.ts` (sin servicios ni base de datos) tiene el catálogo, el área de cada tipo y la regla de origen y destino. El servidor genera con él la expresión SQL del área para filtrar y contar.
- **Número de movimiento.** `ROW_NUMBER()` por fecha e id sobre los movimientos de las ubicaciones del almacén. Los movimientos no se borran, así que el número no cambia.
- **Conteos y página en una consulta.** La base filtrada se materializa una vez; de ella salen la página, el total del área y los conteos por área. Una pestaña sin filas conserva los conteos.
- **Origen y destino solo para la página.** El pedido sale de la línea; la otra percha de un traslado, del movimiento opuesto con la misma variante y la misma fecha (misma transacción); la orden de ingreso, del par recibido o del ingreso de esa transacción.
- **Tabla configurable.** `kardex-table.ts` tiene las reglas de columnas, fijas, páginas y desplazamientos. Las fijas se miden en la pantalla para quedar una junto a otra.

## Risks / Trade-offs

- Las pestañas suman menos que «General»: los movimientos internos solo están ahí. La guía de tipos lo explica.
- Un ingreso anterior a los QR no tiene orden: su origen dice «Taller».
