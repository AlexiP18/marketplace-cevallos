## Why
ECOMM-97: https://linear.app/joel-penaloza/issue/ECOMM-97

Se pidió incluir en los correos transaccionales (ECOMM-87) los logos de la tienda. Los 11 correos mostraban «CalzArte» como texto. Los logos de la tienda son SVG, que Gmail y Outlook no muestran.

## What Changes
- **Encabezado:** el logo horizontal en una caja blanca sobre la franja azul (como la barra de la tienda), con enlace a la tienda. El lema queda en «Calzado de talleres locales», porque el logo ya dice «GAD Cevallos HUB».
- **Pie:** el isotipo sobre «¿Necesitas ayuda?».
- **Imágenes:** PNG a doble resolución generados desde los SVG de la tienda (`scripts/email-logos.mjs`) y publicados por la tienda en `/brand/email/`.
- **URLs:** `emailGlobals` expone `emailLogoUrl` y `emailIconUrl` desde `STOREFRONT_URL`.
- **Texto alternativo:** «CalzArte» en blanco cuando el cliente bloquea las imágenes.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `transactional-emails` (ECOMM-87): marca de la tienda en los correos.

## Impact
- **Servidor:**
  - las 11 plantillas en `static/email/templates/*/body.hbs` y su README;
  - `notifications/email-format.ts`;
  - `scripts/email-logos.mjs`;
  - la prueba `test/transactional-emails.test.cjs`.
- **Tienda:** `public/brand/email/calzarte-header.png` (6,6 KB) y `calzarte-icon.png` (2,4 KB).
- **RGE Studio:** los diseños guardados siguen sin logo; queda documentado como pendiente al reexportar.
