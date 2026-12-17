---
type: minor
areas:
  - catalog
---

## Intent

ECOMM-231: la tarjeta de producto toma el estilo «Product Card» (foto 4:3, taller, nombre, precio, disponibilidad y botón principal a lo ancho) y al pasar el cursor o enfocarla se ilumina con el borde degradado de «Background Gradient».

## Invariants

- La tarjeta solo muestra datos del buscador: sin calificación, comparar ni tallas. Un `inStock` ausente cuenta como disponible.
- El botón «Ver tallas y detalles» es el único enlace a la ficha y cubre la tarjeta; el taller, guardar y WhatsApp quedan encima y conservan su función.
- El degradado es CSS, aparece en 300 ms, se desplaza una vez en 450 ms y no se repite; con movimiento reducido no hay transición.

## Integration guidance

- Componentes genéricos nuevos: `components/ui/background-gradient.tsx` y `components/ui/product-card.tsx` (`productCardSurface`, `ProductCardMedia`, `ProductCardStock`).
- `ProductCardFragment` pide `inStock`; el esquema de tipos de la tienda no lo trae, así que se lee como `product.inStock !== false`.
- `.product-card` ya no define borde en `globals.css` y se quitó la regla que bajaba el botón de guardar cuando había taller.
- Sin textos nuevos: usa `Product.inStock`, `Product.outOfStock` y `Product.viewDetails`.

## Verification

- `tests/products/product-card-ecomm231.test.mjs`, tipos, ESLint y `npm run upgrade:validate`.
- En el navegador: el borde aparece con el cursor y con Tab, y no hay desborde en 382 px con dos columnas.
