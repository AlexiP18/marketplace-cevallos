## Why

- Las tarjetas de producto de la tienda llevaban el taller en una franja propia, la foto cuadrada y el enlace «Ver tallas y detalles» como texto pequeño; no mostraban si el modelo estaba disponible.
- Al pasar el cursor solo cambiaba el color del borde.

## What Changes

- Tarjeta con el estilo «Product Card»: foto 4:3 con borde fino, taller sobre el nombre, precio destacado, disponibilidad con ícono y texto, y botón principal a lo ancho hacia la ficha.
- Borde degradado «Background Gradient» al pasar el cursor o enfocar la tarjeta.

## Impact

- Capacidad: `storefront-shopping`.
- Código: `apps/storefront` (tarjeta del inicio, búsqueda, colecciones, página del taller y productos relacionados). La tarjeta técnica del catálogo `/storefront/catalogo` no cambia. Sin cambios en el servidor ni dependencias nuevas.
