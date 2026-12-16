## Why

- ECOMM-231 adaptó el «Product Card» sin el selector de tallas ni el aviso de pocas unidades: la búsqueda no trae las variantes y la tarjeta solo llevaba a la ficha.
- Con las existencias que ya publica la Shop API (`saleableQuantity`, ECOMM-225) y la acción de la ficha para agregar al carrito, la tarjeta puede ofrecer las dos cosas con datos reales.

## What Changes

- Botón «Elegir talla» en la tarjeta: abre un panel con las características que cambian entre variantes, el precio de la combinación, cuántos pares quedan y «Agregar al carrito». Las variantes se piden al abrir el panel.
- La tarjeta dice «Quedan N pares» cuando el producto tiene 5 pares o menos en total, con las existencias al momento.
- El nombre del producto pasa a ser el enlace a la ficha que cubre la tarjeta.

## Impact

- Capacidad: `storefront-shopping` (modifica «Tarjeta de producto con disponibilidad y botón principal» de ECOMM-231; agrega «Elegir talla y agregar al carrito desde la tarjeta»).
- Código: `apps/storefront`. La carga del producto de la ficha (`getProductData`, `getLiveStock`) pasa a `features/products/product-data.ts` para reutilizarla. Sin cambios en el servidor ni dependencias nuevas.
