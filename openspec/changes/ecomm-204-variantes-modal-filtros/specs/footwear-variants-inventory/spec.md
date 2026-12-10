## MODIFIED Requirements

### Requirement: Eliminación de filas seleccionadas
La gestión de variantes SHALL mostrar una casilla en cada fila de la tabla. Las filas seleccionadas sin variantes SHALL poder quitarse de la tabla sin confirmación y SHALL volver al elegir combinaciones otra vez. Las filas seleccionadas con variantes SHALL eliminar todas sus variantes después de una confirmación y SHALL salir de la tabla.

#### Scenario: Eliminación confirmada
- **GIVEN** una fila con variantes de varias tallas seleccionada
- **WHEN** el administrador confirma «Eliminar variantes de filas seleccionadas»
- **THEN** se eliminan las variantes de esa fila, la fila sale de la tabla y se actualiza la matriz

#### Scenario: Fila sin variantes
- **GIVEN** una fila sin variantes seleccionada
- **WHEN** el administrador pulsa «Quitar de la tabla»
- **THEN** la fila deja de verse, sus cantidades escritas se descartan y no se elimina nada en el catálogo

### Requirement: Variantes por rango de talla, filtros y columna fija
«Gestionar variantes» SHALL permitir elegir los rangos de talla al elegir combinaciones, marcar «—» en las tallas que una combinación no fabrica y no crearlas. Los filtros de rango, color, capellada y suela SHALL admitir varias opciones. «Sin existencias» SHALL dejar las filas con alguna talla en 0 pares en percha y solo las tallas en 0 en alguna de esas filas. El almacén SHALL fijar hasta dos columnas entre color, capellada y suela, con «Color» por defecto, y «Subtotal» SHALL quedar siempre fija.

#### Scenario: Filtro sin existencias
- **GIVEN** una fila con 4 pares en la talla 34 y 0 en la 35
- **WHEN** el almacén activa «Sin existencias»
- **THEN** la fila sigue a la vista con la 35 para escribir pares, la 34 queda vacía y desaparece toda talla con pares en todas las filas; guardar sigue usando todas las combinaciones elegidas

#### Scenario: Dos columnas fijas
- **GIVEN** «Color» y «Capellada» marcadas como columnas fijas
- **WHEN** el almacén desplaza la tabla a lo ancho
- **THEN** las dos columnas quedan una junto a otra en el borde izquierdo, «Subtotal» queda en el borde derecho y no se puede marcar una tercera columna

## ADDED Requirements

### Requirement: Modal de combinaciones en cuatro columnas
«Elegir combinaciones» SHALL abrirse en un modal sobre la tabla, con colores, capelladas, suelas y rangos de talla en cuatro columnas iguales y sus opciones en lista. Cada rango SHALL mostrar las tallas que incluye.

#### Scenario: Elegir combinaciones con la tabla abierta
- **GIVEN** una tabla con filas
- **WHEN** el almacén pulsa «Elegir combinaciones», desmarca una suela y continúa
- **THEN** el modal se cierra y la tabla deja de mostrar las filas con esa suela que no tienen variantes
