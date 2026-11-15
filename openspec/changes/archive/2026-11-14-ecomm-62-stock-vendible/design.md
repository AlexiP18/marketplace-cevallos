## Bloqueo del ajuste nativo
`WarehouseStockSubscriber` rechazaba un movimiento `ADJUSTMENT` fuera de Bodega solo si existía una percha en algún canal de la variante. Ahora lo rechaza si la variante pertenece al canal de un perfil de vendedor (`seller_profile`), con o sin perchas. Las operaciones de Bodega marcan el contexto (`warehouseStockWrite`) y siguen permitidas. Las variantes que solo están en el canal por defecto (sin taller) no cambian.

## Visibilidad
- Matriz de variantes: consulta las perchas activas del canal (`warehouseShelves`) y separa `stockLevels` en percha y sin ubicar. Si la consulta de perchas falla, muestra el total como antes.
- Bodega → Recepción y perchas: aviso con los pares sin ubicar (lista `warehouseUnlocatedStock` existente) y, sin perchas, aviso de crear la primera.

## Datos locales
Con la API de administración, como superadministrador en el canal de cada taller: crear `P-A01` en Taller Artesanal (Wonderland ya la tiene) y ejecutar `placeWarehouseStock` por cada fila de `warehouseUnlocatedStock`. Cada traslado deja `TRASLADO_SALIDA` y `TRASLADO_ENTRADA` en el kardex con el actor.

## Riesgos
Un taller acostumbrado a editar stock desde el producto verá el rechazo con la indicación de usar Bodega. Producción conserva 130 pares sin ubicar hasta que cada taller los ubique o se autorice hacerlo.
