## ADDED Requirements

### Requirement: Plantillas arriba del editor
El editor de etiquetas SHALL mostrar las plantillas guardadas arriba del lienzo y de las propiedades del área, en una sola fila con desplazamiento horizontal y controles para avanzar y retroceder. La plantilla abierta SHALL quedar resaltada y visible en la fila.

#### Scenario: Muchas plantillas
- **GIVEN** un almacén con más plantillas de las que caben en el ancho de la pantalla
- **WHEN** abre el editor de etiquetas
- **THEN** ve las plantillas en una fila arriba del lienzo y puede recorrerlas horizontalmente con los controles o desplazando la fila

#### Scenario: Abrir una plantilla
- **GIVEN** la fila de plantillas desplazada
- **WHEN** el almacén abre una plantilla
- **THEN** esa plantilla queda resaltada y visible en la fila y se carga en el lienzo
