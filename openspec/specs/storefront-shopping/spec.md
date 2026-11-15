# storefront-shopping Specification

## Purpose
Ofrecer descubrimiento, selección y compra accesible de calzado real en el marketplace de Cevallos.

## Requirements

### Requirement: Navegación de marketplace
El storefront SHALL ofrecer búsqueda y acceso a catálogo, categorías, favoritos, cuenta y carrito en escritorio y móvil. Las categorías y productos publicados SHALL proceder de la API, sin inventar promociones, opiniones o existencias.

#### Scenario: Compra desde móvil
- **WHEN** un comprador abre la tienda en una pantalla estrecha
- **THEN** encuentra la búsqueda y el catálogo, puede abrir la navegación y no necesita desplazamiento horizontal para comprar

### Requirement: Español principal y continuidad de idiomas
El storefront SHALL abrir por defecto en español y conservar las rutas y traducciones de inglés y alemán. Los formularios, errores y pasos de compra SHALL mantener claves equivalentes entre idiomas y formatos apropiados para la región. El registro de vendedores, sus validaciones, la tarjeta de solicitud registrada, los estados de carga y las etiquetas accesibles SHALL mostrarse en el idioma seleccionado, sin texto fijo en español o inglés.

#### Scenario: Cambio de idioma
- **WHEN** el comprador cambia entre español, inglés y alemán
- **THEN** conserva una ruta válida y ve los controles y mensajes del idioma seleccionado

#### Scenario: Registro de vendedor en otro idioma
- **WHEN** un visitante abre el registro de vendedores en inglés o alemán, avanza por sus pasos y envía datos inválidos
- **THEN** la página, los pasos, los mensajes de validación y el resultado de la solicitud aparecen en ese idioma, y la validación del RUC sigue las mismas reglas que en español

### Requirement: Favoritos locales sin información comercial obsoleta
El comprador SHALL poder guardar y retirar productos y abrir su selección en este dispositivo. La persistencia SHALL validar sus datos y no conservar precios ni stock como información vigente. Si el almacenamiento se bloquea, la interacción SHALL seguir funcionando durante la sesión.

#### Scenario: Datos locales alterados
- **WHEN** el almacenamiento contiene JSON inválido o entradas incompletas
- **THEN** la tienda sigue operativa y descarta las entradas inválidas sin renderizar enlaces externos

### Requirement: Feedback accesible y voluntario
Las interacciones SHALL ofrecer confirmación visual, foco visible y etiquetas comprensibles. Las animaciones SHALL respetar movimiento reducido. Los sonidos SHALL estar apagados inicialmente, activarse por elección del comprador y no reemplazar ni bloquear mensajes o acciones si falla el audio.

#### Scenario: Añadir un par con sonido desactivado
- **WHEN** el backend confirma que un par se añadió al carrito
- **THEN** se muestra la confirmación visual sin reproducir audio

### Requirement: Compra con autoridad del backend
La selección de variante, carrito y checkout SHALL conservar validación de stock, precios, reservas, envío y pago en Vendure. El frontend no SHALL aprobar una compra ni extender una reserva por su estado visual.

#### Scenario: Variante agotada
- **WHEN** el comprador selecciona una variante agotada o el servidor rechaza añadirla
- **THEN** se impide añadirla o se muestra el error del servidor, sin confirmar éxito visual o sonoro

### Requirement: Marca oficial e icono de la tienda
La tienda SHALL mostrar los logos oficiales de CalzArte en cabecera y pie, conservando proporciones, colores y legibilidad en ambos temas. El icono del sitio SHALL derivarse del símbolo de caja completo y las imágenes de marca SHALL tener un nombre accesible.

#### Scenario: Marca en pantalla estrecha
- **WHEN** un comprador abre la tienda en móvil o cambia de tema
- **THEN** reconoce la marca sin deformaciones ni desbordamiento horizontal y conserva los controles de navegación

#### Scenario: Icono de la tienda
- **WHEN** el navegador solicita el icono de la tienda o su imagen para pantalla de inicio
- **THEN** obtiene el símbolo de caja en un formato compatible sin recortes

