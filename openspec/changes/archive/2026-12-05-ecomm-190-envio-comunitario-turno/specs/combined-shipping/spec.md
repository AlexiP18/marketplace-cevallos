## MODIFIED Requirements

### Requirement: Coordinación y notificaciones
Cada envío comunitario SHALL avisar a los talleres participantes en «Notificaciones», con la cantidad de no leídas en la campana del dashboard. Los participantes SHALL poder escribirse. Cada taller SHALL registrar en «Pagos y despacho» que entregó sus pares al almacén de turno, y solo el almacén de turno SHALL confirmar el despacho del envío. Si el pedido se cancela, el envío SHALL quedar cancelado y avisado.

#### Scenario: Despacho
- **WHEN** el almacén de turno confirma el despacho con la guía del transportista
- **THEN** el envío queda despachado y los demás talleres reciben el aviso

#### Scenario: Taller que no consolida
- **WHEN** un participante que no consolida intenta confirmar el despacho del envío
- **THEN** el sistema lo rechaza

## ADDED Requirements

### Requirement: Entrega al almacén de turno
En un envío comunitario pendiente, cada taller con pares en el pedido SHALL entregarlos al almacén de turno, incluido el propio almacén de turno si tiene pares. Para registrar la entrega, el pedido del taller SHALL tener el pago confirmado, todos los pares escaneados y su factura electrónica adjunta. Su pedido SHALL quedar «Entregado al turno», en Pago confirmado.

#### Scenario: Entrega con la factura
- **GIVEN** el pedido de GUSMAR en un envío comunitario, pagado, con sus 3 pares escaneados y su factura adjunta
- **WHEN** el almacenista de GUSMAR registra la entrega al almacén de turno
- **THEN** el pedido queda «Entregado al turno» y el almacén de turno recibe el aviso

#### Scenario: Sin factura
- **GIVEN** el pedido de GUSMAR alistado sin factura electrónica
- **WHEN** el almacenista intenta registrar la entrega
- **THEN** el sistema pide adjuntar la factura y no registra la entrega

### Requirement: Pedido entregado al turno
Mientras el envío comunitario esté pendiente, el taller SHALL NOT despachar su pedido por separado y SHALL poder deshacer la entrega. Con la entrega registrada, su factura electrónica SHALL NOT quitarse.

#### Scenario: Despacho por separado
- **WHEN** el almacenista de GUSMAR intenta despachar su pedido del envío comunitario con su propia guía
- **THEN** el sistema lo rechaza e indica que se entrega al almacén de turno

### Requirement: Despacho del envío comunitario por el almacén de turno
«Pagos y despacho» del almacén de turno SHALL tener una sección «Envío comunitario» con los envíos que consolida, con el pago, el alistamiento, la factura y la entrega de cada taller. El almacén de turno SHALL adjuntar la guía de remisión, la guía de envío y su factura electrónica del envío, y confirmar el despacho con el número de guía.

#### Scenario: Sección del almacén de turno
- **GIVEN** un envío comunitario que consolida Wonderland
- **WHEN** el almacenista de Wonderland abre «Pagos y despacho»
- **THEN** la sección «Envío comunitario» muestra el envío con el estado de cada taller

### Requirement: Pedidos incluidos en el despacho del envío comunitario
Al confirmar, el servidor SHALL despachar a la vez, con el transportista y la guía del envío, el pedido de cada taller con pago confirmado. Un pedido cancelado SHALL quedar fuera. Un pedido que todavía espera el pago SHALL bloquear el despacho. Cada pedido incluido SHALL estar entregado al turno.

#### Scenario: Todos entregaron
- **GIVEN** un envío comunitario de Wonderland y GUSMAR, ambos con pago confirmado y entregados al turno, con las dos guías y la factura del turno adjuntas
- **WHEN** el almacén de turno confirma el despacho con la guía 123456
- **THEN** los pedidos de Wonderland y GUSMAR quedan Despachados con la guía 123456 y el envío queda despachado

#### Scenario: Un taller no entregó
- **GIVEN** un envío comunitario con GUSMAR pagado y sin entregar al turno
- **WHEN** el almacén de turno intenta confirmar el despacho
- **THEN** el sistema indica que falta la entrega de GUSMAR y no despacha ningún pedido

#### Scenario: Un taller canceló
- **GIVEN** un envío comunitario en el que el pedido de Wonderland se canceló y GUSMAR entregó al turno
- **WHEN** el almacén de turno confirma el despacho
- **THEN** solo el pedido de GUSMAR queda Despachado
