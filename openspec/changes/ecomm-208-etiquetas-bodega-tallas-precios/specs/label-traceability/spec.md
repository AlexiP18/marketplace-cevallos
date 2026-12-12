## ADDED Requirements

### Requirement: Etiquetas solo para cajas de Bodega
Los códigos de caja SHALL nacer solo al registrar un ingreso en Bodega. El PDF de etiquetas SHALL llevar los códigos de un ingreso o de las cajas de Bodega de cada variante, y no SHALL pedir más etiquetas que cajas. El servidor SHALL rechazar un PDF sin ingreso ni cajas de Bodega. Cada código SHALL guardar la fecha de su primera impresión, que una reimpresión no cambia.

#### Scenario: PDF sin cajas
- **WHEN** el dashboard pide un PDF de etiquetas sin un ingreso ni las cajas de Bodega
- **THEN** el servidor responde «Las etiquetas se imprimen para cajas registradas en Bodega…» y no emite códigos

#### Scenario: Más etiquetas que cajas
- **GIVEN** una variante con 3 cajas en Bodega
- **WHEN** se piden 4 etiquetas de una por caja
- **THEN** el servidor responde que la variante tiene 3 cajas en Bodega

#### Scenario: Primera impresión
- **GIVEN** 8 cajas sin imprimir
- **WHEN** termina su PDF
- **THEN** las 8 quedan impresas y una reimpresión posterior conserva la fecha de la primera
