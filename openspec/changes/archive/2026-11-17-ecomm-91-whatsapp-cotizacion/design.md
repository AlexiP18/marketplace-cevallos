## La regla vive en el servidor
- Quitar el botón no basta: cualquiera puede llamar a la Shop API.
- `addWholesaleItemsToOrder` se conserva en el esquema, porque eliminarla rompería con un error de esquema una tienda que siga en caché o una versión anterior. Ahora responde con el motivo.
- `assertCheckoutAllowed` deja de mirar la identificación y rechaza reservar si quedan líneas `curvaMayorista` de antes. El cliente las quita del carrito y compra al detal.
- `Customer.identificacion` y `OrderLine.curvaMayorista` no cambian (ECOMM-82): borrar columnas sería un cambio de datos sin necesidad.

## Cotización
- Se reutiliza el mensaje de ECOMM-83 (imagen, tallas con pares y total).
- `ProductWhatsappButton` cambia su texto y su `aria-label` a «Cotizar curva…» cuando recibe una curva con pares.
- La ficha usa `getProductWhatsappContacts`, con el mismo contacto y las mismas reglas que las tarjetas: taller activo, WhatsApp visible y celular válido.

## Preguntas frecuentes
- Las preguntas iniciales son datos que el superadministrador puede editar.
- La migración solo cambia las dos respuestas que conservan el texto original, y `down` solo revierte las que siguen con el texto nuevo.
- Las nuevas respuestas cumplen `validateFaqInput`.
