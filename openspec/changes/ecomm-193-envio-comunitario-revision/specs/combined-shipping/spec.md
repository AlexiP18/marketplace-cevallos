## MODIFIED Requirements

### Requirement: Coordinación y notificaciones
Cada envío comunitario SHALL avisar a los talleres participantes en «Notificaciones», con la cantidad de no leídas en la campana del dashboard. El aviso inicial SHALL indicar a cada taller que entrega sus pares con su factura en «Pagos y despacho», y al almacén de turno que adjunta las guías y su factura en «Pagos y despacho → Envío comunitario». Los participantes SHALL poder escribirse. El detalle del envío SHALL mostrar el estado del pedido de cada taller y SHALL señalar al almacén de turno sin pares. Cada taller SHALL registrar en «Pagos y despacho» que entregó sus pares al almacén de turno, y solo el almacén de turno SHALL confirmar el despacho del envío. Si el pedido se cancela, el envío SHALL quedar cancelado y avisado.

#### Scenario: Despacho
- **WHEN** el almacén de turno confirma el despacho con la guía del transportista
- **THEN** el envío queda despachado y los demás talleres reciben el aviso

#### Scenario: Taller que no consolida
- **WHEN** un participante que no consolida intenta confirmar el despacho del envío
- **THEN** el sistema lo rechaza

#### Scenario: Detalle con un pedido cancelado
- **GIVEN** un envío comunitario que consolida Rossy sin pares, con Wonderland pagado y el pedido de GUSMAR cancelado
- **WHEN** Wonderland abre el detalle del envío en «Notificaciones»
- **THEN** ve a Rossy como «Consolida (sin pares)», a Wonderland con «Pago confirmado» y a GUSMAR con «Cancelado», sin entrega pendiente

### Requirement: Entrega al almacén de turno
En un envío comunitario pendiente, cada taller con pares en el pedido SHALL entregarlos al almacén de turno. Para registrar la entrega, el pedido del taller SHALL tener el pago confirmado, todos los pares escaneados y su factura electrónica adjunta. Su pedido SHALL quedar «Entregado al turno», en Pago confirmado. Si el almacén de turno tiene pares en el pedido, SHALL marcarlos «Listos para el envío» con las mismas condiciones, y las pantallas MUST NOT presentarlo como una entrega a sí mismo.

#### Scenario: Entrega con la factura
- **GIVEN** el pedido de GUSMAR en un envío comunitario, pagado, con sus 3 pares escaneados y su factura adjunta
- **WHEN** el almacenista de GUSMAR registra la entrega al almacén de turno
- **THEN** el pedido queda «Entregado al turno» y el almacén de turno recibe el aviso

#### Scenario: Sin factura
- **GIVEN** el pedido de GUSMAR alistado sin factura electrónica
- **WHEN** el almacenista intenta registrar la entrega
- **THEN** el sistema pide adjuntar la factura y no registra la entrega

#### Scenario: Pares del almacén de turno
- **GIVEN** Wonderland consolida un envío y tiene 2 pares pagados, escaneados y con su factura
- **WHEN** el almacenista de Wonderland pulsa «Marcar listo para el envío»
- **THEN** el pedido queda «Listo para el envío» y la sección «Envío comunitario» ya no pide su entrega
