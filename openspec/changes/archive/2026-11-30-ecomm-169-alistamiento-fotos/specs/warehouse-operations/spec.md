## MODIFIED Requirements

### Requirement: Buscador de líneas de alistamiento
Alistamiento SHALL listar los pedidos por alistar en tarjetas de una columna, con su estado, su avance, la foto de sus zapatos y un botón con el icono de QR que abra la cámara para ese pedido. Un buscador SHALL filtrar por código del pedido, nombre o código del producto, variante o SKU. El pedido elegido SHALL mostrar sus perchas y la foto de cada calzado, y permitir el ingreso con un lector.

#### Scenario: Buscar por producto
- **WHEN** el bodeguero escribe «botin 38» en el buscador de Alistamiento
- **THEN** ve solo las tarjetas de los pedidos con el Botín Urban talla 38 pendiente

#### Scenario: Elegir la percha
- **GIVEN** un pedido con la variante en `P-A01` y `P-A02`
- **WHEN** el bodeguero pulsa la fila de `P-A02` y escanea una caja de esa variante
- **THEN** el par se valida en `P-A02`

## ADDED Requirements

### Requirement: Zapatos por escanear en el modal de la cámara
El modal «Escanear pares» SHALL mostrar, junto a la cámara, los zapatos del pedido con su foto, producto, variante, SKU, la percha pendiente y cuántos pares faltan. Sin foto, SHALL mostrar un icono en su lugar.

#### Scenario: Pedido con dos modelos
- **GIVEN** un pedido con 2 pares de Botín Urban 38 y 1 de Samba 40, con un Botín ya validado
- **WHEN** el bodeguero abre «Escanear pares»
- **THEN** ve el Samba 40 y el Botín Urban 38 con sus fotos y «0 de 1 pares» y «1 de 2 pares»

### Requirement: Decisiones de revisión legibles
Los botones «Aprobar pago», «Rechazar y retener reserva» y «Rechazar y liberar reserva» SHALL leerse completos en cualquier ancho: en una columna cuando el bloque es angosto y en tres columnas cuando hay espacio.

#### Scenario: Pantalla de 1280 px
- **WHEN** el despachador revisa un comprobante con la vista previa abierta
- **THEN** ve los tres botones con su texto completo, sin salirse del bloque
