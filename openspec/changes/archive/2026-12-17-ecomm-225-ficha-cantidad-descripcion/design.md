## Context

La ficha se guarda en caché por horas, y ECOMM-171 agregó una consulta en vivo de `stockLevel`. `stockLevel` es una etiqueta (`IN_STOCK`, `LOW_STOCK`, `OUT_OF_STOCK`), no un número.

## Decisions

- **Número de Vendure.** `saleableQuantity` usa `ProductVariantService.getSaleableStockLevel`, la misma cuenta que valida `addItemToOrder` y que filtra por perchas activas (`WarehouseStockLocationStrategy`). Se limita a 0..99: 99 es el tope del contador, y también el valor sin control de inventario.
- **Carrito en el navegador.** La ficha en caché no conoce al comprador. Lo que ya tiene en el carrito sale de la consulta `catalog-cart` que la tienda ya usa, y se resta en el cliente.
- **Agregado parcial.** `InsufficientStockError.quantityAvailable` mayor que 0 quiere decir que Vendure agregó esos pares. `addToCart` lo devuelve como éxito con `limited`.
- **Campo propio en la tienda.** El esquema tipado de la tienda es el de ejemplo de Vendure, sin campos propios. La consulta en vivo se declara con `parse` y su tipo, como `catalogCart`.

## Risks / Trade-offs

- La ficha publica cuántos pares quedan, hasta 99. El catálogo ya publicaba `stockAvailable`.
- Entre abrir la ficha y agregar, otro comprador puede reservar pares. El servidor sigue validando y el aviso dice cuántos se agregaron.
