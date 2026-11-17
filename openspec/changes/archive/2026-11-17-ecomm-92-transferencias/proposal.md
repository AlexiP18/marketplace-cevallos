## Why
ECOMM-92: https://linear.app/joel-penaloza/issue/ECOMM-92

Se señaló que faltaba establecer de forma adecuada el pago por transferencia en la compra al detal. Los talleres ya tienen cuenta y transferencia activada, pero en el paso de pago la transferencia quedaba dentro de una opción con ícono de QR. Tras reservar, la cuenta aparecía al final como «O transfiere a esta cuenta», sin pasos, sin la referencia que se debe usar, sin el plazo y sin forma de copiar los datos.

## What Changes
- **Paso de pago:** «Pagar a cada taller: transferencia bancaria, billetera o PayPal», con el ícono de banco y los tres medios en ese orden.
- **Panel de cada taller:**
  - sección «Transferencia bancaria» con pasos numerados: transferir el importe exacto, escribir el código del pedido en la descripción, y adjuntar el comprobante antes del vencimiento de la reserva;
  - datos completos de la cuenta, con botones para copiar el número de cuenta, la cédula/RUC del titular, el importe y el código.
- **Comprobante:** la entidad financiera sugiere las instituciones activas del marketplace y admite texto libre.
- **Servidor:** consulta pública `financialInstitutionNames` con solo los nombres activos, sin espacios de relleno y sin repetidos.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `payment-methods`: transferencia bancaria guiada en la compra al detal.

## Impact
- **Servidor:**
  - `SellerProfileService.activeFinancialInstitutionNames`;
  - consulta y resolver públicos;
  - prueba `test/financial-institution-names.test.cjs`.
- **Tienda:**
  - `checkout/routes/actions.ts` (`getPaymentInstructions` con código, plazo e instituciones);
  - `manual-payment-panel.tsx`, `payment-step.tsx` y el nuevo `checkout/copy-button.tsx`;
  - `catalog/proof-upload.tsx`;
  - mensajes de Checkout en es/en/de;
  - prueba `tests/checkout/bank-transfer.test.mjs`;
  - nota de actualización `bank-transfer-payment.md`.
