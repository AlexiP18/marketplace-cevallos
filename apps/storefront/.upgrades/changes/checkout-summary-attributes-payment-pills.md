---
type: minor
areas:
  - checkout
  - account
---

## Intent

ECOMM-191: el checkout y el detalle del pedido ocupan menos espacio.
- El resumen del checkout muestra color, talla, capellada y suela de cada par con su etiqueta, en lugar del nombre largo de la variante.
- En el pago de cada taller, «Cupón» y «WhatsApp y preguntas» son viñetas cerradas al inicio; cada una despliega su bloque.
- En «Productos del pedido», el WhatsApp de cada taller es una viñeta compacta en la fila de su nombre.

## Invariants

- Las características salen de `cartLineAttributes` (`features/catalog/cart-line-model.mjs`), la misma regla del carrito lateral y del alistamiento de bodega. Sin opciones, se muestra el nombre de la variante.
- Solo una viñeta del taller queda abierta a la vez. El panel del cupón sigue montado al cerrarse, así no se pierde lo escrito.
- El cupón solo se ofrece mientras la parte del taller se puede pagar; el servidor sigue validándolo.
- La viñeta de WhatsApp del pedido tiene como nombre accesible «Escribir a {taller} por WhatsApp».

## Integration guidance

- La consulta del pedido del checkout (`features/checkout/graphql.ts`) trae `productVariant.options { name group { code } }`.
- `WhatsappPill` en `features/checkout/whatsapp-pay-link.tsx`: enlace compacto con `href`, `label` (nombre accesible) y `text` (texto visible).
- Claves nuevas:
  - `Checkout`: `summaryColor`, `summarySize`, `summaryUpper`, `summarySole`, `couponPill`, `couponPillApplied`, `whatsappPill` y `workshopExtrasLabel`;
  - `Account`: `workshopWhatsappPill`.

## Verification

- `npm test`, ESLint, tipos, build y `npm run upgrade:validate`.
- En el navegador: el resumen del checkout con pares de dos talleres, las viñetas del pago (abrir, cambiar de una a otra y aplicar un cupón) y el detalle de un pedido con WhatsApp del taller.
