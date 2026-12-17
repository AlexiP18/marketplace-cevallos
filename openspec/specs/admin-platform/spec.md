# Plataforma de administración

## Purpose
Definir el acceso y los límites comunes de las extensiones del administrador de Vendure.

## Requirements

### Requirement: Identidad visual de la administración
El dashboard SHALL usar la identidad visual de CalzArte, marketplace de Cevallos en el acceso, cabecera, navegación, tablas y estadísticas, con superficies y textos legibles en los modos claro y oscuro. La personalización SHALL conservar los controles de teclado, estados desactivados, mensajes de error y restricciones de navegación existentes.

#### Scenario: Cambio de apariencia
- **GIVEN** un usuario autenticado con acceso al dashboard
- **WHEN** cambia entre los modos claro y oscuro
- **THEN** los controles, tarjetas y gráficos utilizan los colores del modo seleccionado y siguen siendo legibles

#### Scenario: Navegación según el rol
- **GIVEN** un superadministrador o un usuario de almacén
- **WHEN** usa el dashboard personalizado en escritorio o móvil
- **THEN** conserva únicamente las secciones autorizadas para su rol y canal, sin que el tema habilite menús o selectores restringidos

#### Scenario: Logos oficiales del administrador
- **WHEN** un usuario abre el acceso o la cabecera administrativa
- **THEN** ve la variante oficial adecuada de CalzArte y el icono de caja del sitio, con proporciones y legibilidad conservadas y sin sustituir logos de negocios

### Requirement: Secciones de administración
El administrador SHALL ofrecer navegación a Multivendedor, Etiquetas y Estadísticas de calzado junto al catálogo de Vendure.

#### Scenario: Acceso a una sección instalada
- **GIVEN** un administrador autenticado con los permisos de las secciones
- **WHEN** abre el menú del administrador
- **THEN** puede encontrar las secciones de Multivendedor, Etiquetas y Estadísticas

### Requirement: Autorización en la API
Cada operación personalizada SHALL comprobar los permisos de Vendure que exige su capacidad antes de leer o modificar datos.

#### Scenario: Operación sin permiso suficiente
- **GIVEN** un administrador sin el permiso requerido
- **WHEN** solicita una operación protegida de un plugin
- **THEN** la API rechaza la operación

### Requirement: Alcance por canal
Las consultas de etiquetas y estadísticas SHALL usar el canal activo del administrador para acotar los datos correspondientes.

#### Scenario: Cambio de canal activo
- **GIVEN** datos distintos en dos canales
- **WHEN** el administrador cambia el canal activo
- **THEN** las consultas de etiquetas y estadísticas muestran los datos del nuevo canal

### Requirement: Evolución del esquema
Los campos personalizados y entidades persistentes SHALL incorporarse mediante migraciones de base de datos antes de usarse en la API.

#### Scenario: Despliegue con campos nuevos
- **GIVEN** una versión que añade un campo persistente
- **WHEN** se despliega sobre una base de datos existente
- **THEN** se ejecuta la migración correspondiente antes de consultar ese campo

### Requirement: Datos personales del administrador
Cada administrador SHALL poder consultar y actualizar su celular y su foto de perfil desde su propio perfil, además de los datos personales proporcionados por Vendure.

#### Scenario: Foto personal de un administrador
- **GIVEN** un administrador autenticado
- **WHEN** selecciona una imagen y guarda sus datos personales
- **THEN** la imagen aparece en su perfil y no modifica la foto de otros usuarios

#### Scenario: Perfil vinculado a un vendedor
- **GIVEN** un administrador asociado a un vendedor
- **WHEN** actualiza su celular o sus datos de identidad
- **THEN** la ficha del vendedor refleja los datos personales actualizados

### Requirement: Acceso directo al dashboard compilado
El dashboard de producción SHALL conservar su ruta de montaje al abrir enlaces directos o recargar páginas, mostrando el acceso o la sección autorizada correspondiente.

