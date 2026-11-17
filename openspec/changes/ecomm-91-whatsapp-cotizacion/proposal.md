## Why
ECOMM-91: https://linear.app/joel-penaloza/issue/ECOMM-91

- Se pidió poder pedir información del producto por WhatsApp desde su ficha; hasta ahora solo estaba en las tarjetas del listado.
- Se pidió que «Mayorista B2B» sirva solo para pedir cotizaciones por WhatsApp, y que comprar y coordinar compras quede para «Compra al detal». Hasta ahora, en Mayorista B2B se agregaban curvas al carrito con la cédula o el RUC obligatorios (ECOMM-82).

## What Changes
- **Ficha del producto:** bloque «¿Dudas sobre este modelo? Pregunta a {taller}» con «Consultar por WhatsApp». Usa el mismo contacto y las mismas reglas que las tarjetas: si el taller oculta su WhatsApp, no aparece.
- **Mayorista B2B en la tienda:**
  - la curva de 6 o 12 pares se arma igual;
  - se quitan «Añadir curva» y el pedido de cédula/RUC en la tarjeta;
  - con pares elegidos, el botón dice «Cotizar curva por WhatsApp» y el mensaje lleva la imagen, las tallas y el total (ECOMM-83);
  - un aviso indica que para comprar hay que cambiar a «Compra al detal»;
  - el selector de modo muestra «cotiza por WhatsApp».
- **Servidor:**
  - `addWholesaleItemsToOrder` se conserva en el esquema, pero siempre rechaza con «Las compras al por mayor se cotizan por WhatsApp con cada taller. Para comprar, usa «Compra al detal».»;
  - un carrito con curvas creado antes no se puede reservar.
- **Cédula o RUC:** sigue siendo un dato opcional de la cuenta; los textos de registro y de «Mi cuenta» ya no dicen que sea obligatoria al por mayor.
- **Preguntas frecuentes:** una migración actualiza las dos preguntas iniciales de ECOMM-85 sobre la cédula y la compra al por mayor, solo si su respuesta no fue editada.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `storefront-shopping`:
  - vista Mayorista B2B solo para cotizar;
  - consulta por WhatsApp en la ficha;
  - se retira la identificación para comprar al por mayor (ECOMM-82).

## Impact
- **Servidor:**
  - `wholesale-rules.ts` (`WHOLESALE_QUOTE_ONLY`; se quitan las reglas de compra por curva y de cédula, que ya no se usan);
  - `wholesale-purchase.service.ts`;
  - migración `1791777600000-wholesale-quote-faqs`;
  - pruebas `customer-identity.test.cjs` (actualizada) y `wholesale-quote-faqs.test.cjs`.
- **Tienda:**
  - `catalog/actions.ts` (solo detal);
  - `catalog/components/product-card.tsx`;
  - se elimina `identification-prompt.tsx`;
  - `seller/workshops/product-whatsapp.tsx` (texto de cotización);
  - nuevo `seller/workshops/product-whatsapp-contact.tsx` en la ficha;
  - mensajes de Catalog, Workshops, Auth y Account;
  - pruebas.
- **Guía de arquitectura:** nota de ECOMM-82 actualizada.
- **Dependencia del archivado:** el requisito retirado lo añade ECOMM-82, en un cambio aún sin archivar; este cambio se archiva después.
