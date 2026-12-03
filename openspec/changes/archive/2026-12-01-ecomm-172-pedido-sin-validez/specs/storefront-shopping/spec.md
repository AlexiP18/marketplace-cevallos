## ADDED Requirements

### Requirement: Pedido de varios talleres según sus pagos
En una compra de varios talleres, solo SHALL despachar los talleres que confirmaron el pago. Si se cancelan los pedidos de todos, el pedido principal SHALL pasar a «Cancelado» con una nota pública. «Mis pedidos» SHALL mostrar el estado según los talleres y cuántos se cancelaron.

#### Scenario: Ningún taller confirmó el pago
- **GIVEN** un pedido de dos talleres con ambos comprobantes rechazados y la reserva liberada
- **WHEN** se cierra la compra
- **THEN** el pedido queda «Cancelado» y «Mis pedidos» indica que no tiene validez

#### Scenario: Un taller cancelado
- **GIVEN** un pedido de dos talleres, uno despachado y otro con el pago rechazado
- **WHEN** el cliente abre «Mis pedidos»
- **THEN** ve el estado «Enviado» y «1 de 2 talleres cancelados»
