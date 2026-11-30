## Implementation
- [x] 1.1 Textos que faltaban y prueba de claves literales en los tres idiomas.
- [x] 1.2 Reparto en partes iguales del envío comunitario.
- [x] 1.3 Taller de turno y WhatsApp en la Shop API.
- [x] 1.4 Paso 2 con el contacto del taller de turno; badge con ayuda en el resumen.
- [x] 1.5 Pruebas.

## Evidence
- **Pruebas:**
  - `test/shipping-ecomm160.test.cjs` (5): reparto, WhatsApp, turno, detalle del pedido y contrato;
  - `test/warehouse-shipping.test.cjs` ajustada;
  - `tests/checkout/checkout-ecomm160.test.mjs` (3);
  - `tests/i18n/messages.test.mjs`: claves literales, que falla si se quita `summaryWorkshopLink`.
- **Tipos:** `tsc` del servidor y de la tienda sin errores.
- **Pendiente (manual):** checkout real con dos talleres de envío comunitario, para ver el badge, el taller de turno y el chat de WhatsApp.
