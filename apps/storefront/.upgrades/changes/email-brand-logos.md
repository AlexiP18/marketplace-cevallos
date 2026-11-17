---
type: patch
areas:
  - site
---

## Intent

ECOMM-97 publica los logos de la tienda en PNG para los correos transaccionales: `public/brand/email/calzarte-header.png` (logo horizontal en caja blanca, 400×152) y `public/brand/email/calzarte-icon.png` (isotipo, 83×96).

## Invariants

- **Origen:** los PNG se generan desde `public/brand/*.svg` con `node apps/server/scripts/email-logos.mjs`; no se editan a mano.
- **Ruta:** los correos los cargan desde `STOREFRONT_URL/brand/email/…`, así que esa ruta debe seguir siendo pública y sin prefijo de idioma.

## Integration guidance

- Si cambia un logo SVG, vuelve a ejecutar el script y publica los PNG nuevos.
- No muevas ni renombres `public/brand/email/` sin actualizar `emailGlobals` en el servidor.

## Verification

- Comprobar que `GET /brand/email/calzarte-header.png` y `/brand/email/calzarte-icon.png` responden 200 `image/png`.
- Ejecutar `npm run upgrade:validate`.
