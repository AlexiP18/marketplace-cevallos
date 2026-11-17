---
type: minor
areas:
  - checkout
  - catalog
---

## Intent

ECOMM-92 hace de la transferencia bancaria una forma de pago clara en la compra al detal. El paso de pago la nombra primero, junto a billetera y PayPal. El panel de cada taller da pasos numerados (importe exacto, código del pedido como referencia, comprobante antes del vencimiento), los datos completos de la cuenta con botones para copiarlos, y sugerencias de entidad financiera en el comprobante.

## Invariants

- El comprobante se envía igual (`submitActiveOrderPaymentProof`) y el taller lo sigue revisando en Bodega.
- El importe de cada taller lo decide el servidor.
- El plazo es el de la reserva; si no se conoce, el paso no muestra fecha.
- La entidad financiera admite texto libre.

## Integration guidance

`getPaymentInstructions` devuelve ahora un objeto con:
- `instructions`;
- `orderCode` (de `activeOrder`);
- `expiresAt` (del resultado de `marketplaceCheckoutJob`);
- `institutions` (de la consulta pública `financialInstitutionNames`, ECOMM-92).

Quien llame a la acción debe leer `instructions` del resultado. `ProofUpload` acepta la prop opcional `institutions`. `CopyButton` vive en `features/checkout/copy-button.tsx`.

## Verification

- Checkout en el navegador con un cliente de prueba: opción de pago, panel de transferencia con código, plazo y botones de copiar, y 421 sugerencias de entidad.
- Pruebas `tests/checkout/bank-transfer.test.mjs`, tipos, ESLint, build y `npm run upgrade:validate`.
