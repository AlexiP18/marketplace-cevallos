## Why
ECOMM-180: https://linear.app/joel-penaloza/issue/ECOMM-180

- En Alistamiento, el almacenista identificaba el par solo por el nombre de la variante.
- El despacho podía confirmarse sin la guía de remisión, la guía de envío ni la factura electrónica.

## What Changes
- **Atributos del par:** `WarehousePickLine.attributes` (talla, color, capellada y suela, desde las opciones de la variante). Se muestran por separado en la tabla del pedido y en el modal de escaneo.
- **Documentos obligatorios:**
  - `WarehouseService.dispatch` rechaza el despacho si falta alguno de los tres documentos;
  - el formulario indica cuáles faltan y desactiva «Confirmar despacho».

## Impact
- **Contrato:** campo nuevo en la Admin API.
- **Despacho:** queda bloqueado sin documentos.
- **Sin migraciones.**
- **Pendiente de aclarar:** el punto del modal «Escanear con la cámara» llegó incompleto.
