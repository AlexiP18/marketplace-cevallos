## Why
ECOMM-169: https://linear.app/joel-penaloza/issue/ECOMM-169

- **Alistamiento:**
  - el modal «Escanear pares» solo mostraba la cámara: el bodeguero no veía qué zapatos le faltaban;
  - las tarjetas y la tabla del detalle mostraban nombres sin foto.
- **Pagos y despacho:** «Aprobar pago», «Rechazar y retener reserva» y «Rechazar y liberar reserva» no cabían en una fila (`md:grid-cols-3` dentro de un bloque angosto), y el texto se salía de los botones.
- La lista del pedido terminaba en un «Mira» sin completar; no se implementó nada por esa línea.

## What Changes
- **Servidor:**
  - nuevo campo `WarehousePickLine.featuredAsset: Asset`, con la foto de la variante o, si no tiene, la del producto;
  - `WarehouseService.orders` une las fotos en la misma consulta.
- **Dashboard (`ShoeThumb`):** foto con su respaldo. Sin foto, o si no carga, muestra un icono.
  - **Tarjetas:** hasta tres fotos por pedido.
  - **Tabla del detalle:** la foto en la columna «Producto».
  - **Modal «Escanear pares»:** la cámara y, al lado, «Zapatos por escanear», con la foto, el producto, la variante, el SKU, la percha pendiente, el avance y la percha fijada.
- **Pagos y despacho:**
  - los botones van en columna cuando el bloque es angosto y en tres columnas desde 46 rem (container query);
  - el texto salta de línea dentro del botón.

## Impact
- **Contratos:** campo aditivo en la Admin API (`featuredAsset` en `WarehousePickLine`).
- **Sin migraciones.**
