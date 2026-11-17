## ADDED Requirements

### Requirement: Búsqueda por estilo del producto
La búsqueda de calzado SHALL filtrar por el estilo que el taller eligió en el producto (`footwear.estilo`), combinado con los demás filtros. `footwearFilterValues` SHALL devolver los estilos con productos en el mismo alcance (canal, categoría o taller) en el orden del catálogo. Un estilo desconocido MUST NOT producir un error: no devuelve resultados.

#### Scenario: Estilo y talla
- **GIVEN** tres zapatillas en Hombre, una de ellas en talla 38
- **WHEN** se busca en Hombre con estilo Zapatillas y talla 38
- **THEN** el resultado tiene un único modelo

#### Scenario: Estilo desconocido
- **WHEN** se busca con un estilo que no existe
- **THEN** la búsqueda devuelve cero resultados sin error
