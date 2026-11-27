## Why
ECOMM-147: https://linear.app/joel-penaloza/issue/ECOMM-147

Cuando el taller rechazaba el comprobante, el comprador solo veía «Cancelado». No sabía el motivo ni qué hacer.

## What Changes
- **Servidor:**
  - `marketplaceProgress.workshops[].rejection` trae el motivo y la fecha del rechazo;
  - incluye los pares para volver a comprar, tomados de las líneas originales del pedido del comprador, porque el pedido del taller queda en 0 al cancelarse;
  - `workshopContact` (WhatsApp, correo, teléfono y slug) viene de `WorkshopStorefrontService.publicContact`, con las mismas reglas de visibilidad que la página del taller. Se exporta desde Multivendor como contrato.
- **Tienda:**
  - con el detalle abierto, un rechazo nuevo abre una vez el modal con el motivo, «Volver a comprar» (agrega los mismos pares al carrito con `addToCart`) y los contactos del taller;
  - el detalle conserva el aviso «Comprobante rechazado · Ver motivo y opciones».

## Impact
- **Rechazos:** una reserva vencida sin revisar no cuenta como rechazo.
- **Consultas:** el contacto solo se consulta cuando hay un rechazo.
