## MODIFIED Requirements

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
