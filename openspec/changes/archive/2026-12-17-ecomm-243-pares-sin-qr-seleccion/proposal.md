## Why

En «Recepción y perchas», pestaña «Ingresos con QR», la tabla «Pares sin QR» solo da QR fila por fila, y cada fila deja su propio aviso para imprimir. Con muchas perchas por contar, el bodeguero repite el mismo paso por cada variante e imprime las etiquetas de cada orden por separado. La tabla tampoco tiene filtros ni páginas.

## What Changes

- Casilla por fila con «Dar QR» y casilla para todas las filas de la página; enlace para elegir todas las del filtro.
- «Dar QR a N filas» crea una orden de serialización por fila, una tras otra, cada una con su clave para que reintentar no cree pares dos veces. Las filas que fallan siguen elegidas.
- Un aviso con «Imprimir etiquetas» para todas las órdenes creadas: un PDF por producto con todas sus órdenes, como en «Ingresos con QR».
- Filtros: texto (SKU, producto, atributos, percha), percha y estado (pares sin QR o QR de más).
- Filas por página (10, 25, 50 o 100, recordadas en el navegador) y páginas.
- `WarehouseSerializationRow` devuelve la ficha del producto (`product`), para filtrar y agrupar las etiquetas.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `warehouse-operations`: selección de varias filas, impresión conjunta, filtros y páginas en «Pares sin QR».

## Impact

- Servidor: `warehouse.graphql.ts`, `warehouse.service.ts` (`pendingSerialization` adjunta la ficha del producto). Sin migraciones.
- Dashboard: `serialization-card.tsx` y `serialization-table.ts` nuevos; `pair-operations.tsx` deja la tarjeta anterior; `receipts-view.tsx` y `warehouse-queries.ts`.
- Etiquetas no cambia: sigue imprimiendo un producto por PDF.
