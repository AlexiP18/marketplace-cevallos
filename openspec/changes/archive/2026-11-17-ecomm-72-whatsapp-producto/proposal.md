## Why
ECOMM-72: https://linear.app/joel-penaloza/issue/ECOMM-72

Los compradores quieren preguntar por un producto antes de comprarlo. Hoy el WhatsApp del taller solo aparece en su página, y desde la tarjeta de un producto no hay forma rápida de contactarlo.

## What Changes
- **Tarjetas de producto:** listados, búsqueda, colecciones, carruseles (destacados y relacionados) y tarjetas del catálogo mayorista muestran «Consultar por WhatsApp». El botón abre un chat con el taller dueño y un mensaje ya escrito con el nombre y el enlace del producto.
- **Shop API:** `productWorkshopContacts(productIds)` devuelve en una sola consulta el WhatsApp del taller de hasta 100 productos. Usa el WhatsApp del taller o, si no tiene, su celular, y solo celulares de Ecuador. Omite los productos sin un único taller activo y los talleres que ocultaron su WhatsApp en «Página en la tienda» (ECOMM-68).
- No requiere iniciar sesión.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `storefront-shopping`: consulta por WhatsApp desde las tarjetas de producto.

## Impact
- `multivendor`:
  - `SellerProfileService.productWorkshopContacts`;
  - consulta pública en `ShopSellerRegistrationResolver`;
  - esquema de la Shop API.
- Storefront:
  - `features/seller/workshops`: `contact.ts`, `data.ts` y `product-whatsapp.tsx`;
  - las tarjetas y grillas de `features/products`;
  - el catálogo mayorista (`features/catalog`);
  - mensajes es/en/de.
- Sin migraciones.
