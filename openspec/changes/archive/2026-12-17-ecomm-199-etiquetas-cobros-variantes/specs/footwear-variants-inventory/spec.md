## ADDED Requirements

### Requirement: Elegir las combinaciones antes de crear variantes
En un producto sin variantes, «Gestionar variantes» SHALL preguntar primero si se manejan todas las combinaciones de color, capellada y suela o solo algunas. La tabla SHALL mostrar las elegidas y las que ya tienen variantes. Desde la tabla SHALL poder crearse, con confirmación, las variantes que faltan sin stock.

#### Scenario: Solo un color
- **WHEN** el administrador elige un color, una capellada y una suela y continúa
- **THEN** la tabla tiene una sola fila y todavía no se ha creado ninguna variante

#### Scenario: Producto con variantes
- **WHEN** el administrador vuelve a un producto con variantes
- **THEN** ve la tabla con sus combinaciones y puede abrir «Elegir combinaciones»
