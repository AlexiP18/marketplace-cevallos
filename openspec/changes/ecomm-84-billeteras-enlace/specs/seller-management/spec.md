## MODIFIED Requirements

### Requirement: Billeteras digitales del taller
El administrador del taller o el superadministrador SHALL configurar billeteras digitales elegidas de una lista fija, como máximo una configuración por billetera. Cada billetera SHALL tener un código QR con una imagen del canal del taller, un enlace de pago `https`, o ambos. La lista fija SHALL incluir DeUna y Peigo. El registro de vendedores SHALL dejar de ofrecer Payphone y DeUna como modalidades; aceptar billetera digital SHALL deducirse de tener al menos una billetera configurada.

#### Scenario: QR de una billetera no admitida
- **WHEN** se intenta registrar un QR para una billetera fuera de la lista o con un archivo que no es imagen
- **THEN** el servidor rechaza el cambio sin modificar las billeteras existentes

#### Scenario: Solo enlace de pago
- **WHEN** el taller guarda DeUna con el enlace `https://pagar.deuna.app/cobro/123` y sin QR
- **THEN** la billetera queda configurada y se ofrece al comprador con ese enlace

#### Scenario: Enlace inseguro
- **WHEN** el enlace usa `http`, otro esquema, o incluye usuario y contraseña
- **THEN** el servidor rechaza el cambio sin modificar las billeteras existentes

#### Scenario: Billetera vacía
- **WHEN** se envía una billetera sin QR ni enlace
- **THEN** el servidor rechaza el cambio con el motivo
