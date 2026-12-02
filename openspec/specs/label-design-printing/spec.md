# Diseño e impresión de etiquetas

## Purpose
Definir plantillas de etiquetas de calzado, su vista previa y la generación de documentos para imprimir.

## Requirements

### Requirement: Plantillas por canal
El administrador con permiso de catálogo SHALL poder consultar las plantillas del canal activo; guardar y eliminar plantillas SHALL requerir permiso de actualización de catálogo.

#### Scenario: Guardado de una plantilla
- **GIVEN** un administrador autorizado, una plantilla con nombre y un diseño válido
- **WHEN** pulsa «Guardar plantilla»
- **THEN** la plantilla queda disponible al volver a seleccionarla en el mismo canal

### Requirement: Propiedades de la etiqueta
La plantilla SHALL permitir configurar nombre, ancho y alto en unidades relativas, margen de etiqueta y cruces de corte.

#### Scenario: Cambio de tamaño
- **GIVEN** una plantilla abierta
- **WHEN** el administrador modifica ancho o alto
- **THEN** el lienzo refleja la nueva proporción y la vista previa de impresión calcula la medida física resultante

### Requirement: Selección de áreas en cuadrícula
El lienzo SHALL permitir seleccionar celdas contiguas con densidad configurable y asignar a cada área una variable, texto fijo o imagen fija; el área definida SHALL ocultar sus líneas internas de cuadrícula.

#### Scenario: Área nueva
- **GIVEN** una plantilla con cuadrícula visible
- **WHEN** el administrador selecciona un rectángulo de celdas y asigna «Talla»
- **THEN** el área resultante muestra una talla de ejemplo sin líneas internas de cuadrícula

### Requirement: Estilo de área y contenido
Cada área SHALL admitir fondo, margen exterior, padding interior y borde configurable; el contenido SHALL admitir tamaño relativo, alineación y rotación, y el texto SHALL admitir fuente, tamaño, color y estilo.

#### Scenario: Inspección de espaciados
- **GIVEN** un área con margen y padding configurados
- **WHEN** el administrador la selecciona
- **THEN** el lienzo distingue visualmente el espacio del margen y del padding

### Requirement: Variables de calzado
La etiqueta SHALL ofrecer sus variables en pestañas: «Mi negocio» (logo, nombre, página web, celular, correo y QR de Instagram, Facebook y TikTok), «Producto» (nombre, código, SKU, talla, color, capellada, suela, precio y foto), «Códigos» (QR de un enlace https, QR del taller, código de barras y QR de alistamiento) y «General» (texto, imagen e ícono).

#### Scenario: Vista con datos de variante
- **GIVEN** un producto con variantes y una plantilla que usa código, talla y foto
- **WHEN** el administrador selecciona ese producto en «Generar etiquetas»
- **THEN** el lienzo sustituye esos campos por datos de una de sus variantes como ejemplo

#### Scenario: Logo del negocio en la etiqueta
- **GIVEN** un producto asociado al canal de un vendedor con logo y una plantilla con la variable «Logo de negocio»
- **WHEN** se selecciona el producto o se genera el PDF
- **THEN** el área muestra el logo del vendedor con el tamaño, alineación y orientación configurados

#### Scenario: Selección de negocio desde el canal general
- **GIVEN** un superadministrador y un producto sin vendedor asociado o vinculado a varios vendedores
- **WHEN** elige el negocio para la etiqueta
- **THEN** se utiliza su logo en la vista previa y en el PDF, sin cambiar la asociación del producto

#### Scenario: Logo no disponible o negocio ambiguo
- **GIVEN** una plantilla que incluye el logo y un producto sin logo o sin negocio elegido
- **WHEN** se intenta abrir la vista previa del PDF
- **THEN** se informa la causa y se evita generar etiquetas con el logo equivocado o ausente

#### Scenario: Talla y materiales en el PDF
- **GIVEN** una plantilla con talla, capellada y suela
- **WHEN** se genera el PDF de etiquetas
- **THEN** cada etiqueta muestra la talla, la capellada y la suela de su variante en el idioma de la petición

