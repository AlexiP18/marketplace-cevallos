---
type: minor
areas:
  - catalog
  - account
  - checkout
---

## Intent

ECOMM-189: cambios en el carrito lateral, la verificación de correo y el detalle del pedido.
- El carrito lateral tiene cabecera y pie fijos, y cada par se aumenta, disminuye o quita desde ahí.
- El enlace de verificación vence a los 15 minutos, y la tienda permite pedir otro.
- En el detalle del pedido:
  - la fecha va en una sola fila;
  - un modal avisa cuando el taller aprueba el pago;
  - un bloque y un aviso flotante dicen «Todos los pagos fueron confirmados»;
  - cada taller tiene su botón de WhatsApp.

## Invariants

- El servidor valida las existencias y la reserva de cada cambio de cantidad. La tienda solo muestra su mensaje junto al par.
- Pedir otro enlace de verificación responde igual exista o no la cuenta. Solo el límite de intentos se informa aparte.
- El modal de pago aprobado sale una vez por pedido de taller en el navegador (`calzarte:payment-approved-announced`), y solo para comprobantes aprobados sin despachar. PayPal no lo abre.
- El aviso flotante de pagos confirmados sale una vez por pedido (`calzarte:payments-confirmed-announced`).
- El botón de WhatsApp aparece solo si el taller publica su número en su página.

## Integration guidance

- `changeCatalogCartLine(lineId, quantity)` en `features/catalog/actions.ts`: con cantidad 0 quita la línea.
- `ResendVerification` en `features/authentication/routes/verify/resend-verification.tsx`: lo usan `verify` y `verify-pending`.
- `features/orders/payment-notice.tsx` exporta:
  - `usePaymentApprovedNotice` y `PaymentApprovedDialog`, usados por `OrderProgressBadge` y `ShipmentWatcher`;
  - `PaymentsConfirmed`, usado en el detalle del pedido.

  Las reglas están en `payment-rules.mjs`.
- Campos nuevos de la Shop API:
  - `MarketplaceWorkshopProgress.approvedAt`;
  - `Order.marketplaceWorkshopWhatsapp { code whatsapp }`.
- Claves nuevas:
  - `Catalog`: `decreaseLine`, `increaseLine`, `removeLine`, `removeLineShort` y `cartLineError`;
  - `OrderProgress`: `approved*` y `confirmed*`;
  - `Account`: `workshopWhatsapp` y `workshopWhatsappMessage`;
  - `Verify`: `resend.*`.

## Verification

- `npm test`, ESLint, tipos, build y `npm run upgrade:validate`.
- En el navegador:
  - el carrito lateral con varios pares (desplazar, aumentar, disminuir y quitar);
  - el detalle de un pedido con el pago en revisión mientras el taller lo aprueba.
