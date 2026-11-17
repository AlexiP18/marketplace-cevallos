## Why
ECOMM-93: https://linear.app/joel-penaloza/issue/ECOMM-93

Se pidió que en «Mayorista B2B» no se vean los precios. Un aviso debe indicar que los precios son mayoristas y solo se negocian por contacto directo con el taller, y que hace falta registrar la cédula o el RUC en la cuenta. Se decidió que la cédula o el RUC sean obligatorios para cotizar por WhatsApp.

## What Changes
- **Tarjetas mayoristas:** sin precio por par ni total de la curva; dicen «Precio mayorista: se negocia con el taller».
- **Aviso al inicio del catálogo mayorista:**
  - los precios se negocian con cada taller por contacto directo, y las compras se hacen en «Compra al detal»;
  - para cotizar hace falta sesión y cédula o RUC, con enlace a «Mi cuenta».
- **«Cotizar por WhatsApp»:**
  - sin sesión, pide ingresar;
  - sin cédula o RUC válida, la pide en la misma tarjeta;
  - con ella, muestra el enlace al WhatsApp del taller.
- **Mensaje de la curva:** imagen, tallas, total de pares y pedido del precio mayorista, sin precios.
- **Textos de registro y de «Mi cuenta», y preguntas frecuentes** (migración que solo cambia respuestas no editadas): la cédula o el RUC son opcionales al detal y necesarios para cotizar al por mayor.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `storefront-shopping`: vista Mayorista B2B sin precios y cotización con identificación.

## Impact
- **Tienda:**
  - `catalog/components/product-card.tsx`;
  - `catalog/store.tsx` (aviso);
  - nuevo `catalog/components/wholesale-quote.tsx`;
  - `identification-prompt.tsx`, que se recupera;
  - `catalog/actions.ts` (`wholesaleQuoteEligibility`);
  - `seller/workshops/product-whatsapp.tsx` (curva sin precio);
  - mensajes de Catalog, Workshops, Auth y Account;
  - `globals.css`;
  - pruebas y nota de actualización.
- **Servidor:**
  - migración `1791777700000-wholesale-quote-identification-faqs`;
  - prueba en `wholesale-quote-faqs.test.cjs`.
- **Guía de arquitectura:** nota actualizada.
