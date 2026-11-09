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
El storefront SHALL abrir por defecto en español y conservar las rutas y traducciones de inglés y alemán. Los formularios, errores y pasos de compra SHALL mantener claves equivalentes entre idiomas y formatos apropiados para la región.

#### Scenario: Cambio de idioma
- **WHEN** el comprador cambia entre español, inglés y alemán
- **THEN** conserva una ruta válida y ve los controles y mensajes del idioma seleccionado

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
