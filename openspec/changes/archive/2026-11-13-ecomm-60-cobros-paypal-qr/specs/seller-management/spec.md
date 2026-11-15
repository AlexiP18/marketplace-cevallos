## ADDED Requirements

### Requirement: Billeteras digitales del taller
El administrador del taller o el superadministrador SHALL registrar códigos QR de billeteras digitales elegidas de una lista fija, como máximo uno por billetera, usando imágenes del canal del taller. La lista fija SHALL incluir DeUna y Peigo. El registro de vendedores SHALL dejar de ofrecer Payphone y DeUna como modalidades; aceptar billetera digital SHALL deducirse de tener al menos un QR.

#### Scenario: QR de una billetera no admitida
- **WHEN** se intenta registrar un QR para una billetera fuera de la lista o con un archivo que no es imagen
- **THEN** el servidor rechaza el cambio sin modificar las billeteras existentes
