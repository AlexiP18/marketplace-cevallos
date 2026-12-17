## Why
El usuario pidió el 2026-12-17 dejar el ajuste por rango de talla como estaba al inicio. ECOMM-238 había sumado a cada rango un porcentaje de material («Material», de 10 % a 300 %) que multiplicaba la capellada y la suela, junto al ajuste fijo. Con la tabla editable de ECOMM-239, un precio distinto por configuración se escribe directamente en la tabla.

## What Changes
- Cada rango de talla vuelve a tener solo su ajuste de precio, un monto fijo, como antes de ECOMM-238.
- Se quitan el subcampo `factorMaterial` de `ajustesRangoTalla`, su validación, el contador «Material», su texto de ayuda y la nota «(material al X %)» del desglose.
- El cálculo vuelve a ser base + ajustes de rango, capellada y suela + extras, con el margen y el IVA. La tabla editable, los precios manuales y «Variantes que ya existen» de ECOMM-239 no cambian.
- Sin migración: el subcampo vivía dentro de la columna `jsonb` del producto. En la base local ningún producto tenía un porcentaje guardado.

## Capabilities
### Modified Capabilities
- `footwear-pricing`: «Precio base y ajustes» y «Cálculo por configuración» vuelven al ajuste fijo por rango.

## Impact
- `footwear-catalog/pricing.ts`, `catalog-custom-fields.ts`, la ficha (`product-pricing-input.tsx`, `price-adjusted-multi-input.tsx`) y la consulta de `variant-matrix-model.ts`.
- `test/ecomm238.test.cjs` se elimina porque prueba solo el porcentaje. `test/ecomm239.test.cjs` cambia su dato de prueba: el rango Pequeño ya no lleva 80 %, y la sugerencia de Pequeño · Cuero · PVC pasa de 2632 a 2777 centavos.
