## MODIFIED Requirements

### Requirement: Cálculo por configuración
El costo de una variante SHALL ser el costo base más el ajuste de su rango, su capellada, su suela y la suma de todos los extras. El precio sin IVA SHALL ser el costo con el margen de ganancia aplicado, y el PVP SHALL ser el precio sin IVA más el IVA de la categoría de impuesto por defecto en la zona del almacén. Cada paso SHALL redondearse a la unidad menor de moneda. La variante nueva SHALL guardar el PVP si el canal guarda precios con IVA, y el precio sin IVA si no. Si el IVA no cargó, el dashboard no SHALL crear variantes.

#### Scenario: Variante con ajustes
- **GIVEN** un costo base de 1000 centavos, ajustes de 100, 200 y 300 centavos, extras por 100 centavos y margen del 10 %
- **WHEN** se calcula el precio de esa configuración
- **THEN** el precio sin IVA es 1870 centavos

#### Scenario: PVP con IVA del 15 %
- **GIVEN** un almacén con IVA del 15 % y precios con IVA, y una configuración de 2600 centavos de costo con margen del 25 %
- **WHEN** se crea la variante
- **THEN** su precio sin IVA es 3250 centavos y se guarda el PVP de 3738 centavos

### Requirement: Vista específica de estimaciones
La vista específica SHALL permitir consultar los precios por pestañas de rango de talla, capellada y suela, y SHALL mostrar para la combinación elegida el costo, el precio sin IVA, el IVA y el PVP.

#### Scenario: Consulta de una configuración
- **GIVEN** un producto con varias opciones seleccionadas
- **WHEN** el administrador elige un rango, una capellada y una suela
- **THEN** ve el costo, el precio sin IVA, el IVA y el PVP de esa combinación
