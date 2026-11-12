## Implementation
- [x] 1.1 Declarar el permiso por operación en `warehouse.resolver.ts` conservando `actor()` como autoridad.
- [x] 1.2 Añadir `test/warehouse-permissions.test.cjs` con el mapa operación-permiso.
- [x] 1.3 Declarar permisos por operación en `warehouse-user.resolver.ts` (`UpdateSeller`) con su prueba.
- [x] 1.4 Mover esquemas de `footwear-catalog` a `api/`, tipar `calzarteCatalog` y actualizar el storefront; añadir `test:catalog-contract`.
- [x] 1.5 Extraer las utilidades compartidas entre dashboards a `shared/dashboard` y añadir la regla de arquitectura.
- [x] 1.6 Añadir pruebas de `SellerRegistrationService`.
- [x] 1.7 Corregir los errores de tipos del dashboard, añadir `check-types:dashboard` y ejecutarlo en el CI.
- [x] 1.8 Storefront: traducir el registro de vendedores y los textos fijos, dividir los archivos grandes, probar el RUC del cliente, registrar el error del catálogo y ampliar el CI.
- [ ] 1.9 Revisar los roles `seller-admin-*` existentes en producción.
- [ ] 1.10 Publicar MR, archivar OpenSpec y dejar la entrega pendiente en Linear hasta verificar producción.

## Evidence
Ver diseño, «Comprobaciones». Resultados al cierre de esta tarea en el MR.
