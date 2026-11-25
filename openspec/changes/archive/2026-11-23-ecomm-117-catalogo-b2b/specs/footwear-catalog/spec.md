## ADDED Requirements

### Requirement: Búsqueda con varias suelas
La búsqueda SHALL aceptar varias suelas en `SearchInput.footwear.suelas`, hasta 10, y devolver el calzado con una variante que tenga alguna de ellas, junto con las tallas y los demás atributos elegidos. Las tallas y las suelas SHALL evaluarse como grupos (alguna talla y alguna suela de la misma variante), sin multiplicar las condiciones, y cada condición SHALL poder usar el índice GIN de la proyección.

#### Scenario: Dos suelas
- **GIVEN** seis modelos con suela de caucho y tres con TR, uno de ellos con ambas
- **WHEN** el comprador busca las suelas caucho y TR
- **THEN** obtiene los ocho modelos distintos

#### Scenario: Demasiadas suelas
- **WHEN** se piden once suelas
- **THEN** la API rechaza la búsqueda con «Elige hasta 10 suelas»
