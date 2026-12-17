## Context

`SerializationCard` listaba las existencias de cada percha sin QR propio. «Dar QR» llamaba a `serializeWarehouseStock` con una clave por fila y mostraba `ReceiptNotice` con el enlace a Etiquetas de esa orden. Etiquetas trabaja con un producto por hoja y acepta varios lotes de ese producto (`?lotes=`), hasta 200 lotes y 1000 etiquetas.

## Goals / Non-Goals

**Goals:** elegir varias filas, darles QR en una acción, imprimir juntas sus etiquetas, filtrar y paginar.

**Non-Goals:** un PDF con varios productos (Etiquetas elige un producto por hoja); una mutación de varias filas en el servidor.

## Decisions

- **Una solicitud por fila, en serie.** Reutiliza `serializeWarehouseStock` sin cambiarla: cada fila conserva su clave hasta un envío correcto, así un reintento no duplica pares. En serie, el bloqueo por variante y percha del servidor no compite consigo mismo. Alternativa descartada: una mutación por lote, que exigía otra transacción y otra regla de reintento.
- **Un PDF por producto.** `labelSheets` ya agrupa por producto y parte en hojas de 1000 etiquetas; las órdenes del mismo producto van juntas en `?lotes=`. Con varios productos, `LabelSheetsDialog` lista un enlace por PDF, igual que en «Ingresos con QR».
- **Filtros y páginas en el navegador.** La consulta ya devuelve todas las filas del almacén; filtrar en el servidor no reduce datos útiles. Las reglas están en `serialization-table.ts`, puro, con las páginas de `kardex-table.ts`.
- **Selección entre páginas.** La casilla del encabezado elige la página; un enlace elige todas las del filtro. El resumen dice cuántas elegidas quedan fuera del filtro.
- **Ficha del producto en la fila.** `productInfo.attach` (ya usado por recepciones y perchas) suma `product` a cada fila: es un campo nuevo y opcional del tipo GraphQL.

## Risks / Trade-offs

- Muchas filas elegidas hacen muchas solicitudes seguidas → el botón muestra «Dando QR n de N…» y las demás acciones esperan.
- Varios productos generan varios PDF → el aviso lo dice y ofrece la lista.
