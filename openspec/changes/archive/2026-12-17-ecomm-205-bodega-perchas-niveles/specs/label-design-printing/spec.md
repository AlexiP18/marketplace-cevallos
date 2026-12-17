## ADDED Requirements

### Requirement: Código de barras obligatorio
Toda plantilla SHALL incluir el código de barras de la variante además del QR de alistamiento. Mientras falte, el editor SHALL avisarlo y no SHALL guardar la plantilla ni generar etiquetas con ella. El servidor SHALL rechazar guardar la plantilla y generar el PDF sin esa variable.

#### Scenario: Plantilla sin código de barras
- **GIVEN** una plantilla con el QR de alistamiento y sin el código de barras
- **WHEN** el almacenista intenta guardarla o imprimir con ella
- **THEN** ve que falta el código de barras y no se guarda ni se imprime

### Requirement: Un PDF con varios ingresos
Etiquetas SHALL poder imprimir en un solo PDF los QR ya emitidos de varios ingresos, uno por variante. Cada variante SHALL usar los QR de su propio ingreso y no SHALL pedir más etiquetas que pares (o el doble con dos etiquetas por par). Cada ingreso SHALL quedar en el registro de reimpresiones.

#### Scenario: Ingresos de la matriz de variantes
- **GIVEN** tres ingresos recién creados desde «Gestionar variantes»
- **WHEN** el almacenista abre el enlace «Imprimir etiquetas de las cajas»
- **THEN** un solo PDF lleva los QR de los tres ingresos, sin emitir QR nuevos
