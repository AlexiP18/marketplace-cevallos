## ADDED Requirements

### Requirement: Contador de la reserva arriba en Pagos y despacho
En Pagos y despacho, el contador de la reserva SHALL ir arriba del pedido, seguido de «Extender el plazo de pago». SHALL mostrar el tiempo que queda, la hora de vencimiento, una barra de avance y la urgencia con texto y color.

#### Scenario: Pedido por pagar
- **WHEN** el despachador abre un pedido pendiente de pago
- **THEN** ve primero el contador, luego «Extender el plazo de pago» y después los datos del cliente y del comprobante

### Requirement: Tiempo rápido desde el contador
Los botones +10 min, +30 min y +1 h del contador SHALL sumar ese tiempo al plazo actual de una reserva pendiente del canal, sin pasar de 72 horas desde ahora. Cada suma SHALL quedar en el historial de extensiones, sin correo al comprador; «Extender el plazo de pago» SHALL seguir avisando por correo.

#### Scenario: Sumar 10 minutos
- **GIVEN** una reserva pendiente que vence en 3 minutos
- **WHEN** el despachador pulsa +10 min
- **THEN** la reserva vence 13 minutos después, el contador lo muestra y el comprador no recibe correo

#### Scenario: Tope de 72 horas
- **GIVEN** una reserva que vence en 71 horas y 40 minutos
- **WHEN** el despachador pulsa +30 min
- **THEN** el servidor lo rechaza porque el plazo pasaría de 72 horas desde ahora
