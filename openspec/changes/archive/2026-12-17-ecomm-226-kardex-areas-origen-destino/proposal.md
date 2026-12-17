## Why

- El Kardex mostraba todos los movimientos en una sola lista, sin separar lo que entra, lo que sale y lo que se corrige.
- No había un número de movimiento para citar en una revisión ni una lista de los tipos que existen.
- El tipo mostraba la operación con su código interno («TRASLADO_SALIDA», «RESERVA_TEMPORAL»), sin decir de dónde a dónde iban los pares.
- La tabla tenía columnas fijas de diseño, 30 filas por página y solo «Anterior» y «Siguiente».

## What Changes

- Pestañas «General», «Entradas», «Salidas» y «Ajustes», cada una con su cuenta. Los traslados y las reservas no cambian el total del almacén: se ven en «General».
- Cada movimiento tiene un número de secuencia en el almacén, por fecha.
- Un catálogo de 15 tipos de movimiento con su nombre, su área y su descripción. Se muestra en una guía plegable y alimenta el filtro «Tipo de movimiento».
- Columnas «Origen» y «Destino»: taller y orden de ingreso, percha, recepción, pedido reservado, cliente o baja. Los traslados muestran la otra percha.
- Se eligen las columnas visibles y hasta dos fijas, y 10, 25, 50 o 100 filas por página. La paginación tiene primera y última página y dice «Página n de m». Lo elegido se recuerda en el navegador.

## Impact

- Capacidad: `warehouse-operations`.
- Código: `plugins/warehouse` (servicio y vista del Kardex, `kardex-movements.ts` compartido).
- Admin API: `WarehouseKardexEntry` agrega `sequence`, `kind`, `area`, `origin` y `destination`; `WarehouseKardex` agrega `areaCounts`; `WarehouseKardexFilter` agrega `kind` y `area`. `locationCode` de una ubicación sin percha pasa a su nombre corto. Sin migración.
