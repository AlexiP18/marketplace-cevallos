## Why
ECOMM-51: https://linear.app/joel-penaloza/issue/ECOMM-51
Las operaciones GraphQL de bodega se declaraban con `Permission.Authenticated` y dependían solo de `WarehouseService.actor()` para limitar el rol. La comprobación actual es correcta (los 15 métodos públicos del servicio la invocan), pero una operación nueva sin ella quedaría abierta a cualquier usuario autenticado, incluidos clientes.

## What Changes
- Declarar en el resolver el permiso de Vendure que corresponde a los roles que el servicio ya acepta: `ManageWarehouseDispatch`, `ReadOrder`, `ReadProduct` o `UpdateSeller`.
- Añadir una prueba que fija el permiso de cada operación y falla si se agrega una sin declararlo.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
Ninguna. Se declara `skip_specs: true`: es un endurecimiento que preserva el comportamiento esperado de `warehouse-operations`; no introduce ni cambia un requisito funcional.

## Impact
Solo `apps/server/src/plugins/warehouse/api/warehouse.resolver.ts` y su prueba. `WarehouseService.actor()` sigue siendo la autoridad por rol y canal. No cambian esquema GraphQL, entidades, migraciones, Worker, dashboard ni datos. Exclusiones: pagos (bypass de `metadata.simulated`), que requiere un cambio aparte.
