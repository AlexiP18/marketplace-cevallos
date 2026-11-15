## Implementation
- [x] 1.1 Entidad, migración, servicio, validación compartida y API de la tabla de tallas, con pruebas.
- [x] 1.2 Página «Tabla de tallas» en el dashboard (cm/mm, números de los productos y validación).
- [x] 1.3 Tienda: recordatorio, medidas por número, tabla del taller y «Medir mi pie» con recomendación según la tabla.
- [x] 1.4 Catálogo mayorista con mm y cm por talla y recordatorio.
- [x] 1.5 Pruebas, tipos, lint, builds y validación de OpenSpec.
- [x] 1.6 Verificación en el navegador (dashboard y tienda, escritorio y móvil).
- [ ] 1.7 Publicar MR y registrar evidencia en ECOMM-73.

## Evidence
- 1.1: `test/workshop-size-chart.test.cjs` (6 pruebas):
  - validación y orden;
  - recomendación;
  - consulta y guardado del almacén con los números de sus productos;
  - rechazo de tablas inválidas y de usuarios sin `UpdateSeller`;
  - consulta en lote para la tienda;
  - permisos.
- 1.2: dashboard como jorgito (Nike):
  - «Agregar los números de mis productos» cargó del 21 al 45;
  - se escribieron en cm y se guardaron 25 números (38 → 24,3 cm = 243 mm);
  - un 39 más corto que el 38 se rechaza con «El número 39 debe medir más que el 38.»;
  - a 390 px no hay desplazamiento horizontal.
- 1.3–1.4: `tests/products/size-guide.test.mjs` (3 pruebas). Navegador a 1366 y 390 px, en `/es/product/nike-zapatilla-running-air`:
  - el recordatorio aparece en el grupo de talla;
  - las opciones muestran «39 · 25,0 cm de pie»;
  - la tabla de NIke tiene 25 filas;
  - «Medir mi pie» con 24,6 cm recomienda el 39, y «Elegir el número 39» lo selecciona.

  El catálogo mayorista de Nike muestra «EU 38 · 24,3 cm (243 mm)».
- 1.5: servidor 156 pruebas, `tsc` y `check-types:dashboard`; storefront 63 pruebas, `check-types` y `lint`; builds de servidor y storefront; `npm run spec:validate`.
- No verificado: dispositivo físico. Producción sin desplegar.
