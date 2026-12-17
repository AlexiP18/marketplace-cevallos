## Why

- Dos productos de un almacén pueden llevar el mismo código del modelo; ya pasó con `AS-02`.
- «Insertar imagen» de la descripción pide ancho y alto en dos campos sueltos. Cambiar uno solo no tiene efecto visible, y una foto de 3000 px entra a tamaño completo.
- El porcentaje del IVA solo se cambia en la base de datos.

## What Changes

- El código del modelo no se repite entre los productos del almacén. La ficha avisa al escribirlo y detiene el guardado; el servidor lo rechaza. Duplicar un producto le pone a la copia un código propio.
- El tamaño de la imagen se elige con botones (pequeña, mediana, grande), con un control deslizante que mantiene la proporción, o con ancho y alto exactos. La tienda muestra la forma elegida y recorta lo que sobra.
- Multivendedor → IVA muestra el porcentaje vigente. El superadministrador lo cambia y decide si el PVP de las variantes existentes se recalcula o se mantiene.

## Impact

- Capacidades: `footwear-catalog`, `footwear-pricing`.
- Código: `plugins/footwear-catalog`, `plugins/shared/dashboard` (control de imagen y ajustes del bundle) y `apps/storefront/src/lib`.
- Admin API: `footwearProductCodeConflict`, `footwearPriceTaxUsage` y `updateFootwearPriceTax`.
- Sin migraciones. Un producto que hoy repite su código pide otro la próxima vez que se guarde su ficha.
