## MODIFIED Requirements

### Requirement: Selección de producto y cantidades
«Generar etiquetas» SHALL ofrecer búsqueda y selección de producto, una o dos etiquetas por par y una tabla con las cajas de Bodega de cada variante: las que están en el almacén con su código vigente y cuántas ya se imprimieron. Las cantidades SHALL salir de Bodega y no editarse. El almacén SHALL elegir imprimir solo las cajas que nunca se imprimieron o todas, y qué combinaciones entran. Un producto sin cajas en Bodega SHALL mostrar cómo registrar su ingreso.

#### Scenario: Cantidades desde inventario
- **GIVEN** un producto con 12 cajas en Bodega, 4 ya impresas
- **WHEN** el almacenista lo elige en «Generar etiquetas»
- **THEN** la tabla muestra por talla las cajas sin imprimir, sin campos editables, y «Solo las que nunca se imprimieron (8)» queda elegido
- **AND** el PDF lleva los códigos de esas 8 cajas

#### Scenario: Producto sin cajas
- **GIVEN** un producto sin ingreso en Bodega
- **WHEN** el almacenista lo elige
- **THEN** ve que debe registrar su ingreso en Gestionar variantes o en Recepción y perchas, y «Vista previa del PDF» no se puede pulsar

### Requirement: Plantillas arriba del editor
La página de etiquetas SHALL mostrar las plantillas guardadas en una sola fila con desplazamiento horizontal y controles para avanzar y retroceder. Pulsar una plantilla SHALL solo elegirla para generar etiquetas; SHALL quedar resaltada y visible. Con una elegida, el encabezado del bloque SHALL mostrar «Editar» y «Eliminar». El editor SHALL abrirse en un modal con «Nueva» o «Editar». Arriba de las plantillas, un bloque SHALL mostrar la plantilla elegida dibujada con datos de ejemplo, o cómo elegir una.

#### Scenario: Muchas plantillas
- **GIVEN** un almacén con más plantillas de las que caben en el ancho de la pantalla
- **WHEN** abre la página de etiquetas
- **THEN** ve las plantillas en una fila y puede recorrerlas horizontalmente con los controles o desplazando la fila

#### Scenario: Abrir una plantilla
- **GIVEN** la fila de plantillas desplazada
- **WHEN** el almacenista pulsa una plantilla
- **THEN** esa plantilla queda resaltada y elegida para generar etiquetas, sin abrir el editor
- **AND** «Editar» abre el modal del editor con ella cargada en el lienzo

#### Scenario: Ver la plantilla elegida
- **WHEN** el almacenista pulsa la plantilla «Caja»
- **THEN** arriba de «Plantillas» ve «Plantilla elegida: Caja» dibujada con datos de ejemplo

## ADDED Requirements

### Requirement: Código de barras legible por una pistola 1D
El área del código de barras de la caja SHALL medir al menos 33 mm a lo largo de las barras y 8 mm de alto, sin contar el padding y con el tamaño del contenido aplicado, para que su barra más fina mida 0,2 mm o más. El editor SHALL mostrar la medida del área y no SHALL guardar una plantilla más chica. El servidor SHALL rechazarla al guardar la plantilla y al generar el PDF.

#### Scenario: Área chica
- **GIVEN** una plantilla con el código de barras de 30,2 × 7,3 mm
- **WHEN** el almacenista pulsa «Guardar plantilla»
- **THEN** ve «Muy chico para una pistola 1D» con la medida y el mínimo, y la plantilla no se guarda

#### Scenario: Área girada
- **GIVEN** el código de barras girado 90° en un área de 20 × 100 mm
- **WHEN** se guarda la plantilla
- **THEN** se guarda, porque a lo largo de las barras mide 100 mm
