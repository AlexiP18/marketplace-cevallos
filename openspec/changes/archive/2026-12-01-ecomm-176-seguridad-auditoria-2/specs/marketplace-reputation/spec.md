## MODIFIED Requirements

### Requirement: Strikes de los clientes
Cada taller SHALL registrar strikes al cliente de un pedido suyo ya confirmado (no un carrito), con un motivo de la lista y una descripción. Un pedido SHALL admitir un solo strike vigente, y un taller SHALL tener como máximo un strike vigente por cliente, sea de un reporte o registrado a mano. El GAD Cevallos no SHALL registrar strikes a clientes. El cliente SHALL ver en Mi cuenta → Reputación sus strikes, el taller, el pedido y el motivo.

#### Scenario: Un strike por pedido
- **GIVEN** un pedido con un strike vigente
- **WHEN** el taller intenta registrar otro por el mismo pedido
- **THEN** el servidor lo rechaza

#### Scenario: Un strike vigente por cliente
- **GIVEN** un cliente con un strike vigente del taller A por un pedido
- **WHEN** el taller A intenta registrarle otro por un pedido distinto
- **THEN** el servidor lo rechaza hasta que el primero se anule o se resuelva

#### Scenario: Carrito
- **WHEN** un taller busca un pedido que todavía es un carrito
- **THEN** no lo encuentra para registrar un strike
