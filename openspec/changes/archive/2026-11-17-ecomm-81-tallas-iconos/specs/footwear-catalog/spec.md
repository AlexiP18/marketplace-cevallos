## ADDED Requirements

### Requirement: Búsqueda con varias tallas
La búsqueda SHALL aceptar varias tallas en `SearchInput.footwear.tallas`, hasta 30, y devolver el calzado con una variante que tenga alguna de ellas y, a la vez, los demás atributos elegidos. Cada condición SHALL poder usar el índice GIN de la proyección.

#### Scenario: Dos tallas
- **GIVEN** un modelo con talla 38 de cuero y otro con talla 40 de cuero
- **WHEN** el comprador busca las tallas 38 y 40 con capellada cuero
- **THEN** obtiene los dos modelos

#### Scenario: Atributos en variantes distintas
- **GIVEN** un modelo con talla 38 sintética y talla 40 de cuero
- **WHEN** el comprador busca la talla 38 con capellada cuero
- **THEN** ese modelo no se devuelve
