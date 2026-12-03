## Implementation
- [x] 1.1 Modales de PayPal, tabla de tallas y variantes.
- [x] 1.2 Modal de versión nueva en la tienda.
- [x] 1.3 Pruebas.

## Evidencia
- Servidor: 493 pruebas sin fallos (incluye `test/native-dialogs-ecomm181.test.cjs`). Tienda: 249 sin fallos. `npm run build` sin errores.
- Navegador (Chromium sin interfaz, entorno local): el modal de versión nueva aparece con foco en «Recargar página», también sobre otro modal; Escape y pulsar fuera no lo cierran; el botón recarga una vez.
- Pendiente: los tres modales del dashboard no se revisaron en el navegador (necesitan una cuenta de almacén).
