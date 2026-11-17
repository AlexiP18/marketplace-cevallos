## Ubicación
El bloque se movió a la columna derecha, al inicio del `<aside>` que ya contiene el panel del área. Los campos conservan el mismo estado de React y la misma validación: solo cambia su posición.

La columna derecha mide 300 px, o 330 px desde 1400 px de ancho del contenedor. Por eso el bloque deja la fila con desplazamiento horizontal y usa una cuadrícula vertical: Ancho y Alto en dos columnas, y los demás campos a todo el ancho.

## Pantallas angostas
Por debajo de 900 px de ancho del contenedor, el editor ya era de una columna y el `<aside>` iba después del lienzo. No se cambió el orden: el lienzo sigue primero y debajo quedan las propiedades de la etiqueta y las del área, igual que en escritorio de arriba abajo.
