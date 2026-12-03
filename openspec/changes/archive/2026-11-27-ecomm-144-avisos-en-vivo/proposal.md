## Why
ECOMM-144: https://linear.app/joel-penaloza/issue/ECOMM-144

- El modal de ECOMM-141 se marcaba como mostrado al entrar, aunque no hubiera nada por revisar, y ya no volvía a aparecer en la sesión.
- Con el dashboard abierto, una compra o un comprobante nuevo no avisaban, ni en un modal ni en Notificaciones, hasta recargar.

## What Changes
- **Servidor (`shipping`):**
  - `WarehouseNoticeService` crea avisos de pedido en las notificaciones del almacén a partir de los eventos: «Nueva compra» (`MarketplaceOrderReservedEvent`, uno por taller), «Comprobante por revisar» (`PaymentProofSubmittedEvent`) y «Pago confirmado» (pedido de taller en `PaymentSettled`).
  - Hay un aviso por pedido y tipo.
  - `ShippingNotification.orderId` (migración `1791779300000`) y la consulta `warehouseOrderNotices(afterId)`.
- **Dashboard:**
  - `PendingReviewNotice` consulta cada 15 s (con la pestaña visible). Al entrar abre el modal si hay comprobantes por revisar o avisos sin leer. Después lo abre con cada aviso nuevo, con «Ver pedido», y actualiza Pagos y despacho y Notificaciones.
  - Notificaciones, la campana y Pagos y despacho se actualizan cada 15 s.

## Impact
- **Migración:** solo agrega una columna.
- **Consultas:** dos cada 15 s por pestaña abierta del dashboard del almacén.
