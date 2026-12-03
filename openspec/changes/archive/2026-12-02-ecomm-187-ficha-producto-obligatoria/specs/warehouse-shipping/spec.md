## MODIFIED Requirements

### Requirement: Origen y peso del almacén
El origen de los envíos SHALL ser la provincia de Tungurahua, fija, y un cantón elegido de una lista de sus nueve cantones. El peso por par con caja SHALL escribirse en libras, con contador y hasta dos decimales, en la página de Envíos. En la ficha del producto SHALL escribirse en un bloque propio, en kg o en lb a elección, con contador, hasta dos decimales y su equivalencia en la otra unidad, y SHALL ser obligatorio. El sistema SHALL calcular en kg.

#### Scenario: Cantón fuera de Tungurahua
- **WHEN** se intenta guardar Quito como cantón de origen
- **THEN** el servidor lo rechaza

#### Scenario: Peso del producto en kg
- **WHEN** el administrador elige kg y escribe 0,90
- **THEN** la ficha indica «Equivale a 1,98 lb» y guarda 0,9 kg
