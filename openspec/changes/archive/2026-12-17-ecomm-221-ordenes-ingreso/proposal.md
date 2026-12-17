## Why

- «Pares sin percha» mezcla en una lista lo que entró en momentos distintos.
- Ofrece ubicar cajas que todavía no tienen etiqueta.
- Etiquetas tiene su propia elección de producto, aparte de Bodega.

## What Changes

- Cada guardado de «Gestionar variantes» o del ingreso del taller es una orden de ingreso, con número.
- El panel lista las órdenes: se etiqueta una, varias juntas, o se unifican las elegidas.
- Estado nuevo «Etiquetado»: la orden lo recibe al generar las etiquetas de todos sus pares. Solo entonces ofrece «Ubicar en perchas».
- Después de un ingreso, el botón abre su orden.
- Etiquetas recibe las cajas solo desde Bodega. Sin cajas, muestra dónde elegirlas.
- «Ingresos con QR» muestra las órdenes y llega hasta la más antigua, para reimprimir.

## Impact

- Capacidades: `warehouse-operations` y `label-design-printing`.
- Código: `plugins/warehouse`, `plugins/labeling`, `plugins/footwear-catalog`.
- Admin API: `orderKey` al recibir, `orderId` en el resultado, `orderNumber` en los ingresos y `take` en `warehouseReceipts`.
- Migración `1791781600000-group-warehouse-receipts-by-order`: asigna una orden a los ingresos anteriores. No toca pares, stock ni códigos.
