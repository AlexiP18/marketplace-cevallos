## Why

- El ajuste por rango de talla sumaba un monto fijo: pasar de un rango pequeño a uno grande costaba lo mismo en cuero que en sintético.
- Lo que crece con la talla es el material de la capellada y de la suela, no la mano de obra ni los extras.

## What Changes

- Cada rango de talla del producto suma «Material», un porcentaje de 10 % a 300 % (100 % si no se escribe).
- El porcentaje multiplica la suma de los ajustes de capellada y suela de la configuración. El costo base, el ajuste fijo del rango y los extras no cambian.
- Los ajustes de capellada y suela siguen siendo la diferencia sobre el costo base (opción B elegida por el usuario).
- Las estimaciones de la ficha y el precio de las variantes usan el mismo cálculo. La vista específica indica el porcentaje aplicado.
- Los productos actuales quedan en 100 %: sus precios no cambian.

## Impact

- Capacidad: `footwear-pricing` (modifica «Precio base y ajustes» y «Cálculo por configuración»).
- Código: `catalog-custom-fields.ts` (campo `factorMaterial` en `ajustesRangoTalla`, validado en el servidor), `variant-grid.ts`, `price-adjusted-multi-input.tsx`, `product-pricing-input.tsx` y la consulta de `variant-matrix-model.ts`.
- Sin migración: los ajustes se guardan en una columna `jsonb`.
