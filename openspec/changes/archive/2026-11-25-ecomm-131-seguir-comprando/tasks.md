## Implementation
- [x] 1.1 Servidor: `orderCode` opcional en las cuatro operaciones de pago, con el pedido resuelto solo para su dueño, en el canal y si es agregado.
- [x] 1.2 Servidor: liberar el carrito cuando cada parte vigente está pagada o tiene comprobante enviado o aprobado.
- [x] 1.3 Tienda: el panel de pago usa el código del pedido; «Mis pedidos» muestra el panel mientras el pedido espera el pago.
- [x] 1.4 Tienda: redirección con «Recibimos tu pago» y «Seguir comprando»; error del carrito explicado en es, en y de.
- [x] 1.5 Pruebas del servidor y de la tienda; builds completos.

## Evidence
- Servidor: `test/checkout-release.test.cjs` (3 pruebas) y la prueba de ECOMM-127 actualizada a la nueva firma. 330 pruebas en verde en serie. `npm run build -w server` sin errores.
- Tienda: `tests/checkout/keep-shopping.test.mjs`; 172 pruebas en verde. `next build` completo sin errores; `tsc` y `eslint` limpios.
- Tablas `order_channels_channel` y `customer."userId"` comprobadas en la base local.
- **Pendiente:** prueba de punta a punta con un pedido real, en local o en producción. No se ejecutó: requiere levantar la API de esta rama, que compartiría las colas de Redis con los servidores de desarrollo en marcha.
