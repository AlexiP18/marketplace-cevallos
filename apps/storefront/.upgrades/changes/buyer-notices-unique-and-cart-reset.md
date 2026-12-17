---
type: patch
areas:
  - account
  - catalog
---

## Intent

ECOMM-241: la campana de avisos, el modal de despacho y el de pago aprobado repetían cada taller, porque la lista de
pedidos del comprador también trae los pedidos de taller. La ficha del producto limpia las características después de
agregar al carrito.

## Invariants

- **Avisos:** un aviso por pedido de taller. Descartar uno quita solo ese.
- **Ficha:** la selección se limpia solo si se agregaron todos los pares pedidos; con menos pares disponibles, se
  queda.
- **Foco:** si «Agregar al carrito» tenía el foco, pasa al bloque de características (`data-product-options`).

## Integration guidance

- Una consulta nueva de `activeCustomer.orders` que use `marketplaceProgress` filtra con `type: {notEq: "Seller"}`.
- `uniqueByOrderCode(entries)` de `src/features/orders/shipment-rules.mjs` deja una entrada por pedido de taller.
- `clearSelection(mode)` de `product-info.tsx` acepta `'push'` (por defecto) o `'replace'`; desde un `onClick`, se
  llama con una función flecha para no pasarle el evento.
- El botón «Agregar al carrito» ya no se desactiva mientras agrega: usa `aria-busy` y la función ignora un segundo
  clic.
- Texto nuevo `Product.optionsRegion` en `features/products/messages` (es, en y de).

## Verification

- `npm test` (`tests/account/ecomm241.test.mjs`), tipos y `npm run upgrade:validate`.
- Con un pedido de varios talleres despachados: la campana cuenta un aviso por taller.
- En la ficha: elegir todas las características, agregar al carrito y ver que ninguna queda elegida.
