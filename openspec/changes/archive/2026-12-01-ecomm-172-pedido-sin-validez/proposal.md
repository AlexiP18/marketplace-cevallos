## Why
ECOMM-172: https://linear.app/joel-penaloza/issue/ECOMM-172

En una compra de varios talleres, el pedido principal se quedaba en «ArrangingPayment» aunque todos los talleres se hubieran cancelado, y «Mis pedidos» mostraba «Esperando pago».

## What Changes
- **Servidor:**
  - `effectiveOrderState` calcula el estado para el comprador con los pedidos de cada taller;
  - campo `Order.marketplaceState` con el estado y los talleres cancelados;
  - `voidUnpaidAggregates` pasa el principal a «Cancelled» con una nota pública cuando todos sus talleres se cancelaron.
- **Tienda:** «Mis pedidos» usa ese estado y aclara cuántos talleres se cancelaron.

## Impact
- **Contratos:** campo aditivo `Order.marketplaceState`.
- **Datos:** tras desplegar, el trabajo de sincronización anula los pedidos principales que ya están en esa situación.
- **Sin migraciones.**
