## Implementation
- [x] 1.1 Celulares únicos entre talleres al registrar y al editar.
- [x] 1.2 Textos legales sin «en adelante» y versión 2.
- [x] 1.3 Modal de solicitudes pendientes para el superadministrador.
- [x] 1.4 Filas pendientes resaltadas en Vendedores.
- [x] 1.5 Pruebas.

## Evidencia
- Servidor: 512 pruebas sin fallos (incluye `test/seller-phones.test.cjs`, `test/seller-consent.test.cjs` y `test/seller-registrations-ecomm183.test.cjs`). Tienda: 249 sin fallos. `npm run build` sin errores.
- Navegador (Chromium sin interfaz, copia aislada de la base de desarrollo): al entrar el superadministrador ve «Hay 5 solicitudes de registro por aprobar»; «Ir a Vendedores» abre la tabla con las 5 filas pendientes resaltadas.
- Pendiente: el aviso de una solicitud nueva con el dashboard abierto se probó solo con pruebas unitarias; el error del celular repetido en el formulario de la tienda no se revisó en el navegador.
