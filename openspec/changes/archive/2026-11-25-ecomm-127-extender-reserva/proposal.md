## Why
ECOMM-127: https://linear.app/joel-penaloza/issue/ECOMM-127

En el pedido 6APX32XYMFY61QCD, el comprador subió el comprobante, pero la reserva de 45 minutos venció antes de que el taller lo revisara y el pedido se canceló. El propietario decidió que el plazo de la reserva se puede volver a establecer si el comprador y el almacenista llegan a un acuerdo.

## What Changes
- **Admin API:** nueva mutación `extendWarehouseReservation(orderId, hours, reason)`:
  - permiso `ManageWarehouseDispatch`;
  - `WarehouseService.assertDispatchOrder` exige que el usuario administre o despache el almacén dueño del pedido;
  - de 1 a 72 horas desde ahora, solo antes de vencer y si termina después del plazo actual;
  - el acuerdo es obligatorio (5 a 300 caracteres).
- **`ReservationService.extend`:**
  - actualiza `expiresAt` y guarda el registro en la nueva columna `extensions` (desde, hasta, horas, acuerdo, quién y cuándo);
  - reprograma el trabajo de vencimiento;
  - publica `MarketplaceReservationExtendedEvent`.
- **`expire`:** vuelve a mirar el plazo dentro del bloqueo, por si la extensión llegó mientras esperaba.
- **Correo al comprador:** «Tienes más tiempo para pagar tu pedido …» (plantilla `reservation-extended`), con el taller, el nuevo plazo, el acuerdo y el enlace al checkout.
- **Pagos y despacho:** formulario «Extender el plazo de pago» en los pedidos pendientes de pago, con el plazo (2 a 72 horas) y el acuerdo.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `warehouse-operations`: requisito nuevo, «Extensión del plazo de pago por acuerdo».
- `transactional-emails`: requisito nuevo, «Aviso de plazo de pago extendido».

## Impact
- **Migración:** `1791778500000-reservation-extensions` agrega `marketplace_reservation."extensions"` (jsonb, `'[]'` por defecto). Es aditiva.
- **Servidor:** `marketplace`, `warehouse` (dashboard y `assertDispatchOrder`) y `notifications`.
- **Depende de ECOMM-120 (!76):** parte de su rama, porque modifica la misma página «Pagos y despacho».
