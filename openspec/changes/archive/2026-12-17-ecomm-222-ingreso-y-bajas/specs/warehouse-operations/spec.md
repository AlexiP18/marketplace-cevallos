## MODIFIED Requirements

### Requirement: Ajuste con código de motivo
El ajuste de stock por cantidad SHALL solo descontar pares sin QR de una percha, y nunca más de los que hay. SHALL exigir un código de motivo: diferencia de conteo, deterioro, error de registro, muestra u otro. Además SHALL exigir una nota de al menos 8 caracteres, o 15 si el motivo es «otro». El kardex SHALL mostrar el código junto a la nota. El dashboard SHALL ofrecerlo como «Dar de baja pares sin QR», solo al Administrador y solo si el almacén tiene pares así.

#### Scenario: Ajuste sin motivo
- **WHEN** el Administrador registra un ajuste sin elegir el motivo
- **THEN** el sistema lo rechaza sin mover stock

#### Scenario: Ajuste por diferencia de conteo
- **GIVEN** una percha con 2 pares sin QR
- **WHEN** el Administrador da de baja 1 con el motivo «diferencia de conteo»
- **THEN** el kardex muestra el movimiento de -1 con ese motivo y su nota

#### Scenario: Cantidad que suma
- **WHEN** se pide un ajuste de +1 par
- **THEN** el sistema lo rechaza sin mover stock e indica registrar un ingreso

#### Scenario: Almacén con todos sus pares con QR
- **WHEN** el Administrador abre «Ingreso del taller»
- **THEN** no ve la baja de pares sin QR y tiene un enlace a «Control de pares»

### Requirement: Recepción y perchas por pestañas
«Recepción y perchas» SHALL separar en pestañas «Perchas y ubicaciones», «Ingreso del taller», «Ingresos con QR» y «Trasladar entre perchas». «Ubicar cajas escaneando» y «Existencias ubicadas» SHALL abrirse como modales desde «Perchas y ubicaciones». Cambiar de pestaña SHALL conservar lo escrito en las demás. Dejar una pestaña o cerrar un modal SHALL apagar su cámara.

#### Scenario: Cambio de pestaña con un formulario a medias
- **GIVEN** un almacenista que escribió la referencia de un ingreso
- **WHEN** abre «Ingresos con QR» y vuelve a «Ingreso del taller»
- **THEN** encuentra la referencia que había escrito

#### Scenario: Pestaña sin datos
- **GIVEN** un almacén sin ingresos con QR
- **WHEN** el almacenista abre «Ingresos con QR»
- **THEN** lee dónde registrar el primero

#### Scenario: Enlace anterior a una pestaña que ahora es modal
- **WHEN** el almacenista abre un enlace guardado a «Ubicar cajas escaneando»
- **THEN** ve «Perchas y ubicaciones» con ese modal abierto

### Requirement: Ingreso del taller en una tabla
«Ingreso del taller» SHALL mostrar las variantes del producto elegido en la tabla de «Gestionar variantes», con una fila por combinación de color, capellada y suela, una columna por talla, filtros y columnas fijas. SHALL mostrar solo combinaciones y tallas que ya tuvieron un ingreso en el almacén. Una talla sin ingreso en su combinación SHALL NOT aceptar cantidades, y la página SHALL indicar que su primer ingreso se registra en «Gestionar variantes». Todas las cantidades escritas SHALL registrarse juntas. Leer la etiqueta de una caja SHALL llevar a su celda.

#### Scenario: Entrega con varias tallas
- **WHEN** el bodeguero escribe 3 pares en la talla 21 y 2 en la 26 y registra el ingreso
- **THEN** los 5 pares quedan en recepción y un solo enlace imprime sus etiquetas

#### Scenario: Cantidad no válida
- **WHEN** una celda tiene un texto que no es un número entero de 0 a 999
- **THEN** no se registra ningún ingreso y la celda queda marcada

#### Scenario: Tallas definidas que nunca entraron
- **GIVEN** un producto con 675 variantes en la ficha, de las que 13 tuvieron un ingreso vigente
- **WHEN** el bodeguero lo elige
- **THEN** la tabla tiene celdas para esas 13 y dice que 662 variantes de la ficha no aparecen

#### Scenario: Producto sin ingresos
- **WHEN** el bodeguero elige un producto que nunca entró al almacén
- **THEN** no hay tabla y ve dónde registrar el primer ingreso

#### Scenario: Filtros con cantidades escritas
- **GIVEN** pares escritos en una fila que un filtro oculta
- **WHEN** el bodeguero mira el resumen
- **THEN** el total los incluye y la tabla dice cuántos pares están ocultos

### Requirement: Variante elegida desde el producto
Al dar de baja pares sin QR, el Administrador SHALL elegir la percha y después la variante. Cada paso SHALL ofrecer solo lo que tiene pares sin QR, con su cantidad.

#### Scenario: Producto con una sola suela
- **GIVEN** una percha con pares sin QR de una única variante
- **WHEN** el Administrador elige la percha
- **THEN** la lista de variantes tiene solo esa, con cuántos pares sin QR hay

#### Scenario: Cambio de color
- **GIVEN** una variante elegida
- **WHEN** el Administrador cambia de percha
- **THEN** debe elegir otra variante
