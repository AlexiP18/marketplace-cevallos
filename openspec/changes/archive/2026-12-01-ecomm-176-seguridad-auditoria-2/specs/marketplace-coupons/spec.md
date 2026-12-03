## ADDED Requirements

### Requirement: Usos de los cupones en una consulta
La lista de cupones SHALL obtener los usos de todos sus cupones con una sola consulta agrupada por promoción, sin recorrer los pedidos por cada cupón.

#### Scenario: Superadministrador con muchos cupones
- **WHEN** el superadministrador abre la lista de cupones de todos los talleres
- **THEN** los usos se calculan con una consulta y cada cupón muestra los pedidos de su taller que lo aplicaron
