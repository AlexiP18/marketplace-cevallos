---
type: minor
areas:
  - catalog
  - shopping
---

## Intent

ECOMM-225: la ficha del producto no deja pedir más pares de los que quedan de la combinación elegida, descontando los que el comprador ya tiene en su carrito. La descripción tiene una altura máxima y se desplaza dentro de su área.

## Invariants

- El servidor sigue validando las existencias al agregar al carrito; el contador solo evita pedir de más.
- Sin dato de pares vendibles (consulta en vivo fallida), el contador vuelve al tope de 99.
- Un comprador sin sesión ve el mismo tope, sin descontar carrito.

## Integration guidance

- `GetProductStockQuery` pide `saleableQuantity`, campo propio de la Shop API (`ProductVariant.saleableQuantity`, de 0 a 99). Se declara con `parse` porque el esquema de ejemplo no lo tiene.
- `withLiveStock` agrega `saleableQuantity` a cada variante; una variante que ya no está queda en 0.
- `features/products/order-quantity.ts` tiene la regla (`orderLimit`, `clampQuantity`, `quantityInCart`).
- `addToCart` devuelve `{success: true, limited: n}` cuando Vendure agregó solo los pares que quedaban (`InsufficientStockError.quantityAvailable`).
- Textos nuevos en `Product`: `descriptionLabel`, `fewLeft`, `maxReached`, `cartHasAll`, `allInCart`, `limitedTitle` y `limitedDescription`. `Errors.insufficientStock` ya no culpa a otro comprador.
- `ProductDescription` (`features/products/components/product-description.tsx`) reemplaza el bloque de la descripción.

## Verification

- Pruebas `tests/products/order-quantity-ecomm225.test.mjs`, tipos, ESLint y `npm run upgrade:validate`.
- En el navegador: una combinación con un par no deja subir a 2; con ese par en el carrito, «Agregar al carrito» queda bloqueado; una descripción larga se desplaza dentro de su área.
