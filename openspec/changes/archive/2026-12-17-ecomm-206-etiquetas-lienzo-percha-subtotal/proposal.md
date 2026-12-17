## Why
El usuario revisó el 2026-12-11 Etiquetas, Recepción y perchas y Gestionar variantes, después de ECOMM-204 y ECOMM-205:
- en el editor de etiquetas, el tamaño de texto acepta valores que no entran en el área;
- una variable colocada en el lienzo no se puede mover: hay que borrarla y volver a ponerla;
- el aviso de que falta el código de barras ocupa un bloque sobre el lienzo;
- el código de barras y el texto en un área alta quedan horizontales y pequeños;
- en la vista previa de etiquetas, «Aplicar cambios», «Descargar PDF» e «Imprimir» quedan al final de la columna de la hoja y hay que desplazarla para verlos;
- la percha se elige solo leyendo su QR o escribiendo su código;
- en la tabla de variantes, el subtotal por talla queda al final y se pierde al desplazar una tabla larga;
- el filtro de color muestra solo los nombres;
- cada celda de talla sin variante dice «nueva» debajo, y eso hace más alta la fila.

El usuario también preguntó por qué la caja se ubica con su QR y no con el código de barras. El código de barras lleva el SKU (o el código de barras propio) de la variante, que es el mismo para todos los pares de esa talla y color. El QR es único por par. Con el código de barras no se sabe qué caja se ubicó. Una pistola lectora 2D lee el QR igual que un código de barras. Si el código de barras debe identificar la caja, es otro cambio y lo decide el usuario.

## What Changes
- **Mover variables en el lienzo:** una variable se arrastra con el mouse por la cuadrícula. No sale de la etiqueta, no pisa otra variable y, si el lugar está ocupado, dice cuál lo ocupa. Alt + flechas y los botones de «Posición» la mueven una celda.
- **Tamaño de texto según el área:** «Tamaño de texto» no pasa del máximo que entra en el área. Un tamaño guardado mayor se avisa con «Ajustar al máximo».
- **Orientación automática:** al colocar el código de barras o una variable de texto en un área más alta que ancha, se gira 90°. Los QR, las fotos, los logos y las imágenes no se giran.
- **Aviso flotante:** si falta el QR de alistamiento o el código de barras, «Guardar plantilla» muestra un mensaje flotante arriba a la derecha con «Ir a Códigos», en vez del bloque sobre el lienzo.
- **Vista previa:** «Descargar PDF» e «Imprimir» van en el encabezado del modal. «Aplicar cambios» va en un pie fijo de la columna de la hoja.
- **Percha con buscador:** además del QR y del código, la percha se elige en una lista con buscador por código o descripción. La misma lista está en Ubicar cajas, en el conteo y en Control de pares.
- **Tabla de variantes:** el encabezado de tallas queda fijo arriba y «Subtotal por talla» fijo abajo al desplazar la tabla en vertical. El filtro de color muestra la muestra de cada color. Una talla sin variante ya no dice «nueva», y «+N sin ubicar» queda en una sola línea en vez de partirse en dos.

## Impact
- Dashboard: `labeling-page.tsx`, `area-inspector.tsx`, `area-layout.ts` (nuevo, puro), `pair-operations.tsx`, `cycle-count-card.tsx`, `control-page.tsx`, `shelf-picker.tsx` (nuevo), `editable-variant-matrix.tsx`, `variant-matrix-table.tsx`.
- Sin cambios de servidor, datos ni migraciones. El servidor sigue rechazando una plantilla sin el QR o sin el código de barras.
- Capacidades: `label-design-printing`, `warehouse-operations`, `footwear-variants-inventory`.
