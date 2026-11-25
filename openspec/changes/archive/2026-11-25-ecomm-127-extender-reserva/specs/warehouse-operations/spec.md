## ADDED Requirements

### Requirement: Extensión del plazo de pago por acuerdo
El administrador o despachador del almacén dueño de un pedido pendiente de pago SHALL poder extender el plazo de su reserva cuando lo acuerda con el comprador: de 1 a 72 horas desde ese momento, antes de que venza y con el acuerdo escrito. El sistema SHALL registrar quién, cuándo, desde qué plazo, hasta cuál y por qué, y SHALL reprogramar el vencimiento. Un pedido ya vencido o cancelado no SHALL reabrirse.

#### Scenario: Acuerdo antes de vencer
- **GIVEN** un pedido del taller pendiente de pago, con la reserva vigente
- **WHEN** el despachador elige 24 horas y escribe «Paga mañana por transferencia, acordado por WhatsApp»
- **THEN** la reserva vence 24 horas después, queda el registro de la extensión y el contador de la tienda muestra el nuevo plazo

#### Scenario: Reserva vencida u otro taller
- **WHEN** se intenta extender una reserva ya vencida, o la de un pedido de otro almacén
- **THEN** la operación se rechaza y la reserva no cambia
