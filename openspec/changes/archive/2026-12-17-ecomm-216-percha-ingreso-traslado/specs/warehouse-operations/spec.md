## MODIFIED Requirements

### Requirement: Recepción física RF-05
Un administrador o bodeguero SHALL recibir pares de una variante exacta con una cantidad entera positiva. El ingreso SHALL entrar siempre a la recepción del almacén, sin venderse y sin pedir una percha, con un par con QR por unidad y asiento de usuario y referencia en una transacción. Repetir la misma clave de solicitud SHALL devolver el ingreso registrado sin volver a sumar.

#### Scenario: Recepción del taller
- **WHEN** el bodeguero confirma cinco pares recibidos
- **THEN** la recepción suma cinco pares con QR y el kardex registra un ajuste de entrada asociado al usuario

#### Scenario: Ingreso en recepción
- **WHEN** el bodeguero confirma tres pares sin elegir percha
- **THEN** quedan tres pares con QR en recepción, que no se venden hasta ubicarlos en una percha

#### Scenario: Ingreso con percha de destino
- **WHEN** el bodeguero registra el ingreso del taller
- **THEN** el formulario no pide percha, los pares quedan en recepción y la percha se elige al ubicar cada caja

#### Scenario: Reintento tras un corte
- **GIVEN** un ingreso de tres pares ya registrado con una clave
- **WHEN** el dashboard reenvía la misma solicitud
- **THEN** el servidor devuelve ese ingreso y el stock sigue en tres

### Requirement: Traslado entre perchas
El personal del almacén SHALL trasladar cajas con QR eligiendo en el dibujo la percha, el nivel y la columna de origen y de destino. Cada producto del origen SHALL mostrar su tope: todas sus cajas dentro de la misma percha, y solo las libres hacia otra. El motivo SHALL elegirse de una lista; «Otro motivo» SHALL exigir un texto. El traslado SHALL aplicarse entero o no aplicarse, sin cambiar el stock total, y quedar en el historial de cada par.

#### Scenario: Reorganización de bodega
- **GIVEN** tres cajas libres en el nivel 1, columna 1 de `P-A01`
- **WHEN** el bodeguero traslada dos al nivel 2, columna 3 de `P-B02`
- **THEN** cada percha muestra sus cajas nuevas, el kardex registra la salida y la entrada con el motivo, y el total no cambia

#### Scenario: Cambio de lugar en la misma percha
- **WHEN** el bodeguero traslada una caja a otro nivel de la misma percha
- **THEN** cambia su posición y el kardex no registra movimientos de stock

#### Scenario: Cajas reservadas
- **GIVEN** tres cajas en un lugar, una de ellas reservada para un pedido
- **WHEN** el bodeguero elige otra percha como destino
- **THEN** la cantidad tiene como tope dos cajas

#### Scenario: Una caja ya no está en el origen
- **WHEN** el bodeguero confirma un traslado que incluye una caja que otra persona movió
- **THEN** ninguna caja se traslada y ve cuántas ya no están ahí

#### Scenario: Pares con QR por cantidad
- **GIVEN** dos pares con QR en `P-A01`
- **WHEN** se pide al servidor trasladar uno por cantidad, sin decir qué caja
- **THEN** el servidor lo rechaza

### Requirement: Ubicar cajas desde el detalle de la percha
Al elegir un cuadro en el diagrama de una percha activa, el personal del almacén SHALL poder leer cajas para ese nivel y esa columna con lector, teclado o cámara. Cada caja SHALL conservar el cuadro elegido al momento de leerla y quedar en él al guardar. Cambiar de cuadro SHALL cambiar el destino de las siguientes cajas y cerrar la cámara. Una percha inactiva SHALL indicar que no recibe cajas.

#### Scenario: Cajas seguidas en un lugar
- **GIVEN** el detalle de `P-A01` con el cuadro del nivel 3, columna 1 elegido
- **WHEN** el almacenista lee tres cajas de recepción seguidas y guarda
- **THEN** las tres quedan en el nivel 3, columna 1 y el cuadro muestra tres cajas más

#### Scenario: Cambio de cuadro
- **WHEN** el almacenista elige el nivel 2, columna 3, lee una caja que estaba en el nivel 3, columna 1 y guarda
- **THEN** la caja pasa al nivel 2, columna 3 de la misma percha

