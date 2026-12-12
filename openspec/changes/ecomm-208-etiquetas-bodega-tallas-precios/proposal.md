## Why

La revisión del dashboard del almacén (ECOMM-208) encontró cinco problemas:

- En «Generar etiquetas» las cantidades se escribían a mano y el PDF emitía códigos nuevos que ninguna caja de Bodega tenía. Una caja con esa etiqueta se leía en Recepción y perchas con el aviso «no tiene un par registrado». Lo mismo pasaba con el botón «Imprimir etiquetas nuevas» del aviso de reimpresión.
- El código de barras de la plantilla podía quedar tan chico que una pistola 1D no lo leía (la plantilla de Janmart: 30,2 × 7,3 mm, barras de 0,18 mm).
- La página de etiquetas no mostraba cómo queda la plantilla elegida sin abrir el editor.
- La Tabla de tallas tenía bloques fijos (Pequeño, Mediano, Grande) que no seguían los rangos de talla del taller: un rango nuevo, como Extra Grande 46–50, no tenía bloque.
- El selector de Estilo filtraba por tipo (Teen mostraba 5 de 11 estilos visibles) y la sección de precios no distinguía el costo del precio de venta al público con IVA.

## What Changes

- «Generar etiquetas» muestra, por variante, las cajas de Bodega (en el almacén y con código vigente) y cuántas ya se imprimieron. Las cantidades no se editan. Se elige imprimir solo las cajas sin imprimir o todas, y qué combinaciones entran. El PDF usa los códigos que esas cajas ya tienen y anota la primera impresión (`label_code.printedAt`).
- El servidor rechaza un PDF de etiquetas que no sea de un ingreso de Bodega ni de sus cajas: los códigos nuevos solo nacen al registrar un ingreso.
- El aviso de reimpresión ya no ofrece «Imprimir etiquetas nuevas»; su botón vuelve a las cajas de Bodega del producto.
- El código de barras de la caja debe medir al menos 33 mm a lo largo de las barras y 8 mm de alto (barras de 0,2 mm). El editor lo muestra en el área y no deja guardar; el servidor lo rechaza al guardar la plantilla y al generar el PDF.
- Arriba de «Plantillas», un bloque muestra la plantilla elegida dibujada con datos de ejemplo.
- La Tabla de tallas tiene un bloque por cada rango de talla visible del taller, con un botón para cargar todos sus números, y «Otros números» para los que no caen en ningún rango. Precios avisa que cada rango tiene su bloque en la Tabla de tallas.
- El selector de Estilo ofrece todos los estilos visibles del taller, primero los sugeridos para el tipo o el género.
- Precios llama «costo base» al precio base y muestra el desglose costo, precio sin IVA, IVA y PVP. El precio de las variantes creadas desde ahora es el PVP (costo × (1 + margen) + IVA del almacén) cuando el canal guarda precios con IVA.
- El aviso «Este QR no tiene un par registrado» pasa a «Esta etiqueta no tiene un par registrado en Bodega», porque también se lee por código de barras.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `label-design-printing`: impresión desde las cajas de Bodega, vista de la plantilla elegida y tamaño mínimo del código de barras.
- `label-traceability`: los códigos solo nacen en la recepción de Bodega; fecha de primera impresión.
- `seller-management`: Tabla de tallas por los rangos del taller.
- `footwear-pricing`: costo, precio sin IVA y PVP con el IVA del almacén.
- `footwear-catalog`: selector de Estilo con todos los estilos visibles.

## Impact

- Base de datos: columna `label_code."printedAt"` (migración `1791781100000-label-code-printed-at`), con relleno desde `label_print` y desde los PDF de Etiquetas ya terminados.
- Backend: `LabelCodeService` (`pairStock`, `pairCount`, `pairLabels`, `markPrinted`, `markBatchesPrinted`), `LabelPdfService` (modo `pairPrint`, rechazo de códigos nuevos, tamaño del código de barras), `LabelTemplateService`, consulta `labelPairStock`, `PriceTaxService` y consulta `footwearPriceTax`, mensajes de Bodega.
- Código compartido: `labeling/shared/barcode-size.ts` y `labeling/shared/area-box.ts`, sin dependencias del servidor.
- Dashboard: Etiquetas, ficha del producto (Clasificación y Precios), tabla de combinaciones y Tabla de tallas.
- Precio: las variantes nuevas de un canal con precios con IVA se guardan con IVA. Las existentes no cambian.
- Plantillas existentes con el código de barras chico (Janmart) no se pueden guardar ni imprimir hasta agrandar esa área.
