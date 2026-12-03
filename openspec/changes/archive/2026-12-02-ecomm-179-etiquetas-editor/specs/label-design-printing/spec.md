## RENAMED Requirements
- FROM: `### Requirement: Propiedades de la etiqueta en una fila y lienzo estable`
- TO: `### Requirement: Propiedades de la etiqueta en la columna izquierda y lienzo estable`

## MODIFIED Requirements

### Requirement: Plantillas arriba del editor
La página de etiquetas SHALL mostrar las plantillas guardadas en una sola fila con desplazamiento horizontal y controles para avanzar y retroceder. Pulsar una plantilla SHALL solo elegirla para generar etiquetas; SHALL quedar resaltada y visible. Con una elegida, el encabezado del bloque SHALL mostrar «Editar» y «Eliminar». El editor SHALL abrirse en un modal con «Nueva» o «Editar».

#### Scenario: Muchas plantillas
- **GIVEN** un almacén con más plantillas de las que caben en el ancho de la pantalla
- **WHEN** abre la página de etiquetas
- **THEN** ve las plantillas en una fila y puede recorrerlas horizontalmente con los controles o desplazando la fila

#### Scenario: Abrir una plantilla
- **GIVEN** la fila de plantillas desplazada
- **WHEN** el almacenista pulsa una plantilla
- **THEN** esa plantilla queda resaltada y elegida para generar etiquetas, sin abrir el editor
- **AND** «Editar» abre el modal del editor con ella cargada en el lienzo

### Requirement: Propiedades de la etiqueta en la columna izquierda y lienzo estable
«Propiedades de la etiqueta» (nombre, ancho, alto, margen, cruces de corte y el bloque «Áreas de la etiqueta») SHALL ir en la columna izquierda del editor, arriba de las variables. Elegir un producto en «Generar etiquetas» no SHALL cambiar el tamaño del lienzo ni el de la página. El aviso de logo faltante SHALL indicar «Multivendedor → Mi almacén».

#### Scenario: Producto con muchas tallas
- **WHEN** el almacenista elige un producto con 14 tallas para generar etiquetas
- **THEN** la tabla de cantidades se desplaza dentro de su bloque y el lienzo conserva su tamaño

## ADDED Requirements

### Requirement: Generar etiquetas sin plantilla
Generar etiquetas sin haber elegido ni diseñado una plantilla SHALL pedir que se elija una en «Plantillas».

#### Scenario: Sin plantilla
- **WHEN** genera etiquetas sin haber elegido una plantilla
- **THEN** el mensaje dice «Elige una plantilla en Plantillas para generar las etiquetas»

### Requirement: Editor de plantilla en tres columnas
El editor SHALL tener tres columnas: a la izquierda, las propiedades de la etiqueta, las áreas y las variables; en el centro, el lienzo con zoom y scroll en ambos ejes; a la derecha, las propiedades del área con su propio scroll. Al detener el mouse sobre un área, SHALL mostrarse su nombre. Agregar o editar un área no SHALL redibujar las demás con otro tamaño.

#### Scenario: Agregar una variable
- **GIVEN** una plantilla con tres áreas
- **WHEN** el almacenista asigna una cuarta variable
- **THEN** las tres áreas anteriores conservan su tamaño mientras se dibuja la nueva

### Requirement: Variables de «Mi negocio» sin datos
«Página web» y los QR de Instagram, Facebook y TikTok SHALL verse desactivados, con la explicación, si «Mi almacén» no tiene ese enlace. La pestaña Códigos no SHALL ofrecer «Texto de barras». Las plantillas guardadas con esa variable SHALL seguir imprimiéndose.

#### Scenario: Sin TikTok
- **GIVEN** un almacén sin enlace de TikTok
- **WHEN** abre la pestaña «Mi negocio»
- **THEN** «QR de TikTok» se ve desactivado y su descripción indica que falta el enlace en «Mi almacén»

### Requirement: Aplicar los cambios de la hoja
En la vista previa de etiquetas, los cambios de la hoja (tamaño, filas, columnas y márgenes) SHALL aplicarse con «Aplicar cambios». Mientras tanto, la vista previa no SHALL regenerarse.

#### Scenario: Cambiar márgenes
- **WHEN** el almacenista cambia dos márgenes y pulsa «Aplicar cambios»
- **THEN** el PDF se genera una sola vez, con los dos márgenes
