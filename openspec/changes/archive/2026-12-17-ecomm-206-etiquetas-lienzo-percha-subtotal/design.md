## Context
El editor de etiquetas usa una cuadrícula de 12 × 8 celdas por la densidad elegida. Cada área ocupa un rectángulo de celdas y guarda su orientación (0, 90, 180 o 270). La vista del lienzo y el PDF ya dibujan las áreas giradas.

## Decisions
- **Geometría en un módulo puro.** `labeling/dashboard/area-layout.ts` mueve un área sin salir de la cuadrícula, detecta el área que pisaría, mide las celdas en unidades de la etiqueta y decide la orientación automática. No importa `fabric` ni el navegador, y se prueba con valores.
- **Arrastre por celdas.** Al presionar un área con el mouse se guardan su posición y la celda presionada. Cada celda que cruza el puntero desplaza el área esa diferencia, recortada al borde. Si la nueva posición pisa otra área, el área se queda en la última posición válida y una línea de estado dice cuál la ocupa. Los pasos de un arrastre se unen en uno del historial (Deshacer), como los demás cambios seguidos.
- **Alternativas al arrastre.** Alt + flechas mueve el área elegida una celda. En «Propiedades del área», «Posición» tiene cuatro botones para el mismo movimiento con un solo clic (WCAG 2.5.7).
- **Orientación al colocar, no después.** La orientación automática se decide al asignar la variable. Moverla no cambia su forma, y el almacenista puede girarla a mano en «Orientación».
- **Tope del tamaño de texto.** El máximo es el que ya calcula `textSizing` para el texto de ejemplo en el área (con su giro). El campo no acepta más. Un valor guardado antes que lo supera no se cambia solo: se avisa y se ofrece «Ajustar al máximo».
- **Aviso flotante.** Usa los mensajes flotantes del dashboard (ECOMM-148, arriba a la derecha), con la acción «Ir a Códigos». El pie del editor sigue diciendo qué falta.
- **Percha con buscador.** `ShelfPicker` es un `Combobox` del dashboard que filtra por código y descripción, y muestra la forma y los pares de cada percha. Se suma al campo de QR o código, que sigue recibiendo la lectura de la pistola con Enter.
- **Tabla con encabezado y pie fijos.** El marco de la tabla se desplaza en los dos ejes, con un alto máximo de 70 % de la ventana. Las celdas del encabezado y del pie son `sticky` con fondo opaco; las columnas fijas de la izquierda y «Subtotal» quedan por encima en las esquinas. La línea de separación va como sombra interior, porque con bordes colapsados el borde de la fila no acompaña a la celda fija.

## Risks / Trade-offs
- La tabla de variantes tiene ahora su propio desplazamiento vertical dentro de la página. Sin él, el pie no puede quedar fijo mientras la tabla se desplaza a lo ancho.
- La orientación automática solo actúa al colocar la variable. Una plantilla existente no cambia.
