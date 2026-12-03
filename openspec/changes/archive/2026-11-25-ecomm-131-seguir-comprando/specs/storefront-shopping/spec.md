## ADDED Requirements

### Requirement: Seguir comprando mientras el taller revisa el pago
Cuando cada parte vigente de un pedido reservado está pagada o tiene su comprobante enviado o aprobado, el pedido SHALL dejar de ser el carrito y SHALL quedar en «Mis pedidos», donde su dueño SHALL poder pagar o reenviar un comprobante rechazado. Mientras falte pagar alguna parte, la tienda SHALL explicar que primero se termina el pago, en lugar del error de Vendure.

#### Scenario: Comprobante enviado
- **GIVEN** un pedido reservado de Wonderland, sin pagar
- **WHEN** el comprador envía el comprobante de la transferencia
- **THEN** la tienda lo lleva a su pedido en «Mis pedidos» con «Recibimos tu pago» y «Seguir comprando»
- **AND** al agregar otro zapato, se abre un carrito nuevo

#### Scenario: Falta pagar un taller
- **GIVEN** un pedido con Wonderland y Calzado GUSMAR, con el comprobante de Wonderland enviado
- **WHEN** el comprador intenta agregar otro producto
- **THEN** la tienda le pide terminar el pago en «Finalizar compra» y el pedido no cambia

#### Scenario: Comprobante rechazado
- **GIVEN** un pedido liberado del carrito cuyo comprobante el taller rechazó, con la reserva vigente
- **WHEN** el comprador abre el pedido en «Mis pedidos»
- **THEN** ve el comprobante rechazado y puede enviar otro

#### Scenario: Pedido ajeno
- **WHEN** alguien pide las instrucciones de pago o envía un comprobante con el código de un pedido de otro cliente
- **THEN** la operación se rechaza con el mismo error que para un código inexistente
