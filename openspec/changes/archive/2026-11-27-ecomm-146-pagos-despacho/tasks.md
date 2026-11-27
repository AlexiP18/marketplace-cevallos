## Implementation
- [x] 1.1 Rechazo en dos pasos.
- [x] 1.2 Guía de envío con migración.
- [x] 1.3 Orden por alistamiento y chip «Listo».
- [x] 1.4 Aviso al despachar y enlaces a la pestaña del pedido.
- [x] 1.5 Envíos sin el error de `offered`.
- [x] 1.6 Pruebas.

## Evidence
- **Pruebas:** `test/dispatch-ecomm146.test.cjs` (5 pruebas, con el servicio real de Envíos) y la suite del servidor completa (397 pruebas).
- **Tipos:** `tsc` del servidor y del dashboard sin errores.
