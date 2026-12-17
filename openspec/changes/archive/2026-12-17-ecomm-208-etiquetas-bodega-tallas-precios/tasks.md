## 1. Etiquetas desde las cajas de Bodega

- [x] 1.1 Columna `label_code."printedAt"` con su migración y relleno.
- [x] 1.2 `LabelCodeService`: `pairStock`, `pairCount`, `pairLabels`, `markPrinted` y `markBatchesPrinted`; consulta `labelPairStock`.
- [x] 1.3 `LabelPdfService`: modo `pairPrint`, rechazo de códigos nuevos y anotación de la primera impresión al terminar el PDF.
- [x] 1.4 «Generar etiquetas» de solo lectura, con cajas en Bodega, ya impresas y la elección de qué imprimir; sin «Imprimir etiquetas nuevas».
- [x] 1.5 Bloque de la plantilla elegida arriba de «Plantillas».
- [x] 1.6 Aviso «Esta etiqueta no tiene un par registrado en Bodega».

## 2. Código de barras legible

- [x] 2.1 `barcode-size.ts` y el rechazo en el servidor al guardar la plantilla y al generar el PDF.
- [x] 2.2 Medida y mínimo en el inspector del área; el editor no guarda.

## 3. Catálogo y Tabla de tallas

- [x] 3.1 Selector de Estilo con todos los estilos visibles.
- [x] 3.2 `footwearPriceTax`, desglose de costo, precio sin IVA, IVA y PVP, y precio de las variantes nuevas con IVA.
- [x] 3.3 Bloques de la Tabla de tallas por los rangos del taller y aviso en Precios.

## 4. Verificación

- [x] 4.1 Pruebas unitarias (`ecomm208.test.cjs`) y ajuste de las pruebas afectadas.
- [x] 4.2 Pruebas de integración `warehouse-pairs`, `marketplace`, `warehouse-relabel` y `warehouse-control`.
- [x] 4.3 Prueba en el navegador sobre una copia de la base.
