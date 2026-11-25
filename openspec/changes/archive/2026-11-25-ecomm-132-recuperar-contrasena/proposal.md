## Why
ECOMM-132: https://linear.app/joel-penaloza/issue/ECOMM-132

El inicio de sesión del dashboard no tiene «¿Olvidaste tu contraseña?». Vendure solo trae ese flujo para los clientes de la tienda. Un dueño de taller o un miembro de su personal que olvida la contraseña depende del superadministrador.

## What Changes
- **Admin API** (`SecurityPlugin`):
  - `requestAdministratorPasswordReset(emailAddress)` es pública y siempre responde `true`. Usa `UserService.setPasswordResetToken`, que desde la Admin API busca solo administradores, y publica `AdministratorPasswordResetEvent`.
  - `resetAdministratorPassword(token, password)` es pública. Acepta solo tokens de administradores activos y emitidos hace menos de una hora: se toma el `updatedAt` del método de acceso, porque Vendure da 7 días a los clientes. Aplica la política de contraseñas con `UserService.resetPasswordByToken` y cierra las sesiones de la cuenta.
- **Límite de intentos:**
  - al pedir el enlace: 3 por hora por correo y 10 por hora por conexión;
  - al usarlo: 10 fallos cada 15 minutos por conexión.
- **Correo** `administrator-password-reset`, generado desde la plantilla `password-reset` de RGE Studio. El enlace lleva el token en el fragmento: `/dashboard/login#restablecer=…`. El fragmento no llega al servidor ni al encabezado `Referer`.
- **Dashboard:** extensión `login.afterForm` con el enlace y dos diálogos, «Restablecer contraseña» y «Nueva contraseña». El token se borra de la barra de direcciones apenas se lee.

## Impact
- **Sin migraciones.** Se reutiliza el campo `passwordResetToken` de Vendure.
- **Correos:** pasan de 17 a 18 tipos.
