## Why
ECOMM-123: https://linear.app/joel-penaloza/issue/ECOMM-123

El propietario pidió:

- **Paso 3:** ofrecer transferencia bancaria, billetera digital o PayPal, sin «Standard Payment».
- **«Pagar a cada taller»:** decirlo solo cuando hay productos de talleres distintos.
- **Paso 4:** detallar mejor el envío elegido en el paso 2.
- **Paso 5 nuevo, «Pago»:** con los datos del medio elegido y un botón de WhatsApp para coordinar con el vendedor.
- **Contador:** que siga visible en toda la tienda y se pueda minimizar a un círculo que marque el tiempo en su borde.

## What Changes
- **«Medio de pago»** (`payment-choice.mjs`):
  - tres opciones propias, transferencia, billetera y PayPal del taller;
  - una opción solo se puede elegir si la ofrecen todos los talleres del carrito, y si no, dice cuál taller no la recibe;
  - los métodos de Vendure ya no se listan;
  - el carrito informa `acceptsTransfer` y `acceptsWallet` por taller.
- **«Cada taller»:** el aviso, la tarjeta de pago, el botón de reservar y el aviso de 45 minutos solo lo mencionan con varios talleres. Con uno, el texto nombra al taller.
- **Revisión:** la tarjeta «Método de envío» muestra, por taller, el transportista, el servicio, el plazo y el precio elegidos (ECOMM-118), o el envío comunitario con quien consolida, junto con el costo y el destino.
- **Paso 5, «Pago»:**
  - al reservar, el checkout pasa a este paso, que muestra solo el medio elegido de cada taller;
  - un botón verde de WhatsApp por taller abre `wa.me` con un mensaje del pedido, el importe y el medio;
  - la reserva se recuerda por pedido en el navegador; sin ese registro, el paso usa el pedido activo y el plazo de su reserva;
  - nuevo campo `whatsapp` en `SellerPaymentInstruction`.
- **Contador global:**
  - se monta en el layout de la tienda y solo consulta si hay una reserva marcada;
  - comparte la lectura con el checkout;
  - enlaza a «Ir a pagar» y se minimiza a un círculo con anillo de progreso, y la preferencia se recuerda.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `storefront-shopping`: requisitos nuevos, «Medios de pago del taller en el checkout», «Revisión del envío y paso Pago» y «Contador de la reserva en toda la tienda».

## Impact
- **Depende de ECOMM-118 (!74):** la rama parte de la de envíos, actualizada con `main`. El detalle del transportista usa `marketplaceShippingOptions`.
- **Servidor:** `marketplace` (flags de medios por taller y tipo `SellerPaymentInstruction`), `multivendor` (`paymentWhatsapp`) y `warehouse` (instrucciones). Sin migraciones.
- **Tienda:** `features/checkout`, `features/orders` y el layout de la tienda.
