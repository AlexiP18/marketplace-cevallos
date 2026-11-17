## Why
ECOMM-80: https://linear.app/joel-penaloza/issue/ECOMM-80

- Las categorías Hombre, Mujer, Niños e Infantil, y «Calzado» con sus subcategorías, no mostraban ningún calzado.
  - Filtraban por las facetas «Tipo de Calzado» y «Tipo de Estilo», que ningún producto tiene.
  - Los talleres clasifican cada producto con Género, Tipo y Estilo en la ficha. Las categorías no usaban esos datos.
- El bloque «Características del calzado» de las categorías tenía cinco listas: Talla, Color, Material de capellada, Material de suela y Horma.
  - Color mezclaba códigos hexadecimales (`#1f2a44`) con nombres en minúsculas y combinaciones, sin muestra del color.
  - Los valores eran de toda la tienda, no de la categoría que se estaba viendo.
  - Debajo aparecían, además, las facetas genéricas de Vendure.
- «Horma» venía de la primera versión del catálogo (commit a585409, 2026-11-03): un dato opcional del modelo que solo un producto tiene.

## What Changes
- **Categorías:** se arman con el Género, Tipo y Estilo del producto, con un filtro de colección nuevo (`footwear-category-filter`).
  - Un producto sin tipo cuenta como Adulto; sin género, como Unisex.
  - Hombre y Mujer incluyen el calzado Unisex de adulto y de Teen. Niños es el tipo Niño; Infantil, el tipo Infantil.
  - Las subcategorías agregan el estilo.
  - Una migración cambia las 22 categorías sembradas que aún filtran por facetas. El servidor recalcula su contenido al arrancar.
- **Bloque «Características del calzado» (compra al detal):**
  - solo Talla, Color, Capellada y Suela;
  - con los valores de la categoría o del taller que se está viendo;
  - Color muestra un botón por color con su círculo y el nombre que registró el taller;
  - «Limpiar filtros» quita los cuatro filtros;
  - se quitan Horma y las facetas genéricas en categoría, búsqueda y página del taller;
  - un enlace antiguo con `horma=` ya no filtra.
- **API:** `footwearFilterValues(collectionSlug, workshop)` y el campo `colors { value name hex }`. Los campos anteriores, incluida `horma`, se conservan.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `footwear-catalog`: categorías por la clasificación del producto y valores de filtros por categoría o taller.
- `storefront-shopping`: bloque «Características del calzado» en compra al detal.

## Impact
- **Servidor:**
  - en `plugins/footwear-catalog`: `footwear-categories.ts` (puro), `footwear-category.filter.ts`, `services/footwear-category-sync.service.ts`, `CatalogAttribute.filterValues`, el esquema y el resolver;
  - migración `1791777300000-footwear-categories`;
  - prueba `test/footwear-categories.test.cjs`, más casos en `test/catalog-contract.integration.ts`.
- **Storefront:**
  - en `features/search`: `footwear-filter-options.ts` (puro), `footwear-filters.tsx` y `footwear-filters-data.tsx`;
  - se elimina `facet-filters.tsx`;
  - páginas de categoría, búsqueda y taller;
  - mensajes es/en/de.
- **Datos:** la migración solo reescribe el campo `filters` de las colecciones sembradas que aún usan `facet-value-filter`. No toca productos ni facetas. `down` restaura los filtros por facetas cuando las facetas existen.
