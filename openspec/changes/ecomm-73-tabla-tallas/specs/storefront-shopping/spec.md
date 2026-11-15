## ADDED Requirements

### Requirement: Recordatorio de medir el pie con la tabla del taller
Al elegir el número de calzado, la tienda SHALL recordar medir el pie, porque cada taller usa su propia horma. SHALL mostrar el largo de cada número según la tabla del taller dueño y ofrecer una ayuda que recomiende el número a partir del pie medido. Sin tabla publicada, SHALL mostrar el recordatorio e indicar que se consulten las medidas al taller.

#### Scenario: Taller con tabla
- **GIVEN** un producto de un taller con tabla de tallas
- **WHEN** el comprador elige el número
- **THEN** ve el recordatorio y el largo en cm de cada número, y la ayuda le recomienda el menor número que alcanza su pie

#### Scenario: Taller sin tabla
- **GIVEN** un producto de un taller sin tabla de tallas
- **WHEN** el comprador elige el número
- **THEN** ve el recordatorio y la indicación de consultar las medidas al taller
