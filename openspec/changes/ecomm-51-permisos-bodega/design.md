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

## Compatibilidad y riesgos
- Un rol `seller-admin-*` creado con `sellerPermissions` personalizado, o editado después, puede carecer de alguno de estos permisos y perder acceso a la operación. Comprobar los roles existentes en producción antes de desplegar; no se verificó en este cambio.
- No hay migración ni cambio de datos. El despliegue es el habitual de la API; el rollback es el del código.

## Comprobaciones
`npm run check-types`, `test:architecture`, pruebas `warehouse-*` y `warehouse-permissions`. No se ejecutaron las integraciones con PostgreSQL/Redis ni una sesión autenticada de almacén.
