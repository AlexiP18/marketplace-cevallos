## Why
ECOMM-116: https://linear.app/joel-penaloza/issue/ECOMM-116

El propietario pidió cuatro mejoras en el checkout:

- **Aviso en «Revisar y confirmar pedido»:** que hay como máximo 45 minutos para pagar, subir el comprobante y confirmar y acordar con el almacenista.
- **Contador:** el tiempo restante debe estar siempre a la vista.
- **Medios de pago:** separar en bloques PayPal, transferencia y billetera digital, según lo que ofrece cada taller.
- **PayPal:** sus botones pasaban por encima del encabezado al desplazarse. El iframe del SDK trae su propio `z-index`.

## What Changes
- **Aviso:** un recuadro destacado en «Revisar y confirmar» con el plazo y los tres pasos. Tras reservar, el texto cambia a «el tiempo ya corre».
- **Contador flotante** (`ReservationFloatingTimer`):
  - fijo en la esquina inferior derecha en el checkout, la confirmación y el detalle del pedido, mientras haya una reserva pendiente;
  - sigue la reserva que vence antes;
  - en los 5 minutos finales cambia a ámbar y lo anuncia una vez a los lectores de pantalla;
  - al reservar o liberar, la tienda emite `calzarte:reservation-changed` y los contadores se actualizan al instante.
- **Medios de pago:**
  - un bloque numerado por cada medio del taller (PayPal, billetera digital, transferencia), con «o» entre ellos;
  - el comprobante va en su propio bloque, aclarando que es para transferencia o billetera.
- **PayPal:** su contenedor tiene `isolation: isolate`, así que queda bajo el encabezado fijo.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `storefront-shopping`: requisito nuevo, «Plazo de pago visible y medios de pago separados».

## Impact
- **Tienda:**
  - `features/orders/reservation-countdown.tsx` y `reservation-clock.mjs`;
  - `features/checkout/routes/steps/review-step.tsx` y `manual-payment-panel.tsx`;
  - las páginas de confirmación y detalle del pedido;
  - mensajes es, en y de.
- **Backend:** sin cambios. El plazo lo fija el servidor (`RESERVATION_TTL_MINUTES`, 45), y el contador usa el vencimiento y la hora del servidor. El texto del aviso dice 45, igual que el aviso ya existente del carrito: si cambia la variable, hay que cambiar los textos.
- **Datos:** ninguno.
