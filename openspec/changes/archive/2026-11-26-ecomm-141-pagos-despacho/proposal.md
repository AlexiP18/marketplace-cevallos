## Why
ECOMM-141: https://linear.app/joel-penaloza/issue/ECOMM-141

- El almacenista solo se enteraba de los pagos por revisar por la campana del dashboard.
- Pagos y despacho mezclaba en una cuadrícula la revisión de comprobantes y el despacho.
- El despacho solo pedía transportista y guía, sin costo, peso, guías de remisión ni factura electrónica, y no las enviaba al comprador.

## What Changes
- **Dashboard (Bodega):**
  - `PendingReviewNotice`: al iniciar sesión (una vez por sesión, usuario y almacén) un modal avisa cuántos pagos hay por revisar.
  - **Revisión de pagos:** lista a la izquierda con scroll y pestañas «Por revisar» (en orden de llegada), «Revisado» y «Cancelado» (`dispatch-tabs.ts`). La vista previa muestra el primero, con el cliente, los datos del comprobante y la imagen o el PDF en línea, y las acciones.
  - **Despacho:** sección aparte («Por despachar» y «Despachados»), con:
    - transportista de la lista del almacén, precargado con el que eligió el comprador;
    - guía, costo del envío, valor del paquete y peso en libras;
    - guías de remisión y factura electrónica adjuntas;
    - envío al cliente.
- **Servidor (`warehouse`):**
  - `WarehouseDispatchDocument` y migración `1791779200000`;
  - `validateDispatchDocument` (PDF, PNG o JPG para la guía; PDF o XML para la factura; contenido real; 1 MB; 6 por pedido);
  - `dispatchWarehouseOrder(details)`, `warehouseDispatchDetails`, `addWarehouseDispatchDocument`, `removeWarehouseDispatchDocument`, `warehouseDispatchDocument` y `sendWarehouseDispatchDocuments`, con el permiso de despacho;
  - el despacho consulta el transportista y el peso con `MarketplaceShippingService` (`sellerOrderShipping`, `offeredCarriers`);
  - la Admin API acepta cuerpos de 2 MB; la Shop API sigue en 1 MB.
- **Notificaciones:**
  - `DispatchDocumentsSentEvent` lleva los archivos;
  - el correo `dispatch-documents` los adjunta.

## Impact
- **Migración nueva:** `warehouse_dispatch_document`.
- **Módulos:** `WarehousePlugin` importa `ShippingPlugin` para usar su servicio exportado.
- **Correo `order-shipped`:** no cambia. El de documentos es aparte y se puede reenviar.
