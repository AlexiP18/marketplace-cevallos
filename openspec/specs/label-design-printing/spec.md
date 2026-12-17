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
La plantilla SHALL permitir configurar nombre, ancho y alto en unidades relativas, margen de etiqueta y cruces de corte. Cambiar el ancho, el alto o el margen SHALL agregar o quitar celdas de la cuadrícula sin cambiar la medida de las áreas.

#### Scenario: Cambio de tamaño
- **GIVEN** una plantilla abierta con áreas asignadas
- **WHEN** el administrador modifica ancho o alto
- **THEN** el lienzo refleja la nueva proporción con más o menos celdas, las áreas conservan su medida y la vista previa de impresión calcula la medida física resultante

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
El color variable SHALL mostrarse mediante una muestra coloreada y su nombre. La imagen del código de barras SHALL verse en el lienzo y en el PDF con el código de barras de cada caja y su SKU debajo como texto; en el lienzo SHALL usarse un ejemplo del mismo tamaño.

#### Scenario: Etiqueta con color y código de barras
- **GIVEN** una plantilla con ambos contenidos
- **WHEN** se renderiza para una variante
- **THEN** se ve la muestra de color con su nombre y el código de barras con el SKU debajo, también en el lienzo del editor

#### Scenario: Código de barras distinto por caja
- **GIVEN** un PDF con dos pares de la misma variante
- **WHEN** se lee el código de barras de cada etiqueta
- **THEN** cada uno da el código de su caja, también en un área girada 90°

### Requirement: Selección de producto y cantidades
«Generar etiquetas» SHALL recibir desde Bodega el producto, las variantes y las cantidades, y no SHALL ofrecer otra forma de elegirlos. SHALL ofrecer una o dos etiquetas por par. Las cantidades no SHALL editarse. Sin cajas elegidas SHALL explicar que se eligen en «Recepción y perchas» y enlazar allí, y las plantillas SHALL seguir disponibles.

#### Scenario: Cantidades desde inventario
- **GIVEN** una orden de ingreso con 4 pares en 3 variantes
- **WHEN** el almacenista pulsa «Generar etiquetas» en Bodega
- **THEN** Etiquetas muestra esas variantes con sus cantidades, sin campos editables, y un botón para volver a la orden

#### Scenario: Producto sin cajas
- **WHEN** el almacenista abre Etiquetas desde el menú
- **THEN** ve que las etiquetas se generan desde Bodega, con un botón a «Recepción y perchas» y otro para reimprimir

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

### Requirement: Vista de la plantilla elegida
Arriba de las plantillas, un bloque SHALL mostrar la plantilla elegida dibujada con datos de ejemplo, o cómo elegir una.

#### Scenario: Ver la plantilla elegida
- **WHEN** el almacenista pulsa la plantilla «Caja»
- **THEN** arriba de «Plantillas» ve «Plantilla elegida: Caja» dibujada con datos de ejemplo

### Requirement: Acciones del área seleccionada
Junto al zoom, el editor SHALL tener botones de ícono «Editar área» y «Eliminar área», activos con un área seleccionada. «Editar área» SHALL llevar a sus propiedades. Supr y Retroceso SHALL eliminar el área seleccionada, salvo al escribir en un campo. «Guardar plantilla» SHALL ir en el pie del modal.

#### Scenario: Eliminar un área
- **WHEN** el administrador selecciona un área y pulsa «Eliminar área»
- **THEN** el área se quita del lienzo

#### Scenario: Retroceso en un campo
- **WHEN** el administrador borra un número en las propiedades del área con Retroceso
- **THEN** el área sigue en el lienzo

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
En la vista previa de etiquetas, los cambios de la hoja (tamaño, filas, columnas y márgenes) SHALL aplicarse con «Aplicar cambios». Mientras tanto, la vista previa no SHALL regenerarse. «Aplicar cambios» SHALL estar en un pie fijo de la columna de la hoja, visible aunque esa columna se desplace. «Descargar PDF» e «Imprimir» SHALL estar en el encabezado del modal.

#### Scenario: Cambiar márgenes
- **WHEN** el almacenista cambia dos márgenes y pulsa «Aplicar cambios»
- **THEN** el PDF se genera una sola vez, con los dos márgenes

#### Scenario: Acciones a la vista
- **GIVEN** la vista previa abierta en una pantalla baja, con la columna de la hoja desplazada hasta arriba
- **THEN** «Aplicar cambios» se ve al pie de la columna y «Descargar PDF» e «Imprimir» en el encabezado

