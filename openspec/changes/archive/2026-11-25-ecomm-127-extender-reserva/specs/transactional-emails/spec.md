## ADDED Requirements

### Requirement: Aviso de plazo de pago extendido
Cuando el taller extiende el plazo de pago de un pedido, el comprador SHALL recibir un correo con el taller, el código del pedido, el nuevo plazo, el acuerdo registrado y un enlace para pagar.

#### Scenario: Extensión de 24 horas
- **WHEN** Taller Artesanal El Colibrí extiende 24 horas el plazo del pedido 2RTAGMWJCB38KLPL
- **THEN** el comprador recibe «Tienes más tiempo para pagar tu pedido 2RTAGMWJCB38KLPL», con la nueva hora límite y el acuerdo
