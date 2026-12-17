## ADDED Requirements

### Requirement: Aviso de trabajo pendiente solo en el almacén
El modal de entrada «Tienes pedidos pendientes en tu almacén» SHALL mostrarse solo en el dashboard de un almacén. SHALL NOT mostrarse al superadministrador ni en el canal principal, y SHALL NOT consultarse antes de que carguen los permisos del canal activo.

#### Scenario: Superadministrador
- **GIVEN** pedidos pagados pendientes en varios talleres
- **WHEN** el superadministrador inicia sesión en el canal principal
- **THEN** no se abre el modal de pedidos pendientes

#### Scenario: Almacenista
- **GIVEN** un pedido pagado pendiente en su taller
- **WHEN** el almacenista inicia sesión
- **THEN** se abre el modal de pedidos pendientes una vez en esa sesión
