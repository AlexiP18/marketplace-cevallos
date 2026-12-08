## MODIFIED Requirements

### Requirement: Origen y peso del almacén
El origen de los envíos SHALL ser la provincia de Tungurahua, fija, y un cantón elegido de una lista de sus nueve cantones, en «Envías desde» de la calculadora, que se guarda al elegirlo. En la ficha del producto, el peso por par SHALL escribirse en un bloque propio, en kg o en lb a elección, con contador, hasta dos decimales y su equivalencia en la otra unidad, y SHALL ser obligatorio. La página de Envíos MUST NOT pedir un peso por par del almacén; el guardado del origen SHALL conservar el peso ya guardado. El sistema SHALL calcular en kg.

#### Scenario: Cantón fuera de Tungurahua
- **WHEN** se intenta guardar Quito como cantón de origen
- **THEN** el servidor lo rechaza

#### Scenario: Cambiar el origen
- **WHEN** el almacenista elige Ambato en «Envías desde»
- **THEN** se guarda sin pulsar otro botón y el peso guardado no cambia

#### Scenario: Peso del producto en kg
- **WHEN** el administrador elige kg y escribe 0,90
- **THEN** la ficha indica «Equivale a 1,98 lb» y guarda 0,9 kg

### Requirement: Tablas referenciales y calculadora de envío
Envíos SHALL organizarse en una fila de pestañas: Calculadora, Operadoras courier, Cooperativas de bus y Entrega propia. La calculadora SHALL mostrar a un lado la ruta (origen y destino, con los cantones de la provincia elegida) y el paquete (pares de un producto, con su peso, o peso total), y al otro el costo de cada transportista de menor a mayor, con el más económico destacado. En esa pestaña SHALL estar la tabla de costos referenciales hacia cada provincia para 1 y 2 pares, con el peso del producto elegido.

#### Scenario: Calculadora
- **WHEN** un almacén calcula 2 pares de un producto de 0,9 kg a Pichincha
- **THEN** ve la zona, 1,8 kg y su equivalente en libras, y el costo de cada transportista ordenado de menor a mayor

#### Scenario: Cantones del destino
- **WHEN** el almacenista elige Pichincha como provincia de destino
- **THEN** el cantón de destino es un select con los cantones de Pichincha

## ADDED Requirements

### Requirement: Cooperativas de bus habilitadas por el almacén
Una cooperativa de bus de la lista del marketplace SHALL quedar apagada en un almacén hasta que este la habilite. Las cooperativas que un almacén ya ofrecía antes de este cambio SHALL conservarse. La pestaña SHALL indicar «Habilitaste N de M».

#### Scenario: Cooperativa nueva
- **GIVEN** el superadministrador agrega la cooperativa Flota Pelileo
- **WHEN** un almacén abre Cooperativas de bus
- **THEN** la ve apagada y el checkout no la ofrece hasta que la habilite

### Requirement: Tiempo de entrega por opciones
Cada destino de la entrega propia SHALL elegir su tiempo de entrega de una lista: El mismo día, 1 día, 1 a 2 días, 2 a 3 días, 3 a 5 días y 5 a 7 días. Un texto guardado antes SHALL conservarse como opción de ese destino.

#### Scenario: Destino nuevo
- **WHEN** el almacenista agrega un destino
- **THEN** el tiempo de entrega es un select con «1 a 2 días» elegido
