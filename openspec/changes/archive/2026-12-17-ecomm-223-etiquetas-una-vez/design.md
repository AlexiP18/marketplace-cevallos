## Context

`label_code.printedAt` ya marcaba la primera impresión y `label_print` guardaba cada una. Las dos se escribían al generar el PDF de la vista previa.

## Goals / Non-Goals

- Meta: que cada caja reciba su etiqueta una vez, salvo una reimpresión del Administrador que quede registrada.
- Fuera de alcance: impedir que el navegador guarde la vista previa. El visor del PDF va sin barra de herramientas, pero el servidor es el que lleva la cuenta.

## Decisions

- **El trabajo del PDF guarda lo que imprime**: los códigos, los lotes de reemplazo y las etiquetas de cada ingreso. El estado del trabajo que ve el navegador no los incluye.
- **La confirmación es una mutación sobre ese trabajo.** Bloquea los códigos con `FOR UPDATE`. Si alguno ya se imprimió, no anota nada. Un bloqueo por trabajo impide confirmar el mismo PDF dos veces.
- **El navegador confirma antes de descargar o imprimir.** La ventana de impresión se abre en el clic y se cierra si la confirmación falla.
- **La reimpresión es un parámetro del enlace** (`reimprimir=1`). El servidor la acepta solo con el permiso del Administrador.
- **Un lote de reemplazo de QR se imprime entero o nada**, como antes.

## Risks / Trade-offs

- Si la descarga falla después de confirmar, las etiquetas cuentan como impresas: el Administrador puede reimprimirlas.
- Un PDF generado antes de esta versión no se puede confirmar; hay que pedir la vista previa otra vez.
