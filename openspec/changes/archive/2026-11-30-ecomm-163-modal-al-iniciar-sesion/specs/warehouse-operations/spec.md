## MODIFIED Requirements

### Requirement: Aviso en vivo solo de compras activas
El modal de avisos del almacén SHALL listar solo compras activas: «Nueva compra» y «Comprobante por revisar» mientras el pedido espera el pago, y «Pago confirmado» hasta que se despacha. No SHALL listar pedidos despachados, entregados ni cancelados; Notificaciones SHALL conservar el historial. Al entrar al dashboard, el modal SHALL abrirse una vez por inicio de sesión con todos los avisos activos sin leer.

#### Scenario: Pedido ya despachado
- **GIVEN** un aviso «Nueva compra» sin leer de un pedido que ya se despachó
- **WHEN** el almacenista entra al dashboard
- **THEN** el modal no lo muestra y el aviso sigue en Notificaciones

#### Scenario: Volver a entrar en la misma pestaña
- **GIVEN** una compra que espera el pago y el almacenista que ya vio el modal
- **WHEN** cierra sesión y vuelve a entrar en la misma pestaña del navegador
- **THEN** el modal vuelve a abrirse con esa compra
