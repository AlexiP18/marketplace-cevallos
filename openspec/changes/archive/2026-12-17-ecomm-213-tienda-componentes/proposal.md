## Why

La tienda avisa al comprador con modales que se ven una vez y se pierden, no ayuda a elegir una contraseña difícil de adivinar, y las preguntas frecuentes y la página 404 no tienen búsqueda. El estado del pedido, el resumen de compra y los avisos de correo enviado se leen como un bloque más de texto.

## What Changes

- Campana de avisos en la cabecera con los cambios de los pedidos recientes y los strikes vigentes, en una pila de tarjetas.
- Medidor de contraseña en el registro, al restablecerla, al cambiarla y en el registro de talleres.
- Preguntas frecuentes con búsqueda, temas y enlace a cada pregunta.
- Página 404 con la dirección pedida, una sugerencia y búsqueda de páginas y productos.
- Calificación con estrellas manejables con el teclado, una cara y su palabra.
- Sello de tinta con el estado del pedido, resumen de compra en forma de recibo y sobre al enviar un correo.
- Carrito lateral, pie, bloque de la portada y «Crear cuenta» con diseño nuevo.
- Correcciones en la compra: el paso de dirección se salía de la pantalla del celular y el resumen no coincidía con lo que dibujó el servidor.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `storefront-shopping`: avisos del comprador, medidor de contraseña, búsqueda en la 404, sello y recibo.
- `support-center`: búsqueda y temas en las preguntas frecuentes.
- `marketplace-reviews`: forma de elegir la calificación.

## Impact

- Solo `apps/storefront`. Sin migración ni cambios en la API; las consultas existentes piden `shippingWithTax`, `shippingLines { id }`, `createdAt` y `orderPlacedAt`.
- Fuente nueva autoalojada: Gochi Hand (SIL OFL 1.1), solo en el pie.
- La rama sale de ECOMM-212, que va primero.
