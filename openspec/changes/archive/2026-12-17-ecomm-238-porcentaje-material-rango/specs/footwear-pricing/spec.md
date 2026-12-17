## MODIFIED Requirements

### Requirement: Precio base y ajustes
El producto SHALL admitir precio base, ajustes por rango de talla, capellada y suela, varios extras y un margen de ganancia. Cada rango de talla SHALL tener además un porcentaje de material de 10 % a 300 %, que vale 100 % si no se escribe. El precio base SHALL ser mayor que cero. El total de los extras SHALL mostrarse bajo «Extras u otros ajustes». Los montos, el porcentaje y el margen SHALL escribirse con contadores que suman y restan.

#### Scenario: Configuración de una familia de precios
- **GIVEN** un producto con rangos y materiales seleccionados
- **WHEN** el administrador establece precio base, ajustes y extras
- **THEN** las opciones elegidas participan en las estimaciones y en el precio de cada variante creada

#### Scenario: Total de extras
- **WHEN** el administrador agrega los extras Plantilla 1,50 y Caja 2,00
- **THEN** bajo «Extras u otros ajustes» se lee «Total de extras» 3,50

#### Scenario: Porcentaje fuera de límites
- **WHEN** se guarda un rango de talla con un porcentaje de material de 5 %
- **THEN** el servidor rechaza el producto con un mensaje que indica el límite de 10 % a 300 %

#### Scenario: Suela pendiente
- **GIVEN** un producto sin suela elegida y abierta la pestaña «Rangos de talla»
- **WHEN** el administrador intenta guardar
- **THEN** se abre la pestaña «Suela», que indica «Falta»

### Requirement: Cálculo por configuración
El precio de una variante SHALL ser el precio base más el ajuste fijo de su rango, la suma de los ajustes de su capellada y su suela multiplicada por el porcentaje de material del rango y redondeada al centavo, y la suma de todos los extras, con el margen de ganancia aplicado al resultado y redondeo a la unidad menor de moneda.

#### Scenario: Variante con ajustes
- **GIVEN** un precio base de 1000 centavos, ajustes de 100, 200 y 300 centavos, extras por 100 centavos y margen del 10 %
- **WHEN** se calcula el precio de esa configuración
- **THEN** el precio resultante es 1870 centavos

#### Scenario: Rango con menos material
- **GIVEN** un precio base de 1000 centavos, capellada de 800 y suela de 300 centavos, sin ajuste fijo ni extras
- **WHEN** se calcula el costo en un rango al 100 % y en otro al 80 %
- **THEN** los costos son 2100 y 1880 centavos

#### Scenario: PVP con IVA del 15 %
- **GIVEN** un almacén con IVA del 15 % y precios con IVA, y una configuración de 2600 centavos de costo con margen del 25 %
- **WHEN** se crea la variante
- **THEN** su precio sin IVA es 3250 centavos y se guarda el PVP de 3738 centavos
