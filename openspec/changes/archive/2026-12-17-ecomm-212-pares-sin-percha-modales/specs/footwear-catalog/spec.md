## ADDED Requirements

### Requirement: «Gestionar variantes» con muchas variantes
«Gestionar variantes» SHALL leer las variantes de la tabla, con su SKU, sus opciones y su stock en el canal, en una sola consulta, sin importar cuántas tenga el producto.

#### Scenario: Producto con 675 variantes
- **GIVEN** un producto con 675 variantes
- **WHEN** el almacenista abre «Gestionar variantes»
- **THEN** la tabla se arma con una sola consulta de variantes y muestra las 675 con su stock
