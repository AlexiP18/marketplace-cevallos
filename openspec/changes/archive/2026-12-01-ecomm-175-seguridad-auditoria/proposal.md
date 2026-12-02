## Why
ECOMM-175: https://linear.app/joel-penaloza/issue/ECOMM-175

Hallazgos de la auditoría de la rama ECOMM-170 a 174:

- **N1:** la Shop API abría sesión a usuarios de talleres inactivos. Vendure no separa las sesiones por API, así que esa sesión servía en el dashboard.
- **B4:** cambiar la contraseña no cerraba las otras sesiones del cliente.
- **B8:** un cliente bloqueado no podía restablecer su contraseña, porque Vendure revertía el cambio.
- **B1:** los cupones se podían probar por fuerza bruta, y el mensaje decía si el código existía.
- **B5:** «Mis pedidos» hacía una consulta por pedido.

## What Changes
- **Inicio de sesión de la tienda** (`CustomerReputationAuthenticationStrategy`):
  - rechaza a los usuarios con un `administrator`;
  - durante `resetPassword` deja pasar al cliente bloqueado.
- **`CustomerPasswordSessionsInterceptor`:**
  - cierra todas las sesiones al restablecer la contraseña;
  - cierra las demás al cambiarla desde el perfil.
- **Cupones:** regla `applyWorkshopCoupon` (10 fallos por hora y sesión, 60 por origen) y un solo mensaje de cupón inválido.
- **`PurchaseStateService.childStates`:** junta los pedidos de una petición en una consulta.

## Impact
- **Contratos:** sin cambios de esquema.
- **Sin migraciones.**
- **Comportamiento:** los administradores ya no pueden iniciar sesión en la tienda.
