## MODIFIED Requirements

### Requirement: Avance del pedido en vivo
El detalle de un pedido SHALL mostrar junto a su código el avance del taller: Pendiente de pago, Pago en revisión, Pago aprobado, Alistamiento, Despachado, Entregado o Cancelado; con varios talleres, el de cada uno y en general el del más atrasado. SHALL actualizarse sin recargar, y los avisos de pago SHALL hablar de «el taller» si es uno solo. Un comprobante rechazado SHALL avisarse en un modal con el motivo y las opciones del comprador.

#### Scenario: El taller empieza a alistar
- **GIVEN** un comprador con su pedido abierto en «Mis pedidos» y el pago aprobado
- **WHEN** el taller escanea el primer par en Alistamiento
- **THEN** en pocos segundos el distintivo pasa a «Alistamiento» con los pares alistados, sin recargar

#### Scenario: Un solo taller
- **WHEN** el taller de un pedido de un solo taller aprueba el pago
- **THEN** el aviso dice «El taller confirmó tu pago», no «Cada taller»

#### Scenario: Comprobante rechazado con el pedido abierto
- **GIVEN** un comprador con su pedido abierto en «Mis pedidos» y el comprobante en revisión
- **WHEN** el taller lo rechaza con el motivo «El monto no coincide»
- **THEN** en pocos segundos se abre un modal con ese motivo, «Volver a comprar» y los contactos que el taller publica; no se repite en la siguiente visita, pero el detalle conserva «Ver motivo y opciones»

#### Scenario: Volver a comprar
- **WHEN** el comprador pulsa «Volver a comprar» en el modal
- **THEN** los mismos pares de ese taller se agregan al carrito con las reglas de stock de la tienda y se abre el carrito
