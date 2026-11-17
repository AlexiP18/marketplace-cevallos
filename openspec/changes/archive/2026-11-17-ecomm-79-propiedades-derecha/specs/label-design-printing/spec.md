## ADDED Requirements

### Requirement: Propiedades de la etiqueta junto a las del área
El editor de etiquetas SHALL mostrar «Propiedades de la etiqueta» (nombre, ancho, alto, margen y cruces de corte) en la columna derecha, encima de las propiedades del área o variable seleccionada. El lienzo SHALL quedar en la columna izquierda, debajo de «Variables y contenido». En pantallas angostas, el editor SHALL mostrarse en una columna con el lienzo antes de las propiedades.

#### Scenario: Escritorio
- **GIVEN** el almacén en el editor de etiquetas en una pantalla ancha
- **WHEN** abre una plantilla y selecciona un área
- **THEN** ve «Propiedades de la etiqueta» arriba de la columna derecha y, debajo, las propiedades del área seleccionada, con el lienzo a la izquierda

#### Scenario: Cambiar el tamaño
- **GIVEN** el bloque «Propiedades de la etiqueta» en la columna derecha
- **WHEN** el almacén cambia el ancho o el alto
- **THEN** el lienzo actualiza su proporción como antes
