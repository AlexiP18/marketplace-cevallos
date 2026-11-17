## Implementation
- [x] 1.1 Búsqueda con varias tallas (`tallas`) y bloques de talla de selección múltiple.
- [x] 1.2 Íconos en los títulos del bloque y en la navegación (barra y menú del celular).
- [x] 1.3 Pruebas, tipos, build y validación de OpenSpec.
- [x] 1.4 Publicar MR y registrar evidencia en ECOMM-81 (MR !34).

## Evidence
- 1.1:
  - `test/footwear-sizes.test.cjs` (2 pruebas), `tests/search/footwear-filters.test.mjs` y `test:catalog-contract`: en una copia de la base, la unión de dos tallas queda entre la mayor de ellas y la suma de ambas.
  - API local en Calzado: talla 24, 3 productos; talla 40, 7; las dos, 10; con Verde, 1.
  - Navegador (Paola, 1366 px): en Calzado, marcar 24 y 40 deja 10 productos y la URL `?talla=24&talla=40`. Desmarcar 24 deja 7.
  - 390 px: Hombre con 40 y 42 rellenos muestra 7 productos, sin desplazamiento horizontal.
- 1.2:
  - Barra: Catálogo `layout-grid`, Hombre `mars`, Mujer `venus`, Niños `backpack`, Infantil `baby` y Talleres `store`.
  - Menú del celular: los mismos íconos.
  - Títulos del bloque con su ícono y `aria-hidden="true"`.
- 1.3:
  - servidor: 183 pruebas, `check-types` y `npm run build -w server`;
  - storefront: 83 pruebas, `check-types` y `eslint`;
  - `npm run spec:validate`.
- No verificado: dispositivo físico. Producción sin desplegar.
