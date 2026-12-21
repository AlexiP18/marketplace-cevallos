---
type: minor
areas:
  - products
  - account
---

## Intent

ECOMM-246: los productos relacionados van justo debajo del producto y son de su misma categoría. El modal «Reclamo a un
taller» cabe en cualquier pantalla.

## Invariants

- La sección parte de la categoría más específica del producto. Con menos de 4 modelos se completa con la que la
  contiene; la general solo se usa si no hay otros relacionados.
- El modal del reclamo no pasa del alto de la pantalla: título y botones fijos, y solo el cuerpo se desplaza.

## Integration guidance

- `RelatedProducts` recibe `categories` (las colecciones del producto, con `id`, `slug` y `parent.id`) en lugar de
  `collectionSlug`. El orden y la mezcla están en `features/products/related-categories.ts`, sin dependencias de Next.
- La etiqueta de caché `related-products-<slug>` se mantiene, una por cada categoría consultada.
- El texto en español de `Product.relatedProducts` pasa a «Productos relacionados».

## Verification

- `npm test`, ESLint, tipos, build y `npm run upgrade:validate`.
- Abrir la ficha de un modelo único en su categoría: aparecen otros de la categoría que la contiene.
- Abrir «Presentar un reclamo» a 594 × 382 px: se ven el título y los botones.
