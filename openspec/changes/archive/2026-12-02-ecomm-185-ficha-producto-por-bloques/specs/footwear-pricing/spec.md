## MODIFIED Requirements

### Requirement: Vista general de estimaciones
La vista general SHALL ofrecer tablas de precios con capellada o suela como columnas y los demás factores como dimensiones de cálculo. Hacer clic en el encabezado de una columna de precios SHALL ordenar las filas por ese precio, de menor a mayor y, con otro clic, de mayor a menor, e indicar el orden.

#### Scenario: Cambio de columnas
- **GIVEN** un producto con varias capelladas y suelas
- **WHEN** el administrador alterna entre «Columnas: capellada» y «Columnas: suela»
- **THEN** la tabla reorganiza los precios estimados sin cambiar los importes de cada configuración

#### Scenario: Ordenar por precio
- **GIVEN** cuatro configuraciones en la columna «Sintético»
- **WHEN** el administrador hace clic en «Sintético» dos veces
- **THEN** las filas quedan primero de menor a mayor y luego de mayor a menor
