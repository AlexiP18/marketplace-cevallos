## Why

El carrusel de la portada mostraba cuatro tarjetas del mismo tamaño y ningún producto resaltaba. Se pidió usar el diseño «Vertical Image Stack» de 21st.dev.

## What Changes

- Los productos destacados forman una pila vertical: uno al frente y los vecinos arriba y abajo.
- Junto a la pila se ven los datos y las acciones del producto del frente.
- Se cambia de producto arrastrando, con flechas, con puntos o con el teclado.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `storefront-shopping`: productos destacados de la portada.

## Impact

- Solo la tienda. Sin migración, sin cambios en la API y sin dependencias nuevas: `motion` ya estaba instalado.
- «También te puede interesar» conserva su carrusel.
- Depende de ECOMM-214 solo por el orden de las ramas.
