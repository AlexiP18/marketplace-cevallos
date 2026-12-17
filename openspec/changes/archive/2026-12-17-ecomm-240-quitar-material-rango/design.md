## Context

ECOMM-238 y ECOMM-239 no llegaron a `main`. ECOMM-239 se apila sobre ECOMM-238 y movió la fórmula a `footwear-catalog/pricing.ts`.

## Decisions

- Se quita el porcentaje con un cambio nuevo y no revirtiendo commits, porque ECOMM-239 depende del código de ECOMM-238 y ya está en la rama local.
- `price-adjusted-multi-input.tsx` vuelve a la versión anterior a ECOMM-238: un solo contador «Ajuste de precio» por opción.
- `variantCost` vuelve a sumar los ajustes sin escalar. `configurationCost`, `CostParts`, `MATERIAL_FULL` y `MATERIAL_LIMITS` se eliminan.
- Un `factorMaterial` que quedara guardado en la columna `jsonb` se ignora: el campo ya no existe en el esquema ni en la consulta, y el cálculo no lo lee. Al guardar el producto desde la ficha, la lista se escribe sin él.
