## Why
ECOMM-69: https://linear.app/joel-penaloza/issue/ECOMM-69

Solo deben comprar los clientes registrados en el sistema. Hoy la tienda permite comprar como invitado: agregar al carrito, indicar nombre y correo en el checkout, y pagar.

## What Changes
- **Vendure:** se desactiva la compra como invitado (`DefaultGuestCheckoutStrategy`). Sin sesión, `setCustomerForOrder` devuelve `GUEST_CHECKOUT_ERROR`, y un pedido sin cliente no puede reservar stock ni pasar a pago, aunque se llame directamente a la API.
- **Tienda:**
  - al agregar al carrito sin sesión, en la ficha de producto o en el catálogo mayorista, aparece una ventana modal con «Iniciar sesión» y «Crear cuenta», que regresan a la misma página;
  - las acciones de servidor no tocan el carrito sin un cliente activo;
  - `/checkout` sin sesión lleva a iniciar sesión y vuelve al checkout.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `storefront-shopping`: compra solo para clientes registrados.

## Impact
- `apps/server/src/vendure-config.ts`: `orderOptions.guestCheckoutStrategy`.
- `checkout-stock.integration.ts`: el comprador es un cliente registrado; además, la prueba verifica el rechazo al invitado.
- Storefront:
  - `features/authentication/login-required.tsx` (nuevo);
  - acciones `addToCart` y `addCatalogItems`;
  - ficha de producto, tarjeta del catálogo y página del checkout;
  - mensajes `LoginRequired` en es/en/de.
