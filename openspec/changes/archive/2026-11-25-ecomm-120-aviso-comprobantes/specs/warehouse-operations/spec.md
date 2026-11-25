## ADDED Requirements

### Requirement: Aviso de comprobantes por revisar
Cuando un cliente envía el comprobante de la parte de un taller, el dashboard de ese almacén SHALL avisarlo en la campana de alertas a quienes pueden validar pagos (administrador o despachador), sin depender del correo. «Pagos y despacho» SHALL mostrar los pedidos con su estado en español y SHALL destacar primero los comprobantes pendientes de revisión.

#### Scenario: Comprobante recibido
- **GIVEN** un pedido del taller pendiente de pago
- **WHEN** el cliente envía su comprobante
- **THEN** en menos de un minuto el administrador o despachador del taller ve en la campana «1 comprobante de pago por revisar», con un botón que abre Pagos y despacho

#### Scenario: Encontrar el pedido
- **WHEN** el despachador abre Pagos y despacho, o el enlace del correo
- **THEN** el pedido con el comprobante aparece primero y resaltado como «Comprobante por revisar»; desde el correo queda seleccionado

#### Scenario: Otro taller o comprobante resuelto
- **WHEN** el comprobante es de otro almacén, o ya fue aprobado o rechazado
- **THEN** no cuenta en la alerta
