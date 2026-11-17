## Implementation
- [x] 1.1 Nombres públicos de instituciones financieras en la Shop API.
- [x] 1.2 Opción de pago y panel de transferencia con pasos, plazo y datos para copiar.
- [x] 1.3 Sugerencias de entidad en el comprobante; textos es/en/de.
- [x] 1.4 Pruebas, tipos, lint, builds, nota de actualización y validación de OpenSpec.
- [x] 1.5 Publicar MR y registrar evidencia en ECOMM-92 (MR !45).

## Evidence
- **Servidor:**
  - `test/financial-institution-names.test.cjs`: solo nombres activos, normalizados y sin repetir;
  - acceso público.
- **Tienda:**
  - `tests/checkout/bank-transfer.test.mjs` (3 pruebas);
  - 114 pruebas en total;
  - `check-types`, ESLint y `upgrade:validate`.
- **Navegador** (terminal-browser, Luis, pedido TV5757CT4X7CKMFD de Nike por $71,50):
  - la opción «Pagar a cada taller: transferencia bancaria, billetera o PayPal» con los tres medios;
  - tras reservar, «Transferencia bancaria» con los tres pasos (importe, código TV5757CT4X7CKMFD, plazo de la reserva), Banco de la Producción, ahorros, número, titular, cédula, importe y código con «Copiar»;
  - al adjuntar un comprobante de prueba, 421 instituciones sugeridas.
  - El pedido de prueba se canceló: principal y parte de Nike en `Cancelled`, reserva `CANCELLED`.
- **Ajustes tras la prueba:** el plazo pasa a formato de 24 horas y los nombres de las instituciones se normalizan (llegaban con espacios de relleno).
- `npm run build -w storefront` (95 páginas) y `npm run build -w server`, sobre la rama que incluye ECOMM-88 a 92.
- Sin desplegar.
