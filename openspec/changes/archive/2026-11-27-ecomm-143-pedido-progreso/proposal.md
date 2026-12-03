## Why
ECOMM-143: https://linear.app/joel-penaloza/issue/ECOMM-143

- El país del modal de dirección estaba bloqueado, pero se podía enfocar y seleccionar.
- En «Mis pedidos», el aviso decía «Cada taller…» aunque la compra fuera de un solo taller.
- El distintivo junto al código del pedido mostraba el estado de Vendure y no cambiaba hasta recargar.

## What Changes
- **Tienda:**
  - el campo País es `disabled`, sin foco ni puntero;
  - «El taller confirmó tu pago…» y «El taller revisará…» cuando el pedido tiene un solo taller;
  - `OrderProgressBadge` consulta el avance cada 15 s (solo con la pestaña visible) y, si cambia el estado del pedido, recarga el detalle.
- **Servidor:**
  - `order-progress.ts` (módulo puro) calcula las etapas Pendiente de pago, Pago en revisión, Pago aprobado, Alistamiento (con pares escaneados), Despachado, Entregado y Cancelado;
  - `WarehouseService.customerProgress` lee los pedidos de cada taller, sus pares escaneados y el comprobante;
  - el campo `Order.marketplaceProgress` (`MarketplaceOrderResolver`) expone el avance.

## Impact
- **API:** solo agrega un campo.
- **Consulta periódica:** una por pedido abierto en «Mis pedidos».
