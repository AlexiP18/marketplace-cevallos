## ADDED Requirements

### Requirement: Contacto con el comprador en la revisión de pagos
Cada tarjeta de «Revisión de pagos» SHALL llevar un chip de WhatsApp y uno de correo que abran un mensaje al comprador con el taller, el código, el total y el problema del pago. Sin un celular de Ecuador válido no SHALL mostrarse el de WhatsApp; sin correo, el de correo.

#### Scenario: Importe distinto
- **GIVEN** un comprobante de $20,00 para un pedido de $27,60
- **WHEN** el despachador pulsa «WhatsApp» en su tarjeta
- **THEN** se abre el chat del comprador con un mensaje que nombra el pedido y los dos importes

### Requirement: Motivo del rechazo en una lista
Al rechazar un comprobante, el motivo SHALL elegirse de una lista. Solo con «Otro» SHALL aparecer el campo para escribirlo, de 5 a 500 caracteres. Sin un motivo, no SHALL poder confirmarse. El comprador SHALL recibir el motivo elegido o escrito.

#### Scenario: Motivo de la lista
- **WHEN** el despachador elige «Rechazar y retener reserva» y el motivo «El comprobante no se lee bien o está incompleto»
- **THEN** puede confirmar sin escribir nada y el comprador recibe ese motivo

#### Scenario: Otro motivo
- **WHEN** elige «Otro»
- **THEN** aparece el campo y puede confirmar cuando escribe al menos 5 caracteres
