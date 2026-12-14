---
type: minor
areas:
  - products
---

## Intent

ECOMM-219: una imagen de la descripción del producto se ve con el ancho y el alto que eligió el almacén.

## Invariants

- El HTML de la descripción sigue pasando por DOMPurify, que quita los estilos que traiga.
- El estilo que agrega `imageShapeStyle` solo lleva números sacados de `width` y `height`.
- Una imagen más ancha que la pantalla se reduce sin cambiar de forma.

## Integration guidance

- `safeHtml` llama a `imageShapeStyle` (`lib/image-shape.mjs`) después de limpiar el HTML.

## Verification

- `tests/products/description-image-ecomm219.test.mjs`.
- En un producto con una imagen de 300 × 300 sacada de una foto horizontal: se ve cuadrada y recortada.
