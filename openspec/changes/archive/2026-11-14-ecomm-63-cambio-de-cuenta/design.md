## Cambio de cuenta
`SuperadminDashboardScope` (proveedor de layout) guarda en `localStorage` el id del último administrador autenticado (`calzarte-dashboard-last-administrator`). Si el id actual difiere del guardado, `landingAfterAccountSwitch()` devuelve el área inicial del perfil y el layout ejecuta `location.replace()` a esa ruta.

Se descartaron dos enfoques porque competían con la navegación posterior al login de Vendure:
- **Corregir con el router.** Mientras la página de login sigue montada, su `<Navigate to={redirect}>` y la ruta de destino vuelven a navegar. Las pruebas en el navegador mostraron que el destino se perdía, y en el caso del superadministrador ambas navegaciones rebotaban sin fin (100 % de CPU).
- **Quitar `redirect` desde la página de login.** Navegar desde el login provocó pantallas en blanco.

La recarga es determinista y además descarta la caché de consultas y las preferencias de la cuenta anterior. Sin `localStorage` disponible no se compara la cuenta y se conserva el comportamiento de Vendure.

## Guardián de sesión
`installDashboardSessionGuard()` envuelve `window.fetch` y solo actúa sobre `/admin-api`:
- `mutation logout` con respuesta correcta → borra `vendure-session-token`;
- HTTP 401 → borra el token y recarga una sola vez (bandera en `sessionStorage`), hasta que una respuesta correcta restablece la bandera.

La función es autocontenida: `vite.config.mts` la serializa en un `<script>` clásico previo al bundle, para que cubra la primera consulta del dashboard. No usa servicios del backend ni secretos.

## Riesgos
- Una recarga de la página tras el login cuando cambia la cuenta.
- La pantalla en blanco intermitente al forzar una recarga completa de `/login?redirect=…` justo después de cerrar sesión ocurre también con el código original y queda fuera de alcance.
