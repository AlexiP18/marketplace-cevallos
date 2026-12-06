## Why
En el envío comunitario (ECOMM-118/138), cada taller despacha hoy su pedido por separado, con guía de remisión, guía de envío y factura. Aparte, el almacén de turno marca el envío como despachado con una guía, sin documentos y sin que los pedidos de los talleres pasen a Despachado. La revisión del 2026-12-05 (ECOMM-190) pide otro flujo:
- cada taller entrega sus pares al almacén de turno solo con su factura electrónica;
- el almacén de turno adjunta las dos guías y su factura y confirma un único despacho;
- el almacén de turno tiene en «Pagos y despacho» un espacio para esos envíos.

## What Changes
- Cada taller del envío comunitario, con su pedido pagado y alistado:
  - adjunta su factura electrónica;
  - registra en «Pagos y despacho» la entrega al almacén de turno.

  Su pedido queda «Entregado al turno», sigue en Pago confirmado y no puede despacharse por separado. Mientras el envío esté pendiente, la entrega se puede deshacer.
- El almacén de turno también registra la entrega de su propio pedido, si tiene pares en el envío.
- «Pagos y despacho» tiene una sección «Envío comunitario» para el almacén de turno:
  - los envíos que consolida, con el pago, el alistamiento, la factura y la entrega de cada taller;
  - la guía de remisión, la guía de envío y su factura del envío, que se guardan como documentos del pedido del comprador;
  - el número de guía y «Confirmar despacho».
- Al confirmar, el servidor despacha a la vez los pedidos de todos los talleres incluidos, con el transportista y la guía del envío, y les envía los documentos a los compradores si se pide.

  Reglas del despacho:
  - un pedido cancelado queda fuera del envío;
  - un pedido que todavía espera el pago o la revisión bloquea el despacho hasta que se confirme o se cancele;
  - cada pedido pagado debe estar entregado al turno.
- Se quitan `setCommunityShipmentHandover` y `markCommunityShipmentShipped`. El envío ya no se marca como despachado sin despachar los pedidos. «Notificaciones» muestra el estado y lleva a «Pagos y despacho».

**Regla elegida**: el turno despacha solo cuando le entregaron todos los talleres con pago confirmado. Los talleres sin pago confirmado quedan fuera, como en ECOMM-172. La propuso la revisión y la confirmó el usuario el 2026-12-05.

## Capabilities
### Modified Capabilities
- `combined-shipping`: coordinación y despacho del envío comunitario.
- `warehouse-operations`: documentos obligatorios para despachar.

## Impact
- `apps/server/src/plugins/shipping/services/community-shipment.service.ts`, `api/shipping.*`, `shipping.plugin.ts` (exporta el servicio), `dashboard/notifications-page.tsx`.
- `apps/server/src/plugins/warehouse/services/warehouse.service.ts`, `api/warehouse.*`, `dashboard/dispatch-page.tsx` y una sección nueva `dashboard/community-dispatch.tsx`.
- `docs/architecture.md`: la consulta de la sección del almacén de turno lee pedidos de otros canales del mismo envío.
- Sin migraciones: los documentos del almacén de turno usan `warehouse_dispatch_document` con el id del pedido del comprador.
