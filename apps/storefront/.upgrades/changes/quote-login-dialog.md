---
type: patch
areas:
  - catalog
  - authentication
---

## Intent

ECOMM-99: en Mayorista B2B, el aviso para iniciar sesión dice «Inicia sesión para cotizar» y menciona la cédula o el RUC. Antes hablaba de comprar.

## Invariants

- `useLoginRequired()` sin argumentos sigue mostrando el aviso de compra.
- La elegibilidad para cotizar la decide el servidor (`wholesaleQuoteEligibility`).

## Integration guidance

- `useLoginRequired(purpose?: 'buy' | 'quote')` y `LoginRequiredDialog` aceptan `purpose`.
- Mensajes nuevos: `LoginRequired.quoteTitle` y `LoginRequired.quoteDescription`, en es/en/de.

## Verification

- Ejecutar `npm test` (`tests/shopping/login-required.test.mjs`).
- Sin sesión, pulsar «Consultar por WhatsApp» en `/storefront/catalogo?modo=b2b`.
