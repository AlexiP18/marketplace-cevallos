## MODIFIED Requirements

### Requirement: Transportistas y tarifas de cada almacén
El marketplace SHALL tener una lista de transportistas del tipo operadora de courier, cooperativa de bus o entrega propia del taller, con logo, contacto y tarifas por zona: precio base hasta un peso incluido, valor por kg adicional y plazo. Solo el superadministrador SHALL agregarlos y editar sus datos y tarifas. Cada almacén SHALL elegir cuáles ofrece y solo SHALL editar el costo de su entrega propia.

#### Scenario: Copiar desde la lista base
- **WHEN** un almacén ofrece Servientrega de la lista
- **THEN** el checkout la ofrece con la tarifa de la lista, que solo el superadministrador cambia

#### Scenario: Almacén intenta cambiar una tarifa
- **WHEN** un almacén intenta guardar un transportista o cambiar la tarifa de Servientrega
- **THEN** el servidor lo rechaza y la lista no cambia

#### Scenario: Entrega propia
- **WHEN** un almacén cambia el costo local de su entrega propia a $1,50
- **THEN** el checkout cobra $1,50 por la entrega propia de ese almacén, y los demás conservan el costo de la lista

## ADDED Requirements

### Requirement: Origen y peso del almacén
El origen de los envíos SHALL ser la provincia de Tungurahua, fija, y un cantón elegido de una lista de sus nueve cantones. El peso por par con caja SHALL escribirse en libras, con contador y hasta dos decimales, en la página de Envíos y en la ficha del producto; el sistema SHALL calcular en kg.

#### Scenario: Cantón fuera de Tungurahua
- **WHEN** se intenta guardar Quito como cantón de origen
- **THEN** el servidor lo rechaza

### Requirement: Tablas referenciales y calculadora de envío
La página de Envíos SHALL mostrar, por transportista, el costo referencial hacia cada provincia y al propio cantón para 1 y 2 pares, y una calculadora con el destino y los pares o el peso, con el detalle del precio base y los kg adicionales.

#### Scenario: Calculadora
- **WHEN** un almacén calcula un envío de 2 pares a Pichincha
- **THEN** ve la zona, el peso en libras y kg, y el costo de cada transportista ordenado de menor a mayor
