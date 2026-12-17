# Variantes e inventario de calzado

## Purpose
Definir la creación, consulta y mantenimiento de las variantes por color, talla y materiales.

## Requirements

### Requirement: Dimensiones de una variante
Una variante SHALL corresponder a una combinación de color, talla, capellada y suela permitida por su producto; el administrador SHALL impedir combinaciones duplicadas.

#### Scenario: Alta de una configuración válida
- **GIVEN** un producto con dos combinaciones de color, un rango de tallas y materiales seleccionados
- **WHEN** el administrador elige un color, una talla permitida, una capellada y una suela
- **THEN** puede añadir esa configuración una sola vez

#### Scenario: Talla fuera del rango
- **GIVEN** un producto configurado solo para tallas 27–36
- **WHEN** el administrador abre el selector de talla
- **THEN** ve las tallas permitidas en orden ascendente y no puede escoger la 37

### Requirement: Identificadores de la variante
Al crear una variante, el sistema SHALL generar su SKU y su código de barras y SHALL conservar el código del modelo como dato separado que no se edita en la variante.

#### Scenario: Consulta de una variante creada
- **GIVEN** un producto con código `HN-05`
- **WHEN** se crea y abre una variante
- **THEN** se muestran el código `HN-05`, el SKU generado y la imagen de su código de barras

### Requirement: Preparación local antes de guardar
La gestión de variantes SHALL mostrar a ancho completo todas las combinaciones de color, capellada y suela de la ficha en filas, y sus tallas en columnas. En cada celda el administrador SHALL escribir cuántos pares ingresan, con subtotales por fila y por talla y un total. Debajo SHALL haber un resumen: pares a ingresar, variantes creadas, combinaciones posibles, pares en percha y el detalle por color. Al guardar SHALL crearse las variantes que faltan, con el precio de las reglas de la ficha.

#### Scenario: Alta de varias variantes
- **GIVEN** la percha P-01 elegida y 3 pares en Negro, Cuero, Caucho talla 38 y 2 en la talla 39
- **WHEN** el administrador pulsa «Guardar ingreso (5 pares)»
- **THEN** se crean las dos variantes y entran 3 y 2 pares a P-01

#### Scenario: Valor inválido
- **WHEN** una celda tiene «2.5»
- **THEN** no se guarda nada y el aviso indica la cantidad de celdas inválidas

### Requirement: Matriz de existencias por variante
La gestión de variantes SHALL mostrar filas por combinación de color y materiales y columnas por talla, con una celda de stock total por variante. Las variantes nuevas SHALL iniciarse con stock cero. El ingreso desde la matriz SHALL entrar siempre a recepción, sin pedir una percha, SHALL emitir un QR por par y, al terminar, SHALL ofrecer imprimir las etiquetas de todos sus ingresos en un PDF.

#### Scenario: Consulta y gestión de stock existente
- **GIVEN** una variante guardada visible en la matriz
- **WHEN** el administrador consulta su celda de stock
- **THEN** ve el total y puede abrir la gestión de stock por percha para registrar un movimiento

#### Scenario: Variante nueva
- **GIVEN** una configuración de color, talla y materiales pendiente
- **WHEN** el administrador guarda las variantes
- **THEN** se crean con stock cero hasta confirmar una recepción física

#### Scenario: Stock inicial con etiquetas
- **WHEN** el administrador escribe 6 pares en dos celdas y guarda
- **THEN** los pares quedan en recepción con su QR y un aviso enlaza a Etiquetas con los dos ingresos

#### Scenario: Crear sin ingresar pares
- **WHEN** el administrador pulsa «Crear las N variantes que faltan» y confirma
- **THEN** las variantes se crean sin ingresar pares, y la pantalla no pide elegir un destino

#### Scenario: Rol sin acceso a Bodega
- **GIVEN** un rol que no consulta perchas
- **WHEN** escribe números en las celdas y pulsa «Crear variantes»
- **THEN** las variantes se crean con stock cero y una nota le avisa que no ingresa pares

### Requirement: Eliminación de filas seleccionadas
La gestión de variantes SHALL mostrar una casilla en cada fila sin pares. Las filas seleccionadas sin variantes SHALL quitarse de la tabla sin confirmación y SHALL volver al elegir combinaciones otra vez. Las filas seleccionadas con variantes SHALL eliminar todas sus variantes después de una confirmación y SHALL salir de la tabla.

