## MODIFIED Requirements

### Requirement: Contador de la reserva arriba en Pagos y despacho
En la revisión de pagos de Pagos y despacho, el tiempo, el cliente y el comprobante SHALL ir en las pestañas «Tiempo», «Cliente» y «Comprobante». «Tiempo» SHALL ir primero, con el contador de la reserva seguido de «Extender el plazo de pago», y SHALL elegirse por defecto en un pedido por pagar. El contador SHALL mostrar el tiempo que queda, la hora de vencimiento, una barra de avance y la urgencia con texto y color. Las decisiones de revisión SHALL seguir visibles bajo las pestañas.

#### Scenario: Pedido por pagar
- **WHEN** el despachador abre un pedido pendiente de pago
- **THEN** ve la pestaña «Tiempo» con el contador y «Extender el plazo de pago», y las pestañas «Cliente» y «Comprobante» a su lado

#### Scenario: Revisar el comprobante
- **GIVEN** un pedido con el comprobante por revisar
- **WHEN** el despachador elige la pestaña «Comprobante»
- **THEN** ve los datos y la imagen del comprobante, y debajo «Aprobar pago» y los dos rechazos
