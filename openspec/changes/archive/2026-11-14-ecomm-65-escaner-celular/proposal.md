## Why
ECOMM-65: https://linear.app/joel-penaloza/issue/ECOMM-65

El personal del almacén trabaja con el celular, pero solo Alistamiento tenía cámara, y solo para QR. Recepción, Ubicar, Traslado, Existencias y Kardex obligaban a escribir el SKU (35 caracteres). Además, el respaldo `jsqr` no lee códigos de barras, así que en iPhone no había lectura de Code 128.

## What Changes
- Lector compartido `CodeScanner`:
  - usa `BarcodeDetector` si el navegador admite los formatos pedidos y, si no, ZXing (`@zxing/library`), que reemplaza a `jsqr`;
  - lee QR y Code 128, decodifica en el dispositivo y se carga solo al abrir la cámara.
- Consulta `warehouseScanLookup(code)` de solo lectura. Traduce el QR individual `SBX1:` emitido en el canal activo, o un SKU, a su variante. No consume la etiqueta.
- Lector en los apartados de Bodega:
  - **Recepción:** elige la variante.
  - **Ubicar y Traslado:** elige el origen.
  - **Existencias:** indica en qué percha está el par.
  - **Kardex:** filtra por SKU.
  - **Alistamiento:** queda en modo continuo. Sin línea elegida, el QR asigna la línea y percha pendientes de su variante.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `warehouse-operations`: lectura con la cámara en los apartados de Bodega.
- `label-traceability`: lectura de QR y Code 128 con la cámara.

## Impact
- `shared/dashboard` (`code-scan.ts`, `code-scanner.tsx`).
- `warehouse` (consulta y página de Bodega) y `labeling` (`LabelCodeService.find`).
- Dependencias: se agrega `@zxing/library` (Apache-2.0) y se retira `jsqr`.
- Sin migraciones.
