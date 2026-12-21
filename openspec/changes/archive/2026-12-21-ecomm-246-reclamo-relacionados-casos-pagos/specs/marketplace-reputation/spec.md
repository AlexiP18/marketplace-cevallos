## ADDED Requirements

### Requirement: Pedido y comprobante en el caso
Un caso por decidir SHALL mostrar al GAD Cevallos la imagen o el PDF del comprobante con sus datos, los productos con foto, cantidad y precio, los importes y las fechas del pedido, el historial del cliente y del taller, y el otro caso del mismo pedido. En un pedido cancelado, las cantidades y el total SHALL ser los de la compra. Solo el superadministrador SHALL leer estos datos.

#### Scenario: Reclamo por un pago rechazado
- **GIVEN** un reclamo por un pedido cancelado de 1 par y $27,60
- **WHEN** el GAD Cevallos abre «Casos»
- **THEN** ve la imagen del comprobante, el producto con cantidad 1, el total de $27,60 y el motivo del rechazo

#### Scenario: Taller sin acceso
- **WHEN** un taller consulta el pedido o el comprobante de un caso
- **THEN** el servidor lo rechaza

#### Scenario: Pedido sin comprobante
- **GIVEN** un reclamo por un pedido sin comprobante
- **WHEN** el GAD Cevallos lo revisa
- **THEN** ve los productos y el aviso de que el cliente no envió un comprobante
