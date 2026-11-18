## Why
ECOMM-107: https://linear.app/joel-penaloza/issue/ECOMM-107

El bodeguero que creó el almacén «Calzado Nuevo» no podía entrar al dashboard por el formulario.

- **El inicio de sesión funcionaba:** la API devolvía el usuario con su canal.
- **El arranque fallaba:** la lista de canales, que el dashboard consulta al arrancar, exige `ReadChannel`. Los roles Bodeguero y Despachador no lo tienen, y respondía 403.
- **El guardián de sesión** (ECOMM-101) trata un 403 en `ChannelInformation` como sesión inválida y devolvía al usuario al formulario.

No hace falta correo de confirmación: los usuarios del almacén son administradores.

## What Changes
- **Roles Bodeguero y Despachador:** incluyen `ReadChannel`. La lista ya está limitada a los canales del usuario (`ScopedChannelSellerResolver`).
- **Migración `1791777900000`:** añade `ReadChannel` a los roles de bodega existentes, sin duplicarlo.
- **Guardián de sesión:** solo cierra la sesión por un 403 de arranque si la petición llevaba sesión (`authorization`) y era `CurrentUserInformation` o `ChannelInformation` con `activeChannel`. La lista de canales y las consultas anónimas del formulario ya no la cierran ni gastan la recarga.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `administrator-login`: inicio de sesión con el canal del usuario, también para el personal del almacén.

## Impact
- **Código:**
  - `multivendor/services/warehouse-user.service.ts`;
  - `security/dashboard/session-guard.ts`;
  - migración `1791777900000-warehouse-roles-read-channel.ts`.
- **Pruebas:** `test/dashboard-session-guard.test.cjs` y `test/warehouse-users.test.cjs`.
