## ADDED Requirements

### Requirement: Opciones de la ficha con color e ícono
En la ficha de producto, cada opción de color SHALL mostrar un círculo con su color: los colores registrados en la opción o, si no hay, los deducidos de su nombre. Una combinación de colores SHALL mostrarse dividida. Cada característica (rango de talla, color, capellada y suela) SHALL tener un ícono en su título.

#### Scenario: Combinación sin colores registrados
- **GIVEN** un producto con la opción de color «Negro / Blanco» sin códigos registrados
- **WHEN** el comprador abre la ficha
- **THEN** la opción muestra un círculo mitad negro y mitad blanco junto a su nombre

#### Scenario: Color no reconocido
- **GIVEN** una opción de color con un nombre que no está en la paleta y sin códigos registrados
- **WHEN** el comprador abre la ficha
- **THEN** la opción muestra solo su nombre
