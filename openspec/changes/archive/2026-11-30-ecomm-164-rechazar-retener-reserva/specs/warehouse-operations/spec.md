## MODIFIED Requirements

### Requirement: Validación de comprobantes RF-07
El despachador o administrador SHALL adjuntar un comprobante JPG, PNG o PDF de hasta 512 KB, con referencia, institución e importe exacto del pedido. El archivo SHALL guardarse en la base de datos con acceso por canal, sin URL pública. Aprobar SHALL registrar un pago manual confirmado y comprometer la reserva. «Aprobar pago», «Rechazar y retener reserva» y «Rechazar y liberar reserva» SHALL ir juntos; el motivo SHALL pedirse solo al elegir un rechazo, con confirmación.

#### Scenario: Aprobación y liberación de reservas
- **WHEN** se intenta registrar, aprobar o rechazar un pago del almacén
- **THEN** La mutación nativa addManualPaymentToOrder SHALL rechazarse por API para impedir omitir el comprobante, incluso si se utiliza un alias o el nombre de una pasarela. Las llamadas internas que distribuyen un pago verificado entre subórdenes SHALL conservarse. Aprobar el pago no SHALL descontar físicamente el mismo par antes del fulfillment; la salida física única se registra al despachar conforme RF-09. El rechazo SHALL exigir motivo. Liberar la reserva SHALL cancelar el pedido. El registro SHALL conservar usuario y fecha de la decisión.

#### Scenario: Rechazo de comprobante
- **GIVEN** un comprobante pendiente en el canal del almacén
- **WHEN** el despachador pulsa «Rechazar y liberar reserva», escribe el motivo y confirma
- **THEN** el pedido se cancela, se libera la reserva mediante Vendure y se conserva el comprobante y la decisión

#### Scenario: Revisión sin rechazar
- **WHEN** el despachador abre un comprobante por revisar
- **THEN** ve «Aprobar pago», «Rechazar y retener reserva» y «Rechazar y liberar reserva», cada uno con lo que provoca, sin el campo del motivo hasta elegir un rechazo

## ADDED Requirements

### Requirement: Rechazo que retiene la reserva
«Rechazar y retener reserva» SHALL rechazar el comprobante con su motivo sin cancelar el pedido: los pares SHALL seguir reservados y el plazo no SHALL cambiar. El pedido SHALL aceptar un comprobante nuevo del comprador o del taller, y ese comprobante SHALL volver a avisar al almacén.

#### Scenario: Referencia ilegible
- **GIVEN** un comprobante pendiente con la referencia ilegible y la reserva hasta las 18:00
- **WHEN** el despachador lo rechaza con «Rechazar y retener reserva» y el motivo «La referencia no se lee»
- **THEN** el pedido sigue esperando el pago con sus pares hasta las 18:00 y figura como «Rechazado · esperando otro comprobante»
