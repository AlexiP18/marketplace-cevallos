## Why
ECOMM-171: https://linear.app/joel-penaloza/issue/ECOMM-171

La ficha ofrecía «Bailarina Chic» rosa 37 y al agregarla salía «No items were added to the order due to insufficient stock». La Shop API la daba agotada, pero la ficha guardaba el producto, con su disponibilidad, en caché por horas.

## What Changes
- **Ficha:** consulta `stockLevel` de cada variante sin caché (`GetProductStockQuery`) y lo combina con el producto en caché (`withLiveStock`).
- **Error de stock:** `INSUFFICIENT_STOCK_ERROR` se explica en el idioma de la tienda y la ficha se recarga.

## Impact
- **Contratos:** sin cambios en el servidor.
- **Sin migraciones.**
