## ADDED Requirements

### Requirement: Cabecera del pedido con datos clave
El detalle de un pedido en «Mis pedidos» SHALL mostrar en su cabecera el código, la fecha y hora en que se hizo, el avance general y el de cada taller. SHALL incluir también el total, los pares, los talleres y el envío.

#### Scenario: Pedido de dos talleres
- **WHEN** el comprador abre un pedido con pares de dos talleres
- **THEN** la cabecera muestra el código, la fecha y la hora, el estado general, una tarjeta de avance por taller, el total, los pares, los dos talleres y el envío

### Requirement: Contadores de pago por taller
Cada contador del plazo de pago SHALL mostrar el nombre del taller junto al código de su pedido. El contador flotante SHALL mostrar un temporizador por plazo, con los talleres que vencen a la vez. Si un taller dio más tiempo, su temporizador SHALL ir aparte.

#### Scenario: Un taller dio más tiempo
- **GIVEN** un carrito de Wonderland y Calzado Rossy, y Wonderland extendió su plazo una hora
- **WHEN** el comprador mira el contador flotante
- **THEN** ve dos temporizadores: el de Calzado Rossy y el de Wonderland, con una hora más
