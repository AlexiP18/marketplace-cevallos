## MODIFIED Requirements

### Requirement: Versión nueva de la tienda durante una compra
Si el comprador usa una página abierta antes de un despliegue y una acción de servidor ya no existe, la tienda SHALL avisarlo en un modal que pida recargar y repetir la acción, en lugar de mostrar el error técnico o una alerta del navegador. La página SHALL recargarse al pulsar «Recargar página». Si el error persiste tras la recarga, la tienda MUST NOT recargar en bucle.

#### Scenario: Guardar una dirección tras un despliegue
- **GIVEN** la página de direcciones abierta antes de un despliegue
- **WHEN** el comprador pulsa «Guardar dirección»
- **THEN** ve el modal de que la tienda se actualizó y, al pulsar «Recargar página», la página se recarga y puede guardar la dirección

#### Scenario: Error que persiste
- **GIVEN** que la página se recargó por una versión nueva hace menos de 30 segundos
- **WHEN** vuelve a fallar una acción de servidor
- **THEN** se muestra el error y no se recarga otra vez
