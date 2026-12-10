## ADDED Requirements

### Requirement: Perchas con niveles y columnas
Cada percha SHALL tener de 1 a 20 niveles y, por nivel, de 0 a 30 columnas. La percha SHALL tener un solo QR; el nivel y la columna SHALL elegirse en pantalla. El Administrador SHALL poder cambiar la forma de una percha, y el sistema SHALL rechazar el cambio si deja sin lugar pares en percha o alistados.

#### Scenario: Percha con columnas distintas por nivel
- **WHEN** el Administrador crea la percha P-01 con 3 niveles y columnas 4, 4 y 2
- **THEN** la percha ofrece las posiciones N1-C1 a N2-C4 y N3-C1 a N3-C2

#### Scenario: Quitar un nivel con cajas
- **GIVEN** 2 pares en percha en N3-C2 de P-01
- **WHEN** el Administrador cambia P-01 a 2 niveles
- **THEN** el sistema rechaza el cambio y dice cuántos pares y en qué posiciones están

### Requirement: Posición del par en la percha
Al ubicar un par SHALL escanearse la percha, elegirse el nivel y la columna que la forma pide y escanearse la caja. El par SHALL guardar su posición. Ubicar en la misma percha con otra posición SHALL registrarse en el historial sin mover stock. Un par que cambia de percha sin posición, o sale de la percha, SHALL quedar sin posición.

#### Scenario: Ubicar en una posición
- **WHEN** el bodeguero escanea P-01, elige el nivel 2 y la columna 3 y escanea la caja
- **THEN** el par queda en P-01 N2-C3 y su historial lo registra

#### Scenario: Posición incompleta
- **WHEN** el bodeguero ubica una caja en P-01 sin elegir la columna de un nivel que tiene columnas
- **THEN** el sistema rechaza la ubicación sin mover el par

### Requirement: Alistamiento por posición
Las líneas por alistar SHALL ordenarse por percha, nivel y columna, y cada línea SHALL mostrar las posiciones de sus pares.

#### Scenario: Recorrido de la bodega
- **GIVEN** un pedido con pares en P-02 N1 y P-01 N3-C1
- **WHEN** el bodeguero abre el alistamiento
- **THEN** ve primero la línea de P-01 N3-C1 y luego la de P-02 N1

### Requirement: Pares por reubicar tras una cancelación
Al cancelar un pedido, cada par alistado SHALL volver a su percha en estado en percha, seguir vendible y quedar «por reubicar» hasta que se ubique otra vez. El alistamiento SHALL avisar cuando una línea tiene pares por reubicar.

#### Scenario: Cancelación de un pedido alistado
- **WHEN** se cancela un pedido con un par alistado
- **THEN** el par aparece en «Cajas por reubicar» con el código del pedido

#### Scenario: Reubicación
- **GIVEN** un par por reubicar
- **WHEN** el bodeguero lo ubica escaneando la percha y la posición
- **THEN** el par sale de «Cajas por reubicar»

### Requirement: Devolución con su pedido
El detalle de un par SHALL mostrar su posición, si está por reubicar, la fecha del pedido y la fecha de despacho. La devolución a una percha SHALL pedir la posición que la forma de la percha exige.

#### Scenario: Consulta de un par devuelto
- **WHEN** el bodeguero escanea el QR de un par despachado
- **THEN** ve el pedido, su fecha y la fecha de despacho

### Requirement: Conteo de percha en tres grupos
El conteo SHALL poder empezar escaneando el QR de la percha. El resultado SHALL separar Faltantes, Mal ubicados y Sobrantes o inconsistentes. Los pares mal ubicados SHALL poder traerse a la percha contada en un clic, cada uno o todos.

#### Scenario: Par de otra percha leído en el conteo
- **GIVEN** un par registrado en P-02 leído durante el conteo de P-01
- **WHEN** el bodeguero pulsa «Traer a P-01»
- **THEN** el par queda en P-01 y sale del grupo Mal ubicados

### Requirement: Baja de pares con código de motivo
La baja de un par SHALL exigir un código de motivo (robo, daño o deterioro, pérdida u otro) además de la nota. Solo el Administrador SHALL dar de baja. El kardex SHALL guardar el código.

#### Scenario: Baja sin motivo
- **WHEN** el Administrador intenta dar de baja un par sin elegir el motivo
- **THEN** el sistema la rechaza sin cambiar el par

### Requirement: Mapa de perchas
El dashboard SHALL dibujar cada percha por niveles y columnas con la cantidad de cajas de cada posición, las alistadas y las por reubicar. Al elegir una posición SHALL filtrar una tabla de pares, que también SHALL filtrarse por percha, nivel (incluido «sin posición»), columna, estado y texto.

#### Scenario: Ver una posición
- **WHEN** el bodeguero pulsa N2-C3 de P-01 en el mapa
- **THEN** la tabla muestra solo los pares de esa posición
