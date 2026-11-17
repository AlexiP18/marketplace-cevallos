## Por qué una sola búsqueda
- Con footwear vacío y un término, `/search` usaba `PostgresSearchStrategy` de Vendure, que no conoce los campos de calzado.
- `filtered()` ahora devuelve verdadero cuando hay palabras útiles en el término. Así `/search`, la categoría, la página del taller y Mayorista B2B comparten la consulta de `CatalogAttribute`, que ya se usaba con los filtros de calzado (facetas, colecciones, orden por precio y paginación).

## Texto de búsqueda
- Por cada fila del índice se arma el texto `footwear_normalize(concat_ws(...))` con:
  - nombre, variante, SKU y SKU sin guiones;
  - código del modelo y código sin guiones;
  - estilo (con `_` como espacio);
  - sinónimos del tipo y del género;
  - descripción.
- Cada palabra debe aparecer como subcadena (`LIKE :searchWordN ESCAPE '\'`, parámetro enlazado), y todas deben coincidir (AND).
- La subcadena hace que «bota» encuentre «Botas» y que «nk-rn» encuentre «NK-RN01».

## Palabras
- **Normalización** en TypeScript, igual que `footwear_normalize`: minúsculas, sin tildes y sin eñe.
- **Plural simple:** se quita «es» (5 letras o más) o «s» (4 letras o más). Como la comparación es por subcadena, la forma corta también encuentra la larga.
- **Límites:** se ignoran las palabras de una letra; se usan hasta 8 palabras de 50 caracteres; `%`, `_` y `\` se escapan.
- **Sinónimos:** cortos y documentados en el módulo. Por ejemplo, Nino incluye «nino ninos nina ninas kids»; Unisex incluye hombre, caballero, mujer y dama.

## Rendimiento
- La búsqueda anterior tampoco usaba índice: calculaba `to_tsvector` en cada consulta.
- Con 568 filas en el índice local, la comparación por subcadena es inmediata.
- Si el catálogo crece mucho, se puede guardar el texto de búsqueda en una columna con índice trigram (`pg_trgm`). No hace falta ahora.

## Dato a revisar
El producto «Botas» (BL-05) aparece al buscar «zapatilla» porque su taller lo clasificó con el estilo Zapatillas. La búsqueda respeta la clasificación; si es un error, se corrige en la ficha del producto.
