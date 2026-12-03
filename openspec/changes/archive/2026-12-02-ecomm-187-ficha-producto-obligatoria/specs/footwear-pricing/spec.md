## MODIFIED Requirements

### Requirement: Precio base y ajustes
El producto SHALL admitir precio base, ajustes por rango de talla, capellada y suela, varios extras y un margen de ganancia. El precio base SHALL ser mayor que cero. El total de los extras SHALL mostrarse bajo «Extras u otros ajustes». Los montos y el margen SHALL escribirse con contadores que suman y restan.

#### Scenario: Configuración de una familia de precios
- **GIVEN** un producto con rangos y materiales seleccionados
- **WHEN** el administrador establece precio base, ajustes y extras
- **THEN** las opciones elegidas participan en las estimaciones y en el precio de cada variante creada

#### Scenario: Total de extras
- **WHEN** el administrador agrega los extras Plantilla 1,50 y Caja 2,00
- **THEN** bajo «Extras u otros ajustes» se lee «Total de extras» 3,50
