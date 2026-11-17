## Bienvenida una sola vez
- Antes, un efecto llevaba `/` a la página de bienvenida cada vez que cambiaba la ruta, por lo que «Perspectivas» (`/`) era inalcanzable.
- Ahora la bienvenida se marca como hecha en `sessionStorage` (`calzarte-dashboard-landed`) cuando el administrador ya está en una página distinta de `/` y de `/login`.
- No se marca antes: la traza del login mostró `/login?redirect=/` → `/` → `/seller-profiles`. Si se marcara en el primer `/`, una nueva navegación de Vendure a `/` dejaría al usuario en «Perspectivas» al entrar.
- Otra cuenta en la misma pestaña recibe su bienvenida, porque la clave guarda el id del administrador. El cambio de cuenta ya recarga la página (ECOMM-63).

## «Cobros»
`navigation-scope.css` oculta `a[href$="/digital-wallets"]` bajo `[data-superadmin-dashboard]`. `superadminCanVisit` ya rechazaba la ruta.

## Error de contexto en «Vendedores»
- No se reprodujo con la página recién cargada: inicio de sesión directo, cambio de cuenta, móvil, detalle, edición y alta de vendedores.
- Apareció solo después de que Vite recargara en caliente un módulo del SDK del dashboard (`use-job-queue-polling…js?t=…`) mientras se editaban archivos y se compilaba el servidor con el entorno de desarrollo abierto. Esa recarga crea una segunda instancia del módulo, y el componente `DateTime` deja de encontrar el `UserSettingsProvider` de la primera.
- Recargar la página lo corrige. El build de producción no tiene recarga en caliente; la entrada única del SDK está cubierta por `test:dashboard`.
- No se agregó una mitigación especulativa en `vite.config.mts`.
