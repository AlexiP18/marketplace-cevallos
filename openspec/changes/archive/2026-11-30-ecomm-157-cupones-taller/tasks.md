## Implementation
- [x] 1.1 Entidad, migración, reglas y servicio de cupones.
- [x] 1.2 Admin API y página «Cupones».
- [x] 1.3 Aplicar y quitar el cupón en el paso «Pago» (Shop API y tienda).
- [x] 1.4 Pruebas unitarias y de integración.

## Evidence
- **Pruebas:**
  - `test/coupons-ecomm157.test.cjs` (3) y `tests/checkout/coupons-ecomm157.test.mjs` (1);
  - `npm run test:coupons` (`coupons.integration.ts`, sobre una copia de la base local con el Worker): crea el cupón y rechaza el código repetido;
  - en la integración el cupón se aplica en el paso «Pago» sin distinguir mayúsculas: 25 % en 2 botas, la sandalia y el envío sin cambios, y el pedido del taller y el principal con el cupón;
  - en la integración también se quita y vuelve el importe, se acepta el comprobante por el importe con descuento y ya no se puede quitar después;
  - `checkout-stock.integration.ts` y `marketplace.integration.ts` siguen pasando.
- **Suites:** servidor 441/441 y tienda 214/214.
- **Compilación:** `npm run build` sin errores.
- **Pendiente (manual):** crear un cupón en el dashboard de un taller y aplicarlo desde la tienda.
