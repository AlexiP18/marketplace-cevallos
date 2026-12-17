## Why

Un producto con stock inicial cargado en «Gestionar variantes» entra en recepción y no se vende hasta tener percha, pero en «Recepción y perchas» solo se veía el total: no qué productos faltaban, ni cómo descartar un ingreso equivocado o reunir varios para imprimir y ubicar. Al escanear cajas, además, no se veía de qué producto era cada una. «Gestionar variantes» tardaba en abrir con muchas variantes.

## What Changes

- «Perchas y ubicaciones» lista los pares sin percha con la ficha de su producto. Desde ahí se eligen para imprimir sus etiquetas, ubicarlos, unirlos en un solo ingreso o rechazarlos.
- Cada caja leída muestra un aviso con la ficha del producto.
- En el detalle de la percha, el escaneo va a la izquierda y los productos a la derecha, con sus características. La columna «Posición» solo aparece al ver toda la percha.
- «Ubicar cajas escaneando» y «Existencias ubicadas» pasan de pestañas a modales de «Perchas y ubicaciones».
- Etiquetas imprime en un PDF varios ingresos de la misma variante y, si se pide, solo las cajas sin percha.
- «Gestionar variantes» lee los datos de la tabla en una sola consulta.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `warehouse-operations`: pares sin percha, avisos de escaneo, modales y detalle de la percha.
- `label-design-printing`: varios ingresos de una variante y solo cajas sin percha.
- `footwear-catalog`: carga de «Gestionar variantes» con muchas variantes.

## Impact

- Migración `1791781200000`: `warehouse_receipt` gana `groupId` y `groupName`, opcionales.
- Admin API: `warehousePendingReception`, `rejectWarehousePending` (solo Administrador), `mergeWarehouseReceipts` y `footwearVariantGrid`.
- Depende de ECOMM-211.
