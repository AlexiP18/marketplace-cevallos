## Why
ECOMM-101: https://linear.app/joel-penaloza/issue/ECOMM-101

En producción, un almacenista aprobado no podía entrar por el formulario del dashboard; solo por el botón del correo de aprobación.

**Causa:** el dashboard guarda en `localStorage` el token del último canal elegido y lo envía en cada consulta. Si en el navegador entró antes otro usuario (el superadministrador u otro taller), el usuario nuevo consulta un canal sin permisos. La API responde FORBIDDEN, que el plugin de seguridad devuelve como HTTP 403, y el dashboard se queda cargando o no termina el login. El botón del correo abre el dominio sin www, que tiene otro almacenamiento limpio.

Al revisar la subida de imágenes apareció otro defecto: las vistas previas no se reducían. `AssetServerPlugin` pasa `maxWidth: undefined` a `SharpAssetPreviewStrategy` y anula su límite de 1600 px, así que una foto de celular (4160×3120) generó una vista previa de 2,1 MB del mismo tamaño.

## What Changes
- **Guardián de sesión del dashboard:**
  - olvida el canal guardado al iniciar y al cerrar sesión, y Vendure guarda después el canal del usuario;
  - si las consultas de arranque (`CurrentUserInformation`, `ChannelInformation`) responden 403, borra la sesión y el canal y recarga una vez, para mostrar el formulario.
- **Vistas previas:** `previewMaxWidth` y `previewMaxHeight` de 1600 px explícitos.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `administrator-login`: inicio de sesión con el canal del usuario.
- `admin-platform`: vistas previas de imágenes limitadas.

## Impact
- **Código:** `security/dashboard/session-guard.ts` y `vendure-config.ts`.
- **Pruebas:** `test/dashboard-session-guard.test.cjs` y `test/asset-preview.test.cjs`.
- **Vistas previas existentes:** conservan su tamaño hasta regenerarlas. Las nuevas ya salen reducidas.
