## ADDED Requirements

### Requirement: Búsqueda por término
La búsqueda de la tienda y la del catálogo Mayorista B2B SHALL usar la misma regla. Cada palabra del término SHALL aparecer en el nombre, la variante, el SKU, el código del modelo (con o sin guion), el estilo, el tipo, el género o la descripción del producto, sin distinguir mayúsculas ni tildes y aceptando plurales simples. Unisex SHALL contar para hombre y para mujer, y un producto sin tipo como Adulto. El término MUST NOT interpretarse como comodín ni como SQL.

#### Scenario: Código y sin tildes
- **WHEN** el comprador busca «ox10» o «clasico»
- **THEN** encuentra «Oxford Clásico» (código OX-10)

#### Scenario: Estilo, tipo y género combinados
- **WHEN** el comprador busca «zapatilla niño» o «botas hombre»
- **THEN** obtiene la Zapatilla Infantil Light (tipo Niño) o la Bota Trekking (Unisex, estilo Botas), respectivamente

#### Scenario: Término con filtros
- **GIVEN** el término «zapatilla» con la talla 38 o en la categoría Hombre
- **WHEN** se busca
- **THEN** se combinan el término y los filtros, y funcionan el orden y la paginación
