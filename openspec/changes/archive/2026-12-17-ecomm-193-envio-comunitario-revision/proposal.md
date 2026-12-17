## Why
La revisión del envío comunitario del 2026-12-06 (ECOMM-193) encontró un error y varias incongruencias en el dashboard:
- **Error:** en un envío mixto, un taller que va aparte no puede despachar su pedido («Actualmente no estás autorizado…»). Lo corrige ECOMM-190 en la MR !98; este cambio parte de esa corrección.
- **Incongruencia:** el almacén de turno con pares en el pedido debe «entregarse» sus propios pares, y la pantalla dice «Entregaste tus pares y tu factura a tu envío comunitario».
- **Incongruencia:** «Envíos» y «Notificaciones» dicen que el envío comunitario exige que todos los talleres del carrito lo tengan activado; desde ECOMM-156 basta con dos.
- **Incongruencia:** en el detalle del envío de «Notificaciones», el almacén de turno sin pares figura con 0 kg y «Entregado al turno: Sí», y un taller con el pedido cancelado figura como «Todavía no».
- **Incongruencia:** el aviso inicial no menciona la factura ni «Pagos y despacho».
- **Incongruencia:** «Ir a Pagos y despacho» no abre el pedido del taller.

## What Changes
- Almacén de turno con pares:
  - su pedido se marca «Listo para el envío», no «Entregado al turno»;
  - el panel, la sección «Envío comunitario» y el bloqueo del despacho usan ese texto;
  - la regla no cambia: pago confirmado, pares escaneados y factura.
- Textos de «Envíos» y «Notificaciones»: el envío comunitario agrupa a los talleres del carrito que lo tienen activado, si son dos o más; los demás envían por separado.
- Detalle del envío en «Notificaciones»:
  - columna «Pedido» con el estado del pedido de cada taller (pago pendiente, pago confirmado, despachado o cancelado);
  - el almacén de turno sin pares figura como «Consolida (sin pares)»;
  - un pedido cancelado no figura como pendiente de entrega.
- Aviso inicial:
  - a cada taller, entregar sus pares con su factura en «Pagos y despacho»;
  - al almacén de turno, adjuntar las guías y su factura en «Pagos y despacho → Envío comunitario».
- «Ir a Pagos y despacho» abre el pedido del taller activo.

## Capabilities
### Modified Capabilities
- `combined-shipping`: entrega al almacén de turno (pares propios del turno) y coordinación en «Notificaciones».

## Impact
- `apps/server/src/plugins/shipping/services/community-shipment.service.ts`: estado del pedido de cada participante y pedido propio en el detalle, textos del aviso. Consulta de pedidos del mismo envío, documentada en `docs/architecture.md`.
- `apps/server/src/plugins/shipping/api/shipping.graphql.ts`: `CommunityShipmentParticipant.orderState` y `CommunityShipment.ownOrderId`, opcionales.
- `apps/server/src/plugins/warehouse/services/community-dispatch-rules.ts` y `community-dispatch.service.ts`: el bloqueo distingue los pares del turno.
- `apps/server/src/plugins/shipping/dashboard/notifications-page.tsx`, `shipping-page.tsx`, `warehouse/dashboard/dispatch-page.tsx` y `community-dispatch.tsx`.
- Sin migraciones.
