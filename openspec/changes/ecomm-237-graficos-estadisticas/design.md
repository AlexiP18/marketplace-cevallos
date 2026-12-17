## Context

`footwearStatistics` ya devuelve todos los días del período (con ceros), los totales del período anterior y los segmentos por atributo. El dashboard tiene recharts 2.15 y no tiene `motion`, d3 ni `components.json`; los componentes evaluados (bklit y devl) dependen de ellos y del registro de shadcn.

## Decisions

- Recharts en lugar de instalar los componentes: se toma su diseño (curva con relleno, barras con línea, dona con leyenda accionable) sin sumar `motion`, `d3-shape`, `@number-flow/react` ni las piezas del registro de bklit al dashboard.
- Curvas del Resumen con la serie diaria aunque el gráfico grande esté agrupado por semana o mes. El promedio por pedido de un día sin pedidos queda vacío, no en cero.
- Color de la curva: verde si sube, rojo si baja y el color base si no cambia, frente al período anterior. Un ícono repite el sentido y el texto de la variación sigue igual, así el color no es la única pista. La curva es decorativa para el lector de pantalla, que recibe el mínimo y el máximo diario.
- Promedio móvil hacia atrás: sin valor hasta juntar la ventana completa, para no mostrar un promedio de menos períodos como si fuera el mismo.
- Dona: solo pares vendidos netos, la cifra de la tabla. «Otros» indica cuántas categorías agrupa. La leyenda reinicia al cambiar de atributo. Pasar el cursor o el foco por una fila resalta su porción.
- Animaciones de 400 ms con `ease-out`, desactivadas con «reducir movimiento». recharts anima líneas, áreas y donas en 1,5 s por defecto; aquí todo queda en 400 ms.

## Risks / Trade-offs

- `--chart-1` (celeste) tiene poco contraste sobre fondo claro. Las cifras están en texto y tabla, así que el gráfico no es la única fuente.
- El PDF no incluye el promedio móvil; sigue con la tabla por período.
