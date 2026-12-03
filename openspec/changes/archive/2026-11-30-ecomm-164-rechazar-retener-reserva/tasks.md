## Implementation
- [x] 1.1 Rechazo que retiene la reserva en el servidor, con su evento.
- [x] 1.2 Correo al comprador.
- [x] 1.3 Tres decisiones en Pagos y despacho.
- [x] 1.4 Modal del comprador con el motivo; actualización periódica.
- [x] 1.5 Avisos del almacén para el comprobante nuevo.
- [x] 1.6 Pruebas.

## Evidence
- **Pruebas unitarias:**
  - `test/warehouse-dispatch.test.cjs`: no cancela ni libera, guarda el motivo y publica el evento;
  - `test/payment-retry-ecomm164.test.cjs` (3);
  - `test/transactional-emails.test.cjs`: 21 correos, con el nuevo;
  - `tests/checkout/proof-retry-ecomm164.test.mjs` (2).
- **Integración:** `test/checkout-stock.integration.ts`. El rechazo que retiene no libera pares y el pedido sigue en `ArrangingPayment`; acepta un comprobante nuevo, y después el rechazo que libera sí libera.
- **Pendiente (manual):** el modal del comprador en el navegador y el correo real.
