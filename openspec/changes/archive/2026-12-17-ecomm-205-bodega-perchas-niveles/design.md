## Forma de la percha
- `levels` (1 a 20) y `columnsPerLevel` (un número por nivel, de 0 a 30, o vacío si ningún nivel tiene columnas). Un CHECK de la base lo repite.
- `shelf-layout.ts` es puro y lo comparten el servidor y el dashboard: valida la forma, la posición, el código `N2-C3` y el orden.
- Una percha de un nivel y sin columnas no pide posición: el par queda en el nivel 1.
- Cambiar la forma se rechaza si deja sin lugar pares en percha o alistados; el mensaje dice cuántos y en qué posiciones.

## Posición y tareas
- La posición vive en `warehouse_pair` y solo cambia en `WarehousePairService.transition`:
  - cambiar de percha sin posición la borra;
  - salir de `EN_PERCHA` o `ALISTADO` la borra y quita la tarea.
- Ubicar en la misma percha con otra posición registra `REUBICADO` o `POSICION` sin mover stock. Ubicar en la misma posición sin tarea responde «ya estaba».
- Al cancelar, `releaseOrder` deja el par `EN_PERCHA` con `relocationPendingAt`: sigue vendible y aparece en «Cajas por reubicar» hasta que se ubica otra vez.
- `orders()` agrupa por variante, percha, nivel y columna los pares en percha. Las líneas se ordenan por la primera posición y marcan si alguno está por reubicar.

## Conteo
- Empieza con el QR de la percha (o eligiéndola). Los tres grupos salen de la comparación existente:
  - Faltantes: esperados en la percha y no leídos;
  - Mal ubicados: leídos aquí pero registrados en percha en otra; «Traer» los ubica con la percha contada;
  - Sobrantes o inconsistentes: el resto de lecturas que no cuadran.

## Etiquetas
- `missingRequiredField` revisa el QR y luego el código de barras. Lo usan el editor, el guardado de la plantilla y el PDF.
- `label_print` guarda lote, usuario y cantidad por cada reimpresión. Bodega lo lee con `LabelCodeService.prints`.
- Un PDF puede llevar varios ingresos (`reprintBatches`): cada variante imprime los QR de su propio lote desde el primero, y cada ingreso deja su registro. El enlace usa `?lotes=<lote>:<variante>:<pares>,...`.

## SKU descriptivo
- `descriptiveSku` arma `<MODELO>-<COLOR>-<CAPELLADA>-<SUELA>-<TALLA>` con caracteres A-Z, 0-9 y guiones. Si el producto no tiene código, queda el `PV-<hex>` de siempre.
- Dentro de la transacción del insert se toma `pg_advisory_xact_lock` por SKU base y se elige el primer sufijo libre (`-2`, `-3`…). El código de barras de la variante es el mismo SKU.
- El SKU sigue siendo inmutable; la migración no toca los existentes.

## Matriz de variantes
- Se puede ingresar «En recepción» (pares con QR que no se venden hasta ubicarlos) o en una percha.
- Cada celda envía su clave de solicitud; un reintento no suma dos veces.
- Al terminar, un aviso enlaza a Etiquetas con todos los ingresos del guardado. Catálogo no importa código de Bodega.
