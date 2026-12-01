## MODIFIED Requirements

### Requirement: Plantillas arriba del editor
La página de etiquetas SHALL mostrar las plantillas guardadas en una sola fila con desplazamiento horizontal y controles para avanzar y retroceder. La plantilla abierta SHALL quedar resaltada y visible en la fila. El editor (propiedades de la etiqueta, variables, áreas, lienzo y propiedades del área) SHALL abrirse en un modal al pulsar «Nueva» o una plantilla guardada.

#### Scenario: Muchas plantillas
- **GIVEN** un almacén con más plantillas de las que caben en el ancho de la pantalla
- **WHEN** abre la página de etiquetas
- **THEN** ve las plantillas en una fila y puede recorrerlas horizontalmente con los controles o desplazando la fila

#### Scenario: Abrir una plantilla
- **GIVEN** la fila de plantillas desplazada
- **WHEN** el almacén abre una plantilla
- **THEN** esa plantilla queda resaltada en la fila y se abre el modal del editor con ella cargada en el lienzo

### Requirement: Acciones del área seleccionada
Con un área seleccionada en el lienzo, el editor SHALL mostrar «Editar área» y «Eliminar área». «Editar área» SHALL llevar a sus propiedades. «Guardar plantilla» SHALL ir en el pie del modal del editor.

#### Scenario: Eliminar un área
- **WHEN** el administrador selecciona un área y pulsa «Eliminar área»
- **THEN** el área se quita del lienzo

## ADDED Requirements

### Requirement: QR de alistamiento obligatorio
Toda plantilla SHALL incluir la variable «QR de alistamiento». Mientras falte, el editor SHALL avisarlo y no SHALL guardar la plantilla ni generar etiquetas con ella. El servidor SHALL rechazar guardar una plantilla sin esa variable.

#### Scenario: Plantilla sin el QR
- **GIVEN** una plantilla con la talla y el precio, sin el QR de alistamiento
- **WHEN** el almacenista intenta guardarla
- **THEN** ve que falta el QR de alistamiento y la plantilla no se guarda
