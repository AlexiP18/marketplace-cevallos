## Why

- En el modal de la percha, «Por guardar» y «Ya guardadas» iban en una sola tabla larga, y lo recién guardado quedaba al final, fuera de la vista. Parecía que la tabla no se actualizaba.
- El campo «Buscar» era texto libre: había que saber el nombre o el código del producto.
- Número, color, capellada y suela ofrecían los valores de toda la percha, aunque el producto buscado no los tuviera. El color no mostraba su muestra y solo se podía elegir un valor.
- La tabla solo tenía producto, posición y cajas: las características iban juntas en una línea pequeña.

## What Changes

- «Por guardar (n)» y «Ya guardadas (n)» pasan a pestañas. Leer una caja abre «Por guardar»; terminar de guardar abre «Ya guardadas», con lo recién guardado primero y la marca «Recién guardada».
- El guardado cancela las consultas en curso de la percha antes de actualizar la tabla, para que una respuesta vieja no tape lo guardado.
- «Buscar» pasa a un buscador con los productos del lugar, con foto, código y cajas.
- Número, color, capellada y suela ofrecen solo lo que tiene el producto elegido, y admiten varios valores. El color lleva su muestra. El número se elige por rangos del taller.
- La tabla tiene las columnas Producto, Color, Capellada, Suela, Número, Posición y Cajas, con la primera columna fija y la barra de desplazamiento a la vista. El modal es más ancho.
- Cambiar de cuadro vacía los filtros. Con un filtro puesto, la barra de filtros sigue a la vista.

## Impact

- Capacidad: `warehouse-operations`.
- Código: `plugins/warehouse/dashboard` (modal, tabla, filtros y guardado) y `plugins/shared/dashboard/variant-grid-table.tsx` (se exporta `MultiSelect`).
- Sin cambios en la API ni migración. El modal consulta `workshopCatalogValues`, que el almacenista ya podía leer.