#### Scenario: Acceso sin sesión
- **WHEN** un usuario sin sesión abre directamente el acceso del dashboard compilado
- **THEN** ve el formulario de inicio de sesión sin una página de ruta inexistente

#### Scenario: Recarga de una sección autorizada
- **GIVEN** un administrador autenticado y autorizado para la sección
- **WHEN** abre directamente o recarga Vendedores o Estadísticas dentro del dashboard
- **THEN** se muestra la sección bajo la misma ruta de montaje sin errores de ruta ni de contexto de alertas

### Requirement: Presentación coherente de la gestión
La administración SHALL emplear superficies cálidas, acentos de marca terracota y una navegación diferenciada en modo claro y oscuro. El acceso, formularios, tablas y estadísticas SHALL mantener jerarquía legible, foco visible, estados de error/desactivado distinguibles y navegación utilizable en pantallas estrechas. Las tablas extensas SHALL poder desplazarse sin ampliar horizontalmente toda la página. El tema no SHALL modificar autorizaciones ni secciones visibles por rol.

#### Scenario: Gestión en pantalla estrecha
- **WHEN** un usuario abre una sección administrativa con tablas, filtros o pestañas en una pantalla estrecha
- **THEN** los controles se adaptan o desplazan dentro de su sección y la página conserva navegación y acciones accesibles sin desbordamiento global

#### Scenario: Cambio de tema
- **WHEN** el usuario cambia entre claro y oscuro en la administración
- **THEN** tarjetas, cabecera, controles y gráficos usan el tema seleccionado, conservando textos, foco y estados legibles

### Requirement: Vistas previas de imágenes limitadas
Las vistas previas de las imágenes subidas SHALL tener como máximo 1600 px en su lado mayor, aunque el original sea más grande.

#### Scenario: Foto de celular
- **WHEN** un taller sube una foto de 4160×3120
- **THEN** se guarda el original y su vista previa mide 1600×1200

### Requirement: Almacenamiento de imágenes
El sistema SHALL guardar las imágenes en el disco del servidor, en una carpeta por taller; el marketplace MUST NOT usar una cuenta de Cloudinary general, aunque `CLOUDINARY_URL` esté definida. Antes de guardar un original, el sistema SHALL girarlo según su orientación, reducirlo a 2000 px como máximo y quitarle los metadatos, incluida la ubicación GPS.

#### Scenario: Foto de celular de un taller
- **WHEN** un taller sube una foto de 4160×3120 con ubicación GPS
- **THEN** el original queda en la carpeta del taller en el disco, mide como máximo 2000 px y no conserva el GPS

#### Scenario: Imágenes existentes
- **GIVEN** imágenes guardadas en disco y fotos ya trasladadas a la cuenta de un taller
- **WHEN** la tienda y el dashboard las muestran
- **THEN** se ven sin cambiar la base de datos

#### Scenario: Variable heredada
- **GIVEN** `CLOUDINARY_URL` definida en el servidor
- **WHEN** arranca la API
- **THEN** avisa que la variable ya no se usa y guarda las imágenes en disco

### Requirement: Cuenta de Cloudinary propia del taller
Un taller SHALL poder elegir entre el almacenamiento del sistema, por defecto, y su propia cuenta de Cloudinary, verificada antes de guardarla y con el secreto cifrado. Con la cuenta conectada, las fotos de sus productos SHALL trasladarse a ella; el logo, los QR de cobro, el fondo de la tienda y las fotos del personal MUST NOT trasladarse. Si la cuenta falla, la foto SHALL quedarse en el sistema y el taller SHALL ver un aviso.

#### Scenario: Foto de un producto con cuenta conectada
- **GIVEN** un taller con su cuenta de Cloudinary conectada
- **WHEN** asigna una foto a un producto
- **THEN** la foto se entrega desde la cuenta del taller y su copia del sistema se borra días después

#### Scenario: Cuenta del taller con credenciales revocadas
- **GIVEN** un taller cuya cuenta de Cloudinary rechaza las subidas
- **WHEN** asigna una foto a un producto
- **THEN** la foto sigue en el sistema y el dashboard del taller muestra el motivo

