## MODIFIED Requirements

### Requirement: Precio base y ajustes
El producto SHALL admitir precio base, ajustes por rango de talla, capellada y suela, varios extras y un margen de ganancia. El ajuste de cada rango de talla SHALL ser un monto fijo, sin porcentaje de material. El precio base SHALL ser mayor que cero. El total de los extras SHALL mostrarse bajo «Extras u otros ajustes». Los montos y el margen SHALL escribirse con contadores que suman y restan.

#### Scenario: Configuración de una familia de precios
- **GIVEN** un producto con rangos y materiales seleccionados
- **WHEN** el administrador establece precio base, ajustes y extras
- **THEN** las opciones elegidas participan en las estimaciones y en el precio de cada variante creada

#### Scenario: Total de extras
- **WHEN** el administrador agrega los extras Plantilla 1,50 y Caja 2,00
- **THEN** bajo «Extras u otros ajustes» se lee «Total de extras» 3,50

#### Scenario: Porcentaje fuera de límites
- **WHEN** el administrador edita un rango de talla
- **THEN** solo escribe un ajuste fijo en dólares: el producto no guarda ni valida un porcentaje de material

#### Scenario: Suela pendiente
- **GIVEN** un producto sin suela elegida y abierta la pestaña «Rangos de talla»
- **WHEN** el administrador intenta guardar
- **THEN** se abre la pestaña «Suela», que indica «Falta»

### Requirement: Cálculo por configuración
El precio de una variante SHALL ser el precio base más el ajuste de su rango, su capellada, su suela y la suma de todos los extras, con el margen de ganancia aplicado al resultado y redondeo a la unidad menor de moneda.

#### Scenario: Variante con ajustes
- **GIVEN** un precio base de 1000 centavos, ajustes de 100, 200 y 300 centavos, extras por 100 centavos y margen del 10 %
- **WHEN** se calcula el precio de esa configuración
- **THEN** el precio resultante es 1870 centavos

#### Scenario: Rango con menos material
- **GIVEN** un precio base de 1000 centavos, capellada de 800 y suela de 300 centavos, sin extras, y dos rangos con ajustes de 200 y 500 centavos
- **WHEN** se calcula el costo en cada rango
- **THEN** los costos son 2300 y 2600 centavos: la capellada y la suela suman lo mismo en los dos rangos

#### Scenario: PVP con IVA del 15 %
- **GIVEN** un almacén con IVA del 15 % y precios con IVA, y una configuración de 2600 centavos de costo con margen del 25 %
- **WHEN** se crea la variante
- **THEN** su precio sin IVA es 3250 centavos y se guarda el PVP de 3738 centavos
