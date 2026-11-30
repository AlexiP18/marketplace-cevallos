## Why
ECOMM-155: https://linear.app/joel-penaloza/issue/ECOMM-155

- La cabecera del pedido en «Mis pedidos» solo tenía el código y la fecha, con los badges apilados a la derecha.
- Los contadores del checkout no decían de qué taller era cada pedido.
- El flotante mostraba un solo reloj aunque un taller hubiera dado más tiempo.

## What Changes
- **Cabecera del pedido** (`order-detail.tsx`):
  - el código grande con la fecha y hora (en la hora de Ecuador, `formatTime`);
  - el avance;
  - una fila de datos: total, pares y productos, talleres, envío y medio.
- **Avance** (`OrderProgressBadge`): el estado general y «en vivo» en una fila; cada taller en una tarjeta con su nombre y su badge.
- **Reservas:** `MarketplaceOrderReservation.workshop` (`SellerProfileService.findByChannel`).
- **Contador del checkout:** cada bloque muestra el taller y el código.
- **Contador flotante:**
  - un temporizador por plazo (`pendingTimers`), con los talleres que vencen a la vez;
  - minimizado, el que vence antes;
  - `formatClock` muestra horas.

## Impact
- **Contratos:** un campo nullable en la API.
- **Esquema:** sin cambios.
