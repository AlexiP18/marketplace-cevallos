## Implementation
- [x] 1.1 `getSelectableOptionIds` en `product-options.ts`.
- [x] 1.2 La ficha desactiva las opciones, añade «Limpiar selección» y filtra la guía de tallas.
- [x] 1.3 Mensajes es, en y de, y nota de actualización de la tienda.
- [x] 1.4 Pruebas, tipos, ESLint, build y comprobación en el navegador.

## Evidence
- **Navegador:** tienda local con la API local. En la base local se pusieron en cero las existencias de cuatro variantes de «Bota Trekking», y se restauraron después.
  - Al abrir la ficha: la talla 43 aparece desactivada.
  - Café / Negro: tallas 40 y 43 desactivadas.
  - Gris / Negro: tallas 38 y 43 desactivadas.
  - Gris / Negro con talla 40: Café / Negro desactivado.
  - El clic sobre una opción desactivada no cambia nada.
  - «Limpiar selección» vacía la URL y vuelve a habilitar las opciones con existencias.
- **Pruebas:** `tests/products/selectable-options.test.mjs` (5) y tienda completa.
- **Revisión de la MR:** la guía de tallas recibe aparte los números agotados (`soldOutSizes`). El rango «del {min} al {max}» usa todos los del producto, y si el número recomendado está agotado en la combinación, el modal lo indica (`sizeSoldOut`) y no ofrece elegirlo. Cubierto por pruebas, sin repetir la comprobación en el navegador.
