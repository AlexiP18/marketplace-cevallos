## Why
Tras el despliegue de ECOMM-190, un taller que envía aparte en un pedido con envío comunitario (envío mixto, ECOMM-156) vio «Registrar entrega al almacén de turno» en su pedido. Al pulsarlo, el servidor respondió «Actualmente no estás autorizado a realizar esta acción». El sistema tomaba como parte del envío comunitario a todos los pedidos de taller del pedido del comprador, sin mirar si su taller era participante.

Consecuencias:
- el taller que envía aparte no podía despachar su pedido por separado;
- el almacén de turno veía ese pedido como pendiente de entrega, y el envío comunitario quedaba bloqueado.

## What Changes
- Un pedido de taller va en el envío comunitario solo si su taller es participante del envío.
- `CommunityShipmentService.forSellerOrders` y la consulta de los pedidos de la sección del almacén de turno filtran por los participantes.
- La prueba de integración aislada (`npm run test:community-dispatch`) agrega un tercer taller que envía aparte en el mismo carrito.

## Capabilities
### Modified Capabilities
- `combined-shipping`: pedidos incluidos en el despacho del envío comunitario.

## Impact
- `apps/server/src/plugins/shipping/services/community-shipment.service.ts` y `apps/server/src/plugins/warehouse/services/community-dispatch.service.ts`.
- `apps/server/test/community-dispatch.integration.ts`.
- Sin migraciones ni cambios en la API.
