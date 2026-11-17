---
type: minor
areas:
  - catalog
  - seller
  - account
  - authentication
---

## Intent

ECOMM-93: Mayorista B2B ya no muestra precios. Un aviso explica que se negocian con cada taller por contacto directo, y cotizar por WhatsApp exige sesión y una cédula o RUC válida en la cuenta.

## Invariants

- La compra al detal y la ficha del producto no cambian.
- La identificación la valida el servidor al guardarla.
- El mensaje de cotización lleva tallas y pares, sin precios.

## Integration guidance

- `WholesaleQuote` (`features/catalog/components/wholesale-quote.tsx`) reemplaza al botón de WhatsApp en las tarjetas mayoristas y consulta `wholesaleQuoteEligibility()`.
- `IdentificationPrompt` vuelve para pedir la cédula o el RUC al cotizar.
- `WholesaleWhatsappCurve` ya no tiene `total`. El mensaje usa `whatsappWholesaleTotal` con `{count}` y la nueva clave `whatsappWholesaleAskPrice`.
- `Catalog.wholesalePrice` se reemplaza por `wholesalePriceNegotiable` y `wholesaleNegotiateHint`.
- El aviso usa los estilos `.wholesale-notice`.

## Verification

- En el navegador: aviso visible, ningún precio en el catálogo mayorista, pedido de cédula y luego el enlace de WhatsApp, y el mensaje de la curva sin precios.
- Pruebas `tests/catalog/wholesale-no-prices.test.mjs`, tipos, ESLint, build y `npm run upgrade:validate`.
