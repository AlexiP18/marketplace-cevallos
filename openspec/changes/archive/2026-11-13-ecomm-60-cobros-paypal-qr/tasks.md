## Implementation
- [x] 1.1 PayPal: verificación de importe, moneda y `custom_id`; sin simulación fuera de desarrollo; `payPalCheckoutConfig` y `createPayPalOrder`.
- [x] 1.2 Retirar PayPhone: controlador, configuración, migración que lo deshabilita y modalidades del vendedor.
- [x] 1.3 Billeteras digitales: lista fija, `SellerProfile.digitalWallets`, mutación de administración y bloque del dashboard.
- [x] 1.4 Comprobante por taller e instrucciones de pago en la API de tienda.
- [x] 1.5 Storefront: instrucciones por taller con QR y comprobantes; botón de PayPal; registro sin PayPhone ni DeUna.
- [x] 1.6 Pruebas, build, documentación y validación de OpenSpec.
- [x] 1.8 PayPal propio de cada taller: credenciales cifradas y verificadas, página «Cobros» guiada, creación y captura por taller en el checkout; Peigo en la lista de billeteras.
- [x] 1.7 Publicar MR (!13) y registrar evidencia en ECOMM-60; entrega pendiente hasta verificar producción.

## Evidence
- Servidor: `npm run build -w server` correcto; `check-types` y `check-types:dashboard` limpios; 106 pruebas unitarias, entre ellas 7 del controlador PayPal, 4 de comprobante por taller y 6 de PayPal por taller (cifrado autenticado, verificación de credenciales, sin clave deshabilitado, importe y `custom_id` del pedido del taller, idempotencia).
- `test:checkout-stock` sobre copia temporal de la base: instrucciones por taller, rechazos y comprobante pendiente en el pedido del taller.
- Dashboard local con la cuenta de taller de desarrollo (`taller.dev@calzarte.test`, canal `taller-desarrollo`): la página «Cobros» muestra la guía de PayPal y los QR de DeUna y Peigo; unas credenciales falsas con formato válido fueron rechazadas por PayPal sandbox real sin guardarse.
- Storefront: `tsc` semántico, `eslint`, `npm test` (44/44) y `upgrade:validate` correctos.
- No verificado: un cobro real con PayPal sandbox (requiere una cuenta sandbox Business del taller) y el recorrido completo del checkout en navegador.
