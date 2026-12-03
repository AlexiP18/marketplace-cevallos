## Implementation
- [x] 1.1 Un strike vigente por taller y cliente (reportes y manuales).
- [x] 1.2 Sin consultas públicas de cuenta bancaria ni JNDA.
- [x] 1.3 Límite de intentos en Redis, con respaldo en memoria.
- [x] 1.4 Usos de cupones con una consulta agrupada.
- [x] 1.5 `script-src` en la CSP de producción de la tienda.
- [x] 1.6 Pruebas.

## Evidence
- **Pruebas:** `test/redis-rate-limit-ecomm176.test.cjs` (contra el Redis local) y `tests/platform/csp-ecomm176.test.mjs`, más los ajustes en `reputation-ecomm152`, `seller-jnda`, `seller-consent`, `seller-lifecycle-security` y las pruebas del registro de la tienda.
- **Integración `coupons`:** PASS, sigue contando 1 uso.
- **Pendiente (manual):** pagar con PayPal en sandbox con la compilación de producción, para confirmar la CSP.
