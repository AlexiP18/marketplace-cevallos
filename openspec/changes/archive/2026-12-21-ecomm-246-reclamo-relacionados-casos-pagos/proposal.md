## Why

- En «Reputación», el modal «Reclamo a un taller» se sale de la pantalla por arriba y por abajo en pantallas bajas: no se llega al título ni a los botones.
- Los productos relacionados salen al final de la ficha, después de las preguntas frecuentes, y usan la primera categoría del producto, que es «Calzado»: toda la tienda.
- En «Casos», el GAD Cevallos decide con pocos datos. Un reclamo no muestra el comprobante, no se ven los productos y un pedido cancelado figura con total 0.
- En «Revisión de pagos», para escribir al comprador hay que abrir el pedido y copiar su teléfono. El motivo del rechazo se escribe a mano cada vez.

## What Changes

- El modal del reclamo no pasa del alto de la pantalla: título y botones fijos, y solo el cuerpo se desplaza.
- «Productos relacionados» va justo debajo del producto y parte de su categoría más específica; si hay menos de 4, se completa con la que la contiene.
- Un caso por decidir muestra solo el comprobante, los productos con lo que se compró, los importes, las fechas, el historial del cliente y del taller, y el otro caso del mismo pedido.
- Cada tarjeta de «Revisión de pagos» lleva chips de WhatsApp y de correo con el mensaje ya redactado.
- El motivo del rechazo se elige de una lista; con «Otro» se escribe.

## Capabilities

### Modified Capabilities

- `storefront-shopping`: modal del reclamo y productos relacionados.
- `marketplace-reputation`: datos del pedido en un caso.
- `warehouse-operations`: contacto con el comprador y motivos del rechazo.

## Impact

- Admin API: consulta `reputationCaseOrder` (solo superadministrador); `reputationCaseProof` también responde en un reclamo. `warehouseDispatchOrders` agrega `workshop`.
- Sin migraciones ni dependencias nuevas.
