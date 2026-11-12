## Why
ECOMM-51: https://linear.app/joel-penaloza/issue/ECOMM-51
Las operaciones GraphQL de bodega se declaraban con `Permission.Authenticated` y dependían solo de `WarehouseService.actor()` para limitar el rol. La comprobación actual es correcta (los 15 métodos públicos del servicio la invocan), pero una operación nueva sin ella quedaría abierta a cualquier usuario autenticado, incluidos clientes.

## What Changes
- Declarar en el resolver el permiso de Vendure que corresponde a los roles que el servicio ya acepta: `ManageWarehouseDispatch`, `ReadOrder`, `ReadProduct` o `UpdateSeller`; lo mismo para los usuarios del almacén de `multivendor` (`UpdateSeller`).
- Añadir pruebas que fijan el permiso de cada operación y fallan si se agrega una sin declararlo.
- Mover los esquemas GraphQL de `footwear-catalog` a `api/` y tipar `calzarteCatalog` (antes `JSON`), actualizando su único consumidor en el storefront.
- Extraer a `plugins/shared/dashboard` las utilidades que varios dashboards importaban de otro dominio, con una regla de arquitectura que lo impide.
- Cubrir con pruebas `SellerRegistrationService`.
- Corregir los 15 errores de tipos de las extensiones del dashboard y ejecutar su chequeo en el CI.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
Ninguna. Se declara `skip_specs: true`: es un endurecimiento que preserva el comportamiento esperado de `warehouse-operations`; no introduce ni cambia un requisito funcional.

## Impact
Resolvers de `warehouse` y `multivendor`, plugin y esquema de `footwear-catalog`, módulos de dashboard movidos a `shared/dashboard`, `features/catalog/data.ts` del storefront y pruebas. `WarehouseService.actor()` sigue siendo la autoridad por rol y canal. Cambia el esquema de la API de tienda: `calzarteCatalog` pasa de `JSON!` a `CalzarteCatalog!` (ver diseño). No cambian entidades, migraciones, Worker ni datos. Exclusiones: pagos (bypass de `metadata.simulated`), que requiere un cambio aparte.
