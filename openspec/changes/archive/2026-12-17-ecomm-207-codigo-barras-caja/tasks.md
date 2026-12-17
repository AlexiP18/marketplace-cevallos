## 1. Código de barras de la caja

- [x] 1.1 `shared/box-barcode.ts`: formato `SBC` y `SBP`, dígito de control y lectura.
- [x] 1.2 Columna `label_code.barcode`, única y opcional, con su migración.
- [x] 1.3 `LabelCodeService`: emite el código al azar sin abortar la transacción, lo asigna al reimprimir cajas anteriores y busca la caja por QR o por código de barras.
- [x] 1.4 PDF: el código de barras de cada caja encima de la etiqueta base, con el SKU debajo y el giro del área.

## 2. Bodega

- [x] 2.1 Percha por su código de barras (`parseShelfScan` y la lista del dashboard) y código de barras en la etiqueta de percha.
- [x] 2.2 Campos y cámaras de ubicar, contar, Control de pares, reetiquetado y alistamiento aceptan el código de barras.
- [x] 2.3 Mensajes para un código de barras con el SKU, dañado o de percha.

## 3. Verificación

- [x] 3.1 Pruebas unitarias, incluido el PDF rasterizado y decodificado.
- [x] 3.2 Prueba en el navegador sobre una copia de la base: imprimir etiquetas, leer el código de barras del PDF y ubicar la caja con él.