### Requirement: Deshacer, zoom y cierre del editor
El editor SHALL ofrecer deshacer y rehacer (también Ctrl+Z y Ctrl+Y), SHALL acercar y alejar con la rueda del mouse (con Mayús desplaza) y SHALL cerrarse solo con la X o con «Cerrar». Agregar o quitar un área MUST NOT mostrar un aviso emergente. Seleccionar un área MUST NOT cambiar el tamaño del lienzo.

#### Scenario: Clic fuera del editor
- **WHEN** el almacenista hace clic fuera del editor o pulsa Escape
- **THEN** el editor sigue abierto con sus cambios

#### Scenario: Deshacer una eliminación
- **WHEN** el almacenista elimina un área y pulsa «Deshacer»
- **THEN** el área vuelve al lienzo

### Requirement: Sin áreas superpuestas
El editor MUST NOT colocar una variable, texto o imagen sobre celdas ocupadas. SHALL indicar qué área usa ese espacio y SHALL marcar en rojo una selección que pisa un área.

#### Scenario: Celdas ocupadas
- **WHEN** el almacenista elige celdas de «Nombre del negocio» y pulsa «Correo»
- **THEN** no cambia nada y se indica que ese espacio lo usa «Nombre del negocio»

### Requirement: Vista de ejemplo siempre con datos
El lienzo SHALL dibujar cada variable con una variante real o, sin variantes, con un modelo de muestra, y con los datos y el logo del almacén. Una variable sin dato SHALL mostrar su nombre. El texto SHALL reducirse hasta caber por alto y por ancho, en el lienzo y en el PDF.

#### Scenario: Almacén sin variantes
- **WHEN** un almacén sin variantes agrega «Logo del negocio» y «Talla»
- **THEN** ve su logo y una talla de muestra

#### Scenario: Correo largo
- **WHEN** el área de «Correo» es angosta
- **THEN** la dirección completa se ve con letra menor, sin cortarse

### Requirement: Lienzo estable con zoom
El lienzo del editor de etiquetas SHALL medirse sin depender de que aparezcan o desaparezcan las barras de desplazamiento, para no cambiar de tamaño en ciclo con cualquier zoom y con las columnas laterales abiertas.

#### Scenario: Zoom con las dos columnas abiertas
- **WHEN** el almacén pone el zoom entre 120 % y 130 % con las dos columnas abiertas
- **THEN** el lienzo queda quieto, sin parpadeo

### Requirement: Código de barras obligatorio
Toda plantilla SHALL incluir el código de barras de la variante además del QR de alistamiento. Mientras falte, el editor SHALL avisarlo y no SHALL guardar la plantilla ni generar etiquetas con ella. El servidor SHALL rechazar guardar la plantilla y generar el PDF sin esa variable.

#### Scenario: Plantilla sin código de barras
- **GIVEN** una plantilla con el QR de alistamiento y sin el código de barras
- **WHEN** el almacenista intenta guardarla o imprimir con ella
- **THEN** ve que falta el código de barras y no se guarda ni se imprime

### Requirement: Un PDF con varios ingresos
Etiquetas SHALL poder imprimir en un solo PDF los QR ya emitidos de varios ingresos, incluidos varios de la misma variante, sin repetir un ingreso. Cada variante SHALL usar los QR de sus propios ingresos y no SHALL pedir más etiquetas que pares (o el doble con dos etiquetas por par). Los pares anulados no SHALL imprimirse. Cada ingreso SHALL quedar en el registro de reimpresiones. Desde los pares sin percha, el PDF SHALL llevar solo las cajas que siguen en recepción.

#### Scenario: Ingresos de la matriz de variantes
- **GIVEN** tres ingresos recién creados desde «Gestionar variantes»
- **WHEN** el almacenista abre el enlace «Imprimir etiquetas de las cajas»
- **THEN** un solo PDF lleva los QR de los tres ingresos, sin emitir QR nuevos

#### Scenario: Ingreso con una caja ya ubicada
- **GIVEN** dos ingresos de la talla 27, de 3 y 2 pares, con una caja ya en su percha
- **WHEN** el almacenista genera sus etiquetas desde los pares sin percha
- **THEN** el PDF lleva 4 etiquetas y ninguna es de la caja ubicada

### Requirement: Mover áreas en el lienzo
El editor de plantillas SHALL permitir arrastrar con el mouse una variable del lienzo a otro lugar de la cuadrícula. El área SHALL quedar dentro de la etiqueta y no SHALL pisar otra área; si el lugar está ocupado, el editor SHALL decir qué variable lo ocupa y dejar el área en su última posición válida. El editor SHALL ofrecer también mover el área elegida una celda con Alt + flechas y con botones.

#### Scenario: Arrastrar el QR a un lugar libre
- **GIVEN** una plantilla con el QR de alistamiento a la izquierda y la talla a la derecha
- **WHEN** el almacenista arrastra el QR tres celdas a la derecha, a un espacio libre
- **THEN** el QR queda en esa posición con su mismo tamaño

