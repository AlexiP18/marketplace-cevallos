## Why
ECOMM-140: https://linear.app/joel-penaloza/issue/ECOMM-140

- **Favoritos:** el panel mostraba solo el nombre del calzado. Los favoritos guardados sin foto no la tenían.
- **Detalle del pedido en «Mis pedidos»:**
  - con el comprobante enviado seguía «Completa tu pago» con PayPal y transferencia;
  - con el pago aprobado aparecían «La reserva no está vigente» y «Recibimos tu pago»;
  - los productos se desbordaban;
  - las direcciones, el envío y el pago eran listas sin formato.

## What Changes
- **Servidor:**
  - `activeOrderPaymentInstructions` no exige una reserva vigente si todas las del pedido están pagadas.
  - Campo de la Shop API `Order.marketplaceShippingDetails`: transportista, logo y parte del envío de cada taller, congelados al reservar (`MarketplaceShippingService.orderDetails`).
- **Tienda:**
  - **Favoritos:** `getFavoriteDetails` (acción del servidor) y `favorites-model.mjs` muestran foto, precio, taller, disponibilidad y tallas con stock.
  - **Panel de pago:**
    - con el comprobante en revisión o aprobado, la tarjeta del taller ya no ofrece los medios de pago;
    - `variant="order"` muestra solo «Tu pago está en revisión» o «Pago confirmado», con el estado de cada taller;
    - si no hay reserva vigente, no muestra nada.
  - **Detalle del pedido:**
    - el plazo y el pago solo mientras el pedido espera el pago;
    - líneas en cuadrícula, sin desbordarse y con el taller;
    - tarjetas con íconos para la dirección de envío, la de facturación («La misma dirección de envío» si coincide), el envío por taller y el pago, con el método y el estado traducidos.

## Impact
- **API:** solo agrega un campo. El panel del checkout cambia únicamente en que oculta los medios de pago mientras el comprobante está en revisión.
