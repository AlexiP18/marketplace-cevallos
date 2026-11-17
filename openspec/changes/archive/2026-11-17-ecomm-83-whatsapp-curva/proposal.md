## Why
ECOMM-83: https://linear.app/joel-penaloza/issue/ECOMM-83

En el catálogo Mayorista B2B, «Consultar por WhatsApp» (ECOMM-72) enviaba solo el nombre del producto y su enlace, aunque el comprador ya hubiera armado una curva de pares. El taller no veía qué se quería comprar.

## What Changes
- Con una curva armada en la tarjeta mayorista, el mensaje de WhatsApp lleva:
  - el taller y el producto;
  - color, capellada y suela;
  - el enlace de la imagen del producto;
  - una línea por talla con sus pares, en orden de talla;
  - el total de pares y el precio;
  - el enlace a la ficha.
- El mensaje se actualiza al cambiar la curva.
- Sin curva (0 pares) o en la tienda al detal, el mensaje sigue siendo el de ECOMM-72.
- WhatsApp no permite adjuntar archivos desde un enlace `wa.me`: la imagen va como enlace. WhatsApp muestra la vista previa del primer enlace, por eso la imagen va antes que la ficha.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `storefront-shopping`: mensaje de WhatsApp con la curva mayorista.

## Impact
- **Storefront:**
  - `features/seller/workshops/contact.ts` (`curveLines` y `messageImageUrl`, puros) y `product-whatsapp.tsx`;
  - `features/catalog/components/product-card.tsx`;
  - mensajes es/en/de;
  - prueba `tests/seller/whatsapp-curve.test.mjs`.
- Sin cambios en el servidor.
