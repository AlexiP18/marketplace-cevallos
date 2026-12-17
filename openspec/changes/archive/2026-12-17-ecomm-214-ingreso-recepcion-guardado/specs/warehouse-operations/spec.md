## MODIFIED Requirements

### Requirement: Recepción física RF-05
Un administrador o bodeguero SHALL recibir pares de una variante exacta con una cantidad entera positiva. El ingreso SHALL entrar siempre a la recepción del almacén, sin venderse, con un par con QR por unidad y asiento de usuario y referencia en una transacción. Una percha elegida SHALL quedar solo como destino. Repetir la misma clave de solicitud SHALL devolver el ingreso registrado sin volver a sumar.

#### Scenario: Recepción del taller
- **WHEN** el bodeguero confirma cinco pares recibidos
- **THEN** la recepción suma cinco pares con QR y el kardex registra un ajuste de entrada asociado al usuario

#### Scenario: Ingreso en recepción
- **WHEN** el bodeguero confirma tres pares sin elegir percha
- **THEN** quedan tres pares con QR en recepción, que no se venden hasta ubicarlos en una percha

#### Scenario: Ingreso con percha de destino
- **WHEN** el bodeguero confirma tres pares con destino a `P-A01`
- **THEN** quedan en recepción, la percha no suma pares y el ingreso muestra su destino

#### Scenario: Reintento tras un corte
- **GIVEN** un ingreso de tres pares ya registrado con una clave
- **WHEN** el dashboard reenvía la misma solicitud
- **THEN** el servidor devuelve ese ingreso y el stock sigue en tres

### Requirement: Recepción y perchas por pestañas
«Recepción y perchas» SHALL separar en pestañas «Perchas y ubicaciones», «Reponer o ajustar stock», «Ingresos con QR» y «Trasladar entre perchas». «Ubicar cajas escaneando» y «Existencias ubicadas» SHALL abrirse como modales desde «Perchas y ubicaciones». Cambiar de pestaña SHALL conservar lo escrito en las demás. Dejar una pestaña o cerrar un modal SHALL apagar su cámara.

#### Scenario: Cambio de pestaña con un formulario a medias
- **GIVEN** un almacenista que escribió la referencia de un ingreso
- **WHEN** abre «Ingresos con QR» y vuelve a «Reponer o ajustar stock»
- **THEN** encuentra la referencia que había escrito

#### Scenario: Pestaña sin datos
- **GIVEN** un almacén sin ingresos con QR
- **WHEN** el almacenista abre «Ingresos con QR»
- **THEN** lee dónde registrar el primero

#### Scenario: Enlace anterior a una pestaña que ahora es modal
- **WHEN** el almacenista abre un enlace guardado a «Ubicar cajas escaneando»
- **THEN** ve «Perchas y ubicaciones» con ese modal abierto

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

### Requirement: Ficha del producto al escanear
Cada caja leída SHALL mostrar el lugar al que irá y la foto, el nombre, la talla, el color, la capellada y la suela del producto, en un aviso en la esquina superior derecha y bajo el lector. Bajo el lector SHALL quedar solo la última lectura, que se quita sola o con la siguiente. Una lectura rechazada SHALL avisar el código y la razón.

#### Scenario: Caja ubicada
- **WHEN** el almacenista lee una caja con el nivel 3, columna 1 de `P-A01` elegido
- **THEN** ve la ficha del producto y que está lista para guardar en ese lugar

#### Scenario: Varias lecturas seguidas
- **WHEN** el almacenista lee cuatro cajas
- **THEN** bajo el lector ve solo la cuarta

### Requirement: Detalle de la percha en dos columnas
En pantallas anchas, el detalle de una percha SHALL mostrar a la izquierda sus datos y debajo el escaneo, y a la derecha el diagrama con los productos. La tabla de productos SHALL mostrar las características de cada variante, y la posición solo cuando se ve toda la percha.

#### Scenario: Cuadro elegido
- **WHEN** el almacenista elige el nivel 3, columna 1
- **THEN** la tabla muestra los productos de ese cuadro, sin la columna «Posición»

## ADDED Requirements

