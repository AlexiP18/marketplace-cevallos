## Por qué el estilo no va en el índice de atributos
`footwear_catalog_attribute` guarda los atributos de cada variante (talla, color, capellada, suela) y la búsqueda los compara con contención JSONB sobre su índice GIN. El estilo es del producto (`customFieldsEstilo`) y la consulta ya une `product`, así que basta una igualdad sobre esa columna, sin migración ni disparadores nuevos.

## Valores
- **Estilos ofrecidos:** `filterValues` toma los estilos distintos de los productos en el mismo alcance que los demás valores (canal, y categoría o taller), y los ordena como `FOOTWEAR_ESTILOS`; los desconocidos van al final.
- **Valor desconocido:** un estilo inexistente en la URL devuelve cero resultados, sin error, para que un enlace antiguo no rompa la página. Se mantiene el límite de 100 caracteres de los demás filtros.
- **Caso coherente:** en Hombre, «Zapatillas» da 3 modelos, igual que el acceso a la subcategoría Zapatillas del encabezado (ECOMM-88).

## Tienda
- **`PillFilter`:** la misma píldora que Color, sin la muestra de color. Si no hay estilos en lo que se está viendo, el filtro no se muestra. El elegido se conserva aunque ya no tenga modelos, igual que los demás filtros.
- **Ícono del título:** el de escritorio usa el mismo `SlidersHorizontal` que el botón del bloque en móvil.
