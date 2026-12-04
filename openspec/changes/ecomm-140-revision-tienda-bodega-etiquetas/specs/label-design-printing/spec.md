## MODIFIED Requirements

### Requirement: QR de alistamiento obligatorio
Toda plantilla SHALL incluir la variable «QR de alistamiento». Al pulsar «Guardar plantilla» sin ella, el editor SHALL mostrar sobre el lienzo que falta, con un acceso a Variables › Códigos, y no SHALL guardar la plantilla; el aviso SHALL desaparecer al agregar el QR. No SHALL generar etiquetas con una plantilla sin el QR. El servidor SHALL rechazar guardar una plantilla sin esa variable.

#### Scenario: Plantilla sin el QR
- **GIVEN** una plantilla con la talla y el precio, sin el QR de alistamiento
- **WHEN** el almacenista pulsa «Guardar plantilla»
- **THEN** ve que falta el QR de alistamiento y la plantilla no se guarda

#### Scenario: Editor recién abierto
- **WHEN** el almacenista abre «Nueva plantilla de etiqueta»
- **THEN** el lienzo no muestra el aviso del QR hasta que intente guardar

### Requirement: Editor de plantilla en tres columnas
El editor SHALL tener tres columnas: a la izquierda (24rem), las pestañas «Propiedades» (propiedades de la etiqueta y áreas) y «Variables» (variables de contenido en acordeones: Mi negocio, Producto, Códigos y General); en el centro, el lienzo con zoom y scroll en ambos ejes; a la derecha, las propiedades del área con su propio scroll. Cada variable SHALL ocupar una fila a todo el ancho y su nombre SHALL partirse antes que salirse de la columna. En pantallas anchas, las columnas izquierda y derecha SHALL poder ocultarse y mostrarse con un botón, para dar más ancho al lienzo. Al detener el mouse sobre un área, SHALL mostrarse su nombre. Agregar o editar un área no SHALL redibujar las demás con otro tamaño.

#### Scenario: Agregar una variable
- **GIVEN** una plantilla con tres áreas
- **WHEN** el almacenista asigna una cuarta variable
- **THEN** las tres áreas anteriores conservan su tamaño mientras se dibuja la nueva

#### Scenario: Variable obligatoria sin desbordar
- **WHEN** el almacenista abre Variables › Códigos
- **THEN** «QR de alistamiento» y su marca «Obligatorio» caben en la columna

#### Scenario: Ampliar el lienzo
- **WHEN** el almacenista oculta las columnas izquierda y derecha
- **THEN** el lienzo ocupa el ancho liberado y cada columna queda con un botón para volver a mostrarla

### Requirement: Variables de «Mi negocio» sin datos
«Página web» y los QR de Instagram, Facebook y TikTok SHALL verse desactivados, con la explicación, si «Mi almacén» no tiene ese enlace. El grupo Códigos no SHALL ofrecer «Texto de barras». Las plantillas guardadas con esa variable SHALL seguir imprimiéndose.

#### Scenario: Sin TikTok
- **GIVEN** un almacén sin enlace de TikTok
- **WHEN** despliega el grupo «Mi negocio» en Variables
- **THEN** «QR de TikTok» se ve desactivado y su descripción indica que falta el enlace en «Mi almacén»
