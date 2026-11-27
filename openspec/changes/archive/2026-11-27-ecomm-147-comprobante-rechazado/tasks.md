## Implementation
- [x] 1.1 Rechazo, contacto y pares en el avance del pedido.
- [x] 1.2 Modal en vivo con volver a comprar y contacto.
- [x] 1.3 Pruebas.

## Evidence
- **Servidor:** `test/proof-rejection-ecomm147.test.cjs` (4 pruebas) y la prueba de ECOMM-143 actualizada.
- **Tienda:** `tests/account/proof-rejection-ecomm147.test.mjs` (2 pruebas).
- **Tipos:** `tsc` del servidor y de la tienda sin errores.
- **Suite del servidor:** 401/401, que incluye las pruebas que arman la configuración y validan el esquema GraphQL.
