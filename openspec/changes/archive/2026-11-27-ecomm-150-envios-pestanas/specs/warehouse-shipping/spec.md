## MODIFIED Requirements

### Requirement: Transportistas y tarifas de cada almacén
El marketplace SHALL tener una lista de transportistas del tipo operadora de courier, cooperativa de bus o entrega propia del taller, con logo, contacto y tarifas por zona: precio base hasta un peso incluido, valor por kg adicional y plazo. Solo el superadministrador SHALL agregarlos y editar sus datos y tarifas. Cada almacén SHALL elegir cuáles ofrece y solo SHALL editar su entrega propia.

#### Scenario: Copiar desde la lista base
- **WHEN** un almacén ofrece Servientrega de la lista
- **THEN** el checkout la ofrece con la tarifa de la lista, que solo el superadministrador cambia

#### Scenario: Almacén intenta cambiar una tarifa
- **WHEN** un almacén intenta guardar un transportista o cambiar la tarifa de Servientrega
- **THEN** el servidor lo rechaza y la lista no cambia

#### Scenario: Entrega propia
- **WHEN** un almacén cambia el costo local de su entrega propia a $1,50
- **THEN** el checkout cobra $1,50 por la entrega propia de ese almacén, y los demás conservan el costo de la lista

#### Scenario: Envíos del almacén
- **WHEN** el administrador de un almacén abre Multivendedor → Envíos
- **THEN** ve la lista de transportistas con los que ofrece, sin errores, aunque la lista base tenga transportistas inactivos

### Requirement: Tablas referenciales y calculadora de envío
Envíos SHALL organizarse en pestañas: Calculadora, Operadoras courier, Cooperativas de bus y Entrega propia. La calculadora SHALL pedir provincia y cantón de origen y de destino, con los cantones de la provincia elegida, y el peso o los pares, y SHALL mostrar el costo de cada transportista. En esa pestaña SHALL estar la tabla de costos referenciales hacia cada provincia para 1 y 2 pares.

#### Scenario: Calculadora
- **WHEN** un almacén calcula un envío de 2 pares a Pichincha
- **THEN** ve la zona, el peso en libras y kg, y el costo de cada transportista ordenado de menor a mayor

#### Scenario: Cantones del destino
- **WHEN** el almacenista elige Pichincha como provincia de destino
- **THEN** el cantón de destino es un select con los cantones de Pichincha

## ADDED Requirements

### Requirement: Cobertura de la entrega propia
Cada almacén SHALL definir a qué provincias enteras o cantones llega con su entrega propia, con un costo o gratis. El checkout SHALL ofrecerla solo en esos destinos, con el costo del cantón exacto o, si no lo tiene, el de la provincia entera. Sin destinos definidos SHALL usar la tarifa por zona.

#### Scenario: Gratis en su cantón
- **GIVEN** un almacén de Cevallos con la entrega propia gratis en Cevallos y a $2,50 en toda Tungurahua
- **WHEN** un comprador de Cevallos y otro de Ambato eligen su envío
- **THEN** al de Cevallos se le ofrece gratis y al de Ambato por $2,50

#### Scenario: Fuera de la cobertura
- **WHEN** un comprador de Quito elige el envío de ese almacén
- **THEN** la entrega propia no se ofrece
