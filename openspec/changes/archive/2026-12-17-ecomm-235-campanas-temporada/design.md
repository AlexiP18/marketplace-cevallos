## Context

Vendure aplica las promociones del canal por defecto al pedido agregado y `OrderSplitter` vuelve a aplicarlas en el canal de cada taller. Las promociones sin código necesitan una condición. Las de envío se aplican en orden de `priorityScore` y acumulan sus ajustes, así que dos envíos gratis pueden dejar el envío en negativo. El envío comunitario (ECOMM-177) se reparte en partes iguales entre los talleres del grupo.

## Decisions

- Una campaña son dos promociones de Vendure que el servicio crea y mantiene: un porcentaje por línea (`campaign_workshop_percentage_discount`) y un envío gratis (`campaign_workshop_free_shipping`). Ambas guardan en sus argumentos los canales de los talleres sumados, así el descuento solo toca sus líneas. Se activan solo si la campaña está vigente, no pausada y con al menos un taller sumado.
- El descuento va al canal por defecto y a los canales sumados, para que el pedido de cada taller lo conserve al dividirse. El envío gratis va solo al canal por defecto: el reparto lo hace la reserva.
- El monto mínimo usa la condición `minimum_order_amount` con IVA incluido, sobre todo el carrito.
- El envío gratis descuenta la parte de los talleres sumados con `MarketplaceShippingService.breakdown`: su envío aparte más su parte del comunitario (`floor(total / n)`). Si todos se sumaron, el envío completo. Tiene `priorityValue` 10 y descuenta como mucho lo que queda del envío, así no suma con otra promoción de envío gratis.
- Al reservar, `apportionShipping` deja en cero el envío de los talleres con envío gratis y reparte el resto entre los demás; la suma de los pedidos de taller sigue igual al pedido agregado.
- Cambios con talleres sumados: no se cambian el porcentaje, el monto ni el inicio; sí el nombre y el fin. Dejar de participar no cambia los pedidos ya reservados.
- Fechas: la fecha de fin incluye todo ese día en Ecuador (fin exclusivo al día siguiente a las 00:00 -05:00); hasta 120 días.
- Tienda: `getActiveCampaigns` con caché de minutos y etiqueta `campaigns`; sin API, la tienda sigue sin campañas. El precio de la tarjeta redondea como Vendure (`value + Math.round(-value × % / 100)`).

## Risks / Trade-offs

- El servicio escribe en las tablas de promociones de Vendure (canales, acciones y nombre) porque el taller que decide no tiene la promoción en su canal y `PromotionService` exige permisos sobre ella. Está documentado en `docs/architecture.md`.
- La tarjeta muestra el mayor descuento entre las campañas de un taller; si dos campañas se cruzan, el carrito aplica ambas. El dashboard no impide campañas cruzadas.
- La pila de inicio (`ProductStack`) no usa `ProductCard` y no muestra la etiqueta.
