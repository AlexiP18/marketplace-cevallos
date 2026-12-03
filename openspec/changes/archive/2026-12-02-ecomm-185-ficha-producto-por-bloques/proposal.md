## Why
ECOMM-185: https://linear.app/joel-penaloza/issue/ECOMM-185

La ficha del producto mezclaba colores, clasificación y precios en una sola tarjeta con márgenes distintos. El modal «Insertar imagen» no cabía en pantallas bajas y no se podía cerrar. Los extras de precio se salían por la derecha, las columnas de precios no se ordenaban y las variantes no veían los cambios del producto hasta recargar.

## What Changes
- **Bloques:** «Combinaciones de color» y «Precios» son bloques propios bajo la descripción. «Clasificación» (Género, Tipo, Estilo) va en la columna derecha.
- **Colores:** una pestaña por combinación («Color 1», «Color 2», …) con «Agregar color».
- **Nombre, Slug y Código** en una fila, con el mismo marcado y alineados arriba.
- **Productos nuevos** empiezan con «Habilitado» activo.
- **Modales:** ninguno es más alto que la pantalla; se desplazan por dentro.
- **Precios:** extras en una grilla que se encoge; las columnas de precios estimados se ordenan de menor a mayor y al revés.
- **Variantes:** al guardar el producto, los bloques de variantes vuelven a leer sus datos.
- Los campos ocultos ya no dejan filas vacías en el bloque de campos personalizados.

## Impact
- Sin migraciones ni cambios de API. `combinacionesColores` y `precioBase` usan `hidden-dashboard-field`; los pintan los bloques nuevos.
