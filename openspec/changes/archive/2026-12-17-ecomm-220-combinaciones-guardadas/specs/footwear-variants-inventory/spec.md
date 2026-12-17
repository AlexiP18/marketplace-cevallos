## MODIFIED Requirements

### Requirement: Eliminación de filas seleccionadas
La gestión de variantes SHALL mostrar una casilla en cada fila sin pares. Las filas seleccionadas sin variantes SHALL quitarse de la tabla sin confirmación y SHALL volver al elegir combinaciones otra vez. Las filas seleccionadas con variantes SHALL eliminar todas sus variantes después de una confirmación y SHALL salir de la tabla. Una variante con pares en el almacén o reservados por un pedido MUST NOT eliminarse por separado: su fila SHALL mostrar un candado con el motivo y el servidor SHALL rechazarla en cualquier pantalla. Eliminar el producto entero SHALL seguir permitido.

#### Scenario: Eliminación confirmada
- **GIVEN** una fila con variantes de varias tallas seleccionada
- **WHEN** el administrador confirma «Eliminar variantes de filas seleccionadas»
- **THEN** se eliminan las variantes de esa fila, la fila sale de la tabla y se actualiza la matriz

#### Scenario: Fila sin variantes
- **GIVEN** una fila sin variantes seleccionada
- **WHEN** el administrador pulsa «Quitar de la tabla»
- **THEN** la fila deja de verse, sus cantidades escritas se descartan y no se elimina nada en el catálogo

#### Scenario: Fila con pares
- **GIVEN** una fila con una variante que tiene 1 par en recepción
- **WHEN** el almacenista revisa la tabla
- **THEN** la fila lleva un candado y no se puede seleccionar

#### Scenario: Eliminación desde otra pantalla
- **WHEN** alguien elimina juntas una variante con pares y otra sin pares
- **THEN** el servidor rechaza las dos y dice cuál tiene pares

## ADDED Requirements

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