#### Scenario: Logo del taller
- **WHEN** el logo del taller también se usa en un producto
- **THEN** el logo no se traslada

#### Scenario: Foto borrada en la cuenta del taller
- **GIVEN** una foto trasladada que el taller borró de su cuenta de Cloudinary antes de que venza la copia del sistema
- **WHEN** la tarea programada va a borrar esa copia
- **THEN** la copia no se borra, la foto vuelve a mostrarse desde el sistema y el taller ve el aviso en su cuenta de medios

### Requirement: Uso del dashboard en el celular
En pantallas de menos de 768 px, el dashboard del taller SHALL mostrar los campos de formulario con letra de al menos 16 px y los selectores con la flecha en la misma línea. Por defecto, las listas de productos y pedidos SHALL mostrar primero el nombre del producto y el código, cliente, estado y total del pedido, respetando el orden que cada usuario haya guardado. El kardex SHALL leerse sin desplazamiento lateral.

#### Scenario: Taller nuevo en un iPhone
- **GIVEN** un usuario de taller sin preferencias de columnas guardadas
- **WHEN** abre Productos en una pantalla de 390 px
- **THEN** ve la foto y el nombre de cada producto sin desplazar la tabla

#### Scenario: Escribir en un formulario
- **WHEN** el usuario toca un campo de Mi almacén en un iPhone
- **THEN** la pantalla no se amplía, porque la letra mide 16 px

### Requirement: Cupo de imágenes del taller
Cada taller SHALL tener un cupo de imágenes en el almacenamiento del sistema, de 5 GB por defecto. Desde el 80 % del cupo, el dashboard SHALL sugerir conectar la cuenta de Cloudinary propia del taller. Si un taller sin cuenta de Cloudinary conectada alcanzó su cupo, el sistema MUST rechazar sus subidas nuevas con un mensaje que indique cómo liberar espacio o conectar Cloudinary. Al conectar su cuenta, las fotos de productos existentes del taller SHALL trasladarse a ella.

#### Scenario: Taller cerca del límite
- **GIVEN** un taller que usa el 85 % de su cupo
- **WHEN** abre Multivendedor → Imágenes
- **THEN** ve su uso y la sugerencia de conectar Cloudinary

#### Scenario: Taller sin espacio
- **GIVEN** un taller sin Cloudinary que alcanzó su cupo
- **WHEN** sube una imagen
- **THEN** la subida se rechaza con un mensaje que sugiere borrar imágenes o conectar Cloudinary

#### Scenario: Conectar Cloudinary libera espacio
- **WHEN** un taller conecta su cuenta de Cloudinary
- **THEN** sus fotos de productos existentes pasan a su cuenta y dejan de contar en su cupo

### Requirement: Menú y Perspectivas del superadministrador
El menú lateral contraído SHALL mostrar solo íconos centrados, sin etiquetas de grupo. El superadministrador no SHALL ver la opción «Imágenes» de Multivendedor, que corresponde a cada almacén. «Perspectivas» SHALL mostrar Métricas, Resumen de pedidos y Últimos pedidos, cada uno en su propia fila y con el selector de fechas; solo SHALL desplazarse la página.

#### Scenario: Menú contraído
- **WHEN** el superadministrador contrae el menú lateral
- **THEN** ve los íconos de sus secciones centrados y no ve la etiqueta «Administration»

#### Scenario: Perspectivas
- **WHEN** el superadministrador abre Perspectivas
- **THEN** «Resumen de pedidos» y «Últimos pedidos» ocupan cada uno una fila completa, y la tabla no tiene una barra de desplazamiento propia

### Requirement: Idioma del dashboard
El dashboard SHALL mostrarse por defecto en español de Ecuador (es-EC), con fechas y monedas en ese formato. Los usuarios que tenían el inglés solo porque era el valor por defecto SHALL pasar a español; cualquier usuario SHALL poder cambiar el idioma después.

