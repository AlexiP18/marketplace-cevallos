## Why
ECOMM-90: https://linear.app/joel-penaloza/issue/ECOMM-90

Se pidió un ícono en el título «Características del calzado» y un filtro de Estilo, con selección como la del filtro de Color. El estilo (Zapatillas, Casual, Urbano, Botas…) lo elige el taller en la ficha del producto, pero la búsqueda no lo filtraba.

## What Changes
- **Servidor:**
  - `footwear.estilo` en la búsqueda: compara el campo `estilo` del producto con un parámetro enlazado; un valor desconocido no da resultados;
  - `footwearFilterValues.estilos`: estilos con productos en la categoría o el taller que se está viendo, en el orden del catálogo.
- **Tienda:**
  - filtro «Estilo» con píldoras como las de Color, con «Cualquiera» y los estilos disponibles;
  - el estilo queda en la URL (`?estilo=`) y «Limpiar filtros» lo quita;
  - nombres traducidos en es/en/de;
  - el título del bloque lleva ícono también en escritorio.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `storefront-shopping`: el bloque «Características del calzado» incluye Estilo.
- `footwear-catalog`: búsqueda por estilo del producto.

## Impact
- **Servidor:**
  - `catalog-attribute.ts`: `footwearStyle`, la condición de búsqueda y los valores `estilos`;
  - `footwear-catalog.graphql.ts`;
  - prueba `test/footwear-style.test.cjs`.
- **Tienda:**
  - `footwear-filters.tsx` (`PillFilter`);
  - `footwear-filter-options.ts`;
  - `search-helpers.ts`;
  - `footwear-filters-data.tsx`;
  - `filter-panel.tsx`;
  - mensajes `FootwearFilters.estilo` y `.styles`;
  - pruebas en `tests/search/footwear-filters.test.mjs`. Las de ECOMM-80 se actualizan al nuevo contrato del bloque.
- También lo usa el catálogo Mayorista B2B (`footwearFilterValues` del catálogo público). Allí el campo es nuevo y no cambia nada de lo existente.
