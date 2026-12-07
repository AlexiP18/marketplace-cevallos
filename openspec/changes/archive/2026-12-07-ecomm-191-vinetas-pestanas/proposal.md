## Why
La revisión del 2026-12-05 (ECOMM-191) señala que tres pantallas ocupan demasiado espacio o se leen mal:
- en el resumen del checkout, cada producto muestra el nombre largo de la variante en una línea («San Valentín Negro / Blanco / Café 29 Cuero Caucho»);
- en el paso de pago, el cupón y el bloque de WhatsApp de cada taller están siempre abiertos;
- en «Productos del pedido», el botón de WhatsApp de cada taller ocupa una fila;
- en «Pagos y despacho», el tiempo, el cliente y el comprobante van uno debajo de otro en la columna derecha.

## What Changes
- Resumen del checkout: cada producto muestra color, talla, capellada y suela con su etiqueta, como el carrito lateral (ECOMM-140), y la cantidad con el precio unitario.
- Paso de pago de cada taller: dos viñetas, «Cupón» y «WhatsApp y preguntas», cerradas al inicio. Cada una despliega su bloque y solo una queda abierta. Con un cupón aplicado, la viñeta muestra el código. Reemplaza el campo de cupón abierto desde el inicio de ECOMM-167.
- «Productos del pedido»: el WhatsApp de cada taller es una viñeta compacta en la fila del nombre del taller.
- «Pagos y despacho», revisión de pagos: pestañas «Tiempo», «Cliente» y «Comprobante». «Tiempo» va primero y se elige por defecto en un pedido por pagar. Las decisiones de revisión siguen visibles debajo.

## Capabilities
### Modified Capabilities
- `storefront-shopping`: resumen del pedido, cupón y WhatsApp en el pago, WhatsApp en los productos del pedido.
- `warehouse-operations`: orden del contador, el cliente y el comprobante en Pagos y despacho.

## Impact
- `apps/storefront/src/features/checkout/routes/order-summary.tsx`, `graphql.ts`, `routes/steps/manual-payment-panel.tsx`, `whatsapp-pay-link.tsx` y los mensajes del checkout.
- `apps/storefront/src/features/account/routes/orders/[code]/order-detail.tsx`.
- `apps/server/src/plugins/warehouse/dashboard/dispatch-page.tsx`.
- Sin cambios en el servidor ni migraciones: solo presentación.
