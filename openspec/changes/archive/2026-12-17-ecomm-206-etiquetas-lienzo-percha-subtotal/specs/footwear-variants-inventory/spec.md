## ADDED Requirements

### Requirement: Tabla de combinaciones con encabezado y subtotal fijos
En «Gestionar variantes», la tabla de combinaciones SHALL desplazarse dentro de su marco con el encabezado de tallas fijo arriba y la fila «Subtotal por talla» fija abajo, para ver los subtotales de cada talla mientras se recorren las filas. El filtro de color SHALL mostrar la muestra de cada color junto a su nombre. Una talla sin variante no SHALL mostrar texto debajo de su celda, y los pares sin ubicar SHALL indicarse en una sola línea.

#### Scenario: Tabla con muchas combinaciones
- **GIVEN** una tabla de 40 combinaciones que no cabe en la pantalla
- **WHEN** el almacenista la desplaza hacia abajo
- **THEN** el encabezado de tallas y la fila «Subtotal por talla» siguen a la vista, con los subtotales de cada talla
