## MODIFIED Requirements

### Requirement: Pedidos incluidos en el despacho del envío comunitario
Al confirmar, el servidor SHALL despachar a la vez, con el transportista y la guía del envío, el pedido de cada taller con pago confirmado. Un pedido cancelado SHALL quedar fuera. Un pedido que todavía espera el pago SHALL bloquear el despacho. Cada pedido incluido SHALL estar entregado al turno. Solo los pedidos de los talleres participantes SHALL formar parte del envío; el pedido de un taller que envía aparte en el mismo pedido del comprador SHALL despacharse por separado.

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

#### Scenario: Envío mixto
- **GIVEN** un pedido con Wonderland y GUSMAR en el envío comunitario y Rossy, que envía aparte
- **WHEN** Rossy abre su pedido en Pagos y despacho
- **THEN** lo despacha por separado con sus tres documentos, y su pedido no aparece en el envío comunitario del almacén de turno