### Requirement: Catálogo técnico y curvas
La tienda SHALL ofrecer catálogo técnico con filtros y modo de compra sincronizados en URL, asistente de talla orientativo y selección por pares o curvas de 6/12, validando existencias y precios en el servidor.

#### Scenario: Historial y enlace compartido
- **WHEN** el comprador cambia talla, material, suela, taller o modo y vuelve mediante el historial
- **THEN** la vista restaura los filtros y permite compartir la misma selección sin recargar el documento

#### Scenario: Curva superior a existencias
- **WHEN** una cantidad solicitada supera el saldo o cambia el stock durante la compra
- **THEN** se bloquea la selección local o se muestra el rechazo del servidor, sin declarar éxito o reserva inexistentes

#### Scenario: Disponibilidad antes de paginar
- **WHEN** el comprador solicita solo variantes disponibles y consulta una página del catálogo
- **THEN** la selección y su total usan el saldo vendible actual en perchas del canal, descontando reservas y respetando el umbral de venta, aunque el indicador de búsqueda esté desactualizado

### Requirement: Presentación verificable y demo aislada
Las métricas, atributos y verificaciones SHALL reflejar datos publicados. La demo SHALL identificarse y limitarse a previsualización sin operaciones comerciales reales. Sonido/háptica SHALL ser voluntarios y los controles táctiles alcanzar 44 píxeles.

#### Scenario: API no disponible en producción
- **WHEN** falla la consulta en producción
- **THEN** se informa del fallo y se permite reintentar sin sustituir datos comerciales por inventario ficticio

### Requirement: Carrito multi taller y comprobante del comprador
El carrito SHALL agrupar líneas por taller y mostrar vigencia de reservas usando vencimiento del servidor. Tras reservar, el checkout SHALL mostrar para cada taller su importe exacto, sus códigos QR de billeteras digitales y sus datos de transferencia. El comprador SHALL subir un comprobante por taller con el importe de ese taller. Cada comprobante SHALL guardarse de forma privada solo para pedidos propios pendientes y nunca aprobar el pago por su carga.

#### Scenario: Comprobante ajeno o archivo inválido
- **WHEN** se adjunta un archivo inválido o se intenta acceder al pedido de otra sesión
- **THEN** el servidor rechaza la operación sin modificar el pago ni registrar el archivo

#### Scenario: Carrito con dos talleres
- **WHEN** el comprador reserva un carrito con productos de dos talleres y elige pagar por QR o transferencia
- **THEN** ve el QR y el importe de cada taller y cada comprobante queda pendiente solo en el pedido de su taller

### Requirement: Vistas diferenciadas B2C y B2B
El storefront SHALL mostrar por defecto la vista editorial de compra por par B2C con hero, categorías, productos y talleres. El modo Mayorista B2B SHALL mostrar el catálogo técnico y curvas de 6/12 pares. El selector SHALL cambiar la vista completa conservando idioma, carrito y parámetros compatibles de URL mediante navegación sin recargar el documento.

#### Scenario: Cambio de modalidad
- **WHEN** el comprador alterna B2C y Mayorista B2B o restaura la URL mediante historial
- **THEN** obtiene la presentación correspondiente, conserva su carrito y recupera los parámetros del catálogo al volver a B2B

#### Scenario: Entrada directa
- **WHEN** el comprador abre el inicio o catálogo sin modo explícito o con modo inválido
- **THEN** obtiene la vista B2C editorial; con modo=b2b obtiene la vista mayorista técnica

### Requirement: Talleres y sus productos
La tienda SHALL ofrecer un listado de los talleres activos y una página por taller con su perfil público (logo, dirección, teléfono, WhatsApp, redes y sitio web) y sus productos publicados, con los filtros, el orden y la paginación de la búsqueda. La ficha de producto SHALL indicar el taller y enlazar a su página. Los enlaces de contacto SHALL construirse solo con teléfonos y URLs `https` válidos.

