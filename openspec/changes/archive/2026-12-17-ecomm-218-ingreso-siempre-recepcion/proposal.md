## Why

«Gestionar variantes» conserva el select «Ingreso de los pares». Listaba las perchas hasta ECOMM-216; ahora solo ofrece «A recepción» y «Solo crear variantes». La segunda opción ignora las cantidades escritas, y la misma pantalla ya crea variantes sin stock con «Crear las N variantes que faltan».

## What Changes

- Se quita el select. Los pares escritos en la tabla entran siempre a recepción con su QR, y una nota fija lo explica.
- Las variantes sin stock se crean con «Crear las N variantes que faltan», que respeta los filtros y las combinaciones elegidas.
- Un rol sin acceso a Bodega sigue creando variantes sin ingresar pares.

## Impact

- Capacidad: `footwear-variants-inventory`.
- Código: `plugins/footwear-catalog/dashboard/components/editable-variant-matrix.tsx`.
- Sin migraciones ni cambios en el Admin API.
