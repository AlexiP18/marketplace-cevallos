## Why

El trabajo físico es registrar el ingreso, imprimir las etiquetas, pegarlas y escanear cada caja en su nivel y columna. Los formularios de ingreso dejaban elegir una percha, y con ella los pares salían a la venta sin etiqueta y sin posición. Además, la variante se elegía de una lista de SKU difícil de leer, y en el detalle de la percha cada caja leída se guardaba al instante y se acumulaba en una lista larga.

## What Changes

- **BREAKING**: `WarehouseReceiveInput` ya no acepta `shelfId`. Todo ingreso entra a recepción; la percha elegida se guarda como destino.
- La variante se elige desde su producto: color, capellada, suela y número, solo con lo que existe en él.
- Al registrar un ingreso se muestran los dos pasos que faltan, y el lector se abre con la percha de destino puesta.
- Aviso antes de registrar un ingreso que repite variante y cantidad de otro de las últimas 24 horas.
- Las cajas leídas esperan en una lista hasta pulsar «Guardar», y al salir sin guardar se pregunta. Bajo el lector queda solo la última lectura.
- En el detalle de la percha, el escaneo va debajo de sus datos y la tabla de productos tiene filtros.
- La pestaña «Registrar movimiento físico» pasa a llamarse «Reponer o ajustar stock».
- La ficha de la variante enlaza a Bodega en lugar del bloque de stock de Vendure, cuyos cambios rechaza el servidor.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `warehouse-operations`: recepción, elección de variante, guardado de cajas, detalle de la percha y pestañas.
- `footwear-variants-inventory`: ingreso desde «Gestionar variantes» y stock en la ficha de la variante.

## Impact

- Migración `1791781300000`: `warehouse_receipt` gana `destinationShelfId`, opcional.
- Admin API: `warehouseSimilarReceipts`; `warehouseScanLookup` devuelve además la ficha, la posición y si la caja se puede ubicar.
- Una carga inicial grande exige escanear cada caja antes de vender.
- Depende de ECOMM-212.