#### Scenario: Conocer un taller
- **GIVEN** un taller activo con productos publicados
- **WHEN** el comprador abre su página desde el listado de talleres
- **THEN** ve su perfil y únicamente los productos de ese taller, y puede filtrarlos y ordenarlos

#### Scenario: Del producto al taller
- **WHEN** el comprador abre la ficha de un producto
- **THEN** ve el nombre del taller y un enlace a su página

#### Scenario: Taller inexistente o inactivo
- **WHEN** se abre la página de un slug inexistente o de un taller no activo
- **THEN** la tienda responde «no encontrado»

### Requirement: Página del taller personalizada
La página de un taller SHALL aplicar el fondo, los colores y la información que el taller configuró, con texto de contraste suficiente sobre el fondo. SHALL mostrar solo los datos de contacto que el taller decidió publicar. El listado de talleres SHALL mostrar el fondo y el lema de cada uno. Un taller sin personalización SHALL verse con el diseño por defecto. La tienda SHALL descartar un fondo que no sea un degradado, un color o un patrón SVG en `data:`.

#### Scenario: Taller personalizado
- **GIVEN** un taller activo con fondo degradado, colores, lema, descripción y horario
- **WHEN** el comprador abre su página
- **THEN** la cabecera muestra ese fondo y los colores, junto con el lema, la descripción y el horario

#### Scenario: Contactos ocultos
- **GIVEN** un taller que ocultó sus redes sociales
- **WHEN** el comprador abre su página
- **THEN** ve el teléfono y WhatsApp, pero no los enlaces a redes ni al sitio web

#### Scenario: Taller sin personalización
- **GIVEN** un taller que nunca configuró su página
- **WHEN** el comprador abre su página
- **THEN** se muestra el diseño por defecto con todos sus datos de contacto válidos

### Requirement: Compra solo para clientes registrados
Solo un cliente con sesión iniciada SHALL poder agregar productos al carrito desde la tienda, completar el checkout y pagar. Vendure SHALL rechazar la compra como invitado. Sin sesión, la tienda SHALL mostrar un aviso para iniciar sesión o registrarse que regrese a la misma página, sin modificar el carrito.

#### Scenario: Agregar al carrito sin sesión
- **GIVEN** un visitante sin sesión en la ficha de un producto o en el catálogo mayorista
- **WHEN** intenta agregar un producto al carrito
- **THEN** ve el aviso para iniciar sesión o crear una cuenta y el carrito no cambia

#### Scenario: Volver después de iniciar sesión
- **GIVEN** un visitante que abrió el aviso desde la ficha de un producto
- **WHEN** inicia sesión desde el aviso
- **THEN** vuelve a esa ficha con las opciones elegidas y puede agregar el producto al carrito

#### Scenario: Compra como invitado por API
- **GIVEN** un carrito sin sesión
- **WHEN** se intenta asignar un cliente con nombre y correo o pasar al pago
- **THEN** Vendure rechaza la operación y el pedido no reserva stock

### Requirement: Teléfono del cliente con formato de Ecuador
El teléfono del cliente SHALL ser opcional. Si se indica al registrarse o al actualizar la cuenta, SHALL ser un celular de Ecuador de 10 dígitos que empiece con `09`, y el servidor SHALL guardarlo con el formato `09X XXX XXXX`. El formulario de registro SHALL formatear el número mientras se escribe.

#### Scenario: Celular válido
- **GIVEN** un visitante en el registro de clientes
- **WHEN** escribe `0962646958` y crea la cuenta
- **THEN** el campo muestra `096 264 6958` y el cliente queda guardado con ese teléfono

#### Scenario: Número inválido
- **GIVEN** un registro con el teléfono `+1 (555) 000-0000` o con menos de 10 dígitos
- **WHEN** se envía desde la tienda o directamente a la API
- **THEN** se rechaza con un mensaje que indica el formato `096 264 6958` y no se crea la cuenta

#### Scenario: Sin teléfono
- **WHEN** el visitante deja el teléfono vacío
- **THEN** la cuenta se crea sin teléfono
