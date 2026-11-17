## Why
ECOMM-63: https://linear.app/joel-penaloza/issue/ECOMM-63

Al cerrar sesión, el login de Vendure 3.7 a veces conserva en `?redirect=` la página donde estaba la cuenta anterior, porque `router.invalidate()` y `navigate('/login')` compiten. La siguiente cuenta entra en esa página. Por ejemplo, un administrador de almacén abre «Vendedores» del superadministrador con su menú abierto. Además, el dashboard no borra el JWT al cerrar sesión. Al recargar, la API responde 401 con el token revocado (RNF-02) y la pantalla queda en blanco.

## What Changes
- Si inicia sesión una cuenta distinta a la última del navegador, el dashboard recarga directamente el área inicial de esa cuenta e ignora el `redirect` de la sesión anterior. La misma cuenta conserva su enlace.
- Un guardián de sesión se carga en el `index.html` antes del bundle:
  - al cerrar sesión, borra el JWT del navegador;
  - ante un 401 de la API de administración, borra el JWT y recarga una sola vez para mostrar el login.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `administrator-login`: entrada según el perfil al cambiar de cuenta y recuperación ante un token rechazado.

## Impact
- Dashboard: `multivendor` (`superadmin-navigation.tsx`, `superadmin-scope.ts`), `security/dashboard/session-guard.ts` y `vite.config.mts`.
- Sin cambios de API, migraciones ni datos. El servidor conserva el 401 para tokens alterados, caducados o revocados.
