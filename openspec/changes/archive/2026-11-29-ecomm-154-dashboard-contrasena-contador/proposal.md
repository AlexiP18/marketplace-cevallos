## Why
ECOMM-154: https://linear.app/joel-penaloza/issue/ECOMM-154

- «Nueva contraseña» y «Cambiar contraseña» tenían una sola casilla «Mostrar contraseñas» para todos los campos.
- En Pagos y despacho, el contador de la reserva era una línea de texto y «Extender el plazo de pago» quedaba al final.
- Para dar unos minutos más había que escribir un acuerdo y el comprador recibía un correo cada vez.

## What Changes
- **Contraseñas:**
  - `shared/dashboard/password-field.tsx`: cada campo tiene su icono de ver u ocultar, con `aria-pressed`, fuera de la etiqueta;
  - se usa en «Nueva contraseña» (restablecer), en «Cambiar contraseña» del perfil y en la contraseña del personal del almacén.
- **Contador:**
  - tiempo grande, urgencia con texto y color (con tiempo, por vencer, últimos minutos);
  - barra de avance y hora de vencimiento;
  - con `canAddTime`, los botones +10 min, +30 min y +1 h.
- **Pagos y despacho:**
  - el contador va primero y debajo «Extender el plazo de pago», antes de los datos del pedido;
  - en el detalle del pedido el contador no suma tiempo.
- **API:**
  - `addWarehouseReservationTime(orderId, minutes)` acepta 10, 30 o 60 minutos y suma al plazo actual, con un tope de 72 horas desde ahora;
  - queda en el historial de extensiones, no envía correo (el comprador ve el plazo nuevo) y exige `ManageWarehouseDispatch` y un pedido del canal;
  - `MarketplaceOrderReservation.startedAt`: el primer vencimiento menos la duración de la reserva. `createdAt` es un `timestamp` sin zona horaria y se lee corrido.
  - `extend` y `addTime` comparten `reschedule`.

## Impact
- **Esquema:** sin cambios.
- **Contratos:** una mutación y un campo nullable nuevos.
