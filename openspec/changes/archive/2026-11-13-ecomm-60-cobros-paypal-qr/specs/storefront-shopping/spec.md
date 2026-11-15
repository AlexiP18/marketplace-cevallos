## MODIFIED Requirements

### Requirement: Carrito multi taller y comprobante del comprador
El carrito SHALL agrupar líneas por taller y mostrar vigencia de reservas usando vencimiento del servidor. Tras reservar, el checkout SHALL mostrar para cada taller su importe exacto, sus códigos QR de billeteras digitales y sus datos de transferencia. El comprador SHALL subir un comprobante por taller con el importe de ese taller. Cada comprobante SHALL guardarse de forma privada solo para pedidos propios pendientes y nunca aprobar el pago por su carga.

#### Scenario: Comprobante ajeno o archivo inválido
- **WHEN** se adjunta un archivo inválido o se intenta acceder al pedido de otra sesión
- **THEN** el servidor rechaza la operación sin modificar el pago ni registrar el archivo

#### Scenario: Carrito con dos talleres
- **WHEN** el comprador reserva un carrito con productos de dos talleres y elige pagar por QR o transferencia
- **THEN** ve el QR y el importe de cada taller y cada comprobante queda pendiente solo en el pedido de su taller
