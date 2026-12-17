## MODIFIED Requirements

### Requirement: Detalle de la percha en dos columnas
En pantallas anchas, el detalle de una percha SHALL mostrar a la izquierda sus datos y debajo el escaneo, y a la derecha el diagrama con los productos. El encabezado y el pie del modal SHALL quedar fijos; solo el contenido SHALL desplazarse. El pie SHALL mostrar las cajas por guardar y sus acciones. La tabla de productos SHALL mostrar las características de cada variante, y la posición solo cuando se ve toda la percha.

#### Scenario: Cuadro elegido
- **WHEN** el almacenista elige el nivel 3, columna 1
- **THEN** la tabla muestra los productos de ese cuadro, sin la columna «Posición»

#### Scenario: Contenido largo
- **WHEN** el almacenista desplaza el contenido hasta el final
- **THEN** el título de la percha y el botón de guardar siguen a la vista

## ADDED Requirements

### Requirement: Productos del lugar durante la lectura
Al pulsar un cuadro de la percha, la tabla SHALL mostrar sus productos aunque haya cajas leídas sin guardar. Esas cajas SHALL ir en el grupo «Por guardar», aparte de «Ya guardadas». Un producto guardado con cajas que saldrán SHALL decir cuántas. Pulsar el cuadro ya elegido SHALL conservarlo y devolver la pistola a su campo; «Ver toda la percha» SHALL soltarlo.

#### Scenario: Cajas leídas y guardadas
- **GIVEN** el nivel 3, columna 1 con 13 cajas guardadas y 1 leída
- **WHEN** el almacenista pulsa ese cuadro
- **THEN** ve «Por guardar (1 caja)» con el producto leído y «Ya guardadas (13 cajas)» con los demás

#### Scenario: Caja que viene de otro lugar
- **GIVEN** una caja del nivel 1, columna 2 leída para el nivel 3, columna 1
- **WHEN** el almacenista pulsa el nivel 1, columna 2
- **THEN** el producto de esa caja dice «1 sale al guardar»

#### Scenario: Guardar
- **WHEN** el almacenista guarda las cajas leídas
- **THEN** pasan a la lista de guardadas y el grupo «Por guardar» desaparece
