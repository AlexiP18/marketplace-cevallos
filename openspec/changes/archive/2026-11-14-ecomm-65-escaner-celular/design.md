## Decodificación
`code-scan.ts` no depende del backend:
- `formatsFor()` define los formatos: QR para `SBX1:`, y Code 128, EAN-13/8, UPC-A y Code 39 para códigos de barras.
- `normalizeScannedCode()` normaliza la lectura.
- `toLuminance()` convierte el cuadro a escala de grises.
- `createLuminanceDecoder()` usa directamente `QRCodeReader` y `MultiFormatOneDReader` de ZXing, sin `MultiFormatReader`, porque este escribe un aviso en consola por cada cuadro sin código.

`CodeScanner` prefiere `BarcodeDetector` solo si `getSupportedFormats()` incluye todos los formatos pedidos. En Chrome de escritorio Linux y en Safari usa ZXing. Además:
- toma cuadros cada 120 ms, a 1280 px de ancho para códigos de barras y 640 px para QR;
- ignora la misma lectura durante 2,5 s y vibra al leer;
- muestra la última lectura junto al botón;
- explica cuándo falta HTTPS o el permiso de cámara.

## Consulta de lectura
`WarehouseService.scanLookup()` exige un usuario del almacén (administrador, bodeguero o despachador) en el canal activo:
- **QR:** usa `LabelCodeService.find()`, que exige una etiqueta lista del canal y no aplica bloqueo.
- **Código de barras:** compara el SKU sin distinguir mayúsculas, solo entre las variantes del canal.

No escribe nada. El alistamiento sigue validando y consumiendo la etiqueta en `scanWarehousePair`.

## Etiquetas
Un Code 128 del SKU (35 caracteres, unas 409 barras) necesita unos 80 mm de ancho, es decir unos 0,2 mm por barra. En la columna vertical de unos 44 mm de la plantilla actual mide unos 0,11 mm por barra: no se lee en el PDF y una impresora de 203 ppp tampoco puede imprimirlo. Por eso el QR es la lectura principal. Rediseñar la plantilla queda como recomendación.

## Riesgos
- La cámara exige HTTPS o localhost. En desarrollo, un celular por la IP de la red local con HTTP no puede usarla.
- ZXing añade un archivo aparte de unos 450 KB, que solo se descarga al abrir la cámara.
