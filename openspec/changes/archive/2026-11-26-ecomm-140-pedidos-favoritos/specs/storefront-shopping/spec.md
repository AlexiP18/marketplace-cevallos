## MODIFIED Requirements

### Requirement: Seguir comprando mientras el taller revisa el pago
Cuando cada parte vigente de un pedido reservado está pagada o tiene su comprobante enviado o aprobado, el pedido SHALL dejar de ser el carrito y SHALL quedar en «Mis pedidos», donde su dueño SHALL poder pagar o reenviar un comprobante rechazado. Con todo enviado, «Mis pedidos» SHALL mostrar solo el estado del pago de cada taller, sin medios de pago. Mientras falte pagar alguna parte, la tienda SHALL pedir terminar el pago, en lugar del error de Vendure.

#### Scenario: Comprobante enviado
- **GIVEN** un pedido reservado de Wonderland, sin pagar
- **WHEN** el comprador envía el comprobante de la transferencia
- **THEN** la tienda lo lleva a su pedido en «Mis pedidos» con «Tu pago está en revisión» y «Seguir comprando», sin «Completa tu pago»
- **AND** al agregar otro zapato, se abre un carrito nuevo

#### Scenario: Falta pagar un taller
- **GIVEN** un pedido con Wonderland y Calzado GUSMAR, con el comprobante de Wonderland enviado
- **WHEN** el comprador intenta agregar otro producto
- **THEN** la tienda le pide terminar el pago en «Finalizar compra» y el pedido no cambia

#### Scenario: Comprobante rechazado
- **GIVEN** un pedido liberado del carrito cuyo comprobante el taller rechazó, con la reserva vigente
- **WHEN** el comprador abre el pedido en «Mis pedidos»
- **THEN** ve el comprobante rechazado y puede enviar otro

#### Scenario: Pago aprobado
- **WHEN** cada taller aprobó el comprobante y el comprador abre el pedido
- **THEN** ve «Pago confirmado», sin «La reserva no está vigente» ni «Recibimos tu pago»

#### Scenario: Pedido ajeno
- **WHEN** alguien pide las instrucciones de pago o envía un comprobante con el código de un pedido de otro cliente
- **THEN** la operación se rechaza con el mismo error que para un código inexistente

## ADDED Requirements

### Requirement: Favoritos con datos actuales
El panel de favoritos SHALL mostrar, consultados al abrirlo, la foto, el precio, el taller, si hay existencias y las tallas disponibles de cada calzado. Si la consulta falla, SHALL mostrar el nombre y la foto guardados.

#### Scenario: Favorito antiguo sin foto
- **WHEN** el comprador abre el panel con un favorito guardado sin foto
- **THEN** ve la foto actual del calzado, su precio, el taller y las tallas con stock

### Requirement: Detalle del pedido legible
El detalle de un pedido SHALL mostrar los productos sin desbordarse, con el taller de cada uno, y tarjetas con íconos para la dirección de envío, la de facturación, el transportista y el costo de cada taller, y el pago con su método y estado en el idioma de la tienda.

#### Scenario: Pedido de dos talleres
- **WHEN** el comprador abre un pedido reservado de dos talleres
- **THEN** ve el transportista y el costo del envío de cada taller