#### Scenario: Cambio de cuadro con la cámara abierta
- **GIVEN** la cámara abierta frente a la última caja leída
- **WHEN** el almacenista elige otro cuadro
- **THEN** la cámara se cierra y la caja conserva el lugar con el que se leyó

#### Scenario: Código que no es de una caja
- **WHEN** el almacenista lee un código que no identifica una caja
- **THEN** ve qué código falló y por qué, y puede leer la siguiente

#### Scenario: Pistola con el foco en un cuadro
- **GIVEN** un cuadro recién elegido con el teclado o el ratón
- **WHEN** el almacenista lee una caja con la pistola sin pulsar antes el campo
- **THEN** la caja entra en la lista con ese cuadro como destino

### Requirement: Pasos después del ingreso
Después de registrar un ingreso, el dashboard SHALL mostrar que sus pares no se venden todavía y los dos pasos que faltan: imprimir las etiquetas y ubicar las cajas. Ubicarlas desde el aviso o desde la lista de pares sin percha SHALL abrir el lector, donde se elige la percha.

#### Scenario: Ubicar después de imprimir
- **GIVEN** un ingreso con sus etiquetas impresas
- **WHEN** el almacenista elige sus pares en «Perchas y ubicaciones» y pulsa «Ubicar en perchas»
- **THEN** el lector se abre y pide la percha

### Requirement: Variante elegida desde el producto
Al registrar un ajuste, el personal del almacén SHALL buscar el producto por código o nombre y elegir después su combinación de color, capellada, suela y número. Cada paso SHALL ofrecer solo lo que tiene variante con lo ya elegido. Leer la etiqueta de una caja SHALL completar todos los pasos.

#### Scenario: Producto con una sola suela
- **WHEN** el almacenista elige el color y la capellada de un producto con una sola suela
- **THEN** la suela queda elegida y puede elegir el número

#### Scenario: Cambio de color
- **GIVEN** una variante negra del número 40 elegida
- **WHEN** el almacenista cambia a un color que no tiene el número 40
- **THEN** debe elegir otro número

## ADDED Requirements

### Requirement: Cuadros al día mientras se escanea
Mientras haya cajas leídas sin guardar, el diagrama de la percha SHALL sumarlas en el cuadro de su destino y restarlas del cuadro de donde salen, con una marca que diga cuántas faltan por guardar. El nombre accesible del cuadro SHALL incluir esa cantidad. Guardar SHALL quitar la marca sin que el total del cuadro cambie.

#### Scenario: Dos cajas leídas
- **GIVEN** el nivel 2, columna 1 de `P-A01` elegido, sin cajas
- **WHEN** el almacenista lee dos cajas de recepción
- **THEN** el cuadro muestra 2 con la marca «+2» antes de guardar

#### Scenario: Caja que cambia de cuadro
- **WHEN** el almacenista lee otra vez una de esas cajas con la columna 2 elegida
- **THEN** la columna 1 muestra 1 y la columna 2 suma 1

### Requirement: Ingreso del taller en una tabla
«Ingreso del taller» SHALL mostrar las variantes del producto elegido en la tabla de «Gestionar variantes», con una fila por combinación de color, capellada y suela, una columna por talla, filtros y columnas fijas. SHALL mostrar solo combinaciones que ya tienen variantes, y una talla sin variante SHALL NOT aceptar cantidades. Todas las cantidades escritas SHALL registrarse juntas. Leer la etiqueta de una caja SHALL llevar a su celda.

#### Scenario: Entrega con varias tallas
- **WHEN** el bodeguero escribe 3 pares en la talla 21 y 2 en la 26 y registra el ingreso
- **THEN** los 5 pares quedan en recepción y un solo enlace imprime sus etiquetas

#### Scenario: Cantidad no válida
- **WHEN** una celda tiene un texto que no es un número entero de 0 a 999
- **THEN** no se registra ningún ingreso y la celda queda marcada

#### Scenario: Filtros con cantidades escritas
- **GIVEN** pares escritos en una fila que un filtro oculta
- **WHEN** el bodeguero mira el resumen
- **THEN** el total los incluye y la tabla dice cuántos pares están ocultos
