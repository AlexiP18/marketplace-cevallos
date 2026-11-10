## ADDED Requirements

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
