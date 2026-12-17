---
type: minor
areas:
  - products
  - site
---

## Intent

ECOMM-215: mostrar los productos de la portada como una pila vertical de tarjetas, con el diseño «Vertical Image Stack» de 21st.dev.

## Invariants

- La rueda del ratón y el deslizamiento vertical con el dedo desplazan la página, no la pila.
- Todo lo que hace el arrastre se puede hacer con los botones y con el teclado.
- El taller, el precio, el favorito y WhatsApp del producto del frente siguen visibles.
- `RelatedProducts` usa `ProductCarousel`.

## Integration guidance

- `VerticalImageStack` (`components/ui`) no conoce productos: recibe el contenido de cada tarjeta, y quien lo usa guarda el índice y pone los botones de anterior y siguiente.
- La pila está oculta para un lector de pantalla. El texto equivalente va fuera de ella, como en `ProductStack`.
- Con uno o dos productos, la portada usa `ProductCarousel`.

## Verification

- `tests/products/product-stack-ecomm215.test.mjs`.
- En la portada: arrastrar la foto, usar las flechas y los puntos, desplazar la página con el cursor sobre la pila y abrir el producto del frente.
