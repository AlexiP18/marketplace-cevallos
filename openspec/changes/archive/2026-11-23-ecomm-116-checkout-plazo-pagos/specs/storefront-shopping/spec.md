## ADDED Requirements

### Requirement: Plazo de pago visible y medios de pago separados
En «Revisar y confirmar pedido», el checkout SHALL avisar que hay como máximo 45 minutos para pagar, subir el comprobante y acordar la entrega con el almacenista. Mientras haya una reserva pendiente, un contador flotante SHALL mostrar el tiempo restante según el vencimiento del servidor. Los medios de pago de cada taller SHALL mostrarse en bloques separados, y los botones de PayPal no SHALL superponerse al encabezado.

#### Scenario: Llegar a la revisión
- **WHEN** el comprador llega a «Revisar y confirmar pedido»
- **THEN** ve el aviso del plazo de 45 minutos y lo que debe completar en ese tiempo

#### Scenario: Reservar
- **WHEN** el comprador confirma y se reservan sus pares
- **THEN** aparece un contador flotante con el tiempo restante, que sigue a la vista al desplazarse

#### Scenario: Taller con PayPal y transferencia
- **GIVEN** un taller que ofrece PayPal y transferencia, pero no billetera
- **WHEN** el comprador ve cómo pagarle
- **THEN** ve dos bloques numerados separados por «o», y los botones de PayPal quedan bajo el encabezado al desplazarse
