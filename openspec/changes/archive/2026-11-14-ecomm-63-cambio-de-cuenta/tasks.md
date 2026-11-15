## Implementation
- [x] 1.1 Ir al área inicial de la cuenta cuando cambia el administrador del navegador.
- [x] 1.2 Guardián de sesión: borrar el JWT al cerrar sesión y recuperar el login ante un 401.
- [x] 1.3 Pruebas unitarias y de entrada del dashboard, build y validación de OpenSpec.
- [x] 1.4 Verificación en el navegador con cuentas de superadministrador y de almacén.
- [x] 1.5 Publicar MR (!16) y registrar evidencia en ECOMM-63.

## Evidence
- 1.3: `node --test test/*.test.cjs` → 115 aprobadas (`login-landing`, `dashboard-session-guard`, `dashboard-entry`). `npm run check-types:dashboard` y `npm run build -w server` sin errores. El `index.html` de producción incluye el guardián.
- 1.4: dashboard local (Vite) controlado por CDP:
  - con un `?redirect=` de la otra cuenta, 7/7 casos correctos: almacén → `/products`, superadministrador → `/seller-profiles`, la misma cuenta conserva su enlace;
  - con cierre de sesión desde el menú, 8/8 casos sin bloqueos;
  - con el token revocado, el login aparece en lugar de la pantalla en blanco.
- 1.5: MR !16 (pipeline #3068685906 aprobado). Evidencia en ECOMM-63.
- No verificado: producción (sin desplegar). Fuera de alcance: la pantalla en blanco intermitente al recargar `/login?redirect=…` justo después de cerrar sesión, también presente con el código original.
