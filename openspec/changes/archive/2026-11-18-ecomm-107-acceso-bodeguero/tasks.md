## Implementation
- [x] 1.1 `ReadChannel` en los roles Bodeguero y Despachador, y migración para los existentes.
- [x] 1.2 Guardián de sesión: 403 de arranque solo con sesión y en el usuario o el canal activo.
- [x] 1.3 Pruebas y reproducción local.
- [x] 1.4 Checks completos y MR.

## Evidence
- **Producción (18/11), bodeguero de Calzado Nuevo:**
  - `login` → `CurrentUser` con canal `dfsdfsd` y 5 permisos;
  - `activeChannel` → 200;
  - `channels` → 403 FORBIDDEN;
  - el administrador del almacén (31 permisos, con `ReadChannel`) → 200.
- **Local, bodeguero de Nike por el formulario:**
  - antes: se quedaba en `/dashboard/login`, con la marca de recarga por 403;
  - con `ReadChannel` (la misma actualización que la migración): entra a `/dashboard/warehouse/receipts`, «Recepción física y perchas», y las consultas después del login responden 200.
- **Checks:**
  - servidor: 252 pruebas, con 3 nuevas del guardián y de los roles;
  - tipos del servidor y del dashboard;
  - build;
  - `deployment-checks`;
  - `spec:validate`.
- **Revisión de GitLab Duo en !62:** la migración calcula los permisos en JavaScript (`withReadChannel` y `withoutReadChannel`), sin coma sobrante cuando la lista está vacía. Hay una prueba de `up()` y `down()` con una tabla `role` simulada, y se ejecutó contra el Postgres local dentro de una transacción revertida: añade, no duplica y `down()` lo quita.
- **Despliegue de !62 (`fa80122`):** la migración no se aplicó, porque el archivo exportaba también las funciones auxiliares y TypeORM las rechazó como migraciones («withReadChannel migration name is wrong»). Corregido en `fix/ecomm-107-migracion`:
  - las funciones pasan a `plugins/multivendor/warehouse-role-permissions.ts`;
  - la prueba `migrations.test.cjs` exige que cada archivo de migración exporte solo clases con timestamp;
  - TypeORM real contra la base local rechaza la versión desplegada y acepta la corregida;
  - checks: 253 pruebas, tipos y build.