#### Scenario: Arrastrar sobre otra variable
- **WHEN** el almacenista arrastra el QR sobre las celdas de la talla
- **THEN** el QR no pisa la talla y el editor dice que ese espacio lo usa «Talla»

### Requirement: Tamaño de texto según el área
El campo «Tamaño de texto» SHALL limitarse al tamaño máximo con el que el texto entra en su área. Si un área guardada tiene un tamaño mayor, el editor SHALL avisarlo y ofrecer ajustarlo al máximo.

#### Scenario: Tamaño mayor que el área
- **GIVEN** un área de texto cuyo máximo es 6,5 unidades
- **WHEN** el almacenista escribe 12 en «Tamaño de texto»
- **THEN** el tamaño queda en 6,5 unidades

### Requirement: Orientación automática en áreas altas
Al colocar el código de barras o una variable de texto en un área más alta que ancha, el editor SHALL girarla 90°. Los QR, las fotos, los logos y las imágenes no SHALL girarse. El almacenista SHALL poder cambiar la orientación después.

#### Scenario: Código de barras en una columna
- **WHEN** el almacenista coloca el código de barras en un área de 2 columnas por 6 filas
- **THEN** el código de barras queda girado 90° y ocupa el alto del área

### Requirement: Aviso flotante de códigos obligatorios
Si falta el QR de alistamiento o el código de barras al pulsar «Guardar plantilla», el editor SHALL mostrar un mensaje flotante en la esquina superior derecha que diga qué falta, con una acción para ir a las variables de códigos. No SHALL mostrar el aviso como un bloque sobre el lienzo.

#### Scenario: Guardar sin código de barras
- **GIVEN** una plantilla con el QR de alistamiento y sin el código de barras
- **WHEN** el almacenista pulsa «Guardar plantilla»
- **THEN** un mensaje flotante arriba a la derecha dice que falta el código de barras, ofrece «Ir a Códigos» y la plantilla no se guarda

### Requirement: Código de barras legible por una pistola 1D
El código de barras de la caja SHALL medirse en la etiqueta impresa y no en las unidades de la plantilla. Impreso, SHALL medir al menos 33 mm a lo largo de las barras, con barras de 5 mm de alto o más y la más fina de 0,2 mm o más. SHALL llenar su área sin deformarse, acortando las barras si el área es angosta, y la escala del contenido no SHALL dejarlo por debajo del mínimo.

#### Scenario: Área girada
- **GIVEN** el código de barras girado 90° en una franja de dos columnas de 24 que ocupa todo el alto
- **WHEN** se guarda la plantilla de 70 × 40 unidades
- **THEN** se guarda, porque impresa da un código de más de 33 mm a lo largo de las barras

#### Scenario: Otras unidades
- **WHEN** se duplican el ancho, el alto y los espacios de una plantilla
- **THEN** el mínimo en porcentaje y el resultado son los mismos

### Requirement: Plantilla con el código de barras bajo el mínimo
El editor SHALL mostrar qué parte de la etiqueta ocupa el código de barras de la caja y el mínimo en la hoja sugerida, y no SHALL guardar una plantilla más chica. El servidor SHALL rechazarla al guardar.

#### Scenario: Área chica
- **GIVEN** un código de barras que ocupa el 25 % del ancho de la etiqueta y necesita el 32 %
- **WHEN** el almacenista pulsa «Guardar plantilla»
- **THEN** ve «Muy chico para una pistola 1D» con lo que ocupa y el mínimo, y la plantilla no se guarda
- **AND** «Agrandar al mínimo» lleva el área al tamaño necesario

#### Scenario: Colocar el código en pocas celdas
- **GIVEN** dos celdas elegidas y espacio libre alrededor
- **WHEN** el almacenista pulsa «Código de barras»
- **THEN** el área crece hasta el mínimo legible, sin pisar otra, y un aviso lo dice

### Requirement: Variantes del ingreso en Generar etiquetas
Al llegar desde Bodega, «Generar etiquetas» SHALL mostrar solo las variantes y tallas de las cajas elegidas.

#### Scenario: Ingreso recién registrado
- **GIVEN** un ingreso de las tallas 24, 25 y 26 de una combinación, en un producto con 27 combinaciones
- **WHEN** el almacenista pasa a las etiquetas de ese ingreso
- **THEN** la tabla tiene una fila con las tallas 24, 25 y 26

### Requirement: Variables de la plantilla elegida
El bloque de la plantilla elegida SHALL detallar, junto a su dibujo, las variables que usa agrupadas por tipo, cada una con el dato del ejemplo, y sus textos fijos e imágenes.

