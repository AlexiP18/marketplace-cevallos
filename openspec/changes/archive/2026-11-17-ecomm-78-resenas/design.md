## Plugin y dependencias
`ReviewsPlugin` importa `MultivendorPlugin` y usa su `SellerProfileService` exportado:
- `findActiveOwnerOfProduct`: resuelve el taller del producto con el mismo criterio del catálogo público (un único taller activo);
- `findActiveBySlug`: resuelve el taller por su slug;
- `findByChannel` (nuevo): identifica el almacén del canal activo en el dashboard.

No modifica datos de otros plugins.

## Datos
`marketplace_review` guarda:
- tipo (`PRODUCT` o `WORKSHOP`), producto (solo para productos), perfil del taller y cliente;
- calificación de 1 a 5, título, comentario y estado (`PUBLISHED` o `HIDDEN`);
- motivo de ocultarla, respuesta del taller y su fecha.

La migración define las reglas en la base de datos:
- `CHECK` del tipo, el destino, la calificación y el estado;
- claves foráneas con `ON DELETE CASCADE`;
- índices únicos parciales: uno por cliente y producto, y otro por cliente y taller.

La entidad usa columnas enteras simples, como el resto de entidades propias del proyecto.

## Compra acreditada
Una consulta busca un pedido del cliente que cumpla todo esto:
- su tipo no es `Aggregate`, porque el pago del pedido agregado del marketplace se liquida en los pedidos de cada taller;
- su estado es `PaymentSettled`, `PartiallyShipped`, `Shipped`, `PartiallyDelivered` o `Delivered`;
- tiene una línea del producto (`product_variant.productId`) o del taller (`order_line.sellerChannelId`).

Si el cliente ya tiene una reseña, puede editarla aunque su pedido cambie después.

## Lecturas públicas y consultas entre dominios
La lista y el resumen solo cuentan reseñas `PUBLISHED`.

Las consultas SQL del servicio unen tablas de otros dominios, solo para leer:
- `customer`: nombre del autor;
- `seller_profile`: nombre y slug del taller;
- `product_translation`: nombre del producto en el idioma de la petición.

Están documentadas en `docs/architecture.md`.

## Moderación
- Editar una reseña conserva su estado: una reseña oculta sigue oculta.
- Ocultar exige un motivo, que el cliente ve en su propia reseña.
- El superadministrador modera todas las reseñas. No responde, porque la respuesta se publica a nombre del taller.

## Tienda
- `getReviews` usa `'use cache'`, con `cacheLife('minutes')` y la etiqueta `reviews-<tipo>-<clave>`.
- Las acciones de publicar y eliminar llaman a `updateTag` con esa etiqueta y a `router.refresh()`.
- La elegibilidad usa la sesión y no se guarda en caché. Se carga en un `Suspense` aparte para no retrasar la lista.
- La validación del navegador (`rating.ts`) repite los límites del servidor; una prueba comprueba que coinciden.
