## Datos
- Las tarjetas usan `ProductCardFragment`, tipado con el esquema de demo de Vendure: no admite un campo propio sin romper los tipos. Por eso el contacto llega aparte, en una consulta por grilla, y no por tarjeta.
- `productWorkshopContacts` usa una sola consulta SQL de lectura. Une producto, canales, `seller_profile` (activo) y `workshop_storefront` (para `showWhatsapp`), y exige que el producto esté visible en el canal de la tienda y tenga un único taller dueño, como `findActiveOwnerOfProduct` y el catálogo público. Acepta hasta 100 ids numéricos; los demás se ignoran.
- El número sale de `socialLinks.whatsapp` o, si no hay, de `contactPhone`. Se normaliza con `formatEcuadorMobile` (ECOMM-70) y se devuelve en formato internacional sin «+» (`5939XXXXXXXX`). Un número que no es celular de Ecuador (por ejemplo, un fijo) no genera botón.
- `getProductWhatsappContacts` (tienda) usa caché `minutes` con las etiquetas `seller-profiles` y `products`. Si la API falla, devuelve un objeto vacío: las tarjetas se muestran sin botón.

## Interfaz
- `ProductWhatsappButton` sirve en componentes de servidor y de cliente. Va fuera del enlace de la tarjeta, para no anidar enlaces, y abre `wa.me` en otra pestaña con `rel="noopener noreferrer"`. Su `aria-label` nombra el taller y el producto.
- El enlace del producto en el mensaje usa `NEXT_PUBLIC_SITE_URL` (`buildCanonicalUrl`) y el idioma activo.
- `productWhatsappHref` solo arma el enlace si el número cumple `^5939\d{8}$`.
