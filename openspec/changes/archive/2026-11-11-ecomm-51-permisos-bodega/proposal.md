## Why
Tareas de Linear (equipo ECOMM):
- ECOMM-56 — permiso por operación en bodega y usuarios del almacén: https://linear.app/joel-penaloza/issue/ECOMM-56
- ECOMM-57 — contrato tipado de `calzarteCatalog`: https://linear.app/joel-penaloza/issue/ECOMM-57
- ECOMM-58 — tipos del dashboard, utilidades compartidas y CI: https://linear.app/joel-penaloza/issue/ECOMM-58
- ECOMM-59 — registro de vendedores y textos fijos del storefront en es/en/de: https://linear.app/joel-penaloza/issue/ECOMM-59

El nombre de esta carpeta conserva el ID provisional `ecomm-51`, elegido antes de comprobar que ECOMM-51 trata de QA móvil y por roles; no corresponde a este cambio.

Motivo del permiso por operación:
Las operaciones GraphQL de bodega se declaraban con `Permission.Authenticated` y dependían solo de `WarehouseService.actor()` para limitar el rol. La comprobación actual es correcta (los 15 métodos públicos del servicio la invocan), pero una operación nueva sin ella quedaría abierta a cualquier usuario autenticado, incluidos clientes.

## What Changes
- Declarar en el resolver el permiso de Vendure que corresponde a los roles que el servicio ya acepta: `ManageWarehouseDispatch`, `ReadOrder`, `ReadProduct` o `UpdateSeller`; lo mismo para los usuarios del almacén de `multivendor` (`UpdateSeller`).
- Añadir pruebas que fijan el permiso de cada operación y fallan si se agrega una sin declararlo.
- Mover los esquemas GraphQL de `footwear-catalog` a `api/` y tipar `calzarteCatalog` (antes `JSON`), actualizando su único consumidor en el storefront.
- Extraer a `plugins/shared/dashboard` las utilidades que varios dashboards importaban de otro dominio, con una regla de arquitectura que lo impide.
- Cubrir con pruebas `SellerRegistrationService`.
- Storefront: traducir el registro de vendedores y los textos fijos restantes (es/en/de), dividir `seller-registration-form.tsx` y `catalog/store.tsx`, registrar el error de `loadCatalog`, probar la validación de RUC del cliente y añadir `lint` y `npm test` al CI.
- Corregir los 15 errores de tipos de las extensiones del dashboard y ejecutar su chequeo en el CI.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `storefront-shopping`: el registro de vendedores, sus validaciones, la tarjeta de solicitud, los estados de carga y las etiquetas accesibles se muestran en el idioma elegido (es/en/de).

El resto del cambio (permisos por operación, contrato tipado, módulos compartidos, tipos del dashboard, pruebas y CI) preserva el comportamiento esperado de `warehouse-operations`, `footwear-catalog` y `seller-management`; solo la traducción modifica un requisito.

## Impact
Resolvers de `warehouse` y `multivendor`, plugin y esquema de `footwear-catalog`, módulos de dashboard movidos a `shared/dashboard`, `features/catalog/data.ts` del storefront y pruebas. `WarehouseService.actor()` sigue siendo la autoridad por rol y canal. Cambia el esquema de la API de tienda: `calzarteCatalog` pasa de `JSON!` a `CalzarteCatalog!` (ver diseño). No cambian entidades, migraciones, Worker ni datos. Exclusiones: pagos (bypass de `metadata.simulated`), que requiere un cambio aparte.
