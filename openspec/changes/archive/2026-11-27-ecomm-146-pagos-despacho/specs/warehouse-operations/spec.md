## MODIFIED Requirements

### Requirement: Validación de comprobantes RF-07
El despachador o administrador SHALL adjuntar un comprobante JPG, PNG o PDF de hasta 512 KB, con referencia, institución e importe exacto del pedido. El archivo SHALL guardarse en la base de datos con acceso por canal, sin URL pública. Aprobar SHALL registrar un pago manual confirmado y comprometer la reserva. El motivo de rechazo SHALL pedirse solo al elegir «Rechazar y liberar reserva», con confirmación.

#### Scenario: Aprobación y liberación de reservas
- **WHEN** se intenta registrar, aprobar o rechazar un pago del almacén
- **THEN** La mutación nativa addManualPaymentToOrder SHALL rechazarse por API para impedir omitir el comprobante, incluso si se utiliza un alias o el nombre de una pasarela. Las llamadas internas que distribuyen un pago verificado entre subórdenes SHALL conservarse. Aprobar el pago no SHALL descontar físicamente el mismo par antes del fulfillment; la salida física única se registra al despachar conforme RF-09. El rechazo SHALL exigir motivo y cancelar el pedido para liberar sus reservas. El registro SHALL conservar usuario y fecha de la decisión.

#### Scenario: Rechazo de comprobante
- **GIVEN** un comprobante pendiente en el canal del almacén
- **WHEN** el despachador pulsa «Rechazar y liberar reserva», escribe el motivo y confirma
- **THEN** el pedido se cancela, se libera la reserva mediante Vendure y se conserva el comprobante y la decisión

#### Scenario: Revisión sin rechazar
- **WHEN** el despachador abre un comprobante por revisar
- **THEN** ve «Aprobar pago» y «Rechazar y liberar reserva», sin el campo del motivo hasta elegir rechazar

### Requirement: Despacho y nota de entrega RF-09
El despacho SHALL tener transportista, guía, costo, peso, valor del paquete y guías de remisión y de envío y factura adjuntas, que SHALL poder enviarse al comprador. «Por despachar» SHALL mostrar primero los pedidos alistados, en el orden en que se terminaron, con «Listo». El servidor SHALL exigir pago confirmado y todos los pares escaneados. Al despachar SHALL avisarse el éxito. El dashboard SHALL generar una nota PDF de entrega.

#### Scenario: Despacho incompleto
- **GIVEN** un pedido pagado con pares sin validar
- **WHEN** se intenta confirmar el despacho
- **THEN** se rechaza la operación sin crear un fulfillment

#### Scenario: Nota de entrega de un pedido despachado
- **GIVEN** un pedido en Shipped con transportista y guía
- **WHEN** el despachador descarga la nota de entrega
- **THEN** el PDF muestra el cliente, la dirección, el pedido, la tabla de pares con el total, el transportista, la guía y las líneas «Entregado por» y «Recibí conforme (nombre y cédula)»

#### Scenario: Documentos al cliente
- **GIVEN** un pedido pagado con su guía de remisión, la guía de envío del transportista y la factura en XML adjuntas
- **WHEN** el despachador confirma el despacho con «Enviar al cliente»
- **THEN** el comprador recibe un correo con los tres documentos adjuntos, y la ficha registra cuándo se envió

#### Scenario: Orden de «Por despachar»
- **GIVEN** el pedido A alistado a las 11:00, el pedido B alistado a las 12:00 y el pedido C con 1 de 3 pares
- **WHEN** el despachador abre «Por despachar»
- **THEN** ve A y B con el chip «Listo», en ese orden, y después C con «Alistando 1/3»

#### Scenario: Despacho confirmado
- **WHEN** el despachador confirma el despacho del pedido X
- **THEN** ve «Pedido X despachado correctamente» y el pedido queda abierto en «Despachados»
