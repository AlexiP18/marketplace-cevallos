## Paginación por modelo en el servidor
`PublicCatalogService.list` hace dos búsquedas con los mismos filtros:
1. **Modelos:** `groupByProduct: true`, con `take` y `skip` de modelos. Da la página y `totalModels`.
2. **Variantes:** `productIds` de esa página, con un tope de 2000. Se ordenan según el orden de los modelos.

`totalItems` sale de un conteo de variantes sin agrupar.

- **Filtros:** como la búsqueda agrupada aplica los mismos filtros (término, talla, capellada, suela, taller, stock y `publicCatalog`), un modelo aparece si alguna de sus variantes cumple. Se devuelven solo las variantes que cumplen; con talla 38, la tarjeta solo ofrece la 38.
- **`productIds`:** es interno (`FootwearSearchInput`), no forma parte de `SearchInput` en GraphQL. El tope de 100 de la búsqueda general se mantiene.

## Combinaciones en la tarjeta
- **Lógica pura:** `combinations.ts` agrupa por `color|capellada|suela` y ordena las tallas numéricamente.
  - `attributeOptions` marca como `exact` los valores que existen con las otras dos propiedades.
  - `chooseCombination` conserva el máximo de propiedades y prefiere una combinación con stock.
- **Tarjeta:** `ProductCard` recibe `modelVariants`. `variants` pasa a ser la combinación elegida, así que el código de tallas, curva y cotización (ECOMM-91/93) no cambió.
- **Detal:** la tienda sigue agrupando por combinación, de modo que cada tarjeta tiene una sola combinación y no muestra selectores. El modo al detal de `/storefront/catalogo` muestra la portada editorial.

## Ubicación
La ubicación en bodega sirve para retirar el pedido al detal; no aporta a una cotización mayorista. La API sigue devolviendo `shelves`: el contrato no cambia.
