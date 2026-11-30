## MODIFIED Requirements

### Requirement: Detalle del pedido legible
El detalle de un pedido SHALL mostrar los productos sin desbordarse, agrupados por taller bajo un encabezado con su nombre. SHALL tener tarjetas con íconos para la dirección de envío, la de facturación y el envío, y el pago con su método y estado en el idioma de la tienda. El envío comunitario SHALL mostrarse como una sola fila con su costo total y su transportista, sin el reparto entre talleres; cada envío por separado, con su taller, su transportista y su costo.

#### Scenario: Pedido de dos talleres
- **WHEN** el comprador abre un pedido reservado de dos talleres que envían por separado
- **THEN** ve los productos de cada taller bajo su nombre, y el transportista y el costo del envío de cada taller

#### Scenario: Envío mixto
- **GIVEN** un pedido de Wonderland y GUSMAR en envío comunitario por $6,90 y Rossy por separado por $4,00
- **WHEN** el comprador abre el pedido
- **THEN** «Método de envío» muestra «Envío comunitario» por $6,90 con el taller de turno, y Rossy por $4,00
