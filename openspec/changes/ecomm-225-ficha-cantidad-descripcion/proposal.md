## Why

- Un almacén tenía un solo par del número 32 en una combinación. El contador de cantidad dejaba subir hasta 99, y al pedir 2 la tienda respondía «Ya no quedan pares de esta combinación: otro comprador los reservó». Nadie lo había reservado: solo había uno.
- Vendure, en ese caso, agrega el par que queda y responde `InsufficientStockError`. La tienda lo mostraba como un fallo, aunque el par sí entró al carrito.
- Con un par ya en el carrito, la ficha seguía ofreciendo «Agregar al carrito» para la misma combinación.
- Una descripción larga empujaba las opciones y el botón de compra hacia abajo.

## What Changes

- La Shop API publica `ProductVariant.saleableQuantity`: los pares que se pueden comprar ahora (existencias menos reservas), de 0 a 99.
- La consulta en vivo de la ficha lo pide. El contador no pasa de esos pares menos los que el comprador ya tiene en su carrito, y avisa cuando llega al tope.
- Con pocos pares (5 o menos), la ficha dice cuántos quedan. Si el carrito ya tiene todos, «Agregar al carrito» se bloquea y lo explica.
- Si al agregar quedaban menos pares de los pedidos, el aviso dice cuántos se agregaron y la ficha recarga la disponibilidad.
- El mensaje de pares agotados deja de culpar a otro comprador.
- La descripción tiene una altura máxima y se desplaza dentro de su área.

## Impact

- Capacidad: `storefront-shopping`.
- Código: `plugins/footwear-catalog` (campo de la Shop API) y `apps/storefront/src/features/products` (ficha, consulta en vivo, carrito).
- Shop API: campo nuevo `ProductVariant.saleableQuantity`. Sin migración.
