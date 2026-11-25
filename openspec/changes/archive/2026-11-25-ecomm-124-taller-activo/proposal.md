## Why
ECOMM-124: https://linear.app/joel-penaloza/issue/ECOMM-124

Auditoría externa (GrokBot/Cursor), hallazgos S1, S5, S7 y S8, verificados contra el código:

- **S1:** `registerSeller`, público, crea el administrador del taller con permisos de catálogo, pedidos, clientes y despacho aunque el perfil quede pendiente. Rechazar o suspender solo cambiaba el estado, y la bodega no lo revisaba.
- **S5:** no había límite de intentos en el registro, el inicio de sesión, el restablecimiento de contraseña ni los comprobantes.
- **S7:** el registro público aceptaba como logo cualquier asset existente, con contexto de superadministrador.
- **S8:** el registro respondía «Este correo ya está registrado», lo que permite enumerar cuentas.

## What Changes
- **Inicio de sesión del dashboard:** `SellerStatusAuthenticationStrategy` reemplaza a `native`. Con la contraseña correcta, el dueño o el personal de un taller pendiente, rechazado o suspendido recibe el motivo y no entra. Los usuarios que no son de un taller no cambian.
- **Rechazar o suspender:** cierra las sesiones del dueño y del personal (`SessionService.deleteSessionsByUser`).
- **Migración `1791778600000-revoke-inactive-seller-sessions`:** cierra las sesiones abiertas de usuarios cuyos talleres no están activos.
- **Bodega:** `WarehouseService.actor()` exige un taller activo, salvo al superadministrador.
- **Registro público:** no acepta `logoAssetId`; el logo se agrega luego en «Mi almacén». Si el correo ya existe, el mensaje no lo confirma; en la Admin API se mantiene el mensaje claro.
- **Límite de intentos** (`RateLimitInterceptor`, en memoria), ajustado en la revisión de la MR para que nadie bloquee a otros:
  - `login` y `authenticate`: cuentan solo los fallos, 10 por usuario y origen cada 15 minutos y 100 por usuario por hora. Desde otra conexión, la dueña de la cuenta sigue entrando;
  - restablecimiento de contraseña: 3 por correo por hora;
  - registro de cliente: 3 intentos por correo por hora, con un tope global de 100 cuentas creadas por hora (los intentos fallidos no cuentan);
  - registro de taller: 3 intentos por correo por hora, con topes globales de 20 talleres creados por hora y 50 por día;
  - comprobantes: 20 por sesión por hora;
  - en las peticiones que llegan desde el servidor de la tienda, el origen es ese servidor, así que el límite queda por usuario.
- **Sesiones en caché:** Vendure usa la caché de sesiones en memoria por proceso, y el despliegue reinicia la API. Las sesiones que borra la migración no siguen vigentes.
- **`verifyUserPassword`:** la estrategia la delega en la de Vendure.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `security`: requisitos nuevos, «Dashboard solo para talleres activos» y «Límite de intentos».
- `seller-management`: requisito nuevo, «Registro público sin assets ajenos ni enumeración de correos».

## Impact
- **Servidor:** `multivendor` (estrategia de inicio de sesión, revocación de sesiones y registro), `warehouse` (`actor`) y `security` (guard de límite).
- **Datos:** la migración solo borra sesiones de usuarios de talleres inactivos; no borra cuentas.
