## Implementation
- [x] 1.1 Mutación `changeActiveAdministratorPassword`, servicio y bloqueo de `updateActiveAdministrator` con `password`.
- [x] 1.2 Bloque «Cambiar contraseña» en el perfil y ocultación del campo nativo.
- [x] 1.3 «Imágenes» oculta al superadministrador y estilos del menú contraído.
- [x] 1.4 Perspectivas en filas, con el selector de fechas y sin «Editar diseño».
- [x] 1.5 Pruebas, tipos, build y comprobación en el navegador.

## Evidence
- **Navegador (dashboard local, superadministrador):**
  - el perfil oculta el campo nativo y muestra «Cambiar contraseña»;
  - con la confirmación distinta: «Las contraseñas no coinciden» y no se envía;
  - con la actual incorrecta: «La contraseña actual no es correcta.»;
  - Perspectivas: Métricas, Resumen de pedidos y Últimos pedidos en filas, sin «Editar diseño» y sin elementos con desplazamiento propio;
  - menú contraído: íconos centrados y etiqueta del grupo con opacidad 0;
  - «Imágenes» no aparece.
- **API local:**
  - `updateActiveAdministrator` con `password` devuelve `BAD_USER_INPUT`, y sin `password` sigue funcionando;
  - `changeActiveAdministratorPassword` cambió la contraseña: se inició sesión con la nueva y luego se restauró la original.
- **Pruebas:** `npm run test:security` (12), `test:architecture` y `superadmin-dashboard-scope`.
- **Tipos y build:** `check-types:dashboard` sin errores propios y `npm run build` del servidor correcto.
- **Revisión de la MR:** el bloqueo de `updateActiveAdministrator` también recorre los fragmentos (`...F` y `... on Mutation`) y los valores por defecto de las variables. Probado en `administrator-password.test.cjs` y contra la API local: un fragmento con `password` devuelve `BAD_USER_INPUT`.
