## Backend
- `ScopedChannelSellerResolver` declara `channels`, `channel`, `sellers` y `seller` con los mismos decoradores `@Allow` que Vendure (`ReadSettings`/`ReadChannel` y `ReadSeller`). Al registrarse en el plugin, sustituye a los resolvers del núcleo.
- Los canales del usuario son los de `ctx.session.user.channelPermissions`, que Vendure arma a partir de sus roles. Los vendedores son los de esos canales, y se obtienen con `ChannelService.findAll(..., ['seller'])` sin acceder al repositorio.
- Para las listas se agrega `id: { in: [...] }` al filtro del cliente y se fuerza `filterOperator: 'AND'`. Sin canales, el filtro es `['-1']`, que no devuelve nada. El detalle de un id ajeno devuelve `null`, igual que un id inexistente.
- No se quitan `ReadSeller` ni `ReadChannel` del rol: el dashboard consulta el canal activo y su vendedor para configurar precios, idioma y moneda.

## Dashboard
- `SuperadminDashboardScope` agrega el atributo `data-warehouse-dashboard` cuando el usuario tiene canales y no es superadministrador. `navigation-scope.css` usa ese atributo para ocultar los subelementos `/sellers` y `/channels`.
- `warehouseCanVisit()` bloquea esas rutas y sus subrutas con «Sección no disponible». El almacén edita sus datos desde Multivendedor.

## Riesgos
- Si una versión futura de Vendure cambia la firma de estas consultas, el resolver propio la ocultaría. Las pruebas verifican los permisos y el comportamiento, pero conviene revisarlo al actualizar Vendure.
