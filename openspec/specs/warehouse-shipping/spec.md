# Envíos por almacén

## Purpose
Definir cómo cada almacén gestiona sus transportistas y tarifas, cómo se calcula el envío por distancia y peso, y cómo se cobra por taller en el checkout (ECOMM-118).

## Requirements

### Requirement: Transportistas y tarifas de cada almacén
Cada almacén SHALL gestionar sus transportistas con sus datos de contacto y tarifas por zona: precio base hasta un peso incluido, valor por kg adicional y tiempo de entrega. El marketplace SHALL tener una lista base de transportistas del Ecuador con tarifas referenciales, que edita el superadministrador y que cada almacén puede copiar y ajustar. Un almacén sin transportistas propios SHALL usar la lista base.

#### Scenario: Copiar desde la lista base
- **WHEN** un almacén agrega Servientrega desde la lista base y cambia su precio nacional
- **THEN** el checkout usa su precio, y la lista base no cambia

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
