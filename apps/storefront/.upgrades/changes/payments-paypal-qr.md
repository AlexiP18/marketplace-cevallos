---
type: minor
areas:
  - checkout
  - seller
  - catalog
---

## Intent

Cobrar con PayPal real y con billeteras digitales de Ecuador mediante el QR de cada taller, y retirar PayPhone. El comprobante pasa a ser uno por taller.

## Invariants

- La tienda nunca liquida pagos: PayPal se captura y verifica en el servidor y los comprobantes los aprueba cada taller en Bodega.
- `placeOrder` ya no añade `simulated: true`; en desarrollo la simulación de PayPal se pide de forma explícita y solo el backend con `APP_ENV=dev` la acepta.
- El comprobante se envía con `channelCode` y el importe del taller (`submitActiveOrderPaymentProof`); el total del carrito ya no se acepta.

## Integration guidance

El paso de pago ofrece «Billetera digital (QR) o transferencia» (`bank-proof`) y los métodos de Vendure. En la revisión, la opción manual reserva y muestra `ManualPaymentPanel` (consulta `activeOrderPaymentInstructions`), con un `ProofUpload` controlado por taller; el carrito ya no redacta un comprobante global. Cada taller con PayPal muestra su `PayPalButton` dentro del panel: el SDK oficial se carga por Client ID en su propio `data-namespace`, el pedido se crea con `createSellerPayPalOrder` y se confirma con `captureSellerPayPalOrder`. El método PayPal de Vendure ya no se ofrece en la tienda. El registro de vendedores pierde las modalidades Payphone y DeUna; PayPal y los QR (DeUna, Peigo) se configuran en «Cobros» del dashboard tras la aprobación. Publica API y tienda juntas.

## Verification

Ejecutar upgrade:validate, pruebas, lint y tipos. Con credenciales sandbox de PayPal, completar un pago y comprobar que el pedido queda liquidado; con un taller con QR, reservar, ver QR e importe por taller y enviar un comprobante por taller.
