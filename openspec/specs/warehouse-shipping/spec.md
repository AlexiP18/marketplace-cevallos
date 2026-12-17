# Envíos por almacén

## Purpose
Definir cómo cada almacén gestiona sus transportistas y tarifas, cómo se calcula el envío por distancia y peso, y cómo se cobra por taller en el checkout (ECOMM-118).

## Requirements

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

### Requirement: Costo por distancia y peso
El costo de un envío SHALL calcularse con la zona entre el origen del almacén y la dirección de entrega (local, provincial, regional, nacional o Galápagos) y con el peso de los pares (peso por par del producto o del almacén). Un transportista sin tarifa para la zona no SHALL ofrecerse.

#### Scenario: Envío a una provincia vecina
- **GIVEN** un almacén en Cevallos, Tungurahua, y un transportista con tarifa regional de $4,00 hasta 2 kg
- **WHEN** el comprador envía 2 pares de 1 kg a Riobamba
- **THEN** el costo es $4,00

### Requirement: Envío por taller en el checkout
Si los talleres del carrito no usan todos el envío comunitario, el comprador SHALL elegir un transportista por cada taller, y cada pedido de taller SHALL cobrar su envío. El servidor SHALL validar las elecciones y congelar el reparto al reservar.

#### Scenario: Dos talleres sin envío comunitario
- **WHEN** el comprador elige Servientrega para Wonderland ($4,00) y encomienda en bus para GUSMAR ($3,00)
- **THEN** el pedido de Wonderland cobra $4,00 de envío, el de GUSMAR $3,00, y el total cobra $7,00

#### Scenario: Pedido reservado
- **WHEN** después de reservar cambian las tarifas del taller o la dirección del pedido
- **THEN** el envío cobrado a cada taller no cambia

### Requirement: Origen y peso del almacén
El origen de los envíos SHALL ser la provincia de Tungurahua, fija, y un cantón elegido de una lista de sus nueve cantones, en «Envías desde» de la calculadora, que se guarda al elegirlo. La página de Envíos MUST NOT pedir un peso por par del almacén; el guardado del origen SHALL conservar el peso ya guardado.

#### Scenario: Cantón fuera de Tungurahua
- **WHEN** se intenta guardar Quito como cantón de origen
- **THEN** el servidor lo rechaza

#### Scenario: Cambiar el origen
- **WHEN** el almacenista elige Ambato en «Envías desde»
- **THEN** se guarda sin pulsar otro botón y el peso guardado no cambia

### Requirement: Peso por par en la ficha del producto
En la ficha del producto, el peso por par SHALL escribirse en un bloque propio, en kg o en lb a elección, con contador, hasta dos decimales y su equivalencia en la otra unidad, y SHALL ser obligatorio. El sistema SHALL calcular en kg.

#### Scenario: Peso del producto en kg
- **WHEN** el administrador elige kg y escribe 0,90
- **THEN** la ficha indica «Equivale a 1,98 lb» y guarda 0,9 kg

### Requirement: Tablas referenciales y calculadora de envío
Envíos SHALL organizarse en una fila de pestañas: Calculadora, Operadoras courier, Cooperativas de bus y Entrega propia. La calculadora SHALL mostrar a un lado la ruta (origen y destino, con los cantones de la provincia elegida) y el paquete (pares de un producto, con su peso, o peso total), y al otro el costo de cada transportista de menor a mayor, con el más económico destacado.

#### Scenario: Calculadora
- **WHEN** un almacén calcula 2 pares de un producto de 0,9 kg a Pichincha
- **THEN** ve la zona, 1,8 kg y su equivalente en libras, y el costo de cada transportista ordenado de menor a mayor

#### Scenario: Cantones del destino
- **WHEN** el almacenista elige Pichincha como provincia de destino
- **THEN** el cantón de destino es un select con los cantones de Pichincha

### Requirement: Costos referenciales por provincia
En la pestaña Calculadora de Envíos SHALL estar la tabla de costos referenciales hacia cada provincia para 1 y 2 pares, con el peso del producto elegido.

#### Scenario: Costos con el peso del producto
- **WHEN** el almacenista elige un producto en la pestaña Calculadora
- **THEN** la tabla de costos referenciales muestra el costo hacia cada provincia para 1 y 2 pares con el peso de ese producto

### Requirement: Cobertura de la entrega propia
Cada almacén SHALL definir a qué provincias enteras o cantones llega con su entrega propia, con un costo o gratis. El checkout SHALL ofrecerla solo en esos destinos, con el costo del cantón exacto o, si no lo tiene, el de la provincia entera. Sin destinos definidos SHALL usar la tarifa por zona.

#### Scenario: Gratis en su cantón
- **GIVEN** un almacén de Cevallos con la entrega propia gratis en Cevallos y a $2,50 en toda Tungurahua
- **WHEN** un comprador de Cevallos y otro de Ambato eligen su envío
- **THEN** al de Cevallos se le ofrece gratis y al de Ambato por $2,50

#### Scenario: Fuera de la cobertura
- **WHEN** un comprador de Quito elige el envío de ese almacén
- **THEN** la entrega propia no se ofrece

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

### Requirement: Datos de contacto y servicio de las operadoras
Una operadora de courier SHALL guardarse con un servicio elegido de una lista (u «Otro» escrito) y con el teléfono fijo o el celular. Los teléfonos SHALL tener formato de Ecuador: fijo `0X XXX XXXX`, celular y WhatsApp `09X XXX XXXX`. El servidor SHALL rechazar datos que no cumplan.

#### Scenario: Operadora sin teléfono
- **WHEN** el superadministrador guarda una operadora de courier sin fijo ni celular
- **THEN** el guardado se rechaza con «Escribe el teléfono fijo o el celular de la operadora.»

### Requirement: Envíos del superadministrador
Las tarifas SHALL editarse con contadores numéricos y la entrega con una lista que incluye «Otro». La calculadora del superadministrador SHALL calcular solo por peso, con origen en un cantón de Tungurahua, sin consultar productos. El superadministrador no SHALL ver la pestaña «Entrega propia». Las operadoras y las cooperativas SHALL poder buscarse por nombre.

#### Scenario: Calculadora del superadministrador
- **WHEN** el superadministrador abre la calculadora
- **THEN** la provincia de origen es Tungurahua, elige solo el cantón y calcula con el peso del paquete
