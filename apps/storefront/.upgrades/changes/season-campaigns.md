---
type: minor
areas:
  - campaigns
  - catalog
  - checkout
---

## Intent

ECOMM-235 muestra en la tienda las campañas de temporada del superadministrador: un aviso sobre el encabezado, el precio con descuento en las tarjetas de los talleres que se sumaron, un bloque en la ficha y una nota en el resumen del pago cuando el envío gratis cubre solo una parte.

## Invariants

- El descuento y el envío gratis los calcula el servidor; la tienda solo los anuncia. El precio de la tarjeta redondea como Vendure (`value + Math.round(-value × % / 100)`).
- `getActiveCampaigns()` usa caché de minutos con la etiqueta `campaigns` y devuelve `[]` si la API falla: la tienda sigue sin campañas.
- El aviso y el bloque de la ficha van dentro de `Suspense` con `fallback={null}` y no frenan la página.
- La etiqueta de la tarjeta lleva ícono y texto («-15 %») y un texto para lectores de pantalla con la campaña; el precio normal tachado tiene su propio texto oculto.

## Integration guidance

- Feature nuevo `features/campaigns` con el espacio de mensajes `Campaigns` (registrado en `site/i18n/messages.ts`, `eslint.config.mjs` y `.upgrades/areas.json`).
- `ProductCard` recibe `campaign?: CardCampaign` y `ProductCardPrice` recibe `discountPercent`. `ProductGrid`, `FeaturedProducts`, `RelatedProducts` y `ProductCarousel` los pasan con `campaignsByWorkshop`.
- `ProductCampaign` va en la ficha después de `ProductWorkshop`; `CampaignBanner`, en `site/locale-layout.tsx` antes de `Navbar`.
- Textos nuevos en `Product`: `campaignBadge`, `campaignBadgeLabel`, `campaignRegularPrice` y `campaignPrice`; en `Checkout`: `freeShippingCoversPart`.

## Verification

- `tests/campaigns/season-campaigns-ecomm235.test.mjs`, tipos, ESLint y `npm run upgrade:validate`.
- En el navegador, contra una copia de la base: aviso, tarjetas, ficha y resumen del pago de 382 a 1280 px, claro y oscuro, con axe.
