## Context

Etiquetas (`labeling`) emite los códigos y dibuja el PDF; Bodega (`warehouse`) crea los pares al registrar un ingreso y depende de `LabelCodeService`. Hasta ECOMM-207, «Generar etiquetas» emitía un lote nuevo con las cantidades que se escribían, sin pares en Bodega.

## Goals / Non-Goals

**Goals:**
- Que toda etiqueta impresa pertenezca a una caja registrada en Bodega.
- Que el código de barras de la caja se lea con una pistola 1D común.
- Que la Tabla de tallas y los precios sigan la configuración del taller.

**Non-Goals:**
- Recalcular en el servidor el precio de las variantes existentes.
- Mover los códigos de un lote a otro o cambiar el formato de los códigos.

## Decisions

- **Cajas de Bodega por consulta de lectura.** `LabelCodeService` lee `warehouse_pair` con SQL de solo lectura en vez de importar `WarehousePairService`: Bodega ya depende de Etiquetas y el import cerraría un ciclo. Los estados vienen de `IN_STOCK_SQL` (`warehouse/pair-states.ts`, puro). Queda documentado en `docs/architecture.md`.
- **`printedAt` en `label_code`.** Se anota la primera impresión al terminar el PDF, no al pedir la vista previa: un PDF que falla no marca nada. Una reimpresión no cambia la fecha. La migración rellena con la primera fila de `label_print` del lote y da por impresos los códigos de PDF de Etiquetas terminados (`ready`) que no son de un ingreso. Los ingresos nunca impresos quedan sin imprimir.
- **Modo `pairPrint`.** El PDF recibe `pairPrint: { onlyUnprinted }`; `validate` cuenta las cajas por variante (`pairCount`, sin escribir) y devuelve un lote nuevo del trabajo, que no emite códigos. `build` toma las cajas con `pairLabels` (primero las nunca impresas) y falla si cambiaron entre la validación y el PDF.
- **Tamaño mínimo del código de barras.** El código de la caja tiene 145 módulos más 20 de silencio; con barras de 0,2 mm mide 33 mm. La imagen mide 495 × 120 px, así que la altura mínima es 8 mm. `barcode-size.ts` calcula el tamaño con la misma caja interior que el renderizador (padding, margen, giro y tamaño del contenido) y lo usan el editor y el servidor.
- **PVP en el dashboard.** El precio de la variante se calcula en el dashboard, como antes; el IVA viene de `footwearPriceTax` (categoría por defecto en la zona del canal). Si el IVA no cargó, no se crean variantes. Se multiplica antes de dividir para no redondear un centavo abajo (3250 × 1,15).
- **Bloques de tallas desde el vocabulario.** `size-chart.ts` recibe los rangos como datos (`sizeBlocksFrom`); el dashboard los toma de `workshopCatalogValues` (Catálogo). La tabla se sigue guardando como una lista plana de tallas.

## Risks / Trade-offs

- Una plantilla guardada con el código de barras chico deja de imprimir hasta que se agrande. El editor muestra la medida y el mínimo, y el bloque de la plantilla elegida lo avisa.
- Las variantes creadas antes de ECOMM-208 conservan el precio sin IVA; quedan con un precio distinto de las nuevas hasta que el almacén las edite.
