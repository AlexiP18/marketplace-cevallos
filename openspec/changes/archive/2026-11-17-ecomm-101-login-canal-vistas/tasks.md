## Implementation
- [x] 1.1 Guardián de sesión: olvidar el canal al iniciar y cerrar sesión, y reiniciar ante un 403 de arranque.
- [x] 1.2 Vistas previas a 1600 px.
- [x] 1.3 Pruebas y reproducción local.
- [x] 1.4 Checks completos y MR (despliegue y evidencia en ECOMM-101 tras el merge).

## Evidence
- **Producción (17/11):**
  - el log de nginx tiene ráfagas de 403 (4 reintentos) desde `/dashboard/login` y `/dashboard/digital-wallets`;
  - la foto de 4160×3120 tiene una vista previa de 4160×3120 y 2,1 MB.
- **Reproducción local:**
  - sesión de Nike con el canal de otro taller guardado: antes, spinner infinito; ahora, formulario de inicio de sesión;
  - login de Nike con el canal del superadmin guardado: entra a `/dashboard/products` con el canal `nike`.
- **Vista previa local:** una foto de 4000×3000 genera una de 1600×1200.
- **Checks:**
  - servidor: 238 pruebas;
  - tipos del servidor y del dashboard;
  - build del servidor, con el dashboard con el guardián nuevo;
  - `deployment-checks`;
  - `spec:validate`.
