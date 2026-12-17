## MODIFIED Requirements

### Requirement: Acciones del área seleccionada
Junto al zoom, el editor SHALL tener botones de ícono «Editar área» y «Eliminar área», activos con un área seleccionada. «Editar área» SHALL llevar a sus propiedades. Supr y Retroceso SHALL eliminar el área seleccionada, salvo al escribir en un campo. «Guardar plantilla» SHALL ir en el pie del modal.

#### Scenario: Eliminar un área
- **WHEN** el administrador selecciona un área y pulsa «Eliminar área»
- **THEN** el área se quita del lienzo

#### Scenario: Retroceso en un campo
- **WHEN** el administrador borra un número en las propiedades del área con Retroceso
- **THEN** el área sigue en el lienzo

## ADDED Requirements

### Requirement: Deshacer, zoom y cierre del editor
El editor SHALL ofrecer deshacer y rehacer (también Ctrl+Z y Ctrl+Y), SHALL acercar y alejar con la rueda del mouse (con Mayús desplaza) y SHALL cerrarse solo con la X o con «Cerrar». Agregar o quitar un área MUST NOT mostrar un aviso emergente. Seleccionar un área MUST NOT cambiar el tamaño del lienzo.

#### Scenario: Clic fuera del editor
- **WHEN** el almacenista hace clic fuera del editor o pulsa Escape
- **THEN** el editor sigue abierto con sus cambios

#### Scenario: Deshacer una eliminación
- **WHEN** el almacenista elimina un área y pulsa «Deshacer»
- **THEN** el área vuelve al lienzo

### Requirement: Sin áreas superpuestas
El editor MUST NOT colocar una variable, texto o imagen sobre celdas ocupadas. SHALL indicar qué área usa ese espacio y SHALL marcar en rojo una selección que pisa un área.

#### Scenario: Celdas ocupadas
- **WHEN** el almacenista elige celdas de «Nombre del negocio» y pulsa «Correo»
- **THEN** no cambia nada y se indica que ese espacio lo usa «Nombre del negocio»

### Requirement: Vista de ejemplo siempre con datos
El lienzo SHALL dibujar cada variable con una variante real o, sin variantes, con un modelo de muestra, y con los datos y el logo del almacén. Una variable sin dato SHALL mostrar su nombre. El texto SHALL reducirse hasta caber por alto y por ancho, en el lienzo y en el PDF.

#### Scenario: Almacén sin variantes
- **WHEN** un almacén sin variantes agrega «Logo del negocio» y «Talla»
- **THEN** ve su logo y una talla de muestra

#### Scenario: Correo largo
- **WHEN** el área de «Correo» es angosta
- **THEN** la dirección completa se ve con letra menor, sin cortarse
