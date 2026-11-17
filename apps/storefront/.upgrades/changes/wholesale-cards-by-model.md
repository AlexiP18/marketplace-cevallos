---
type: minor
areas:
  - catalog
---

## Intent

ECOMM-98: Mayorista B2B muestra una tarjeta por modelo, con selectores de color, capellada y suela, y sin la ubicación de almacenamiento. El catálogo pagina por modelo.

## Invariants

- **Paginación:** en `calzarteCatalog`, `take` y `skip` cuentan modelos y llegan todas sus variantes que cumplen los filtros. `totalModels` define la paginación y `totalItems` sigue contando variantes.
- **Tarjeta:** las tallas, la curva y la cotización de la tarjeta son las de la combinación elegida.

## Integration guidance

- **Props:** `ProductCard` recibe `modelVariants`, en lugar de `variants`.
- **Agrupación en `store.tsx`:**
  - en Mayorista B2B, por taller + modelo;
  - al detal, por combinación, como antes.
- **Datos:** `CatalogData` añade `totalModels`. `CATALOG_MODELS_PER_PAGE` es 12.

## Verification

- Ejecutar `npm test` (`tests/catalog/model-combinations.test.mjs`).
- En `/storefront/catalogo?modo=b2b`:
  - cada modelo aparece una vez;
  - cambiar color o capellada cambia la foto, el SKU y las tallas;
  - no aparece «Ubicación de almacenamiento».
