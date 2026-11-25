## Implementation
- [x] 1.1 Arranque bloqueado con `APP_ENV=dev` y origen público.
- [x] 1.2 Dominios de los enlaces de billetera.
- [x] 1.3 GraphiQL solo en desarrollo.
- [x] 1.4 Dockerfile documentado.
- [x] 1.5 Pruebas y compilación.

## Evidence
- **Arranque bloqueado:** cargar `vendure-config` con `APP_ENV=dev` y `PUBLIC_API_ORIGIN=https://marketplace-cevallos.com` da «APP_ENV=dev no se permite con un PUBLIC_API_ORIGIN público…». Sin `PUBLIC_API_ORIGIN` (desarrollo local y CI) arranca igual que antes.
- **Pruebas:** `test/hardening-audit.test.cjs` (2) y `digital-wallets`. El conjunto completo del servidor con `APP_ENV=dev` da 283 en verde.
- **Compilación:** `npm run build -w server` correcta.
- **Pendiente:** confirmar con el propietario los dominios reales de los enlaces de DeUna y Peigo.
