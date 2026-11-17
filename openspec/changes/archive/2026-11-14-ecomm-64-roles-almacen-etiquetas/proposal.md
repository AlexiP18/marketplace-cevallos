## Why
ECOMM-64: https://linear.app/joel-penaloza/issue/ECOMM-64

Al preparar el almacén Nike en local aparecieron dos fallos:
- **Usuarios del almacén.** El administrador del almacén no podía crear bodegueros ni despachadores. `RoleService.create` exige `CreateAdministrator` en el canal, y ese permiso no forma parte del rol del almacén. Ningún almacén tenía roles `warehouse-*`.
- **Etiquetas.** El PDF que genera el Worker dejaba vacías la talla, la capellada y la suela, porque `ProductVariantService.findOne` no traduce las opciones de la variante.

## What Changes
- El rol de bodeguero o despachador se guarda directamente con sus permisos fijos y solo en el canal del almacén. La comprobación de que quien lo crea administra ese almacén no cambia.
- El PDF de etiquetas usa el nombre traducido de cada opción en el idioma de la petición.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `seller-management`: alta de bodeguero y despachador por el administrador del almacén.
- `label-design-printing`: variables de opción en el PDF generado.

## Impact
`multivendor` (`warehouse-user.service.ts`, sin dependencia de `RoleService`) y `labeling` (`label-pdf.service.ts`). Sin migraciones ni cambios de API.
