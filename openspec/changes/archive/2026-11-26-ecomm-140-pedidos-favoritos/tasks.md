## Implementation
- [x] 1.1 Favoritos con datos actuales.
- [x] 1.2 Panel de pago sin medios de pago con el comprobante en revisión, y estado en «Mis pedidos».
- [x] 1.3 Instrucciones de un pedido pagado y envío por taller en la Shop API.
- [x] 1.4 Detalle del pedido con tarjetas e íconos.
- [x] 1.5 Pruebas.

## Evidence
- **Servidor:** `test/order-detail-ecomm140.test.cjs` (2 pruebas); `tsc` sin errores.
- **Tienda:** `tests/account/order-detail-ecomm140.test.mjs` (3 pruebas) y la prueba de ECOMM-131 actualizada; 190 pruebas en verde; `tsc` y ESLint sin errores.
