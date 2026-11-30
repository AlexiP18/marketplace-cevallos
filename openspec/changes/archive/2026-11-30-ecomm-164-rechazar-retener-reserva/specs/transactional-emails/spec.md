## ADDED Requirements

### Requirement: Aviso de comprobante rechazado con la reserva vigente
Cuando el taller rechaza un comprobante y retiene la reserva, el comprador SHALL recibir un correo con el taller, el código del pedido, el motivo, el plazo de la reserva y un enlace a su pedido para enviar otro comprobante.

#### Scenario: Referencia ilegible
- **WHEN** Wonderland rechaza con la reserva retenida el comprobante del pedido AGG-1 por «La referencia no se lee»
- **THEN** el comprador recibe «Envía otro comprobante para tu pedido AGG-1», con el motivo, el plazo y el enlace al pedido
