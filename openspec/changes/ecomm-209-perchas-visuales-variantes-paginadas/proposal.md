## Why

La revisión del dashboard del almacén (ECOMM-209) encontró cinco problemas:

- «Recepción y perchas» apilaba seis tareas en una sola página larga.
- Una percha se creaba escribiendo su código y una lista de columnas («3, 3, 2»), sin ver cómo quedaba, y las perchas existentes eran una lista de texto.
- «Variantes de producto», en la ficha, repetía una tabla de 25 tallas donde casi todas las celdas estaban en cero.
- «Gestionar variantes» mostraba todas las filas juntas.
- Etiquetas mostraba todas las combinaciones del producto al llegar desde un ingreso, y la plantilla elegida no decía qué variables usa.

## What Changes

- «Recepción y perchas» tiene seis pestañas: Perchas y ubicaciones, Registrar movimiento físico, Ubicar cajas escaneando, Ingresos con QR, Trasladar entre perchas y Existencias ubicadas.
- Una percha se diseña con sus datos a la izquierda (código con la convención `P-A01`, descripción, niveles y máximo de columnas por nivel) y su diagrama a la derecha. Al guardar se pregunta si se agrega otra.
- Las perchas existentes se ven como diagramas en un carrusel, con las cajas de cada lugar. Pulsar una abre sus características y sus productos (consulta nueva `warehouseShelfProducts`).
- «Variantes de producto» resume los colores, capelladas, suelas y tallas elegidos y las combinaciones con pares.
- «Gestionar variantes» tiene filas por página y paginación.
- «Generar etiquetas» muestra solo las variantes del ingreso elegido o, sin ingreso, las que tienen cajas en Bodega. La plantilla elegida detalla las variables que usa.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `warehouse-operations`: pestañas, diseño visual y detalle de perchas.
- `footwear-variants-inventory`: resumen de variantes en la ficha y paginación.
- `label-design-printing`: variantes del ingreso y variables de la plantilla elegida.

## Impact

- Backend: una consulta de solo lectura en Bodega. Sin migraciones ni cambios en las mutaciones.
- Dashboard: Bodega, Catálogo, Etiquetas y el recorrido guiado de Recepción y perchas.
- Depende de ECOMM-208.
