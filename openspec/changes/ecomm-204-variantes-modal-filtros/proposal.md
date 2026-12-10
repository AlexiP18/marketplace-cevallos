## Why
Revisión del 2026-12-10 de «Gestionar variantes» (ECOMM-203, MR !110):
- «Elegir combinaciones» reemplaza la tabla por otra vista en lugar de abrirse sobre ella;
- los colores, capelladas, suelas y rangos de talla se eligen en bloques de distinto ancho, y los rangos no muestran sus tallas;
- cada filtro admite una sola opción y solo una columna queda fija;
- «Subtotal» se pierde al desplazar la tabla a lo ancho;
- solo las filas con variantes tienen casilla, así que una combinación sin variantes no se puede quitar de la tabla;
- con «Sin existencias» se ocultan las filas con alguna talla en stock, aunque tengan otras tallas en 0.

## What Changes
- **Modal de combinaciones:** «Elegir combinaciones» abre un modal sobre la tabla. Sin filas todavía, la elección ocupa la sección como antes.
- **Cuatro columnas iguales:** colores, capelladas, suelas y rangos de talla, cada una con sus opciones en lista, el conteo de marcadas y «Marcar todos» o «Quitar todos». Cada rango muestra sus tallas, por ejemplo «Tallas 21 a 26». Sin elección previa, todo parte marcado.
- **Filtros de opción múltiple:** rango de talla, color, capellada y suela.
- **«Sin existencias»:** deja las filas con alguna talla en 0 pares en percha y, de las tallas, solo las que están en 0 en alguna de esas filas. Una talla con pares queda vacía en su fila.
- **Columnas fijas:**
  - hasta dos de color, capellada y suela, con «Color» por defecto;
  - «Subtotal» siempre fija a la derecha;
  - la elección se sigue guardando en el navegador, y la de ECOMM-203 se respeta.
- **Casilla en cada fila:**
  - las filas sin variantes se quitan de la tabla y vuelven al elegir combinaciones otra vez;
  - las filas con variantes se eliminan con confirmación y después salen de la tabla.

## Capabilities
### Modified Capabilities
- `footwear-variants-inventory`: modal de combinaciones, filtros múltiples, columnas fijas y selección por fila.

## Impact
- `plugins/footwear-catalog/dashboard/components/variant-grid.ts`: filtros como listas, «Sin existencias» por talla, `normalizePinned` y `pinnedOffsets`.
- `plugins/footwear-catalog/dashboard/components/editable-variant-matrix.tsx`: modal, `MultiSelect`, columnas fijas medidas, «Subtotal» fija y selección por fila.
- `plugins/footwear-catalog/dashboard/components/create-footwear-variant.tsx`: tallas de cada rango.
- Sin cambios en el servidor, la base de datos ni el contrato GraphQL.
- Pruebas: `ecomm204.test.cjs` nueva. Se actualizan aserciones de `ecomm198`, `ecomm199` y `ecomm203` que describían la elección en línea, el pie de la tabla con `colSpan` y el filtro «Sin existencias» por fila.
- Depende de ECOMM-203 (MR !110). Se archiva después de ECOMM-203: modifica su requisito «Variantes por rango de talla, filtros y columna fija».
