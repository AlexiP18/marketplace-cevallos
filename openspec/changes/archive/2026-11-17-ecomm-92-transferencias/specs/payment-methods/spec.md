## ADDED Requirements

### Requirement: Transferencia bancaria guiada en la compra al detal
El paso de pago SHALL nombrar la transferencia bancaria junto a billetera digital y PayPal. Tras reservar, por cada taller con cuenta, la tienda SHALL mostrar los pasos: transferir el importe exacto, usar el código del pedido como referencia y adjuntar el comprobante antes del vencimiento. También SHALL mostrar los datos de la cuenta, con botones para copiar el número, la identificación del titular, el importe y el código.

#### Scenario: Transferir a un taller
- **GIVEN** un pedido reservado de $71,50 con Nike, que tiene cuenta de ahorros en el Banco de la Producción
- **WHEN** el comprador elige pagar a cada taller y reserva
- **THEN** ve «Transferencia bancaria» con los pasos, el código del pedido, el plazo de la reserva y los datos de la cuenta con botones para copiarlos

#### Scenario: Plazo desconocido
- **GIVEN** que el resultado de la reserva ya no está disponible
- **WHEN** el comprador abre las instrucciones de pago
- **THEN** el paso pide adjuntar el comprobante sin mostrar una fecha

### Requirement: Entidad financiera del comprobante
Al adjuntar el comprobante, la entidad financiera SHALL sugerir las instituciones activas del marketplace y admitir otra escrita. La Shop API SHALL exponerlas sin sesión, solo con sus nombres, sin espacios de relleno ni repetidos.

#### Scenario: Sugerencias de entidad
- **WHEN** el comprador adjunta un comprobante y escribe en «Entidad financiera»
- **THEN** ve las instituciones activas como sugerencias y puede escribir otra si no está
