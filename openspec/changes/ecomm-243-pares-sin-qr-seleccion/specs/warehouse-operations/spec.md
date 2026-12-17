## ADDED Requirements

### Requirement: Dar QR a varias filas de «Pares sin QR»
El dashboard SHALL permitir elegir varias filas de «Pares sin QR», o todas las del filtro, cuando tienen pares sin QR, y darles QR en una acción. Cada fila SHALL crear su orden con su propia clave, para que reintentar no cree pares dos veces. Las filas que fallen SHALL seguir elegidas. Las etiquetas de las órdenes creadas SHALL imprimirse juntas: un PDF por producto con todas sus órdenes.

#### Scenario: Tres filas de dos productos
- **GIVEN** tres filas con pares sin QR, dos de un mismo producto
- **WHEN** el bodeguero las elige y pulsa «Dar QR a 3 filas»
- **THEN** se crean tres órdenes y «Imprimir etiquetas» ofrece dos PDF: uno con las dos órdenes del mismo producto y otro con la tercera

#### Scenario: Fila con QR de más
- **GIVEN** una fila con más QR que existencias
- **THEN** no tiene casilla ni «Dar QR» y sigue pidiendo revisar el conteo de la percha

#### Scenario: Una fila falla
- **WHEN** una de las filas elegidas es rechazada por el servidor
- **THEN** las demás quedan con QR, el aviso dice cuál falló y por qué, y esa fila sigue elegida para reintentar

### Requirement: Filtros y páginas de «Pares sin QR»
La tabla «Pares sin QR» SHALL filtrar por texto (SKU, producto, atributos o percha), por percha y por estado (pares sin QR o QR de más). SHALL mostrar 10, 25, 50 o 100 filas por página, recordadas en el navegador, con primera, anterior, siguiente y última página.

#### Scenario: Filtro por percha
- **GIVEN** filas de `P-A01` y `P-A02`
- **WHEN** el bodeguero elige la percha `P-A02`
- **THEN** solo ve las filas de `P-A02` y la tabla vuelve a la primera página

#### Scenario: Elegidas fuera del filtro
- **GIVEN** dos filas elegidas de `P-A01`
- **WHEN** el filtro muestra solo `P-A02`
- **THEN** el resumen dice que hay dos filas elegidas fuera del filtro
