## Implementación
- [x] 1.1 Modal de combinaciones con cuatro columnas iguales y tallas por rango.
- [x] 1.2 Filtros de opción múltiple y «Sin existencias» por talla.
- [x] 1.3 Hasta dos columnas fijas, «Color» por defecto, y «Subtotal» siempre fija.
- [x] 1.4 Casilla en cada fila: quitar de la tabla o eliminar variantes con confirmación.

## Verificación
- [x] 2.1 Servidor: 608/608 pruebas unitarias (4 nuevas en `ecomm204.test.cjs`); tipos del servidor y del dashboard; `test:architecture` y `test:dashboard`.
- [x] 2.2 Navegador (Chromium, servidor aislado con copia de la base, producto 97):
  - el modal abre sobre la tabla con cuatro columnas de 279 px; los rangos muestran sus tallas; sin EVA quedan 27 de 36 filas;
  - el filtro de color con Rojo y Negro deja 18 filas;
  - con «Color» y «Capellada» fijas y la tabla desplazada 700 px, las columnas quedan juntas en el borde izquierdo y «Subtotal» en el derecho; «Suela» queda desactivada;
  - con 3 y 2 pares en las tallas 21 y 22 de una fila, «Sin existencias» quita esas dos tallas (de 30 a 28) y, con una segunda fila, las vacía solo en la fila con pares;
  - 36 casillas de 24 × 24 px; «Quitar de la tabla» con 2 filas deja 34; «Eliminar variantes» pide confirmación;
  - 390 px sin desborde, con el modal en una columna; modo oscuro con fondos opacos en las columnas fijas; Escape cierra el modal y Enter abre las listas.
