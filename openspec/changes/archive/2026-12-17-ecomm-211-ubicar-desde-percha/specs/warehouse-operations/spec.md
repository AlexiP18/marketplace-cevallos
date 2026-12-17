## ADDED Requirements

### Requirement: Ubicar cajas desde el detalle de la percha
Al elegir un cuadro en el diagrama del detalle de una percha activa, el personal del almacén SHALL ver un apartado para ubicar cajas en ese nivel y esa columna con lector, teclado o cámara. Cada caja leída SHALL quedar en el cuadro elegido al momento de leerla, y el diagrama, los productos y las cajas en recepción SHALL actualizarse. Cambiar de cuadro SHALL cambiar el destino de las siguientes cajas y cerrar la cámara. Una percha inactiva SHALL indicar que no recibe cajas.

#### Scenario: Cajas seguidas en un lugar
- **GIVEN** el detalle de `P-A01` con el cuadro del nivel 3, columna 1 elegido
- **WHEN** el almacenista lee tres cajas de recepción seguidas
- **THEN** las tres quedan en el nivel 3, columna 1 y el cuadro muestra tres cajas más

#### Scenario: Cambio de cuadro
- **WHEN** el almacenista elige el nivel 2, columna 3 y lee una caja que estaba en el nivel 3, columna 1
- **THEN** la caja pasa al nivel 2, columna 3 de la misma percha

#### Scenario: Cambio de cuadro con la cámara abierta
- **GIVEN** la cámara abierta frente a la última caja ubicada
- **WHEN** el almacenista elige otro cuadro
- **THEN** la cámara se cierra y la caja sigue en su lugar

#### Scenario: Código que no es de una caja
- **WHEN** el almacenista lee un código que no identifica una caja
- **THEN** ve qué código falló y por qué, y puede leer la siguiente