#### Scenario: Primer ingreso
- **WHEN** un almacenista abre el dashboard por primera vez
- **THEN** la interfaz está en español de Ecuador

### Requirement: Mensajes de resultado flotantes
El resultado de una acción en el dashboard (guardado, error, aprobado, despachado) SHALL mostrarse como un mensaje flotante en la esquina superior derecha, con color según sea éxito o error, que SHALL cerrarse solo y poder cerrarse antes. Su texto SHALL tener un contraste de al menos 4,5:1 con su fondo, en modo claro y en oscuro. Los errores de carga de una página y las validaciones de un campo SHALL seguir en la página.

#### Scenario: Guardar la tabla de tallas
- **WHEN** el almacenista guarda la tabla de tallas
- **THEN** arriba a la derecha aparece «Tabla guardada. La tienda la muestra en unos minutos.» en verde y se cierra a los pocos segundos

#### Scenario: Error al guardar
- **WHEN** el servidor rechaza un cambio
- **THEN** el motivo aparece arriba a la derecha en rojo, durante más tiempo, sin quedar fijo debajo del formulario

#### Scenario: Contraste en modo claro
- **WHEN** aparece un mensaje de error en modo claro
- **THEN** su texto rojo oscuro sobre el fondo rosado supera 4,5:1

### Requirement: Confirmacion accesible para acciones destructivas del dashboard
Las acciones destructivas o irreversibles en las extensiones del dashboard SHALL solicitar confirmacion mediante el componente accesible `ConfirmDialog`, con gestion de foco y estilo destructivo explicito, en lugar de usar el dialogo nativo `window.confirm()`.

#### Scenario: Confirmar o cancelar una accion destructiva
- **WHEN** un administrador o usuario de taller activa una accion de eliminacion o rechazo en el dashboard
- **THEN** se abre un dialogo modal accesible dentro de la interfaz que permite cancelar de forma segura o confirmar la operacion antes de ejecutarla en la API

### Requirement: Clientes recientes primero
La lista de Clientes del dashboard SHALL mostrar primero los clientes creados recientemente, salvo que se ordene por otra columna.

#### Scenario: Abrir Clientes
- **WHEN** el superadministrador abre Clientes
- **THEN** la primera fila es el cliente registrado más recientemente

### Requirement: Desconectar Cloudinary con confirmación
Con una cuenta de Cloudinary conectada, la tarjeta de Cloudinary SHALL ofrecer «Desconectar», que pide confirmación en un modal. «Volver al sistema» SHALL abrir un modal que explique que primero se debe desconectar Cloudinary. El dashboard no SHALL usar alertas del navegador en esta página.

#### Scenario: Volver al sistema
- **GIVEN** un taller con Cloudinary conectado
- **WHEN** pulsa «Volver al sistema»
- **THEN** un modal le pide desconectar Cloudinary y ofrece hacerlo desde ahí

### Requirement: Inicio de sesión del dashboard al cambiar de cuenta
El dashboard SHALL mostrar el inicio de sesión al salir de una cuenta y entrar con otra, sin quedar en blanco ni necesitar una recarga forzada.

#### Scenario: Cambio entre almacenes
- **WHEN** un usuario cierra la sesión de un almacén y entra con la cuenta de otro
- **THEN** el formulario y el dashboard del otro almacén cargan sin recargar la página

### Requirement: Recorridos guiados del dashboard del almacén
El dashboard del almacén SHALL ofrecer recorridos guiados que resaltan, paso a paso, elementos reales de la página con un globo de texto, progreso, «Anterior» y «Siguiente». Un paso interactivo SHALL avanzar cuando la persona pulsa el elemento resaltado. Un elemento que no está a la vista SHALL saltarse. Los recorridos SHALL NOT mostrarse al superadministrador.

#### Scenario: Recorrido de una página la primera vez
- **GIVEN** un almacenista que nunca hizo el recorrido de «Recepción y perchas»
- **WHEN** entra a Recepción y perchas
- **THEN** un aviso le ofrece «Ver recorrido», y el recorrido resalta primero «Perchas y ubicaciones»

