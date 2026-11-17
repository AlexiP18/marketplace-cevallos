## Why
ECOMM-81: https://linear.app/joel-penaloza/issue/ECOMM-81

- En «Características del calzado» (ECOMM-80), Talla era una lista de una sola opción. El comprador pidió elegir varias tallas con bloques de números.
- Los títulos del bloque no tenían ícono.
- La navegación (Catálogo, Hombre, Mujer, Niños, Infantil y Talleres) era solo texto.

## What Changes
- **Talla:** una cuadrícula de bloques con los números disponibles, de selección múltiple. Cada bloque elegido se ve relleno con el color principal.
  - La URL repite el parámetro (`talla=38&talla=40`).
  - La búsqueda devuelve el calzado que tiene alguna de las tallas, junto con los demás filtros, en una misma variante.
- **Íconos:**
  - Títulos del bloque: Talla (regla), Color (paleta), Capellada (capas) y Suela (huellas), los mismos de la ficha del producto (ECOMM-74).
  - Navegación: Catálogo (cuadrícula), Hombre (♂), Mujer (♀), Niños (mochila), Infantil (bebé) y Talleres (tienda), en la barra y en el menú del celular. Otras categorías usan una huella.
- **API:** `FootwearAttributeFilterInput.tallas: [String!]`, de hasta 30 tallas. `talla` se conserva y se suma a la lista.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `footwear-catalog`: búsqueda con varias tallas.
- `storefront-shopping`: tallas de selección múltiple e íconos en filtros y navegación.

## Impact
- **Servidor:** `CatalogAttribute` (`footwearContainments`), el esquema y la prueba `test/footwear-sizes.test.cjs`, más un caso en `test/catalog-contract.integration.ts`.
- **Storefront:**
  - en `features/search`: `search-helpers.ts`, `footwear-filter-options.ts` y `footwear-filters.tsx`;
  - en `site/navigation`: `collection-icon.tsx` (nuevo), `navbar.tsx`, `navbar-collections.tsx`, `navbar-link.tsx` y `mobile-nav.tsx`;
  - pruebas en `tests/search`.
