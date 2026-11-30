## Why
ECOMM-164: https://linear.app/joel-penaloza/issue/ECOMM-164

- Rechazar un comprobante siempre cancelaba el pedido del taller y liberaba los pares.
- Si el comprobante solo tenía un error (una referencia ilegible o el archivo equivocado), el comprador perdía su compra y tenía que empezar de nuevo.

## What Changes
- **Admin API:** `reviewWarehousePayment(..., keepReservation: Boolean)`. Con `keepReservation`:
  - el comprobante queda `REJECTED` con su motivo y `retained: true`;
  - el pedido sigue en `ArrangingPayment`, con sus pares reservados y el mismo plazo;
  - se publica `PaymentProofRetryEvent`.
- **Pagos y despacho:**
  - «Aprobar pago», «Rechazar y retener reserva» y «Rechazar y liberar reserva» van en la misma fila, cada una con su icono y lo que provoca;
  - los dos rechazos piden el motivo y confirman;
  - el pedido queda en «Por revisar» con «Rechazado · esperando otro comprobante»;
  - el taller puede registrar el nuevo comprobante recibido por otro medio.
- **Comprador:**
  - correo `payment-proof-retry`, con el motivo, el plazo y el enlace al pedido;
  - las instrucciones de pago llevan `proofReason` y `proofReviewedAt`;
  - el panel de pago (paso 5 y «Mis pedidos») abre un modal con el motivo, una vez por rechazo, que lleva al bloque del taller para volver a ingresar los datos de pago;
  - el panel se actualiza cada 20 s mientras hay un comprobante en revisión.
- **Avisos del almacén:** el aviso del comprobante rechazado queda atendido, así el comprobante nuevo vuelve a avisar.

## Impact
- **Contratos:** un argumento opcional nuevo y dos campos opcionales; sin cambios para los clientes actuales.
- **Acoplamiento:** Bodega lee el vencimiento de `marketplace_reservation` para el correo; se registra en `docs/architecture.md`.
- **Esquema:** sin migraciones (`retained` va en el JSON `details`).
