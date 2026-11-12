## Dominios y consumidores
Dominio propietario: `warehouse`. Consumidores: la extensión de dashboard de bodega (`warehouse/dashboard`) y las pruebas `warehouse-*`. Los nombres y firmas GraphQL no cambian.

## Mapa de permisos
| Permiso | Operaciones | Roles |
|---|---|---|
| `ManageWarehouseDispatch` | despacho, comprobante y revisión de pago | Administrador, Despachador |
| `ReadOrder` | perchas, inventario, alistamiento, kardex | los tres |
| `ReadProduct` | stock sin ubicar, recepción, traslado, escaneo | Administrador, Bodeguero |
| `UpdateSeller` | crear percha, ubicar y ajustar stock | Administrador |

Los permisos salen de `DEFAULT_SELLER_PERMISSIONS` y de `rolePermissions` de `warehouse-user.service.ts`. El superadministrador supera cualquier `@Allow`.

## Contrato `calzarteCatalog`
Antes devolvía `JSON!` y el storefront lo consultaba sin selección de campos. Ahora devuelve `CalzarteCatalog!` (`items`, `totalItems`, `workshops`, `filters`, `elapsedMs`), con `priceWithTax: Money!` y `stockAvailable`/`image`/`size`/`lengthMm`/`color`/`material`/`sole` anulables, igual que antes. Único consumidor: `apps/storefront/src/features/catalog/data.ts`, actualizado en el mismo cambio. Compatibilidad: la API y la tienda deben publicarse juntas; una tienda anterior recibiría un error de validación del esquema en esa consulta (el catálogo mostraría su estado de error/demo). Rollback: revertir el commit restaura ambos lados.

## Dashboard compartido
`file-jobs.ts` (cola de archivos del Worker), `statistics-report-pdf.ts` y `permissions.ts` (`isSuperadmin`) se mueven a `plugins/shared/dashboard`. `superadmin-scope.ts` reexporta `isSuperadmin` para conservar sus consumidores y pruebas. No cambia el comportamiento.

## Compatibilidad y riesgos
- Un rol `seller-admin-*` creado con `sellerPermissions` personalizado, o editado después, puede carecer de alguno de estos permisos y perder acceso a la operación. Comprobar los roles existentes en producción antes de desplegar; no se verificó en este cambio.
- No hay migración ni cambio de datos. El despliegue es el habitual de la API; el rollback es el del código.

## Comprobaciones
`npm run check-types`, `test:architecture` (con la regla nueva entre dashboards), pruebas `warehouse-*`, `warehouse-permissions`, `multivendor-permissions` y `seller-registration`, y `test:catalog-contract` (integración contra una copia temporal de la base con la API completa). Sin sesión autenticada de almacén ni producción.
