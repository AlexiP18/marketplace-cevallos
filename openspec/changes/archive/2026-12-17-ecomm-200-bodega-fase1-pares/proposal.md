## Why
El diagnóstico de inventario, bodega y etiquetado del 2026-12-08 encontró cuatro brechas críticas:
- No existe el par físico. Hay cantidades por percha y, aparte, QR sueltos que nacen al generar un PDF, en la cantidad que se escriba.
- Si se cancela un pedido ya escaneado, su escaneo queda guardado y ese QR no vuelve a validar ningún par.
- Cada PDF crea QR nuevos y los anteriores siguen válidos: no hay reimpresión del mismo QR.
- Un reintento de la recepción suma el stock dos veces.

El usuario pidió implementar la Fase 1 («operación básica en bodega») el 2026-12-09.

## What Changes
- **Pares serializados.** Cada ingreso crea un par por unidad, con su QR `SBX1:` y su estado: en recepción, en percha, alistado o despachado. El QR no guarda percha ni estado; se consultan al escanear.
- **Recepción.**
  - La percha es opcional. Sin percha, los pares quedan en una ubicación de recepción que no se vende.
  - Una clave de solicitud evita sumar dos veces un reintento.
- **Etiquetas de percha.** Cada percha tiene un QR propio `SBS1:` y se imprime desde «Recepción y perchas».
- **Ubicar escaneando.** Se escanea el QR del par y luego el de la percha (o su código). Desde recepción, el par pasa a la percha; desde otra percha, se traslada. Un lote se reparte en varias perchas.
- **Pares con QR.** El traslado y el ajuste negativo por cantidad ya no mueven pares con QR.
- **Alistamiento.**
  - Con un QR de par, el servidor usa la percha donde está registrado y exige que esté en percha.
  - Repetir el escaneo en la misma línea no cuenta dos veces.
  - Las líneas se ordenan por percha.
- **Cancelación.** Al cancelarse el pedido, sus escaneos se liberan en la misma transacción y el QR vuelve a servir.
- **Despacho.** Al enviarse, los pares alistados pasan a despachados.
- **Pares sin QR.** El stock anterior se serializa percha por percha sin mover stock.
- **Reimpresión.** «Imprimir» en un ingreso abre Etiquetas con los mismos QR del lote; el servidor no admite más pares de los que tiene.
- **Historial.** Cada cambio del par queda en un historial que un trigger protege contra cambios y borrados.

**Decisiones tomadas por defecto**, a confirmar por el usuario:
- un par en recepción no se vende;
- los traslados siguen con dos asientos de suma cero;
- el supervisor es el rol Administrador;
- se imprime en hojas PDF.

## Capabilities
### Modified Capabilities
- `warehouse-operations`: recepción, traslado y alistamiento por par; etiquetas de percha; liberación al cancelar; serialización; historial.
- `label-traceability`: códigos de un ingreso habilitados al registrarse, reutilizables tras cancelar, y reimpresión del mismo lote.

## Impact
- Migración `1791780500000-warehouse-pairs`:
  - tablas `warehouse_receipt`, `warehouse_pair`, `warehouse_pair_event` (con trigger) y `warehouse_reception_area`;
  - columna `warehouse_shelf.scanCode`, con valor por defecto para las perchas existentes.
- `plugins/warehouse`:
  - entidades nuevas, `pair-states.ts`, `services/warehouse-pair.service.ts` y `warehouse-order-process.ts`;
  - cambios en `warehouse.service.ts`, `warehouse-fulfillment-process.ts`, `warehouse.plugin.ts` y `api/*`;
  - en el dashboard: `pair-operations.tsx`, `shelf-labels.ts`, `receipts-view.tsx`, `picking-view.tsx` y `warehouse-queries.ts`.
- `plugins/labeling`:
  - `label-code.service.ts`: códigos habilitados al emitirse y lectura de un lote;
  - `label-pdf.service.ts`: lote de reimpresión;
  - `dashboard/labeling-page.tsx` y `labeling-model.ts`: modo de reimpresión.
- `plugins/marketplace/marketplace-file.service.ts`: el lote del PDF lo decide el servicio de etiquetas.
- GraphQL de administración:
  - `receiveWarehouseStock` admite `shelfId` vacío y `requestKey`;
  - `scanWarehousePair` admite `shelfId` vacío;
  - nuevas: `serializeWarehouseStock`, `placeWarehousePair`, `warehouseSerializationPending` y `warehouseReceipts`.
- `docs/architecture.md`: consultas de la serialización que unen perchas, stock y pares del canal.
