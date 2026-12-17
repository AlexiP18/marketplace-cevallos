## MODIFIED Requirements

### Requirement: Clasificación de calzado
El producto SHALL permitir elegir género, tipo y estilo; el tipo SHALL ofrecer Adulto, Teen, Niño e Infantil. Estos campos SHALL estar en el bloque «Clasificación» de la columna derecha de la ficha. El selector de estilo SHALL ofrecer todos los estilos visibles del taller, comunes y propios, primero los sugeridos para el tipo o el género, y el estilo actual aunque esté oculto.

#### Scenario: Edición de la clasificación
- **GIVEN** un producto abierto en el administrador
- **WHEN** el administrador elige género, tipo y estilo en el bloque «Clasificación»
- **THEN** la ficha conserva esas elecciones para el producto

#### Scenario: Estilos de un producto Teen
- **GIVEN** un taller con 11 estilos visibles
- **WHEN** el administrador elige el tipo Teen y abre el selector de estilo
- **THEN** ve los 11, primero los sugeridos para Teen
