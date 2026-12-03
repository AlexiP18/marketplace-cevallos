## Why
ECOMM-166: https://linear.app/joel-penaloza/issue/ECOMM-166

- **Cabecera de la tienda:** «Ingresar» y las opciones del menú de la cuenta no tenían icono.
- **Detalle del pedido:**
  - el avance de cada taller iba en una columna junto al estado general, no debajo del título;
  - el envío decía «Sin costo» cuando una promoción («Envío Gratis en Calzado sobre $50») lo descontaba, sin mostrar cuánto costaba;
  - el resumen sumaba mal a la vista: envío $0 y además el descuento del envío;
  - los talleres eran texto plano.
- **Plazos:** «Pago confirmado: pares comprometidos hasta el despacho» no decía que los pares ya están separados y descontados del stock. Además, el bloque seguía visible después del despacho.
- **Checkout:** el resumen decía «Por calcular» con envío gratis por promoción.

## What Changes
- **Iconos:** `LogIn`/`LogOut` en el botón de sesión; `UserRound` y `Package` en el menú de la cuenta.
- **`OrderProgressBadge` recibe el título y la fecha (`children`):**
  - a la derecha, el estado general;
  - debajo, una fila con el avance de cada taller.
- **Módulo puro `order-shipping.mjs`:**
  - `shippingCost`: costo de lista, valor final y descuento;
  - `orderWorkshops`: talleres sin repetir, con su `slug`.
- **Cabecera:**
  - talleres como badges que abren `/workshops/{slug}`;
  - envío con su costo tachado y «Gratis por promoción» cuando corresponde.
- **Resumen:** «Envío» con su costo de lista. El descuento de la promoción va con los demás descuentos, sin doble signo menos.
- **Reservas:**
  - el campo `orderState` de `MarketplaceOrderReservation` trae el estado del pedido del taller;
  - `visibleReservations` oculta las reservas pagadas con el pedido despachado o entregado;
  - el texto «Pago confirmado» dice que los pares están separados y descontados del stock, con una ayuda (`InfoHint`).
- **Checkout:** el resumen muestra el costo del envío elegido en lugar de «Por calcular».

## Impact
- **Contratos:** campo opcional nuevo `MarketplaceOrderReservation.orderState`. Es aditivo.
- **Sin migraciones.**