#### Scenario: QR del taller y de un enlace
- **GIVEN** una plantilla con «QR del taller» y «QR de un enlace» con `https://wa.me/593991234567`
- **WHEN** se genera el PDF
- **THEN** cada etiqueta lleva un QR a la página del taller en la tienda y otro al enlace; un enlace sin https no se acepta

### Requirement: Presentación de color y barras
El color variable SHALL mostrarse mediante una muestra coloreada y su nombre; la imagen del código de barras SHALL verse en el lienzo y en el PDF, sin una línea de texto debajo.

#### Scenario: Etiqueta con color y código de barras
- **GIVEN** una plantilla con ambos contenidos
- **WHEN** se renderiza para una variante
- **THEN** se ve la muestra de color con su nombre y el código de barras sin texto inferior, también en el lienzo del editor

### Requirement: Selección de producto y cantidades
«Generar etiquetas» SHALL ofrecer búsqueda y selección de producto, una tabla de cantidades por variante, una o dos etiquetas por par y la acción de usar el stock físico como cantidades.

#### Scenario: Cantidades desde inventario
- **GIVEN** un producto con varias variantes y stock físico
- **WHEN** el administrador pulsa «Usar stock físico»
- **THEN** cada cantidad de la tabla toma el stock de su variante

### Requirement: Vista previa y salida PDF
La vista previa SHALL abrir un modal con el PDF, tamaño y márgenes de hoja, columnas y filas automáticas o ajustables, medida de etiqueta, total y etiquetas por hoja, y acciones de descarga e impresión. Mientras se genera SHALL mostrar una barra con su avance. La etiqueta de cada variante SHALL dibujarse una sola vez.

#### Scenario: Distribución en la hoja
- **GIVEN** una plantilla y cantidades seleccionadas
- **WHEN** el administrador abre la vista previa y cambia el número de columnas
- **THEN** se recalculan filas, medidas físicas y etiquetas por hoja y se actualiza el PDF

#### Scenario: Lote grande
- **WHEN** el administrador genera 200 etiquetas
- **THEN** ve una barra de avance y el PDF tarda segundos, no minutos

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

### Requirement: Acciones del área seleccionada
Con un área seleccionada en el lienzo, el editor SHALL mostrar «Editar área» y «Eliminar área». «Editar área» SHALL llevar a sus propiedades. «Guardar plantilla» SHALL ir en el pie del modal del editor.

#### Scenario: Eliminar un área
- **WHEN** el administrador selecciona un área y pulsa «Eliminar área»
- **THEN** el área se quita del lienzo

### Requirement: Propiedades de la etiqueta en la columna izquierda y lienzo estable
«Propiedades de la etiqueta» (nombre, ancho, alto, margen, cruces de corte y el bloque «Áreas de la etiqueta») SHALL ir en la columna izquierda del editor, arriba de las variables. Elegir un producto en «Generar etiquetas» no SHALL cambiar el tamaño del lienzo ni el de la página. El aviso de logo faltante SHALL indicar «Multivendedor → Mi almacén».

#### Scenario: Producto con muchas tallas
- **WHEN** el almacenista elige un producto con 14 tallas para generar etiquetas
- **THEN** la tabla de cantidades se desplaza dentro de su bloque y el lienzo conserva su tamaño

### Requirement: QR de alistamiento obligatorio
Toda plantilla SHALL incluir la variable «QR de alistamiento». Mientras falte, el editor SHALL avisarlo y no SHALL guardar la plantilla ni generar etiquetas con ella. El servidor SHALL rechazar guardar una plantilla sin esa variable.

#### Scenario: Plantilla sin el QR
- **GIVEN** una plantilla con la talla y el precio, sin el QR de alistamiento
- **WHEN** el almacenista intenta guardarla
- **THEN** ve que falta el QR de alistamiento y la plantilla no se guarda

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
