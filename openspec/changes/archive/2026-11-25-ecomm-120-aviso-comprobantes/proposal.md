## Why
ECOMM-120: https://linear.app/joel-penaloza/issue/ECOMM-120

Un cliente pagó un pedido de Wonderland por transferencia y subió el comprobante. El comprobante quedó pendiente y el taller recibió el correo, pero en el dashboard no había ningún aviso. En «Bodega › Pagos y despacho» el pedido estaba escondido en un desplegable con el estado interno de Vendure (`ArrangingPayment`), sin indicar que tenía un comprobante por revisar.

## What Changes
- **Alerta en la campana del dashboard:** «N comprobantes de pago por revisar», con el botón «Revisar comprobantes» que abre Pagos y despacho. Se consulta cada minuto con `warehousePendingProofCount` (permiso de despacho, canal activo).
- **Pagos y despacho:**
  - los pedidos se muestran como tarjetas con código, cliente, pares, total y estado en español;
  - primero los que tienen comprobante por revisar (resaltados), luego los listos para despachar;
  - un recuadro indica cuántos comprobantes esperan revisión;
  - la lista se actualiza cada minuto.
- **Correo «Comprobante por revisar»:** su enlace abre el pedido directamente (`/warehouse/dispatch?pedido=<id>`).

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `warehouse-operations`: requisito nuevo, «Aviso de comprobantes por revisar».

## Impact
- **Servidor:** consulta `warehousePendingProofCount` en `WarehouseResolver` y `WarehouseService.pendingProofCount`. Enlace del correo en `notifications`.
- **Dashboard:** `warehouse/dashboard/pending-proofs-alert.tsx` y `dispatch-page.tsx`.
- Sin migraciones.
