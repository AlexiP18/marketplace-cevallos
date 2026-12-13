## MODIFIED Requirements

### Requirement: Recepción y perchas por pestañas
«Recepción y perchas» SHALL separar en pestañas «Perchas y ubicaciones», «Registrar movimiento físico», «Ingresos con QR» y «Trasladar entre perchas». «Ubicar cajas escaneando» y «Existencias ubicadas» SHALL abrirse como modales desde «Perchas y ubicaciones». Cambiar de pestaña SHALL conservar lo escrito en las demás. Dejar una pestaña o cerrar un modal SHALL apagar su cámara.

#### Scenario: Cambio de pestaña con un formulario a medias
- **GIVEN** un almacenista que escribió la referencia de un ingreso
- **WHEN** abre «Ingresos con QR» y vuelve a «Registrar movimiento físico»
- **THEN** encuentra la referencia que había escrito

#### Scenario: Pestaña sin datos
- **GIVEN** un almacén sin ingresos con QR
- **WHEN** el almacenista abre «Ingresos con QR»
- **THEN** lee dónde registrar el primero

#### Scenario: Enlace anterior a una pestaña que ahora es modal
- **WHEN** el almacenista abre un enlace guardado a «Ubicar cajas escaneando»
- **THEN** ve «Perchas y ubicaciones» con ese modal abierto

## ADDED Requirements

### Requirement: Pares sin percha
«Perchas y ubicaciones» SHALL listar los pares que entraron al almacén y no tienen percha, incluidos los del stock inicial de «Gestionar variantes», con la foto, la talla, el color, la capellada, la suela y el SKU de cada variante. El personal SHALL poder buscarlos, elegirlos, generar sus etiquetas y pasar a ubicarlos. Las demás pestañas SHALL avisar cuántos hay.

#### Scenario: Stock inicial de un producto nuevo
- **GIVEN** un producto con 8 pares de stock inicial cargados en «Gestionar variantes»
- **WHEN** el almacenista abre «Recepción y perchas»
- **THEN** ve esos 8 pares sin percha, por variante

#### Scenario: Todo ubicado
- **WHEN** el almacenista ubica la última caja que faltaba
- **THEN** el aviso desaparece

### Requirement: Rechazar pares sin percha
El Administrador del almacén SHALL poder rechazar los pares sin percha de los ingresos elegidos, con un motivo y una nota. Los pares rechazados SHALL dejar de contar como stock, sus etiquetas SHALL dejar de servir y el kardex SHALL registrar la baja. Los pares del mismo ingreso que ya tienen percha y los reservados no SHALL cambiar. El Bodeguero no SHALL poder rechazar.

#### Scenario: Ingreso cargado dos veces
- **GIVEN** un ingreso de 3 pares con uno ya en una percha
- **WHEN** el Administrador lo rechaza por error de registro
- **THEN** se anulan 2 pares, el kardex muestra la baja con su motivo y la caja ubicada sigue a la venta

#### Scenario: Lectura de una caja rechazada
- **WHEN** el almacenista escanea la etiqueta de un par rechazado
- **THEN** el sistema no la ubica y dice por qué

### Requirement: Unir ingresos
El personal del almacén SHALL poder unir varios ingresos con pares sin percha en uno solo con nombre, sin cambiar su stock ni sus QR. «Ingresos con QR» SHALL mostrarlo como una fila con sus ingresos dentro. El stock anterior sin QR SHALL poder unirse también, solo por el Administrador, y recibir un QR por par. Repetir la misma solicitud no SHALL emitir más QR.

#### Scenario: Tres ingresos en uno
- **GIVEN** tres ingresos de 3, 2 y 3 pares
- **WHEN** el almacenista los une como «Remisión 8»
- **THEN** ve «Remisión 8» con 8 pares y las etiquetas ya impresas siguen sirviendo

### Requirement: Ficha del producto al escanear
Cada caja leída SHALL mostrar un aviso en la esquina superior derecha con el lugar donde quedó y la foto, el nombre, la talla, el color, la capellada y la suela del producto. Una lectura rechazada SHALL avisar el código y la razón.

#### Scenario: Caja ubicada
- **WHEN** el almacenista lee una caja con el nivel 3, columna 1 de `P-A01` elegido
- **THEN** el aviso dice que quedó en ese lugar y muestra la ficha del producto

### Requirement: Detalle de la percha en dos columnas
En pantallas anchas, el detalle de una percha SHALL mostrar el escaneo a la izquierda y el diagrama con los productos a la derecha. La tabla de productos SHALL mostrar las características de cada variante, y la posición solo cuando se ve toda la percha.

#### Scenario: Cuadro elegido
- **WHEN** el almacenista elige el nivel 3, columna 1
- **THEN** la tabla muestra los productos de ese cuadro, sin la columna «Posición»
