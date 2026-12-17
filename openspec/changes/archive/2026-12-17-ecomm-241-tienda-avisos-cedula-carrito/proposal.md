## Why
Revisión del 2026-12-17 (ECOMM-241):
- La campana de avisos de la tienda mostraba avisos dobles y, al descartar uno, desaparecían los dos. Con un comprador de prueba (un pedido con 3 talleres despachados) la campana contaba 6 avisos y solo 3 eran distintos. La lista de pedidos del comprador trae el pedido completo y también el de cada taller, porque estos pertenecen además al canal de la tienda; cada taller salía una vez desde el pedido completo y otra desde su propio pedido, con el mismo ID. El modal de despacho y el de pago aprobado repetían la misma tienda por la misma causa.
- En la ficha del producto, después de «Agregar al carrito», las características seguían elegidas.
- La cédula o el RUC del registro no aparecía en el perfil. No se reprodujo: la API y el formulario real la guardan y el perfil la muestra (ver design.md).

## What Changes
- Las consultas de la campana y de los avisos de despacho y de pago piden solo los pedidos del comprador (`type` distinto de `Seller`). Las funciones que arman los avisos descartan un ID o un pedido de taller repetido.
- Tras agregar al carrito con éxito, la ficha limpia las características elegidas y quita la selección de la dirección sin dejar una entrada en el historial. Si el botón tenía el foco, este pasa al bloque de características.
- El botón «Agregar al carrito» ya no se desactiva mientras agrega: anuncia `aria-busy` y conserva el foco.
- «Limpiar selección» deja de pasar el evento del clic a la función.

## Capabilities
### Modified Capabilities
- `storefront-shopping`: avisos del comprador sin repetir y selección limpia al agregar al carrito.

## Impact
- `apps/storefront`: `buyer-notices-actions.ts`, `buyer-notices.mjs`, `progress-actions.ts`, `shipment-rules.mjs`, `payment-rules.mjs`, `product-info.tsx` y los textos de `features/products/messages`.
- Sin cambios en el servidor ni migraciones.
