## Why
ECOMM-130: https://linear.app/joel-penaloza/issue/ECOMM-130

Auditoría externa, hallazgos S10, S11, S13 y A3:

- **S10:** `APP_ENV=dev` apaga los controles de producción y habilita el pago simulado.
- **S11:** el enlace de cobro de la billetera aceptaba cualquier dominio https.
- **S13:** GraphiQL se registraba siempre.
- **A3:** no estaba documentado que la imagen Docker corre el Worker.

## What Changes
- **S10:** el servidor no arranca si `APP_ENV=dev` y `PUBLIC_API_ORIGIN` es un origen https público.
- **S11:**
  - un enlace de cobro nuevo o cambiado debe ser de un dominio de su billetera: DeUna (`deuna.app`, `deuna.com.ec`, `deuna.ec`, `pichincha.com`) o Peigo (`peigo.com.ec`, `peigo.app`, `peigo.com`), con subdominios;
  - los enlaces ya guardados se conservan al editar otra cosa, para no cortar cobros vigentes;
  - la tienda sigue mostrando el dominio del enlace.
- **S13:** `GraphiqlPlugin` solo en desarrollo.
- **A3:** comentario en el `Dockerfile`.
- Quedan anotados para después: S14 (rotación del JWT), S12 (xlsx desde CDN) y el token del dashboard en cookie.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `security`: requisito nuevo, «Configuración de producción sin modo de desarrollo».
- `seller-management`: requisito nuevo, «Enlace de cobro de la billetera de su dominio».

## Impact
- **Servidor:** `vendure-config.ts`, `multivendor` (billeteras) y `Dockerfile`. Sin migraciones.
- **Dominios de las billeteras:** pendientes de confirmar con enlaces reales de DeUna y Peigo. Se cambian en `WALLET_LINK_DOMAINS`.
