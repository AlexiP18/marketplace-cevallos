## Why
ECOMM-75: https://linear.app/joel-penaloza/issue/ECOMM-75

- **«Cobros»:** el menú del superadministrador lo mostraba, aunque los cobros (PayPal y QR) son de cada almacén y su ruta respondía «Sección no disponible».
- **«Perspectivas»:** al pulsarla, el superadministrador volvía a «Vendedores», y el almacenista a «Productos». La redirección de bienvenida se aplicaba en cada visita a `/`, no solo al entrar.
- **Error en «Vendedores»:** en el entorno de desarrollo, la página mostró «useUserSettings must be used within a UserSettingsProvider» hasta recargar.

## What Changes
- «Cobros» se oculta al superadministrador (la ruta ya estaba bloqueada).
- La página de bienvenida (Vendedores para el superadministrador, Productos o Bodega para el almacén) se abre solo al entrar: una vez por administrador en la pestaña (`sessionStorage`). Después, «Perspectivas» se abre normalmente, también al recargar.
- El superadministrador ve en «Perspectivas» los datos generales del canal por defecto, donde están los pedidos de toda la tienda.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `vendor-channels`: alcance del dashboard del superadministrador.

## Impact
- `multivendor/dashboard`: `superadmin-navigation.tsx`, `superadmin-scope.ts` (`shouldRedirectToLanding`) y `navigation-scope.css`.
- Prueba en `test/superadmin-dashboard-scope.test.cjs`.
