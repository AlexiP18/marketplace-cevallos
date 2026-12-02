## MODIFIED Requirements

### Requirement: Reporte del cliente al rechazar un pago
Después de «Rechazar y liberar reserva», el administrador del taller SHALL poder reportar al cliente; el despachador y el superadministrador no SHALL hacerlo. El reporte SHALL registrar un strike y abrir un caso con la evidencia del comprobante y el total del pedido. Sin un comprobante rechazado, o con un strike vigente del mismo taller a ese cliente, el servidor SHALL rechazar el reporte.

#### Scenario: Comprobante adulterado
- **WHEN** el administrador del taller rechaza un comprobante, libera la reserva y reporta al cliente
- **THEN** el cliente recibe un strike y el GAD Cevallos ve el caso con la imagen del comprobante

#### Scenario: Segundo reporte del mismo taller
- **GIVEN** un cliente con un strike vigente del taller A
- **WHEN** el taller A intenta reportarlo por otro pedido
- **THEN** el servidor lo rechaza hasta que ese strike se anule o se resuelva

#### Scenario: Despachador
- **WHEN** el despachador rechaza un comprobante y libera la reserva
- **THEN** no ve el modal de reporte y el servidor rechaza el reporte
