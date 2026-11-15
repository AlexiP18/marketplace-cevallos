## Why
ECOMM-60: https://linear.app/joel-penaloza/issue/ECOMM-60

Los cobros no son fiables. La tienda no integra PayPal: sin `paypalOrderId` envía `simulated: true` y el backend liquida el pago; PayPhone hace lo mismo. Producción ya tiene dos pagos «Settled» de $59,99 simulados. El pago manual guarda un único comprobante por el total del carrito y lo copia a cada taller, aunque cada taller cobra en su propia cuenta. En Ecuador los compradores pagan con billeteras digitales mediante código QR, y cada taller tiene el suyo.

## What Changes
- PayPal propio de cada taller: el administrador del taller conecta su PayPal Business desde «Cobros» del dashboard (guía paso a paso y verificación con PayPal antes de guardar; el secreto se cifra con AES-256-GCM). En el checkout, cada taller con PayPal ofrece su botón; el servidor crea el pedido de PayPal por el importe del pedido de ese taller, lo captura y solo registra el pago si coinciden importe, moneda y pedido. El PayPal único de la plataforma deja de ofrecerse en la tienda. Fuera de desarrollo no existe pago simulado.
- Billeteras digitales por QR: cada taller registra en «Cobros» del dashboard sus QR de una lista fija (DeUna y Peigo). El checkout muestra, por taller, su QR, sus datos de transferencia y el importe exacto de su parte.
- Comprobante por taller: el comprador sube un comprobante por taller con el importe de ese taller; cada despachador valida solo el suyo (flujo de Bodega existente).
- PayPhone se retira: controlador, método configurado (se deshabilita por migración, sin borrar datos) y opción del registro de vendedores.
- Modalidades de pago del vendedor: se eliminan `payphone` y `deuna`; aceptar billetera digital se deduce de tener al menos un QR.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `payment-methods`: controladores disponibles, credenciales, confirmación con PayPal y retirada de la simulación.
- `storefront-shopping`: comprobante por taller e instrucciones de pago con QR.
- `seller-management`: billeteras digitales del taller.

## Impact
Backend (`payments`, `multivendor`, `marketplace`, `warehouse`), dashboard (perfil del vendedor), storefront (checkout, registro de vendedores), una migración y contratos GraphQL (`PaymentModalities`, `submitActiveOrderPaymentProof`, consultas nuevas de pago). La API y la tienda se publican juntas. Fuera de alcance: confirmación automática de billeteras (requiere convenios con cada proveedor), reembolsos y el método `standard-payment` de prueba que sigue habilitado en producción.
