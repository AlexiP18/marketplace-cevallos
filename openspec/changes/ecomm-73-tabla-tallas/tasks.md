## Implementation
- [x] 1.1 Entidad, migración, servicio, validación compartida y API de la tabla de tallas, con pruebas.
- [x] 1.2 Página «Tabla de tallas» en el dashboard (cm/mm, números de los productos y validación).
- [x] 1.3 Tienda: recordatorio, medidas por número, tabla del taller y «Medir mi pie» con recomendación según la tabla.
- [x] 1.4 Catálogo mayorista con mm y cm por talla y recordatorio.
- [x] 1.5 Pruebas, tipos, lint, builds y validación de OpenSpec.
- [x] 1.6 Verificación en el navegador (dashboard y tienda, escritorio y móvil).
- [x] 1.7 Tabla de referencia por defecto (del 20 al 45), restablecimiento y rótulo de referencia en la tienda.
- [x] 1.8 Corregir `api.mutate` sin variables en «Desconectar PayPal» (ECOMM-60) y agregar una prueba para los dashboards.
- [x] 1.9 «Medir mi pie» del catálogo usa la tabla de referencia del 20 al 45 (`referenceSizeChart`).
- [ ] 1.10 Publicar MR y registrar evidencia en ECOMM-73.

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
- 1.7:
  - `test/workshop-size-chart.test.cjs` (7 pruebas): la referencia es válida, se usa por defecto, se restablece, y la tienda la recibe con `isReference`.
  - `tests/products/size-guide.test.mjs`: rótulos de referencia.
  - Dashboard (Nike):
    - sin tabla propia muestra «Estás usando la tabla de referencia general…» con 26 números (38 → 24,0 cm = 240 mm) y «Guardar como mi tabla»;
    - al guardar una tabla propia y pulsar «Volver a la tabla de referencia» vuelve a la referencia;
    - sin desplazamiento horizontal a 1366 y 390 px.
  - Tienda:
    - la ficha muestra «43 ≈ 27,5 cm de pie», la nota «NIke aún no publicó las medidas de su horma…» y la tabla «de referencia (medidas promedio)» con 26 filas;
    - «Medir mi pie» con 24,2 cm recomienda el 39 «según la tabla de referencia»;
    - el catálogo muestra «EU 38 · ≈ 24,0 cm (240 mm) · medida de referencia».
- 1.8: `test/dashboard-api-mutate.test.cjs` falla con el código anterior y pasa con la corrección. En el navegador, «Volver a la tabla de referencia» envía la mutación (antes no salía ninguna petición).
- 1.9: antes, la ayuda del catálogo tenía un deslizador de 22 a 29,5 cm y una fórmula limitada a EU 35–44. Ahora va de 10 a 32 cm y recomienda con la tabla de referencia. En el navegador, 12,3 cm → EU 20, 13,5 → 22, 17,5 → 28, 20,5 → 33, 24 → 38, 28,5 → 45; 30 cm → «Consultar». «Aplicar talla» filtra el catálogo (`talla=23`).
- No verificado: dispositivo físico, ni «Desconectar PayPal» en el navegador (requiere una cuenta PayPal conectada). Producción sin desplegar.
