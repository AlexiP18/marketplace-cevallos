## MODIFIED Requirements

### Requirement: Despacho y nota de entrega RF-09
El despachador SHALL registrar transportista y guía. El servidor SHALL exigir pago confirmado completo y todos los pares escaneados antes de crear el fulfillment y pasarlo a Shipped. Vendure SHALL registrar la salida de existencias en el kardex. El dashboard SHALL generar una nota PDF con cliente, dirección, pedido, variantes, cantidades, importes con su total, transportista, guía y espacio para la firma de recepción.

#### Scenario: Despacho incompleto
- **GIVEN** un pedido pagado con pares sin validar
- **WHEN** se intenta confirmar el despacho
- **THEN** se rechaza la operación sin crear un fulfillment

#### Scenario: Nota de entrega de un pedido despachado
- **GIVEN** un pedido en Shipped con transportista y guía
- **WHEN** el despachador descarga la nota de entrega
- **THEN** el PDF muestra el cliente, la dirección, el pedido, la tabla de pares con el total, el transportista, la guía y las líneas «Entregado por» y «Recibí conforme (nombre y cédula)»
