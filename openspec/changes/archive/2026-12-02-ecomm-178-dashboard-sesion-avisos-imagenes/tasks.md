## Implementation
- [x] 1.1 Dependencias del dashboard preparadas al arrancar.
- [x] 1.2 Modal de compra con los pagos confirmados por PayPal.
- [x] 1.3 Modales de Imágenes y «Desconectar» de Cloudinary.
- [x] 1.4 Pruebas.

## Evidencia
- Servidor: 491 pruebas sin fallos (incluye `test/ecomm178.test.cjs`); `npm run build` sin errores.
- Navegador (Chromium sin interfaz, entorno local): cerrar sesión y volver a entrar carga el dashboard sin pantalla en blanco ni recargas por dependencias.
- Pendiente: el cambio entre dos cuentas distintas de almacén y el modal de un pago real con PayPal no se probaron en el navegador.