### Requirement: Guardado confirmado de las cajas leídas
Leer una caja para ubicarla SHALL NOT cambiar su ubicación hasta que el almacenista guarde. El modal SHALL mostrar cuántas cajas faltan por guardar y en qué lugares, y SHALL dejar ver la lista y quitar cajas de ella. Una caja que no se pudo guardar SHALL seguir en la lista con su motivo.

#### Scenario: Guardar varias cajas
- **GIVEN** cinco cajas leídas para `P-A01`
- **WHEN** el almacenista pulsa «Guardar 5 cajas»
- **THEN** las cinco quedan en su nivel y columna, y la lista se vacía

#### Scenario: Misma caja leída dos veces
- **WHEN** el almacenista lee otra vez una caja de la lista con otro cuadro elegido
- **THEN** la lista conserva una sola entrada, con el lugar nuevo

#### Scenario: Una caja falla
- **GIVEN** tres cajas leídas, una de las cuales se alistó después para un pedido
- **WHEN** el almacenista guarda
- **THEN** dos quedan guardadas y la otra sigue en la lista con el motivo

### Requirement: Salir con cajas sin guardar
Al cerrar el modal de ubicación, seguir un enlace o volver atrás con cajas sin guardar, el dashboard SHALL preguntar si se guardan, se descartan o se sigue ubicando. Cerrar la pestaña del navegador SHALL pedir confirmación.

#### Scenario: Cerrar sin guardar
- **GIVEN** dos cajas leídas sin guardar
- **WHEN** el almacenista cierra el modal y elige «Salir sin guardar»
- **THEN** el modal se cierra y las dos cajas siguen donde estaban

### Requirement: Filtros de los productos de la percha
La tabla de productos de una percha SHALL poder filtrarse por texto, número, color, capellada, suela, nivel y estado, con los valores que tienen sus cajas, y SHALL indicar cuántas cajas se muestran del total.

#### Scenario: Filtrar por color y número
- **GIVEN** una percha con 24 cajas, 3 de ellas negras del número 38
- **WHEN** el almacenista elige «Negro» y «38»
- **THEN** la tabla muestra esas 3 cajas y dice «Se muestran 3 de 24 cajas»

### Requirement: Variante elegida desde el producto
Al registrar un ingreso o un ajuste, el personal del almacén SHALL buscar el producto por código o nombre y elegir después su combinación de color, capellada, suela y número. Cada paso SHALL ofrecer solo lo que tiene variante con lo ya elegido. Leer la etiqueta de una caja SHALL completar todos los pasos.

#### Scenario: Producto con una sola suela
- **WHEN** el almacenista elige el color y la capellada de un producto con una sola suela
- **THEN** la suela queda elegida y puede elegir el número

#### Scenario: Cambio de color
- **GIVEN** una variante negra del número 40 elegida
- **WHEN** el almacenista cambia a un color que no tiene el número 40
- **THEN** debe elegir otro número

### Requirement: Pasos después del ingreso
Después de registrar un ingreso, el dashboard SHALL mostrar que sus pares no se venden todavía y los dos pasos que faltan: imprimir las etiquetas y ubicar las cajas. Ubicarlas desde el aviso o desde la lista de pares sin percha SHALL abrir el lector con la percha de destino elegida.

#### Scenario: Ubicar después de imprimir
- **GIVEN** un ingreso con destino a `P-A01` y sus etiquetas impresas
- **WHEN** el almacenista elige sus pares en «Perchas y ubicaciones» y pulsa «Ubicar en perchas»
- **THEN** el lector se abre con `P-A01` elegida

### Requirement: Aviso de ingreso repetido
Antes de registrar un ingreso que repite la variante y la cantidad de otro de las últimas 24 horas, el dashboard SHALL mostrar ese ingreso y pedir confirmación, desde Bodega y desde «Gestionar variantes». Un ingreso rechazado entero SHALL NOT contar.

#### Scenario: Misma entrega en las dos pantallas
- **GIVEN** 3 pares de una variante registrados en «Gestionar variantes» hace una hora
- **WHEN** el bodeguero registra 3 pares de la misma variante en Bodega
- **THEN** ve el ingreso anterior y decide si lo registra de todos modos
