## Why

- El superadministrador solo podía crear promociones generales con el editor de Vendure, que no sabe de talleres: una promoción de canal por defecto rebaja productos de todos los talleres sin que estos lo acepten, y cada taller cobra su parte por separado.
- La promoción de ejemplo «Envío Gratis en Calzado sobre $50» regala todo el envío, también la parte de talleres que no lo decidieron.

## What Changes

- Menú Multivendedor → «Campañas»: el superadministrador crea campañas de temporada con nombre, fechas (en hora de Ecuador), un porcentaje de descuento sin código y envío gratis desde un monto mínimo, juntos o por separado. Puede editarlas, pausarlas y borrarlas.
- Cada taller decide si se suma («Sumarme», «No participar», «Dejar de participar») y recibe un aviso en la campana mientras no decida. Solo sus productos llevan el descuento.
- El monto mínimo del envío gratis se mide sobre todo el carrito; el envío gratis cubre solo la parte de los talleres sumados, y al reservar esa parte queda en cero en el pedido del taller (la paga el taller).
- La tienda muestra la campaña vigente en un aviso sobre el encabezado, el precio con descuento y el precio normal tachado en las tarjetas de los talleres sumados, y un bloque en la ficha. El resumen del pago explica cuando el envío gratis es parcial.

## Impact

- Capacidad nueva: `season-campaigns`.
- Código: plugin nuevo `apps/server/src/plugins/campaigns` (entidades, migración `1791781800000-add-season-campaigns`, dos acciones de promoción, servicio, API y página del dashboard); `MarketplaceSellerStrategy` reparte el envío con los talleres de envío gratis; `apps/storefront/src/features/campaigns` y las tarjetas, la ficha y el resumen del pago.
- Base de datos: tablas `season_campaign` y `season_campaign_workshop`. Sin dependencias nuevas.
