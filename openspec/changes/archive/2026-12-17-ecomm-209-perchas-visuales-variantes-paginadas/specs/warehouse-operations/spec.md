## ADDED Requirements

### Requirement: Recepción y perchas por pestañas
«Recepción y perchas» SHALL separar en pestañas «Perchas y ubicaciones», «Registrar movimiento físico», «Ubicar cajas escaneando», «Ingresos con QR», «Trasladar entre perchas» y «Existencias ubicadas». Cambiar de pestaña SHALL conservar lo escrito en las demás y apagar la cámara de la que se deja.

#### Scenario: Cambio de pestaña con un formulario a medias
- **GIVEN** un almacenista que escribió la referencia de un ingreso
- **WHEN** abre «Existencias ubicadas» y vuelve a «Registrar movimiento físico»
- **THEN** encuentra la referencia que había escrito

#### Scenario: Pestaña sin datos
- **GIVEN** un almacén sin ingresos con QR
- **WHEN** el almacenista abre «Ingresos con QR»
- **THEN** lee dónde registrar el primero

### Requirement: Diseño visual de una percha
El formulario de una percha SHALL pedir a la izquierda el código, la descripción, los niveles y un máximo de columnas para todos los niveles, y SHALL dibujar a la derecha el diagrama que resulta, con el nivel 1 abajo. El código SHALL formarse como `P-`, la letra de la fila y el número en la fila, con el siguiente libre propuesto. En el diagrama cada nivel SHALL poder tener menos columnas que el máximo. Después de guardar, un modal SHALL preguntar si se agrega otra percha.

#### Scenario: Diagrama generado
- **GIVEN** un almacén con la percha `P-A01`
- **WHEN** el administrador abre el formulario y elige 5 niveles y 4 columnas
- **THEN** el código propuesto es `P-A02` y el diagrama muestra 5 niveles de 4 cuadros

#### Scenario: Agregar otra percha
- **WHEN** el administrador guarda la percha `P-B01` y elige «Agregar otra»
- **THEN** el formulario queda listo con `P-B02` y la misma forma

#### Scenario: Código repetido
- **WHEN** el administrador elige un código que ya existe
- **THEN** ve que esa percha ya existe y no puede guardar

### Requirement: Perchas en diagramas con su detalle
Las perchas del almacén SHALL mostrarse arriba del formulario como diagramas en una fila con desplazamiento horizontal. Cada columna, o el nivel completo si no tiene columnas, SHALL llevar un cuadro de borde entrecortado con las cajas que tiene. Pulsar una percha SHALL abrir un modal con sus características y los productos que tiene, con la posición y la cantidad de cada uno. La consulta SHALL limitarse a las perchas del canal.

#### Scenario: Detalle de una percha
- **GIVEN** la percha `P-A01` con 12 cajas en nivel 1 columna 2 y 2 en nivel 4 columna 2
- **WHEN** el almacenista pulsa su diagrama
- **THEN** ve 14 cajas con QR, su forma y sus productos con la posición
- **AND** al pulsar el cuadro del nivel 4 columna 2 ve solo los productos de ese lugar

#### Scenario: Lugar con cajas
- **WHEN** el administrador quita del diagrama un nivel que tiene cajas y guarda
- **THEN** el cambio se rechaza e indica cuántos pares hay y en qué posición
