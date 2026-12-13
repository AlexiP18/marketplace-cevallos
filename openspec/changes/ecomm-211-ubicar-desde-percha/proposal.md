## Why

El detalle de una percha muestra su diagrama, pero para poner una caja en uno de sus lugares había que cerrarlo, abrir la pestaña «Ubicar cajas escaneando» y volver a elegir percha, nivel y columna.

## What Changes

- Al elegir un cuadro en el detalle de la percha aparece «Ubicar cajas escaneando» para ese nivel y esa columna, con lector, teclado o cámara.
- La pestaña y el detalle usan el mismo lector. Las lecturas seguidas se envían en orden y cada una conserva el destino que tenía al leerse.
- La cámara sigue abierta entre cajas y se cierra al cambiar de destino.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `warehouse-operations`: ubicación de cajas desde el detalle de la percha.

## Impact

- Dashboard de Bodega. Sin cambios en el servidor, los permisos ni la base de datos: usa la mutación `placeWarehousePair`.
- Depende de ECOMM-209 y ECOMM-210.
