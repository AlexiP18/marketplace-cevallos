## Implementation
- [x] 1.1 Categorías por Género, Tipo y Estilo del producto: filtro de colección, migración y recálculo al arrancar.
- [x] 1.2 `footwearFilterValues` por categoría o taller, con los colores de los talleres.
- [x] 1.3 Bloque «Características del calzado»: talla, color con círculos, capellada y suela; sin Horma ni facetas.
- [x] 1.4 Pruebas, tipos, build y validación de OpenSpec.
- [x] 1.5 Publicar MR y registrar evidencia en ECOMM-80 (MR !33).

## Evidence
- 1.1:
  - `test/footwear-categories.test.cjs` (7 pruebas). `test:catalog-contract`, en una copia temporal de la base, comprueba que el filtro coincide con la regla en Postgres.
  - En la base local, la migración `FootwearCategories1791777300000` cambió las 22 colecciones y el servidor las recalculó al arrancar:
    - Calzado 15, Hombre 9, Mujer 8, Niños 3 e Infantil 0 productos;
    - ningún producto local es Infantil.
- 1.2: el mismo contrato consulta categoría y taller, y rechaza una categoría de más de 200 caracteres.
  - En local, Niños ofrece Azul, Blanco, Negro, Rojo y Verde, con el código de cada taller.
- 1.3: `tests/search/footwear-filters.test.mjs` (7 pruebas). Navegador como Paola:
  - Hombre a 1366 px: 9 productos y el bloque con las cuatro características.
    - Negro deja el botón marcado. Sumar Capellada «Sintético» baja a 5. «Limpiar filtros» vuelve a 9.
    - Capellada ofrece Cuero y Sintético; Suela ofrece Caucho, EVA, PVC y TR (termoplástico).
  - Mujer: 8 productos. Niños: 3. Infantil: «No se encontraron productos». Calzado: 12 en la primera página de 15.
  - Taller Nike: 5 productos y sus 6 colores. Búsqueda «zapatilla»: 6 productos.
  - 390 px: el panel se abre; Verde en Niños deja la Zapatilla Infantil Light. Sin desplazamiento horizontal.
- 1.4:
  - servidor: 181 pruebas, `check-types`, `check-types:dashboard` y `npm run build -w server`;
  - storefront: 80 pruebas, `check-types` y `eslint`;
  - `npm run spec:validate`.
- No verificado: dispositivo físico ni la migración sobre una copia de la base de producción. Producción sin desplegar.
