## Implementation
- [x] 1.1 Modal de despacho en el detalle y en la lista de «Mis pedidos».
- [x] 1.2 Bloques de tiempo ocultos al confirmarse el pago, con su mensaje.
- [x] 1.3 Desglose del envío y de la promoción de envío gratis.
- [x] 1.4 Sonido de cobro con PayPal.
- [x] 1.5 Sin «NEXT_REDIRECT» al enviar el comprobante o pagar con PayPal.
- [x] 1.6 Pruebas.

## Evidencia
- Tienda: `npm test` 248 pruebas sin fallos (incluye `tests/orders/ecomm177.test.mjs` y `tests/account/order-header-ecomm166.test.mjs`); `npm run build` sin errores.
- Pendiente: no se probó en el navegador un pago real con PayPal ni un despacho real con la cuenta de un comprador.
