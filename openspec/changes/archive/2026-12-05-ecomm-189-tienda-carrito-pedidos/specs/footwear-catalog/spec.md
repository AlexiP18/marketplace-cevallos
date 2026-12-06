## ADDED Requirements

### Requirement: Catálogo público con existencias registradas
El catálogo público SHALL mostrar solo variantes a las que el almacén ya les registró existencias alguna vez, es decir, con al menos un movimiento de stock. Un producto sin variantes con movimientos SHALL NOT aparecer. Un producto agotado, con movimientos y sin pares disponibles, SHALL seguir visible.

#### Scenario: Producto recién creado
- **GIVEN** un producto con variantes y sin ningún ingreso de existencias
- **WHEN** un comprador abre la portada o busca su nombre
- **THEN** el producto no aparece

#### Scenario: Producto agotado
- **GIVEN** un producto cuyo último par se vendió
- **WHEN** un comprador abre la portada
- **THEN** el producto aparece como agotado
