## ADDED Requirements

### Requirement: Un modelo por tarjeta en Mayorista B2B
El catálogo mayorista SHALL mostrar cada modelo en una sola tarjeta y en una sola página, con selectores de color, capellada y suela de las combinaciones existentes. Las tallas, el stock, la foto, la curva y la cotización SHALL corresponder a la combinación elegida. `calzarteCatalog` SHALL paginar por modelo y devolver todas sus variantes que cumplen los filtros. La tarjeta MUST NOT mostrar la ubicación de almacenamiento.

#### Scenario: Modelo con varias combinaciones
- **GIVEN** «Sandalia Confort» con cuatro combinaciones de color y capellada
- **WHEN** el comprador abre el catálogo mayorista
- **THEN** ve una sola tarjeta con los selectores de color y capellada, y al elegir otra combinación cambian la foto, el SKU y las tallas de la curva

#### Scenario: Modelo sin partir entre páginas
- **WHEN** el comprador recorre todas las páginas del catálogo mayorista
- **THEN** cada modelo aparece en una sola página con todas sus tallas

#### Scenario: Sin ubicación
- **WHEN** el comprador ve una tarjeta mayorista
- **THEN** no aparece «Ubicación de almacenamiento»
