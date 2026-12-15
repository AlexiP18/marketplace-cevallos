## MODIFIED Requirements

### Requirement: Filtros de los productos de la percha
La tabla de productos de una percha SHALL poder filtrarse por producto, número, color, capellada, suela, nivel y estado, y SHALL indicar cuántas cajas se muestran del total. El producto SHALL elegirse de un buscador con los productos del lugar. Número, color, capellada y suela SHALL ofrecer solo los valores del producto elegido, o de todo el lugar sin producto, y SHALL admitir varios valores. El color SHALL mostrar su muestra. El número SHALL elegirse por los rangos de talla del taller que tengan alguna caja. Cambiar de producto o de cuadro SHALL vaciar los filtros que dependían de él.

#### Scenario: Filtrar por color y número
- **GIVEN** una percha con 24 cajas, 3 de ellas negras del rango «Adulto»
- **WHEN** el almacenista elige «Negro» y «Adulto»
- **THEN** la tabla muestra esas 3 cajas y dice «Se muestran 3 de 24 cajas»

#### Scenario: Opciones del producto elegido
- **GIVEN** un lugar con SAMBA en rojo y azul, y CUMBIA en negro y blanco
- **WHEN** el almacenista elige SAMBA en el buscador
- **THEN** el filtro de color ofrece solo «Azul» y «Rojo», cada uno con su muestra

#### Scenario: Varios colores
- **WHEN** el almacenista marca «Rojo» y «Negro»
- **THEN** la tabla muestra las cajas de los dos colores

### Requirement: Productos del lugar durante la lectura
Al pulsar un cuadro de la percha, la tabla SHALL mostrar sus productos aunque haya cajas leídas sin guardar. Las cajas leídas SHALL ir en la pestaña «Por guardar» y las demás en «Ya guardadas», cada una con su cuenta. Leer una caja SHALL abrir «Por guardar», y terminar de guardar SHALL abrir «Ya guardadas» con lo recién guardado primero y marcado. La tabla SHALL tener las columnas Producto, Color, Capellada, Suela, Número, Posición y Cajas. Un producto guardado con cajas que saldrán SHALL decir cuántas. Pulsar el cuadro ya elegido SHALL conservarlo y devolver la pistola a su campo; «Ver toda la percha» SHALL soltarlo.

#### Scenario: Cajas leídas y guardadas
- **GIVEN** el nivel 3, columna 1 con 13 cajas guardadas y 1 leída
- **WHEN** el almacenista pulsa ese cuadro
- **THEN** ve las pestañas «Por guardar (1)» con el producto leído y «Ya guardadas (13)» con los demás

#### Scenario: Caja que viene de otro lugar
- **GIVEN** una caja del nivel 1, columna 2 leída para el nivel 3, columna 1
- **WHEN** el almacenista pulsa el nivel 1, columna 2
- **THEN** el producto de esa caja dice «1 sale al guardar»

#### Scenario: Guardar
- **WHEN** el almacenista guarda las cajas leídas
- **THEN** se abre «Ya guardadas» con esas cajas primero y la marca «Recién guardada», sin esperar otra consulta
