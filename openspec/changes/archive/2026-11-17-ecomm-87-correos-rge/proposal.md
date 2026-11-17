## Why
ECOMM-87: https://linear.app/joel-penaloza/issue/ECOMM-87

- Se pidió diseñar con el MCP de Really Good Emails (RGE Studio) los correos de:
  - registro;
  - cambio de contraseña;
  - envío de recibos;
  - notificación de compra;
  - notificación de envío;
  - y los que hicieran falta.
- Vendure usaba sus plantillas por defecto: en inglés, en MJML, con remitente `noreply@example.com` y enlaces a `localhost:8080`, que no es la tienda.
- El correo de pedido de Vendure se dispara con `PaymentSettled` de cualquier pedido. Con un pedido principal y un subpedido por taller, el cliente recibiría duplicados.

## What Changes
- **Once correos en español** con el diseño de CalzArte, guardados en RGE Studio (carpeta «Root»).
- **Al cliente:**
  1. Confirma tu correo (registro).
  2. Bienvenida (cuenta confirmada).
  3. Restablece tu contraseña.
  4. Tu contraseña cambió: aviso de seguridad, tanto al restablecerla como al cambiarla desde «Mi cuenta».
  5. Confirma tu nuevo correo.
  6. Recibimos tu pedido (notificación de compra): importe y pares por taller, total, plazo de la reserva y enlace para pagar.
  7. Recibo de pago por taller: fecha, método, referencia, pares, subtotal, envío y total.
  8. Tu pedido va en camino: transportista, guía, dirección y pares.
  9. Pedido cancelado, con el motivo: comprobante rechazado, reserva vencida o pedido completo cancelado.
- **Al taller** (correo de administración de su perfil):
  10. Comprobante por revisar, con importe, institución, referencia y vencimiento.
  11. Venta confirmada: pares por SKU, cliente, dirección y envío elegido.
- **Un correo por evento:** el pedido principal envía la notificación de compra; el recibo, el envío y la cancelación salen por cada pedido de taller.
- **Entrega:**
  - con `SMTP_HOST` (y `EMAIL_FROM`, obligatorio en ese caso) se envía por SMTP;
  - sin él sigue el modo de archivos y el buzón `/mailbox` de desarrollo.
- **Enlaces:** a la tienda en español (`STOREFRONT_URL`; en producción, por defecto el origen público) y al dashboard (`DASHBOARD_URL`).

## Capabilities
### New Capabilities
- `transactional-emails`: correos de cuenta, compra, pago, envío y cancelación al cliente, y avisos al taller.
### Modified Capabilities
Ninguna.

## Impact
- **Servidor:**
  - Nuevo dominio `plugins/notifications`:
    - manejadores de EmailPlugin;
    - `RgeEmailGenerator` (Handlebars sin MJML);
    - formato y enlaces (`email-format.ts`);
    - contenido de los pedidos (`email-content.ts`);
    - `NotificationDataService`, solo de lectura.
  - Eventos nuevos:
    - `MarketplaceOrderReservedEvent` (marketplace, al terminar la reserva);
    - `PaymentProofSubmittedEvent` (bodega, al recibir el comprobante del comprador).
  - `marketplace/order-cancellation.ts` comparte los motivos de cancelación.
  - Plantillas en `static/email/templates/<tipo>/body.hbs`. Se quitan las de Vendure (MJML y parciales).
  - `vendure-config.ts`, `.env.example` y dependencia directa `handlebars` 4.7.9, la misma que usa EmailPlugin.
  - Prueba nueva `test/transactional-emails.test.cjs`; `customer-payment-proof.test.cjs` comprueba el evento.
- **Producción:** sin cambio de entrega hasta configurar un proveedor SMTP y `EMAIL_FROM` en `server.env`.
