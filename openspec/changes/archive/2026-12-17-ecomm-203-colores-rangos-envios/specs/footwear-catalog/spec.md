## ADDED Requirements

### Requirement: Colores de la paleta del taller en las variantes
El color de una variante SHALL admitir cualquier nombre de la paleta del taller, de hasta 60 caracteres, con un máximo de 3 colores por variante. No SHALL limitarse a una lista fija de colores.

#### Scenario: Color propio del taller
- **WHEN** el almacén crea variantes de una combinación con el color «Aqua Marina» de su paleta
- **THEN** las variantes se crean sin error de validación

### Requirement: Tono copiable y rangos por combinación
Cada color de una combinación SHALL tener un botón para copiar su tono. Cada combinación SHALL poder limitarse a algunos rangos de talla del producto; sin rangos marcados, se fabrica en todos.

#### Scenario: Combinación solo en un rango
- **WHEN** el almacén marca solo el rango «Pequeño» en una combinación
- **THEN** «Gestionar variantes» no ofrece las tallas de los demás rangos para esa combinación
