## Why
ECOMM-114: https://linear.app/joel-penaloza/issue/ECOMM-114

El propietario revisó el dashboard del superadministrador y pidió cuatro mejoras:

- **Cambio de contraseña:** pedir la actual, la nueva y la confirmación, y verificar que coincidan. Hoy el perfil usa `updateActiveAdministrator`, que cambia la contraseña sin pedir la actual.
- **Imágenes:** quitar la opción del menú Multivendedor al superadministrador, porque no está disponible para él.
- **Menú contraído:** los íconos no se ven bien. Los estilos del menú desplegado (relleno, altura mínima y etiqueta del grupo con opacidad) también se aplican en modo ícono.
- **Perspectivas:** «Últimos pedidos» y «Resumen de pedidos» deben ir cada uno en su fila. Además, hay que explicar por qué aparecen dos barras de desplazamiento: la tabla, en media columna y con alto fijo, tiene su propia barra horizontal y se sale de la tarjeta.

## What Changes
- **Contraseña:**
  - mutación `changeActiveAdministratorPassword(currentPassword, newPassword)`, que verifica la actual con `UserService.updatePassword` y aplica la política de 8 a 72 caracteres;
  - la API rechaza `updateActiveAdministrator` con `password`;
  - el perfil muestra «Cambiar contraseña» con contraseña actual, nueva y confirmación. Indica si coinciden y oculta el campo nativo.
- **Imágenes:** oculta para el superadministrador, como «Mi almacén» y «Cobros».
- **Menú contraído:** estilos propios del modo ícono (íconos centrados y cuadrados, etiqueta oculta).
- **Perspectivas:** un bloque sustituye la cuadrícula. Muestra en una columna Métricas, Resumen de pedidos y Últimos pedidos, con su alto natural. Conserva el selector de fechas y quita «Editar diseño».

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `administrator-login`: requisito nuevo, «Cambio de contraseña verificado».
- `admin-platform`: requisito nuevo, «Menú y Perspectivas del superadministrador».

## Impact
- **Backend:** `SecurityPlugin` añade la mutación, el servicio y un plugin de Apollo que bloquea `updateActiveAdministrator` con `password`. La verificación y la política se aplican en el servidor (RNF-08).
- **Dashboard:**
  - `security/dashboard` (bloque del perfil);
  - `statistics/dashboard/insights-rows.tsx`;
  - `multivendor/dashboard/navigation-scope.css` y `administration.css`.
- **Contrato:** `updateActiveAdministrator` ya no acepta `password`; la contraseña se cambia con la mutación nueva. Nadie más en el repositorio la usaba para eso. `reset:superadmin` usa el servicio directamente.
- **Datos y migraciones:** ninguno.
