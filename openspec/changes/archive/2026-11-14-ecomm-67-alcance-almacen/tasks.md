## Implementation
- [x] 1.1 Limitar `channels`, `channel`, `sellers` y `seller` de la Admin API a los canales del usuario, con pruebas.
- [x] 1.2 Ocultar «Vendedores» y «Canales» del menú del almacén y bloquear sus rutas.
- [x] 1.3 Pruebas del servidor, `tsc`, build y validación de OpenSpec.
- [x] 1.4 Verificación en vivo (Admin API y navegador).
- [x] 1.5 Publicar MR y registrar evidencia en ECOMM-67.

## Evidence
- 1.1: `test/scoped-channel-seller.test.cjs` (5 pruebas): filtro forzado con `AND` aunque el cliente use `OR`, usuario sin canales, detalle ajeno en `null`, superadministrador sin cambios y permisos de Vendure.
- 1.2: `test/superadmin-dashboard-scope.test.cjs` verifica `warehouseCanVisit()`.
- 1.3: 130 pruebas del servidor aprobadas; `tsc` y `npm run build -w server` sin errores.
- 1.4: Admin API local:
  - con la cuenta de Nike, `channels` y `sellers` devuelven solo Nike; un filtro `OR` por `wonderland` devuelve 0; `channel(4)` y `seller(4)` devuelven `null`;
  - el usuario de bodega sigue sin permiso;
  - el superadministrador sigue viendo los 6 canales y vendedores.

  Navegador por CDP: en Configuración, el almacén solo ve «Métodos de envío» y «Métodos de pago»; `/sellers` y `/channels/2` muestran «Sección no disponible»; el superadministrador mantiene su vista.
- No verificado: producción sin desplegar.
- 1.5: MR !20 (https://gitlab.com/developer_joelpp/marketplace-cevallos/-/merge_requests/20) y evidencia registrada en Linear. Archivar no equivale a desplegar: la entrega se comprueba en el job de producción.
