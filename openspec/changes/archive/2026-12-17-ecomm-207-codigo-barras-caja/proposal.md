## Why

El código de barras de la etiqueta llevaba el SKU de la variante, igual para todos los pares de esa talla y color. Identificaba la variante, no la caja, así que no servía para ubicar, trasladar, contar, alistar ni despachar: todo eso exigía el QR, y una pistola lectora 1D no lee QR.

El usuario propuso llevar el inventario por SKU con el código de barras. Se descartó porque pierde el control por caja y la protección contra la doble lectura. Se eligió que el código de barras identifique la misma caja que su QR (ECOMM-207).

## What Changes

- Cada caja recibe un código de barras corto y único (`SBC` + 11 cifras al azar + dígito de control), guardado junto a su QR. La etiqueta lo imprime con el SKU debajo como texto.
- El servidor acepta el código de barras de la caja donde hoy acepta su QR: ubicar, trasladar, contar, alistar, Control de pares y reetiquetado.
- La etiqueta de percha suma un código de barras corto (`SBP` + id + dígito de control).
- Un código de barras con el SKU (etiqueta anterior) sigue identificando la variante. Si se lee donde hace falta la caja, el mensaje pide leer el QR de esa etiqueta.
- Las cajas ya emitidas reciben su código de barras al reimprimir su etiqueta.
- Ninguno de los dos códigos se reimprime al mover la caja: la ubicación y el estado se guardan en el sistema.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `label-design-printing`: el código de barras de la etiqueta es el de la caja, con el SKU debajo.
- `label-traceability`: código de barras corto por caja, al azar y único; Code 128 con texto debajo.
- `warehouse-operations`: lectura de la caja y de la percha por código de barras.

## Impact

- Base de datos: columna `label_code.barcode` (migración `1791781000000-label-code-barcode`), única y opcional.
- Backend: `LabelCodeService` (emisión, reimpresión, búsqueda), `LabelPdfService` (código de barras por caja en el PDF), `parseShelfScan`, `scanLookup` (`pairCode`).
- Código compartido: `shared/box-barcode.ts`, sin dependencias del servidor.
- Dashboard: lienzo y vista previa de etiquetas, campos de lectura de Bodega, cámara con códigos de barras y etiquetas de percha.
