## Why
El usuario pidió el 2026-12-10 ajustar «Recepción y perchas» al trabajo real de la bodega:
- una percha tiene niveles y, en algunos niveles, columnas; hoy el sistema solo sabe la percha;
- la etiqueta de la caja puede salir sin código de barras, y el SKU nuevo (`PV-<hex>`) no dice qué zapato es;
- el stock inicial que se escribe en «Gestionar variantes» no lleva a imprimir las etiquetas de esas cajas;
- al cancelar un pedido, el par alistado vuelve a la percha sin que nadie sepa que hay que regresarlo a su lugar;
- en una devolución no se ve el pedido ni la fecha de despacho;
- el conteo de percha no separa los pares que están en otra percha ni ofrece traerlos;
- la reimpresión de etiquetas no deja rastro de quién la hizo;
- la baja de un par acepta solo texto libre;
- no hay una vista de las perchas con sus cajas.

## What Changes
- **Perchas con niveles y columnas:** cada percha tiene de 1 a 20 niveles y cada nivel de 0 a 30 columnas. La forma se fija al crear la percha y el Administrador la puede cambiar si no deja cajas sin lugar. La percha tiene un solo QR; el nivel y la columna se eligen en pantalla.
- **Posición del par:** al ubicar se escanea la percha, se elige nivel y columna y se escanean las cajas. La posición se guarda en el par.
- **Alistamiento por posición:** las líneas se ordenan por percha, nivel y columna, y cada línea muestra dónde está.
- **Por reubicar:** al cancelar un pedido el par alistado vuelve a la percha, sigue vendible y queda como tarea «por reubicar»; el alistamiento avisa si toma un par en esa situación.
- **Devolución con su pedido:** el detalle del par muestra la fecha del pedido y la del despacho, y la devolución a percha pide la posición.
- **Conteo en tres grupos:** el conteo empieza escaneando la percha y separa Faltantes, Mal ubicados (con «Traer a esta percha» en un clic) y Sobrantes o inconsistentes.
- **Registro de reimpresiones:** cada reimpresión de un ingreso guarda quién y cuándo; el historial del par y la tabla de ingresos lo muestran.
- **Baja con código de motivo:** robo, daño o deterioro, pérdida u otro, además de la nota. Solo el Administrador.
- **Mapa de perchas:** cada percha dibujada por niveles y columnas con sus cajas, y una tabla de pares filtrable por percha, nivel, columna, estado y texto.
- **Etiqueta con código de barras obligatorio:** ninguna plantilla se guarda ni imprime sin el código de barras.
- **SKU descriptivo:** las variantes nuevas reciben un SKU con el código del modelo, color, capellada, suela y talla; las existentes no cambian.
- **Stock inicial con etiquetas:** «Gestionar variantes» ingresa los pares con su QR (en recepción o en una percha) y ofrece imprimir todas sus etiquetas en un PDF.

**Decisiones tomadas por defecto**, a confirmar por el usuario:
- un solo QR por percha; el nivel y la columna se eligen en pantalla;
- los SKU existentes no cambian;
- un par por reubicar sigue vendible y el alistamiento avisa;
- el supervisor es el rol Administrador;
- una plantilla sin código de barras no imprime hasta que se le agregue.

## Capabilities
### Modified Capabilities
- `warehouse-operations`: perchas con niveles y columnas, posición del par, alistamiento por posición, reubicación, devoluciones con su pedido, conteo en tres grupos, baja con código de motivo y mapa de perchas.
- `label-traceability`: SKU descriptivo y registro de reimpresiones.
- `label-design-printing`: código de barras obligatorio y un PDF con varios ingresos.
- `footwear-variants-inventory`: stock inicial desde la matriz con impresión de etiquetas.

## Impact
- Migración `1791780900000-warehouse-shelf-positions`:
  - `levels` y `columnsPerLevel` en `warehouse_shelf`;
  - `shelfLevel`, `shelfColumn` y `relocationPendingAt` en `warehouse_pair`;
  - tabla `label_print`;
  - códigos `ROBO` y `PERDIDA` en el CHECK del kardex.
- `plugins/warehouse`:
  - `shelf-layout.ts` (nuevo, compartido con el dashboard);
  - `warehouse.service.ts`, `warehouse-pair.service.ts` y `warehouse-control.service.ts`;
  - `adjustment-reasons.ts`: motivos de baja.
- `plugins/labeling`:
  - `label_print` y `LabelCodeService.recordPrint`/`prints`;
  - `shared/label-fields.ts` y `shared/receipt-reprint.ts` (nuevo);
  - `label-pdf.service.ts`: código de barras obligatorio y varios ingresos por PDF.
- `plugins/footwear-catalog`: `variant-sku.subscriber.ts` y la matriz de combinaciones.
- Dashboard:
  - «Mapa de perchas» (`/warehouse/map`), editor de percha, ubicación por posición, tareas por reubicar;
  - alistamiento, «Control de pares», conteo y Etiquetas.
- GraphQL de administración:
  - `warehouseShelfMap`, `warehousePairs`, `warehouseRelocationTasks`, `updateWarehouseShelf` y `labelBatchPrints`;
  - `level`/`column` en la ubicación y la devolución, y `reasonCode` obligatorio en la baja.
- Depende de ECOMM-202 (MR !109) y ECOMM-204 (MR !111).
