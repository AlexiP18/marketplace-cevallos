## MODIFIED Requirements

### Requirement: Selección de producto y cantidades
«Generar etiquetas» SHALL recibir desde Bodega el producto, las variantes y las cantidades, y no SHALL ofrecer otra forma de elegirlos. SHALL ofrecer una o dos etiquetas por par. Las cantidades no SHALL editarse. Sin cajas elegidas SHALL explicar que se eligen en «Recepción y perchas» y enlazar allí, y las plantillas SHALL seguir disponibles.

#### Scenario: Cantidades desde inventario
- **GIVEN** una orden de ingreso con 4 pares en 3 variantes
- **WHEN** el almacenista pulsa «Generar etiquetas» en Bodega
- **THEN** Etiquetas muestra esas variantes con sus cantidades, sin campos editables, y un botón para volver a la orden

#### Scenario: Producto sin cajas
- **WHEN** el almacenista abre Etiquetas desde el menú
- **THEN** ve que las etiquetas se generan desde Bodega, con un botón a «Recepción y perchas» y otro para reimprimir

### Requirement: Variantes del ingreso en Generar etiquetas
Al llegar desde Bodega, «Generar etiquetas» SHALL mostrar solo las variantes y tallas de las cajas elegidas.

#### Scenario: Ingreso recién registrado
- **GIVEN** un ingreso de las tallas 24, 25 y 26 de una combinación, en un producto con 27 combinaciones
- **WHEN** el almacenista pasa a las etiquetas de ese ingreso
- **THEN** la tabla tiene una fila con las tallas 24, 25 y 26
