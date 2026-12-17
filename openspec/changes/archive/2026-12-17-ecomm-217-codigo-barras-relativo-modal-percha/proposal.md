## Why

**Código de barras.** La plantilla usa unidades relativas, pero el mínimo legible se medía en ellas como si fueran milímetros. Una plantilla de 70 × 40 que se imprime a 105 × 59 mm se rechazaba aunque el código saliera legible: de 7 plantillas guardadas en desarrollo, 5 no se podían imprimir. Al revés, la hoja no se revisaba: con muchas columnas o filas el PDF salía con códigos que una pistola 1D no lee. Además, la imagen tenía una proporción fija, y en una franja angosta el código quedaba corto aunque sobrara largo.

**Modal de la percha.** El título y el botón de guardar se desplazaban con el contenido. Al pulsar el cuadro elegido, se soltaba en vez de mostrar sus productos, y las cajas leídas no aparecían en la tabla hasta guardar.

## What Changes

- El código de barras se mide en los milímetros de la etiqueta impresa. Llena su área, acorta las barras en un área angosta, no se deforma y no baja de 33 mm de largo ni de 5 mm de barra.
- En el lienzo, el mínimo es un porcentaje de la etiqueta, calculado con la hoja sugerida (A4, unas 10 por hoja). Un área chica crece sola hasta el mínimo al colocar el código, y «Agrandar al mínimo» corrige una existente.
- En la hoja del PDF, las columnas y las filas tienen un tope según el papel y los márgenes. Un valor mayor baja al tope, con un aviso. El servidor rechaza una hoja que deje ilegible el código.
- El modal de la percha tiene encabezado y pie fijos.
- La tabla de productos separa «Por guardar» de «Ya guardadas». Pulsar el cuadro elegido ya no lo suelta: se suelta con «Ver toda la percha».

## Impact

- Capacidades: `label-design-printing`, `warehouse-operations`.
- Código: `plugins/labeling` (`shared/sheet-layout.ts`, `shared/barcode-size.ts`, renderizador, PDF y editor) y `plugins/warehouse/dashboard`.
- Sin migraciones ni cambios en el Admin API. Las plantillas guardadas no cambian.
