## MODIFIED Requirements

### Requirement: Tabla de tallas por rangos
El dashboard SHALL mostrar la tabla de tallas en un bloque por cada rango de talla visible del taller (los de Precios › «Ajuste por rango de talla»), ordenados y en dos columnas, y un bloque «Otros números» para los números que no caen en ningún rango. Las medidas SHALL verse como texto y editarse solo tras pulsar «Editar» en su bloque, donde SHALL poder agregarse tallas con su medida o todos los números del rango de una vez, sin pasar de 40. Un número escrito en un bloque que no le corresponde SHALL rechazarse. Precios SHALL avisar que cada rango tiene su bloque en la Tabla de tallas.

#### Scenario: Agregar una talla
- **WHEN** el almacén pulsa «Editar» en Grande, agrega el 45 con 29 cm y guarda
- **THEN** la tabla guarda el 45 y el bloque vuelve a mostrarse como texto

#### Scenario: Rango nuevo
- **GIVEN** un taller que crea el rango Extra Grande 46–50 en Precios
- **WHEN** abre la Tabla de tallas
- **THEN** ve el bloque «Extra Grande (46–50)» y puede cargar del 46 al 50 con un botón

#### Scenario: Número en otro bloque
- **WHEN** el almacén escribe 47 en «Otros números» con el rango 46–50 creado
- **THEN** la tabla no se guarda y el aviso pide agregarlo en el bloque de Extra Grande
