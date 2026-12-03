## Why
ECOMM-182: https://linear.app/joel-penaloza/issue/ECOMM-182

`catalog-search.integration.ts` fallaba de forma intermitente en `getCollectionIds`. La prueba crea productos y stock, lo que encola trabajos de indexación de `DefaultSearchPlugin` en `update-search-index`, y después escribe sus propias filas en `search_index_item`. Un trabajo tardío reescribía esas filas con los datos reales (colecciones `12,18,11` en la copia), como confirmó un registro de los trabajos pendientes.

## What Changes
- La prueba espera a que `update-search-index` no tenga trabajos pendientes antes de escribir sus filas y después de recibir stock en la percha.
- `index()` reemplaza la fila del canal e idioma de la prueba en lugar de omitirla si ya existe (`ON CONFLICT DO NOTHING`).

## Impact
- Solo la prueba. Sin cambios de comportamiento ni de API: `skip_specs: true`.
