## ADDED Requirements

### Requirement: Medios de pago del taller en el checkout
El checkout SHALL ofrecer como medios de pago la transferencia bancaria, la billetera digital y el PayPal del taller, y SHALL permitir elegir solo los que aceptan todos los talleres del carrito. No SHALL listar métodos de Vendure como «Standard Payment». Los textos SHALL hablar de pagar «a cada taller» solo cuando el carrito tiene productos de talleres distintos.

#### Scenario: Un solo taller
- **GIVEN** un carrito con productos de un solo taller que acepta solo transferencia
- **WHEN** el comprador llega a «Medio de pago»
- **THEN** puede elegir «Transferencia bancaria»; billetera y PayPal aparecen deshabilitadas con el motivo; no ve «Standard Payment» ni el texto «Pagar a cada taller»

### Requirement: Revisión del envío y paso Pago
La revisión SHALL detallar el transportista, el servicio, el plazo y el precio elegidos para cada taller. Tras reservar, un paso «Pago» SHALL mostrar los datos del medio elegido de cada taller y un botón de WhatsApp para coordinar el pago y la entrega con ese taller.

#### Scenario: Revisar el envío
- **GIVEN** un comprador que eligió Servientrega para su taller en el paso 2
- **WHEN** llega a la revisión
- **THEN** la tarjeta de envío muestra el taller, «Servientrega», el servicio, el plazo, el precio y el destino

#### Scenario: Pagar después de reservar
- **WHEN** el comprador pulsa «Reservar y pagar a Taller Artesanal El Colibrí»
- **THEN** el checkout pasa al paso «Pago» con los datos de la transferencia, el comprobante y el botón «Coordinar por WhatsApp», que abre WhatsApp con el código del pedido y el importe

### Requirement: Contador de la reserva en toda la tienda
Mientras haya una reserva pendiente, el contador del plazo de pago SHALL verse en toda la tienda y SHALL enlazar al paso «Pago». SHALL poder minimizarse a un círculo cuyo borde marca el tiempo restante.

#### Scenario: Navegar durante la reserva
- **GIVEN** una reserva pendiente
- **WHEN** el comprador minimiza el contador y abre la página de un taller
- **THEN** ve un círculo con el tiempo restante y su borde se vacía; al abrirlo, «Ir a pagar» lo lleva al paso «Pago» del checkout
