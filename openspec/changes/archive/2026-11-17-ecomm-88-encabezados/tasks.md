## Implementation
- [x] 1.1 Encabezado común accesible y estilos de la banda.
- [x] 1.2 Encabezado de categoría con cifras, subcategorías, fotos y estado sin modelos.
- [x] 1.3 Encabezado de Talleres con cifras, formas de compra, logos y «Vende con nosotros».
- [x] 1.4 Mensajes es/en/de, pruebas, tipos, lint y validación de OpenSpec.
- [x] 1.5 Publicar MR y registrar evidencia en ECOMM-88 (MR !41).

## Evidence
- `tests/collections/collection-hero.test.mjs` (7 pruebas):
  - categoría de cada colección y de sus subcategorías;
  - rango de tallas (orden numérico, decimales y valores no numéricos);
  - subcategorías propias con modelos y sin prefijo;
  - precio desde con rangos y precios únicos;
  - estructura accesible;
  - textos en los tres idiomas.
- Tienda:
  - 105 pruebas, incluido el trinquete de textos fijos;
  - `npm run check-types`;
  - ESLint de las carpetas tocadas (regla de no importar `site` desde las funcionalidades).
- Capturas en local (Firefox sin interfaz):
  - Hombre: 9 modelos, tallas 21–43, desde $23,60; cinco subcategorías y tres fotos.
  - Mujer en móvil (390 px).
  - Niños en modo oscuro.
  - Infantil sin modelos, con el acceso al catálogo.
  - Talleres en escritorio y en móvil.
- Una subcategoría (`hombre-zapatillas`), inglés y alemán muestran un solo `h1` con los textos de su idioma.
- Sin desplegar.
