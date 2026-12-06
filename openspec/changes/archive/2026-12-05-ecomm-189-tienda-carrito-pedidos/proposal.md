## Why
La revisión del 2026-12-05 (ECOMM-189) pide cambios en la tienda:
- El enlace para verificar el correo vale 7 días y debe valer 15 minutos.
- En el carrito lateral, el título y el total se pierden al desplazarse, y no se puede cambiar la cantidad de un par ni quitarlo.
- El catálogo muestra productos a los que el almacenista todavía no les registró existencias.
- En el detalle del pedido:
  - la fecha de la cabecera salta de línea;
  - el comprador no se entera en el momento de que el taller aprobó su pago;
  - el bloque «Tu pago está en revisión» desaparece sin decir que todos los pagos quedaron confirmados;
  - no hay forma directa de escribirle por WhatsApp a cada taller.

## What Changes
- Verificación de correo:
  - el enlace vence a los 15 minutos (`authOptions.verificationTokenDuration`); el correo de verificación lo dice;
  - con el enlace vencido o en la página «Revisa tu correo», el comprador pide uno nuevo con su correo (`refreshCustomerVerification`), con un límite de intentos por correo.
- El carrito lateral:
  - tiene cabecera y pie fijos: la cabecera con el título y el botón de cerrar; el pie con el total y «Completar datos y reservar»;
  - cada par tiene botones para disminuir, aumentar y quitar.
- El catálogo público muestra solo variantes con algún movimiento de existencias registrado. Un producto agotado sigue visible.
- Detalle del pedido:
  - la fecha va en una sola fila;
  - un modal avisa, una vez por pedido de taller en el navegador, cuando el taller aprueba el comprobante;
  - con todos los pagos confirmados se muestra «Todos los pagos fueron confirmados» con un aviso flotante arriba a la derecha;
  - cada taller de «Productos del pedido» tiene «Escribir por WhatsApp» si publica su número.

## Capabilities
### Modified Capabilities
- `storefront-shopping`: verificación de correo, carrito lateral y detalle del pedido.
- `footwear-catalog`: productos visibles en el catálogo público.

## Impact
- Servidor:
  - `apps/server/src/vendure-config.ts` y `apps/server/static/email/templates/email-verification`;
  - `plugins/security` (límite de intentos);
  - `plugins/footwear-catalog/services/catalog-attribute.ts`;
  - `plugins/warehouse/services/order-progress.ts` (`approvedAt`);
  - `plugins/marketplace` (contacto del taller en el pedido).
- Tienda:
  - `features/authentication` (verificación);
  - `features/catalog/cart-drawer.tsx`;
  - `features/orders` (aviso de pago aprobado);
  - `features/account` (detalle del pedido).