#### Scenario: Eliminación confirmada
- **GIVEN** una fila con variantes de varias tallas seleccionada
- **WHEN** el administrador confirma «Eliminar variantes de filas seleccionadas»
- **THEN** se eliminan las variantes de esa fila, la fila sale de la tabla y se actualiza la matriz

#### Scenario: Fila sin variantes
- **GIVEN** una fila sin variantes seleccionada
- **WHEN** el administrador pulsa «Quitar de la tabla»
- **THEN** la fila deja de verse, sus cantidades escritas se descartan y no se elimina nada en el catálogo

### Requirement: Variantes con pares protegidas
Una variante con pares en el almacén o reservados por un pedido MUST NOT eliminarse por separado: su fila SHALL mostrar un candado con el motivo y el servidor SHALL rechazarla en cualquier pantalla. Eliminar el producto entero SHALL seguir permitido.

#### Scenario: Fila con pares
- **GIVEN** una fila con una variante que tiene 1 par en recepción
- **WHEN** el almacenista revisa la tabla
- **THEN** la fila lleva un candado y no se puede seleccionar

#### Scenario: Eliminación desde otra pantalla
- **WHEN** alguien elimina juntas una variante con pares y otra sin pares
- **THEN** el servidor rechaza las dos y dice cuál tiene pares

### Requirement: Consulta de inventario del catálogo
El listado de variantes del administrador SHALL presentar una matriz de inventario por producto, color y talla con código, foto, materiales, precio y existencias; cada celda de variante SHALL permitir abrir su detalle.

#### Scenario: Revisión de un producto
- **GIVEN** un producto con variantes en varios colores y tallas
- **WHEN** el administrador abre el listado de variantes
- **THEN** compara en una misma tabla las existencias por talla y color y puede abrir una variante concreta

### Requirement: Elegir las combinaciones antes de crear variantes
En un producto sin variantes, «Gestionar variantes» SHALL preguntar primero si se manejan todas las combinaciones de color, capellada y suela o solo algunas. La tabla SHALL mostrar las elegidas y las que ya tienen variantes. Desde la tabla SHALL poder crearse, con confirmación, las variantes que faltan sin stock.

#### Scenario: Solo un color
- **WHEN** el administrador elige un color, una capellada y una suela y continúa
- **THEN** la tabla tiene una sola fila y todavía no se ha creado ninguna variante

#### Scenario: Producto con variantes
- **WHEN** el administrador vuelve a un producto con variantes
- **THEN** ve la tabla con sus combinaciones y puede abrir «Elegir combinaciones»

### Requirement: Variantes por rango de talla, filtros y columna fija
«Gestionar variantes» SHALL permitir elegir los rangos de talla al elegir combinaciones, marcar «—» en las tallas que una combinación no fabrica y no crearlas. Los filtros de rango, color, capellada y suela SHALL admitir varias opciones. «Sin existencias» SHALL dejar las filas con alguna talla en 0 pares en percha y solo las tallas en 0 en alguna de esas filas.

#### Scenario: Filtro sin existencias
- **GIVEN** una fila con 4 pares en la talla 34 y 0 en la 35
- **WHEN** el almacén activa «Sin existencias»
- **THEN** la fila sigue a la vista con la 35 para escribir pares, la 34 queda vacía y desaparece toda talla con pares en todas las filas; guardar sigue usando todas las combinaciones elegidas

### Requirement: Columnas fijas de Gestionar variantes
En «Gestionar variantes», el almacén SHALL fijar hasta dos columnas entre color, capellada y suela, con «Color» por defecto, y «Subtotal» SHALL quedar siempre fija.

#### Scenario: Dos columnas fijas
- **GIVEN** «Color» y «Capellada» marcadas como columnas fijas
- **WHEN** el almacén desplaza la tabla a lo ancho
- **THEN** las dos columnas quedan una junto a otra en el borde izquierdo, «Subtotal» queda en el borde derecho y no se puede marcar una tercera columna

### Requirement: Modal de combinaciones en cuatro columnas
«Elegir combinaciones» SHALL abrirse en un modal sobre la tabla, con colores, capelladas, suelas y rangos de talla en cuatro columnas iguales y sus opciones en lista. Cada rango SHALL mostrar las tallas que incluye.

#### Scenario: Elegir combinaciones con la tabla abierta
- **GIVEN** una tabla con filas
- **WHEN** el almacén pulsa «Elegir combinaciones», desmarca una suela y continúa
- **THEN** el modal se cierra y la tabla deja de mostrar las filas con esa suela que no tienen variantes

