## ADDED Requirements

### Requirement: Porcentaje del IVA
El dashboard SHALL mostrar en una página propia el porcentaje del IVA vigente, que es uno para todos los almacenes. Solo el superadministrador SHALL cambiarlo, con un valor de 0 a 100 y dos decimales como máximo. Al cambiarlo SHALL elegir si el PVP de las variantes existentes se recalcula con el precio sin IVA de cada una o se mantiene. Los pedidos ya hechos SHALL conservar su impuesto.

#### Scenario: Cambiar el IVA y recalcular
- **GIVEN** un IVA de 15 % y una variante con PVP de 46,00 USD
- **WHEN** el superadministrador lo cambia a 12 % con «Recalcular el PVP» y confirma
- **THEN** la variante pasa a 44,80 USD y la ficha de cada producto calcula con 12 %

#### Scenario: Cambiar el IVA y mantener el PVP
- **WHEN** el superadministrador lo cambia con «Mantener el PVP»
- **THEN** el PVP de cada variante sigue igual y cambia su precio sin IVA

#### Scenario: Almacén consulta el IVA
- **WHEN** un almacén abre la página
- **THEN** ve el porcentaje y quién lo cambia, sin controles, y el servidor rechaza un cambio suyo

#### Scenario: Porcentaje no válido
- **WHEN** el superadministrador escribe «12,345», un texto o el mismo porcentaje
- **THEN** la página explica qué corregir y no cambia nada