#### Scenario: Paso interactivo
- **GIVEN** el recorrido «Crear un producto» en el paso «Combinaciones de color»
- **WHEN** el almacenista pulsa «Agregar color»
- **THEN** se crea la combinación y el recorrido pasa a «Color primario»

#### Scenario: Recorrido cerrado
- **WHEN** el almacenista cierra un recorrido antes de terminarlo
- **THEN** no se le vuelve a ofrecer solo, y puede abrirlo desde «Recorridos» en la barra superior

#### Scenario: Superadministrador
- **WHEN** el superadministrador entra al dashboard
- **THEN** no ve el menú «Recorridos» ni los avisos de recorrido

#### Scenario: Desde la guía de bienvenida
- **WHEN** el dueño pulsa «Mostrarme cómo» en el paso «Revisa los datos de tu almacén»
- **THEN** la guía se cierra, el dashboard abre Mi almacén y empieza su recorrido

### Requirement: Panel de notificaciones en la campana
La campana del encabezado del dashboard SHALL mostrar cuántos avisos sin leer y alertas activas hay, y abrir un panel con los avisos del almacén agrupados por tipo y las alertas del dashboard. El panel SHALL tener búsqueda, un filtro «Sin leer / Todas», un botón para marcar cada aviso como leído y otro para marcarlos todos, y enlaces al pedido o al envío. El panel SHALL abrirse y cerrarse con Alt + Mayús + N.

#### Scenario: Marcar un aviso como leído
- **GIVEN** un almacén con 15 avisos sin leer
- **WHEN** el usuario abre la campana y marca uno como leído
- **THEN** el panel y la campana muestran 14 sin leer

#### Scenario: Buscar un aviso
- **WHEN** el usuario escribe «comprobante» en la búsqueda del panel
- **THEN** el panel muestra solo los avisos y alertas que contienen esa palabra, o un mensaje si ninguno coincide

### Requirement: Campana dormida sin avisos
Sin avisos que mostrar, el panel de la campana y la página «Notificaciones» SHALL mostrar una campana dormida con la explicación de qué avisos llegan ahí. La campana SHALL despertar y sonar al tocarla, al pasar el cursor o con el foco del teclado, sin animarse en bucle.

#### Scenario: Sin avisos
- **GIVEN** un almacén sin avisos sin leer
- **WHEN** el usuario abre la campana
- **THEN** ve la campana dormida y un botón para mostrar los avisos leídos

### Requirement: Medidor del espacio de imágenes
Multivendedor → Imágenes SHALL mostrar en la columna derecha el espacio usado y el cupo del taller, con el porcentaje, lo que sigue funcionando y si la subida de imágenes nuevas al sistema está disponible o en pausa. Desde el 80 % sin Cloudinary, el medidor SHALL ofrecer conectar Cloudinary y liberar espacio.

#### Scenario: Taller sin espacio
- **GIVEN** un taller sin Cloudinary que usa todo su cupo
- **WHEN** abre Imágenes
- **THEN** el medidor indica que la subida de imágenes nuevas al sistema está en pausa y ofrece conectar Cloudinary

#### Scenario: Taller con Cloudinary
- **GIVEN** un taller con Cloudinary conectado
- **WHEN** abre Imágenes
- **THEN** el medidor indica que las fotos de productos van a su Cloudinary y la subida sigue disponible

### Requirement: Aviso sin conexión en el dashboard
Cuando el navegador pierde la red, el dashboard SHALL mostrar el aviso «Sin conexión a internet» sin ocultar lo ya cargado, con un botón «Reconectar». Al volver la red, el aviso SHALL anunciar la reconexión y retirarse solo.

#### Scenario: Se pierde la conexión
- **WHEN** el equipo del usuario pierde la conexión
- **THEN** aparece el aviso y el botón «Reconectar» no lo retira mientras no haya red
