## ADDED Requirements

### Requirement: Estado de los pedidos en una consulta
«Mis pedidos» SHALL obtener el estado según los talleres de todos los pedidos de la página con una sola consulta a la base de datos.

#### Scenario: Página de 10 pedidos
- **WHEN** el cliente abre «Mis pedidos» con 10 pedidos
- **THEN** los estados de los talleres se leen en una sola consulta
