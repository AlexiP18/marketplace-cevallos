## ADDED Requirements

### Requirement: Aviso en vivo solo de compras activas
El modal de avisos del almacén SHALL listar solo compras activas: «Nueva compra» y «Comprobante por revisar» mientras el pedido espera el pago, y «Pago confirmado» hasta que se despacha. No SHALL listar pedidos despachados, entregados ni cancelados; Notificaciones SHALL conservar el historial.

#### Scenario: Pedido ya despachado
- **GIVEN** un aviso «Nueva compra» sin leer de un pedido que ya se despachó
- **WHEN** el almacenista entra al dashboard
- **THEN** el modal no lo muestra y el aviso sigue en Notificaciones

### Requirement: Productos en las tarjetas de Pagos y despacho
Cada tarjeta de pedido de Pagos y despacho SHALL mostrar los productos de la compra con su cantidad (hasta tres y cuántos más hay).

#### Scenario: Pedido con cuatro productos
- **WHEN** el despachador ve un pedido con cuatro productos
- **THEN** la tarjeta muestra los tres primeros con su cantidad y «y 1 producto(s) más»