### Requirement: Tabla de combinaciones con encabezado y subtotal fijos
En «Gestionar variantes», la tabla de combinaciones SHALL desplazarse dentro de su marco con el encabezado de tallas fijo arriba y la fila «Subtotal por talla» fija abajo, para ver los subtotales de cada talla mientras se recorren las filas. El filtro de color SHALL mostrar la muestra de cada color junto a su nombre. Una talla sin variante no SHALL mostrar texto debajo de su celda, y los pares sin ubicar SHALL indicarse en una sola línea.

#### Scenario: Tabla con muchas combinaciones
- **GIVEN** una tabla de 40 combinaciones que no cabe en la pantalla
- **WHEN** el almacenista la desplaza hacia abajo
- **THEN** el encabezado de tallas y la fila «Subtotal por talla» siguen a la vista, con los subtotales de cada talla

### Requirement: Resumen de variantes en la ficha del producto
El bloque «Variantes de producto» de la ficha SHALL mostrar cuántas variantes y combinaciones hay, los colores, capelladas, suelas y tallas elegidos, y cada combinación con pares con su precio y las existencias por talla, separando las que no están ubicadas en una percha. Cada talla SHALL abrir su variante. Las combinaciones sin pares SHALL quedar plegadas. «Gestionar variantes» SHALL seguir en el bloque.

#### Scenario: Producto con pocas combinaciones con pares
- **GIVEN** un producto con 675 variantes en 27 combinaciones y pares en 3 de ellas
- **WHEN** el almacenista abre la ficha
- **THEN** ve las 3 combinaciones con sus tallas y existencias
- **AND** «24 combinaciones sin pares» se puede desplegar

### Requirement: Paginación de Gestionar variantes
La tabla de «Gestionar variantes» SHALL mostrar las filas por página que se elijan (10, 25, 50, 100 o todas) y controles para avanzar y retroceder; la elección SHALL recordarse en ese navegador. Los subtotales, el ingreso y la creación de variantes SHALL contar las filas de todas las páginas, y la selección en bloque solo las de la página. Una cantidad inválida SHALL llevar a la página donde está al intentar guardar.

#### Scenario: Cambio de página con cantidades escritas
- **GIVEN** una tabla de 27 filas en páginas de 10 con cantidades escritas en la primera
- **WHEN** el almacenista pasa a la segunda página
- **THEN** ve las filas 11 a 20 y el subtotal conserva las cantidades de la primera

### Requirement: Stock en la ficha de la variante
La ficha de una variante SHALL enlazar a «Reponer o ajustar stock» en Bodega en lugar de mostrar un campo de stock editable.

#### Scenario: Cambiar el stock desde la ficha
- **WHEN** el administrador busca el stock en la ficha de una variante
- **THEN** ve el enlace a Bodega y ningún campo para escribirlo

### Requirement: Elección de combinaciones guardada
La gestión de variantes SHALL guardar por producto y almacén las combinaciones elegidas y las filas quitadas, y SHALL abrir la tabla con ellas. Una lista con todas las opciones marcadas SHALL incluir las que se agreguen después a la ficha. Las opciones con pares MUST NOT desmarcarse.

#### Scenario: Primera elección
- **WHEN** el almacenista marca 2 de 3 suelas y pulsa «Guardar combinaciones»
- **THEN** la tabla se abre con esas filas hoy y cada vez que vuelva al producto

#### Scenario: Elección sin cambios
- **GIVEN** un producto con todas las combinaciones guardadas
- **WHEN** el almacenista abre «Elegir combinaciones» sin cambiar nada
- **THEN** el botón dice «Continuar con la tabla» y no se guarda nada

#### Scenario: Quitar una fila sin variantes
- **WHEN** el almacenista quita una fila de la tabla
- **THEN** la fila sigue fuera al volver a abrir, hasta que guarde otra elección

#### Scenario: Opción con pares
- **GIVEN** un color con pares en percha
- **WHEN** el almacenista abre «Elegir combinaciones» y pulsa «Quitar todos»
- **THEN** ese color sigue marcado, con un candado

### Requirement: Pares ingresados en el resumen
El resumen de la gestión de variantes SHALL mostrar por color los pares en percha, los ingresados que faltan ubicar y los escritos sin guardar. Al terminar un ingreso SHALL ofrecer ir a «Recepción y perchas», donde se imprimen sus etiquetas.

#### Scenario: Después de ingresar
- **WHEN** el almacenista guarda 5 pares de un color
- **THEN** la columna «Ingresado» de ese color suma 5 y un botón lleva a «Recepción y perchas»
