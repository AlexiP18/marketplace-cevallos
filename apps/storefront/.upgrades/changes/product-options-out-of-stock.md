---
type: minor
areas:
  - catalog
---

## Intent

ECOMM-112: en la ficha del producto, las opciones sin existencias se muestran desactivadas. Una opción se desactiva cuando ninguna variante con existencias la combina con lo ya elegido en las demás características. Se ve atenuada, tachada y con la etiqueta «Agotado», y no se puede elegir. «Limpiar selección» quita lo elegido.

## Invariants

- La disponibilidad sale del `stockLevel` de la Shop API. El backend vuelve a validar las existencias al añadir al carrito.
- La selección de la propia característica no cuenta: se puede cambiar de talla sin quitar antes la elegida.
- `LOW_STOCK` cuenta como disponible.

## Integration guidance

- `getSelectableOptionIds(variants, optionGroups, selectedOptions)` en `features/products/product-options.ts` devuelve los ids de opción que se pueden elegir.
- `ProductInfo` desactiva el `RadioGroupItem` y marca la etiqueta con `data-unavailable`. La guía de tallas solo recibe los números con existencias.
- Claves nuevas en `Product`: `optionUnavailable` y `clearSelection`.

## Verification

- En el navegador, con existencias en cero en algunas variantes de la base local:
  - la talla sin existencias aparece desactivada al abrir la ficha;
  - al elegir un color se desactivan sus tallas agotadas, y al elegir talla, el color sin existencias en ella;
  - el clic sobre una opción desactivada no cambia nada;
  - «Limpiar selección» vuelve a habilitar las opciones.
- Pruebas `tests/products/selectable-options.test.mjs`, tipos, ESLint, build y `npm run upgrade:validate`.
