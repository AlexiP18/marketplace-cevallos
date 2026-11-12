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
El carrito SHALL agrupar líneas por taller y mostrar vigencia de reservas usando vencimiento del servidor. El comprobante SHALL guardarse de forma privada solo para pedidos propios pendientes y nunca aprobar el pago por su carga.

#### Scenario: Comprobante ajeno o archivo inválido
- **WHEN** se adjunta un archivo inválido o se intenta acceder al pedido de otra sesión
- **THEN** el servidor rechaza la operación sin modificar el pago ni registrar el archivo

### Requirement: Vistas diferenciadas B2C y B2B
El storefront SHALL mostrar por defecto la vista editorial de compra por par B2C con hero, categorías, productos y talleres. El modo Mayorista B2B SHALL mostrar el catálogo técnico y curvas de 6/12 pares. El selector SHALL cambiar la vista completa conservando idioma, carrito y parámetros compatibles de URL mediante navegación sin recargar el documento.

#### Scenario: Cambio de modalidad
- **WHEN** el comprador alterna B2C y Mayorista B2B o restaura la URL mediante historial
- **THEN** obtiene la presentación correspondiente, conserva su carrito y recupera los parámetros del catálogo al volver a B2B

#### Scenario: Entrada directa
- **WHEN** el comprador abre el inicio o catálogo sin modo explícito o con modo inválido
- **THEN** obtiene la vista B2C editorial; con modo=b2b obtiene la vista mayorista técnica
