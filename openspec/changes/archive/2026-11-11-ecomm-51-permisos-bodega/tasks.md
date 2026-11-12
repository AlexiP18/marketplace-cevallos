## Implementation
- [x] 1.1 Declarar el permiso por operación en `warehouse.resolver.ts` conservando `actor()` como autoridad.
- [x] 1.2 Añadir `test/warehouse-permissions.test.cjs` con el mapa operación-permiso.
- [x] 1.3 Declarar permisos por operación en `warehouse-user.resolver.ts` (`UpdateSeller`) con su prueba.
- [x] 1.4 Mover esquemas de `footwear-catalog` a `api/`, tipar `calzarteCatalog` y actualizar el storefront; añadir `test:catalog-contract`.
- [x] 1.5 Extraer las utilidades compartidas entre dashboards a `shared/dashboard` y añadir la regla de arquitectura.
- [x] 1.6 Añadir pruebas de `SellerRegistrationService`.
- [x] 1.7 Corregir los errores de tipos del dashboard, añadir `check-types:dashboard` y ejecutarlo en el CI.
- [x] 1.8 Storefront: traducir el registro de vendedores y los textos fijos, dividir los archivos grandes, probar el RUC del cliente, registrar el error del catálogo y ampliar el CI.
- [x] 1.9 Revisar los roles `seller-admin-*` existentes en producción (solo lectura, 11 nov 2026): los tres roles conservan los cuatro permisos.
- [x] 1.10 Publicar MR (!12), archivar OpenSpec y dejar la entrega pendiente en Linear (ECOMM-56 a ECOMM-59) hasta verificar producción.

## Evidence
- Servidor: `npm run build -w server` correcto; `check-types` y `check-types:dashboard` limpios; 91 pruebas unitarias; `test:catalog-contract` con la API completa sobre una copia temporal de la base (5 variantes de 13).
- Storefront: `eslint`, `npm test` (44/44), `upgrade:validate` y `tsc` semántico (excluyendo el `.next/dev/types/validator.ts` corrupto de un `next dev` activo); páginas de registro y catálogo con respuesta 200 en es/en/de. Validación de RUC anterior frente a la nueva: 0 diferencias en 300.000 entradas.
- GitLab: MR !12 (borrador) con el pipeline en verde (`type-check`, `openspec-validate`, `deployment-checks`).
- Producción (boxd `cevallos-marketplace`, consulta de solo lectura a PostgreSQL con `default_transaction_read_only`): 3 roles `seller-admin-*` (`calzado-gusmar`, `taller-artesanal-1790573247781`, `wonderland`), cada uno con 31 permisos y los cuatro exigidos (`ManageWarehouseDispatch`, `ReadOrder`, `ReadProduct`, `UpdateSeller`). La tabla `warehouse_user` está vacía: no existen todavía usuarios de bodega (bodeguero/despachador), así que el mapa de permisos de esos dos roles solo está cubierto por pruebas unitarias.
- No verificado: `next build` del storefront, pasos 2 a 4 del registro en navegador, sesión autenticada de almacén y revisión humana de las traducciones en/de. La entrega a producción sigue pendiente (este cambio aún no está en `main`).
