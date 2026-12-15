## Why

- Después de «Descargar PDF» o «Imprimir», la vista previa seguía abierta y se podía imprimir otra vez.
- Abrir la vista previa ya contaba como impresión, aunque nadie imprimiera.
- Cualquier persona del almacén podía reimprimir una orden ya etiquetada. Dos etiquetas con el mismo QR en dos cajas rompen el alistamiento y el conteo.

## What Changes

- La vista previa no cuenta como impresión. «Descargar PDF» e «Imprimir» anotan las etiquetas como impresas, registran quién y cuándo, cierran la vista previa y dejan la página de Etiquetas sin cajas.
- Un PDF se descarga o se imprime una sola vez.
- Sin más, un enlace de Bodega imprime solo las cajas cuya etiqueta nunca se imprimió.
- Reimprimir lo ya impreso queda solo para el Administrador, desde «Ingresos con QR», y se registra.
- «Perchas y ubicaciones» ya no ofrece «Reimprimir».

## Impact

- Capacidades: `label-design-printing`, `label-traceability` y `warehouse-operations`.
- Código: `plugins/labeling`, `plugins/marketplace` (trabajos de archivos) y `plugins/warehouse`.
- Admin API: mutación nueva `confirmMarketplaceLabels(id)`; `generateMarketplaceLabels` acepta `reprint`; `unprinted` en los ingresos de `warehouseReceipts`.
- Sin migración.
