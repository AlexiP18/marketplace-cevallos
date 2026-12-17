## Why

- En el lienzo de etiquetas, cambiar el ancho o el alto estiraba la cuadrícula de 12 × 8 celdas por densidad: todas las áreas crecían o se achicaban en proporción. Para sumar espacio había que rehacer las áreas.
- No había tamaños usuales para empezar una etiqueta.

## What Changes

- La celda mide siempre lo mismo (5 × 5 unidades en densidad normal) y el ancho y el alto deciden cuántas entran: agrandar la etiqueta agrega celdas libres y las áreas conservan su tamaño. Lo que no llega a una celda queda repartido a los dos lados.
- Las plantillas guardadas conservan la celda de su cuadrícula anterior y se dibujan e imprimen igual; si se agrandan, suman celdas de esa medida.
- La etiqueta no se achica por debajo de lo que ocupan las áreas ni a una cuadrícula de más de 2600 celdas: se explica la medida mínima o se pide una densidad más gruesa.
- Pestaña «Propiedades»: tamaños predefinidos S (40 × 25), M (50 × 30), L (70 × 40), XL (100 × 50) y XXL (100 × 70), con el actual marcado.
- Las unidades siguen siendo relativas (ECOMM-217): la hoja decide la medida en papel.

## Impact

- Capacidad: `label-design-printing` (modifica «Propiedades de la etiqueta»; agrega «Celdas de medida fija» y «Tamaños predefinidos de etiqueta»).
- Código: `labeling/shared/area-box.ts` (`labelGrid`, usado por el editor, el renderizador y la validación del servidor), `labeling/dashboard/area-layout.ts` (`resizedGrid`) y el editor. El diseño guarda `cellWidthMm` y `cellHeightMm`. Sin migraciones ni dependencias nuevas.
