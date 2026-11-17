## Why
ECOMM-98: https://linear.app/joel-penaloza/issue/ECOMM-98

En Mayorista B2B se pidió:
- quitar «Ubicación de almacenamiento» de las tarjetas;
- no repetir tarjetas de un mismo modelo cuando varían sus propiedades.

En el catálogo local, las tarjetas se agrupaban por taller + modelo + color + capellada + suela, así que 15 modelos generaban 34 tarjetas. Además, `calzarteCatalog` paginaba por variante (60 por página): «Bota Trekking» quedaba partido entre las páginas 1 y 2.

## What Changes
- **Paginación por modelo:** `calzarteCatalog` pagina por modelo (`take` y `skip` cuentan modelos; 12 por defecto, 24 como máximo) y devuelve todas las variantes de esos modelos que cumplen los filtros.
  - Nuevo campo `totalModels`.
  - `totalItems` sigue contando las variantes (métrica del encabezado).
- **Una tarjeta por modelo** en Mayorista B2B, con selectores de color, capellada y suela que solo aparecen si la propiedad varía:
  - una opción que no existe con las otras propiedades se marca con borde punteado y, al elegirla, ajusta lo mínimo;
  - las tallas, el stock, la foto, el SKU, la curva y la cotización usan la combinación elegida;
  - cambiar de combinación reinicia la curva.
- **Sin ubicación** de almacenamiento en Mayorista B2B. La tarjeta muestra el rango de tallas y el stock total de la combinación.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `storefront-shopping`: catálogo mayorista por modelo.

## Impact
- **Servidor:**
  - `footwear-catalog/services/public-catalog.service.ts`;
  - `catalog-attribute.ts` (`productIds` interno, no expuesto en la API);
  - GraphQL `CalzarteCatalog.totalModels`;
  - prueba `test/public-catalog-models.test.cjs`.
- **Tienda:**
  - `features/catalog/{combinations.ts,store.tsx,data.ts,model.ts,components/product-card.tsx}` y mensajes;
  - prueba `tests/catalog/model-combinations.test.mjs`.
- **Consumidores de `calzarteCatalog`:** solo el catálogo de la tienda y la prueba de contrato (`test:catalog-contract`), que sigue válida con `take` 5.