#### Scenario: Plantilla con talla y código de barras
- **WHEN** el almacenista elige una plantilla con las variables Talla y Código de barras
- **THEN** ve «Talla» con el número del ejemplo y «Código de barras» como propio de cada caja

### Requirement: Hoja limitada por el código de barras
La vista previa SHALL limitar las columnas y las filas a las que dejan legible el código de barras con el papel y los márgenes elegidos, y SHALL mostrar ese tope, la medida del código y la medida mínima de la etiqueta. Un valor mayor SHALL bajar al tope con un aviso, también al cambiar el papel o un margen. Si no entra ni una etiqueta legible, «Aplicar cambios» no SHALL poder pulsarse. El servidor SHALL rechazar un PDF cuya hoja deje ilegible el código.

#### Scenario: Demasiadas filas
- **GIVEN** una plantilla que admite hasta 8 filas en A4
- **WHEN** el almacenista escribe 15 filas
- **THEN** quedan 8 filas y un aviso dice por qué

#### Scenario: Margen que reduce la hoja
- **GIVEN** la hoja con 8 filas
- **WHEN** el almacenista pone 80 mm de margen superior
- **THEN** las filas bajan a las que siguen legibles

#### Scenario: Plantilla anterior con el código chico
- **GIVEN** una plantilla guardada cuyo código queda chico con 10 etiquetas por hoja
- **WHEN** el almacenista abre la vista previa
- **THEN** la hoja se abre con menos etiquetas, del tamaño que el código necesita

#### Scenario: Hoja ilegible enviada al servidor
- **WHEN** se pide un PDF de 4 columnas para una plantilla que admite 2
- **THEN** el servidor lo rechaza e indica el máximo de columnas y filas

### Requirement: Una sola impresión por PDF
La vista previa del PDF de etiquetas SHALL NOT contar como impresión. «Descargar PDF» e «Imprimir» SHALL anotar sus etiquetas como impresas y registrar quién y cuándo antes de entregar el archivo, y después SHALL cerrar la vista previa y dejar la página sin cajas, con un aviso de lo que se imprimió y un enlace a la orden. Un mismo PDF SHALL NOT descargarse ni imprimirse dos veces.

#### Scenario: Descarga de las etiquetas de una orden
- **GIVEN** la vista previa de las 4 etiquetas de una orden
- **WHEN** el almacenista pulsa «Descargar PDF»
- **THEN** recibe el PDF, la vista previa se cierra, la página ya no tiene cajas y la orden pasa a «Etiquetado»

#### Scenario: Dos personas con la misma orden
- **GIVEN** dos vistas previas abiertas de la misma orden
- **WHEN** la segunda persona pulsa «Imprimir» después de que la primera descargó
- **THEN** ve que esas etiquetas ya se imprimieron y no recibe el PDF

#### Scenario: Vista previa cerrada sin imprimir
- **WHEN** el almacenista cierra la vista previa sin descargar ni imprimir
- **THEN** la orden sigue «Por etiquetar»

### Requirement: Celdas de medida fija
Cada celda del lienzo SHALL medir lo mismo al cambiar el tamaño de la etiqueta: 5 × 5 unidades en densidad normal para una plantilla nueva, y la de su cuadrícula anterior para una plantilla guardada antes. La vista previa, el PDF y la validación del servidor SHALL usar la misma cuadrícula. La etiqueta no SHALL achicarse por debajo de lo que ocupan sus áreas.

#### Scenario: Plantilla guardada antes
- **GIVEN** una plantilla guardada con la cuadrícula de 12 × 8 celdas por densidad
- **WHEN** se dibuja, se imprime o se abre en el editor
- **THEN** sus áreas quedan en el mismo lugar y con la misma medida que antes

#### Scenario: Achicar por debajo de las áreas
- **GIVEN** áreas que ocupan 60 × 35 unidades
- **WHEN** el administrador escribe un ancho de 50
- **THEN** la etiqueta conserva su medida y el editor dice que las áreas ocupan hasta 60 × 35 y que hay que moverlas o achicarlas

### Requirement: Tamaños predefinidos de etiqueta
La pestaña «Propiedades» SHALL ofrecer los tamaños S (40 × 25), M (50 × 30), L (70 × 40), XL (100 × 50) y XXL (100 × 70) en unidades, con el tamaño actual marcado. Elegir uno SHALL cambiar el ancho y el alto con las mismas reglas que escribirlos.

#### Scenario: Elegir XL
- **GIVEN** una plantilla nueva de 70 × 40 con celdas de 5 × 5
- **WHEN** el administrador elige XL
- **THEN** la etiqueta mide 100 × 50, la cuadrícula pasa de 14 × 8 a 20 × 10 celdas y XL queda marcado
