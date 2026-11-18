## Why
ECOMM-109: https://linear.app/joel-penaloza/issue/ECOMM-109

El usuario pidió quitar la propiedad y el campo «Horma» de la ficha del producto: no sabe para qué se usa.

**Situación actual:**
- La horma solo alimentaba un filtro del catálogo que la tienda ya no ofrece.
- En producción, 1 de 5 productos tenía un valor («casual», que parece un estilo).

## What Changes
- **Ficha del producto:** se quita el campo personalizado `Product.horma`.
- **Migración `1791778000000`:**
  - redefine `footwear_attributes_for` con el cuerpo original menos la línea de la horma;
  - el trigger `footwear_product_attributes` deja de vigilar la columna;
  - borra `horma` del índice `footwear_catalog_attribute`;
  - elimina `customFieldsHorma`;
  - `down()` restaura la columna (sin datos), la función y el trigger.
- **Filtros:** `horma` sale de las claves de filtro. La API lo conserva como obsoleto, ignorado en la entrada y vacío en los valores, para que la tienda compilada antes siga funcionando durante el despliegue. La tienda deja de pedirlo.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `footwear-catalog`: el filtro JSONB ya no incluye la horma, y el producto no la tiene. El filtro `horma` heredado se ignora y sus valores salen vacíos.

Las menciones de la «horma del taller» en la tabla de tallas (`seller-management`, `storefront-shopping`, ECOMM-73) se refieren al molde y no cambian. `storefront-shopping` ya exigía no ofrecer Horma y que `horma=` no filtre.

## Impact
- **Código:**
  - `footwear-catalog/{catalog-custom-fields.ts, services/catalog-attribute.ts, api/footwear-catalog.graphql.ts}`;
  - `storefront/src/features/catalog/data.ts`;
  - la migración.
- **Pruebas:**
  - `footwear-horma-removed.test.cjs`;
  - `label-traceability.test.cjs` y `catalog-search.integration.ts`, actualizadas.
- **Datos:** se pierde el único valor de horma en producción.
